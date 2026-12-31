// Page "Paper account": pretend $500 accounts that trade 0.1 lot when the price is close to a big order.
// Two of them run side by side: one trades at once, one only after the order has waited for a minute.
// It is added from outside like the price studier. It only reads the orders and prices of ATLAS,
// has its own storage, and cannot reach a broker.
import {Account,RULE,WAITS,MONEY,at,margin} from '../core/account.js';

const app=window.ATLAS,{$,esc,fmtQ}=app;
const key=(v,w)=>'atlas.account.v1.'+v+(w?'':'.now'),f2=x=>x.toFixed(2),px=c=>f2(c/100);
const usd=x=>(x<0?'−':x>0?'+':'')+'$'+f2(Math.abs(x)),tone=x=>x>0?'up':x<0?'dn':'dim';
const name=s=>s>0?'BUY':'SELL',col=s=>s>0?'up':'dn';
const span=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<90?s+' s':Math.round(s/60)+' min'};
const WHY={target:'reached the target',stop:'hit the stop',time:'closed after 30 minutes'};
let all2=[],w0=(()=>{try{return +localStorage.getItem('atlas.account.view')||0}catch{return 0}})(),ac=null,venue='',engine=null,mine=false,release=null,asking=false,error='',sure=0,open=null,dirty=false,savedAt=0,drawnAt=0;

const css=document.createElement('style');
css.textContent=`.pa-top{background:var(--panel);border-radius:12px;padding:14px;margin:10px 0}.pa-top .big{margin:2px 0 10px}.pa-top .kv{grid-template-columns:repeat(4,1fr)}
.pa-open{border:1px solid var(--line);border-left:5px solid var(--side);border-radius:12px;padding:12px 14px;margin:10px 0}.pa-open h3{margin:0 0 8px;font-size:17px;display:flex;justify-content:space-between;gap:10px}.pa-open h3 span{font-family:var(--mono)}.pa-open .kv{grid-template-columns:repeat(4,1fr);gap:8px}.pa-open .kv b{font-size:14px}
.pa .tl,.pa-sheet .tl{grid-template-columns:62px 14px minmax(0,1fr) auto}.pa .tl em{white-space:normal}.pa-chart{width:100%;height:auto;display:block;background:var(--panel);border-radius:10px;margin:10px 0}
.pa .btn[data-sure="1"]{background:var(--dn);color:#fff}`;
document.head.append(css);

// ---------- account ----------
const read=(v,w)=>{try{return JSON.parse(localStorage.getItem(key(v,w)))}catch{return null}};
const load=v=>{all2=WAITS.map(w=>new Account(read(v,w),w));ac=all2.find(a=>a.d.wait===w0)||all2[0]};
function save(now){
  if(!mine||!all2.length||(!dirty&&!now)||(!now&&Date.now()-savedAt<5000))return;
  try{for(const a of all2)localStorage.setItem(key(venue,a.d.wait),JSON.stringify(a.d));dirty=false;savedAt=Date.now();error=''}
  catch(x){error='The phone could not save the account: '+x.message}
}
// Only one open ATLAS may trade in one account.
function own(){
  if(mine||asking||!venue)return;
  const v=venue,go=()=>{load(v);mine=true};
  if(!navigator.locks)return go();
  asking=true;
  navigator.locks.request('atlas.account.'+v,{ifAvailable:true},lock=>{if(!lock||v!==venue)return;go();return new Promise(r=>{release=r})}).catch(x=>{error=String(x)}).finally(()=>{asking=false});
}
function change(e){
  save(true);release?.();release=null;mine=false;engine=e;venue=e.venue;load(venue);open=null;own();
}
// A small line of the price around a trade, kept with the trade.
function path(p){
  const H=engine.heat.a,a=Math.max(p.order.t0-15000,p.t-6e5),z=p.end+8000,i0=at(H,a),C=H.slice(i0,at(H,z+1)),k=Math.max(1,Math.ceil(C.length/110)),o=[];
  for(let i=0;i<C.length;i+=k)o.push([Math.round((C[i].t-p.t)/1000),Math.round((C[i].bb+C[i].ba)/2-p.en)]);
  const l=C.at(-1);if(l)o.push([Math.round((l.t-p.t)/1000),Math.round((l.bb+l.ba)/2-p.en)]);
  return o;
}
function trade(){
  try{
    const e=app.e;
    if(!e?.venue)return;
    if(engine!==e){change(e);return}
    if(!mine){own();if(!mine&&Date.now()-savedAt>2000){savedAt=Date.now();load(venue)}return} // only shows what the other window does
    const H=e.heat.a,l=H.at(-1);
    if(!e.liq||!l)return;
    // After a pause ATLAS marks the missing time as done when its real trades have been loaded.
    const busy=e.liq.last<l.t; // ATLAS is just building its list of orders again
    for(const a of all2)run(a,e,H,l,busy);
  }catch(x){error='The paper account stopped for a moment: '+x.message}
}
function run(a,e,H,l,busy){
    const d=a.d,tell=a===ac?m=>app.toast(m):()=>{}; // only the account you look at sends messages
    const q=d.open&&l.t-d.last>5000?e.gaps.filter(g=>g.why==='connection'&&g.to>d.last&&g.from<l.t):[];
    const got=a.step(busy?[]:e.liq.segs,H,e.trades.a,q.length>0&&q.every(g=>g.ok));
    for(const x of got){
      dirty=true;
      if(x.type==='open'){const t=x.trade;tell(`Paper ${name(t.side)} 0.1 lot at ${px(t.en)} · stop ${px(t.sl)} · target ${px(t.tp)}`)}
      if(x.type==='close'){const t=x.trade;try{t.path=path(t)}catch{}d.trades.slice(30).forEach(r=>{delete r.path});tell(`Paper ${name(t.side)} ${WHY[t.why]} · ${usd(t.usd)} · account $${f2(d.balance)}`)}
    }
    if(got.length)save(true);else if(d.open){dirty=true;save()} // the last seen second is needed after a pause
}
function tick(){
  trade();
  if(app.page==='account'&&!document.hidden&&Date.now()-drawnAt>450){drawnAt=Date.now();draw()}
}
setInterval(tick,250);
document.addEventListener('visibilitychange',()=>{if(document.hidden)save(true)});
addEventListener('pagehide',()=>save(true));

// ---------- page ----------
function chart(p,P,live){
  if(!P||P.length<3)return '';
  const tp=RULE.tp*p.side,sl=-RULE.sl*p.side,o=Math.round(p.order.p*100)-p.en,Y=P.map(a=>a[1]).concat(tp,sl,o),hi=Math.max(...Y)+15,lo=Math.min(...Y)-15,a=P[0][0],z=Math.max(P.at(-1)[0],a+30);
  const x=t=>8+(262)*(t-a)/(z-a),y=v=>10+150*(hi-v)/(hi-lo),x0=Math.max(8,x((p.order.t0-p.t)/1000)),xe=x(0);
  const L=[[tp,'Target '+px(p.tp),'var(--up)'],[o,'Order '+f2(p.order.p),`var(--${col(p.order.side)})`],[0,name(p.side)+' '+px(p.en),'var(--ink)'],[sl,'Stop '+px(p.sl),'var(--dn)']].sort((m,n)=>n[0]-m[0]).map(r=>({y:y(r[0]),t:r[1],c:r[2]}));
  L.forEach((r,i)=>{r.l=i?Math.max(r.y,L[i-1].l+13):r.y});
  return `<svg class="pa-chart" viewBox="0 0 360 186" role="img" aria-label="Price around this trade">
    <path d="M${xe} ${y(tp)}H270" stroke="var(--up)" stroke-dasharray="5 4"/><path d="M${xe} ${y(sl)}H270" stroke="var(--dn)" stroke-dasharray="2 4"/>
    <path d="M${x0} ${y(o)}H${Math.max(xe,x0+3)}" stroke="var(--${col(p.order.side)})" stroke-width="4" stroke-linecap="round"/>
    <path d="M${P.map(([t,v])=>x(t).toFixed(1)+' '+y(v).toFixed(1)).join('L')}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="${xe}" cy="${y(0)}" r="5" fill="var(--blue)"/>${live?'':`<rect x="${x((p.end-p.t)/1000)-4.5}" y="${y(p.out-p.en)-4.5}" width="9" height="9" fill="var(--${p.usd>0?'up':'dn'})"/>`}
    ${L.map(r=>`<text x="276" y="${(r.l+4).toFixed(1)}" font-size="11" fill="${r.c}">${r.t}</text>`).join('')}
    <text x="8" y="180" font-size="11" fill="var(--dim)">${app.tm(p.t+a*1000,1)}</text><text x="270" y="180" text-anchor="end" font-size="11" fill="var(--dim)">${app.tm(p.t+z*1000,1)}</text></svg>`;
}
const row=t=>`<button class="tl" data-t="${t.id}"><time>${app.tm(t.t,1)}</time><i class="dm ${col(t.side)}"></i><span><b>${name(t.side)} at ${px(t.en)}</b><em>${WHY[t.why][0].toUpperCase()+WHY[t.why].slice(1)} at ${px(t.out)} after ${span(t.end-t.t)}</em></span><u class="${tone(t.usd)}">${usd(t.usd)}</u></button>`;
function curve(d){
  const A=[d.start,...d.trades.map(t=>t.balance).reverse()];if(A.length<3)return '';
  const hi=Math.max(...A),lo=Math.min(...A),x=i=>6+348*i/(A.length-1),y=v=>8+64*(hi-v)/Math.max(.01,hi-lo);
  return `<svg class="pa-chart" viewBox="0 0 360 80" role="img" aria-label="Account after each trade"><path d="M6 ${y(d.start)}H354" stroke="var(--dim)" stroke-dasharray="3 5"/><path d="M${A.map((v,i)=>x(i).toFixed(1)+' '+y(v).toFixed(1)).join('L')}" fill="none" stroke="var(--${d.balance>=d.start?'up':'dn'})" stroke-width="2"/></svg><p class="dim sm">The account after each trade. Dotted line: $${f2(d.start)}.</p>`;
}
function draw(){
  if(!$('#page .pa'))return;
  const put=(id,h)=>{const x=$('#pa-'+id);if(x&&x._h!==h){x._h=h;x.innerHTML=h}};
  if(!ac||!engine)return;
  const d=ac.d,c=engine.heat.a.at(-1),p=d.open,s=ac.sum(),w=ac.worth(c),need=c?margin(c.ba/100):0;
  put('top',`<div class="ps-bar pa-way">${all2.map(a=>`<button class="chip${a===ac?' on':''}" data-w="${a.d.wait}">${a.d.wait?'Wait 1 minute':'No waiting'} · $${f2(a.d.balance+a.worth(c))}</button>`).join('')}</div><div class="dim sm">Paper account · ${app.V().name} · ${d.wait?'orders that waited 1 minute':'trades at once'}</div><div class="big">$${f2(d.balance+w)}</div><div class="kv">${[['Result',usd(s.usd),tone(s.usd)],['Trades',s.n,''],['Won',s.won,'up'],['Lost',s.lost,'dn']].map(([n,v,k])=>`<div><span>${n}</span><b class="${k}">${v}</b></div>`).join('')}</div>`);
  const state=app.rp?'The replay is on. The account only follows the live market.':app.hold?'Real gold is closed. No new trades until it opens.':!mine?'ATLAS is open in another window. The account trades there.':engine.stale||!c?'Waiting for live orders…':ac.waiting?'Loading the price of the time ATLAS was closed…':d.balance<need?`The account is too small for 0.1 lot now. It needs $${f2(need)}. Tap “Reset the account” to start again with $500.`:p?'A trade is open. No second one is opened.':d.next?'Now! Opening a trade…':'Watching. It trades by itself when the price does it.';
  put('state',state+(error?'<br>'+esc(error):''));
  if(p&&c){
    const left=RULE.hold-(c.t-p.t);let P='';try{P=chart(p,path({...p,end:c.t}),true)}catch{}
    put('open',`<div class="pa-open" style="--side:var(--${col(p.side)})"><h3><b class="${col(p.side)}">${name(p.side)} 0.1 lot</b><span class="${tone(w)}">${usd(w)}</span></h3><div class="kv">${[['Opened at',px(p.en)],['Price now',px(p.side>0?c.bb:c.ba)],['Stop',px(p.sl)],['Target',px(p.tp)]].map(([n,v])=>`<div><span>${n}</span><b>${v}</b></div>`).join('')}</div>${P}<p class="sm dim">A big ${p.order.side>0?'buy':'sell'} order of ${fmtQ(p.order.oz)} oz had waited ${span(p.t-p.order.t0)} at ${f2(p.order.p)} when the price came close. Closes by itself in ${span(left)} at the latest.</p></div>`);
  }else put('open','');
  const N=!p&&c&&engine.liq?ac.next(engine.liq.segs,c):[];
  put('next',p?'':`<h2>Orders it is looking at</h2>${N.length?N.map(({s,g,age})=>`<div class="tl"><time>${span(age)}</time><i class="dm ${col(s.side)}"></i><span><b>${s.side>0?'Buy':'Sell'} ${fmtQ(s.q)} oz at ${f2(s.p)}</b><em>${age<d.wait?`Must wait ${span(d.wait-age)} more`:g<=.5?'Was already close, so it is not used':`Ready. ${name(-s.side)} when the price comes ${f2(g-.5)} closer`}</em></span><u>${f2(g)}</u></div>`).join('')+'<p class="dim sm">Left: how long it has waited. Right: how far away the price is.</p>':'<p class="dim">No big order is near enough now.</p>'}`);
  put('list',d.trades.length?`<h2>Trades</h2>${curve(d)}${d.trades.slice(0,60).map(row).join('')}`:'<h2>Trades</h2><p class="dim">No trade yet. In the test there were about '+(d.wait?70:600)+' a day while gold was open.</p>');
  const b=$('#pa-reset');if(b){const on=Date.now()<sure;b.textContent=on?'Tap again to start again with $500':'Reset the account';b.dataset.sure=on?1:0;b.disabled=!mine}
}
function show(){
  $('#page').innerHTML=`<div class="wrap pa"><h1>Paper account</h1><div class="pa-top" id="pa-top"></div><p id="pa-state"></p><div id="pa-open"></div><div id="pa-next"></div><div id="pa-list"></div>
    <h2>The rule</h2><p>The price is within 0.50 of a big order for the first time. Then it trades <b>through</b> the order: a sell order above gives BUY, a buy order below gives SELL.</p>
    <p><b>No waiting:</b> it trades at once, also when the order shows up that close. <b>Wait 1 minute:</b> only orders that have already waited for 1 minute. Both accounts trade at the same time, each with its own $500.</p>
    <p>Size 0.1 lot (10 ounces). Target 2.00, that is $20. Stop 1.00, that is $10. Closed after 30 minutes at the latest. One trade at a time. The gap between buy and sell price is paid, and $0.70 fee for each trade.</p>
    <p class="note">Pretend money only. Nothing is sent to your broker. On four recorded days, “No waiting” lost about $2.80 a trade and “Wait 1 minute” made about $0.90 a trade. The second was the best of about 90 that were tried, and that can be luck. ATLAS must be open to start a trade. If you leave while a trade is open, it is finished with the real prices of that time.</p>
    <div class="row"><button class="btn" id="pa-reset">Reset the account</button></div></div>`;
  $('#page').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='pa-reset'&&mine){if(Date.now()<sure){sure=0;ac.reset();save(true);app.toast('This paper account starts again with $500.')}else sure=Date.now()+4000;return draw()}
    if(b.dataset.w){w0=+b.dataset.w;sure=0;ac=all2.find(a=>a.d.wait===w0)||ac;try{localStorage.setItem('atlas.account.view',w0)}catch{}return draw()}
    if(b.dataset.t)story(+b.dataset.t);
  };
  draw();
}
function story(id){
  const t=ac.d.trades.find(x=>x.id===id);if(!t)return;
  app.sheet(`<div class="pa-sheet"><h1 class="${col(t.side)}">${name(t.side)} 0.1 lot · <span class="${tone(t.usd)}">${usd(t.usd)}</span></h1>${chart(t,t.path)||''}
    <p>A big ${t.order.side>0?'buy':'sell'} order of ${fmtQ(t.order.oz)} oz had waited ${span(t.t-t.order.t0)} at ${f2(t.order.p)}. The price came within ${f2(Math.max(0,t.away)/100)}, so it opened a ${name(t.side)} at ${px(t.en)} (${app.tm(t.t,1)}).</p>
    <p>It ${WHY[t.why]} at ${px(t.out)} after ${span(t.end-t.t)} (${app.tm(t.end,1)}). The price moved ${f2(Math.abs(t.move))} ${t.move>=0?'your way':'against you'}: ${usd(t.move*MONEY.oz)}, minus $${f2(MONEY.fee*MONEY.oz)} fee. The account was $${f2(t.balance)} after it.</p>
    ${t.pause?`<p class="dim sm">ATLAS was closed for a part of this trade. ${t.unseen?'The prices of that time could not be loaded, so the result is not certain.':'The real trades of that time were used.'}</p>`:''}</div>`);
}

app.pages.account={show,up(){}};
const more=app.pages.more,all=more.show;
more.show=function(){all.call(this);$('#page .tiles')?.insertAdjacentHTML('afterbegin','<button data-p="account"><b>Paper account</b><span>$500, 0.1 lot, trades by itself with pretend money</span></button>')};
if(location.hash==='#account'||app.page==='more')app.route();
app.account={get d(){return ac?.d},get both(){return all2.map(a=>a.d)},get error(){return error},get mine(){return mine}};
