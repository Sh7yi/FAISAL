import test from 'node:test';
import A from 'node:assert/strict';
import {MIN,HOUR,DAY,closedBars,direction,studies,marks,outcomes,zones,bricks,sessionStudy,keyLevels,depth,deltaTail} from '../app/js/core/desk.js';
import {Book} from '../app/js/core/book.js';
import {LIB} from '../app/js/core/indicators.js';

const day=Date.UTC(2026,11,29);
const bar=(i,c=100)=>({t:day+i*MIN,o:c,h:c+1,l:c-1,c,v:10,b:7,full:true,split:true});
const series=(n,f=()=>100)=>Array.from({length:n},(_,i)=>bar(i,f(i)));

test('desk closes bars once and excludes a partial bucket or a missing minute',()=>{
  const M=series(15,i=>10+i);
  M[2].full=false;
  const a=closedBars(M,5*MIN,day+14*MIN);
  A.equal(a.length,1);
  A.deepEqual([a[0].o,a[0].c,a[0].h,a[0].l,a[0].v],[15,19,20,14,50]);
  A.equal(closedBars(M.slice(1),5*MIN,day+15*MIN).length,2);
  A.equal(closedBars(M.slice(0,4),5*MIN,day+6*MIN).length,0);
});
test('hour aggregation does not duplicate history or leak future bars',()=>{
  const M=series(60),H=[bar(-60),bar(0,88),bar(60,108)];
  const a=closedBars(M,HOUR,day+HOUR,H);
  A.deepEqual(a.map(x=>x.c),[100,100]);A.equal(a[1].v,600);
});
test('five averages match the live chart, trend labels wait for 21 bars',()=>{
  const B=series(224,i=>100+i);
  A.equal(direction(B),'Rising');A.equal(direction(B.slice(0,20)),'Waiting');
  A.equal(direction(series(70,i=>300-i)),'Falling');A.equal(direction(series(70)),'Mixed');
  const s=studies(B);
  A.deepEqual(s.ribbon,LIB.ribbon.f(B).map(v=>v.v)); A.equal(s.rvol.at(-1),1);
  A.equal(s.rsi.at(-1),100);A.equal(s.adx.at(-1),100);
  A.equal(s.ribbon[4][199],199.5);
});
test('fixed bricks skip the first step on a reversal and never use wicks',()=>{
  const B=[100,102,101,100,99].map((c,i)=>bar(i,c));
  A.deepEqual(bricks(B,1).map(x=>[x.o,x.c]),[[100,101],[101,102],[101,100],[100,99]]);
  A.equal(bricks(B,0).length,0);A.equal(bricks(B,Infinity).length,0);
});
test('a fresh close breaks the prior range, a later close confirms failure',()=>{
  const B=[...series(20),bar(20,102),bar(21,103),bar(22,100)];
  const E=marks(B,MIN);
  A.deepEqual(E.map(x=>[x.kind,x.side,x.i,x.p]),[['Breakout',1,20,101],['Failed break',-1,22,101]]);
  A.deepEqual(E.slice(0,1),marks(B.slice(0,21),MIN));
  A.equal(E[1].t,day+23*MIN);
  A.equal(marks([...B.slice(0,20),bar(21,110)],MIN).length,0);
});
test('wick sweeps and ambiguous double sweeps are distinguished',()=>{
  const B=series(21);
  B[20].h=103;A.equal(marks(B,MIN)[0].side,-1);
  B[20].l=97;A.equal(marks(B,MIN).length,0);
  B[20].h=100;A.equal(marks(B,MIN)[0].side,1);
});
test('follow-through excludes unfinished and gapped horizons, counts flat moves separately',()=>{
  const B=[...series(20),bar(20,98),bar(21,97),bar(22,98)];
  const E=marks(B,MIN);
  A.equal(outcomes(B,E,MIN,1).avg,1);
  A.equal(outcomes(B,E,MIN,2).follow,0);
  A.equal(outcomes(B,E,MIN,3).n,0);
  B[22].t+=MIN; A.equal(outcomes(B,E,MIN,2).n,0);
});
test('a price zone waits for confirmation and retires after a close through it',()=>{
  const B=series(7); B[3].h=108; B[3].o=102;
  A.equal(zones(B.slice(0,6),MIN).length,0);
  A.equal(zones(B,MIN)[0].lo,102);
  A.equal(zones([...B,bar(7,110)],MIN).length,0);
});
test('session profile and VWAP use only closed minutes in the selected window',()=>{
  const B=[bar(-1,50),bar(0,100),bar(1,104),bar(2,200)]; B[1].v=30;
  const v=sessionStudy(B,day+2*MIN,'day');
  A.equal(v.mean,101);A.equal(v.count,2);A.ok(Math.abs(v.p.total-40)<1e-9);A.equal(v.p.approx,1);
  A.equal(v.partial,false);
  A.equal(sessionStudy(B.slice(2),day+2*MIN,'asia').partial,true);
});
test('day and week use completed candles only',()=>{
  const D=Array.from({length:5},(_,i)=>({...bar(0,300+i),t:day-(8-i)*DAY}));
  D.push(bar(-1440,350),bar(0,1000));
  const L=keyLevels([],D,day+6*HOUR);
  A.equal(L.prev.c,350);A.equal(L.weekly.h,305);A.equal(L.pivots[2][1],350);
  A.equal(L.retraces[0][1],351);A.equal(L.retraces.at(-1)[1],349);
});
test('CVD will not treat unknown or missed trades as balanced',()=>{
  const M=series(40);
  A.equal(deltaTail(M,day+40*MIN).at(-1),120);
  M[38].split=false; A.deepEqual(deltaTail(M,day+40*MIN),[4]);
  A.deepEqual(deltaTail(M,day+41*MIN),[]);
});
test('missing, delayed, out of order, crossed and stale books are hidden',()=>{
  const b=new Book();
  A.equal(depth(b,day,false),null);
  b.snapshot([[99.99,2]],[[100.01,4]],day);
  A.deepEqual(depth(b,day,false),{bid:99.99,ask:100.01,buy:2,sell:4});
  A.equal(depth(b,day+6001,false),null);A.equal(depth(b,day-6001,false),null);
  A.equal(depth(b,day,true),null);b.ba=b.bb;A.equal(depth(b,day,false),null);
});
