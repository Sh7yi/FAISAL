# Independent reference for the indicator tests (pandas, written from the textbook definitions).
import sys,json,numpy as np,pandas as pd
d=pd.DataFrame(json.load(sys.stdin),columns=list('tohlcv')); c,h,l,v,o=d.c,d.h,d.l,d.v,d.o; day=d.t//86400000; tp=(h+l+c)/3
def wil(x,n):
    x=x.copy(); s=x.first_valid_index(); r=pd.Series(np.nan,index=x.index); r[s+n-1]=x[s:s+n].mean() if False else x.iloc[s:s+n].mean()
    for i in range(s+n,len(x)): r[i]=r[i-1]+(x[i]-r[i-1])/n
    return r
def em(x,n):
    s=x.first_valid_index(); r=pd.Series(np.nan,index=x.index); r[s+n-1]=x.iloc[s:s+n].mean(); a=2/(n+1)
    for i in range(s+n,len(x)): r[i]=r[i-1]*(1-a)+a*x[i]
    return r
wm=lambda x,n:x.rolling(n).apply(lambda w:np.dot(w,np.arange(1,n+1))/(n*(n+1)/2),raw=True)
tr=pd.concat([h-l,(h-c.shift()).abs(),(l-c.shift()).abs()],axis=1).max(axis=1); dc=c.diff(); up=wil(dc.clip(lower=0),14); dn=wil((-dc).clip(lower=0),14); rsi=100-100/(1+up/dn)
R={}
vw=(tp*v).groupby(day).cumsum()/v.groupby(day).cumsum(); sg=np.sqrt(((tp**2*v).groupby(day).cumsum()/v.groupby(day).cumsum()-vw**2).clip(lower=0)); R['vwap']=[vw,vw+sg,vw-sg]
R['twap']=[((o+h+l+c)/4).groupby(day).expanding().mean().reset_index(level=0,drop=True)]
R['ema']=[em(c,21)]; R['sma']=[c.rolling(50).mean()]; R['wma']=[wm(c,21)]; R['hma']=[wm(2*wm(c,10)-wm(c,21),4)]
m=c.rolling(20).mean(); s=c.rolling(20).std(ddof=0); R['bb']=[m,m+2*s,m-2*s]; a=wil(tr,20); e=em(c,20); R['kc']=[e,e+2*a,e-2*a]; R['dc']=[h.rolling(20).max(),l.rolling(20).min()]
f=lambda n:(h.rolling(n).max()+l.rolling(n).min())/2; R['ichi']=[f(9),f(26),((f(9)+f(26))/2).shift(26),f(52).shift(26)]
R['rsi']=[rsi]; mac=em(c,12)-em(c,26); sig=em(mac,9); R['macd']=[mac-sig,mac,sig]; R['atr']=[wil(tr,14)]
u=h.diff(); w=-l.diff(); p=pd.Series(np.where((u>w)&(u>0),u,0.0)); q=pd.Series(np.where((w>u)&(w>0),w,0.0)); p[0]=q[0]=np.nan; t2=tr.copy(); t2[0]=np.nan; A=wil(t2,14); P=100*wil(p,14)/A; Q=100*wil(q,14)/A; R['adx']=[wil(100*(P-Q).abs()/(P+Q),14),P,Q]
R['obv']=[(np.sign(dc).fillna(0)*v).cumsum()]; mf=tp*v; pos=mf.where(tp.diff()>0,0.0).rolling(14).sum(); neg=mf.where(tp.diff()<0,0.0).rolling(14).sum(); mfi=100-100/(1+pos/neg); mfi[:14]=np.nan; R['mfi']=[mfi]
R['mom']=[c-c.shift(10)]; R['roc']=[100*(c/c.shift(10)-1)]; R['rvol']=[v/v.rolling(20).mean().shift()]; H,L=h.rolling(14).max(),l.rolling(14).min(); R['wr']=[-100*(H-c)/(H-L)]
st=100*(rsi-rsi.rolling(14).min())/(rsi.rolling(14).max()-rsi.rolling(14).min()); k=st.rolling(3).mean(); R['srsi']=[k,k.rolling(3).mean()]; R['chop']=[100*np.log10(tr.rolling(14).sum()/(H-L))/np.log10(14)]
R['z']=[(c-c.rolling(50).mean())/c.rolling(50).std(ddof=0)]; R['hv']=[np.log(c).diff().rolling(30).std()*np.sqrt(365*1440)*100]
at=wil(tr,10); mid=(h+l)/2; U=D=np.nan; dr=1; z=[]
for i in range(len(c)):
    if np.isnan(at[i]): z.append(np.nan); continue
    b1,b2=mid[i]+3*at[i],mid[i]-3*at[i]; pc=c[i-1]
    U=b1 if np.isnan(U) or b1<U or pc>U else U; D=b2 if np.isnan(D) or b2>D or pc<D else D
    if dr==1 and c[i]<D: dr=-1
    elif dr==-1 and c[i]>U: dr=1
    z.append(D if dr==1 else U)
R['st']=[pd.Series(z)]
print(json.dumps({k:[[None if not np.isfinite(x) else float(x) for x in s] for s in a] for k,a in R.items()}))
