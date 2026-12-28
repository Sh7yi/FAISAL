// The last seconds of real trades in numbers, for a very fast trader. Live page and research bench use this same code.
// All windows end at `now`; nothing after it is used.
export const W=[3,10,30,60,180],NAMES=[...W.map(w=>'q'+w),...W.map(w=>'r'+w),'r900','i10','i60'],HALF=.05;
const clip=(x,a)=>x>a?a:x<-a?-a:x;
// Per second: b, s = ounces bought and sold in a hurry, nb, ns = number of trades (OKX joins several into one live message and says how many), m = middle price at the end of the second.
// A trade happens at the buy or at the sell price, so half of the usual gap is taken off. Otherwise a jump between the two would look like a move.
export const mid=(p,s,half=HALF)=>p-s*half;
export function features(S,k,base=1800){// S: arrays b,s,nb,ns (running sums, S.b[k+1]-S.b[j]) and m; k: index of the last finished second
  if(k<base)return null;const v=((S.b[k+1]-S.b[k+1-base])+(S.s[k+1]-S.s[k+1-base]))/base;let z=0,n=0;for(let i=k-base+10;i<=k;i+=10){const d=S.m[i]-S.m[i-10];z+=d*d;n++}const sd=Math.max(.05,Math.sqrt(z/n)),o=[];
  for(const w of W)o.push(Math.tanh(((S.b[k+1]-S.b[k+1-w])-(S.s[k+1]-S.s[k+1-w]))/(v*w+.5)));for(const w of W)o.push(clip((S.m[k]-S.m[k-w])/(sd*Math.sqrt(w/10)),4));o.push(k>=900?clip((S.m[k]-S.m[k-900])/(sd*Math.sqrt(90)),4):0);
  for(const w of[10,60]){const a=S.nb[k+1]-S.nb[k+1-w],b=S.ns[k+1]-S.ns[k+1-w];o.push(a+b?(a-b)/(a+b+2):0)}return{x:o,sd,v}}
export function seconds(T,t0,n,half=HALF){const S={t0,b:new Float64Array(n+1),s:new Float64Array(n+1),nb:new Float64Array(n+1),ns:new Float64Array(n+1),m:new Float64Array(n)};let j=0,m=T.length?mid(T[0].p,T[0].s,half):NaN;while(j<T.length&&T[j].t<t0)m=mid(T[j].p,T[j].s,half),j++;for(let k=0;k<n;k++){let b=0,s=0,x=0,y=0;const e=t0+k*1000+1000;while(j<T.length&&T[j].t<e){const q=T[j++];if(q.s>0){b+=q.q;x+=q.n||1}else{s+=q.q;y+=q.n||1}m=mid(q.p,q.s,half)}S.b[k+1]=S.b[k]+b;S.s[k+1]=S.s[k]+s;S.nb[k+1]=S.nb[k]+x;S.ns[k+1]=S.ns[k]+y;S.m[k]=m}return S}
// Fitted on the first 10 of 18 days of real OKX gold trades (23 November to 18 December 2026) for the price change of the next 10 seconds. Frozen; the other 8 days only checked it.
export const WT=[.012,-.0352,-.0045,-.0118,-.0001,.0347,-.003,-.0209,-.0002,.0015,-.0005,.099,.0068],LIM=[.0733,.1096];
// The two reasons inside the number: a push (trades, and the move of the last 3 seconds) and a small bounce after the fast move of the last minutes.
export const parts=x=>{let p=0,m=0;for(let i=0;i<WT.length;i++)NAMES[i][0]==='r'&&NAMES[i]!=='r3'?m+=WT[i]*x[i]:p+=WT[i]*x[i];return[p,m]};
export const lean=x=>{let s=0;for(let i=0;i<WT.length;i++)s+=WT[i]*x[i];return s};
// CALM: only below this speed (usual move in 10 seconds, dollars) a side is shown. Above it the direction was close to a coin flip in both halves of the test.
export const CALM=.751,WILD=1.027,THIN=10,WIDE=.35;
const lower=(T,t)=>{let a=0,z=T.length;while(a<z){const m=a+z>>1;T[m].t<t?a=m+1:z=m}return a};
// The windows end exactly at `now`. With less than 30 minutes of trades the shorter memory is used (at least five minutes).
export function look(T,now,half=HALF){const n=T.length;if(!n)return{need:1};const have=Math.floor((now-T[0].t)/1000)-1;if(have<300)return{need:Math.max(1,300-have)};const base=Math.min(1800,have),N=Math.max(base,900)+1,t0=now-N*1000,j=lower(T,t0),S=seconds(j?T.slice(j-1):T,t0,N,half),k=N-1,F=features(S,k,base);if(!F)return{need:1};const c=(A,w)=>A[k+1]-A[k+1-w];
  return{v:lean(F.x),pt:parts(F.x),r30:S.m[k]-S.m[k-30],sd:F.sd,base,n60:c(S.nb,60)+c(S.ns,60),nb:c(S.nb,10),ns:c(S.ns,10),b:c(S.b,10),s:c(S.s,10),mv:S.m[k]-S.m[k-10],m:S.m[k]}}
// One market. step() is called several times a second and returns what to show.
export class Scalp{constructor(){this.side=0;this.t0=0;this.lastT=-1e15;this.lastS=0;this.open=[];this.calls=0;this.res=[]}
  // o: {stale, spread, mid}. id: closed list of reasons, so that the words stay in the page.
  step(T,now,o={}){const L=look(T,now),r={...L,t:now,side:0};let g=0;if(o.stale)r.id='stale';else if(L.need)r.id='load';else if(L.n60<THIN)r.id='thin';else if(L.sd>=CALM)r.id='wild';else if(o.spread>WIDE)r.id='gap';else{const a=Math.abs(L.v),s=Math.sign(L.v);
      // A side that is on stays until the push has clearly faded; this keeps the word from flickering.
      if(a>=LIM[0]||s===this.side&&a>=.6*LIM[0]){g=s;r.strong=a>=LIM[1];r.bounce=L.pt[1]*s>L.pt[0]*s&&L.r30*s<0}r.id=g>0?'up':g<0?'down':'even'}
    if(g){if(g!==this.side){this.t0=now;if(g!==this.lastS||now-this.lastT>1e4){this.calls++;r.fresh=true;if(o.track!==false)this.open.push({t:now,s:g})}}this.lastT=now;this.lastS=g}this.side=g;r.side=g;r.age=g?(now-this.t0)/1000:0;this.follow(now,o.mid);return r}
  // Its own live score: the price three seconds after the call, because a person needs time to press, against 10 and 30 seconds after that. A moment that was missed is left out, never guessed.
  follow(now,mid){const K=[];for(const c of this.open){const a=(now-c.t)/1000;if(c.e===undefined){if(a>=3){if(a>4.6||!(mid>0))continue;c.e=mid;c.te=now}}else for(const h of[10,30])if(c[h]===undefined&&now-c.te>=h*1000){c[h]=now-c.te<h*1000+2600&&mid>0?c.s*(mid-c.e):null;if(c[h]!==null)this.res.push({h,x:c[h],t:c.t,s:c.s})}if(c[30]===undefined)K.push(c)}this.open=K}
  take(){const r=this.res;this.res=[];return r}}
export const tally=(a,r)=>{const k=a[r.h]??=[0,0,0];r.x>.001?k[0]++:r.x<-.001&&k[1]++;k[2]=+(k[2]+r.x).toFixed(4);k[3]=(k[3]||0)+1;return a};
// What the box shows. The calls themselves stay as fast as before; only the picture is calm enough to read:
// a side stays for 20 seconds and shows its true age, and when both sides call within 10 seconds it says so instead of jumping.
export const HOLD=20,TURN=1e4;
export class Steady{constructor(){this.clear()}clear(){this.s=0;this.t0=0;this.ls=0;this.lt=-1e15;this.mix=0;this.pid='';this.pt=0;this.out=null;this.v=NaN;this.last=0}
  step(r,now){if(now<this.last-1000)this.clear();const dt=Math.max(0,now-this.last);this.last=now;if(r.id==='stale'||r.id==='load'){this.clear();this.last=now;return r}
    if(Number.isFinite(r.v))this.v=Number.isFinite(this.v)?this.v+(r.v-this.v)*(1-Math.exp(-dt/3000)):r.v;const w=o=>this.out={...r,v:this.v,...o};
    if(r.side){if(this.ls&&r.side!==this.ls&&now-this.lt<TURN){this.mix=now+TURN;this.s=0}else if(now>=this.mix&&(r.side!==this.s||r.fresh)){this.s=r.side;this.t0=now-r.age*1000}this.ls=r.side;this.lt=now}
    if(now<this.mix)return w({id:'mix',side:0});if(this.s){const a=(now-this.t0)/1000;if(a<HOLD||r.side===this.s)return w({id:this.s>0?'up':'down',side:this.s,age:a});this.s=0}
    // The other words change only when they have been true for two seconds.
    if(r.side)return w({});if(r.id!==this.pid){this.pid=r.id;this.pt=now}if(this.out&&this.oid&&r.id!==this.oid&&now-this.pt<2000)return w({id:this.oid,side:0});this.oid=r.id;return w({side:0})}}
