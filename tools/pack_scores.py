# Turns the two raw results of app/research into app/data/scores.json and the tables of docs/RESEARCH.md.
# usage: pack_scores.py events.txt features.txt
import sys,json,re
ROOT=__file__.rsplit('/',2)[0]
L=open(sys.argv[1]).read().split('\n'); H=json.loads(L[0]); rows=[json.loads(x) for x in L[1:] if x]
F=open(sys.argv[2]).read().split('\n'); FH=json.loads(F[0]); R=[x.split(',') for x in F[1:] if x]
src=open(ROOT+'/app/research/micro.js').read(); NAME={m[0]:(m[1],m[2]) for m in re.findall(r"(\w+):\['([^']+)','(way|size)'\]",src)}
S=[r for r in R if r[0]!='F']; Q=[r for r in R if r[0]=='F']; num=lambda x:float(x) if x not in('','NaN','null') else None
P=sorted(num(r[7]) for r in S if num(r[7]) is not None); lim=0
for i,p in enumerate(P):
    if p<=.05*(i+1)/len(P): lim=p
ok=lambda r:num(r[7]) is not None and num(r[7])<=lim and num(r[5])*num(r[6])>0
best=lambda k,kind,hs:max((r for r in S if r[0]==k and r[1]==kind and int(r[2]) in hs),key=lambda r:abs(num(r[4])),default=None)
out=[]; live={}; kept=[]; way=[]
for k,(n,_) in NAME.items():
    d=best(k,'way',(300,900,1800,3600)); z=best(k,'size',(300,900)); dp=[r for r in S if r[0]==k and r[1]=='way' and ok(r)]; sp=[r for r in S if r[0]==k and r[1]=='size' and int(r[2]) in (300,900) and ok(r)]
    q=next((r for r in Q if r[1]==k and r[2]=='300'),None); m=[num(x) for x in q[7:12]] if q else [None]*5
    # Kept when it passes the limit for all tests together, holds in both parts, and the outer fifths differ by at least 8% on the later days.
    use=bool(sp) and all(m) and max(m)-min(m)>=.08
    if dp: way.append(k)
    v='kept' if use else 'too weak' if sp else 'rejected'
    out.append([n,num(d[4]) if d else None,num(z[4]) if z else None,v]); 
    if use: kept.append(k); live[k]={'n':n,'q':[num(x) for x in q[3:7]],'m':m}
out.sort(key=lambda r:({'kept':0,'too weak':1,'rejected':2}[r[3]],-abs(r[2] or 0)))
J={**H,'at':'2026-12-27','rows':rows,'g':{r[0]:r[1] for r in rows},'feats':{'text':f"{len(NAME)} features, measured at {FH['moments']:,} moments on {FH['days']} days. Direction: rank correlation with the price change that followed. Size: rank correlation with how much the next range differed from the expected range.",'rows':out,'note':('No feature told the direction. ' if not way else f'{len(way)} features passed for direction. ')+(f"{len(kept)} added something about the size of the next move." if kept else 'None added anything about the size of the next move that the expected range on the Now page does not already know. So none was put into the app.')+f' {len(S)} tests were counted together.','untested':'Order-book features need past order books, which are not free: queue imbalance, order flow imbalance, microprice, book slope, cancel rate, refill speed and vacuum are shown live in the Market radar without a claim. Lead and lag between markets needs two feeds at once; ATLAS connects to one.'}}
json.dump(J,open(ROOT+'/app/data/scores.json','w'),separators=(',',':'),ensure_ascii=False)
print(H,'limit',lim,'way',way,'kept',kept,len(json.dumps(J)))
det=open(ROOT+'/app/js/core/detect.js').read(); TN={m[0]:m[1] for m in re.findall(r"(\w+):\['([^']+)','",det)}
G={'way':'points the right way','against':'points the wrong way','size':'tells size, not direction','calm':'quieter afterwards','none':'no information found','few':'too few cases'}; B={'rnd':'Random moments','mom1':'Follow the last minute','fade1':'Against the last minute','mom15':'Follow the last 15 minutes','minute':'Every minute, always buy'}
f=lambda x,p='{:.2f}':'–' if x is None else p.format(x)
md=['| Event | Cases | Its way after 1 / 5 / 15 / 30 / 60 min | Average after 15 min, USD | Size after 1 / 5 / 15 min | Result |','|---|---|---|---|---|---|']
for r in rows:
    c=r[3]; md.append(f"| {TN.get(r[0]) or B.get(r[0],r[0])} | {r[2]} | "+(' / '.join('–' if len(x)<5 or not x[1] else f"{x[4]*100:.0f}%" for x in c))+f" | {f(c[2][2]) if len(c[2])>5 else '–'} | "+' / '.join(f(x[8])+'×' if len(x)>8 and x[8] else '–' for x in c[:3])+f" | {G.get(r[1]) if r[0] not in B else 'comparison'} |")
mf=['| Feature | Direction | Size beyond expected | Result |','|---|---|---|---|']+[f"| {a} | {f(b,'{:+.3f}')} | {f(c,'{:+.3f}')} | {v} |" for a,b,c,v in out]
open('/tmp/tab_events.md','w').write('\n'.join(md)); open('/tmp/tab_feats.md','w').write('\n'.join(mf))

# The app shows the ideas in plain words.
P=json.load(open(__file__.replace('pack_scores.py','plain_ideas.json')));S=json.load(open('/home/claude/atlas/app/data/scores.json'));F=S['feats'];F.update({k:P[k] for k in('text','note','untested')})
for r in F['rows']:r[0]=P['names'].get(r[0],r[0])
json.dump(S,open('/home/claude/atlas/app/data/scores.json','w'),ensure_ascii=False,separators=(',',':'))
