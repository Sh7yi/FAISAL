// A read-only scenario at the selected desk interval. Never submits or records a trade.
import {bricks,frames,MIN} from './desk.js';

const last=a=>a.at(-1),valid=Number.isFinite;
const sign=(x,band=0)=>x>band?1:x< -band?-1:0;
const majority=a=>sign(a.reduce((x,y)=>x+y,0));
const fmt=n=>valid(n)?n.toFixed(2):'—';
const row=(name,side,note)=>({name,side,note});
const wait=(reason,rows=[])=>({action:'WAIT',side:0,reason,rows});
export const flowTypes=new Set(['absorbBuy','absorbSell','sweepUp','sweepDn','stop','accept','reject']);

// One direction per family. Long averages without enough history abstain.
// Rebuild this part only when the closed bars or desk settings change.
export function evidence(m,{tf,brick}){
  const {s,B,dir,levels:L,session:a}=m;
  const c=last(B)?.c,atr=last(s.atr);
  if(B.length<34||![c,atr,last(s.adx),last(s.hist),last(s.rsi),last(s.rvol)].every(valid)||atr<=0)return null;
  const times=dir.map(x=>x==='Rising'?1:x==='Falling'?-1:0);
  const t=times[frames.indexOf(tf)],ema=s.ribbon.map(last).filter(valid);
  const stack=majority(ema.slice(1).map((v,i)=>sign(ema[i]-v)));
  const [mid,high,low]=s.bb.map(last);
  const r=last(bricks(B,brick));
  const signals=[stack,sign(c-last(s.supertrend)),sign(c-mid),r?sign(r.c-r.o):0];
  const agree=times.filter(v=>v===t).length;
  const trend=t&&agree>=2&&majority(times)===t&&signals.filter(v=>v===t).length>=3?t:0;

  const rsi=last(s.rsi),hist=last(s.hist),adx=last(s.adx);
  const impulse=[sign(rsi-50,2),sign(hist),sign(last(s.plus)-last(s.minus))];
  const momentum=adx>=18&&Math.abs(impulse.reduce((x,y)=>x+y,0))>=2?majority(impulse):0;
  const middle=b=>(b.l+b.h)/2;
  const pivot=L.pivots.find(([k])=>k==='Pivot')?.[1];
  const refs=[pivot,L.retraces.find(([k])=>k==='50.0%')?.[1],
    L.weekly&&!L.weekPartial?middle(L.weekly):null,
    ...L.sessions.filter(x=>x.range&&x.start<=last(B).t+tf).map(x=>middle(x.range))].filter(valid);
  const levels=majority(refs.map(p=>sign(c-p,.1*atr)));
  const rv=last(s.rvol),p=a.p;
  const volume=p&&valid(a.mean)&&rv>=.65&&a.count>=5?
    majority([a.mean,p.poc,(p.val+p.vah)/2].map(x=>sign(c-x,.05*atr))):0;
  const event=last(m.events);
  const recent=event&&last(B).t+tf-event.t<3*tf&&event.t<=last(B).t+tf?event:null;
  const barriers=[L.prev?.h,L.prev?.l,L.weekly?.h,L.weekly?.l,...L.pivots.map(x=>x[1]),
    ...L.sessions.filter(x=>x.range&&!x.open&&!x.partial).flatMap(x=>[x.range.h,x.range.l])].filter(valid);
  return {c,atr,high,low,barriers,
    trend:row('Trend',trend,`${times.filter(x=>x>0).length} up · ${times.filter(x=>x<0).length} down · ${ema.length} EMAs, bands, Supertrend & bricks`),
    momentum:row('Momentum',momentum,`RSI ${fmt(rsi)} · MACD gap ${fmt(hist)} · ADX ${fmt(adx)} & DI`),
    levels:row('Key prices',levels,`${refs.length} references · pivot ${fmt(pivot)} · range midpoints`),
    volume:row('Volume',volume,`VWAP ${fmt(a.mean)} · busiest ${fmt(p?.poc)} · ${fmt(rv)}× volume${a.partial?' · partial':''}`),
    breaks:row('Breaks',recent?.side||0,recent?recent.kind+' at '+fmt(recent.p):'No break or sweep in the last 3 bars')};
}

// The trade side comes from executions, never candle color. A heavily
// opposed book or fresh opposing tape event withholds confirmation.
function flow(m,{book,now,events=[]}){
  const d=m.delta,n=Math.min(d.length,5);
  if(n<3)return row('Order flow',0,'Need 3 complete minutes of signed trades');
  const delta=last(d)-(d.at(-n-1)??0);
  const skew=(book.buy-book.sell)/(book.buy+book.sell);
  const recent=events.findLast(x=>flowTypes.has(x.type)&&x.t<=now&&now-x.t<MIN);
  const side=sign(delta);
  const blocked=skew*side<-.5||recent?.side*side<0;
  return row('Order flow',blocked?0:side,`${n}m delta ${fmt(delta)} oz · ${Math.round((1+skew)*50)}% bids${blocked?' · conflict':''}`);
}

function prices(m,x,side,book,rows){
  const entry=Math.round((side>0?book.ask:book.bid)*100);
  const range=x.atr*100,spread=Math.round((book.ask-book.bid)*100);
  const swing=side>0?Math.min(...m.B.slice(-3).map(b=>b.l)):Math.max(...m.B.slice(-3).map(b=>b.h));
  const risk=Math.ceil(Math.max(1.25*range,3*spread,side*(entry-100*swing)+.15*range));
  if(risk>3*range)return wait('The latest swing would put the stop too far away.',rows);
  // Keep the target in front of the next reference or unbroken opposing zone.
  const distances=x.barriers.map(p=>side*(100*p-entry)).filter(d=>d>.001);
  for(const z of m.zones){
    if(z.top!==(side>0))continue;
    if(entry>=100*z.lo&&entry<=100*z.hi)return wait('Price is inside an opposing zone.',rows);
    const d=side*(100*(z.top?z.lo:z.hi)-entry);
    if(d>0)distances.push(d);
  }
  const room=Math.floor(Math.min(...distances)-Math.max(1,spread,.1*range));
  const reward=Math.min(2*risk,room);
  const sl=entry-side*risk,tp=entry+side*reward;
  if(reward<1.5*risk)return wait('A nearby price level leaves less than 1.5× the risk.',rows);
  if(![sl,tp,entry,risk].every(n=>Number.isSafeInteger(n)&&n>0))return wait('No valid price range.',rows);
  return {action:side>0?'BUY':'SELL',side,entry:entry/100,sl:sl/100,tp:tp/100,rr:reward/risk,
    reason:`TP is ${fmt(reward/risk)}× risk`,rows};
}

export function combine(m,x,ctx){
  const {tf,now,book,stale,open,replay,trade}=ctx;
  if(replay)return wait('Replay mode. Live signals are paused.');
  if(!open)return wait('Gold is closed. Signals resume during market hours.');
  if(stale||!valid(now))return wait('Feed delayed or offline. Waiting for fresh data.');
  if(!book||![book.bid,book.ask,book.buy,book.sell].every(v=>valid(v)&&v>0)||book.bid>=book.ask)
    return wait('Waiting for fresh prices on both sides.');
  if(!valid(trade?.t)||!valid(trade?.p)||trade.p<=0||now-trade.t>30000||trade.t>now+1000)
    return wait('Waiting for a recent trade.');
  if(!x)return wait('Need at least 34 closed bars and valid indicators.');
  const end=Math.floor(now/tf)*tf;
  if(m.B.length<3||m.B.slice(-3).some((b,i)=>b.t!==end-(3-i)*tf))return wait('Recent bars are missing. Waiting for a complete close.');
  const f=flow(m,ctx),rows=[x.trend,x.momentum,x.levels,x.volume,f,x.breaks];
  if(book.ask-book.bid>.20*x.atr)return wait('The price gap is over 20% of the usual bar range.',rows);
  const mid=(book.bid+book.ask)/2;
  if(Math.abs(mid-x.c)>x.atr||Math.abs(mid-trade.p)>x.atr||mid>x.high+x.atr*.5||mid<x.low-x.atr*.5)
    return wait('Price moved too far. Waiting for a closer match.',rows);
  const side=x.trend.side;
  if(!side)return wait('Trend is mixed across timeframes or studies.',rows);
  if(x.momentum.side!==side)return wait('Momentum does not confirm the trend.',rows);
  if(m.delta.length<3)return wait('Need 3 complete minutes of buy and sell data.',rows);
  if(f.side!==side)return wait('Order flow does not confirm the trend.',rows);
  const conflict=rows.find(x=>x.side===-side);
  if(conflict)return wait('Conflicting signal from '+conflict.name.toLowerCase()+'.',rows);
  if(rows.filter(r=>r.side===side).length<4)return wait('Only 3 of 6 agree. Waiting for a fourth.',rows);
  return prices(m,x,side,book,rows);
}

// Hold the first qualifying quote within one bar. Suppress it on disagreement.
// A lost feed or a large move retires it. This is not a fill or position tracker.
export class Plan{
  read(m,x,ctx){
    const {now,tf,book}=ctx,key=Math.floor(now/tf);
    if(this.key!==key||this.tf!==tf||this.settings!==ctx.settings||this.engine!==ctx.engine||now<this.seen){
      this.key=key;this.tf=tf;this.settings=ctx.settings;this.engine=ctx.engine;this.fixed=null;this.ended=false;
    }
    const p=combine(m,x,ctx);
    const q=this.fixed;
    if(q){
      const touch=q.side>0?book?.bid:book?.ask;
      const current=q.side>0?book?.ask:book?.bid;
      const drift=Math.abs(q.entry-current)>.35*Math.abs(q.entry-q.sl);
      if(drift||now-this.seen>6000||!p.rows.length||!valid(touch)||q.side*(touch-q.sl)<=0||q.side*(touch-q.tp)>=0||
        (p.side&&q.side!==p.side))this.ended=true;
      if(this.ended&&p.rows.length){
        this.seen=now;
        return wait((drift?'Price moved too far.':'Setup expired.')+' Waiting for the next bar.',p.rows);
      }
    }
    this.seen=now;
    if(!p.side)return p;
    if(!q)this.fixed={...p,at:now,expires:(key+1)*tf};
    return {...this.fixed,rows:p.rows,reason:p.rows.filter(r=>r.side===p.side).length+' of 6 agree · '+this.fixed.reason};
  }
}
