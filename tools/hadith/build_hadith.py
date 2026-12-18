import json, re, sys
sys.path.insert(0,'.')
from titles import BUKHARI, MUSLIM
# Source: https://github.com/fawazahmed0/hadith-api (Unlicense), files editions/ara-{bukhari,muslim,nawawi}.min.json
import os
SRC=os.environ.get('HADITH_API_EDITIONS','editions')
def clean(t):
    t=t.replace('\u200f','').replace('\u200e','')
    t=re.sub(r'\s+',' ',t).strip()
    return t
def numstr(x):
    if isinstance(x,float):
        i=int(x); sub=round((x-i)*10) if round((x-i)*10)==round((x-i)*10,3) else None
        return f"{i}" if not sub else f"{i}.{sub}"
    return str(x)
out={}
# Bukhari
d=json.load(open(f'{SRC}/ara-bukhari.min.json'))
en=d['metadata']['sections']
books={}
for h in d['hadiths']:
    t=clean(h['text'])
    if not t: continue
    b=h['reference']['book']
    if b==0:
        # Some hadith carry no book in the source: their number places them (section ranges).
        n=h['arabicnumber']
        b=next((int(k) for k,r in d['metadata']['section_details'].items() if int(k) and r['arabicnumber_first']<=n<=r['arabicnumber_last']),0)
        if b==0: continue
    books.setdefault(b,[]).append([numstr(h['arabicnumber']), t])
for b in books: books[b].sort(key=lambda x: float(x[0]))
out['bukhari']={'books':[{'n':b,'ar':BUKHARI[b-1],'en':en[str(b)].strip(),'h':books[b]} for b in sorted(books)]}
# Muslim: one entry per Abd al-Baqi number (all its narrations together, in source order);
# narrations without a number belong to the one before. Sorted by number.
d=json.load(open(f'{SRC}/ara-muslim.min.json'))
en=d['metadata']['sections']
groups={}; last=None; lastbook=0
for h in d['hadiths']:
    t=clean(h['text'])
    if not t: continue
    a=h.get('arabicnumber')
    b=h['reference']['book']
    if a is None or a=='':
        if last is not None: groups[last][1].append(t)
        continue
    n=int(float(a))
    if b==0 and h['reference']['hadith']==0: b=lastbook
    lastbook=b
    if n not in groups: groups[n]=[b,[]]
    groups[n][1].append(t); last=n
books={}
for n in sorted(groups):
    b,ts=groups[n]
    books.setdefault(b,[]).append([str(n),'\n'.join(ts)])
out['muslim']={'books':[{'n':b,'ar':MUSLIM[b],'en':en[str(b)].strip(),'h':books[b]} for b in sorted(books)]}
# Nawawi
d=json.load(open(f'{SRC}/ara-nawawi.min.json'))
h=[[str(x['hadithnumber']),clean(x['text'])] for x in d['hadiths'] if clean(x['text'])]
out['nawawi']={'books':[{'n':1,'ar':'الأربعون النووية','en':'Forty Hadith of an-Nawawi','h':h}]}
for k,v in out.items():
    print(k, len(v['books']), sum(len(b['h']) for b in v['books']))
json.dump(out, open(os.path.join(os.path.dirname(__file__),'../../data/hadith/collections.json'),'w'), ensure_ascii=False)
import os; 
# sanity: muslim numbers monotonic?
nums=[int(x[0]) for b in out['muslim']['books'] for x in b['h']]
print('muslim first/last', nums[:5], nums[-3:], 'unique', len(set(nums)))
bad=[(i,nums[i-1],nums[i]) for i in range(1,len(nums)) if nums[i]<nums[i-1]]
print('non-monotonic', len(bad), bad[:5])
