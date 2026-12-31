import {liveOrderView,noOrders} from '../core/live-orders.js';
import {Terminal,emptyLedger,sideName,horizons,sizes,ranges,DEFAULT_RANGE} from '../core/terminal.js';
import {VENUES} from '../core/feeds.js';
import {isOpen} from '../core/market.js';

const fmt=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—';
const signed=v=>Number.isFinite(v)?(v>0?'+':'')+fmt(v):'—';
const tone=n=>n>0?'up':n<0?'dn':'';
const amount=v=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const oz=v=>Number.isFinite(v)?Number(v.toFixed(3))+' oz':'—';
const life=ms=>Number.isFinite(ms)?Number((ms/1000).toFixed(3))+'s':'—';
const tag=s=>`<b class="${tone(s)}">${sideName(s)}</b>`;
const metric=(name,val,col='')=>`<div><small>${name}</small><b class="${col}">${val}</b></div>`;
const timeText=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':');
const arrow=s=>s===1?'↑ BUY':s===-1?'↓ SELL':'WAIT';
const gapText=w=>fmt(w.dist)+(w.side>0?' below':' above');
const gone=f=>f?'filled':'gone';
const ruleName=d=>d.mode==='visible'?'Visible order':d.need===1?'One order gone':'Two orders gone';
const sourceName=p=>p?.source==='visible'?'Visible order':p?.need===1?'One order gone':'Two orders gone';
function direction(view,bot,tm,compact=false){
  const w=view.signal,d=bot.d,side=w.side,open=d.open;
  // Orders that are gone speak for five seconds, unless a waiting order says more.
  const last=!side&&!w.blocked&&!w.conflict?bot.recent():null;
  const cue=last?last.side:side;
  const mine=last&&open?.id===last.id;
  const detail=last?`${last.side>0?'Buy':'Sell'} ${oz(last.oz)} ${gone(last.filled)} · ${fmt(last.p)}`:side?fmt(w.p)+' · '+oz(w.oz)+' · '+life(w.ms):w.reason||'Checking orders';
  const ref=view.viaBook?'Mid '+fmt(view.reference):'Limit '+fmt(d.range);
  const sub=last?(mine?'Paper trade from '+fmt(open.entry):tm(last.t)+' · no new paper trade'):side?gapText(w)+' · '+ref:w.blocked?'No new paper trades':ref+' · '+view.rows.length+(view.rows.length===1?' level':' levels');
  const mode=ruleName(d),source=sourceName(open);
  const state=open?`Open paper ${sideName(open.side)} · ${tm(open.t)} · ${fmt(open.entry)} · ${source}`:
    d.paused?'Paper trades paused':`Paper flat · ${mode}`;
  const recent=d.log.find(x=>['FIRST','PAIR','SIGNAL','ENTER'].includes(x.kind)&&x.source==='pair'&&x.range===d.range);
  const blocked=['PAIR','SIGNAL'].includes(recent?.kind)&&recent.reason?.startsWith('Opposite heatmap');
  const first=side?d.first[side]:d.first[-1]||d.first[1];
  const a=[...bot.scanner.active.values()].find(x=>!x.hit&&(!side||side===x.side));
  const live=a&&!a.hit?`Watching ${sideName(a.side)} · ${oz(a.oz)} at ${fmt(a.p)}`:'';
  const pair=d.need===1?'Watching for one order to go':first?sideName(first.side)+' 1/2 gone · '+fmt(first.p):'0/2 gone';
  const step=x=>x.kind==='FIRST'?'1/2 gone':(x.need===1?gone(x.filled):'2/2 gone')+(x.kind==='ENTER'?'':', no trade');
  const history=recent?`${tm(recent.t)} · ${sideName(recent.side)} ${step(recent)} · ${fmt(recent.p)}`:pair;
  const flash=d.mode==='visible'?(side?'Visible order · one trade per level':'Watching for a single side'):
    (blocked&&bot.q&&bot.q.t-recent.t<6000?'Skipped '+sideName(recent.side)+' · '+recent.reason:live||history);
  return `<div class="near-signal" data-side="${cue||0}">
    <strong>${arrow(cue)}</strong>
    <div><b>${detail}</b><small>${sub}</small></div>
    ${compact?'<span aria-hidden="true">›</span>':''}
  </div><div class="near-status"><span>${flash}</span><b>${state}</b></div>`;
}
function levelList(view){
  if(!view.rows.length)return '<p>No current large levels.</p>';
  return `<p>${view.viaBook?'Book midpoint':'Last trade'} ${fmt(view.reference)} · large size starts at ${oz(view.threshold)}. Rows are grouped in 0.10 price steps.</p>
    <table><thead><tr><th>Side</th><th>Price</th><th>Size</th><th>Gap</th><th>Age</th></tr></thead><tbody>${view.rows.map(({s,age,dist})=>
      `<tr><td>${tag(s.side)}</td><td>${fmt(s.p)}</td><td>${oz(s.q)}</td><td>${fmt(dist)}</td><td>${life(age)}</td></tr>`).join('')}</tbody></table>`;
}
const storageKey=v=>'terminal.v1.'+v;
const archiveKey=v=>'terminal-log.v1.'+v;
const resetKey=v=>'atlas.terminal-reset.'+v;
const icon=(i,c)=>`<svg class="bt-symbol" viewBox="0 0 32 32" style="color:var(--${c})" aria-hidden="true">
  <rect width="32" height="32" rx="9" fill="currentColor" opacity=".11"/>
  <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${[
    '<circle cx="16" cy="16" r="9"/><path d="M16 16l7-7M16 12a4 4 0 1 0 4 4"/>',
    '<path d="M16 6l9 4v6q0 6-9 10-9-4-9-10v-6zM12 16l3 3 5-6"/>',
    '<path d="M16 6l10 10-10 10L6 16zM13 16h6M16 13v6"/>',
    '<path d="M6 12h19l-5-5M26 20H7l5 5"/>',
    '<rect x="8" y="6" width="16" height="20" rx="3"/><path d="M12 12h8M12 16h8M12 20h5"/>',
    '<path d="M7 7v18h19M10 20l5-6 4 3 6-8"/>'
  ][i]}</g></svg>`;

function curve(d){
  const a=d.curve,top=Math.max(d.start,...a),bottom=Math.min(d.start,...a);
  const Y=v=>top===bottom?39:8+62*(top-v)/(top-bottom);
  const X=i=>6+i*328/Math.max(1,a.length-1);
  const line=a.map((v,i)=>(i?'L':'M')+X(i)+' '+Y(v)).join('');
  const end=a.length-1,col=d.balance>d.start?'up':d.balance<d.start?'dn':'blue';
  return `<svg class="bt-curve" role="img" aria-label="Closed paper balance, last ${a.length} points" viewBox="0 0 340 78">
    <path d="M6 ${Y(d.start)}H334" stroke="var(--dim)" stroke-dasharray="3 5" opacity=".65"/>
    <path d="${line}" fill="none" stroke="var(--${col})" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${X(end)}" cy="${Y(d.balance)}" r="4" fill="var(--${col})"/></svg>`;
}

// The state right before the one-order rule, byte for byte, for a way back.
const ruleBackup='atlas.before-one-order.20261231';
function backupLedgers(storage=localStorage){
  try{
    if(storage.getItem(ruleBackup)!==null)return true;
    const before={};
    for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k.startsWith('atlas.terminal.v1.'))before[k.slice(6)]=storage.getItem(k)}
    storage.setItem(ruleBackup,JSON.stringify({before,saved:Date.now(),source:'505ed496285ad245797355780dcd2bec06bc74e3'}));
    return true;
  }catch{return false}
}
// Settings of the whole app from before the Bot Terminal. What is set now is
// saved first, so the same button also brings the present settings back.
export function restorePreferences(storage=localStorage){
  const saved=JSON.parse(storage.getItem(backupKey)||'null');
  if(!saved?.before)return false;
  const keys=Object.keys(saved.before);
  const now=Object.fromEntries(keys.map(n=>[n,storage.getItem('atlas.'+n)]));
  const undo=storage.getItem('atlas.settings-swap');
  const next=undo?JSON.parse(undo):saved.before;
  for(const n of keys){if(next[n]===null||next[n]===undefined)storage.removeItem('atlas.'+n);else storage.setItem('atlas.'+n,next[n])}
  if(undo)storage.removeItem('atlas.settings-swap');else storage.setItem('atlas.settings-swap',JSON.stringify(now));
  return undo?'new':'old';
}
// Never modify the old preferences. Keep the exact first-seen values for a
// later rollback on this device, separate from the new per-market ledger.
const backupKey='atlas.before-terminal.20261231';
export function backupPreferences(storage){
  try{
    storage??=localStorage;
    if(storage.getItem(backupKey)!==null)return true;
    const keys=['S','desk','signalMode','dr','rules'];
    const before=Object.fromEntries(keys.map(n=>[n,storage.getItem('atlas.'+n)]));
    storage.setItem(backupKey,JSON.stringify({before,saved:Date.now(),source:'e8a2eac8adab621d439f27f37b2d2653b47530d1'}));
    return true;
  }catch{return false}
}

function options(values,selected,label){
  return values.map(v=>`<option value="${v}" ${v===selected?'selected':''}>${label(v)}</option>`).join('');
}
const entryMode=d=>d.mode==='visible'?'visible':d.need===1?'one':'two';
function layout(d){
  return `<div class="wrap bt">
    <header class="bt-title"><h1><span>ATLAS</span> Bot Terminal</h1><div class="bt-paper">Paper only</div></header>
    <div class="bt-meta"><span id="bt-market"></span><button data-to="dom">Order book ›</button><button data-to="desk">Six screens ›</button></div>
    <section class="bt-hero">
      <div class="bt-run"><button id="bt-power"></button><div><small id="bt-state"></small><b id="bt-run-label"></b><span id="bt-clock"></span></div></div>
      <div class="bt-totals" id="bt-totals"></div>
      <div class="bt-reset"><button id="bt-reset" class="bt-action" type="button">Reset trades</button><button id="bt-undo" class="bt-action" type="button" hidden>Undo reset</button></div>
    </section>
    <section class="bt-panel bt-near">
      <h2>Near price <button data-to="heat">Heatmap ›</button></h2>
      <div id="bt-direction"></div>
      <div class="bt-options">
        <label>Max distance<select id="bt-range">${options(ranges,d.range||DEFAULT_RANGE,x=>fmt(x)+(x===5?' · original':''))}</select></label>
        <label>Paper entry<select id="bt-mode">${options(['one','two','visible'],entryMode(d),x=>({one:'1 order gone',two:'2 orders gone',visible:'Visible order'})[x])}</select></label>
        <label>Filled orders<select id="bt-fills">${options(['yes','no'],d.fills?'yes':'no',x=>x==='yes'?'Count too':'Do not count')}</select></label>
        <label>Opposite signal<select id="bt-turn">${options(['any','gone','off'],d.turn||'any',x=>({any:'Close and turn',gone:'Turn on gone only',off:'Keep the trade'})[x])}</select></label>
      </div>
      <p id="bt-rule"></p>
      <details id="bt-levels"><summary id="bt-level-count">Live order levels</summary><div id="bt-level-list"></div></details>
    </section>
    <div class="bt-columns">
      <aside class="bt-panel bt-steps"><h2>Six checks <span>3s flow</span></h2><div id="bt-checks"></div></aside>
      <div class="bt-main">
        <section class="bt-panel bt-flow"><h2>Orders gone within 3 seconds <span id="bt-count"></span></h2>
          <div class="bt-pair" id="bt-pair"></div>
          <div id="bt-watching"></div>
          <div id="bt-latest" aria-live="polite"></div>
        </section>
        <div class="bt-split">
          <section class="bt-panel"><h2>Paper position <span id="bt-position-state"></span></h2><div id="bt-position"></div>
            <button id="bt-close" class="bt-action" hidden>Close paper position</button></section>
          <section class="bt-panel"><h2>Balance history <span id="bt-gain"></span></h2><div id="bt-balance"></div></section>
        </div>
        <section class="bt-panel bt-control"><h2>Fixed exits <span>Price per oz</span></h2>
          <form id="bt-settings">
            <label>SL distance<input id="bt-sl" inputmode="decimal" type="number" step=".01" min=".01" max="1000" value="${fmt(d.sl)}" required></label>
            <label>TP distance<input id="bt-tp" inputmode="decimal" type="number" step=".01" min=".01" max="1000" value="${fmt(d.tp)}" required></label>
            <button class="bt-action" type="submit">Apply</button>
          </form>
          <p id="bt-fixed"></p>
          <details><summary>Scanner settings & rules</summary>
            <div class="bt-options">
              <label>Minimum added size<select id="bt-size">${options(sizes,d.min,oz)}</select></label>
              <label>Time visible<select id="bt-ms">${options([0,1000,2000,2500],d.minMs,v=>v?life(v)+' – 3s':'Up to 3s')}</select></label>
            </div>
            <label class="bt-flag"><input type="checkbox" id="bt-alerts" ${d.alerts?'checked':''}>Show paper entry and exit alerts</label>
            <button id="bt-old" class="bt-action" type="button" hidden></button>
            <p>The distance limit applies to both checks. The heatmap and paper entries use the same live book. When the last trade is over 3.5 seconds old, Mid is the midpoint of the current bid and ask. Stale depth blocks entries. Large orders on both sides give WAIT. A nearby order on the other side blocks an entry. An order counts when it appears near the price and is gone within 3 seconds. A sell order gives SELL, a buy order gives BUY. With “2 orders gone” the second one must appear after the first is gone, and each side keeps its own count.</p>
            <p>Filled orders count too, so the signal comes at once. “Filled” means that trades were seen at that price or the price went through it. With “Do not count” I wait 0.4 seconds for late trade reports and leave those orders out. Several prices that go at the same moment count once. The feed shows sizes, not people, so it cannot prove why an order is gone.</p>
            <p>A paper sell uses the bid and a paper buy uses the ask. One position at a time. With “Close and turn” the opposite arrow closes the trade and opens the other one at once, also when a big waiting order makes the arrow. Every turn pays the gap between buy and sell price again. WAIT never closes a trade. Size is capped at 0.5% of balance at the stop and 1× exposure. A price gap as large as the stop blocks entry. No time exit. The other ATLAS strategies do not vote on this test. A direction describes displayed liquidity and can be wrong.</p>
            <p>Only runs with ATLAS visible and connected during gold hours. After a gap, an open position is marked uncertain and checked against the next observed quote. Exchange prices may differ from broker XAUUSD. No fees, real orders or guaranteed fills.</p>
          </details>
        </section>
        <section class="bt-panel"><h2>Did price follow? <span>Midpoint move</span></h2>
          <div class="bt-tabs" id="bt-horizons">${horizons.map(n=>`<button data-sec="${n}">${n}s</button>`).join('')}</div>
          <div id="bt-outcomes"></div>
          <p>Down after a sell order is gone, up after a buy order is gone. Close to 50% is like a coin. Flat moves stay in the total. Missing seconds are left out. This only checks the direction. It is not the paper result.</p>
        </section>
      </div>
      <section class="bt-panel bt-ledger"><h2>Activity log <button id="bt-export">Export CSV ↓</button></h2>
        <div id="bt-tabs" class="bt-tabs"><button data-log="pairs">Signals</button><button data-log="trades">Paper trades</button><button data-log="all">All events</button></div>
        <div id="bt-log"></div><p id="bt-tail"></p>
      </section>
    </div>
    <div class="bt-end">Simulation only · The device keeps a separate ledger for each exchange. Clearing browser storage removes its history.</div>
  </div>`;
}

function stageList(bot,status,tm){
  const d=bot.d,p=d.open,scan=bot.scanner,latest=d.log[0],n=Number(!!d.first[1])+Number(!!d.first[-1]);
  const entries=[
    ['Scanner','gold',status?'Idle':scan.active.size+' seen',oz(d.min)+' or more · '+(d.minMs?life(d.minMs)+' to ':'≤ ')+'3s'],
    ['Order check','dn',d.qualified+' counted',d.filtered+' left out'+(d.fills?'':' · '+scan.pending.length+' checking')],
    ['Direction','violet',d.pairs+(d.pairs===1?' signal':' signals'),d.need===1?(p?sideName(p.side):'Waiting for one order'):n?Object.keys(d.first).map(k=>sideName(+k)+' 1/2').join(' · '):p?sideName(p.side)+' 2/2':'Waiting for first removal'],
    ['Sizer','teal',p?oz(p.qty):'Ready',p?'Stop risk '+fmt(p.risk):'0.5% risk cap · 1× max'],
    ['Paper executor','up',p?sideName(p.side):d.paused?'Paused':'Flat',p?'Opened '+tm(p.t):'Fixed stop and target'],
    ['Ledger','blue','#'+(d.seq-(d.from||0)),latest?tm(latest.t)+' · '+latest.kind:'No events yet']
  ];
  return entries.map(([title,c,label,info],i)=>`<div class="bt-stage">${icon(i,c)}<div><div class="bt-stage-title"><b>${title}</b><small style="color:var(--${c})">${label}</small></div><span>${info}</span></div></div>`).join('');
}
function pairCard(d,s,tm){
  if(d.need===1){
    const x=d.log.find(r=>['SIGNAL','ENTER'].includes(r.kind)&&r.source==='pair'&&r.side===s);
    return `<div style="--side:var(--${s>0?'up':'dn'})"><div>${tag(s)}<b>${x?tm(x.t):'—'}</b></div>
      <div class="bt-track"><i class="${x?'lit':''}"></i></div>
      <span>${x?oz(x.oz)+' '+gone(x.filled)+' at '+fmt(x.p):'No '+(s>0?'buy':'sell')+' order gone yet'}</span>
      <span>${x?x.kind==='ENTER'?'Paper entry '+fmt(x.entry):'No entry':'One is enough'}</span></div>`;
  }
  const f=d.first[s],p=d.open?.side===s&&d.open.source!=='visible'?d.open:null;
  const count=f?1:p?2:0,col=s>0?'up':'dn';
  return `<div style="--side:var(--${col})"><div>${tag(s)}<b>${count} / 2</b></div>
    <div class="bt-track"><i class="${count?'lit':''}"></i><i class="${count===2?'lit':''}"></i></div>
    <span>${f?life(f.ms)+' · '+oz(f.oz):p?'Paper entry open':'Waiting for first'}</span>
    <span>${f?fmt(f.p)+' · '+tm(f.removed):p?'At '+fmt(p.entry):'Two are needed'}</span></div>`;
}
function position(bot,tm){
  const d=bot.d,p=d.open||d.last;
  if(!p)return `<div class="bt-empty">No paper position yet. ${d.mode==='visible'?'One nearby large order opens it.':d.need===1?'One order that is gone opens it.':'The second order that is gone on the same side opens it.'}</div>`;
  const close=d.open?(p.side>0?bot.q?.bid:bot.q?.ask):p.exit;
  const pnl=d.open?(close-p.entry)*p.side*p.qty:p.pnl;
  return `<div class="bt-pnl">${tag(p.side)}<b class="${tone(pnl)}">${signed(pnl)}</b></div>
    <div class="bt-trade-grid">${metric('Entry',fmt(p.entry))}${metric(d.open?'Exit quote':'Exit',fmt(close))}
    ${metric('SL',fmt(p.sl),'dn')}${metric('TP',fmt(p.tp),'up')}
    ${metric('Size',oz(p.qty))}${metric('Slippage / oz',signed(p.slip))}</div>
    <p>${p.source==='visible'?'Visible order at '+fmt(p.p)+' · '+gapText(p):(p.first?'Orders gone #'+p.first+' + #'+p.id:'Order '+gone(p.filled)+' #'+p.id)+' · '+fmt(p.p)} · ${tm(p.t)}${d.open?'':' · '+p.reason+' '+tm(p.end)}</p>
    ${p.reference?`<p>At entry · ${p.viaBook?'Mid':'Price'} ${fmt(p.reference)} · ${p.heatSide?'Heatmap '+sideName(p.heatSide)+' at '+fmt(p.heatPrice):'No opposing level'}</p>`:''}
    ${p.gap?'<p class="bt-warn">Data gap · exit path uncertain</p>':''}`;
}
function result(d,sec){
  return [[d.stats,'taken away'],[d.filled,'filled']].flatMap(([set,name])=>[-1,1].map(s=>{
    const a=set?.[s]?.[sec]||{n:0};
    return `<div class="bt-outcome"><div>${tag(s)}<small>${name}</small></div><div><b>${a.n?a.follow+' / '+a.n+' followed':'No sample yet'}</b><span>${a.n?a.flat+' flat · avg '+signed(a.sum/a.n)+' in direction':'Waiting for '+sec+'s of data'}</span></div>
      <strong>${a.n?Math.round(100*a.follow/a.n)+'%':'—'}</strong></div>`;
  })).join('');
}
function logRow(r,tm,esc){
  const col=r.kind==='ENTER'?'teal':r.kind==='EXIT'?'blue':r.kind==='FIRST'?'gold':'dim';
  const size=Number.isFinite(r.ms)?life(r.ms)+' · '+oz(r.oz)+' at '+fmt(r.p):'';
  const price=r.kind==='EXIT'?signed(r.pnl):r.kind==='ENTER'?fmt(r.entry):r.kind==='FIRST'?'1 / 2':r.kind==='PAIR'?'2 / 2':r.kind==='SIGNAL'?'No entry':'';
  return `<div class="bt-log-row"><time>${tm(r.t)}</time><b style="color:var(--${col})">${r.kind}</b>
    <div>${r.side?tag(r.side):''} ${r.id?'#'+r.id:''} ${r.first?'with #'+r.first:''}${r.filled?' filled':''}<span>${esc(r.reason)}${size?' · '+size:''}</span></div>
    <b class="${tone(r.pnl)}">${price}</b></div>`;
}

export function terminalPage(app,prefsPreserved=true){
  const ledgersPreserved=backupLedgers();
  let engine,bot,root,venue,started=0,sec=10,tab='pairs',owner=false,release,acquiring=false;
  let view=noOrders('Checking orders'),near=view.signal,status='',savedAt=0,error='',lastInfo=0,seen=-1;
  let sure=0; // a first tap on Reset trades counts for four seconds
  function resetTrades(){
    if(Date.now()>sure){sure=Date.now()+4000;setTimeout(render,4050);return}
    sure=0;
    const d=bot.d;
    // Without a copy there would be no way back, so then nothing is reset. An
    // empty account does not replace the copy of a real one.
    try{if(d.trades||d.open||!localStorage.getItem(resetKey(venue)))localStorage.setItem(resetKey(venue),JSON.stringify(d))}
    catch{app.toast('The phone could not save a copy. Nothing was reset.');return}
    bot.reset(Date.now());lookForCopy();app.toast('Trades are reset. “Undo reset” brings them back.');
  }
  function undoReset(){
    try{
      if(!bot.bringBack(localStorage.getItem(resetKey(venue)),Date.now()))return;
      localStorage.removeItem(resetKey(venue));lookForCopy();app.toast('Your trades are back.');
    }catch(x){app.bug(x)}
  }
  // Read once per market, reset and undo; not on every repaint.
  let copy=false;
  const lookForCopy=()=>{try{copy=localStorage.getItem(resetKey(venue))!==null}catch{copy=false}};
  const tm=t=>app.tm(t,1);
  const el=id=>root?.querySelector('#bt-'+id);
  const put=(id,html)=>{
    const a=el(id);
    if(a&&a._html!==html){a._html=html;a.innerHTML=html}
  };
  const text=(id,str)=>{const a=el(id);if(a&&a.textContent!==str)a.textContent=str};
  const fail=()=>{error='Storage unavailable · export your log before leaving.'};
  function save(force=false){
    if(!owner||!bot?.dirty||(!force&&Date.now()-savedAt<600))return;
    try{localStorage.setItem('atlas.'+storageKey(venue),JSON.stringify(bot.d));bot.dirty=false;savedAt=Date.now()}catch{fail()}
  }
  function alert(r){
    if(document.hidden||app.rp||app.hold)return;
    if(r.kind==='FIRST'&&(bot.d.mode==='visible'||Date.now()-lastInfo<5000||bot.d.open))return;
    // A turn is one message, not two.
    if(r.kind==='EXIT'&&r.turning)return;
    lastInfo=Date.now();
    // These two pages show the arrow and the trade; a message would cover them.
    if(r.turned&&['heat','terminal'].includes(app.page))return;
    if(r.turned)return app.toast(`Turned to ${sideName(r.side)} · ${fmt(r.entry)} · last trade ${signed(bot.d.last?.pnl)}`,2200);
    const msg=r.kind==='FIRST'?`${sideName(r.side)} order gone · 1 of 2 · ${life(r.ms)}`:
      r.kind==='ENTER'?`Paper ${sideName(r.side)} opened · ${fmt(r.entry)} · SL ${fmt(r.sl)} · TP ${fmt(r.tp)}`:
      `Paper ${sideName(r.side)} closed · ${signed(r.pnl)} · ${r.reason}`;
    app.toast(msg,r.kind==='FIRST'?2000:4200);
  }
  function acquire(){
    if(acquiring||owner||document.hidden||!venue)return;
    const v=venue;
    function start(){
      owner=true;started=Date.now();savedAt=0;seen=-1;
      bot=new Terminal(app.ls.get(storageKey(v)),alert,r=>{
        app.DB.put('kv',[archiveKey(v),r.n],r).catch(fail);
      });
      if(root?.isConnected){
        const d=bot.d;
        el('sl').value=fmt(d.sl);el('tp').value=fmt(d.tp);
        el('range').value=d.range;el('mode').value=entryMode(d);el('fills').value=d.fills?'yes':'no';el('turn').value=d.turn;
        el('size').value=d.min;el('ms').value=d.minMs;el('alerts').checked=d.alerts;
      }
    }
    if(!navigator.locks){start();return}
    acquiring=true;
    navigator.locks.request('atlas.terminal.'+v,{ifAvailable:true},async lock=>{
      if(!lock||venue!==v||document.hidden)return;
      start();
      await new Promise(resolve=>{release=resolve});
    }).catch(()=>{error='Could not reserve this device’s paper ledger.'}).finally(()=>{acquiring=false});
  }
  function suspend(reason){
    if(owner){bot.interrupt(reason);save(true)}
    owner=false;release?.();release=null;view=noOrders(reason);near=view.signal;
  }
  function attach(e){
    if(engine===e)return;
    suspend('Changed market');
    view=noOrders('Checking orders');near=view.signal;engine=e;venue=e.venue;
    bot=new Terminal();bot.d=app.ls.get(storageKey(venue))||emptyLedger();
    error='';seen=-1;sure=0;lookForCopy();acquire();
    e.on('trade',x=>{if(owner&&engine===e&&!app.rp&&!document.hidden)bot.trade(x)})
      .on('snapshot',t=>{if(owner&&engine===e)bot.interrupt('Book refreshed',t)})
      .on('gap',()=>{if(owner&&engine===e)bot.interrupt('Feed gap',e.now)})
      .on('depth',updates=>{
        if(!owner||engine!==e)return;
        const b=e.book,why=block();
        if(why){if(bot.q)bot.interrupt(why,e.now);view=noOrders(why);near=view.signal;return}
        const {qualified,trades}=bot.d;
        const displayed=near;
        view=liveOrderView(e,bot.d.range,view);
        near=view.signal;
        if(near.blocked){bot.interrupt(near.reason,e.now);return}
        bot.quote({t:b.t,bid:b.bb/100,ask:b.ba/100,reference:view.reference,viaBook:view.viaBook,
          signal:near,displayed,outside:(s,k)=>{
          // The deepest level can fall out of the feed without a cancellation.
          for(const price of (s>0?b.b:b.a).keys())if((price-k)*s<0)return false;
          return true;
        }},updates);
        const seq=bot.d.seq;
        if(near.side)bot.watch(near,view.active);
        if(app.page==='heat'&&!app.rp){
          heat();app.liqStrip?.();
          if(app.ch&&displayed?.wall!==near.wall)app.ch.dirty=true;
        }
        if(qualified!==bot.d.qualified||trades!==bot.d.trades||bot.d.seq!==seq)save(true);
      });
  }
  function block(){
    if(!owner)return document.hidden?'Hidden':'Waiting for this tab';
    if(app.rp)return 'Replay · monitoring off';
    if(document.hidden)return 'Hidden';
    if(app.hold||!app.gold?.open||!isOpen(engine.now))return 'Gold closed';
    if(venue==='hyper')return 'Needs incremental depth';
    const b=engine.book;
    if(app.stale()||engine.stale||!b.ready||!b.mid||b.crossed||Math.abs(engine.now-b.t)>3500||engine.delay-engine.skew>3500)
      return 'Waiting for fresh orders';
    return '';
  }
  document.addEventListener('click',ev=>{if(ev.target.closest?.('.bt-jump'))app.go('terminal')});
  document.addEventListener('visibilitychange',()=>document.hidden?suspend('App hidden'):acquire());
  window.addEventListener('pagehide',()=>suspend('Page closed'));
  window.addEventListener('pageshow',acquire);
  function heat(){
    const btn=document.getElementById('near-orders');
    if(!btn||!bot)return;
    const html=direction(view,bot,tm,true);
    if(btn._html!==html){btn._html=html;btn.innerHTML=html}
  }
  let retry=0;
  function pulse(){
    if(!app.e)return;
    if(engine!==app.e)attach(app.e);
    if(!owner&&Date.now()-retry>2000){
      retry=Date.now();acquire();
      if(!owner){bot.d=app.ls.get(storageKey(venue))||emptyLedger();seen=-1}
    }
    status=block();
    if(status&&owner&&bot.q)bot.interrupt(status,engine.now);
    const previous=near?.wall;
    view=status?noOrders(status):liveOrderView(engine,bot.d.range,view);
    near=view.signal;
    if(previous!==near.wall&&app.ch)app.ch.dirty=true;
    const seq=bot.d.seq;
    if(bot.q&&bot.q.t===view.t){
      Object.assign(bot.q,{signal:near,reference:view.reference,viaBook:view.viaBook});
      if(near.side)bot.watch(near,view.active);
    }
    save(seq!==bot.d.seq);
    heat();
    const d=bot.d,p=d.open,f=d.first[-1]||d.first[1];
    const preview=p?(near?.side?arrow(near.side)+' · ':'')+'Open paper '+sideName(p.side)+' '+tm(p.t):near?.side?arrow(near.side)+' · '+gapText(near):bot.recent()?arrow(bot.recent().side)+' · '+gone(bot.recent().filled):f?sideName(f.side)+' · 1 of 2':'orders gone in 3 s';
    for(const a of document.querySelectorAll('.bt-jump')){
      const label='Bot Terminal · '+(app.rp?'Replay paused':preview)+' ›';
      if(a.textContent!==label)a.textContent=label;
    }
  }

  function render(){
    if(!root?.isConnected||!bot)return;
    const d=bot.d,v=VENUES[venue],p=d.open,q=bot.q;
    const running=!status&&!d.paused;
    text('market',v.name+' · '+v.inst+' · '+v.unit);
    text('state',status||'Connected · '+v.name);
    text('run-label',d.paused?'Entries paused':status?'Monitoring paused':d.mode==='visible'?'Watching large orders':d.need===1?'Watching for one order to go':'Watching for two orders to go');
    text('clock',(owner?timeText(Date.now()-started)+' · ':'')+app.tzn());
    const power=el('power');
    power.setAttribute('aria-label',d.paused?'Resume paper entries':'Pause paper entries');
    power.title=power.getAttribute('aria-label');
    power.dataset.run=running?'on':'off';
    put('power',d.paused?'<svg viewBox="0 0 24 24"><path d="M6 3L21 12 6 21Z"/></svg>':
      '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/></svg>');
    for(const input of root.querySelectorAll('input,select,button[type="submit"],#bt-power,#bt-reset,#bt-undo'))input.disabled=!owner;
    put('totals',metric('Paper balance',amount(d.balance))+metric('Closed',d.trades)+metric('Wins',d.wins,'up')+metric('Losses',d.losses,'dn'));
    text('reset',Date.now()<sure?'Tap again to reset':'Reset trades');
    el('reset').dataset.sure=Date.now()<sure?1:0;el('undo').hidden=!copy;
    put('direction',direction(view,bot,tm));
    const visible=d.mode==='visible';
    const used=near?.wall&&d.walls?.[near.wall]==='entered';
    const rule=visible?'One paper entry per visible level. '+(used?'This level already triggered.':near?.side?(bot.plan(near.side).blocked||''):'Both sides close means WAIT.'):
      `One sell order gone = SELL, one buy order gone = BUY. ${d.need===1?'One is enough.':'Two on the same side are needed.'} ${d.fills?'Filled ones count too.':'Filled ones do not count.'}${({any:' When the arrow turns, the trade turns with it.',gone:' An order gone on the other side turns the trade.'})[d.turn]||''}`;
    const clash=p&&near.side===-p.side;
    const back=el('old');back.hidden=!d.before;
    text('old',d.before?(d.before.need===2?'Back to my old settings (2 orders)':'Back to the new settings (1 order)'):'');
    text('rule',clash?'The '+sideName(p.side)+' opened at '+tm(p.t)+'. This '+sideName(near.side)+' is a new observation. The open trade keeps its original SL and TP.':rule);
    text('level-count','Live order levels · '+view.rows.length);
    if(el('levels').open)put('level-list',levelList(view));
    text('count',visible?'Tracking only':d.qualified+' counted');
    put('checks',stageList(bot,status,tm));
    put('pair',pairCard(d,-1,tm)+pairCard(d,1,tm));
    const watching=[...bot.scanner.active.values()].filter(a=>!a.hit).sort((a,b)=>b.oz-a.oz);
    put('watching',status?app.esc(status)+(venue==='hyper'?' · Choose OKX, Bybit or Binance.':''):
      watching.map(a=>`<span>${tag(a.side)} ${oz(a.oz)} at ${fmt(a.p)} · ${life(Math.min(3000,Math.max(0,engine.now-a.start)))}</span>`).join('')||
      `Watching ${oz(d.min)}+ · ${d.minMs?life(d.minMs)+' to ':'up to '}3s · within ${fmt(d.range||DEFAULT_RANGE)}`);
    const f=d.flashes.find(a=>a.decision!=='Filtered');
    put('latest',f?`<div>${tag(f.side)} ${gone(f.filled)} · ${f.decision}${f.decision.includes('No entry')?' · '+app.esc(f.reason):''}</div><span>${app.full(f.t)} · ${oz(f.oz)} at ${fmt(f.p)} · ${life(f.ms)}</span>`:
      '<div>Waiting for an order to go</div><span>'+(visible?'Orders that go are saved while visible orders open the entries.':(d.need===1?'One order':'Two orders on one side')+' can open an entry if no nearby order is against it.')+'</span>');
    text('position-state',p?(status?'Open · delayed':'Open'):d.last?'Last closed':'Flat');
    put('position',position(bot,tm));el('close').hidden=!p;el('close').disabled=!!status||!q;
    text('gain',signed(d.balance-d.start)+' '+v.unit);
    const mark=p&&q?(p.side>0?q.bid:q.ask):null;
    const equity=p?(mark?d.balance+(mark-p.entry)*p.side*p.qty:NaN):d.balance;
    put('balance',curve(d)+`<div class="bt-trade-grid">${metric('Start',amount(d.start))}${metric('Equity now',amount(equity))}</div>
      <p>${d.turns?d.turns+' closed by the opposite signal · ':''}${d.trades-d.wins-d.losses} flat · ${d.uncertain} closes with gaps · fees excluded</p>`);
    text('fixed',`Next entry · SL ${fmt(d.sl)} / TP ${fmt(d.tp)}. Existing levels stay fixed.`);
    for(const b of root.querySelectorAll('[data-sec]'))b.setAttribute('aria-pressed',String(+b.dataset.sec===sec));
    for(const b of root.querySelectorAll('[data-log]'))b.setAttribute('aria-pressed',String(b.dataset.log===tab));
    put('outcomes',result(d,sec));
    if(seen!==bot.rev){
      seen=bot.rev;
      const rows=d.log.filter(r=>tab==='all'||(tab==='pairs'?['FIRST','PAIR','SIGNAL','ENTER','NEAR']:['ENTER','EXIT','GAP']).includes(r.kind)).slice(0,35);
      put('log',rows.map(r=>logRow(r,tm,app.esc)).join('')||'<p class="bt-empty">No matching events recorded yet.</p>');
    }
    text('tail',error||((!prefsPreserved||!ledgersPreserved)&&'Could not back up settings on this device.')||`${d.seq-(d.from||0)} events · latest 35 matching rows from the last 200 · ${app.tzn()}`);
  }
  async function download(){
    const v=venue,latest=bot.d.log.slice();
    let rows=[];
    try{rows=await app.DB.range('kv',archiveKey(v),(bot.d.from||0)+1,Number.MAX_SAFE_INTEGER)}catch{fail()}
    const list=[...new Map([...rows,...latest].map(r=>[r.n,r])).values()].sort((a,b)=>a.n-b.n);
    if(!list.length)return app.toast('No decisions to export yet.');
    const keys=['n','t','kind','side','id','first','start','removed','ms','p','oz','need','filled','entry','sl','tp','qty','risk','slip','exit','pnl','balance','gap','source','range','dist','startDist','reference','viaBook','removedRef','heatSide','heatPrice','wall','reason'];
    const cells=a=>a.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',');
    const csv=[cells(['venue','UTC',...keys]),...list.map(r=>cells([v,new Date(r.t).toISOString(),...keys.map(k=>k==='side'&&r.side?sideName(r.side):r[k])]))].join('\r\n');
    const link=document.createElement('a');
    link.download='ATLAS-'+v+'-3s-paper.csv';link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),20000);
  }
  function show(){
    pulse();
    const page=app.$('#page');
    page.innerHTML=layout(bot.d);root=page.querySelector('.bt');seen=-1;
    el('settings').onsubmit=ev=>{
      ev.preventDefault();
      if(!owner)return;
      if(bot.exits(Number(el('sl').value),Number(el('tp').value),Date.now())){
        app.toast('Fixed distances saved for future paper entries.');save(true);render();
      }else app.toast('Use positive distances with up to two decimals.');
    };
    el('levels').ontoggle=()=>{if(el('levels')?.open)put('level-list',levelList(view))};
    root.onchange=ev=>{
      if(!owner)return;
      const a=ev.target;
      if(a.id==='bt-mode'||a.id==='bt-fills'){
        const t=Date.now();
        if(a.id==='bt-fills')bot.configure('fills',a.value==='yes',t);
        else{bot.configure('mode',a.value==='visible'?'visible':'pair',t);if(a.value!=='visible')bot.configure('need',a.value==='one'?1:2,t)}
        pulse();save(true);return render();
      }
      const k={'bt-range':'range','bt-turn':'turn','bt-ms':'minMs','bt-size':'min','bt-alerts':'alerts'}[a.id];
      if(k){bot.configure(k,k==='alerts'?a.checked:k==='turn'?a.value:+a.value,Date.now());pulse();save(true);render()}
    };
    root.onclick=ev=>{
      const b=ev.target.closest('button');if(!b)return;
      if(b.dataset.to)return app.go(b.dataset.to);
      if(b.id==='bt-export')return download();
      if(b.dataset.sec)sec=+b.dataset.sec;
      if(b.dataset.log){tab=b.dataset.log;seen=-1}
      if(owner&&b.id==='bt-old'&&bot.restore(Date.now())){
        save(true);app.toast(bot.d.need===2?'Your old settings are back.':'The new settings are back.');return show();
      }
      if(owner&&b.id==='bt-reset')resetTrades();
      if(owner&&b.id==='bt-undo')undoReset();
      if(owner&&b.id==='bt-power')bot.configure('paused',!bot.d.paused,Date.now());
      if(owner&&b.id==='bt-close'&&!block())bot.close('Manual close');
      save(true);render();
    };
    render();
  }
  return {show,attach,pulse,heat,orders:()=>app.rp?null:view,highlight:()=>app.rp?null:near?.wall,up:render,hide(){root=null}};
}
