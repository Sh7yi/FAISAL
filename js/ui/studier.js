// Page "Price studier". It is added from outside: no other file of ATLAS knows about it, and it only
// reads the list of big orders and the recorded prices. It has its own storage and never sends anything.
import {Studier,AFTER,at,mid,kind,dir} from '../core/study.js';

const app=window.ATLAS,{$,esc,fmtQ,DB}=app;
const own={within:3,what:'all',h:60,...(()=>{try{return JSON.parse(localStorage.getItem('atlas.studier'))}catch{return null}})()};
const keep=()=>{try{localStorage.setItem('atlas.studier',JSON.stringify(own))}catch{}};
let st=null,venue='',engine=null,loading=false,saved=0,rev=-1,open=null,error='';
const f2=x=>x.toFixed(2),name=s=>s>0?'Buy':'Sell',col=s=>s>0?'up':'dn';
const span=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<1?'under 1 s':s<90?s+' s':s<5400?Math.round(s/60)+' min':(s/3600).toFixed(1)+' h'};
const times=n=>n===1?'once':n+' times';
const hn=h=>h<60?h+' s':h/60+' min';
const way=m=>{const d=dir(m);return d===null?'not seen':d>0?'up '+f2(m):d<0?'down '+f2(-m):'stayed'};
const tone=m=>({1:'up','-1':'dn'})[dir(m)]||'dim';
const END={gone:'removed',moved:'removed and put at another price',part:'partly filled, the rest removed',traded:'filled'};

const css=document.createElement('style');
css.textContent=`.ps-bar{display:flex;gap:6px;overflow-x:auto;margin:8px 0;scrollbar-width:none}.ps-bar::-webkit-scrollbar{display:none}
.ps .tl{grid-template-columns:62px 14px minmax(0,1fr) auto}.ps .tl em,.ps-sheet .tl em{white-space:normal}.ps .tl u{text-align:right}
.ps-sum{width:100%;border-collapse:collapse;font-size:13.5px}.ps-sum th{font-weight:500;color:var(--dim);font-size:12px;text-align:right;padding:4px 0 4px 7px}.ps-sum td{padding:8px 0 8px 7px;border-top:1px solid var(--line);text-align:right;font-family:var(--mono)}.ps-sum th:first-child,.ps-sum td:first-child{text-align:left;padding-left:0;font-family:var(--sf)}
.ps-story{margin:8px 0;padding:0;list-style:none}.ps-story li{padding:9px 0;border-bottom:1px solid var(--line);line-height:1.45}.ps-story time{font:12.5px var(--mono);color:var(--dim);display:block}
.ps-chart{width:100%;height:auto;display:block;margin:10px 0;background:var(--panel);border-radius:10px}`;
document.head.append(css);

// ---------- watching ----------
const key=v=>'study:'+v;
async function start(e){
  loading=true;const v=e.venue;let old=null;
  try{old=await DB.get('kv',key(v))}catch{}
  if(app.e===e){st=new Studier(old);engine=e;venue=v;saved=Date.now();rev=-1}
  loading=false;
}
function store(now){
  if(!st||(!now&&Date.now()-saved<5000))return;
  saved=Date.now();DB.put('kv',key(venue),st.save()).catch(x=>{error='The phone could not save the list: '+x.message});
}
function tick(){
  try{
    const e=app.e;
    if(!e||loading)return;
    if(engine!==e){if(engine)store(true);start(e);return}
    if(e.liq)st.step(e.liq.segs,e.heat.a,e.liq.last,e.trades.a);
    store();
    if(app.page==='studier'&&!document.hidden)draw();
    if(open&&!$('#sheet').hidden&&$('.ps-sheet'))fill(open);else open=null;
  }catch(x){error='The studier stopped for a moment: '+x.message}
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)store(true)});
addEventListener('pagehide',()=>store(true));

// ---------- words ----------
const gapT=(d,s)=>d<=.2?'at the price':f2(d)+(s>0?' below the price':' above the price');
function short(r){
  const k=kind(r.fate);
  if(k==='open'){
    const t=r.hits?`price came to it ${times(r.hits)}`:r.near<1e8?'price came as close as '+f2(r.near):'';
    return `Still waiting, ${span(st.lastT-r.t0)}${t?' · '+t:''}`;
  }
  const m=r.after[own.h],w=own.h in r.after?`then price ${dir(m)===null?'was not seen':dir(m)===0?'stayed':'went '+way(m)} in ${hn(own.h)}`:st.lastT<r.t1+own.h*1000?`${hn(own.h)} not over yet`:'loading the price after that';
  return `${END[r.fate][0].toUpperCase()+END[r.fate].slice(1)} after ${span(r.t1-r.t0)} · ${w}`;
}
const value=r=>kind(r.fate)==='open'?(r.now===undefined?null:r.now-r.p0):r.after[own.h];
const row=r=>{const m=value(r);return `<button class="tl" data-r="${esc(r.id)}"><time>${app.tm(r.fate==='open'?r.t0:r.t1,1)}</time><i class="dm ${col(r.side)}"></i><span><b>${name(r.side)} ${fmtQ(r.qm)} oz at ${f2(r.p)}</b><em>${short(r)}</em></span><u class="${tone(m)}">${dir(m)===null?'…':dir(m)===0?'0.00':(m>0?'↑ ':'↓ ')+f2(Math.abs(m))}</u></button>`};

// ---------- page ----------
const chips=(list,now,k)=>`<div class="ps-bar">${list.map(([v,n])=>`<button class="chip${v===now?' on':''}" data-${k}="${v}">${n}</button>`).join('')}</div>`;
function sums(){
  const a=st.pick({within:own.within});
  const line=(n,s,k)=>{
    const rows=a.filter(r=>r.side===s&&(k==='stay'?(r.fate==='open'?st.lastT:r.t1)-r.t0>=6e4:kind(r.fate)===k));
    // An order that stays is measured from the moment it showed up. That moment must have been seen.
    const o=k==='stay'?st.sum(rows.filter(r=>!r.early),r=>r.came[60]):st.sum(rows,r=>r.after[own.h]);
    return `<tr><td><b class="${col(s)}">${name(s)}</b> ${n}</td><td>${o.n}</td><td class="up">${o.n?o.up:'–'}</td><td class="dn">${o.n?o.down:'–'}</td><td>${o.n?o.same:'–'}</td><td class="${tone(o.avg)}">${o.n?(o.avg>0?'+':'')+f2(o.avg):'–'}</td></tr>`;
  };
  const head=t=>`<tr><th>${t}</th><th>Times</th><th>Up</th><th>Down</th><th>Same</th><th>Average</th></tr>`;
  return `<table class="ps-sum">${head(hn(own.h)+' after it was gone')}${line('order removed',-1,'gone')}${line('order removed',1,'gone')}${line('order filled',-1,'used')}${line('order filled',1,'used')}</table>
    <table class="ps-sum">${head('1 min after it showed up')}${line('order that stayed',-1,'stay')}${line('order that stayed',1,'stay')}</table>`;
}
function draw(){
  const p=$('#page .ps');if(!p)return;
  const put=(id,h)=>{const x=$('#ps-'+id);if(x&&x._h!==h){x._h=h;x.innerHTML=h}};
  if(!st||!engine){put('list','<p class="dim">Loading…</p>');return}
  st.lastT=engine.liq?.last||engine.now;
  const c=engine.heat.a.at(-1),now=c?mid(c):null;
  const wait=app.rp?'The replay is on. The studier only follows the live market.':app.hold?'Real gold is closed. New orders come when it opens.':engine.stale||!c?'Waiting for live orders…':'';
  put('now',`${app.V().name}${now?' · price '+f2(now):''} · ${st.list.filter(r=>kind(r.fate)!=='lost').length} big orders studied${wait?'<br>'+wait:''}${error?'<br>'+esc(error):''}`);
  put('near',chips([[1,'Within 1.00'],[3,'Within 3.00'],[1e9,'All']],own.within,'near'));
  put('what',chips([['all','All'],['open','Staying'],['gone','Removed'],['used','Filled']],own.what,'what'));
  put('h',chips(AFTER.map(h=>[h,hn(h)]),own.h,'h'));
  const open=own.what==='all'||own.what==='open'?st.pick({within:own.within,what:'open'}).sort((a,b)=>Math.abs(a.p-now)-Math.abs(b.p-now)).slice(0,own.what==='open'?60:6):[];
  const done=own.what==='open'?[]:st.pick({within:own.within,what:own.what}).filter(r=>r.fate!=='open').slice(0,60);
  put('list',(open.length?`<h2>Orders that stay</h2><p class="dim sm">The arrow shows what the price did since the order showed up.</p>${open.map(row).join('')}`:'')+
    (done.length?`<h2>Orders that are gone</h2><p class="dim sm">The arrow shows what the price did in ${hn(own.h)} after that.</p>${done.map(row).join('')}`:'')||
    '<p class="dim">No big order came this close yet. Tap “All” or wait a little.</p>');
  put('sum',sums());
}
function show(){
  $('#page').innerHTML=`<div class="wrap ps"><h1>Price studier</h1><p>What the price did for every big order: one that showed up and was removed, one that was filled, and one that stays. Tap an order to read its story.</p>
    <p class="dim sm" id="ps-now"></p><div id="ps-near"></div><div id="ps-what"></div>
    <p class="dim sm" style="margin-bottom:0">Look at the price this long after an order is gone:</p><div id="ps-h"></div>
    <div id="ps-list"></div><h2>What the price usually did</h2><div id="ps-sum"></div>
    <p class="note">When up and down are close to half and half, it is like a coin. With fewer than 30 times it says almost nothing. This page only watches. It does not change your orders, signals or settings, and it is not advice to buy or sell.</p></div>`;
  $('#page').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.r)return story(d.r);
    if(d.near)own.within=+d.near;else if(d.what)own.what=d.what;else if(d.h)own.h=+d.h;else return;
    keep();draw();
  };
  draw();
}

// ---------- one order ----------
function chart(r){
  const H=engine.heat.a,z=kind(r.fate)==='open'?H.at(-1)?.t:r.t1+3e5,len=Math.max(6e4,(r.fate==='open'?z:r.t1)-r.t0),a=Math.max(r.t0-Math.min(6e4,len*.3),z-36e5);
  const C=H.slice(at(H,a),at(H,z+1));if(C.length<5)return '';
  const P=C.map(mid),hi=Math.max(r.p,...P)+.05,lo=Math.min(r.p,...P)-.05,x=t=>8+344*(t-C[0].t)/Math.max(1,C.at(-1).t-C[0].t),y=p=>10+120*(hi-p)/(hi-lo);
  const k=Math.ceil(C.length/500);let d='',pt=0;
  for(let i=0;i<C.length;i+=k){d+=(C[i].t-pt>5000*k?'M':'L')+x(C[i].t).toFixed(1)+' '+y(P[i]).toFixed(1);pt=C[i].t}
  const x0=Math.max(8,x(r.t0)),x1=Math.min(352,x(r.fate==='open'?C.at(-1).t:r.t1)),c=`var(--${col(r.side)})`;
  return `<svg class="ps-chart" viewBox="0 0 360 156" role="img" aria-label="Price around this order"><path d="M${d.slice(1)}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M${x0} ${y(r.p)}H${Math.max(x1,x0+3)}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>
    ${r.fate==='open'?'':`<path d="M${x1} 8V134" stroke="var(--dim)" stroke-dasharray="3 4"/>`}
    <text x="8" y="150" font-size="11" fill="var(--dim)">${app.tm(C[0].t,1)}</text><text x="352" y="150" text-anchor="end" font-size="11" fill="var(--dim)">${app.tm(C.at(-1).t,1)}</text></svg>
    <p class="dim sm">White: the price. ${r.side>0?'Green':'Red'}: this order while it waited.${r.fate==='open'?'':' Dotted line: the moment it was gone.'}</p>`;
}
function fill(id){
  const box=$('.ps-sheet'),r=st?.list.find(x=>x.id===id);if(!box||!r)return;
  st.lastT=engine.liq?.last||engine.now;
  const k=kind(r.fate),end=k==='open'?st.lastT:r.t1,L=[],li=(t,x)=>L.push(`<li><time>${t?app.tm(t,1):''}</time>${x}</li>`);
  li(r.t0,`${r.early?'It was already there when I started to watch':'It showed up'}: ${fmtQ(r.q0)} oz to ${r.side>0?'buy':'sell'} at ${f2(r.p)}. The price was ${f2(r.p0)}, so the order was ${gapT(Math.abs(r.d0),r.side)}.`);
  const move=`The price moved between ${f2(r.lo)} and ${f2(r.hi)}.`;
  const reach=r.hits?`It came to the order ${times(r.hits)}${r.past?' and went through it':k==='used'?'':r.on?k==='open'?' and is there right now':' and was still there when the order went away':' and turned back'}.`:r.near<1e8?`It came as close as ${f2(r.near)} and did not reach it.`:'';
  li(0,`${k==='open'?'It has been waiting for':'It waited for'} ${span(end-r.t0)}. ${move} ${reach}${r.qm>r.q0*1.2?` The order grew to ${fmtQ(r.qm)} oz.`:''}${r.hole?' ATLAS was closed for a part of this time.':''}`);
  if(k==='open')li(st.lastT,`<b>It is still there</b>, ${fmtQ(r.q)} oz now. Since it showed up, the price ${dir(r.now-r.p0)===0?'stayed about the same':`went <b class="${tone(r.now-r.p0)}">${way(r.now-r.p0)}</b>`}.`);
  else li(r.t1,k==='used'?`<b>It was filled.</b> Trades used up most of it${r.p1===null?'':`. The price was ${f2(r.p1)}`}.`:
    `<b>It was removed</b>${r.fate==='part'?' after a part of it was filled':r.tr>0?`, after ${fmtQ(r.tr)} oz were filled`:' without being filled'}${r.p1===null?'':`. The price was ${f2(r.p1)}`}.${r.fate==='moved'&&r.to?` A similar order showed up at ${f2(r.to)} right after.`:''}`);
  const cells=k==='open'?[60,300].map(h=>[hn(h)+' after it came',r.came[h],h in r.came,r.t0+h*1000]):AFTER.map(h=>[hn(h)+' later',r.after[h],h in r.after,r.t1+h*1000]);
  const grid=cells.map(([n,m,ok,t])=>`<div><span>${n}</span><b class="${ok?tone(m):'dim'}">${ok?(dir(m)===null?'not seen':dir(m)===0?'same':(m>0?'↑ ':'↓ ')+f2(Math.abs(m))):t>st.lastT?'in '+span(t-st.lastT):'loading'}</b></div>`).join('');
  const S=st.same(r),g=S.filter(x=>kind(x.fate)==='gone').length,u=S.filter(x=>kind(x.fate)==='used').length,o=st.sum(S,x=>x.after[60]);
  const h=`<h1 class="${col(r.side)}">${name(r.side)} order at ${f2(r.p)}</h1>${chart(r)}<ul class="ps-story">${L.join('')}</ul><h2>${k==='open'?'What the price did after it showed up':'What the price did after it was gone'}</h2><div class="kv">${grid}</div>
    <h2>This price before</h2><p>${S.length?`${S.length} other big order${S.length===1?' was':'s were'} at this price: ${g} removed, ${u} filled, ${S.length-g-u} still there.${o.n?` One minute after they were gone the price was higher ${times(o.up)}, lower ${times(o.down)} and the same ${times(o.same)}.`:''}`:'No other big order was at this price since I watch.'}</p>
    <p class="dim sm">One order can belong to many people, and I cannot see why it was removed.</p>`;
  if(box._h!==h){box._h=h;box.innerHTML=h}
}
function story(id){open=id;app.sheet('<div class="ps-sheet"></div>');fill(id)}

// ---------- adding the page ----------
app.pages.studier={show,up(){}};
const more=app.pages.more,all=more.show;
more.show=function(){
  all.call(this);
  $('#page .tiles')?.insertAdjacentHTML('afterbegin','<button data-p="studier"><b>Price studier</b><span>What the price did for each big order</span></button>');
};
if(location.hash==='#studier'||app.page==='more')app.route();
app.studier={get list(){return st?.list||[]},get error(){return error}};
// The paper account is a page of its own. When it cannot be loaded, everything else goes on.
import('./account.js').catch(x=>console.warn('paper account',x));
