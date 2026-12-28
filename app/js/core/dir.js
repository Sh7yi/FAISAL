// One direction for the next while, from the last 30 minutes. Five plain questions; each answers buy (+1), sell (-1) or nothing (0).
// A side needs four of five and at most none against it. It looks once a minute and stays for at least ten minutes.
import {orders} from './slow.js';
export const SPAN30=18e5,LOOK=6e4,KEEP=6e5,NEED=4;
const at=(T,t)=>{let a=0,z=T.length;while(a<z){const m=a+z>>1;T[m].t<t?a=m+1:z=m}return a},sg=(x,l)=>x>=l?1:x<=-l?-1:0;
// hour: the price one hour ago, NaN when it is not known.
export function ask(T,now,hour=NaN){const i=at(T,now-SPAN30),j=at(T,now+1);if(!T.length||T[0].t>now-SPAN30+3e4)return{ok:false,need:Math.max(1,Math.ceil((SPAN30-(now-(T[0]?.t??now)))/6e4))};if(j-i<60)return{ok:false,need:0};
  const A=orders(T,i,j),Q=A.map(x=>x.q).sort((a,b)=>a-b),big=Math.max(2,Q[Math.floor(.97*(Q.length-1))]),r={ok:true,t:now,big,b:0,s:0,B:0,S:0,nB:0,nS:0,p:T[j-1].p,p0:T[i].p,hour};let hi=-1e9,lo=1e9,pq=0;
  for(let k=i;k<j;k++){const x=T[k];if(x.p>hi)hi=x.p;if(x.p<lo)lo=x.p;pq+=x.p*x.q;x.s>0?r.b+=x.q:r.s+=x.q}for(const x of A)if(x.q>=big)x.s>0?(r.B+=x.q,r.nB++):(r.S+=x.q,r.nS++);
  r.hi=hi;r.lo=lo;r.avg=pq/(r.b+r.s);r.all=(r.b-r.s)/(r.b+r.s);r.bigs=r.nB+r.nS>3?(r.B-r.S)/(r.B+r.S):0;const R=Math.max(.5,hi-lo);
  r.v={big:sg(r.bigs,.2),all:sg(r.all,.1),move:sg((r.p-r.p0)/R,.3),avg:sg((r.p-r.avg)/R,.1),hour:Number.isFinite(hour)?sg((r.p-hour)/R,.3):0};const V=Object.values(r.v);r.up=V.filter(x=>x>0).length;r.dn=V.filter(x=>x<0).length;return r}
export class Dir{constructor(){this.clear()}clear(){this.side=0;this.t0=0;this.next=0;this.out=null;this.last=0}
  step(T,now,hour){if(now<this.last-1000||now-this.last>9e5)this.clear();this.last=now;if(this.out&&now<this.next)return this.out;const r=ask(T,now,typeof hour==='function'?hour():hour);this.next=now+(r.ok?LOOK:3000);if(!r.ok){if(!this.side||now-this.t0>KEEP)this.side=0;return this.out=r}
    const on=r.up>=NEED&&!r.dn?1:r.dn>=NEED&&!r.up?-1:0;let g=this.side;const me=g>0?r.up:r.dn,op=g>0?r.dn:r.up;
    // Against it from three sides: it ends at once. Otherwise it stays for ten minutes and then as long as three still agree.
    if(!g)g=on;else if(op>=3)g=on;else if(now-this.t0>=KEEP&&(me<3||op>1))g=on;
    if(g!==this.side){r.fresh=g!==0;this.side=g;this.t0=now}r.side=g;r.since=this.t0;return this.out=r}}
