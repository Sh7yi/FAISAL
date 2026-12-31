import {frames,periods,MIN,HOUR,closedBars,direction,studies,bricks,marks,outcomes,zones,keyLevels,sessionStudy,deltaTail,depth} from '../core/desk.js';
import {scanHeikin,LOW} from '../core/heikin.js';
import {modes,selector,stageName,heikinDetails} from './heikin.js';
import {Plan,evidence,flowTypes,choosePlan,heikinQuote} from '../core/plan.js';
import {isOpen} from '../core/market.js';
import {VENUES} from '../core/feeds.js';

const ok=Number.isFinite, last=a=>a.at(-1), num=(x,d=2)=>ok(x)?x.toFixed(d):'—';
const signed=x=>ok(x)?(x>0?'+':'')+num(x):'—';
const tfName=t=>t===HOUR?'1h':t/MIN+'m';
const tones=['gold','teal','blue','violet','dim'];
const paint=c=>'var(--'+c+')';
const note=t=>`<div class="ds-note">${t}</div>`;
const tile=(k,v,c='ink')=>`<div><span>${k}</span><b style="color:${paint(c)}">${v}</b></div>`;
const facts=(a,n=3)=>`<div class="ds-stats" style="--cols:${n}">${a.join('')}</div>`;
const key=(name,c)=>`<span class="ds-key" style="--key:${paint(c)}">${name}</span>`;
const jump=(p,n)=>`<button class="ds-link" data-jump="${p}">${n} ›</button>`;
const grid=([hi,mid,lo],f=num)=>[hi,mid,lo].map((v,i)=>`<path d="M0 ${10+i*65}H301" stroke="var(--line)"/><text x="359" y="${14+i*65}" text-anchor="end">${f(v)}</text>`).join('');
const svg=(label,body,height=154)=>`<svg class="ds-plot" viewBox="0 0 360 ${height}" role="img" aria-label="${label}">${body}</svg>`;
const line=(a,X,Y,c,w=1.5)=>{
  let d='',start=true;
  for(let i=0;i<a.length;i++){
    if(!ok(a[i])){start=true;continue}
    d+=(start?'M':'L')+X(i).toFixed(1)+' '+Y(a[i]).toFixed(1);
    start=false;
  }
  return `<path fill="none" stroke="${paint(c)}" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`;
};

function priceChart(m,o){
  const renko=o.overlay==='Renko';
  const full=renko?bricks(m.B,o.brick):m.B;
  const D=full.slice(-58),n=D.length;
  if(!n)return note(renko?'No full bricks yet. Try a smaller step.':'Waiting for a complete bar.');
  const t=m.s;
  const layers=renko?[]:o.overlay==='Ribbon'?t.ribbon.map((v,i)=>[v,tones[i]]):
    o.overlay==='Bands'?t.bb.map((v,i)=>[v,i?'blue':'gold']):[[t.supertrend,'gold']];
  const paths=layers.map(([v,c])=>[v.slice(-n),c]);
  const ext=paths.flatMap(([v])=>v.filter(ok));
  const hi=Math.max(...D.map(b=>b.h),...ext),lo=Math.min(...D.map(b=>b.l),...ext);
  const dx=300/n,w=Math.min(9,dx*.7),X=i=>(i+.5)*dx,Y=p=>10+130*(hi-p)/Math.max(.01,hi-lo);
  let s=grid([hi,(hi+lo)/2,lo]);
  if(!renko)for(const z of m.zones){
    const x=Math.max(0,X(z.i-full.length+n)),a=Y(Math.min(hi,z.hi)),b=Y(Math.max(lo,z.lo));
    if(b>a)s+=`<rect x="${x}" y="${a}" width="${300-x}" height="${Math.max(b-a,1.5)}" fill="${paint(z.top?'dn':'up')}" opacity=".21"/>`;
  }
  D.forEach((b,i)=>{
    const c=paint(b.c>=b.o?'up':'dn'),x=X(i);
    s+=`<path d="M${x} ${Y(b.h)}V${Y(b.l)}" stroke="${c}"/><rect x="${x-w/2}" y="${Y(Math.max(b.o,b.c))}" width="${w}" height="${Math.max(1.2,Math.abs(Y(b.c)-Y(b.o)))}" fill="${c}"/>`;
  });
  for(const [v,c] of paths)s+=line(v,X,Y,c,1.32);
  if(!renko){
    for(const a of m.events){
      const i=a.i-full.length+n;
      if(i<0)continue;
      const x=X(i),up=a.side>0,y=up?Y(D[i].l)+3:Y(D[i].h)-3;
      s+=`<path d="M${x} ${y}l-3 ${up?5:-5}h6z" fill="${paint(a.kind==='Breakout'?'gold':'violet')}"/>`;
    }
    D.forEach((b,i)=>{
      const j=m.B.length-n+i,f=t.ribbon[0][j],slow=t.ribbon[1][j];
      const c=b.c>f&&f>slow?'up':b.c<f&&f<slow?'dn':'line';
      s+=`<rect x="${i*dx}" y="151" width="${dx+.15}" height="4" fill="${paint(c)}"/>`;
    });
  }
  return svg(renko?'Close-only Renko bricks':'Closed bars with price studies and trend strip',s,159);
}

function oscillator(label,series,hist=null,bounds=null,guides=[]){
  const arrays=series.map(([v,c])=>[v.slice(-65),c]);
  const bars=hist?.slice(-65),n=arrays[0]?.[0].length||bars?.length||0;
  const values=arrays.flatMap(([v])=>v.filter(ok)).concat(bars?.filter(ok)||[]);
  if(!values.length)return note('Waiting for more complete bars.');
  let [lo,hi]=bounds||[Math.min(...values,...guides),Math.max(...values,...guides)];
  if(hi===lo){hi+=.01;lo-=.01}
  const X=i=>(i+.5)*300/n,Y=v=>10+130*(hi-v)/(hi-lo);
  let s=grid([hi,(lo+hi)/2,lo],v=>num(v,Math.abs(v)>999?0:2));
  for(const v of guides)s+=`<path d="M0 ${Y(v)}H300" stroke="var(--dim)" stroke-dasharray="3 4" opacity=".55"/>`;
  bars?.forEach((v,i)=>{
    if(!ok(v))return;
    s+=`<path stroke="${paint(v>=0?'up':'dn')}" opacity=".7" stroke-width="${Math.min(12,240/n)}" d="M${X(i)} ${Y(0)}V${Y(v)}"/>`;
  });
  for(const [v,c] of arrays)s+=line(v,X,Y,c,1.8);
  return svg(label,s);
}

function trend(m,o){
  const s=m.s,b=last(m.B);
  if(!b)return note('No complete bars for this interval. Try a shorter one.');
  const study=o.overlay==='Ribbon'?`<div class="ds-legend">${periods.map((p,i)=>key(p+'  '+num(last(s.ribbon[i])),tones[i])).join('')}</div>`:
    o.overlay==='Bands'?facts(['Middle','Upper','Lower'].map((k,i)=>tile(k,num(last(s.bb[i]))))):
    o.overlay==='Supertrend'?note('Supertrend (10, 3)  ·  '+num(last(s.supertrend))):
    note('Bricks start at the first loaded close. A reversal takes two steps. Other panels use time bars.');
  const zone=m.zones.map(z=>key((z.top?'Supply ':'Demand ')+num(z.lo)+'–'+num(z.hi),z.top?'dn':'up')).join('');
  return priceChart(m,o)+study+(o.overlay==='Renko'?'':`<div class="ds-legend">${zone}</div>`+note('Gold triangles mark breaks. Purple marks show a return inside. The strip tracks the 9 and 21 averages.'))+
    note('Closed '+m.stamp+' · '+m.B.length+' bars · '+num(b.c));
}

function momentum({s},o){
  const L=a=>num(last(a)),t=o.study;
  const graph=t==='RSI'?oscillator(t,[[s.rsi,'gold']],null,[0,100],[30,70]):
    t==='MACD'?oscillator(t,[[s.macd,'gold'],[s.signal,'blue']],s.hist,null,[0]):
    t==='DMI'?oscillator(t,[[s.adx,'gold'],[s.plus,'up'],[s.minus,'dn']],null,null,[25]):
    oscillator(t,[[s.atr,'gold']]);
  const desc={RSI:'RSI (14) measures momentum. Guides mark 30 and 70.',
    MACD:'MACD (12, 26, 9) in gold, signal in blue. Bars show the gap.',
    DMI:'ADX (14) in gold measures strength. Green and red compare upward and downward movement.',
    ATR:'ATR (14) measures typical movement in price units.'};
  return graph+facts([tile('RSI 14',L(s.rsi)),tile('MACD',L(s.macd)),tile('ATR 14',L(s.atr)),
    tile('ADX 14',L(s.adx),'gold'),tile('+DI',L(s.plus),'up'),tile('−DI',L(s.minus),'dn')])+note(desc[t]);
}

function levels(m,o){
  const L=m.levels;
  const rows=[['Prior day',L.prev,!L.fromDaily],['Prior week',L.weekly,L.weekPartial],...L.sessions.map(x=>[x.name,x.range,x.partial,x.open])];
  const list=o.lines==='Pivots'?L.pivots:L.retraces;
  return `<div class="ds-levels">
    <span>Range</span><span>Low</span><span>High</span>
    ${rows.map(([n,r,p,on])=>`<span>${n}${on?' •':''}${p&&r?' *':''}</span><b>${num(r?.l)}</b><b>${num(r?.h)}</b>`).join('')}</div>`+
    note('• Open session   * Partial history. Day and week use UTC.')+
    (list.length?`<div class="ds-level-list">${list.map(([n,v])=>tile(n,num(v))).join('')}</div>`+
    note((L.fromDaily?'Prior trading day':'Partial prior day')+(o.lines==='Pivots'?' · Classic pivots':' · Fibonacci levels from high to low')):note('Prior-day data is needed for these levels.'));
}

function volume(m,o){
  const a=m.session,p=a.p;
  const data=m.B.slice(-52),mx=Math.max(0,...data.map(b=>b.v));
  const bars=mx?svg('Volume by bar',data.map((b,i)=>{
    const dx=360/data.length,v=b.v/mx*48;
    return `<rect x="${i*dx}" width="${Math.max(1,dx*.72)}" y="${50-v}" height="${v}" fill="${paint(b.c>=b.o?'up':'dn')}"/>`;
  }).join(''),53):'';
  let hist='';
  if(p){
    const groups=Array(16).fill(0),lo=p.levels[0].k,hi=last(p.levels).k;
    for(const x of p.levels)groups[Math.floor((x.k-lo)*16/(hi-lo+1))]+=x.v;
    const mx=Math.max(...groups);
    hist=svg('Volume grouped by price, highest at the top',groups.reverse().map((v,i)=>
      `<rect x="0" y="${i*6}" height="4.6" width="${v/mx*278}" fill="${paint(v===mx?'gold':'blue')}" opacity=".85"/>`).join('')+
      `<text x="358" y="10" text-anchor="end">${num(p.price(hi))}</text><text x="358" y="93" text-anchor="end">${num(p.price(lo))}</text>`,98);
  }
  return bars+facts([tile('Volume · oz',num(last(data)?.v,1)),tile('RVOL 20',ok(last(m.s.rvol))?num(last(m.s.rvol))+'×':'—'),tile('VWAP',num(a.mean),'gold')])+
    hist+facts([tile('Low · 70%',num(p?.val)),tile('Busiest',num(p?.poc),'gold'),tile('High · 70%',num(p?.vah))])+
    note(p?`${a.partial?'Partial · ':''}${a.count} min · ${p.approx>0?'Estimated distribution from candles':'Trade-level profile'}`:'No volume loaded for this session.')+
    note('Volume bars follow the selected timeframe. VWAP and the price profile follow the session.');
}

function flow(app,m,e,stale){
  const d=m.delta,book=depth(e.book,e.now,stale);
  const recent=e.det.ev.filter(x=>x.t<=e.now&&flowTypes.has(x.type)).slice(-3).reverse();
  const depthView=book?`<div class="ds-depth"><b class="up">${num(book.bid)}</b><span>Spread ${num(book.ask-book.bid)}</span><b class="dn">${num(book.ask)}</b></div>
    <div class="ds-track"><i style="width:${100*book.buy/(book.buy+book.sell||1)}%"></i></div>
    <div class="ds-depth"><span>${num(book.buy,1)} oz bids</span><span>${num(book.sell,1)} oz asks</span></div>`:
    note('No fresh order book. Waiting orders are hidden.');
  return depthView+facts([tile('CVD · oz',signed(last(d))),tile('Minutes',d.length||'—')],2)+
    (d.length>1?oscillator('Cumulative signed volume',[[d,'teal']],null,null,[0]):'')+
    note('Top 10 prices on each side. CVD adds buys minus sells over up to 30 complete minutes with known sides.')+
    `<div class="ds-feed">${recent.map(x=>`<button data-ev="${e.det.ev.indexOf(x)}" data-when="${x.t}"><span>${app.tm(x.t,1)}</span>${app.esc(x.name)} ›</button>`).join('')||note('No recorded sweeps, breaks or possible absorption yet.')}</div>`;
}

function results(m,o,app){
  const events=m.events.filter(e=>o.kind==='All'||
    (o.kind==='Breakouts'&&e.kind==='Breakout')||
    (o.kind==='Failed'&&e.kind==='Failed break')||
    (o.kind==='Sweeps'&&e.kind.endsWith('sweep')));
  const q=outcomes(m.B,events,o.tf,o.horizon),rows=q.list.slice(-5).reverse();
  return facts([tile('Followed',q.n?q.follow+'/'+q.n:'—'),tile('Rate',q.n?num(100*q.follow/q.n,0)+'%':'—'),
    tile('Avg move',signed(q.avg))])+
    `<div class="ds-signals">${rows.map(x=>`<div><span>${app.tm(x.t)}</span><b>${x.kind} ${x.side>0?'↑':'↓'}</b><span>${num(x.p)}</span><b class="${x.move>0?'up':x.move<0?'dn':''}">${signed(x.move)}</b></div>`).join('')}</div>`+
    note(rows.length?'Close time, direction, crossed price and later move. The arrow is the direction being checked.':'No matching events in the loaded history. Each event needs 20 prior bars.')+
    note(`${q.n} of ${q.list.length} events measured after ${o.horizon} bars. Positive means price followed the arrow. Overlapping observations, before costs. This is not a trading return.`);
}
const defaults={tf:5*MIN,overlay:'Ribbon',brick:1,study:'RSI',lines:'Pivots',session:'day',kind:'All',horizon:5};
const options={tf:frames,overlay:['Ribbon','Bands','Supertrend','Renko'],brick:[.5,1,2,5],
  study:['RSI','MACD','DMI','ATR'],lines:['Pivots','Fibonacci'],session:['day','asia','london','newyork'],kind:['All','Breakouts','Failed','Sweeps'],horizon:[1,3,5,10]};
const labels={day:'UTC day',asia:'Asia',london:'London',newyork:'New York'};
const controls=(k,o)=>`<div class="ds-options" data-group="${k}" role="group" aria-label="${k}">${options[k].map((x,i)=>
  `<button data-opt="${k}" data-idx="${i}" aria-pressed="${o[k]===x}">${labels[x]||(k==='brick'?'Step '+x:k==='horizon'?x+(x===1?' bar':' bars'):x)}</button>`).join('')}</div>`;
const panel=(id,n,name,opts,links='')=>`<section class="ds-panel" id="ds-${id}">
   <div class="ds-head"><small>0${n}</small><h2>${name}</h2></div>${opts}
   <div class="ds-body"></div>${links?`<div class="ds-jumps">${links}</div>`:''}</section>`;
function build(app,o,e){
  const now=e.now,M=e.minutes().filter(b=>b.t+MIN<=now&&b.full!==false);
  const h=app.rp?[]:app.kl['1h']||[],D=app.rp?[]:app.kl['1d']||[];
  const series=frames.map(tf=>closedBars(M,tf,now,h)),B=series[frames.indexOf(o.tf)];
  const stamp=B.length?app.full(last(B).t+o.tf):'—';
  return {B,ha:scanHeikin(M,now),s:studies(B),stamp,levels:keyLevels(M,D,now),delta:deltaTail(M,now),
    dir:series.map((a,i)=>a.length&&now-last(a).t>=2*frames[i]?'Old':direction(a)),
    events:marks(B,o.tf),zones:zones(B,o.tf),session:sessionStudy(M,now,o.session)};
}
const planShell=`<div class="pl-card" aria-label="Combined signal">
  ${selector}<div class="pl-face"></div>
  <details><summary>How the six screens voted</summary><div class="pl-why"></div></details>
</div>`;

function renderPlan(el,p,o,app,e,mode,state,six){
  const card=el.querySelector('.pl-card');
  if(!card)return;
  const {action,side,reason,entry,sl,tp}=p,rows=six.rows;
  if(card.dataset.mode!==mode){
    card.dataset.mode=mode;
    card.querySelectorAll('[data-strategy]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.strategy===mode)));
  }
  const source=p.source==='ha'?'HA 15m → 2m':p.source==='six'?'Six · '+tfName(o.tf):'Both';
  const v=VENUES[e.venue],color=side>0?'up':side<0?'dn':'gold';
  const price=(label,value,c)=>`<div><span>${label}</span><b style="color:var(--${side?c:'dim'})">${num(value)}</b></div>`;
  const time=side?`Set ${app.tm(p.at,1)} · expires ${app.tm(p.expires)}`:'No active setup';
  const face=`<div class="pl-head">
      <strong role="status">${action}</strong>
      <div><b>${source} · ${v.name} · ${v.inst}</b><span>${time}</span></div>
    </div>
    <div class="pl-prices">${price('Entry',entry,'ink')}${price('SL · Stop loss',sl,'dn')}${price('TP · Take profit',tp,'up')}</div>
    <div class="pl-text"><b>${reason}</b><span>Paper only · Unproven · Broker prices may differ</span></div>`;
  const put=(selector,html)=>{
    const node=card.querySelector(selector);
    if(node._last!==html){node._last=html;node.innerHTML=html}
  };
  if(card.dataset.tone!==color){card.dataset.tone=color;card.style.setProperty('--accent',paint(color))}
  put('.pl-face',face);
  const summary=card.querySelector('summary');
  const label=mode==='six'?(rows.length?'How the six screens voted':'How the signal works'):
    'Heikin Ashi · '+stageName(state)+' · Charts';
  if(summary.textContent!==label)summary.textContent=label;
  if(!card.querySelector('details').open){put('.pl-why','');return}
  const grid=rows.map(r=>`<div><b>${r.name}</b><strong class="${r.side>0?'up':r.side<0?'dn':''}">${r.side>0?'↑ Up':r.side<0?'↓ Down':'Neutral'}</strong><span>${r.note}</span></div>`).join('');
  if(card._haState!==state){
    card._haState=state;card._haBody=heikinDetails(state,app);
  }
  const rules=mode==='both'?'<p>Both uses Six screens until a 15m line breaks. Then it waits for the 2m trigger. Opposing active signals give WAIT.</p>':'';
  const sixBody=mode==='ha'?'':`<b>Six screens · ${tfName(o.tf)}</b><div class="pl-votes">${grid}</div>
    <p>At least four groups must agree, including trend, momentum and order flow. An opposing group means WAIT. Votes measure agreement, not win probability.</p>
    <p>The desk uses ${tfName(o.tf)} closed bars, ${labels[o.session]} volume and ${num(o.brick)} bricks. Available studies count even when hidden. Breaks use the last three bars. Historical returns stay separate.</p>
    <p>Entry uses the first qualifying ask for BUY or bid for SELL. SL goes beyond the last three bars, at least 1.25 times the average true range (ATR). TP aims for twice the risk. A nearby level can reduce it to 1.5× or cancel the setup.</p>
    <p>Prices stay fixed until the next bar at most. Disagreement hides them. If updates pause for over six seconds, the exit price is seen, or the current price moves over 35% of the initial risk from entry, the setup expires. Times use ${app.tzn()}. No orders, fills or costs are simulated.</p>`;
  put('.pl-why',rules+(mode==='six'?'':card._haBody)+sixBody);
}

export function deskPage(app){
  const {$}=app, o={...defaults};
  for(const k of Object.keys(options)){
    const v=app.ls.get('desk')?.[k];
    if(options[k].includes(v))o[k]=v;
  }
  let root,cache,engine,rev,at=0,flowAt=0;
  const plan=new Plan(),haPlan=new Plan(heikinQuote);
  const saved=app.ls.get('signalMode');
  let mode=Object.hasOwn(modes,saved)?saved:'both';
  // Both views use the desk settings, even if the Live chart uses second bars.
  function sync(el,e,force=false){
    const now=e.now,clock=performance.now();
    const state=[Math.floor(now/MIN),e.mins.size,app.klRev,app.loading,!!app.rp,o.tf,o.session,o.brick].join('|');
    const stale=!app.rp&&(app.stale()||app.old?.()||app.hold||e.delay-e.skew>6000);
    const changed=force||engine!==e||state!==rev||clock-at>=12000;
    if(changed){
      at=clock;engine=e;rev=state;cache=build(app,o,e);
      cache.votes=evidence(cache,o);
    }
    const open=!app.hold&&!!app.gold?.open&&isOpen(now);
    const book=depth(e.book,now,stale);
    const inputs={engine:e,now,open,replay:!!app.rp,stale,book,events:e.det.ev,trade:e.last};
    const six=plan.read(cache,cache.votes,{...inputs,tf:o.tf,settings:[e.venue,o.session,o.brick,!!app.rp].join('|')});
    const ha=haPlan.read(cache,cache.ha,{...inputs,tf:LOW,settings:e.venue});
    const card=el.querySelector('.pl-card');
    if(!card.onclick)card.onclick=event=>{
      const key=event.target.closest('[data-strategy]')?.dataset.strategy;
      if(!Object.hasOwn(modes,key)||mode===key)return;
      mode=key;app.ls.set('signalMode',mode);
      sync(el,app.view());
    };
    const current=choosePlan(mode,six,ha,cache.ha);
    renderPlan(el,current,o,app,e,mode,cache.ha,six);
    return {changed,stale,now,clock};
  }
  const render=(id,html)=>{const el=$('#ds-'+id+' .ds-body',root);if(el.innerHTML!==html)el.innerHTML=html};
  function up(force=false){
    const e=app.view();
    if(!root?.isConnected||!e)return;
    const {changed,stale,now,clock}=sync(root,e,force);
    if(changed){
      root.querySelectorAll('[data-opt="tf"]').forEach((b,i)=>{
        const d=cache.dir[i]; b.innerHTML=`<b>${tfName(frames[i])}</b><span class="${d==='Rising'?'up':d==='Falling'?'dn':''}">${d}</span>`;
      });
      render('trend',trend(cache,o));render('speed',momentum(cache,o));render('levels',levels(cache,o));
      render('volume',volume(cache,o));render('results',results(cache,o,app));
      flowAt=-1e6;
    }
    const v=VENUES[e.venue],status=app.rp?'Replay':app.hold?'Market closed':stale?'Offline or delayed':app.gold&&!app.gold.open?'Out of hours':'Connected';
    const label=`${v.name} · ${v.inst} · ${status}`;
    const el=$('#ds-status',root);
    if(el.textContent!==label)el.textContent=label;
    const old=last(cache.B)&&now-last(cache.B).t>=2*o.tf;
    const warning=$('#ds-warning',root);
    const msg=!cache.B.length?(e._first?'No complete bars yet. Try another interval or check data health.':'Collecting complete bars…'):
       old||stale?`Last available data · ${cache.stamp} · ${app.tzn()}`:'';
    warning.hidden=!msg;warning.textContent=msg;
    if(force||clock-flowAt>1100||stale!==cache.stale){
      render('flow',flow(app,cache,e,stale));flowAt=clock;cache.stale=stale;
    }
  }
  return {
    show(){
      const p=$('#page');
      p.innerHTML=`<div class="wrap desk"><div class="ds-title"><h1>Six screens</h1>${jump('live','Live chart')}</div>
       <div id="ds-status"></div><div id="ds-warning" hidden></div>
       <div class="ds-frames" aria-label="Bar length">${frames.map((t,i)=>`<button data-opt="tf" data-idx="${i}" aria-pressed="${o.tf===t}">${tfName(t)}</button>`).join('')}</div>
       ${planShell}<button class="bt-jump">Bot Terminal · 3s removals ›</button>
       <div class="ds-grid">
       ${panel('trend',1,'Price & trend',controls('overlay',o)+controls('brick',o))}
       ${panel('speed',2,'Momentum',controls('study',o))}
       ${panel('levels',3,'Key prices',controls('lines',o))}
       ${panel('volume',4,'Volume by price',controls('session',o),jump('profile','Full profile'))}
       ${panel('flow',5,'Orders & trades','',jump('heat','Heatmap')+jump('dom','Orders')+jump('foot','Footprint'))}
       ${panel('results',6,'Breaks & returns',controls('kind',o)+controls('horizon',o),jump('scores','Signal history')+jump('replay','Replay'))}
       </div><div class="ds-end">Exchange gold contract · Prices can differ from broker XAUUSD. Studies use closed bars. A dash means there is too little data. ${jump('health','Data health')}</div></div>`;
      root=$('.desk',p);
      $('[data-group="brick"]',root).hidden=o.overlay!=='Renko';
      root.onclick=ev=>{
        const b=ev.target.closest('button');
        if(!b)return;
        const {jump,opt,idx,ev:event,when}=b.dataset;
        if(jump)return app.go(jump);
        if(event!==undefined){
          const x=app.view().det.ev[+event];
          if(x&&x.t===+when)app.evSheet(x);
          return;
        }
        if(!Object.hasOwn(options,opt))return;
        o[opt]=options[opt][+idx];app.ls.set('desk',o);
        root.querySelectorAll(`[data-opt="${opt}"]`).forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
        $('[data-group="brick"]',root).hidden=o.overlay!=='Renko';
        up(true);
      };
      up(true);
    },
    live(el){
      if(!el.querySelector('.pl-card'))el.querySelector('.scm').insertAdjacentHTML('afterend',planShell);
      const e=app.view(),clock=performance.now();
      if(e&&(engine!==e||!el._planAt||clock-el._planAt>=350||cache?.lastStatus!==app.fs)){
        sync(el,e);el._planAt=clock;cache.lastStatus=app.fs;
      }
    },
    up(){up()},
    hide(){root=null}
  };
}
