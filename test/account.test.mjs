// The paper account: the rule, the money, pauses, and that it never touches what ATLAS has.
import test from 'node:test';
import A from 'node:assert/strict';
import {LiqMap} from '../app/js/core/liq.js';
import {Account,RULE,MONEY,gap} from '../app/js/core/account.js';

const MIN=60000,minute=saved=>new Account(saved,MIN);
const T=Date.UTC(2026,11,31,10),lo=35900,N=300;
const col=(i,price,orders={})=>{const q=new Float32Array(N),m=Math.round(price*100);for(let k=0;k<N;k++)q[k]=(lo+k)*10<m?1:-1;for(const [k,v] of Object.entries(orders))q[k-lo]=v;return{t:T+i*1000,lo,q,bb:m-5,ba:m+5}};
// s=-1: a sell order at 3604.00 above, the price comes from 3602 up. s=1: the mirror image below 3602.
const P=(s,x)=>s<0?3602+x:3606-x,W=s=>s<0?{36040:-90}:{36040:90};
function play(s,move,{n=400,until=1e9,from=0,skip=()=>false,trades=[],loaded=()=>true,acc=minute()}={}){
  const L=new LiqMap,H=[],E=[];for(let i=from;i<n;i++){if(skip(i))continue;const c=col(i,P(s,move(i)),i<until?W(s):{});H.push(c);L.feed(c,new Map);E.push(...acc.step(L.segs,H,trades,loaded(i)))}return{a:acc,E,H,L}}
for(const s of [-1,1])test((s<0?'sell order above: BUY':'buy order below: SELL')+' through it; target 2.00 is $20 minus the fee',()=>{
  // away 2.00, after 100 s it comes to 0.45, then runs
  const {a,E}=play(s,i=>i<100?0:i<110?1.55:Math.min(5,1.55+(i-110)*.05));
  A.deepEqual(E.map(x=>x.type),['open','close']);const t=a.d.trades[0];
  A.equal(t.side,-s);A.equal(t.t,T+101000);A.equal(t.en,s<0?360360:360440);A.equal(t.tp,t.en-s*200);A.equal(t.sl,t.en+s*100);A.equal(t.out,t.tp);A.equal(t.why,'target');
  A.equal(t.usd,19.3);A.equal(a.d.balance,519.3);A.equal(t.order.t0,T);A.deepEqual(a.sum(),{n:1,won:1,lost:0,usd:19.3});
});
test('the stop costs $10 and the fee, more when the price jumps over it',()=>{
  let r=play(-1,i=>i<100?0:i<110?1.55:1.55-Math.min(1.2,(i-110)*.05));let t=r.a.d.trades[0];A.equal(t.why,'stop');A.equal(t.usd,-10.7);A.equal(r.a.d.balance,489.3);
  r=play(-1,i=>i<100?0:i<110?1.55:-.4);t=r.a.d.trades[0];A.equal(t.why,'stop');A.equal(t.move,-2.05);A.equal(t.usd,-21.2);
});
test('no trade: too young, already close, order gone, price does not come; and only once for each order',()=>{
  A.equal(play(-1,i=>i<50?0:1.55,{n:300}).E.length,0);                         // close before the minute was over
  A.equal(play(-1,()=>1.2,{n:300}).E.length,0);                               // 0.80 away
  A.equal(play(-1,i=>i<100?0:1.55,{n:300,until:98}).E.length,0);               // it was removed before
  const r=play(-1,i=>i<100?0:i<130?1.55:i<200?0:1.55,{n:2300});A.equal(r.E.filter(x=>x.type==='open').length,1);
});
test('closed after 30 minutes, one trade at a time, and a too small account does not trade',()=>{
  const r=play(-1,i=>i<100?0:1.55,{n:2100});const t=r.a.d.trades[0];A.equal(t.why,'time');A.equal(t.end-t.t,RULE.hold+1000);A.equal(t.usd,-1.7);
  const acc=minute();acc.d.balance=150;const q=play(-1,i=>i<100?0:1.55,{n:200,acc});A.deepEqual(q.E.map(x=>x.type),['small']);A.equal(acc.d.open,null);
});
test('ATLAS closed during a trade: the real trades of that time decide, whichever came first',()=>{
  const move=i=>i<100?0:1.55,skip=i=>i>120&&i<300,en=360360;
  const go=(tr,loaded)=>play(-1,move,{n:380,skip,trades:tr.map(([i,p,s=-1])=>({t:T+i*1000,p,s,q:1})),loaded});
  let t=go([[130,3603.5],[150,3602.5],[200,3606]],()=>true).a.d.trades[0];A.equal(t.why,'stop');A.equal(t.end,T+150000);A.equal(t.pause,true);A.equal(t.out,360250);
  t=go([[130,3603.5],[150,3605.7],[200,3602]],()=>true).a.d.trades[0];A.equal(t.why,'target');A.equal(t.out,en+200);
  // nothing decided in the pause: it goes on
  let r=go([[130,3603.5],[200,3603.9]],()=>true);A.equal(r.a.d.trades.length,0);A.equal(r.a.d.open.pause,true);A.equal(r.a.d.open.unseen,undefined);
  // the trades are not loaded yet: wait, and never guess
  r=play(-1,move,{n:330,skip,trades:[],loaded:()=>false});A.equal(r.a.waiting,true);A.ok(r.a.d.open);
  r=play(-1,move,{n:380,skip,trades:[],loaded:()=>false});A.equal(r.a.waiting,false);A.equal(r.a.d.open.unseen,true);
});
test('after opening again: the account goes on, an order that was used is not used twice',()=>{
  const L=new LiqMap,H=[];let a=minute();const E=[];
  for(let i=0;i<260;i++){const c=col(i,P(-1,i<100?0:i<110?1.55:i<150?.3:i<200?0:1.55),W(-1));H.push(c);L.feed(c,new Map);if(i===180)a=minute(JSON.parse(JSON.stringify(a.d)));E.push(...a.step(L.segs,H,[],true))}
  A.deepEqual(E.map(x=>x.type),['open','close']);A.equal(a.d.trades.length,1);A.equal(a.d.balance,489.3-(a.d.trades[0].usd<-10.7?Math.round((-10.7-a.d.trades[0].usd)*100)/100:0));
  a.reset();A.deepEqual([a.d.balance,a.d.trades.length,a.d.open],[MONEY.start,0,null]);A.equal(new Account({v:9}).d.balance,500);
});
test('it only reads: orders and recording are frozen while it trades, and the money always adds up',()=>{
  let seed=4;const R=()=>{seed=seed*1103515245+12345&0x7fffffff;return seed/0x7fffffff};for(const wait of [MIN,0]){const L=new LiqMap,a=new Account(null,wait),H=[],live={};let p=3605,n=0;a.d.balance=a.d.start=1e5;
  for(let i=0;i<9000;i++){p=Math.max(3595,Math.min(3622,p+(R()-.5)*.35));for(const k in live)if(R()<.006||(live[k]>0)!==(+k/10<p))delete live[k];if(R()<.08){const k=Math.round(p*10)+Math.round((R()-.5)*70);live[k]=k/10<p?60+R()*90:-60-R()*90}
    const c=Object.freeze(col(i,p,live));H.push(c);L.feed(c,new Map);const segs=Object.freeze(L.segs.map(s=>Object.freeze({...s})));
    for(const x of a.step(segs,Object.freeze(H.slice(-3000)),[],true))if(x.type==='open'){n++;const t=x.trade,s=segs.find(s=>s.id===t.order.id);A.equal(t.side,-s.side);A.ok(c.t-s.t0>=wait);A.ok(gap(s,H.at(-2))<=RULE.near);A.equal(t.wait,wait);A.equal(t.en,t.side>0?c.ba:c.bb)}
  }
  A.ok(n>15,n+' trades');const S=a.d.trades.reduce((s,t)=>s+t.usd,0);A.ok(Math.abs(a.d.balance-1e5-S)<.005);for(const t of a.d.trades)A.ok(Math.abs(t.usd-((t.out-t.en)*t.side/100*10-.7))<.006)}
});

test('no waiting: it trades at once when the price comes close, and when an order shows up close',()=>{
  // the price reaches an order that is only 20 seconds old
  let r=play(-1,i=>i<20?0:1.55,{n:40,acc:new Account});A.equal(r.E.length,1);A.equal(r.a.d.open.side,1);A.equal(r.a.d.open.t,T+21000);
  // an order shows up 0.45 above the price in second 30: BUY one second later
  const L=new LiqMap,H=[],a=new Account,E=[];for(let i=0;i<60;i++){const c=col(i,3603.55,i>=30?{36040:-90}:{});H.push(c);L.feed(c,new Map);E.push(...a.step(L.segs,H,[],true))}
  A.equal(E.length,1);A.equal(E[0].trade.t,T+31000);A.equal(E[0].trade.side,1);A.equal(E[0].trade.wait,0);
  // orders that were already there when ATLAS was opened do not start a trade; the one-minute account does nothing here
  A.equal(play(-1,()=>1.55,{n:60,acc:new Account}).E.length,0);A.equal(play(-1,i=>i<20?0:1.55,{n:40}).E.length,0);
});
test('the two accounts are separate, and an account from before stays the one-minute account',()=>{
  const old=JSON.parse(JSON.stringify(minute().d));delete old.wait;old.balance=519.3;const a=minute(old);A.deepEqual([a.d.wait,a.d.balance],[MIN,519.3]);A.equal(new Account(null).d.wait,0);
  a.reset();A.deepEqual([a.d.wait,a.d.balance],[MIN,500]);const b=new Account;b.reset();A.equal(b.d.wait,0);
});
