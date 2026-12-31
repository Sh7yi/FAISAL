// The rule since 31 December 2026: one order that is gone is enough, and a filled order counts too.
import test from 'node:test';
import A from 'node:assert/strict';
import {Terminal,emptyLedger,oldRule} from '../app/js/core/terminal.js';
import {Engine} from '../app/js/core/engine.js';
import {liveOrderView} from '../app/js/core/live-orders.js';

const T=Date.UTC(2026,11,31,10);
const q=(t,last=3600,more={})=>({t,bid:last-.05,ask:last+.05,last,...more});
const K=(s,d)=>Math.round((3600-s*d)*100);
const come=(b,t,s,d=.5,oz=20,more)=>b.quote(q(t,3600,more),[[s,K(s,d),0,oz]]);
const go=(b,t,s,d=.5,oz=20,more)=>b.quote(q(t,3600,more),[[s,K(s,d),oz,0]]);
const near=(a,b)=>A.ok(Math.abs(a-b)<1e-6,`${a} is not ${b}`);

for(const s of [-1,1])test((s>0?'BUY':'SELL')+': one order that is gone opens at once, in its own direction, with the stop and target on the right side',()=>{
  const b=new Terminal();come(b,T,s);A.equal(b.d.open,null);A.equal(b.recent(),null);
  go(b,T+800,s);const p=b.d.open;
  A.equal(p.side,s);near(p.entry,s>0?3600.05:3599.95);near(p.sl,p.entry-s);near(p.tp,p.entry+2*s);
  A.equal(b.recent().side,s);A.equal(p.filled,false);A.equal(b.d.log[0].kind,'ENTER');
  A.equal(b.d.pairs,1);A.deepEqual(b.d.first,{});
});
for(const s of [-1,1])test((s>0?'BUY':'SELL')+' order that was filled counts too and keeps its direction',()=>{
  // seen as a trade before the order left the book
  let b=new Terminal();come(b,T,s);b.trade({s:-s,p:K(s,.5)/100,t:T+500});go(b,T+600,s);
  A.equal(b.d.open.side,s);A.equal(b.d.open.filled,true);A.equal(b.recent().filled,true);
  // the price went through it: it is on the other side now, 0.40 past the order
  b=new Terminal();come(b,T,s);b.quote(q(T+600,3600-s*.9),[[s,K(s,.5),20,0]]);
  A.equal(b.d.open.side,s);A.equal(b.d.open.filled,true);
  // the trade report comes late: same trade, corrected label, also in the log
  b=new Terminal();come(b,T,s);go(b,T+600,s);A.equal(b.d.open.filled,false);
  b.trade({s:-s,p:K(s,.5)/100,t:T+590});
  A.equal(b.d.open.filled,true);A.equal(b.d.log[0].filled,true);A.equal(b.d.flashes[0].filled,true);
  A.equal(b.d.trades,0);A.equal(b.d.log.filter(r=>r.kind==='ENTER').length,1);
});
test('the limit of 1.00 is the same for buy and sell, for waiting orders and for orders that are gone',()=>{
  for(const s of [-1,1])for(const [d,yes] of [[.05,1],[.1,1],[.95,1],[1,1],[1.01,0],[1.05,0],[1.1,0]]){
    const e=new Engine('okx'),k=(3600-s*d).toFixed(2);e.vnow=T;
    e.snap([[3599.96,1],...(s>0?[[k,60]]:[])],[[3600.04,1],...(s<0?[[k,60]]:[])],T);e.liq.th=35;e.last={p:3600,t:T};
    const v=liveOrderView(e).signal;A.equal(v.side,yes?s:undefined,`waiting, ${s} at ${d}`);
    if(yes){A.equal(v.dist,d);A.equal(v.p,+k)}
    const b=new Terminal();come(b,T,s,d);go(b,T+900,s,d);
    A.equal(b.d.open?.side,yes?s:undefined,`gone, ${s} at ${d}`);
  }
});
test('three seconds, five ounces and the same price twice in one burst',()=>{
  const b=new Terminal();come(b,T,-1);go(b,T+3001,-1);A.equal(b.d.open,null);
  come(b,T+4000,-1,.5,4.9);go(b,T+4500,-1,.5,4.9);A.equal(b.d.open,null);
  b.quote(q(T+5000),[[-1,K(-1,.5),0,20],[-1,K(-1,.6),0,20]]);b.quote(q(T+5500),[[-1,K(-1,.5),20,0]]);
  A.equal(b.d.pairs,1);b.quote(q(T+5600),[[-1,K(-1,.6),20,0]]);
  A.equal(b.d.pairs,1);A.equal(b.d.log[0].reason,'Overlapping burst');
});
test('an order that waits on the other side gives no signal and no entry; both sides at once neither',()=>{
  const against={signal:{side:1,p:3599.4,dist:.6,wall:'x'}};
  let b=new Terminal();come(b,T,-1,.5,20,against);go(b,T+800,-1,.5,20,against);
  A.equal(b.d.open,null);A.equal(b.recent(),null);A.equal(b.d.log[0].kind,'SIGNAL');A.match(b.d.log[0].reason,/BUY at 3599.40/);
  const same={signal:{side:-1,p:3600.8,dist:.8,wall:'y'}};
  b=new Terminal();come(b,T,-1,.5,20,same);go(b,T+800,-1,.5,20,same);A.equal(b.d.open.side,-1);
  b=new Terminal();b.quote(q(T),[[-1,K(-1,.5),0,20],[1,K(1,.5),0,20]]);b.quote(q(T+700),[[-1,K(-1,.5),20,0],[1,K(1,.5),20,0]]);
  A.equal(b.d.open,null);A.equal(b.recent(),null);
});
test('the signal ends after five seconds, on a gap and when an opposite order appears',()=>{
  const start=()=>{const b=new Terminal();come(b,T,1);go(b,T+800,1);return b};
  let b=start();b.quote(q(T+3000));A.equal(b.recent().side,1);b.quote(q(T+5800));A.equal(b.recent().side,1);
  b.quote(q(T+5801));A.equal(b.recent(),null);
  b=start();b.interrupt('Feed gap');A.equal(b.recent(),null);b.quote(q(T+1500));A.equal(b.recent(),null);
  b=start();b.quote(q(T+1500,3600,{signal:{side:-1,p:3600.5,wall:'z'}}));A.equal(b.recent(),null);
  A.equal(b.d.open.side,1);
});
test('a new direction is shown while a paper trade is open, and the trade keeps its own direction, stop and target',()=>{
  const b=new Terminal();come(b,T,1);go(b,T+800,1);const p=b.d.open,{sl,tp}=p;
  come(b,T+1500,-1);go(b,T+2200,-1);
  A.equal(b.recent().side,-1);A.equal(b.d.open,p);A.deepEqual([p.side,p.sl,p.tp],[1,sl,tp]);
  A.equal(b.d.log[0].kind,'SIGNAL');A.equal(b.d.log[0].reason,'Already in paper BUY');
});
test('upgrade: balance, trades, log and exits stay; the old settings come back on request and that can be undone',()=>{
  const old=oldRule();for(const k of ['need','fills','filled','used'])delete old[k];
  Object.assign(old,{balance:10321.5,trades:7,sl:1.4,tp:2.6,min:10,minMs:1000,range:.75,first:{'-1':{id:9,side:-1,p:3600,removed:T}},checked:9});
  old.log.push({kind:'SET',reason:'Distance ≤ 0.75',t:T,n:1});old.seq=1;
  const b=new Terminal(JSON.parse(JSON.stringify(old))),d=b.d;
  A.deepEqual([d.need,d.fills,d.balance,d.trades,d.sl,d.tp,d.min,d.minMs,d.range],[1,true,10321.5,7,1.4,2.6,10,1000,.75]);A.deepEqual(d.first,{});
  const c=new Terminal(JSON.parse(JSON.stringify(d)));A.equal(c.d.log.filter(r=>/enough/.test(r.reason)).length,1);
  c.configure('range',1,T);c.exits(1,2,T);A.ok(c.restore(T+1));
  A.deepEqual([c.d.need,c.d.fills,c.d.sl,c.d.tp,c.d.range,c.d.first[-1].id,c.d.balance],[2,false,1.4,2.6,.75,9,10321.5]);
  A.ok(c.restore(T+2));A.deepEqual([c.d.need,c.d.fills,c.d.sl,c.d.range],[1,true,1,1]);
  A.equal(new Terminal().restore(T),false);
});
test('the same waiting order is entered once, also after the app was hidden; a really new one counts again',()=>{
  const b=new Terminal();b.configure('mode','visible',T);const w=(wall,oz=60)=>({side:-1,wall,p:3600.6,oz,dist:.6});
  const at=(b,t,x)=>{b.quote(q(t,3600,{signal:x}));if(x)b.watch(x,new Map([[1,{id:x.wall}]]))};
  at(b,T,w('a'));A.equal(b.d.open.side,-1);b.close('Manual close');at(b,T+500,w('a'));A.equal(b.d.open,null);
  const c=new Terminal(JSON.parse(JSON.stringify(b.d)));at(c,T+9e5,w('b',64));A.equal(c.d.open,null);
  for(let t=1;t<=12;t++)at(c,T+9e5+t*1000);
  at(c,T+9e5+13000,w('c',64));A.equal(c.d.open.side,-1);
});
test('filled and taken-away orders have separate records of what the price did next',()=>{
  const b=new Terminal();come(b,T,-1);b.trade({s:1,p:3600.5,t:T+300});go(b,T+500,-1);
  for(let i=1;i<5;i++)b.quote(q(T+500+i*1000,3600-i*.1));
  A.equal(b.d.filled[-1][3].n,1);A.equal(b.d.filled[-1][3].follow,1);A.equal(b.d.stats[-1][3].n,0);
});
test('a last trade that the price has left behind is not the starting point of the distance',()=>{
  const e=new Engine('okx');e.vnow=T;e.snap([[3598,1]],[[3598.1,1],[3600.9,60]],T);e.liq.th=35;
  e.last={p:3600,t:T-3000};let v=liveOrderView(e);A.equal(v.signal.side,undefined);A.equal(v.viaBook,true);A.equal(v.nearest[-1].dist,2.85);
  e.last={p:3600,t:T-100};A.equal(liveOrderView(e).reference,3600);
  e.last={p:3598.1,t:T-3000};A.equal(liveOrderView(e).viaBook,false);
});
test('random markets: direction always equals the side of the order, a mirrored market gives the mirrored trades',()=>{
  let seed=11;const R=()=>{seed=seed*1103515245+12345&0x7fffffff;return seed/0x7fffffff};
  let entries=0,fills=0,signals=0;
  for(let run=0;run<200;run++){
    const script=[];let t=T,mid=0;const live=new Map;
    for(let i=0;i<500;i++){
      t+=60+Math.floor(R()*240);mid=Math.max(-300,Math.min(300,mid+Math.round((R()-.5)*8)));
      const ch=[],tr=[];
      for(const [k,x] of [...live])if(R()<.12||x.s*(mid-x.k)<0){if(R()<.4)tr.push({s:-x.s,k:x.k,t});ch.push([x.s,x.k,x.oz,0]);live.delete(k)}
      if(R()<.35){const s=R()<.5?1:-1,k=mid-s*(6+Math.floor(R()*130)),oz=2+Math.floor(R()*60),id=s+':'+k;if(!live.has(id)){live.set(id,{s,k,oz});ch.push([s,k,0,oz])}}
      script.push({t,mid,ch,tr});
    }
    const play=m=>{const b=new Terminal(),base=360000,log=[];
      for(const x of script){
        for(const y of x.tr)b.trade({s:y.s*m,p:(base+y.k*m)/100,t:y.t});
        const p=(base+x.mid*m)/100,n=b.d.seq;
        b.quote({t:x.t,bid:p-.05,ask:p+.05,last:p},x.ch.map(([s,k,a,z])=>[s*m,base+k*m,a,z]));
        for(const r of b.d.log.slice(0,b.d.seq-n))log.push([r.kind,r.side*m||0,r.t,!!r.filled]);
        const c=b.recent();if(c){signals++;const f=b.d.flashes.find(f=>f.id===c.id);A.equal(c.side,f.side)}
        for(const r of b.d.log.slice(0,b.d.seq-n))if(r.kind==='ENTER'){
          entries++;fills+=r.filled;const f=b.d.flashes.find(f=>f.id===r.id);
          A.equal(r.side,f.side);near(r.entry,r.side>0?p+.05:p-.05);A.ok((r.entry-r.sl)*r.side>0&&(r.tp-r.entry)*r.side>0);
          A.ok(r.startDist>0&&r.startDist<=1&&r.dist<=1&&r.ms<=3000);
        }
      }
      return log};
    A.deepEqual(play(1),play(-1));
  }
  A.ok(entries>200&&fills>50&&signals>1000,`${entries} entries, ${fills} filled`);
});
test('settings from before the Bot Terminal come back byte for byte, and the button works both ways',async()=>{
  const {restorePreferences}=await import('../app/js/ui/terminal.js');
  const old={S:'{"theme":"dark"}',desk:null,signalMode:'"ha"',dr:'[]',rules:null};
  const m=new Map([['atlas.before-terminal.20261231',JSON.stringify({before:old})],['atlas.S','{"theme":"light"}'],['atlas.desk','{"tf":1}'],['atlas.rec','private'],['atlas.terminal.v1.okx','ledger']]);
  const st={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  const start=new Map(m);
  A.equal(restorePreferences(st),'old');A.equal(m.get('atlas.S'),old.S);A.equal(m.has('atlas.desk'),false);A.equal(m.get('atlas.signalMode'),'"ha"');
  A.equal(m.get('atlas.rec'),'private');A.equal(m.get('atlas.terminal.v1.okx'),'ledger');
  A.equal(restorePreferences(st),'new');A.deepEqual([...m].sort(),[...start].sort());
  A.equal(restorePreferences({getItem:()=>null}),false);
});
test('reset: the paper account starts again, settings stay, old rows are never overwritten, undo brings everything back',()=>{
  const rows=new Map,b=new Terminal(null,()=>{},r=>{A.ok(!rows.has(r.n)||rows.get(r.n)===r,'row '+r.n+' written twice');rows.set(r.n,r)});
  b.exits(1.5,3,T);b.configure('range',1.5,T);b.configure('min',10,T);
  come(b,T,1);go(b,T+800,1);b.close('Manual close');come(b,T+2000,-1);go(b,T+2700,-1);
  const old=JSON.parse(JSON.stringify(b.d));A.equal(old.trades,1);A.equal(old.open.side,-1);
  const saved=b.reset(T+3000),d=b.d;
  A.deepEqual([d.balance,d.trades,d.wins,d.losses,d.pairs,d.qualified,d.open,d.last,d.curve,d.flashes.length],[10000,0,0,0,0,0,null,null,[10000],0]);
  A.deepEqual([d.sl,d.tp,d.range,d.min,d.need,d.fills],[1.5,3,1.5,10,1,true]);
  A.equal(d.log.length,1);A.equal(d.seq,old.seq+1);A.equal(d.from,old.seq);A.equal(b.recent(),null);
  A.equal(d.stats[1][3].n+d.stats[-1][3].n+d.filled[1][3].n,0);
  // it goes on working, also after the page is opened again
  const c=new Terminal(JSON.parse(JSON.stringify(d)),()=>{},b.archive);come(c,T+4000,-1);go(c,T+4700,-1);A.equal(c.d.open.side,-1);A.equal(c.d.pairs,1);
  c.exits(2,4,T+4800);A.ok(c.bringBack(saved,T+5000));
  A.deepEqual([c.d.balance,c.d.trades,c.d.losses,c.d.open.side,c.d.open.gap,c.d.sl,c.d.tp],[old.balance,1,old.losses,-1,true,2,4]);
  A.deepEqual(c.d.log.slice(-old.log.length),old.log);
  come(c,T+6000,1);A.equal(c.bringBack('{"v":2}',T),false);A.equal(c.d.trades,1);
});
