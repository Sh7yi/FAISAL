import test from 'node:test';
import A from 'node:assert/strict';
import {Terminal, oldRule} from '../app/js/core/terminal.js';
import {Engine} from '../app/js/core/engine.js';
import {backupPreferences} from '../app/js/ui/terminal.js';

const quote=(t,bid=3999.9,ask=4000)=>({t,bid,ask});
const change=(s,old,size,k=s>0?399950:400050)=>[s,k,old,size];
function pulse(bot,t,s=-1,ms=3000,k,base=0){
  bot.quote(quote(t),[change(s,base,base+10,k)]);
  bot.quote(quote(t+ms),[change(s,base+10,base,k)]);
  bot.quote(quote(t+ms+400));
}
function opened(s=-1){
  const b=new Terminal(oldRule());
  pulse(b,1000,s);pulse(b,4600,s);
  return b;
}
for(const s of [-1,1])test((s===1?'BUY':'SELL')+' requires two separate removals, then holds exact SL and TP',()=>{
  const b=new Terminal(oldRule()),d=b.d;
  A.ok(b.exits(1.25,3.75,100));pulse(b,1000,s);
  A.equal(d.open,null);A.equal(d.first[s].ms,3000);A.equal(d.log[0].kind,'FIRST');
  pulse(b,4600,s,1900,undefined,2);
  const p=d.open;
  A.equal(p.side,s);A.equal(p.first,1);A.equal(p.id,2);A.equal(p.entry,s>0?4000:3999.9);
  A.equal(p.sl,p.entry-s*1.25);A.equal(p.tp,p.entry+s*3.75);
  A.equal(d.first[s],undefined);A.equal(d.pairs,1);A.equal(d.log[0].kind,'ENTER');
  A.ok(b.exits(.2,.3,7000));A.equal(p.sl,p.entry-s*1.25);
  for(let i=1;i<=70;i++)b.quote(quote(7000+i*1000));
  A.equal(d.open,p);
  b.quote(s>0?quote(78000,p.tp,p.tp+.1):quote(78000,p.tp-.1,p.tp));
  A.equal(d.open,null);A.equal(d.last.exit,p.tp);A.equal(d.wins,1);A.equal(d.trades,1);
  A.equal(d.last.reason,'Take profit');A.equal(d.curve.at(-1),d.balance);
});
test('stop is observed on the exit side with the actual gap, never a fabricated fill',()=>{
  const b=opened();b.quote(quote(8100,4001,4001.1));
  A.equal(b.d.last.exit,4001.1);A.equal(b.d.last.reason,'Stop loss');A.equal(b.d.losses,1);
});
test('sell and buy observations have separate pending pairs and survive a page reopen',()=>{
  const a=new Terminal(oldRule());pulse(a,1000);pulse(a,4500,1,500);
  A.equal(a.d.open,null);A.ok(a.d.first[1]);A.ok(a.d.first[-1]);
  const b=new Terminal(JSON.parse(JSON.stringify(a.d)));
  pulse(b,120000,-1,3000);
  A.equal(b.d.open.side,-1);A.equal(b.d.open.first,1);A.ok(b.d.first[1]);
});
test('a burst at multiple prices or a partial size reduction cannot count twice',()=>{
  const b=new Terminal(oldRule());
  b.quote(quote(1000),[change(-1,1,20),change(-1,0,14,400060)]);
  b.quote(quote(1700),[change(-1,20,8)]);
  b.quote(quote(1900),[change(-1,8,1),change(-1,14,0,400060)]);
  b.quote(quote(2400));A.equal(b.d.qualified,1);A.equal(b.d.filtered,1);A.equal(b.d.open,null);
});
test('same price reappearing immediately after removal counts as a new event',()=>{
  const b=new Terminal(oldRule());b.quote(quote(1000),[change(-1,0,20)]);
  b.quote(quote(3600),[change(-1,20,0)]);
  b.quote(quote(3700),[change(-1,0,20)]);
  b.quote(quote(6400),[change(-1,20,0)]);
  b.quote(quote(6800));A.equal(b.d.open.side,-1);
});
test('ignore pre-existing levels, distant changes, tiny size, over 3 seconds and zero lifetime',()=>{
  const b=new Terminal(oldRule());b.quote(quote(500),[change(1,30,0),change(-1,0,3),change(1,0,10,390000)]);
  pulse(b,1000,1,3001);pulse(b,4600,-1,0);
  A.equal(b.d.checked,0);A.equal(b.d.open,null);
});
test('do not call an execution a removal, including late prints in the check window',()=>{
  for(const when of [1100,2100]){
    const b=new Terminal(oldRule());b.quote(quote(1000),[change(-1,0,10)]);
    if(when<2000)b.trade({s:1,p:4000.5,t:when});
    b.quote(quote(2000),[change(-1,10,0)]);
    if(when>2000)b.trade({s:1,p:4000.5,t:1950});
    b.quote(quote(2450));A.equal(b.d.filtered,1);A.equal(b.d.qualified,0);
  }
});
test('new baseline after gap, unpriced book, resync and hidden screen cannot create removals',()=>{
  for(const stop of [b=>b.interrupt('sync'),b=>b.quote(quote(1100,4000,3999)),b=>b.quote(quote(5000))]){
    const b=new Terminal(oldRule());b.quote(quote(1000),[change(-1,0,10)]);stop(b);
    b.quote(quote(1900),[change(-1,10,0)]);b.quote(quote(2300));A.equal(b.d.checked,0);
  }
  const b=opened();b.interrupt('hidden');A.ok(b.d.open.gap);A.equal(b.d.trades,0);
  b.quote(quote(13000,4001,4001.1));A.equal(b.d.uncertain,1);
});
test('entry pause, open position and wider spread prevent another trade',()=>{
  const b=new Terminal(oldRule());b.configure('paused',true,100);
  pulse(b,1000);pulse(b,4600);A.equal(b.d.open,null);A.equal(b.d.pairs,1);
  b.configure('paused',false,8050);
  b.exits(.1,2,8100);pulse(b,8300);pulse(b,11900);A.equal(b.d.open,null);
  const a=opened();const p=a.d.open;pulse(a,8100,1);pulse(a,11700,1);A.equal(a.d.open,p);
  A.equal(a.d.skipped,1);
});
test('adjustable minimum lifetime, size and valid fixed distances',()=>{
  const b=new Terminal(oldRule());b.configure('minMs',2500,900);pulse(b,1000,1,2000);A.equal(b.d.checked,0);
  b.configure('min',25,3600);pulse(b,3700,1);A.equal(b.d.checked,0);
  for(const v of [0,-1,Infinity,NaN,.009,1001])A.equal(b.exits(v,1,9000),false);
});
test('direction check compares midpoint after each removal without scoring gaps',()=>{
  const b=new Terminal(oldRule());pulse(b,1000);b.quote(quote(7000,3998.9,3999));
  A.equal(b.d.stats[-1][3].follow,1);A.equal(b.d.stats[-1][3].sum,1);
  b.interrupt('delay');b.quote(quote(14000));A.equal(b.d.stats[-1][10].n,0);
});
test('engine publishes actual cent keys and baseline sizes only after applying depth updates',()=>{
  const e=new Engine('okx'),b=new Terminal(oldRule());const seen=[];
  e.on('snapshot',()=>b.interrupt('Snapshot')).on('depth',u=>{
    seen.push(...u);b.quote(quote(e.book.t,e.book.bb/100,e.book.ba/100),u);
  });
  e.snap([[3999.9,10]],[[4000,5],[4000.5,1]],100);
  for(const t of [1000,4500]){
    e.delta([],[[4000.5,9]],t);e.delta([],[[4000.5,1]],t+2900);e.delta([],[],t+3400);
  }
  A.deepEqual(seen[0],[-1,400050,1,9]);A.equal(b.d.open.side,-1);
});

test('backup preserves first-seen preferences byte for byte and keeps data on the device',()=>{
  const before={'atlas.S':'{"theme":"dark"}','atlas.desk':'{ "tf": 900000 }','atlas.signalMode':'"ha"',
    'atlas.dr':'[{"p":123}]','atlas.rec':'private','atlas.terminal.v1.okx':'new session'};
  const copy={...before},key='atlas.before-terminal.20261231';
  const storage={getItem:n=>copy[n]??null,setItem:(n,v)=>{copy[n]=v}};
  A.ok(backupPreferences(storage));
  const saved=copy[key];
  A.deepEqual(copy,{...before,[key]:saved});
  A.deepEqual(JSON.parse(saved).before,{S:before['atlas.S'],desk:before['atlas.desk'],
    signalMode:before['atlas.signalMode'],dr:before['atlas.dr'],rules:null});
  copy['atlas.signalMode']='"both"';copy['atlas.rules']='[]';
  A.ok(backupPreferences(storage));
  A.equal(copy[key],saved);
  A.equal(backupPreferences({getItem:()=>null,setItem:()=>{throw Error('quota')}}),false);
});
