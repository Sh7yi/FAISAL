// Technical indicators. Every value at index i uses bars 0..i only.
const N=NaN,F=Number.isFinite;
export const sma=(x,n)=>{const o=Array(x.length).fill(N);let s=0,c=0;for(let i=0;i<x.length;i++){if(F(x[i])){s+=x[i];c++}if(i>=n&&F(x[i-n])){s-=x[i-n];c--}if(c===n)o[i]=s/n}return o};
export const ema=(x,n,a=2/(n+1))=>{const o=Array(x.length).fill(N);let e=N,s=0,c=0;for(let i=0;i<x.length;i++){if(!F(x[i]))continue;if(!F(e)){s+=x[i];if(++c===n){e=s/n;o[i]=e}}else{e+=a*(x[i]-e);o[i]=e}}return o};
export const rma=(x,n)=>ema(x,n,1/n);
export const wma=(x,n)=>x.map((_,i)=>{if(i<n-1)return N;let s=0;for(let j=0;j<n;j++)s+=x[i-j]*(n-j);return s/(n*(n+1)/2)});
export const hma=(x,n)=>{const a=wma(x,Math.floor(n/2)),b=wma(x,n),d=a.map((v,i)=>2*v-b[i]),k=Math.floor(Math.sqrt(n)),f=d.findIndex(F);if(f<0)return x.map(()=>N);return[...Array(f).fill(N),...wma(d.slice(f),k)]};
export const stdev=(x,n)=>{const m=sma(x,n);return x.map((_,i)=>{if(!F(m[i]))return N;let s=0;for(let j=i-n+1;j<=i;j++)s+=(x[j]-m[i])**2;return Math.sqrt(s/n)})};
export const hh=(x,n)=>x.map((_,i)=>i<n-1?N:Math.max(...x.slice(i-n+1,i+1))),ll=(x,n)=>x.map((_,i)=>i<n-1?N:Math.min(...x.slice(i-n+1,i+1)));
export const tr=B=>B.map((b,i)=>i?Math.max(b.h-b.l,Math.abs(b.h-B[i-1].c),Math.abs(b.l-B[i-1].c)):b.h-b.l);
const C=B=>B.map(b=>b.c),H=B=>B.map(b=>b.h),L=B=>B.map(b=>b.l),HL3=B=>B.map(b=>(b.h+b.l+b.c)/3);
export const rsiArr=(x,n)=>{const u=x.map((v,i)=>i?Math.max(v-x[i-1],0):N),d=x.map((v,i)=>i?Math.max(x[i-1]-v,0):N),a=rma(u,n),b=rma(d,n);return a.map((v,i)=>F(v)?b[i]===0?(v===0?50:100):100-100/(1+v/b[i]):N)};
const reset=(B,i,how)=>{if(!i)return true;const d=how==='week'?t=>Math.floor((t/864e5+3)/7):t=>Math.floor(t/864e5);return d(B[i].t)!==d(B[i-1].t)};
export function vwap(B,{from=null,how='day'}={}){let pv=0,v=0,p2=0,on=from===null;const o=[],s=[];B.forEach((b,i)=>{if(from!==null){if(!on&&b.t>=from)on=true}else if(reset(B,i,how)){pv=v=p2=0}if(!on){o.push(N);s.push(N);return}const p=(b.h+b.l+b.c)/3;pv+=p*b.v;v+=b.v;p2+=p*p*b.v;const m=v?pv/v:p;o.push(m);s.push(v?Math.sqrt(Math.max(0,p2/v-m*m)):0)});return[o,s]}
const sh=(x,k)=>x.map((_,i)=>i-k>=0&&i-k<x.length?x[i-k]:N);
// Library: id -> {name, pane, params, calc(B,p) -> [{n:name, v:values, s:style}], note}
export const LIB={
 ribbon:{name:'Five moving averages (EMA ribbon)',pane:0,p:{},f:B=>[9,21,50,100,200].map((n,c)=>({n:'EMA '+n,v:ema(C(B),n),c}))},
 vwap:{name:'Average price of the day (VWAP)',pane:0,p:{bands:1,reset:'day'},f:(B,p)=>{const[m,s]=vwap(B,{how:p.reset});return[{n:'VWAP',v:m,c:0},...(p.bands?[1,2].flatMap(k=>[{n:'+'+k+'σ',v:m.map((x,i)=>x+k*s[i]),c:0,d:1},{n:'-'+k+'σ',v:m.map((x,i)=>x-k*s[i]),c:0,d:1}]):[])]},note:'Average price weighted by traded volume since the reset.'},
 avwap:{name:'Average price from a moment you choose',pane:0,p:{from:0},f:(B,p)=>[{n:'AVWAP',v:vwap(B,{from:p.from})[0],c:1}],note:'The average price from the moment you choose.'},
 twap:{name:'Average price by time (TWAP)',pane:0,p:{},f:B=>{let s=0,n=0;return[{n:'TWAP',v:B.map((b,i)=>{if(reset(B,i)){s=n=0}s+=(b.o+b.h+b.l+b.c)/4;return s/++n}),c:2}]}},
 ema:{name:'Moving average, quick (EMA)',pane:0,p:{n:21},f:(B,p)=>[{n:'EMA '+p.n,v:ema(C(B),p.n),c:3}]},sma:{name:'Moving average, simple (SMA)',pane:0,p:{n:50},f:(B,p)=>[{n:'SMA '+p.n,v:sma(C(B),p.n),c:4}]},
 wma:{name:'Moving average, weighted (WMA)',pane:0,p:{n:21},f:(B,p)=>[{n:'WMA '+p.n,v:wma(C(B),p.n),c:5}]},hma:{name:'Moving average, smooth (HMA)',pane:0,p:{n:21},f:(B,p)=>[{n:'HMA '+p.n,v:hma(C(B),p.n),c:1}]},
 bb:{name:'Usual zone around the average (Bollinger)',pane:0,p:{n:20,k:2},f:(B,p)=>{const m=sma(C(B),p.n),s=stdev(C(B),p.n);return[{n:'BB',v:m,c:2,d:1},{n:'Upper',v:m.map((x,i)=>x+p.k*s[i]),c:2},{n:'Lower',v:m.map((x,i)=>x-p.k*s[i]),c:2}]}},
 kc:{name:'Usual zone by movement (Keltner)',pane:0,p:{n:20,k:2},f:(B,p)=>{const m=ema(C(B),p.n),a=rma(tr(B),p.n);return[{n:'KC',v:m,c:4,d:1},{n:'Upper',v:m.map((x,i)=>x+p.k*a[i]),c:4},{n:'Lower',v:m.map((x,i)=>x-p.k*a[i]),c:4}]}},
 dc:{name:'Highest and lowest of the last bars (Donchian)',pane:0,p:{n:20},f:(B,p)=>[{n:'DC high',v:hh(H(B),p.n),c:5},{n:'DC low',v:ll(L(B),p.n),c:5}]},
 ichi:{name:'Cloud (Ichimoku)',pane:0,p:{a:9,b:26,c:52},f:(B,p)=>{const m=n=>{const x=hh(H(B),n),y=ll(L(B),n);return x.map((v,i)=>(v+y[i])/2)},t=m(p.a),k=m(p.b);return[{n:'Tenkan',v:t,c:3},{n:'Kijun',v:k,c:4},{n:'Span A',v:sh(t.map((v,i)=>(v+k[i])/2),p.b),c:1,d:1},{n:'Span B',v:sh(m(p.c),p.b),c:5,d:1}]},note:'The lagging line is left out, because it would draw future prices on past bars.'},
 st:{name:'Trend line that flips (Supertrend)',pane:0,p:{n:10,k:3},f:(B,p)=>{const a=rma(tr(B),p.n);let u=N,l=N,d=1;return[{n:'Supertrend',v:B.map((b,i)=>{if(!F(a[i]))return N;const m=(b.h+b.l)/2,U=m+p.k*a[i],D=m-p.k*a[i],c=i?B[i-1].c:b.c;u=!F(u)||U<u||c>u?U:u;l=!F(l)||D>l||c<l?D:l;if(d>0&&b.c<l)d=-1;else if(d<0&&b.c>u)d=1;return d>0?l:u}),c:0}]}},
 rsi:{name:'Risen or fallen too fast? (RSI)',pane:1,p:{n:14},f:(B,p)=>[{n:'RSI '+p.n,v:rsiArr(C(B),p.n),c:3}],g:[30,70]},
 macd:{name:'Speed of the move (MACD)',pane:1,p:{a:12,b:26,s:9},f:(B,p)=>{const x=ema(C(B),p.a),y=ema(C(B),p.b),m=x.map((v,i)=>v-y[i]),s=ema(m,p.s);return[{n:'Histogram',v:m.map((v,i)=>v-s[i]),h:1},{n:'MACD',v:m,c:3},{n:'Signal',v:s,c:4}]},g:[0]},
 atr:{name:'Usual size of a bar (ATR)',pane:1,p:{n:14},f:(B,p)=>[{n:'ATR '+p.n,v:rma(tr(B),p.n),c:0}]},
 adx:{name:'How strong is the trend? (ADX)',pane:1,p:{n:14},f:(B,p)=>{const up=B.map((b,i)=>{if(!i)return N;const u=b.h-B[i-1].h,d=B[i-1].l-b.l;return u>d&&u>0?u:0}),dn=B.map((b,i)=>{if(!i)return N;const u=b.h-B[i-1].h,d=B[i-1].l-b.l;return d>u&&d>0?d:0}),a=rma(tr(B).map((v,i)=>i?v:N),p.n),P=rma(up,p.n).map((v,i)=>100*v/a[i]),M=rma(dn,p.n).map((v,i)=>100*v/a[i]);return[{n:'ADX',v:rma(P.map((v,i)=>v+M[i]===0?0:100*Math.abs(v-M[i])/(v+M[i])),p.n),c:0},{n:'+DI',v:P,c:1},{n:'-DI',v:M,c:5}]},g:[25]},
 obv:{name:'Trading added up by direction (OBV)',pane:1,p:{},f:B=>{let s=0;return[{n:'OBV',v:B.map((b,i)=>{if(i)s+=Math.sign(b.c-B[i-1].c)*b.v;return s}),c:3}]}},
 mfi:{name:'Money flowing in or out (MFI)',pane:1,p:{n:14},f:(B,p)=>{const t=HL3(B);return[{n:'MFI',v:B.map((_,i)=>{if(i<p.n)return N;let u=0,d=0;for(let j=i-p.n+1;j<=i;j++){const f=t[j]*B[j].v;if(t[j]>t[j-1])u+=f;else if(t[j]<t[j-1])d+=f}return d===0?(u===0?50:100):100-100/(1+u/d)}),c:4}]},g:[20,80]},
 mom:{name:'Change over the last bars (Momentum)',pane:1,p:{n:10},f:(B,p)=>[{n:'Momentum',v:B.map((b,i)=>i<p.n?N:b.c-B[i-p.n].c),c:3}],g:[0]},roc:{name:'Change in percent (ROC)',pane:1,p:{n:10},f:(B,p)=>[{n:'ROC %',v:B.map((b,i)=>i<p.n?N:100*(b.c/B[i-p.n].c-1)),c:3}],g:[0]},
 rvol:{name:'More trading than usual? (RVOL)',pane:1,p:{n:20},f:(B,p)=>{const m=sma(B.map(b=>b.v),p.n);return[{n:'RVOL',v:B.map((b,i)=>i&&F(m[i-1])&&m[i-1]>0?b.v/m[i-1]:N),c:0}]},g:[1]},
 wr:{name:'Near the high or the low? (Williams %R)',pane:1,p:{n:14},f:(B,p)=>{const x=hh(H(B),p.n),y=ll(L(B),p.n);return[{n:'%R',v:B.map((b,i)=>x[i]===y[i]?-50:-100*(x[i]-b.c)/(x[i]-y[i])),c:5}]},g:[-80,-20]},
 srsi:{name:'Risen or fallen too fast, quicker (StochRSI)',pane:1,p:{n:14,k:3,d:3},f:(B,p)=>{const r=rsiArr(C(B),p.n),s=r.map((v,i)=>{const w=r.slice(Math.max(0,i-p.n+1),i+1);if(w.length<p.n||!w.every(F))return N;const a=Math.min(...w),b=Math.max(...w);return b===a?50:100*(v-a)/(b-a)}),k=sma(s,p.k);return[{n:'%K',v:k,c:3},{n:'%D',v:sma(k,p.d),c:4}]},g:[20,80]},
 chop:{name:'Straight or back and forth? (Choppiness)',pane:1,p:{n:14},f:(B,p)=>{const t=tr(B),x=hh(H(B),p.n),y=ll(L(B),p.n),s=sma(t,p.n);return[{n:'CHOP',v:B.map((_,i)=>!F(s[i])||x[i]===y[i]?N:100*Math.log10(s[i]*p.n/(x[i]-y[i]))/Math.log10(p.n)),c:2}]},g:[38.2,61.8]},
 z:{name:'How far from the average? (Z-score)',pane:1,p:{n:50},f:(B,p)=>{const m=sma(C(B),p.n),s=stdev(C(B),p.n);return[{n:'Z',v:B.map((b,i)=>s[i]>0?(b.c-m[i])/s[i]:N),c:1}]},g:[-2,0,2]},
 hv:{name:'How jumpy? (Volatility)',pane:1,p:{n:30},f:(B,p)=>{const r=B.map((b,i)=>i?Math.log(b.c/B[i-1].c):N),d=B.length>1?B[1].t-B[0].t:6e4,k=Math.sqrt(365*864e5/d)*100;return[{n:'HV % a year',v:r.map((_,i)=>{if(i<p.n)return N;const w=r.slice(i-p.n+1,i+1),m=w.reduce((a,b)=>a+b)/p.n;return k*Math.sqrt(w.reduce((a,b)=>a+(b-m)**2,0)/(p.n-1))}),c:4}]}},
};
