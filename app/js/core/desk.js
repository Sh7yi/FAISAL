// Read-only studies for the six-screen desk. Never pass a live engine into a replay.
import {LIB,ema,vwap} from './indicators.js';
import {session,dayStart,weekStart} from './util.js';
import {profile} from './bars.js';
import {swings,fib} from './structure.js';

export const MIN=60000, HOUR=60*MIN, DAY=24*HOUR;
export const frames=[MIN,5*MIN,15*MIN,HOUR];
export const periods=[9,21,50,100,200];
const ok=Number.isFinite;
const valid=b=>[b.t,b.o,b.h,b.l,b.c,b.v].every(ok)&&b.l>0&&b.v>=0&&b.l<=Math.min(b.o,b.c)&&b.h>=Math.max(b.o,b.c);
const last=a=>a.at(-1);
const range=B=>B.length?{h:Math.max(...B.map(b=>b.h)),l:Math.min(...B.map(b=>b.l)),c:last(B).c}:null;

// Only include closed intervals. A gap must not make a partial hour look complete.
// Prefer a complete minute rollup to an overlapping downloaded hourly candle.
export function closedBars(M,tf,now,hours=[]){
  const out=new Map();
  if(tf===HOUR)for(const b of hours)if(b.t+tf<=now&&valid(b))out.set(b.t,b);
  let a=null;
  for(const b of M){
    if(b.t+MIN>now||b.full===false||!valid(b))continue;
    const t=Math.floor(b.t/tf)*tf;
    if(t+tf>now)break;
    if(b.t===t)a={t,o:b.o,c:b.c,h:b.h,l:b.l,v:b.v,next:t+MIN};
    else if(a&&a.t===t&&a.next===b.t){
      a.h=Math.max(a.h,b.h); a.l=Math.min(a.l,b.l); a.c=b.c; a.v+=b.v; a.next+=MIN;
    }else {a=null;continue}
    if(a.next===t+tf)out.set(t,a);
  }
  return [...out.values()].sort((a,b)=>a.t-b.t).slice(-900);
}

export function direction(B){
  const c=B.map(b=>b.c),fast=last(ema(c,9)),slow=last(ema(c,21));
  if(!ok(slow))return 'Waiting';
  if(last(c)>fast&&fast>slow)return 'Rising';
  if(last(c)<fast&&fast<slow)return 'Falling';
  return 'Mixed';
}

export function studies(B){
  const calc=id=>LIB[id].f(B,LIB[id].p).map(s=>s.v);
  const close=B.map(x=>x.c), ribbon=periods.map(n=>ema(close,n));
  const [rsi]=calc('rsi'),[hist,macd,signal]=calc('macd'),[adx,plus,minus]=calc('adx');
  const [atr]=calc('atr'),[rvol]=calc('rvol'),[supertrend]=calc('st');
  return {close,ribbon,bb:calc('bb'),supertrend,rsi,hist,macd,signal,adx,plus,minus,atr,rvol};
}

// Close-only fixed-size Renko. A turn takes two bricks. No guesses about intrabar order.
export function bricks(B,size=1){
  const step=Math.round(size*100);
  if(!Number.isSafeInteger(step)||step<1||!B.length)return [];
  const res=[];
  let p=Math.round(B[0].c*100),d=0;
  for(const b of B){
    const target=Math.round(b.c*100),dir=Math.sign(target-p);
    if(!dir||!Number.isSafeInteger(target))continue;
    const turn=d&&d!==dir?1:0,n=Math.floor(Math.abs(target-p)/step)-turn;
    if(n<1)continue;
    p+=dir*step*(turn+Math.max(0,n-100));
    for(let i=0;i<Math.min(n,100);i++){
      const o=p/100; p+=dir*step; const c=p/100;
      res.push({t:b.t,o,c,l:Math.min(o,c),h:Math.max(o,c)});
    }
    if(res.length>200)res.splice(0,res.length-100);
    d=dir;
  }
  return res.slice(-100);
}

// One event per bar. Breaks use the prior 20 bars. A close back through the
// original boundary within three bars is a failure, recorded at that close.
export function marks(B,tf,n=20){
  const out=[];
  let prior=null,count=0;
  for(let i=0;i<B.length;i++){
    const b=B[i];
    if(!i||b.t!==B[i-1].t+tf){count=0;prior=null}
    if(count++<n)continue;
    const {h,l}=range(B.slice(i-n,i));
    const emit=(kind,side,p)=>out.push({i,t:b.t+tf,kind,side,p,close:b.c});
    if(prior&&i-prior.i>3)prior=null;
    if(prior&&((b.c-prior.p)*prior.side<0)){
      emit('Failed break',-prior.side,prior.p);prior=null;continue;
    }
    if(b.c>h||b.c<l){
      const side=b.c>h?1:-1;
      if(!prior||prior.side!==side){
        emit('Breakout',side,side>0?h:l); prior=last(out);
      }
    }else if((b.h>h)!==(b.l<l)){
      if(b.h>h&&b.c<h)emit('Upper sweep',-1,h);
      if(b.l<l&&b.c>l)emit('Lower sweep',1,l);
    }
  }
  return out;
}

// Closed signal price to a later close. These are observations, never fills.
// Gaps and unknown future prices stay unscored. Overlapping samples are possible.
export function outcomes(B,events,tf,horizon=5){
  const list=events.map(x=>{
    const y=B[x.i+horizon];
    const move=y&&y.t-B[x.i].t===horizon*tf?(y.c-x.close)*x.side:null;
    return {...x,move};
  });
  const scored=list.filter(x=>ok(x.move));
  return {list,n:scored.length,follow:scored.filter(x=>x.move>0).length,
    avg:scored.length?scored.reduce((s,x)=>s+x.move,0)/scored.length:null};
}

// Confirm a supply/demand candidate only after three bars on both sides.
// Its near edge is the body, its far edge the extreme. Retire on a close through it.
export function zones(B,tf){
  const active=[];
  for(const s of swings(B,3)){
    if(B[s.ok].t-B[s.i-3].t!==6*tf)continue;
    const b=B[s.i],top=s.k>0;
    const lo=top?Math.max(b.o,b.c):b.l,hi=top?b.h:Math.min(b.o,b.c);
    if(lo>=hi||B.slice(s.ok+1).some(b=>top?b.c>hi:b.c<lo))continue;
    active.push({lo,hi,top,i:s.ok});
  }
  const price=last(B)?.c;
  return [active.filter(x=>x.top&&x.hi>=price).sort((a,b)=>a.lo-b.lo)[0],
          active.filter(x=>!x.top&&x.lo<=price).sort((a,b)=>b.hi-a.hi)[0]].filter(Boolean);
}

export function keyLevels(M,D,now){
  const day=dayStart(now),week=weekStart(now);
  const daily=D.filter(b=>valid(b)&&b.t+DAY<=day).sort((a,b)=>a.t-b.t);
  const prev=last(daily)??range(M.filter(b=>b.t>=day-DAY&&b.t<day));
  const wk=daily.filter(b=>b.t>=week-7*DAY&&b.t<week);
  const weekly=wk.length>=4?range(wk):null;
  const weekPartial=wk.filter(b=>![0,6].includes(new Date(b.t).getUTCDay())).length<5;
  const sessions=['asia','london','newyork'].map(id=>{
    let s=session(id,now);
    while(!s.weekday)s=session(id,s.start-1);
    const end=Math.min(s.end,now);
    const L=M.filter(m=>m.t>=s.start&&m.t+MIN<=end);
    return {...s,range:range(L),partial:L.length<Math.floor((end-s.start)/MIN)};
  });
  if(!prev)return {sessions,weekly,weekPartial,prev:null,pivots:[],retraces:[]};
  const {h,l,c}=prev,p=(h+l+c)/3;
  return {sessions,weekly,weekPartial,prev,fromDaily:daily.length>0,
    pivots:[['R2',p+h-l],['R1',2*p-l],['Pivot',p],['S1',2*p-h],['S2',p-h+l]],
    retraces:fib(l,h).map(x=>[(x.r*100).toFixed(1)+'%',x.p])};
}

export function sessionStudy(M,now,id){
  let start=dayStart(now),end=now;
  if(id!=='day'){
    let s=session(id,now);
    while(!s.weekday)s=session(id,s.start-1);
    start=s.start; end=Math.min(now,s.end);
  }
  const B=M.filter(m=>m.t>=start&&m.t+MIN<=end&&m.full!==false);
  const V=B.reduce((s,b)=>s+b.v,0);
  const p=V?profile(B,2,.7):null;
  return {p,mean:V?last(vwap(B,{from:start})[0]):null,start,end,count:B.length,
    partial:B.length<Math.floor((end-start)/MIN)};
}

// Do not substitute candle direction for aggressor side. Use only an unbroken
// tail of complete minutes that actually have buys and sells.
export function deltaTail(M,now){
  const values=[];
  let t=Math.floor(now/MIN)*MIN-MIN;
  for(let i=M.length-1;i>=0&&values.length<30;i--){
    const b=M[i];
    if(b.t>t)continue;
    if(b.t!==t||b.full===false||!b.split||!ok(b.b)||b.b<0||b.b>b.v+1e-7)break;
    values.push(2*b.b-b.v);t-=MIN;
  }
  let d=0;
  return values.reverse().map(x=>d+=x);
}

export function depth(book,now,stale){
  if(stale||!book?.ready||!book.mid||book.crossed||!ok(book.t)||Math.abs(now-book.t)>6000)return null;
  const sum=side=>book.top(10,side).reduce((s,x)=>s+x[1],0);
  return {bid:book.bb/100,ask:book.ba/100,buy:sum(1),sell:sum(-1)};
}
