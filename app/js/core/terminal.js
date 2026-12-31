// Paper analysis only. All prices here are quote units per ounce, times are
// exchange milliseconds, depth keys are integer cents. No order transport.
const ok=Number.isFinite;
const round=x=>Math.round(x*100)/100;
export const horizons=[3,10,30,60];
export const sizes=[.001,.1,1,5,10,25,50,100];
export const ranges=[.10,.25,.50,.75,1,1.5,2,5];
import {DEFAULT_RANGE,entryConflict,liveOrderView} from './live-orders.js';
export {DEFAULT_RANGE};
const MAX_GAP=3500,GRACE=400,WINDOW=3000;
export const sideName=s=>s>0?'BUY':'SELL';
const good=q=>q&&[q.bid,q.ask,q.t].every(ok)&&q.bid>0&&q.ask>q.bid;
const price=(q,side)=>side>0?q.ask:q.bid;
const mid=q=>(q.bid+q.ask)/2;
const ref=q=>q.reference??(q.last>0?q.last:mid(q));
const near=(q,p,s,range)=>{
  const gap=(ref(q,range)-p)*s;
  return gap>0&&gap<=range+1e-7;
};
export function nearbyOrder(e,range=DEFAULT_RANGE){
  return liveOrderView(e,range).signal;
}
const key=(s,k)=>s*k;
const through=(a,x)=>x.s===-a.side&&a.side*(x.p-a.p)<=.00001;
const meanTime=()=>({n:0,follow:0,flat:0,sum:0});
const stats=()=>Object.fromEntries(horizons.map(h=>[h,meanTime()]));

// A book level is aggregated. We follow a size increase from its own baseline
// to a return to that baseline, never the identity or intent of an order.
export class FlashScanner{
  // fills=false: an order that may have been filled is left out, which needs a
  // short wait for late trade reports. fills=true: it counts too, so the order
  // is reported at once and only its label can still change to "filled".
  constructor(min=5,range=DEFAULT_RANGE,fills=false,relabel=()=>{}){
    this.min=min;this.range=range;this.fills=fills;this.relabel=relabel;this.reset();
  }
  reset(){this.active=new Map();this.pending=[];this.late=[];this.t=null;this.recent=[]}
  trade(x){
    if(![x.p,x.t].every(ok)||![-1,1].includes(x.s))return;
    this.recent.push(x);
    while(this.recent.length>4000||this.recent[0]?.t<x.t-4500)this.recent.shift();
    for(const a of this.active.values())if(x.t>=a.start&&through(a,x))a.hit=true;
    for(const a of this.pending)if(x.t>=a.start&&x.t<=a.t+GRACE&&through(a,x))a.hit=true;
    for(const a of this.late)if(!a.hit&&x.t>=a.start&&x.t<=a.t+GRACE&&through(a,x)){a.hit=true;this.relabel(a)}
  }
  // Each change is [resting side, price key, previous ounces, current ounces].
  update(q,changes){
    if(!good(q)||(this.t!==null&&(q.t<this.t||q.t-this.t>MAX_GAP))){
      this.reset();return [];
    }
    const {t}=q;
    this.t=t;
    for(const [id,a] of this.active){
      if(t-a.start>WINDOW)this.active.delete(id);
      else if(a.side===1?q.ask<=a.p:q.bid>=a.p)a.hit=true;
    }
    for(const [side,k,old,size] of changes){
      if(![-1,1].includes(side)||![k,old,size].every(ok)||old<0||size<0)continue;
      const id=key(side,k),p=k/100,a=this.active.get(id);
      if(a){
        a.oz=Math.max(a.oz,size-a.base);
        if(size>a.base+1e-7)continue;
        this.active.delete(id);
        if(t<=a.start)continue;
        // The price reaches or passes an order that gets filled, so for a fill
        // only the size of the distance counts, not on which side it is.
        const close=near(q,p,side,this.range)||
          this.fills&&a.hit&&Math.abs(ref(q)-p)<=this.range+1e-7;
        this.pending.push({...a,t,ms:t-a.start,mid:mid(q),seen:price(q,side),
          removalConflict:entryConflict(q.signal,side),removedRef:ref(q),
          dist:round(Math.abs(ref(q,this.range)-p)),far:!close||!!q.outside?.(side,k)});
      }else if(size-old+1e-7>=this.min&&near(q,p,side,this.range)){
        const level={id,side,p,base:old,oz:size-old,start:t,startDist:round(Math.abs(ref(q,this.range)-p))};
        level.hit=this.recent.some(x=>x.t>=t&&through(level,x));
        this.active.set(id,level);
      }
    }
    if(this.fills){
      const now=this.pending;
      this.pending=[];
      this.late=this.late.filter(a=>t-a.t<=GRACE).concat(now);
      for(const a of now)a.reason=a.far?'Outside visible range':'';
      return now.sort((a,b)=>b.oz-a.oz);
    }
    const ready=[],pending=[];
    for(const a of this.pending){
      if(t-a.t<GRACE){pending.push(a);continue}
      // Distance is measured at appearance and removal. A subsequent move
      // during the late-print check must not change which events are sampled.
      const reason=a.hit?'Possible fill or price crossed':a.far?'Outside visible range':'';
      ready.push({...a,reason});
    }
    this.pending=pending;
    return ready.sort((a,b)=>a.t-b.t||b.oz-a.oz);
  }
}

export function emptyLedger(){
  return {v:1,start:10000,balance:10000,curve:[10000],trades:0,wins:0,losses:0,uncertain:0,
    checked:0,filtered:0,skipped:0,seq:0,log:[],flashes:[],stats:{1:stats(),'-1':stats()},
    open:null,last:null,min:5,minMs:0,sl:1,tp:2,paused:false,alerts:true,first:{},lastEnd:{},pairs:0,qualified:0,
    range:DEFAULT_RANGE,rangeVersion:2,mode:'pair',waitingByRange:{},walls:{},
    need:1,fills:true,turn:'any',turns:0,filled:{1:stats(),'-1':stats()},used:{}};
}
// The rule before 31 December 2026, 14:11: two removals, fills left out.
export const oldRule=()=>({...emptyLedger(),need:2,fills:false,turn:'off'});
const KEEP=['range','mode','need','fills','turn','min','minMs','sl','tp'];

export class Terminal{
  constructor(saved,notify=()=>{},archive=()=>{}){
    this.d=saved?.v===1&&Array.isArray(saved.log)&&ok(saved.balance)?saved:emptyLedger();
    const d=this.d;
    if(!ranges.includes(d.range)){
      // A pre-upgrade first removal belongs to the original 5.00 range only.
      d.waitingByRange={5:d.first};d.first={};d.range=DEFAULT_RANGE;
      d.mode='pair';d.walls={};
    }
    if(d.rangeVersion!==2){
      // Respect explicitly selected ranges. Park a pending observation from
      // the old implicit range so it cannot combine with a new observation.
      if(d.range===.75&&!d.log.some(r=>r.kind==='SET'&&r.reason?.startsWith('Distance '))){
        d.waitingByRange[.75]=d.first;d.first=d.waitingByRange[DEFAULT_RANGE]||{};
        delete d.waitingByRange[DEFAULT_RANGE];d.range=DEFAULT_RANGE;
      }
      d.rangeVersion=2;
    }
    let changed=false;
    if(d.need===undefined){
      // One removed order is enough from now on and a filled one counts too.
      // The earlier settings and a waiting first removal are kept for restore().
      d.need=2;d.fills=false;d.filled=emptyLedger().filled;
      d.before={...Object.fromEntries(KEEP.map(k=>[k,d[k]])),first:d.first,waitingByRange:d.waitingByRange};
      d.need=1;d.fills=true;d.first={};changed=true;
    }
    d.used??={};
    let turned=false;
    if(d.turn===undefined){
      // Asked for on 31 December 2026, 15:14: the opposite signal closes the
      // trade and opens the other one. The rule with two orders never did that.
      d.turn='any';d.turns=0;turned=true;
      if(d.before&&d.before.turn===undefined)d.before.turn=d.before.need===2?'off':'any';
    }
    this.archive=archive;this.notify=notify;this.rev=0;this.dirty=!!saved;this.q=null;this.follow=[];this.cue=null;
    this.scan();
    if(changed)this.record(d.log[0]?.t||Date.now(),'SET','One order gone is enough · filled orders count too');
    if(turned)this.record(d.log[0]?.t||Date.now(),'SET','The opposite signal closes the trade and opens the other one');
    this.interrupt('Page reopened');
  }
  mark(){this.rev++;this.dirty=true}
  scan(){
    const d=this.d;
    this.scanner=new FlashScanner(d.min,d.range,d.fills,a=>{
      // A trade report that came a moment later: same signal, better label.
      if(a.f)a.f.filled=true;
      for(const row of a.rows||[]){row.filled=true;this.archive(row)}
      if(d.open&&d.open.id===a.f?.id)d.open.filled=true;
      if(this.cue?.id===a.f?.id)this.cue.filled=true;
      this.mark();
    });
  }
  record(t,kind,reason,fields={}){
    const d=this.d;
    const row={...fields,t,kind,reason,n:++d.seq};
    d.log.unshift(row);if(d.log.length>200)d.log.pop();
    this.mark();
    this.archive(row);
    if(d.alerts&&['ENTER','EXIT','FIRST'].includes(kind))this.notify(row);
    return row;
  }
  interrupt(reason,t=this.q?.t||this.d.open?.t){
    const d=this.d;
    if(d.open&&!d.open.gap){
      d.open.gap=true;
      this.record(t,'GAP',reason+' · exit path unknown',{side:d.open.side,id:d.open.id});
    }
    for(const a of this.follow){a.ended=true;this.mark()}
    for(const k in d.used){d.used[k].cut=true;this.dirty=true}
    this.follow=[];this.scanner.reset();this.q=null;this.cue=null;
  }
  configure(k,value,t){
    const d=this.d;
    const valid={min:sizes.includes(value),minMs:[0,1000,2000,2500].includes(value),
      range:ranges.includes(value),mode:['pair','visible'].includes(value),
      turn:['any','gone','off'].includes(value),need:[1,2].includes(value),fills:typeof value==='boolean',
      paused:typeof value==='boolean',alerts:typeof value==='boolean'};
    if(!Object.hasOwn(valid,k)||!valid[k]||d[k]===value)return;
    if(k==='range'){
      d.waitingByRange[d.range]=d.first;
      d.first=d.waitingByRange[value]||{};delete d.waitingByRange[value];
    }
    d[k]=value;
    if(['min','minMs','range','fills'].includes(k))this.scan();
    this.record(t,'SET',k==='range'?'Distance ≤ '+value.toFixed(2):
      k==='mode'?(value==='visible'?'Enter on visible order':'Enter when orders are gone'):
      k==='turn'?({any:'Every opposite signal turns the trade',gone:'Only an order that is gone turns the trade',off:'The opposite signal keeps the trade'})[value]:
      k==='need'?(value===1?'One order gone is enough':'Two orders must be gone'):
      k==='fills'?(value?'Filled orders count too':'Filled orders do not count'):
      k==='min'?'Minimum '+value+' oz':k==='minMs'?'Minimum '+value+' ms':
      k==='paused'?(value?'New entries paused':'Entries resumed'):(value?'Alerts on':'Alerts off'));
  }
  exits(sl,tp,t){
    if(![sl,tp].every(x=>ok(x)&&x>=.01&&x<=1000&&round(x)===x))return false;
    this.d.sl=sl;this.d.tp=tp;
    this.record(t,'SET','Next paper entry · SL '+sl.toFixed(2)+' · TP '+tp.toFixed(2));
    return true;
  }
  // Puts back the rule and distances from before the one-order rule. Balance,
  // trades and the log stay. The present settings are kept, so it can be undone.
  restore(t){
    const d=this.d,b=d.before;
    if(!b)return false;
    const now={...Object.fromEntries(KEEP.map(k=>[k,d[k]])),first:d.first,waitingByRange:d.waitingByRange};
    for(const k of KEEP)if(b[k]!==undefined)d[k]=b[k];
    d.first=b.first||{};d.waitingByRange=b.waitingByRange||{};d.before=now;
    this.cue=null;this.scan();
    this.record(t,'SET',(d.need===2?'Old':'New')+' settings are back · '+(d.need===1?'one order':'two orders')+' · filled '+(d.fills?'counts':'does not count'));
    return true;
  }
  // Starts the paper account again: balance, trades, counts and log. The rule,
  // distances and switches stay. Numbers go on counting, so older rows in the
  // device archive are never overwritten. `from` is where this account begins.
  reset(t){
    const old=this.d,before=old.before&&{...old.before,first:{},waitingByRange:{}};
    const saved=JSON.stringify(old);
    this.d={...emptyLedger(),...Object.fromEntries([...KEEP,'paused','alerts','rangeVersion'].map(k=>[k,old[k]])),
      ...(before?{before}:{}),walls:old.walls,used:old.used,lastEnd:old.lastEnd,seq:old.seq,from:old.seq};
    this.follow=[];this.cue=null;this.scan();
    this.record(t,'SET','Trades were reset · start '+this.d.start.toLocaleString('en-US'));
    return saved;
  }
  // Undo: the account as it was, with the settings of now. The time in between
  // was not followed, so a trade that was open is marked as uncertain.
  bringBack(saved,t){
    const now=this.d,d=typeof saved==='string'?JSON.parse(saved):saved;
    if(d?.v!==1||!Array.isArray(d.log)||!ok(d.balance))return false;
    this.d={...d,...Object.fromEntries([...KEEP,'paused','alerts'].map(k=>[k,now[k]])),seq:Math.max(d.seq,now.seq)};
    this.interrupt('Trades brought back',t);this.scan();
    this.record(t,'SET','The reset was undone');
    return true;
  }
  trade(x){this.scanner.trade(x)}
  quote(q,changes=[]){
    if(!good(q)){this.interrupt('Invalid book');return}
    if(this.q&&(q.t<this.q.t||q.t-this.q.t>MAX_GAP)){
      this.interrupt('Quote gap',q.t);return;
    }
    this.q=q;
    this.recent(); // a newer arrow on the other side ends the older signal
    const d=this.d,p=d.open;
    if(p){
      const exit=price(q,-p.side);
      if((exit-p.sl)*p.side<=0)this.close('Stop loss');
      else if((exit-p.tp)*p.side>=0)this.close('Take profit');
    }
    this.measure(q);
    const events=this.scanner.update(q,changes);
    const pending=new Set(events.filter(a=>!a.reason&&a.ms>=d.minMs&&(d.need===1||d.first[a.side])&&
      a.start>=(d.lastEnd[a.side]??0)).map(a=>a.side));
    for(const a of events)this.flash(a,pending.size>1);
  }
  measure(q){
    this.follow=this.follow.filter(a=>{
      for(const h of horizons){
        if(q.t<a.t+1000*h||h in a.moves)continue;
        // A late observation is missing, not a flat or winning return.
        a.moves[h]=null;
        if(q.t-a.t-1000*h<=1000){
          const delta=Math.round(1000*(mid(q)-a.mid)*a.side)/1000;
          // Filled orders have their own record, so the older one keeps its meaning.
          const s=(a.filled?this.d.filled:this.d.stats)[a.side][h];
          s.n++;s.sum+=delta;s.follow+=Number(delta>0);s.flat+=Number(delta===0);
          a.moves[h]=delta;
        }
        this.mark();
      }
      return !(60 in a.moves);
    });
  }
  flash(a,simultaneous=false){
    const d=this.d,q=this.q,s=a.side;
    if(a.ms<d.minMs)return;
    const f={t:a.t,start:a.start,ms:a.ms,p:a.p,oz:a.oz,side:s,base:a.base,mid:a.mid,moves:{},id:++d.checked,filled:!!a.hit};
    a.f=f;a.rows=[];
    d.flashes.unshift(f);if(d.flashes.length>150)d.flashes.pop();
    const fields={side:s,p:a.p,oz:a.oz,ms:a.ms,id:f.id,start:a.start,removed:a.t,
      range:d.range,dist:a.dist,startDist:a.startDist,source:'pair',need:d.need,filled:f.filled,removedRef:a.removedRef,
      reference:ref(q),viaBook:q.viaBook,heatSide:q.signal?.side,heatPrice:q.signal?.p};
    // An overlapping batch of depth changes counts once. A fresh addition
    // at the same price AFTER the prior removal can count immediately.
    const reason=a.reason||(a.start<(d.lastEnd[s]??0)?'Overlapping burst':'');
    if(reason){
      d.filtered++;f.decision='Filtered';f.reason=reason;
      a.rows.push(this.record(q.t,'FILTER',reason,fields));return;
    }
    d.qualified++;d.lastEnd[s]=a.t;
    this.follow.push(f);
    const one=d.need===1,first=one?null:d.first[s];
    if(!one&&!first){
      d.first[s]={...fields};
      f.decision='1 of 2';f.reason='Waiting for the next '+sideName(s)+' removal';
      a.rows.push(this.record(q.t,'FIRST',f.reason,fields));return;
    }
    d.pairs++;
    if(first){delete d.first[s];fields.first=first.id;f.first=first.id}
    const step=one?'':'2 of 2 · ';
    // Something that speaks against this direction: then there is no signal.
    const against=simultaneous?'Both sides triggered together':
      a.removalConflict||entryConflict(q.displayed,s)||entryConflict(q.signal,s);
    if(!against)this.cue={side:s,t:q.t,p:a.p,oz:a.oz,id:f.id,filled:f.filled,need:d.need};
    if(!against&&d.open?.side===-s&&d.turn!=='off'){
      const row=this.turnTo(s,fields,a.seen,sideName(s)+' order '+(f.filled?'filled':'gone'));
      if(row){f.decision=step+'Turned';f.entry=row.entry;f.reason=row.reason;a.rows.push(row);return}
    }
    const plan=this.plan(s);
    const blocked=d.mode!=='pair'?'Visible order mode':against||plan.blocked;
    f.reason=blocked||(one?sideName(s)+' order gone':'Second '+sideName(s)+' removal');
    if(blocked){
      d.skipped++;f.decision=step+'No entry';
      a.rows.push(this.record(q.t,one?'SIGNAL':'PAIR',blocked,fields));return;
    }
    f.decision=step+'Entered';f.entry=plan.entry;
    a.rows.push(this.enter(fields,plan,a.seen,f.reason));
  }
  // The latest direction from orders that are gone. It is shown for five
  // seconds of market time and never while a waiting order says otherwise.
  recent(ms=5000){
    const c=this.cue,q=this.q;
    // It must not come back when that newer arrow is gone again.
    if(c&&q?.signal?.side===-c.side)this.cue=null;
    if(!c||!q||q.t<c.t||q.t-c.t>ms||entryConflict(q.signal,c.side))return null;
    return c;
  }
  // Closes the open trade and opens the other direction at the same quote. When
  // the new one is not possible (a very wide gap between buy and sell price) the
  // trade stays with its stop and target. While paused it is only closed.
  turnTo(s,fields,observed,why){
    const d=this.d;
    if(this.plan(s,true).blocked)return null;
    this.close('Opposite signal',{turning:!d.paused});
    if(d.paused)return null;
    const plan=this.plan(s);
    if(plan.blocked)return null;
    d.turns=(d.turns||0)+1;
    return this.enter({...fields,turned:true},plan,observed??plan.entry,'Turned to '+sideName(s)+' · '+why);
  }
  plan(s,turning=false){
    const d=this.d,q=this.q;
    if(!q||![-1,1].includes(s))return {blocked:'Waiting for quote'};
    const entry=price(q,s),sl=round(entry-s*d.sl),tp=round(entry+s*d.tp);
    const qty=Math.floor(1000*Math.min(d.balance*.005/d.sl,d.balance/entry))/1000;
    const blocked=entryConflict(q.signal,s)||(!turning&&d.paused?'New entries paused':!turning&&d.open?'Already in paper '+sideName(d.open.side):
      q.ask-q.bid>=d.sl-1e-7?'Price gap reaches fixed stop':
      !(qty>=.001&&sl>0&&tp>0)?'Check paper balance and distances':'');
    return {entry,sl,tp,qty,blocked};
  }
  enter(fields,plan,observed,reason){
    const {entry,sl,tp,qty}=plan,t=this.q.t;
    const p=this.d.open={...fields,t,entry,qty,sl,tp,risk:qty*this.d.sl,slip:(entry-observed)*fields.side};
    return this.record(t,'ENTER',reason,p);
  }
  // The same order may get a new number after the app was hidden or opened again.
  // Same side, same ten cents and about the same size within an hour: same order.
  // Without such a pause an order that was gone for ten seconds counts as new.
  again(w){
    const u=this.d.used[w.side+':'+Math.floor(w.p*10+1e-6)],t=this.q.t;
    return !!u&&(t-u.t<=1e4||!!u.cut&&t-u.t<=36e5&&Math.abs(w.oz/u.oz-1)<.35);
  }
  use(w){
    const u=this.d.used,t=this.q.t;
    for(const k in u)if(t-u[k].t>36e5)delete u[k];
    u[w.side+':'+Math.floor(w.p*10+1e-6)]={t,oz:w.oz};
  }
  // A visible level is a direction cue in both modes. In visible mode
  // a continuing level can open at most one paper position, even on reload.
  watch(w,active){
    const d=this.d,q=this.q;
    if(!w?.side||!q||w.dist>d.range||w.dist<=0||!w.wall)return;
    if(q.signal&&(q.signal.wall!==w.wall||q.signal.side!==w.side))return;
    if(this.cue?.side===-w.side)this.cue=null; // this arrow is newer
    const fields={...w,range:d.range,source:'visible',heatSide:w.side,heatPrice:w.p};
    if(!d.walls[w.wall]){
      const live=new Set([...active.values()].map(s=>s.id));
      for(const id in d.walls)if(!live.has(id))delete d.walls[id];
      const same=this.again(w);
      d.walls[w.wall]=same?'entered':'seen';
      if(!same)this.record(q.t,'NEAR','Large order near price',fields);
    }
    // The arrow of a waiting order points the other way than the open trade.
    if(d.turn==='any'&&d.open?.side===-w.side){
      if(this.turnTo(w.side,fields,null,'big '+(w.side>0?'buy':'sell')+' order '+w.dist.toFixed(2)+' away')){
        d.walls[w.wall]='entered';this.use(w);return;
      }
    }
    if(d.walls[w.wall]==='entered'){this.use(w);return}
    if(d.mode!=='visible')return;
    const plan=this.plan(w.side);
    if(plan.blocked)return;
    d.walls[w.wall]='entered';this.use(w);
    this.enter(fields,plan,plan.entry,'Visible '+sideName(w.side)+' order · '+w.dist.toFixed(2)+' away');
  }
  close(reason,more={}){
    const d=this.d,p=d.open,q=this.q;
    if(!p||!q)return;
    const exit=price(q,-p.side),pnl=round((exit-p.entry)*p.side*p.qty);
    d.balance=round(d.balance+pnl);d.trades++;
    if(pnl>0)d.wins++;if(pnl<0)d.losses++;if(p.gap)d.uncertain++;
    d.curve.push(d.balance);if(d.curve.length>120)d.curve.shift();
    d.last={...p,exit,pnl,end:q.t,reason};d.open=null;
    this.record(q.t,'EXIT',reason,{...p,...more,opened:p.t,exit,pnl,balance:d.balance});
  }
}
