// Closed-candle, two-timeframe Heikin Ashi reversal. All t fields on bars
// are OPEN times. A signal becomes observable only at the stated close.
import {MIN,closedBars,zones} from './desk.js';
import {swings,breaks} from './structure.js';
import {LIB} from './indicators.js';

export const HIGH=15*MIN,LOW=2*MIN,WINDOW=90*MIN;
const last=a=>a.at(-1);
const EPS=1e-8;
const empty=(stage,reason)=>({stage,reason,side:0,bos:[]});

// Never smooth over a missing interval. The first open is seeded from real OHLC.
export function heikin(B,tf){
  const a=[];
  for(const b of B){
    const prev=last(a);
    const o=prev&&prev.t+tf===b.t?(prev.o+prev.c)/2:(b.o+b.c)/2;
    const c=(b.o+b.h+b.l+b.c)/4;
    a.push({t:b.t,o,c,h:Math.max(b.h,o,c),l:Math.min(b.l,o,c)});
  }
  return a;
}

export const lineAt=(line,t)=>line.b.p+(line.b.p-line.a.p)*(t-line.b.t)/(line.b.t-line.a.t);
const crossed=(line,prev,b,trend)=>
  (prev.c-lineAt(line,prev.t))*trend>=-EPS&&(b.c-lineAt(line,b.t))*trend< -EPS;

// A rising support line uses two higher swing lows. Falling resistance
// uses two lower highs. Do not fit across an earlier close through the line.
function fit(B,pivots,i,trend){
  const pair=pivots.filter(p=>p.ok<=i&&p.k===-trend).slice(-2);
  if(pair.length!==2)return null;
  const [a,b]=pair;
  if((b.p-a.p)*trend<=EPS)return null;
  const line={a,b,known:B[i].t};
  for(let j=a.i+1;j<=i;j++)if((B[j].c-lineAt(line,B[j].t))*trend< -EPS)return null;
  return line;
}

// Replay in confirmation order. Breaks consume distinct swing levels. A
// change of character clears the count. Existing lines are checked before
// handling a same-bar opposite structural break or newly confirmed pivot.
function structure(B){
  const pivots=swings(B,2),events=breaks(B,pivots);
  let bos=[],line=null,setup=null,k=0;
  for(let i=0;i<B.length;i++){
    const b=B[i],trend=last(bos)?.side;
    if(line&&crossed(line,B[i-1],b,trend)){
      const impulse=B.slice(line.a.i,i+1);
      const invalid=trend>0?Math.max(...impulse.map(x=>x.h)):Math.min(...impulse.map(x=>x.l));
      setup={stage:3,trend,side:0,bos,line,breakAt:b.t+HIGH,invalid};
      bos=[];line=null;
    }
    while(events[k]?.i===i){
      const ev=events[k++];
      if(ev.type!=='BOS'){bos=[];line=null;continue}
      const prev=last(bos);
      if(!prev||prev.side!==ev.side||(ev.p-prev.p)*ev.side<=EPS){
        bos=[ev];line=null;
      }else if(!line)bos=[prev,ev];
    }
    if(!line&&bos.length===2)line=fit(B,pivots,i,last(bos).side);
  }
  if(setup&&last(B).t+HIGH<setup.breakAt+WINDOW)return setup;
  const reason=line?'Waiting for the 15m trendline break.':bos.length===2?'Waiting for two confirmed 15m anchors.':
    bos.length?'Waiting for a second 15m structure break.':'Waiting for two 15m structure breaks.';
  return {stage:bos.length,bos,line,trend:last(bos)?.side,side:0,reason};
}

function pullback(setup,lower,now){
  const {trend,breakAt,invalid}=setup;
  // A 2m candle that straddles an odd quarter-hour contains pre-break data.
  const start=Math.ceil(breakAt/LOW)*LOW;
  const L=lower.filter(b=>b.t>=start),pivots=swings(L,1);
  let fast=null,first=null;
  const state=(stage,reason,extra={})=>({...setup,stage,reason,fast,first,...extra});
  const cancel=reason=>state(0,reason,{cancelled:true});
  for(let i=0;i<L.length;i++){
    const b=L[i];
    if(b.t!==start+i*LOW)return cancel('Missing 2m bars. Waiting for a new setup.');
    if((b.c-invalid)*trend>=-EPS)return cancel('The pullback passed the 15m extreme.');
    if(fast&&crossed(fast,L[i-1],b,trend)){
      const trigger=b.t+LOW;
      if(trigger!==Math.floor(now/LOW)*LOW)return cancel('The 2m entry window has passed.');
      return state(6,'Both trendlines broke.',{trigger,side:-trend});
    }
    if(i&&first===null&&(b.c-L[i-1].c)*trend>EPS&&(b.c-b.o)*trend>EPS)first=b.t;
    if(!fast&&first!==null){
      const line=fit(L,pivots,i,trend);
      if(line&&line.b.t>=first)fast=line;
    }
  }
  if(start+L.length*LOW<Math.floor(now/LOW)*LOW)return cancel('Missing 2m bars. Waiting for a new setup.');
  if(fast)return state(5,'Waiting for a 2m close through the pullback line.');
  if(first!==null)return state(4,'Pullback detected. Waiting for two 2m anchors.');
  return state(3,'15m line broken. Waiting for a 2m pullback.');
}

// Only contiguous history can seed the two recursive candle series.
function tail(B,tf){
  let i=B.length-1;
  while(i>0&&B[i-1].t+tf===B[i].t)i--;
  return B.slice(Math.max(0,i));
}

export function scanHeikin(minutes,now){
  const slow=tail(closedBars(minutes,HIGH,now),HIGH);
  const raw=tail(closedBars(minutes,LOW,now),LOW);
  const upper=heikin(slow,HIGH),lower=heikin(raw,LOW);
  const result=s=>({...s,upper,lower,raw});
  if(!upper.length||last(upper).t+HIGH!==Math.floor(now/HIGH)*HIGH)
    return result(empty(0,'Waiting for a complete 15m close.'));
  const s=structure(upper);
  if(!s.breakAt)return result(s);
  if(now>=s.breakAt+WINDOW)return result(empty(0,'The 15m break expired.'));
  const a=pullback(s,lower,now);
  if(!a.side)return result(a);
  const atr=last(LIB.atr.f(raw,LIB.atr.p)[0].v);
  const leg=raw.filter(b=>b.t>=a.fast.a.t);
  const swing=a.side>0?Math.min(...leg.map(b=>b.l)):Math.max(...leg.map(b=>b.h));
  return result({...a,atr,swing,close:last(raw).c,zones:zones(slow,HIGH)});
}
