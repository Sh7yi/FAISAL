// Shared helpers. Prices are stored as integer cents ("keys"), volumes in troy ounces.
export const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const key=p=>Math.round(p*100), px=k=>k/100;
export const BIN=10;                                    // base price bin: 10 cents
export const binOf=k=>Math.floor(k/BIN);
export const sum=a=>{let s=0;for(const x of a)s+=x;return s};
export const mean=a=>a.length?sum(a)/a.length:NaN;
export const sd=a=>{const m=mean(a);return a.length>1?Math.sqrt(sum(a.map(x=>(x-m)**2))/(a.length-1)):NaN};
export function quantile(a,q){const v=Array.from(a).filter(Number.isFinite).sort((x,y)=>x-y);if(!v.length)return NaN;const i=(v.length-1)*q,l=Math.floor(i);return v[l]+(v[Math.min(l+1,v.length-1)]-v[l])*(i-l)}
export const pctRank=(a,x)=>{let n=0,c=0;for(const v of a)if(Number.isFinite(v)){n++;if(v<x)c++;else if(v===x)c+=.5}return n?c/n:NaN};
const tzf={};
// Offset of a time zone from UTC in ms at time t (handles daylight saving). Cached per hour.
export function tzOffset(tz,t){const h=Math.floor(t/36e5),c=tzf[tz]??={f:new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}),m:new Map};
  let o=c.m.get(h);if(o===undefined){const T=h*36e5,p={};for(const x of c.f.formatToParts(T))p[x.type]=+x.value;o=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-T;if(c.m.size>5000)c.m.clear();c.m.set(h,o)}return o}
export const SESSIONS={asia:{name:'Asia',tz:'Asia/Tokyo',a:9,b:17},london:{name:'London',tz:'Europe/London',a:8,b:16.5},newyork:{name:'New York',tz:'America/New_York',a:8,b:17}};
// Latest start of a session at or before t, and whether it is open at t. Hours are the session's own local time.
export function session(id,t){const s=SESSIONS[id],o=tzOffset(s.tz,t),L=t+o,d=Math.floor(L/864e5)*864e5;let st=d+s.a*36e5;if(st>L)st-=864e5;let g=st-o;const o2=tzOffset(s.tz,g);if(o2!==o)g=st-o2;const end=g+(s.b-s.a)*36e5,wd=new Date(st).getUTCDay();return{id,name:s.name,start:g,end,open:t>=g&&t<end&&wd>0&&wd<6,weekday:wd>0&&wd<6}}
export const dayStart=t=>Math.floor(t/864e5)*864e5;
export const weekStart=t=>{const d=dayStart(t),w=(new Date(d).getUTCDay()+6)%7;return d-w*864e5};
export class Ring{constructor(n){this.n=n;this.a=[];}push(x){this.a.push(x);if(this.a.length>this.n*1.25)this.a.splice(0,this.a.length-this.n)}get last(){return this.a[this.a.length-1]}get length(){return this.a.length}}
