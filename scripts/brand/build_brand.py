"""Builds the Kunuz Al Mihrab brand files: wordmark, app icons, favicon and share images.

Usage: python3 scripts/brand/build_brand.py <fonts-dir>  (fonts-dir holds reem-kufi/ and
ibm-plex-sans-arabic/ woff2 files from @fontsource). Needs: uharfbuzz, fonttools, brotli, cairosvg.
Outputs are written to the current directory; copy them into apps/website/public.
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
FONTS = sys.argv[1] if len(sys.argv) > 1 else "fonts"
from wordmark import shape
import cairosvg
KUFI=FONTS+'/reem-kufi/reem-kufi-arabic-700-normal.woff2'
KUFI_LAT=FONTS+'/reem-kufi/reem-kufi-latin-700-normal.woff2'
PLEX=FONTS+'/ibm-plex-sans-arabic/ibm-plex-sans-arabic-arabic-500-normal.woff2'
PLEX_LAT=FONTS+'/ibm-plex-sans-arabic/ibm-plex-sans-arabic-latin-500-normal.woff2'
GOLD='<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6E3AE"/><stop offset=".55" stop-color="#E2BC6E"/><stop offset="1" stop-color="#B8893A"/></linearGradient>'
def spark(cx,cy,r,fill):
    k=r*0.28
    return f'<path d="M{cx} {cy-r} L{cx+k} {cy-k} L{cx+r} {cy} L{cx+k} {cy+k} L{cx} {cy+r} L{cx-k} {cy+k} L{cx-r} {cy} L{cx-k} {cy-k}Z" fill="{fill}"/>'

d,w,a,de=shape(KUFI,'كنوز المحراب',100)
# --- wordmark: text + small emerald sparkle (treasure) above the start of the word
pad=8; H=a+de; W=w+pad*2+26
wm_paths=d
json.dump({"d":d,"w":w,"a":a,"de":de},open('wordmark.json','w'))
def wordmark_svg(fill='url(#gold)', bg=None):
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {H:.1f}"><defs>{GOLD}</defs>'
    if bg: s+=f'<rect width="100%" height="100%" fill="{bg}"/>'
    s+=f'<g transform="translate({pad},{a:.1f})"><path d="{d}" fill="{fill}"/></g>'
    s+=spark(W-12, 20, 11, '#2ED3A2')+'</svg>'
    return s
open('wordmark-gold.svg','w').write(wordmark_svg())

# --- app icon: two-line stack كنوز / المحراب on dark tile with glow
d1,w1,a1,de1=shape(KUFI,'كنوز',100)
d2,w2,a2,de2=shape(KUFI,'المحراب',100)
def icon_svg(size=512, maskable=False):
    S=512
    inner = 0.70 if maskable else 0.80
    # scale lines to fit width
    lw=max(w1,w2); scale=(S*inner)/lw
    h1=(a1+de1)*scale*0.78; 
    total = 100*scale*0.95 + 100*scale*0.95
    y0=(S-total)/2-18
    l1x=(S-w1*scale)/2; l2x=(S-w2*scale)/2
    s=f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {S} {S}"><defs>{GOLD}<radialGradient id="glow" cx=".7" cy=".2" r=".8"><stop offset="0" stop-color="#1E7A5F"/><stop offset=".55" stop-color="#0B1F19"/><stop offset="1" stop-color="#060D0B"/></radialGradient></defs>'
    s+=f'<rect width="{S}" height="{S}" rx="{0 if maskable else 112}" fill="url(#glow)"/>'
    s+=f'<g transform="translate({l1x:.1f},{y0+ a1*scale*0.95:.1f}) scale({scale:.4f})"><path d="{d1}" fill="url(#gold)"/></g>'
    s+=f'<g transform="translate({l2x:.1f},{y0+ 100*scale*0.95 + a2*scale*0.9:.1f}) scale({scale:.4f})"><path d="{d2}" fill="url(#gold)"/></g>'
    s+=spark(S*0.5, y0-10 if not maskable else y0-6, 22 if not maskable else 18, '#2ED3A2')
    return s+'</svg>'
open('icon.svg','w').write(icon_svg())
open('icon-maskable.svg','w').write(icon_svg(maskable=True))
for n,sz,m in (('icon-512',512,False),('icon-192',192,False),('apple-touch-icon',180,False),('favicon-32',32,False),('icon-maskable-512',512,True)):
    cairosvg.svg2png(bytestring=icon_svg(sz,m).encode(), write_to=f'out-{n}.png', output_width=sz, output_height=sz)

def line(items,font,f,y,fill,rtl,W2):
    # Text pieces shaped with the font; punctuation the Arabic subset lacks is drawn as shapes.
    pieces=[]
    for it in items:
        if it=='·': pieces.append(('dot',40))
        elif it=='…': pieces.append(('ell',60))
        elif it=='—': pieces.append(('dash',70))
        else:
            d0,w0,_,_=shape(font,it,100); pieces.append(('t',w0+0,d0))
    gap=22
    total=sum(p[1] for p in pieces)+gap*(len(pieces)-1)
    x=(W2/f-total)/2
    order=list(reversed(pieces)) if rtl else pieces
    out=''
    for p in order:
        if p[0]=='t': out+=f'<path transform="translate({x:.1f},0)" d="{p[2]}" fill="{fill}"/>'
        elif p[0]=='dot': out+=f'<circle cx="{x+20:.1f}" cy="-24" r="6" fill="#E2BC6E"/>'
        elif p[0]=='ell': out+=''.join(f'<circle cx="{x+12+i*18:.1f}" cy="-6" r="5" fill="{fill}"/>' for i in range(3))
        elif p[0]=='dash': out+=f'<rect x="{x+8:.1f}" y="-28" width="54" height="5" rx="2" fill="#E2BC6E"/>'
        x+=p[1]+gap
    return f'<g transform="translate(0,{y}) scale({f})">{out}</g>'

# --- OG images 1200x630
def og(lang):
    W2,H2=1200,630
    sc=1.9
    s=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W2}" height="{H2}" viewBox="0 0 {W2} {H2}"><defs>{GOLD}<radialGradient id="bg" cx=".8" cy=".1" r="1"><stop offset="0" stop-color="#145B47"/><stop offset=".5" stop-color="#0A1A15"/><stop offset="1" stop-color="#050B09"/></radialGradient><pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#ffffff" opacity=".07"/></pattern></defs>'
    s+=f'<rect width="{W2}" height="{H2}" fill="url(#bg)"/><rect width="{W2}" height="{H2}" fill="url(#dots)"/>'
    s+=f'<g transform="translate({(W2-w*sc)/2:.1f},{250:.1f}) scale({sc})"><path d="{d}" fill="url(#gold)"/></g>'
    s+=spark((W2+w*sc)/2+30, 120, 20, '#2ED3A2')
    if lang=='ar':
        s+=line(['قرآنك وعلمك','…','في جيبك'],PLEX,0.52,400,'#ECF3EF',True,W2)
        s+=line(['اسمع','·','اقرأ','·','احفظ','·','افهم','—','أونلاين وأوفلاين'],PLEX,0.3,470,'#9BB0A7',True,W2)
    else:
        s+=line(['Your Quran and knowledge, right in your pocket'],PLEX_LAT,0.46,400,'#ECF3EF',False,W2)
        s+=line(['Listen · Read · Memorize · Understand — online & offline'],PLEX_LAT,0.3,470,'#9BB0A7',False,W2)
    s+=f'<g transform="translate({(W2-shape(PLEX_LAT,"kunuzalmihrab.com",100)[1]*0.26)/2:.1f},570) scale(.26)"><path d="{shape(PLEX_LAT,"kunuzalmihrab.com",100)[0]}" fill="#2ED3A2"/></g>'
    return s+'</svg>'
for l in ('ar','en'):
    cairosvg.svg2png(bytestring=og(l).encode(), write_to=f'out-og-{l}.png', output_width=1200, output_height=630)
print('done', round(w), round(a), round(de))
