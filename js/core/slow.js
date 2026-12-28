// The slow answer: who was stronger over the last three minutes, judged by the big trades first and by all trades second.
// It looks again every 15 seconds, and once it says something it stays with it for at least a minute.
export const SPAN=18e4,EVERY=15e3,STAY=6e4,ON=.35,OFF=.1;
const at=(T,t)=>{let a=0,z=T.length;while(a<z){const m=a+z>>1;T[m].t<t?a=m+1:z=m}return a};
// Trades of the same side in the same instant are one order that hit several prices.
export function orders(T,i,j){const o=[];for(;i<j;i++){const x=T[i],l=o[o.length-1];if(l&&l.t===x.t&&l.s===x.s){l.q+=x.q;l.p=x.p}else o.push({t:x.t,s:x.s,q:x.q,p:x.p})}return o}
// Big means: among the largest three in a hundred orders of the last half hour, and at least 2 ounces.
export function look(T,now){const j=at(T,now+1),i=at(T,now-SPAN),h=at(T,now-18e5);if(!T.length||T[0].t>now-SPAN-6e4||j-i<20)return{ok:false,need:!T.length||T[0].t>now-SPAN-6e4};const A=orders(T,h,j),Q=A.map(x=>x.q).sort((a,b)=>a-b),big=Math.max(2,Q[Math.floor(.97*(Q.length-1))]||2),r={ok:true,t:now,b:0,s:0,B:0,S:0,nB:0,nS:0,big};
  for(const x of A){if(x.t<now-SPAN)continue;x.s>0?r.b+=x.q:r.s+=x.q;if(x.q>=big)x.s>0?(r.B+=x.q,r.nB++):(r.S+=x.q,r.nS++)}r.all=(r.b-r.s)/(r.b+r.s);r.bigs=r.nB+r.nS>1?(r.B-r.S)/(r.B+r.S):0;r.lean=.4*r.all+.6*r.bigs;r.mv=T[j-1].p-T[i].p;return r}
export class Slow{constructor(){this.clear()}clear(){this.side=0;this.t0=0;this.next=0;this.out=null;this.last=0}
  step(T,now){if(now<this.last-1000||now-this.last>12e4)this.clear();this.last=now;if(this.out?.ok&&now<this.next)return this.out;this.next=now+(this.out?.ok?EVERY:2000);const r=look(T,now);if(!r.ok){this.side=0;return this.out=r}
    const s=Math.sign(r.lean),on=Math.abs(r.lean)>=ON&&r.all*r.bigs>0?s:0;let g=this.side;if(!this.t0||now-this.t0>=STAY){if(on)g=on;else if(g&&r.lean*g<OFF)g=0}
    if(g!==this.side||!this.t0){r.fresh=g!==0&&g!==this.side;this.side=g;this.t0=now}r.side=g;r.since=this.t0;r.follows=g?r.mv*g>.15:null;return this.out=r}}
