/**
 * scripts/fetch-private-data.sh against a stand-in for the private repository (a local one: these
 * tests use no network and no real token).
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const SCRIPT = resolve(import.meta.dirname, "../fetch-private-data.sh");
const made: string[] = [];
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const TOKEN = "stand-in-token-for-the-test";

/** A checkout with the script and a list, and a "private" repository holding the given files. */
function setup(list: string, files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "fetch-"));
  made.push(dir);
  const site = join(dir, "site");
  const remote = join(dir, "remote/owner/data.git");
  mkdirSync(join(site, "scripts"), { recursive: true });
  mkdirSync(remote, { recursive: true });
  copyFileSync(SCRIPT, join(site, "scripts/fetch-private-data.sh"));
  writeFileSync(join(site, "scripts/private-data-files.txt"), list);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(remote, path, ".."), { recursive: true });
    writeFileSync(join(remote, path), content);
  }
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: remote });
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "data", "--allow-empty");
  const run = (env: Record<string, string>) => {
    const r = spawnSync("bash", [join(site, "scripts/fetch-private-data.sh")], {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH ?? "",
        HOME: dir,
        GIT_CONFIG_NOSYSTEM: "1",
        MIHRAB_DATA_REPO: "owner/data",
        // github.com is answered by the folder above.
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: `url.file://${join(dir, "remote")}/.insteadOf`,
        GIT_CONFIG_VALUE_0: "https://github.com/",
        ...env,
      },
    });
    return { stopped: r.status !== 0, output: r.stdout + r.stderr };
  };
  return { dir, site, run };
}

describe("fetching the private data", () => {
  it("copies exactly the listed files, to the same paths", () => {
    const { site, run } = setup("# a comment\n\ndata/a.json\ndata/deep/b.json\n", {
      "data/a.json": "A",
      "data/deep/b.json": "B",
      "data/not-listed.json": "C",
    });
    const { stopped, output } = run({ DATA_TOKEN: TOKEN });
    expect(output).toContain("Copied 2 licensed data files");
    expect(stopped).toBe(false);
    expect(readFileSync(join(site, "data/a.json"), "utf8")).toBe("A");
    expect(readFileSync(join(site, "data/deep/b.json"), "utf8")).toBe("B");
    expect(existsSync(join(site, "data/not-listed.json"))).toBe(false);
  });

  it("stops when a listed file is missing from the private repository", () => {
    const { run } = setup("data/a.json\ndata/gone.json\n", { "data/a.json": "A" });
    const { stopped, output } = run({ DATA_TOKEN: TOKEN });
    expect(output).toContain("data/gone.json is missing");
    expect(stopped).toBe(true);
  });

  it.each(["../outside.json", "data/../../outside.json", "/tmp/outside.json"])(
    "refuses to write outside the checkout: %s",
    (path) => {
      const { run } = setup(`${path}\n`, { "data/a.json": "A" });
      const { stopped, output } = run({ DATA_TOKEN: TOKEN });
      expect(output).toContain("Refusing path");
      expect(stopped).toBe(true);
    },
  );

  it("stops with a clear message on GitHub when the secret is missing", () => {
    const { run } = setup("data/a.json\n", { "data/a.json": "A" });
    const { stopped, output } = run({ GITHUB_ACTIONS: "true" });
    expect(output).toContain("DATA_TOKEN is missing");
    expect(stopped).toBe(true);
  });

  it("stops when the token cannot read the repository, and never prints the token", () => {
    const { run } = setup("data/a.json\n", { "data/a.json": "A" });
    const { stopped, output } = run({ DATA_TOKEN: TOKEN, MIHRAB_DATA_REPO: "owner/no-such-repository" });
    expect(output).toContain("Could not read owner/no-such-repository");
    expect(stopped).toBe(true);
    expect(output).not.toContain(TOKEN);
    expect(output).not.toContain(Buffer.from(`x-access-token:${TOKEN}`).toString("base64"));
  });

  it("leaves no copy of the token in the checkout", () => {
    const { site, run } = setup("data/a.json\n", { "data/a.json": "A" });
    run({ DATA_TOKEN: TOKEN });
    const found = spawnSync("grep", ["-rl", TOKEN, site], { encoding: "utf8" });
    expect(found.stdout).toBe("");
  });
});
