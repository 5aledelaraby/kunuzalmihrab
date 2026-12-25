/**
 * Web Push without a library: the message is encrypted for one browser (RFC 8291, aes128gcm of RFC 8188)
 * and the request is signed with the site's own key (VAPID, RFC 8292). Only Web Crypto is used, so it runs
 * the same on Cloudflare and in the tests, where it is held against the example in RFC 8291.
 */
const te = new TextEncoder();

export function toB64url(bytes: ArrayBuffer | Uint8Array): string {
  let bin = "";
  for (const b of bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromB64url(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  secret: Uint8Array<ArrayBuffer>,
  info: Uint8Array,
  length: number,
) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info: new Uint8Array(info) },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

const P256 = { name: "ECDH", namedCurve: "P-256" } as const;
/** One record is enough: push services take 4096 bytes in all. */
const RECORD = 4096;

/** The body of the request: `message` for the browser whose keys these are. `fixed` is for the test only. */
export async function encrypt(
  message: string,
  p256dh: string,
  auth: string,
  fixed?: { keys: CryptoKeyPair; salt: Uint8Array<ArrayBuffer> },
): Promise<Uint8Array<ArrayBuffer>> {
  const theirs = fromB64url(p256dh);
  const keys =
    fixed?.keys ?? ((await crypto.subtle.generateKey(P256, false, ["deriveBits"])) as CryptoKeyPair);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const ours = new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer);
  const theirKey = await crypto.subtle.importKey("raw", theirs, P256, false, []);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: theirKey } as SubtleCryptoDeriveKeyAlgorithm,
      keys.privateKey,
      256,
    ),
  );
  const ikm = await hkdf(fromB64url(auth), shared, join(te.encode("WebPush: info\0"), theirs, ours), 32);
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // 2 marks the last (here the only) record.
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce },
    aes,
    join(te.encode(message), new Uint8Array([2])),
  );
  const head = new Uint8Array(21);
  head.set(salt);
  new DataView(head.buffer).setUint32(16, RECORD);
  head[20] = ours.length;
  return join(head, ours, new Uint8Array(sealed));
}

const SIGN = { name: "ECDSA", namedCurve: "P-256" } as const;
/** The site's key as it is kept: the private part as a JWK, the public part as browsers ask for it. */
export interface SiteKey {
  jwk: JsonWebKey;
  pub: string;
}

export async function newSiteKey(): Promise<SiteKey> {
  const pair = (await crypto.subtle.generateKey(SIGN, true, ["sign", "verify"])) as CryptoKeyPair;
  return {
    jwk: (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey,
    pub: toB64url((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer),
  };
}

/** Signs for one push service; the answer is good for `hours` (24 at most by the standard). */
export async function authorization(
  key: SiteKey,
  origin: string,
  subject: string,
  now: number,
  hours = 12,
): Promise<string> {
  const priv = await crypto.subtle.importKey("jwk", key.jwk, SIGN, false, ["sign"]);
  const part = (o: unknown) => toB64url(te.encode(JSON.stringify(o)));
  const text = `${part({ typ: "JWT", alg: "ES256" })}.${part({
    aud: origin,
    exp: Math.floor(now / 1000) + hours * 3600,
    sub: subject,
  })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, te.encode(text));
  return `vapid t=${text}.${toB64url(sig)}, k=${key.pub}`;
}
