import test from 'node:test';
import A from 'node:assert/strict';
import {MIN,keyLevels} from '../app/js/core/desk.js';
import {heikin,scanHeikin as scan,lineAt,HIGH,LOW,WINDOW} from '../app/js/core/heikin.js';
import {Plan,heikinQuote,choosePlan} from '../app/js/core/plan.js';

const BASE=Date.UTC(2026,11,29,3);
const up=[100,102,105,102,100,102,104,107,109,106,104,106,108,111,113,111,108,104];
const retrace=[103,102,103,104,105,104,103,104,105,105.4,103.4];
function make(trend=1,high=up,low=retrace){
  const minutes=[];
  const push=p=>{
    const c=4000+trend*(p-100);
    minutes.push({t:BASE+minutes.length*MIN,o:c,h:c+.1,l:c-.1,c,v:100,b:50-trend*15,split:true,full:true});
  };
  for(const p of high)for(let i=0;i<15;i++)push(p);
  if(low.length&&minutes.length%2)push(high.at(-1));
  for(const p of low)for(let i=0;i<2;i++)push(p);
  return {minutes,now:BASE+minutes.length*MIN+100};
}

function scenario(trend){
  const {minutes,now}=make(trend),x=scan(minutes,now),v=x.close;
  return {m:{levels:keyLevels(minutes,[],now)},x,ctx:{now,open:true,tf:LOW,
    book:{ask:v+.02,bid:v-.02,buy:5,sell:5},trade:{p:v,t:now-50}}};
}
test('Heikin Ashi uses real OHLC, recursive opens and no smoothing across a gap',()=>{
  const bar={t:0,o:12,h:15,l:9,c:14},next={t:LOW,o:9,h:10,l:6,c:7};
  const a=heikin([bar,next,{...next,t:4*LOW}],LOW);
  A.deepEqual(a.map(x=>[x.o,x.c,x.h,x.l]),[[13,12.5,15,9],[12.75,8,12.75,6],[8,8,10,6]]);
});
for(const trend of [1,-1]){
  const action=trend>0?'SELL':'BUY';
  test(action+' requires two 15m BOS, a later line break, a pullback and its own 2m close',()=>{
    const {minutes,now}=make(trend),end=BASE+up.length*HIGH;
    const at=t=>scan(minutes,t);
    const first=at(BASE+8*HIGH),second=at(BASE+14*HIGH),before=at(end-1);
    A.equal(first.stage,1);A.equal(first.line,null);A.equal(second.stage,2);
    A.deepEqual(second.bos.map(b=>b.i),[7,13]);
    A.deepEqual([second.line.a.i,second.line.b.i],[4,10]);
    A.ok((second.line.b.p-second.line.a.p)*trend>0);
    A.deepEqual(before.line,second.line);A.equal(before.side,0);
    A.equal(at(end).breakAt,end);A.equal(at(end).stage,3);
    A.equal(at(end+3*LOW).stage,4);
    A.equal(at(end+8*LOW-1).fast,null);
    const armed=at(end+8*LOW);
    A.equal(armed.stage,5);A.ok(armed.fast.a.t>=end);
    A.equal(armed.fast.known,end+7*LOW);
    const x=at(now);
    A.deepEqual(armed.fast,x.fast);
    A.equal(at(x.trigger-1).side,0);A.equal(at(x.trigger).side,-trend);
    A.equal(x.stage,6);
    A.ok((x.lower.at(-1).c-lineAt(x.fast,x.trigger-LOW))*trend<0);
    A.equal(x.trigger,end+retrace.length*LOW);
    A.deepEqual(at(x.trigger),scan(minutes.slice(),x.trigger+1));
  });
  test(action+' quotes use the live side and a stop beyond the real pullback, fixed for one 2m window',()=>{
    const {m,x,ctx}=scenario(trend),plan=new Plan(heikinQuote);
    const p=plan.read(m,x,ctx);
    A.equal(p.action,action,p.reason);
    A.equal(p.entry,trend>0?ctx.book.bid:ctx.book.ask);
    A.ok((p.sl-x.swing)*trend>0);
    A.equal(p.rr,2);A.ok(Math.abs((p.entry-p.sl)*2-(p.tp-p.entry))<1e-8);
    A.equal(p.expires,x.trigger+LOW);
    const book={...ctx.book,ask:ctx.book.ask+.01,bid:ctx.book.bid+.01};
    A.deepEqual(plan.read(m,x,{...ctx,now:ctx.now+1000,book}),p);
    A.equal(plan.read(m,x,{...ctx,now:ctx.now+1200,stale:true}).side,0);
    A.equal(plan.read(m,x,{...ctx,now:ctx.now+2000}).side,0);
    A.equal(heikinQuote(m,x,{...ctx,now:p.expires,trade:{p:x.close,t:p.expires}}).side,0);
  });
}
test('a wick without a Heikin Ashi close cannot break either trendline',()=>{
  const a=make(1,[...up.slice(0,-1),109],[]);
  const b=make(1,up,[...retrace.slice(0,-1),105]);
  for(const {minutes,now} of [a,b]){
    const bar=minutes.at(-1);
    bar.l-=5;bar.h+=5;
    const x=scan(minutes,now);
    A.equal(x.side,0);A.equal(x.stage,minutes===a.minutes?2:5);
  }
});
test('no early entry without two rising anchors, no late signal and no duplicate on a recross',()=>{
  for(const low of [[103,102,101,100,99],[103,102,103,105,101,102,105,100],
    [...retrace,106,101], [...retrace,105]]){
    const {minutes,now}=make(1,up,low);A.equal(scan(minutes,now).side,0);
  }
});
test('only 2m bars fully after an odd quarter-hour are eligible',()=>{
  const {minutes,now}=make(1,[100,...up]);
  const x=scan(minutes,now);
  A.equal(x.breakAt%LOW,MIN);A.equal(x.side,-1);
  A.equal(x.fast.a.t,x.breakAt+MIN+LOW);
});
test('unfinished or missing minutes, invalidation and timeout prevent a trigger',()=>{
  for(const index of [up.length*15-1,up.length*15+5,-1]){
    const {minutes,now}=make();
    minutes.at(index).full=false;
    A.equal(scan(minutes,now).side,0);
    minutes.splice(index,1);A.equal(scan(minutes,now).side,0);
  }
  const bad=make(1,up,[103,102,114,...retrace]);
  A.equal(scan(bad.minutes,bad.now).cancelled,true);
  const old=make(1,up,[...Array(WINDOW/LOW).fill(103),...retrace]);
  A.equal(scan(old.minutes,old.now).side,0);
});
test('closed market, replay, stale data, unreasonable spread and nearby obstacles blank the price fields',()=>{
  const {m,x,ctx}=scenario(-1);
  for(const patch of [{open:false},{replay:true},{stale:true},{book:null},{trade:null},
    {book:{...ctx.book,bid:ctx.book.ask}},{book:{...ctx.book,ask:x.close+1}},
    {trade:{p:x.close,t:ctx.now-31000}}]){
    const p=heikinQuote(m,x,{...ctx,...patch});
    A.equal(p.action,'WAIT');A.equal(p.entry,undefined);
  }
  m.levels.pivots=[['R1',x.close+.1]];
  A.equal(heikinQuote(m,x,ctx).side,0);
});
test('both strategies share one card, with explicit mode selection and no conflicting prices',()=>{
  const {m,x,ctx}=scenario(1);
  const ha=heikinQuote(m,x,ctx),six={side:1,action:'BUY',entry:4001};
  const idle=heikinQuote(m,{side:0,reason:'Pending'},ctx);
  A.equal(choosePlan('both',six,idle,{}).action,'BUY');
  A.equal(choosePlan('both',six,idle,{breakAt:100}).action,'WAIT');
  const conflict=choosePlan('both',six,ha,x);
  A.equal(conflict.action,'WAIT');A.equal(conflict.entry,undefined);
  A.equal(choosePlan('both',idle,ha,x).action,'SELL');
  A.equal(choosePlan('ha',six,ha,x).action,'SELL');
  A.equal(choosePlan('six',six,ha,x).action,'BUY');
  A.equal(choosePlan('both',six,idle,{breakAt:100,cancelled:true}).action,'BUY');
});
