import test from 'node:test';
import A from 'node:assert/strict';
import {MIN,frames,closedBars,direction,studies,marks,zones,keyLevels,sessionStudy,deltaTail} from '../app/js/core/desk.js';
import {evidence,combine,Plan} from '../app/js/core/plan.js';

const tf=5*MIN,now=Date.UTC(2026,11,29,12)+1500;
function setup(side=1){
  const M=Array.from({length:720},(_,i)=>{
    const c=4000+side*(i-719)*.04;
    return {t:now-1500+(i-720)*MIN,o:c-side*.04,c,h:c+.16,l:c-.16,v:100,b:50+side*25,split:true};
  });
  const series=frames.map(f=>closedBars(M,f,now)),B=series[1];
  const m={B,s:studies(B),events:marks(B,tf),zones:zones(B,tf),dir:series.map(direction),
    levels:keyLevels(M,[],now),session:sessionStudy(M,now,'day'),delta:deltaTail(M,now)};
  const x=evidence(m,{tf,brick:1});
  const ctx={tf,now,open:true,trade:{p:4000,t:now-100},book:{ask:4000.02,bid:3999.98,buy:50,sell:50}};
  return {m,x,ctx};
}
const waiting=p=>{
  A.equal(p.action,'WAIT');A.equal(p.side,0);A.ok(p.reason);
  for(const k of ['entry','sl','tp','rr'])A.ok(!(k in p));
};
for(const side of [1,-1])test('full desk produces a bounded '+(side>0?'BUY':'SELL')+' on agreeing studies',()=>{
  const {m,x,ctx}=setup(side);
  const p=combine(m,x,ctx);
  A.equal(p.side,side,p.reason);A.equal(p.action,side>0?'BUY':'SELL');
  A.equal(p.entry,side>0?ctx.book.ask:ctx.book.bid);
  A.equal(p.rows.length,6);
  const risk=side*(p.entry-p.sl);A.ok(risk>=1.25*x.atr&&risk<=3*x.atr);
  A.ok(side*(p.tp-p.entry)>0);A.ok(Math.abs(side*(p.tp-p.entry)/risk-2)<1e-8);
  for(const v of [p.entry,p.sl,p.tp])A.equal(Number(v.toFixed(2)),v);
});
test('closed, stale, replay, missing book, crossed quotes and stale trades cannot publish prices',()=>{
  const {m,x,ctx}=setup();
  for(const patch of [{stale:true},{open:false},{replay:true},{book:null},{now:NaN},{trade:null},
    {trade:{p:4000,t:now-30001}},{trade:{p:4000,t:now+1001}},
    ...[{bid:4000.04},{ask:NaN},{ask:4010},{bid:0},{buy:0},{sell:Infinity},{bid:4010,ask:4010.01}].map(p=>({book:{...ctx.book,...p}}))])
    waiting(combine(m,x,{...ctx,...patch}));
});
test('a missing recent close, insufficient warm-up and no real signed minutes all stay blank',()=>{
  const {m,x,ctx}=setup();
  const short=evidence({...m,B:m.B.slice(-33)},{tf,brick:1});
  A.equal(short,null);waiting(combine(m,short,ctx));
  for(const b of [m.B.slice(0,-1),m.B.filter(v=>v!==m.B.at(-2))])waiting(combine({...m,B:b},x,ctx));
  for(const delta of [[],[1,2],[0,0,0],[-1,-2,-3]])waiting(combine({...m,delta},x,ctx));
});
test('opposition in any one group or only three votes blocks a setup',()=>{
  const {m,x,ctx}=setup();
  for(const k of ['trend','momentum','levels','volume','breaks'])waiting(combine(m,{...x,[k]:{...x[k],side:-1}},ctx));
  const neutral={side:0};
  waiting(combine(m,{...x,levels:neutral,volume:neutral,breaks:neutral},ctx));
  waiting(combine(m,x,{...ctx,book:{...ctx.book,sell:180}}));
  const event={type:'absorbBuy',side:-1,t:now};
  waiting(combine(m,x,{...ctx,events:[event]}));
  A.equal(combine(m,x,{...ctx,events:[{...event,t:now+10}]}).action,'BUY');
});
test('price barriers cap targets before the level or force a wait on either side',()=>{
  for(const side of [-1,1]){
    const {m,x,ctx}=setup(side);
    const p=combine(m,x,ctx),risk=Math.abs(p.entry-p.sl);
    const level=p.entry+side*risk*1.8;
    const cap=combine(m,{...x,barriers:[level]},ctx);
    A.ok(cap.rr>=1.5&&cap.rr<2);A.ok((level-cap.tp)*side>0);
    waiting(combine(m,{...x,barriers:[p.entry+side*risk]},ctx));
    waiting(combine({...m,zones:[{lo:3999.9,hi:4000.1,top:side>0}]},x,ctx));
    waiting(combine(m,{...x,atr:.21},ctx));
  }
});
test('a snapshot does not chase prices or change when a different chart overlay opens',()=>{
  const {m,x,ctx}=setup(),s=new Plan(),p=s.read(m,x,ctx);
  const newer={...ctx,now:now+1000,book:{...ctx.book,ask:4000.06,bid:4000.02}};
  A.deepEqual(s.read(m,x,newer),p);
  waiting(s.read({...m,delta:[]},x,newer));
  A.equal(s.read(m,x,newer).entry,p.entry);
  waiting(s.read(m,x,{...newer,stale:true}));
  waiting(s.read(m,x,newer));
  A.equal(s.read(m,x,{...newer,engine:{}}).entry,newer.book.ask);
});
test('touching a stop or target, leaving the view or losing the entry retires the setup for this bar',()=>{
  for(const side of [1,-1])for(const cause of ['sl','tp','gap','drift']){
    const {m,x,ctx}=setup(side),s=new Plan(),p=s.read(m,x,ctx);
    const price=p[cause]??(cause==='drift'?4000+.45*side:4000);
    const book={...ctx.book,bid:price-.02,ask:price+.02};
    if(cause==='tp'){if(side>0)book.bid=price;else book.ask=price}
    const t=now+(cause==='gap'?7000:500);
    waiting(s.read(cause==='drift'?{...m,delta:[]}:m,x,{...ctx,now:t,book}));
    waiting(s.read(m,x,{...ctx,now:t+1000}));
    const shifted={...m,B:m.B.map(b=>({...b,t:b.t+tf}))};
    A.equal(s.read(shifted,x,{...ctx,now:now+tf,trade:{t:now+tf,p:4000}}).side,side);
  }
});
