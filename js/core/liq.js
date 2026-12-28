import {quantile,binOf} from './util.js';
// The life of every large displayed order level, followed second by second through the recorded order book.
// How a level ended is worked out from the trades at its price. An exchange never says who placed or cancelled an order.
export const FATE={open:'still waiting',traded:'mostly used up by trades',part:'partly used, the rest was taken away',gone:'taken away unused',moved:'moved to a price nearby',out:'too far away to see now',cut:'recording stopped'};
export class LiqMap{
  constructor({max=1500}={}){this.max=max;this.segs=[];this.act=new Map;this.conc=new Map;this.last=0;this.first=0;this.n=0;this.th=0}
  // c: one-second column {t, lo, q[] (bids positive, asks negative), bb, ba}. exe: Map of price bin -> ounces traded in that second.
  feed(c,exe){if(c.t<=this.last)return;if(this.last&&c.t-this.last>5000){this.cut=new Map(this.act);for(const s of this.act.values())this.end(s,this.last+1000,'cut');this.act.clear();this.gone=[];this.run=0}this.run=(this.run||0)+1;if(!this.first)this.first=c.t;this.last=c.t;const Q=c.q,N=Q.length;let a=-1,z=-1;for(let i=0;i<N;i++)if(Q[i]){if(a<0)a=i;z=i}if(a<0)return;
    // What counts as large: six times the usual level of this market now, and among its largest three in a hundred.
    if(this.n++%10===0||!this.th){const v=[];for(let i=a;i<=z;i++)if(Q[i])v.push(Math.abs(Q[i]));if(v.length>=12)this.th=Math.max(5*quantile(v,.5),quantile(v,.97));else this.th=0}
    if(this.n%5===1)for(let i=a;i<=z;i++)if(Q[i]){const b=c.lo+i,x=this.conc.get(b);if(x){x[0]+=Math.abs(Q[i]);x[1]++}else this.conc.set(b,[Math.abs(Q[i]),1])}
    for(const[b,s]of this.act){const i=b-c.lo,q=i>=0&&i<N?Q[i]:0,x=exe?.get(b)||0;s.tr+=x;const same=Math.sign(q)===s.side,v=same?Math.abs(q):0;
      // A price beyond the deepest visible level is unknown, not empty.
      if(!v&&(i<a||i>z)){this.end(s,c.t,'out');this.act.delete(b);continue}
      if(v>=.4*s.qm){s.q=v;s.t1=c.t;s.low=0;if(v>s.qm){s.qm=v;s.tm=c.t}}else if(!s.low){s.low=c.t;s.q=v}else if(c.t-s.low>=3000){s.q=v;const lost=s.qm-v;this.end(s,s.low,s.tr>=.5*lost?'traded':s.tr>=.15*lost?'part':'gone');this.act.delete(b)}else s.q=v}
    if(this.th)for(let i=a;i<=z;i++){const v=Math.abs(Q[i]);if(v<this.th)continue;const b=c.lo+i;if(this.act.has(b))continue;const s={id:c.t+'_'+b,b,p:(b+.5)/10,side:Math.sign(Q[i]),t0:c.t,t1:c.t,tm:c.t,q0:v,qm:v,q:v,tr:0,low:0,fate:'open',near:this.run<4};const f=(this.gone||[]).find(x=>x.side===s.side&&x.b!==b&&Math.abs(x.b-b)<=30&&c.t-x.t1<=8000&&Math.abs(v/x.qm-1)<.3);if(f){f.fate='moved';f.to=s.id;f.tob=b;s.from=f.id;s.fromb=f.b;this.gone.splice(this.gone.indexOf(f),1)}// The same size on the same side at the same price before and after a pause: most likely the same order. The pause itself stays marked as not seen.
      const o=this.run<=4&&this.cut?.get(b);if(o&&o.side===s.side&&!o.low&&c.t-o.t1<=36e5&&Math.abs(v/o.q-1)<.35)s.holes=[...(o.holes||[[0,o.t0]]),[o.t1,s.t0]];this.act.set(b,s);this.segs.push(s)}
    if(this.segs.length>this.max*1.2){this.segs=this.segs.filter(s=>s.fate==='open'||s.t1-s.t0>=2e4).slice(-this.max)}if(this.conc.size>6000){const m=binOf((c.bb+c.ba)/2);for(const k of this.conc.keys())if(Math.abs(k-m)>1500)this.conc.delete(k)}}
  end(s,t,f){s.t1=Math.max(s.t0,t);s.fate=f;if(f==='gone')(this.gone=(this.gone||[]).filter(x=>t-x.t1<1e4)).push(s)}
  // Everything between two moments that lasted at least `min` ms, largest first.
  view(a,z,min=5000,n=80){return this.segs.filter(s=>s.t1>=a&&s.t0<=z&&s.t1-s.t0>=min).sort((x,y)=>y.qm*Math.log(y.t1-y.t0+1)-x.qm*Math.log(x.t1-x.t0+1)).slice(0,n)}
  // Big orders that wait at moment t and have waited for at least `min` ms: the most important n of each side. Whatever was taken away, used up or is shrinking right now is left out.
  waiting(t=this.last,{min=1e4,n=5,p=NaN,far=25,through}={}){const o=[],w=s=>s.w*Math.log(2+s.age/1e4);for(const s of this.segs){const open=s.fate==='open';if(s.t1<t&&!open||s.t0>t||Math.abs(s.p-p)>far)continue;/* holes: pauses that were not seen. It counts as one order only if the price did not trade through it meanwhile. */let beg=s.t0,H=[];for(let i=(s.holes?.length||0)-1;i>0;i--){const h=s.holes[i];if(through?.(s,h[0],h[1]))break;H.unshift(h);beg=s.holes[i-1][1]}if(beg+min>t||(open?s.low&&t>=s.low:s.t1<=t))continue;o.push({s,w:open&&t>=this.last?s.q:s.qm,beg,holes:H,age:t-beg})}o.sort((a,b)=>w(b)-w(a));return[1,-1].flatMap(k=>o.filter(x=>x.s.side===k).slice(0,n))}
  // Counts for the last ms: what arrived, what left and how.
  recent(ms,now=this.last){const o={fresh:0,freshQ:0,gone:0,goneQ:0,traded:0,tradedQ:0,moved:0,held:0,heldQ:0,b:0,a:0};for(const s of this.segs){if(s.fate==='open'){if(now-s.t0>=6e5){o.held++;o.heldQ+=s.q}s.side>0?o.b+=s.q:o.a+=s.q}if(s.t0>now-ms&&!s.near&&!s.from){o.fresh++;o.freshQ+=s.qm}if(s.t1>now-ms){if(s.fate==='gone'){o.gone++;o.goneQ+=s.qm}else if(s.fate==='traded'){o.traded++;o.tradedQ+=s.qm}else if(s.fate==='moved')o.moved++}}return o}
  // Prices where the most size rested over the whole recording: average size while visible.
  where(n=6,min=60){return[...this.conc].filter(x=>x[1][1]>=min/5).map(([b,[s,c]])=>({b,p:(b+.5)/10,q:s/c,sec:c*5})).sort((x,y)=>y.q-x.q).slice(0,n)}}
// Share of buy orders among all orders shown within d dollars, per column. Range -1 (only sellers) to 1 (only buyers).
export function pressure(c,d=1){const k='pr'+d;if(c[k]!==undefined)return c[k];const m=(c.bb+c.ba)/2,a=Math.max(0,binOf(m-d*100)-c.lo),z=Math.min(c.q.length-1,binOf(m+d*100)-c.lo);let b=0,s=0;for(let i=a;i<=z;i++){const v=c.q[i];if(v>0)b+=v;else s-=v}return c[k]=b+s>0?(b-s)/(b+s):NaN}
export const exeMap=(T,from,to)=>{const M=new Map;for(const x of T){if(x.t<from||x.t>=to)continue;const s=Math.floor(x.t/1000)*1000,b=binOf(Math.round(x.p*100));let m=M.get(s);if(!m)M.set(s,m=new Map);m.set(b,(m.get(b)||0)+x.q)}return M};
