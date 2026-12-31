// The price studier against orders whose story is known, and against an independent count on random prices.
import test from 'node:test';
import A from 'node:assert/strict';
import {LiqMap} from '../app/js/core/liq.js';
import {Studier,kind,mid} from '../app/js/core/study.js';

const T=Date.UTC(2026,11,31,10),lo=35900,N=300;
// price: dollars. orders: {row of ten cents: size}, minus = sell.
const col=(i,price,orders)=>{const q=new Float32Array(N),m=Math.round(price*100);for(let k=0;k<N;k++)q[k]=(lo+k)*10<m?1:-1;for(const [k,v] of Object.entries(orders))q[k-lo]=v;return{t:T+i*1000,lo,q,bb:m-5,ba:m+5}};
function run(n,price,orders,exe=()=>new Map,saved){const L=new LiqMap,H=[],s=new Studier(saved);for(let i=0;i<n;i++){const c=col(i,price(i),orders(i));H.push(c);L.feed(c,exe(i));s.step(L.segs,H,L.last)}return{L,H,s}}
const only=(s,b)=>s.list.filter(r=>r.b===b);

test('a sell order that shows up, is touched and then removed: every number of its story',()=>{
  // 3602.05 waits from second 20 to 79; the price is at 3601.00, touches 3602.00 at 40 and falls to 3600.40 afterwards
  const price=i=>i>=40&&i<44?3602:i>=80?Math.max(3600.4,3601-(i-80)*.02):3601;
  const {s}=run(500,price,i=>i>=20&&i<80?{36020:-90}:{});
  const [r]=only(s,36020);A.equal(only(s,36020).length,1);
  A.equal(r.side,-1);A.equal(r.p,3602.05);A.equal(r.t0,T+20000);A.equal(r.qm,90);A.equal(r.fate,'gone');A.equal(kind(r.fate),'gone');
  A.equal(r.p0,3601);A.equal(r.d0,1.05);A.equal(r.hits,1);A.equal(r.past,false);A.ok(Math.abs(r.near-.05)<1e-9);A.equal(r.hi,3602);A.equal(r.lo,3601);
  A.equal(r.t1,T+80000);A.equal(r.p1,3601);A.deepEqual(r.after,{10:-.2,30:-.6,60:-.6,300:-.6});A.deepEqual(r.came,{60:0,300:-.6});A.equal(r.done,true);
});
test('a buy order that is filled while the price goes through it',()=>{
  const price=i=>i<30?3601:i<40?3600:3599.2,{s}=run(420,price,i=>i>=5&&i<36?{36000:80}:{},i=>new Map(i>=31&&i<36?[[36000,17]]:[]));
  const [r]=only(s,36000);A.equal(r.fate,'traded');A.equal(kind(r.fate),'used');A.equal(r.side,1);A.equal(r.hits,1);A.equal(r.after[10],-.8);A.equal(r.after[300],-.8);
});
test('an order that stays is followed all the time and never counted as gone',()=>{
  const {s}=run(400,i=>3601+i*.002,()=>({36030:-90}));const [r]=only(s,36030);
  A.equal(r.fate,'open');A.equal(r.early,true);A.deepEqual(r.after,{});A.equal(r.came[60],.12);A.equal(r.came[300],.6);A.equal(r.hits,0);
  A.ok(Math.abs(r.near-(3603.05-3601.8))<.011);A.equal(r.now,3601.8);A.equal(s.pick({what:'open'}).length,1);A.equal(s.pick({what:'gone'}).length,0);A.equal(s.pick({within:1}).length,0);
});
test('a moment that was not recorded stays unknown, never zero',()=>{
  const L=new LiqMap,H=[],s=new Studier;for(let i=0;i<500;i++){if(i>45&&i<200)continue;const c=col(i,3601,i>=5&&i<30?{36020:-90}:{});H.push(c);L.feed(c,new Map);s.step(L.segs,H,L.last)}
  const [r]=only(s,36020);A.equal(r.fate,'gone');A.equal(r.after[10],0);A.equal(r.after[30],null);A.equal(r.after[60],null);A.equal(r.after[300],0);
  const o=s.sum([r],x=>x.after[60]);A.equal(o.n,0);A.equal(o.avg,null);
});
test('closing and opening the app: finished stories stay, a waiting order goes on, nothing is counted twice',()=>{
  const price=()=>3601,orders=i=>({...(i<50?{36020:-90}:{}),36030:-85}),a=run(120,price,orders);
  const saved=JSON.parse(JSON.stringify(a.s.save()));A.equal(saved.length,2);
  // ATLAS loads its recording and builds the order list again, with other numbers for the orders
  const L=new LiqMap,H=a.H.slice();for(const c of H)L.feed(c,new Map);for(const x of L.segs)x.id='new'+x.id;
  const s=new Studier(saved);s.step(L.segs,H,L.last);A.equal(s.list.length,2);
  for(let i=120;i<460;i++){const c=col(i,3601.5,{36030:-85});H.push(c);L.feed(c,new Map);s.step(L.segs,H,L.last)}
  A.equal(s.list.length,2);const [w]=only(s,36030),[g]=only(s,36020);A.equal(w.fate,'open');A.equal(w.came[300],.5);A.equal(g.after[60],0);A.equal(g.after[300],.5);
  // and with a pause that nobody saw
  const L2=new LiqMap,H2=[],s2=new Studier;for(let i=0;i<900;i++){if(i>100&&i<200)continue;const c=col(i,3601,{36030:-85});H2.push(c);L2.feed(c,new Map);s2.step(L2.segs,H2,L2.last)}
  A.equal(s2.list.length,1);A.equal(s2.list[0].fate,'open');A.equal(s2.list[0].hole,true);
});
test('sums, orders at the same price and the size of the list',()=>{
  const s=new Studier;const f=(m,b=1)=>({b,side:1,fate:'gone',after:{60:m},near:.5,t0:1,t1:2});
  const rows=[f(.3),f(-.2),f(.04),f(null),f(1)];const o=s.sum(rows,r=>r.after[60]);A.deepEqual([o.n,o.up,o.down,o.same],[4,2,1,1]);A.ok(Math.abs(o.avg-.285)<1e-9);
  s.list=[...rows,f(1,2),f(1,3)];A.equal(s.same(rows[0]).length,5);
  const big=new Studier(null,{max:50}),L=new LiqMap,H=[];for(let i=0;i<3000;i++){const c=col(i,3601,i%10<5?{[36005+(Math.floor(i/10)*2)%40]:-90}:{});H.push(c);L.feed(c,new Map);big.step(L.segs,H,L.last)}A.ok(big.list.length<=58&&big.ids.size<=60);
});
test('nothing of ATLAS is changed: the order list and the recording are the same with and without the studier',()=>{
  let seed=3;const R=()=>{seed=seed*1103515245+12345&0x7fffffff;return seed/0x7fffffff};let p=3601;const C=[],live={};
  for(let i=0;i<1500;i++){p=Math.max(3595,Math.min(3610,p+(R()-.5)*.3));for(const k in live)if(R()<.02)delete live[k];if(R()<.1){const k=Math.round(p*10)+Math.round((R()-.5)*60);live[k]=k/10<p?60+R()*90:-60-R()*90}C.push(col(i,p,Object.fromEntries(Object.entries(live).filter(([k,v])=>v>0===k/10<p))))}
  const a=new LiqMap,b=new LiqMap,Ha=[],Hb=[],s=new Studier;const freeze=c=>Object.freeze(c);
  for(const c of C){Ha.push(c);a.feed(c,new Map);Hb.push(freeze(c));b.feed(c,new Map);const segs=b.segs.map(x=>Object.freeze({...x}));s.step(Object.freeze(segs),Object.freeze(Hb.slice()),b.last)}
  A.deepEqual(a.segs,b.segs);A.deepEqual([...a.act.keys()],[...b.act.keys()]);A.equal(a.th,b.th);
  // independent count of every finished order
  let n=0;for(const x of b.segs){if(x.fate==='open'||x.fate==='cut'||x.fate==='out')continue;const r=s.list.find(r=>r.b===x.b&&r.side===x.side&&r.t0===x.t0);if(!r)continue;n++;
    A.equal(r.fate,x.fate);A.equal(r.t1,x.t1);const W=C.filter(c=>c.t>=x.t0&&c.t<=x.t1).map(mid),near=Math.max(0,Math.min(...W.map(m=>(m-x.p)*x.side)));A.ok(Math.abs(r.near-near)<1e-6);
    const base=C.filter(c=>c.t<=x.t1).at(-1);for(const h of [10,30,60,300]){const c=C.find(c=>c.t>=x.t1+h*1000);if(c)A.ok(Math.abs(r.after[h]-(mid(c)-mid(base)))<.0101,`${h}`);else A.ok(!(h in r.after))}}
  A.ok(n>50,n+' orders checked');
});

test('a pause: the real trades of that time tell what the price did, also when they are loaded later',()=>{
  const play=(late,trades)=>{const L=new LiqMap,H=[],s=new Studier;for(let i=0;i<700;i++){if(i>45&&i<130)continue;const c=col(i,i<130?3601:3601.8,i>=5&&i<30?{36020:-90}:{});H.push(c);L.feed(c,new Map);s.step(L.segs,H,L.last,Object.freeze(i>=late?trades:[]))}return only(s,36020)[0]};
  const T1=[{t:T+20000,p:3601},{t:T+55000,p:3601.4},{t:T+88000,p:3600.5},{t:T+95000,p:3609}];
  for(const late of [0,160]){const r=play(late,T1);A.equal(r.after[10],0);A.equal(r.after[30],.4,'trades from '+late);A.equal(r.after[60],-.5);A.equal(r.after[300],.8);A.equal(r.done,true)}
  // no trade near that moment: unknown, after a while of waiting
  const r=play(0,[{t:T+31000,p:3601}]);A.equal(r.after[60],null);A.equal(r.after[300],.8);
});
