import {series,prepare,feats,IDEAS,EXITS,DELAY,COST,MEM,stats} from './edge.js';
// Pretend trades, opened and closed at the real buy and sell prices of the moment. No order is ever sent. The phone and the laptop recorder run this same code.
// The ideas on trial: the most even ones of the search on 23 November to 18 December 2026, chosen before any other day was looked at.
export const TRIAL=['flow.60-0.8-3-0|10m','flow.60-0.8-3-1|10m','momentum.300-3-1.5-0|30s','momentum.300-3-1.5-1|30s','absorption.60-0.7-1.5-0.5-1|10m','absorption.30-0.7-3-0-1|10m','absorption.60-0.5-1.5-0.5-1|10m','reversal.60-2.5-3-1|1.5:4'];
export const PUSH={id:'push|10s',fam:'push',idea:null,exit:{id:'10s',hold:10,stop:6}};
export const rule=id=>{if(id===PUSH.id)return PUSH;const[a,b]=id.split('|'),idea=IDEAS.find(i=>i.id===a),exit=EXITS.find(x=>x.id===b);return idea&&exit?{id,fam:idea.fam,idea,exit}:null};
export const NAMES={'flow.60-0.8-3-0|10m':'Everybody on one side','flow.60-0.8-3-1|10m':'Everybody on one side, with the trend','momentum.300-3-1.5-0|30s':'Very fast 5 minutes','momentum.300-3-1.5-1|30s':'Very fast 5 minutes, with the trend','absorption.60-0.7-1.5-0.5-1|10m':'Heavy push that gets nowhere (1 minute)','absorption.30-0.7-3-0-1|10m':'Heavy push that gets nowhere (30 seconds)','absorption.60-0.5-1.5-0.5-1|10m':'Push that gets nowhere','reversal.60-2.5-3-1|1.5:4':'Fast move that turns','push|10s':'New push (the box on the Live page)'};
const f2=x=>x.toFixed(2),many=(x)=>Math.round(50+50*Math.abs(x));
// Why the idea fired, for someone who has never traded.
export const why=(r,s,F)=>{const up=s>0,p=r.idea?.p||{};switch(r.fam){case'flow':return`In the last ${p.w===60?'minute':p.w+' seconds'} almost everybody ${up?'bought':'sold'}: ${many(F.I[p.w])} of 100 ounces. And ${F.V[p.w].toFixed(1)} times more gold than usual was traded. The idea: this goes on.`;
  case'momentum':return`The price went ${up?'up':'down'} very fast in the last ${p.w>=60?p.w/60+' minutes':p.w+' seconds'}, and many people traded. The idea: it goes on for a moment.`;
  case'reversal':return`The price went ${up?'down':'up'} very fast in the last minute. Now ${up?'buyers':'sellers'} are coming back. The idea: it comes back a little.`;
  case'absorption':return`Many people ${up?'sold':'bought'} in a hurry (${many(F.I[p.w])} of 100 ounces), but the price did not ${up?'fall':'rise'} much. Maybe somebody big ${up?'buys':'sells'} against them. The idea: the price goes ${up?'up':'down'}.`;
  default:return`${up?'Buyers':'Sellers'} started to push a moment ago. The idea: the price follows for a few seconds.`}};
export const plan=(r,s,e,A)=>`It leaves after ${r.exit.hold<60?r.exit.hold+' seconds':r.exit.hold/60+' minutes'}${r.exit.target?`, or at ${f2(e+s*r.exit.target*A)} with a win`:''}. It gives up at ${f2(e-s*r.exit.stop*A)}.`;
export const FEE=COST.commission+COST.slip;
export class Paper{constructor(ids=[...TRIAL,PUSH.id],o={}){this.rules=ids.map(rule).filter(Boolean);this.pos=new Map;this.free=new Map;this.done=[];this.lost=0;this.o=o;this.N=MEM+100}
  // Holes in the trades of the last half hour would make wrong signals: then no new trade starts.
  ready(e,t){const t0=t-(this.N-1)*1000,T=e.trades.a;if(!T.length||T[0].t>t0)return Math.max(1,Math.ceil((T.length?T[0].t-t0:this.N*1000)/1000));return e.gaps.some(g=>(g.why==='connection'||g.why==='trades')&&g.to>t0&&!g.ok)?-1:0}
  // Once a second, after second t is finished. push: the newest answer of the box on the Live page.
  second(e,t,push){this.need=this.ready(e,t);const ok=!this.need&&!e.stale&&e.book.ready&&!e.book.crossed;let F=null;if(ok||[...this.pos.values()].some(p=>p.r.exit.turn)){const T=e.trades.a,t0=t-(this.N-1)*1000;let a=0,z=T.length;while(a<z){const m=a+z>>1;T[m].t<t0?a=m+1:z=m}const S=prepare(series(T.slice(Math.max(0,a-1)),t0,this.N));F=feats(S,this.N-1)}this.F=F;
    if(!ok||!F)return;for(const r of this.rules){if(this.pos.has(r.id)||(this.free.get(r.id)||0)>t)continue;const s=r.fam==='push'?(push?.fresh?push.side:0):r.idea.f(F,1)?1:r.idea.f(F,-1)?-1:0;if(!s)continue;this.pos.set(r.id,{r,s,t:t+1000,at:t+1000+DELAY*1000,A:F.A,why:why(r,s,F),state:'wait'})}}
  // Several times a second with the real best prices.
  quote(now,bid,ask,live=true){for(const[id,p]of this.pos){const x=p.r.exit;if(!live){if(now-(p.seen||p.t)>5000){this.lost++;this.pos.delete(id);this.free.set(id,now+3e4);this.o.lost?.(p)}continue}
      if(p.state==='wait'){if(now<p.at)continue;if(now-p.at>1500){this.pos.delete(id);this.lost++;continue}p.e=p.s>0?ask:bid;p.te=now;p.gap=ask-bid;p.stop=p.e-p.s*x.stop*p.A;p.target=x.target?p.e+p.s*x.target*p.A:null;p.state='open';p.seen=now;p.plan=plan(p.r,p.s,p.e,p.A);this.o.open?.(p);continue}
      if(now-p.seen>5000){this.lost++;this.pos.delete(id);this.free.set(id,now+3e4);this.o.lost?.(p);continue}p.seen=now;const q=p.s>0?bid:ask;p.now=p.s*(q-p.e)-FEE;let y=null,px=q;if(p.s*(q-p.stop)<=0)y='stop';else if(p.target!==null&&p.s*(q-p.target)>=0){y='target';px=p.target}else if(now-p.te>=x.hold*1000)y='time';else if(x.turn&&this.F&&this.F.I[60]*p.s<-x.turn)y='turn';if(!y)continue;
      this.pos.delete(id);this.free.set(id,now+3e4);const d={id,s:p.s,t:p.t,te:p.te,tx:now,e:+p.e.toFixed(2),x:+px.toFixed(2),gap:+p.gap.toFixed(2),net:+(p.s*(px-p.e)-FEE).toFixed(3),end:y,why:p.why};this.done.push(d);this.o.close?.(d)}}
  open(){return[...this.pos.values()].filter(p=>p.state==='open')}}
export const key=d=>d.id+'|'+Math.round(d.t/2000);
// Trades from the phone and from the laptop put together: the same trade counts once, the laptop's version is kept because it never sleeps.
export const merge=(a,b)=>{const m=new Map,has=d=>{const k=Math.round(d.t/2000);for(const i of[k-1,k,k+1])if(m.has(d.id+'|'+i))return true;return false};for(const d of[...a,...b])if(!has(d))m.set(key(d),d);return[...m.values()].sort((x,y)=>x.te-y.te)};
export const summary=L=>stats(L.map(d=>({g:d.net,d:Math.floor(d.te/864e5)})),0);
// A rule may only speak when it earned money after costs on days that nobody had looked at, and when the pretend trades do not disagree.
export const proven=(past,live)=>{const c=past?.check,l=past?.last;if(!c||!l)return{ok:false,why:'not tested enough yet'};if(!(c.net>0))return{ok:false,why:'it lost money on the unseen days'};if(!(l.net>0))return{ok:false,why:'it lost money on the last unseen days'};if(!(l.n>=40&&l.t>=2&&c.t>=1))return{ok:false,why:'the win is too small, it can be luck'};if(live?.n>=30&&!(live.net>0))return{ok:false,why:'the pretend trades lose money'};return{ok:true,why:'it earned money on days nobody had looked at'}};
