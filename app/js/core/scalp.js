// The last seconds of real trades in numbers, for a very fast trader. Live page and research bench use this same code.
// All windows end at `now`; nothing after it is used.
export const W=[3,10,30,60,180],NAMES=[...W.map(w=>'q'+w),...W.map(w=>'r'+w),'r900','i10','i60'],HALF=.05;
const clip=(x,a)=>x>a?a:x<-a?-a:x;
// Per second: b, s = ounces bought and sold in a hurry, nb, ns = number of trades, m = middle price at the end of the second.
// A trade happens at the buy or at the sell price, so half of the usual gap is taken off. Otherwise a jump between the two would look like a move.
export const mid=(p,s,half=HALF)=>p-s*half;
export function features(S,k){// S: arrays b,s,nb,ns (running sums, S.b[k+1]-S.b[j]) and m; k: index of the last finished second
  if(k<1800)return null;const v=((S.b[k+1]-S.b[k-1799])+(S.s[k+1]-S.s[k-1799]))/1800;let z=0,n=0;for(let i=k-1790;i<=k;i+=10){const d=S.m[i]-S.m[i-10];z+=d*d;n++}const sd=Math.max(.05,Math.sqrt(z/n)),o=[];
  for(const w of W)o.push(Math.tanh(((S.b[k+1]-S.b[k+1-w])-(S.s[k+1]-S.s[k+1-w]))/(v*w+.5)));for(const w of W)o.push(clip((S.m[k]-S.m[k-w])/(sd*Math.sqrt(w/10)),4));o.push(clip((S.m[k]-S.m[k-900])/(sd*Math.sqrt(90)),4));
  for(const w of[10,60]){const a=S.nb[k+1]-S.nb[k+1-w],b=S.ns[k+1]-S.ns[k+1-w];o.push(a+b?(a-b)/(a+b+2):0)}return{x:o,sd,v}}
export function seconds(T,t0,n,half=HALF){const S={t0,b:new Float64Array(n+1),s:new Float64Array(n+1),nb:new Float64Array(n+1),ns:new Float64Array(n+1),m:new Float64Array(n)};let j=0,m=T.length?mid(T[0].p,T[0].s,half):NaN;while(j<T.length&&T[j].t<t0)m=mid(T[j].p,T[j].s,half),j++;for(let k=0;k<n;k++){let b=0,s=0,x=0,y=0;const e=t0+k*1000+1000;while(j<T.length&&T[j].t<e){const q=T[j++];if(q.s>0){b+=q.q;x++}else{s+=q.q;y++}m=mid(q.p,q.s,half)}S.b[k+1]=S.b[k]+b;S.s[k+1]=S.s[k]+s;S.nb[k+1]=S.nb[k]+x;S.ns[k+1]=S.ns[k]+y;S.m[k]=m}return S}
