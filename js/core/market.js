import {tzOffset} from './util.js';
// When the real gold market (COMEX futures and spot gold) trades. Times are New York time.
// Sunday 18:00 to Friday 17:00 with a break from 17:00 to 18:00 every day. Closed on Christmas Day, New Year's Day and Good Friday;
// Christmas Eve ends at 13:45 and the day after Thanksgiving at 14:45. Other US holidays can end earlier: see note().
const NY='America/New_York',DAY=864e5,H=36e5;
const local=t=>t+tzOffset(NY,t);
const toUtc=L=>{let g=L-tzOffset(NY,L);g=L-tzOffset(NY,g);return g};
const easter=y=>{const a=y%19,b=Math.floor(y/100),c=y%100,d=b>>2,e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=c>>2,k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),q=h+l-7*m+114;return Date.UTC(y,Math.floor(q/31)-1,q%31+1)};
const nth=(y,m,wd,n)=>{const f=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(wd-f+7)%7+7*(n-1))};
const hol={};
function year(y){if(hol[y])return hol[y];const full=new Set,early=new Map,short=new Map,obs=t=>{const w=new Date(t).getUTCDay();return w===6?t-DAY:w===0?t+DAY:t};
  const x=obs(Date.UTC(y,11,25)),ny=Date.UTC(y,0,1),w=new Date(ny).getUTCDay();full.add(x);if(w!==6)full.add(w===0?ny+DAY:ny);full.add(easter(y)-2*DAY);
  const ev=x-DAY;if(![0,6].includes(new Date(ev).getUTCDay()))early.set(ev,13.75);const th=nth(y,10,4,4);early.set(th+DAY,14.75);
  const last=(m,wd)=>{let t=Date.UTC(y,m+1,0);while(new Date(t).getUTCDay()!==wd)t-=DAY;return t};
  for(const[t,n]of[[nth(y,0,1,3),'Martin Luther King Day'],[nth(y,1,1,3),'Presidents Day'],[last(4,1),'Memorial Day'],[obs(Date.UTC(y,5,19)),'Juneteenth'],[obs(Date.UTC(y,6,4)),'Independence Day'],[nth(y,8,1,1),'Labor Day'],[th,'Thanksgiving']])short.set(t,n);
  return hol[y]={full,early,short}}
const isFull=d=>year(new Date(d).getUTCFullYear()).full.has(d);
// Closed parts of one New York calendar day, in hours.
const memo=new Map;
function closedParts(d){let o=memo.get(d);if(o)return o;const w=new Date(d).getUTCDay(),Y=year(new Date(d).getUTCFullYear());
  if(w===6)o=[[0,24]];else if(isFull(d))o=w===5||isFull(d+DAY)?[[0,24]]:[[0,18]];
  else{const e=Y.early.get(d)??17,shut=w===5||isFull(d+DAY);o=w===0?[[0,isFull(d+DAY)?24:18]]:[[e,shut?24:18]]}
  if(memo.size>4000)memo.clear();memo.set(d,o);return o}
export function isOpen(t){const L=local(t),d=Math.floor(L/DAY)*DAY,h=(L-d)/H;return!closedParts(d).some(([a,b])=>h>=a&&h<b)}
// Closed periods that touch [a,b], merged, in UTC.
export function closedSpans(a,b){const o=[];for(let d=Math.floor(local(a)/DAY)*DAY-DAY;d<=local(b)+DAY;d+=DAY)for(const[x,y]of closedParts(d)){const s=toUtc(d+x*H),e=toUtc(d+y*H),l=o.at(-1);if(l&&s<=l[1]+1000)l[1]=Math.max(l[1],e);else o.push([s,e])}return o.filter(s=>s[1]>a&&s[0]<b)}
// {open, close: when it last closed, next: when it reopens (or closes, while open)}
export function status(t){const S=closedSpans(t-6*DAY,t+8*DAY),c=S.find(s=>t>=s[0]&&t<s[1]);if(c)return{open:false,close:c[0],next:c[1],long:c[1]-c[0]>2*H};const p=S.filter(s=>s[1]<=t).at(-1),n=S.find(s=>s[0]>t);return{open:true,since:p?.[1],next:n?.[0],long:n?n[1]-n[0]>2*H:false}}
export function note(t){const L=local(t),d=Math.floor(L/DAY)*DAY,n=year(new Date(d).getUTCFullYear()).short.get(d);return n?n+': holiday in America. Gold can stop early today.':''}
// The gold day starts at 18:00 New York time.
export function goldDay(t){const L=local(t);let d=Math.floor(L/DAY)*DAY+18*H;if(d>L)d-=DAY;return toUtc(d)}
export function prevGoldDay(t){let s=goldDay(t);for(let i=0;i<8;i++){const e=s;s=goldDay(s-H);let open=0;for(let x=s;x<e;x+=H)if(isOpen(x))open++;if(open>=6)return[s,e]}return null}
// Trading time: the clock without the closed periods. Charts use it so that a weekend is not an empty gap.
export class Clock{constructor(a,b){this.a=a;this.b=b;this.s=closedSpans(a,b);this.c=[];let k=0;for(const x of this.s){this.c.push(k);k+=x[1]-x[0]}}
  find(t){let i=0,j=this.s.length;while(i<j){const m=i+j>>1;this.s[m][0]<=t?i=m+1:j=m}return i-1}
  to(t){const i=this.find(t);if(i<0)return t;const[s,e]=this.s[i];return t<e?s-this.c[i]:t-this.c[i]-(e-s)}
  from(u){let i=0,j=this.s.length;while(i<j){const m=i+j>>1;this.s[m][0]-this.c[m]<=u?i=m+1:j=m}i--;if(i<0)return u;return u+this.c[i]+(this.s[i][1]-this.s[i][0])}}
// The price that today's change is measured from: the start of the day or, when there was no trading then (after a weekend), the moment gold opened. No price at that moment: no number. An older price is never used.
export function since(now,day,open){if(open(day)>0)return{t:day,o:open(day)};if(isOpen(day))return null;for(let t=day;t<=now;t+=6e4)if(isOpen(t)){const o=open(t);return o>0?{t,o}:null}return null}
