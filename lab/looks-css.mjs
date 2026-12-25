const star = (op) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72'%3E%3Cg fill='none' stroke='%23E7CE93' stroke-opacity='${op}'%3E%3Crect x='22' y='22' width='28' height='28'/%3E%3Crect x='22' y='22' width='28' height='28' transform='rotate(45 36 36)'/%3E%3C/g%3E%3C/svg%3E")`;
const arch = `<svg class="x-arch" viewBox="0 0 400 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="xg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0D9A0"/><stop offset=".55" stop-color="#D3B77A" stop-opacity=".45"/><stop offset="1" stop-color="#D3B77A" stop-opacity="0"/></linearGradient><radialGradient id="xl" cx=".5" cy=".32" r=".5"><stop offset="0" stop-color="#F6E3B4" stop-opacity=".34"/><stop offset="1" stop-color="#F6E3B4" stop-opacity="0"/></radialGradient></defs><path d="M52 420V178C52 98 140 78 200 14c60 64 148 84 148 164v242Z" fill="url(#xl)"/><g fill="none" stroke="url(#xg)"><path stroke-width="1.6" d="M52 420V178C52 98 140 78 200 14c60 64 148 84 148 164v242"/><path stroke-width="1" d="M66 420V182C66 110 146 92 200 34c54 58 134 76 134 148v238"/><path stroke-width=".7" d="M20 420V170C20 80 124 60 200-14c76 74 180 94 180 184v250"/></g></svg>`;
const tiles = `
main .tile-group.tile-group .tiles.tiles{gap:.6rem}
main .tile-group.tile-group .tiles.tiles .tile.tile{border:0;border-radius:1.35rem;box-shadow:none;padding:.9rem .35rem .75rem;gap:.45rem;font-weight:600;line-height:1.35;background:linear-gradient(170deg,color-mix(in srgb,var(--c) 13%,var(--color-bg)),color-mix(in srgb,var(--c) 5%,var(--color-bg)))}
:root[data-theme=dark] main .tile-group.tile-group .tiles.tiles .tile.tile{background:linear-gradient(170deg,color-mix(in srgb,var(--c) 30%,#24272c),color-mix(in srgb,var(--c) 10%,#24272c))}
main .tile-group.tile-group .tile-group-title{font-size:1.02rem;color:var(--color-text);font-weight:700}
`;
export const looks = {
  // 1. The mihrab: a deep emerald first screen, lit from inside the arch.
  mihrab: {
    dom: `(() => { const h=document.querySelector(".hero-card"); h.insertAdjacentHTML("afterbegin", ${JSON.stringify(arch)});
      const s=document.querySelector(".hero-search"), cta=document.querySelector(".cta"); cta.before(s); document.querySelector(".popular-label")?.remove(); })()`,
    css: `
.site-header.site-header{background:#0C2F28;border-color:transparent;--logo-ink:#F6F2E9;--logo-paper:#0C2F28;--color-band:#0C2F28;--color-on-band:#F6F2E9;color:#F6F2E9;box-shadow:none;animation:none}
.site-header.site-header nav a,.site-header.site-header nav summary{color:#E3EFE9}.site-header .btn.on-band{background:rgb(255 255 255/.09);color:#F6F2E9;border-color:transparent}
main .hero.hero.hero{padding:0;margin:-.9rem 0 0}.site-header{position:sticky;z-index:60}
main .hero.hero.hero .hero-card.hero-card{inline-size:100%;max-inline-size:none;margin:0;border:0;border-radius:0 0 2.2rem 2.2rem;box-shadow:0 26px 50px -34px rgb(8 40 33/.75);background:radial-gradient(80% 60% at 50% 100%,#1b8a70 0%,transparent 70%),linear-gradient(180deg,#0C2F28 0%,#114538 60%,#14594a 100%)}
main .hero.hero.hero .hero-card.hero-card::after{background-image:${star(".13")};background-size:72px 72px;mask-image:radial-gradient(90% 80% at 50% 40%,transparent 30%,#000)}
.x-arch{position:absolute;inset-block:1.1rem 0;inset-inline:0;margin-inline:auto;inline-size:min(100%,30rem);block-size:100%;z-index:-1}
main .hero.hero.hero .hero-inner{--logo-ink:#FBF6EA;--logo-paper:#0C2F28;color:#FBF6EA;padding:4rem 1.25rem 1.7rem;gap:.55rem;max-inline-size:34rem;margin-inline:auto}
main .hero.hero.hero .hero-inner>.wordmark{block-size:3.6rem;inline-size:auto}
main .hero.hero.hero .hero-mark svg{block-size:3rem;inline-size:auto}
main .hero.hero.hero h1{color:#fff;font-size:1.2rem;font-weight:600}
main .hero.hero.hero .sub{color:#CFE3DA;font-size:.84rem}
main .hero.hero.hero .hero-search.hero-search{inline-size:100%;margin-block:1.1rem .2rem;background:rgb(255 255 255/.12);border:1px solid rgb(255 255 255/.22);box-shadow:inset 0 1px 0 rgb(255 255 255/.12);color:#E7CE93;backdrop-filter:blur(8px)}
main .hero.hero.hero .hero-search input{color:#fff;min-block-size:3.25rem}main .hero.hero.hero .hero-search input::placeholder{color:#D7E6DF;opacity:1}
main .hero.hero.hero .cta.cta{align-self:stretch;margin-block-start:.6rem;gap:.6rem;flex-wrap:nowrap}
main .hero.hero.hero .cta .btn.btn{flex:1 1 0;min-inline-size:0;min-block-size:3.3rem;border-radius:1.15rem;border:0;justify-content:center}
main .hero.hero.hero .cta .btn-primary.btn{background:linear-gradient(180deg,#F0D9A0,#D3B77A);color:#1d2a20;box-shadow:0 12px 24px -14px rgb(0 0 0/.7)}
main .hero.hero.hero .cta .btn-glass.btn{background:rgb(255 255 255/.1);color:#FBF6EA;box-shadow:inset 0 0 0 1px rgb(255 255 255/.24)}
main .hero.hero.hero .popular.popular{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;margin-inline:-1.25rem;padding-inline:1.25rem;align-self:stretch;scrollbar-width:none;margin-block-start:.7rem}
main .hero.hero.hero .chip-link.chip-link{flex:none;background:rgb(255 255 255/.08);border-color:rgb(255 255 255/.16);color:#EAF3EF}
main .hero.hero.hero .chip-strong.chip-strong{background:#FBF6EA;color:#0C2F28;border-color:transparent}
main .ig--line{margin-block-start:.9rem}
main .daily.daily.daily{border:0;border-radius:1.6rem;padding:1.2rem 1.1rem;background:linear-gradient(180deg,#FBF6EA,#fff);box-shadow:0 0 0 1px #eadfc6,0 18px 34px -28px rgb(90 60 10/.6)}
:root[data-theme=dark] main .daily.daily.daily{background:linear-gradient(180deg,#2d2c29,#26282c);box-shadow:0 0 0 1px #45413a}
${tiles}
@media(min-width:56rem){main .hero.hero.hero .hero-card.hero-card{border-radius:0 0 3rem 3rem}main .hero.hero.hero .popular.popular{justify-content:center}}`,
  },
  // 2. The board: what a person came for, in cards of different sizes, the sections in tabs.
  board: {
    dom: `(() => { const inner=document.querySelector(".hero-inner"), cta=document.querySelector(".cta"), s=document.querySelector(".hero-search"), lang=document.documentElement.lang;
      const L=(h)=>{const a=[...document.querySelectorAll(".tile")].find((x)=>x.getAttribute("href").endsWith(h));return a&&{href:a.getAttribute("href"),t:a.innerText.trim(),src:a.querySelector("img").src,c:a.style.getPropertyValue("--c")}};
      const day=document.createElement("p"); day.className="x-day"; const f=(o)=>new Intl.DateTimeFormat(lang==="ar"?"ar-EG-u-"+o:lang+"-u-"+o,o.includes("islamic")?{day:"numeric",month:"long",year:"numeric"}:{weekday:"long",day:"numeric",month:"long"}).format(new Date());
      day.innerHTML="<span>"+f("ca-islamic-umalqura")+"</span><span>"+f("ca-gregory")+"</span>"; inner.prepend(day);
      inner.querySelector(".hero-mark").remove(); inner.querySelector(".wordmark").remove(); cta.before(s);
      const w=document.createElement("div"); w.className="x-more"; for(const h of ["/prayer","/reciters","/adhkar"]){const x=L(h); if(!x)continue; w.insertAdjacentHTML("beforeend",'<a class="x-mini" style="--c:'+x.c+'" href="'+x.href+'"><img src="'+x.src+'" width="40" height="40" alt=""><span>'+x.t+"</span></a>");}
      cta.after(w); const play=cta.querySelector("[data-hero-play]"), read=cta.querySelector("[data-hero-read]"); cta.prepend(read);
      play.insertAdjacentHTML("beforeend",'<span class="x-wave" aria-hidden="true">'+[9,16,24,13,28,19,11,22,30,15,8,18,25,12].map((n)=>'<i style="block-size:'+n+'px"></i>').join("")+"</span>");
      read.insertAdjacentHTML("afterbegin", ${JSON.stringify(arch)}); document.querySelector(".popular-label")?.remove();
      const root=document.querySelector("[data-tiles-root]"), gs=[...root.querySelectorAll(".tile-group")]; const tabs=document.createElement("div"); tabs.className="x-tabs"; gs.forEach((g,i)=>{const b=document.createElement("button"); b.type="button"; b.textContent=g.querySelector("h3").textContent; b.setAttribute("aria-pressed",String(!i)); b.onclick=()=>{gs.forEach((q)=>q.hidden=q!==g); tabs.querySelectorAll("button").forEach((q)=>q.setAttribute("aria-pressed",String(q===b)));}; tabs.append(b); g.hidden=i>0;}); root.querySelector(".sections-title").after(tabs); })()`,
    css: `
main .hero.hero.hero{padding-block:.4rem 0}
main .hero.hero.hero .hero-card.hero-card{background:none;border:0;box-shadow:none;border-radius:0;overflow:visible}main .hero.hero.hero .hero-card.hero-card::after{display:none}
main .hero.hero.hero .hero-inner{align-items:stretch;text-align:start;padding:.6rem 0 .4rem;gap:.3rem}
.x-day{display:flex;justify-content:space-between;gap:.5rem;margin:0;font-size:.8rem;font-weight:600;color:var(--color-accent)}.x-day span+span{color:var(--color-text-muted);font-weight:400}
main .hero.hero.hero h1{font-size:1.75rem;font-weight:700;letter-spacing:-.01em;line-height:1.4}
main .hero.hero.hero .sub{font-size:.84rem}
main .hero.hero.hero .hero-search.hero-search{inline-size:100%;margin-block:.8rem .75rem;border:0;border-radius:1.2rem;background:var(--color-surface);box-shadow:inset 0 0 0 1px var(--color-border)}
main .hero.hero.hero .hero-search input{min-block-size:3.3rem}
main .hero.hero.hero .cta.cta{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:.65rem;margin:0}
main .hero.hero.hero .cta .btn.btn{position:relative;overflow:hidden;isolation:isolate;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;min-block-size:10rem;padding:1rem;border:0;border-radius:1.6rem;text-align:start;white-space:normal}
main .hero.hero.hero .cta .btn-glass.btn{color:#FBF6EA;background:radial-gradient(90% 70% at 20% 100%,#1b8a70,transparent),linear-gradient(160deg,#0C2F28,#14594a);box-shadow:0 20px 34px -24px rgb(8 48 38/.9)}
main .hero.hero.hero .cta .btn-glass .x-arch{position:absolute;inset-block:.5rem auto;inset-inline-end:-22%;inset-inline-start:auto;inline-size:88%;block-size:100%;z-index:-1;opacity:.85}
main .hero.hero.hero .cta .btn-primary.btn{color:#2a2008;background:linear-gradient(160deg,#F6E6BE,#DDBF7C);box-shadow:0 20px 34px -24px rgb(120 85 20/.9)}
main .hero.hero.hero .cta.cta .btn.btn>svg:not(.x-arch){inline-size:1.25rem;block-size:1.25rem;padding:.6rem;box-sizing:content-box;border-radius:50%;background:rgb(255 255 255/.16)}
main .hero.hero.hero .cta.cta .btn-primary.btn-primary.btn>svg:not(.x-arch){background:#2a2008;color:#F6E6BE}
main .hero.hero.hero .cta .cta-label{display:grid;gap:.1rem;font-size:.92rem;font-weight:600;line-height:1.4}
main .hero.hero.hero .cta .cta-dot{display:none}main .hero.hero.hero .cta .cta-place{font-size:1.25rem!important;font-weight:700;white-space:nowrap}
.x-wave{position:absolute;inset-block-start:1.35rem;inset-inline-end:1rem;display:flex;align-items:center;gap:3px;block-size:32px;opacity:.5}.x-wave i{inline-size:3px;border-radius:3px;background:currentColor}
.x-more{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.65rem;margin-block-start:.65rem}
.x-mini{display:grid;justify-items:start;gap:.5rem;padding:.8rem;border-radius:1.3rem;color:var(--color-text);text-decoration:none;font-size:.84rem;font-weight:600;line-height:1.35;background:color-mix(in srgb,var(--c) 12%,var(--color-bg))}
:root[data-theme=dark] .x-mini{background:color-mix(in srgb,var(--c) 26%,#24272c)}
.x-mini img{inline-size:2.4rem;block-size:2.4rem}
main .hero.hero.hero .popular.popular{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;scrollbar-width:none;margin-block-start:.8rem;border-radius:1rem}
main .hero.hero.hero .chip-link.chip-link{flex:none;border:0;background:var(--color-surface)}main .hero.hero.hero .chip-strong.chip-strong{background:var(--color-text);color:var(--color-bg)}
main .daily.daily.daily{border:0;border-radius:1.6rem;padding:1.2rem 1.1rem;box-shadow:none;background:var(--color-surface)}
.x-tabs{display:flex;gap:.25rem;overflow-x:auto;scrollbar-width:none;padding:.3rem;border-radius:1.2rem;background:var(--color-surface);margin-block-end:.8rem}
.x-tabs button{flex:1 0 auto;min-block-size:2.75rem;padding:.3rem .8rem;border:0;border-radius:.95rem;background:none;color:var(--color-text-muted);font:inherit;font-size:.84rem;font-weight:600}
.x-tabs button[aria-pressed=true]{background:var(--color-bg);color:var(--color-text);box-shadow:0 4px 12px -6px rgb(0 0 0/.35)}
main .tile-group .tile-group-title{display:none!important}main .tile-group[hidden]{display:none}
${tiles}
main .tile-group{margin:0!important}
main .hero.hero.hero .hero-inner,main .hero.hero.hero .popular.popular,.x-tabs{min-inline-size:0;max-inline-size:100%}main .hero.hero.hero .popular.popular{padding-block-end:.35rem}@media(max-width:23rem){.x-wave i:nth-child(n+8){display:none}}@media(min-width:56rem){main .hero.hero.hero .cta .btn.btn{min-block-size:12rem}.x-day{justify-content:flex-start;gap:1.2rem}}`,
  },
  // 3. The page: white space, the ayah large, the sections as clear rows.
  page: {
    dom: `(() => { const inner=document.querySelector(".hero-inner"); inner.querySelector(".cta").before(document.querySelector(".hero-search")); document.querySelector(".popular-label")?.remove(); const d=document.querySelector(".daily"); const t=d.querySelector(".daily-text"); t.insertAdjacentHTML("beforebegin",'<svg class="x-orn" viewBox="0 0 120 24" width="120" height="24" aria-hidden="true"><g fill="none" stroke="currentColor"><path d="M0 12h42M78 12h42"/><rect x="53" y="5" width="14" height="14"/><rect x="53" y="5" width="14" height="14" transform="rotate(45 60 12)"/></g></svg>'); })()`,
    css: `
main .hero.hero.hero{padding-block:0}
main .hero.hero.hero .hero-card.hero-card{background:none;border:0;box-shadow:none;border-radius:0}main .hero.hero.hero .hero-card.hero-card::after{display:none}
main .hero.hero.hero .hero-inner{padding:1.5rem 0 .6rem;gap:.35rem}
main .hero.hero.hero .hero-mark{display:none}main .hero.hero.hero .hero-inner>.wordmark{block-size:4.4rem;inline-size:auto;max-inline-size:86vw}
main .hero.hero.hero h1{font-size:1.08rem;font-weight:400;color:var(--color-text-muted)}main .hero.hero.hero .sub{display:none}
main .hero.hero.hero .hero-search.hero-search{inline-size:100%;margin-block:1.1rem .5rem;border:0;border-block-end:2px solid var(--color-text);border-radius:0;box-shadow:none;background:none;padding-inline:.2rem;color:var(--color-text)}
main .hero.hero.hero .hero-search input{min-block-size:3.2rem;font-size:1.05rem}
main .hero.hero.hero .cta.cta{align-self:stretch;margin-block-start:.6rem;flex-wrap:nowrap;gap:.6rem}
main .hero.hero.hero .cta .btn.btn{flex:1 1 0;min-inline-size:0;min-block-size:3.3rem;border-radius:999px;border:0;box-shadow:none;justify-content:center}
main .hero.hero.hero .cta .btn-primary.btn{background:var(--color-text);color:var(--color-bg)}main .hero.hero.hero .cta .btn-glass.btn{background:var(--color-surface);color:var(--color-text)}
main .hero.hero.hero .popular.popular{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;align-self:stretch;scrollbar-width:none;margin-block-start:.6rem;gap:1.1rem}
main .hero.hero.hero .chip-link.chip-link{flex:none;padding:.5rem 0;border:0;background:none;color:var(--color-text-muted);font-weight:400}main .hero.hero.hero .chip-strong.chip-strong{color:var(--color-link);font-weight:600}
main .daily.daily.daily{border:0;border-radius:0;box-shadow:none;margin-inline:-1rem;padding:1.6rem 1.25rem;background:#FBF7EC}
:root[data-theme=dark] main .daily.daily.daily{background:#26241f}
main .daily.daily.daily .daily-text.daily-text{font-size:1.95rem;line-height:2.15}
.x-orn{justify-self:center;color:#B88F3E}
main .daily.daily.daily .daily-tafsir{text-align:center}main .daily.daily.daily .daily-actions{justify-content:center}
main .tile-group.tile-group .tiles.tiles{grid-template-columns:repeat(2,1fr);gap:0 1.2rem}
main .tile-group.tile-group .tiles.tiles .tile.tile{flex-direction:row;justify-content:flex-start;gap:.7rem;text-align:start;padding:.55rem 0;border:0;border-block-end:1px solid var(--color-border);border-radius:0;box-shadow:none;background:none;font-size:.92rem;line-height:1.35;min-block-size:3.6rem}
main .tile .tile-icon.cl .cicon.cicon{inline-size:2.5rem;block-size:2.5rem;filter:none}
main .tile-group.tile-group .tile-group-title{font-size:1.3rem;font-weight:700;color:var(--color-text)}main .tile-group.tile-group .tile-group-title::after{display:none}
@media(min-width:56rem){main .tile-group.tile-group .tiles.tiles{grid-template-columns:repeat(4,1fr)}main .daily.daily.daily{margin-inline:0;border-radius:1.6rem}}`,
  },
};
