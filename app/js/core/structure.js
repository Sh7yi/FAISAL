import {dayStart,weekStart,session,SESSIONS} from './util.js';
// Price-structure annotations. A swing is confirmed only after n later bars, and its confirmation time is kept.
export function swings(B,n=5){const o=[];for(let i=n;i<B.length-n;i++){let H=true,L=true;for(let j=i-n;j<=i+n;j++){if(j===i)continue;if(B[j].h>B[i].h||(B[j].h===B[i].h&&j<i))H=false;if(B[j].l<B[i].l||(B[j].l===B[i].l&&j<i))L=false}if(H)o.push({i,t:B[i].t,p:B[i].h,k:1,ok:i+n});if(L)o.push({i,t:B[i].t,p:B[i].l,k:-1,ok:i+n})}return o}
export function breaks(B,S){const o=[];let trend=0,hi=null,lo=null,q=0;const s=[...S].sort((a,b)=>a.ok-b.ok);for(let i=0;i<B.length;i++){while(q<s.length&&s[q].ok<=i){if(s[q].k>0)hi=s[q];else lo=s[q];q++}if(hi&&B[i].c>hi.p){o.push({i,t:B[i].t,p:hi.p,from:hi.t,side:1,type:trend<0?'CHoCH':'BOS'});trend=1;hi=null}if(lo&&B[i].c<lo.p){o.push({i,t:B[i].t,p:lo.p,from:lo.t,side:-1,type:trend>0?'CHoCH':'BOS'});trend=-1;lo=null}}return o}
export const labels=S=>{let h=null,l=null;return S.map(s=>{let n;if(s.k>0){n=h===null?'H':s.p>h?'HH':'LH';h=s.p}else{n=l===null?'L':s.p>l?'HL':'LL';l=s.p}return{...s,n}})};
export function gaps(B,min=0){const o=[];for(let i=2;i<B.length;i++){let g=null;if(B[i].l>B[i-2].h+min)g={side:1,lo:B[i-2].h,hi:B[i].l};else if(B[i].h<B[i-2].l-min)g={side:-1,lo:B[i].h,hi:B[i-2].l};if(g){g.t=B[i-1].t;g.end=null;for(let j=i+1;j<B.length;j++)if(g.side>0?B[j].l<=g.lo:B[j].h>=g.hi){g.end=B[j].t;break}o.push(g)}}return o}
export function equals(S,tol){const o=[];for(const k of[1,-1]){const a=S.filter(s=>s.k===k);for(let i=1;i<a.length;i++)if(Math.abs(a[i].p-a[i-1].p)<=tol)o.push({k,p:(a[i].p+a[i-1].p)/2,t0:a[i-1].t,t1:a[i].t})}return o}
const R=(M,a,b)=>{let h=-Infinity,l=Infinity;for(const m of M)if(m.t>=a&&m.t<b){if(m.h>h)h=m.h;if(m.l<l)l=m.l}return h>-Infinity?{h,l}:null};
// Key levels from minute bars. A range is reported only when minute data covers its start.
export function levels(M,now,or=30){const o=[],first=M.length?M[0].t:Infinity,add=(n,p,g)=>o.push({n,p,g});const d=dayStart(now),w=weekStart(now);const put=(r,a,b,g)=>{if(r){add(a,r.h,g);add(b,r.l,g)}};
  if(first<=d-864e5)put(R(M,d-864e5,d),'Yesterday\'s highest','Yesterday\'s lowest','day');if(first<=w-7*864e5)put(R(M,w-7*864e5,w),'Last week\'s highest','Last week\'s lowest','week');
  for(const id in SESSIONS){const s=session(id,now);if(!s.weekday||first>s.start)continue;put(R(M,s.start,Math.min(s.end,now+1)),s.name+' high',s.name+' low','session');if(id!=='asia'&&now>=s.start+or*6e4)put(R(M,s.start,s.start+or*6e4),s.name+' first '+or+' min high',s.name+' first '+or+' min low','opening')}return o}
export const fib=(a,b)=>[0,.236,.382,.5,.618,.786,1].map(r=>({r,p:b+(a-b)*r}));
export const round=(lo,hi,s)=>{const o=[];for(let p=Math.ceil(lo/s)*s;p<=hi;p+=s)o.push(p);return o};
