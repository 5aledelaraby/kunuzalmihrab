export const css = `
main#content{padding:0!important}
.h{--g:8px;color:var(--color-text)}
.h *{box-sizing:border-box}
.h-first{position:relative;isolation:isolate;overflow:hidden;display:grid;align-content:end;justify-items:center;text-align:center;block-size:clamp(400px,calc(100svh - 264px),480px);margin-block-end:16px;padding:0 16px 24px;background:linear-gradient(180deg,#17473A,#0B2A21);color:#F6F2E9;--logo-ink:#F6F2E9}
.h-pic{position:absolute;z-index:-1;inset-block-start:0;left:50%;translate:-50% 0;block-size:calc(100% - 192px);inline-size:auto;max-inline-size:none;aspect-ratio:16/9;-webkit-mask-image:linear-gradient(#000 82%,transparent);mask-image:linear-gradient(#000 82%,transparent)}
.h-more{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:0;padding:8px 16px 48px}
.h-more a{display:flex;align-items:center;justify-content:center;gap:8px;block-size:48px;font-size:16px;line-height:24px;font-weight:600;color:var(--color-primary);text-decoration:none}
.h-more svg{inline-size:16px;block-size:16px;flex:none}
@media(max-width:55.99rem){.h-pic.wide{display:none}}@media(min-width:56rem){.h-pic.mid{display:none}}
.h-words{display:grid;justify-items:center;inline-size:100%}
.h h1{margin:0;line-height:0}.h h1 .wordmark{block-size:64px;inline-size:auto}
.h-line{margin:8px 0 0;font-size:16px;line-height:24px;color:#D5E2DB}
.h-cta{display:grid;grid-template-columns:1fr 1fr;gap:16px;inline-size:100%;max-inline-size:400px;margin-block-start:24px}
.b{display:flex;align-items:center;justify-content:center;gap:8px;block-size:56px;padding-inline:16px;border:1px solid transparent;border-radius:16px;font-family:inherit;font-weight:600;font-size:20px;line-height:24px;text-decoration:none;background:var(--color-primary);color:var(--color-on-primary)}
.b svg{inline-size:24px;block-size:24px;flex:none}
.b.two{background:transparent;color:var(--color-text);border-color:color-mix(in srgb,var(--color-text) 32%,transparent)}
.h-first .b{background:#F6F2E9;color:#123F35}.h-first .b.two{background:transparent;color:#F6F2E9;border-color:rgb(246 242 233/.5)}
.b.b.press{transform:scale(.97);background:#D9D3C4}.b.b.two.press{background:rgb(246 242 233/.18);border-color:#F6F2E9}
.b.load{opacity:.92}.b .sp{inline-size:20px;block-size:20px;border-radius:50%;border:2px solid currentColor;border-inline-start-color:transparent}
.b.b.b.err{background:transparent;color:#FFB4AB;border-color:#FFB4AB}
.b.b.b.none{background:rgb(255 255 255/.08);color:#B9CBC2;border-color:transparent}
.b small{font-size:16px;font-weight:600}
.h-four{display:grid;grid-template-columns:1fr 1fr;gap:16px;list-style:none;margin:0;padding:0 16px}
.h-four a{display:grid;justify-items:center;align-content:center;gap:16px;block-size:160px;border-radius:16px;background:var(--color-surface);color:var(--color-text);text-decoration:none;font-size:16px;line-height:24px;font-weight:600}
.h-four img{inline-size:72px;block-size:72px}
.site-header.site-header{background:#17473A!important;border-color:transparent!important;box-shadow:none!important;animation:none!important;color:#F6F2E9;--logo-ink:#F6F2E9;--logo-paper:#17473A}.site-header.site-header nav a,.site-header.site-header nav summary{color:#D5E2DB!important}.site-header .btn-icon.btn-icon{background:rgb(255 255 255/.1)!important;color:#F6F2E9!important}.site-header .brand .wordmark{display:none}.site-header .brand .star svg{block-size:40px;inline-size:40px;display:block}
.tabbar .tab svg{color:var(--color-text-muted)!important}.tabbar .tab[aria-current] ,.tabbar .tab[aria-current] svg{color:var(--color-primary)!important}
body,main{background:var(--color-bg)!important}
.site-footer{margin-block-start:0!important}.site-footer .foot-title{color:var(--color-text)!important}.site-header nav a::before,.site-header nav summary::before,.site-header nav a .dot{background:rgb(255 255 255/.25)!important}.site-header .btn-icon{border-color:transparent!important}
@media(min-width:56rem){
.h-first{block-size:560px;align-content:center;justify-items:start;text-align:start;padding:0 max(24px,calc((100% - 1200px)/2));margin-block-end:48px}
.h-pic{translate:none;block-size:100%;left:max(0px,calc((100% - 1440px)/2));-webkit-mask-image:linear-gradient(90deg,#000 62%,transparent);mask-image:linear-gradient(90deg,#000 62%,transparent)}
.h-words{justify-items:start;inline-size:464px}.h h1 .wordmark{block-size:112px;margin-inline-start:-8px}
.h-line{margin-block-start:16px;font-size:20px;line-height:32px}.h-cta{margin-block-start:32px}
.h-four{max-inline-size:1248px;margin-inline:auto!important}
.h-four{grid-template-columns:repeat(4,1fr);gap:24px;padding:0 24px}.h-more{display:flex;justify-content:center;gap:48px;padding:24px 24px 56px}.h-more a{font-size:20px;line-height:32px}.h-four a{block-size:184px;font-size:20px}.h-four img{inline-size:88px;block-size:88px}
}`;
export const book = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6c-2-1.4-4.700-2-8-2v14c3.300 0 6 .6 8 2 2-1.400 4.700-2 8-2V4c-3.300 0-6 .6-8 2Zm0 0v14"/></svg>';
export const play = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.200v13.600c0 .8.900 1.300 1.600.8l10-6.800c.6-.4.6-1.200 0-1.600l-10-6.800C8.900 3.900 8 4.400 8 5.200Z"/></svg>';
export const go = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
export const find = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/></svg>';
