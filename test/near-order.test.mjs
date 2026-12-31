import test from 'node:test';
import A from 'node:assert/strict';
import {Terminal, nearbyOrder, oldRule} from '../app/js/core/terminal.js';
import {Engine} from '../app/js/core/engine.js';

const t=Date.UTC(2026,11,29,10);
function market({buy=3572.95,sell=3576.95,age=33}={}){
  const e=new Engine('okx');
  const bids=[[3576.19,1],[buy,65.8]],asks=[[3576.21,1],[sell,42],[3583.45,95.7]];
  for(let i=1;i<90;i++){
    if(Math.abs(3576.2-i*.1-buy)>.075)bids.push([3576.2-i*.1,1]);
    if(Math.abs(3576.2+i*.1-sell)>.075)asks.push([3576.2+i*.1,1]);
  }
  for(let i=0;i<=age;i++){
    e.vnow=t+i*1000;
    e.snap(bids,asks,e.now);
    e.liq.feed({t:e.now,lo:35600,q:e.book.bins(35600,360),bb:e.book.bb,ba:e.book.ba},new Map());
  }
  e.last={p:3576.20,t:e.now};
  return e;
}
const q=(time,last=3576.20)=>({t:time,bid:last-.01,ask:last+.01,last});
const blink=(b,time,level=357695,sign=-1,end=3576.20)=>{
  b.quote(q(time),[[sign,level,0,42]]);
  b.quote(q(time+3000,end),[[sign,level,42,0]]);
  b.quote(q(time+3400,end));
};

test('circled 42 oz at 3576.95, 33s and 0.75 above 3576.20 gives SELL, larger distant orders are ignored',()=>{
  const e=market(),w=nearbyOrder(e);
  A.equal(w.p,3576.95);A.equal(w.side,-1);A.equal(w.dist,.75);A.equal(w.ms,33000);
  A.equal(w.oz,42);A.equal(nearbyOrder(e,.50).side,undefined);
  e.last.p=3576.19;A.equal(nearbyOrder(e,.75).side,undefined);A.equal(nearbyOrder(e).side,-1);
});
test('green below is BUY, both sides wait, short orders appear immediately and stale depth is ignored',()=>{
  A.equal(nearbyOrder(market({buy:3575.45,sell:3577.95})).side,1);
  A.match(nearbyOrder(market({buy:3575.45})).reason,/both sides/);
  A.equal(nearbyOrder(market({age:0})).side,-1);
  const e=market();e.vnow+=4000;A.equal(nearbyOrder(e).side,undefined);
  const e2=market();e2.last.p=3576.95;A.equal(nearbyOrder(e2).side,undefined);
  const e3=market();e3.delta([],[[3576.95,0]],e3.now);
  A.equal(nearbyOrder(e3).side,undefined);
  const e4=market();e4.stale=true;A.equal(nearbyOrder(e4).side,undefined);
});
test('a standing order alone never counts as a removal, visible mode enters only once across exit and reload',()=>{
  for(const s of [-1,1]){
    const e=market(s===1?{buy:3575.45,sell:3577.95}:{}),w=nearbyOrder(e);
    const b=new Terminal(oldRule());b.quote(q(e.now));b.watch(w,e.liq.act);
    A.equal(b.d.open,null);A.equal(b.d.checked,0);A.equal(b.d.log[0].kind,'NEAR');
    b.configure('mode','visible',e.now);b.configure('paused',true,e.now);b.watch(w,e.liq.act);
    A.equal(b.d.open,null);b.configure('paused',false,e.now);b.watch(w,e.liq.act);
    const p=b.d.open;A.equal(p.side,s);A.ok(Math.abs(p.entry-(s===1?3576.21:3576.19))<1e-6);
    A.equal(p.sl,+(p.entry-s).toFixed(2));A.equal(p.tp,+(p.entry+2*s).toFixed(2));
    b.close('Manual close');b.watch(w,e.liq.act);A.equal(b.d.open,null);
    const re=new Terminal(JSON.parse(JSON.stringify(b.d)));re.quote(q(e.now));re.watch(w,e.liq.act);
    A.equal(re.d.open,null);A.equal(re.d.log.filter(r=>r.kind==='ENTER').length,1);
    blink(re,e.now+100);blink(re,e.now+3700);A.equal(re.d.open,null);
  }
});
test('both removals must be close at arrival and removal, measured from the last trade',()=>{
  const b=new Terminal(oldRule());
  b.configure("range",.75,t-1);blink(b,t,357696);blink(b,t+3600,357695,-1,3576.19);
  A.equal(b.d.qualified,0);
  blink(b,t+7200);A.ok(b.d.first[-1]);A.equal(b.d.open,null);
  blink(b,t+10800);A.equal(b.d.open.side,-1);
  const c=new Terminal(oldRule());blink(c,t,357545,1);blink(c,t+3600,357545,1);A.equal(c.d.open.side,1);
});
test('old 5.00 first removal is parked and preserved, other distance counters stay separate',()=>{
  const d=oldRule();delete d.range;delete d.mode;delete d.waitingByRange;delete d.walls;
  d.first[-1]={id:123,side:-1,p:3580,removed:t};d.sl=1.3;d.tp=2.1;
  const b=new Terminal(d);A.equal(b.d.sl,1.3);A.equal(b.d.range,1);A.deepEqual(b.d.first,{});
  blink(b,t);A.ok(!b.d.open);
  b.configure('range',5,t+3500);A.equal(b.d.first[-1].id,123);
  b.configure('range',1,t+3600);A.equal(b.d.first[-1].id,1);
  b.configure('range',5,t+3800);blink(b,t+3900,358000);A.equal(b.d.open.first,123);
  b.configure('range',.25,t+7500);A.equal(b.d.open.first,123);
});

test('a move after disappearance cannot disqualify a close removal',()=>{
  const b=new Terminal(oldRule());
  b.quote(q(t),[[-1,357695,0,42]]);
  b.quote(q(t+3000),[[-1,357695,42,0]]);
  b.quote(q(t+3400,3575.8));
  A.equal(b.d.first[-1].dist,.75);
  A.equal(b.d.first[-1].ms,3000);
});
