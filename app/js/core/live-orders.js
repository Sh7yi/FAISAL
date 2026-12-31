import {binOf,quantile} from './util.js';

// Live heatmap, next-order strip and both paper entry paths read this view.
// Leave the recorded LiqMap and its historical waiting() semantics alone.
export const DEFAULT_RANGE=1;
const MAX_AGE=3500,LEFT=250;
const round=x=>Math.round(x*100)/100;
export const noOrders=reason=>({rows:[],active:new Map(),signal:{blocked:true,reason},reason});

// Trade prints can be sparse even while the book is updating. Only use the
// midpoint of a fresh two-sided book and identify that reference in the UI.
export function orderReference(e){
  const b=e?.book;
  if(!b?.ready||!b.mid||b.crossed||e.stale||!Number.isFinite(e.now)||!Number.isFinite(b.t)||
      Math.abs(e.now-b.t)>MAX_AGE)return null;
  // A last trade that lies outside the current quotes and is older than them is
  // history: the price has moved on, so the distance must not start from it.
  const {p,t}=e.last||{},k=Math.round(p*100);
  const left=t<b.t-LEFT&&(k<b.bb||k>b.ba);
  const viaBook=!(p>0&&Number.isFinite(t)&&Math.abs(e.now-t)<=MAX_AGE&&!left);
  return {reference:round(viaBook?b.mid/100:e.last.p),viaBook};
}

export function liveOrderView(e,range=DEFAULT_RANGE,previous){
  const ref=orderReference(e);
  if(!ref)return noOrders('Waiting for fresh depth');
  const {reference,viaBook}=ref,{book,liq}=e,t=book.t;
  const rows=[],active=new Map(),nearest={};
  // Keep both sides separate, including when the spread is under ten cents.
  // `at` keeps the real price of the largest order of each row. The middle of
  // the row made sells look 0.05 too far away and buys 0.05 too near.
  const bins=new Map(),at=new Map();
  for(const side of [1,-1]){
    for(const [k,q] of side===1?book.b:book.a){
      if(Math.abs(k-book.mid)>2510||!(q>0))continue;
      const key=binOf(k)*side;
      bins.set(key,(bins.get(key)||0)+q);
      const best=at.get(key);
      if(!best||q>best[1])at.set(key,[k,q]);
    }
  }
  // Reuse the heatmap threshold, including while a new level is younger
  // than the next one-second column. Estimate it on initial connection.
  let threshold=liq?.th;
  if(!(threshold>0)){
    const v=[...bins.values()];
    threshold=v.length>=12?Math.max(5*quantile(v,.5),quantile(v,.97)):5;
  }
  for(const [key,q] of bins){
    const b=Math.abs(key),side=Math.sign(key),p=at.get(key)[0]/100;
    const live=previous?.active.get(key),historic=liq?.act.get(b);
    const saved=historic?.side===side&&historic.fate==='open'&&!historic.low&&
      Math.abs(t-liq.last)<=3000?historic:null;
    const old=live||saved;
    // Respect a reduction immediately, without waiting for the map to end
    // its historical segment. No ten-second wait or per-side ranking cap.
    if(old?q+1e-6<.4*old.qm:q+1e-6<threshold)continue;
    const t0=old?.t0??t,id=old?.id??(t+'_'+b+'_'+side);
    const s={id,b,side,p,t0,t1:t,tm:q>(old?.qm||0)?t:old.tm,q0:old?.q0??q,
      qm:Math.max(q,old?.qm||0),q,tr:saved?.tr||0,low:0,fate:'open',near:old?.near??!previous};
    active.set(key,s);
    const age=Math.max(0,t-t0);
    const dist=round((reference-p)*side);
    const row={s,w:q,beg:t0,holes:[],age,dist};
    rows.push(row);
    if(dist>0&&(!nearest[side]||dist<nearest[side].dist))nearest[side]=row;
  }
  rows.sort((a,b)=>Math.abs(a.dist)-Math.abs(b.dist));
  const close=[nearest[-1],nearest[1]].filter(x=>x&&x.dist<=range);
  let signal;
  if(close.length===2)signal={conflict:true,reason:'Large orders on both sides'};
  else if(close.length){
    const {s,age,dist}=close[0];
    signal={side:s.side,wall:s.id,p:s.p,oz:s.q,dist,ms:age,start:s.t0,reference,viaBook};
  }else{
    const next=rows.find(x=>x.dist>0);
    signal={reason:next?'Nearest '+(next.s.side>0?'buy':'sell')+' is '+next.dist.toFixed(2)+' away':'No large orders nearby'};
  }
  return {rows,active,nearest,signal,reference,viaBook,threshold,range,t};
}

export function entryConflict(signal,side){
  if(signal?.blocked||signal?.conflict)return signal.reason;
  if(signal?.side===-side)return 'Opposite heatmap '+(signal.side>0?'BUY':'SELL')+' at '+signal.p.toFixed(2);
  return '';
}
