import test from 'node:test';
import A from 'node:assert/strict';
import {Engine} from '../app/js/core/engine.js';
import {Terminal, oldRule} from '../app/js/core/terminal.js';
import {liveOrderView,DEFAULT_RANGE} from '../app/js/core/live-orders.js';

const T=Date.UTC(2026,11,31,9,44);
const screen=()=>{
  const e=new Engine('okx');
  e.vnow=T;
  e.snap([[3572.39,1],[3569.05,95]],[[3572.41,1],[3573.35,65.8]],T);
  e.liq.th=35;
  e.last={p:3572.4,t:T-5500};
  return e;
};
const tick=(e,bot,n,side,size,shown)=>{
  e.vnow=T+n;
  const change=[[side===1?3572.15:3572.65,size]];
  const changes=[];
  e.book.delta(side===1?change:[],side===-1?change:[],e.now,(...v)=>changes.push(v));
  const {signal,reference,viaBook}=liveOrderView(e);
  bot.quote({signal,reference,viaBook,t:e.now,displayed:shown,bid:e.book.bb/100,ask:e.book.ba/100},changes);
};
function pair(e,b,s,shown){
  for(const n of [0,3600]){
    tick(e,b,n,s,10);tick(e,b,n+2900,s,0);
    tick(e,b,n+3400,s,0,shown);
  }
}

test('3572.40 with a 65.8 oz sell 0.95 away and distant 95 oz buy uses fresh depth on a quiet tape',()=>{
  const e=screen(),v=liveOrderView(e);
  A.equal(v.reference,3572.40);A.equal(v.viaBook,true);
  A.equal(v.signal.side,-1);A.equal(v.signal.p,3573.35);A.equal(v.signal.dist,.95);
  A.equal(v.signal.oz,65.8);A.equal(v.nearest[1].dist,3.35);
  A.equal(liveOrderView(e,.75).signal.side,undefined);
  const b=new Terminal(oldRule());
  b.configure('mode','visible',T);
  b.quote({t:T,bid:3572.39,ask:3572.41,signal:v.signal});b.watch(v.signal,v.active);
  A.equal(b.d.open.side,-1);A.equal(b.d.open.entry,3572.39);A.equal(b.d.open.heatPrice,3573.35);
  e.vnow+=4000;A.equal(liveOrderView(e).signal.blocked,true);
});
test('two buy removals never open against the displayed nearby sell, matching removals still enter',()=>{
  const b=new Terminal(oldRule());pair(screen(),b,1);
  A.equal(b.d.qualified,2);A.equal(b.d.open,null);
  A.equal(b.d.log[0].kind,'PAIR');A.match(b.d.log[0].reason,/SELL at 3573.35/);
  const c=new Terminal(oldRule());pair(screen(),c,-1);
  A.equal(c.d.open.side,-1);A.equal(c.d.open.heatSide,-1);
  A.equal(c.d.open.heatPrice,3573.35);A.equal(c.d.open.reference,3572.40);
});
test('opposite BUY and conflict on both sides block paper SELL',()=>{
  for(const keepSell of [true,false]){
    const e=screen(),b=new Terminal(oldRule());
    e.delta([[3571.95,65]],keepSell?[]:[[3573.35,0]],e.now);
    pair(e,b,-1);A.equal(b.d.open,null);A.match(b.d.log[0].reason,keepSell?/both sides/:/BUY/);
  }
});
test('a sell at removal or on the displayed frame still blocks a buy during the grace period',()=>{
  for(const atRemoval of [true,false]){
    const e=screen(),b=new Terminal(oldRule()),shown=liveOrderView(e).signal;
    if(!atRemoval)e.delta([],[[3573.35,0]],e.now);
    tick(e,b,0,1,12);tick(e,b,1800,1,0);tick(e,b,2250,1,0);
    tick(e,b,2500,1,12);tick(e,b,4500,1,0);
    e.delta([],[[3573.35,0]],e.now);
    tick(e,b,4950,1,0,atRemoval?undefined:shown);
    A.equal(b.d.open,null);A.match(b.d.log[0].reason,/SELL/);
  }
});
test('the sixth, smaller but closest wall is shown without a ten-second delay and disappears on deletion',()=>{
  const e=screen();
  e.delta([],Array.from({length:7},(_,i)=>[3574.05+i,100+i]),T);
  const first=liveOrderView(e);
  A.equal(first.nearest[-1].s.p,3573.35);A.equal(first.rows.length,9);
  e.vnow+=100;e.delta([],[[3572.65,40]],e.now);
  const second=liveOrderView(e,DEFAULT_RANGE,first);
  A.equal(second.signal.p,3572.65);A.equal(second.signal.ms,0);
  e.vnow+=100;e.delta([],[[3572.65,0]],e.now);
  A.equal(liveOrderView(e,DEFAULT_RANGE,second).signal.p,3573.35);
});
test('an old paper BUY remains until exit and cannot be mistaken for a new entry in the log',()=>{
  const b=new Terminal(oldRule()),e=screen();e.delta([],[[3573.35,0]],T);pair(e,b,1);
  A.equal(b.d.open.side,1);
  const open=b.d.open;e.delta([],[[3573.35,65.8]],e.now);
  const v=liveOrderView(e);
  b.quote({t:e.now,bid:3572.39,ask:3572.41,signal:v.signal});b.watch(v.signal,v.active);
  A.equal(v.signal.side,-1);A.equal(b.d.open,open);A.equal(b.d.log.filter(r=>r.kind==='ENTER').length,1);
});
test('automatic .75 moves to 1.00 once, explicit settings, prior counters and exits are preserved',()=>{
  for(const manual of [false,true]){
    const d=oldRule();delete d.rangeVersion;d.range=.75;d.first[1]={id:6};d.sl=2.5;
    if(manual)d.log.push({kind:'SET',reason:'Distance ≤ 0.75'});
    const b=new Terminal(d);
    A.equal(b.d.range,manual?.75:1);A.equal(b.d.sl,2.5);
    if(!manual){A.deepEqual(b.d.first,{});b.configure('range',.75,T)}
    A.equal(b.d.first[1].id,6);
    A.equal(new Terminal(JSON.parse(JSON.stringify(b.d))).d.range,.75);
  }
});
