// Paper analysis only. All prices here are quote units per ounce, times are
// exchange milliseconds, depth keys are integer cents. No order transport.
const ok=Number.isFinite;
const round=x=>Math.round(x*100)/100;
export const horizons=[3,10,30,60];
export const sizes=[.001,.1,1,5,10,25,50,100];
const MAX_GAP=3500,GRACE=400,WINDOW=3000,NEAR=5;
export const sideName=s=>s>0?'BUY':'SELL';
const good=q=>q&&[q.bid,q.ask,q.t].every(ok)&&q.bid>0&&q.ask>q.bid;
const price=(q,side)=>side>0?q.ask:q.bid;
const mid=q=>(q.bid+q.ask)/2;
const key=(s,k)=>s*k;
const through=(a,x)=>x.s===-a.side&&a.side*(x.p-a.p)<=.00001;
const meanTime=()=>({n:0,follow:0,flat:0,sum:0});
const stats=()=>Object.fromEntries(horizons.map(h=>[h,meanTime()]));

// A book level is aggregated. We follow a size increase from its own baseline
// to a return to that baseline, never the identity or intent of an order.
export class FlashScanner{
  constructor(min=5){this.min=min;this.reset()}
  reset(){this.active=new Map();this.pending=[];this.t=null;this.recent=[]}
  trade(x){
    if(![x.p,x.t].every(ok)||![-1,1].includes(x.s))return;
    this.recent.push(x);
    while(this.recent.length>4000||this.recent[0]?.t<x.t-4500)this.recent.shift();
    for(const a of this.active.values())if(x.t>=a.start&&through(a,x))a.hit=true;
    for(const a of this.pending)if(x.t>=a.start&&x.t<=a.t+GRACE&&through(a,x))a.hit=true;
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
        this.pending.push({...a,t,ms:t-a.start,mid:mid(q),seen:price(q,side),
          far:Math.abs(mid(q)-p)>NEAR||!!q.outside?.(side,k)});
      }else if(size-old+1e-7>=this.min&&Math.abs(p-mid(q))<=NEAR&&(p-mid(q))*side<0){
        const level={id,side,p,base:old,oz:size-old,start:t};
        level.hit=this.recent.some(x=>x.t>=t&&through(level,x));
        this.active.set(id,level);
      }
    }
    const ready=[],pending=[];
    for(const a of this.pending){
      if(t-a.t<GRACE){pending.push(a);continue}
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
    open:null,last:null,min:5,minMs:0,sl:1,tp:2,paused:false,alerts:true,first:{},lastEnd:{},pairs:0,qualified:0};
}

export class Terminal{
  constructor(saved,notify=()=>{},archive=()=>{}){
    this.d=saved?.v===1&&Array.isArray(saved.log)&&ok(saved.balance)?saved:emptyLedger();
    this.scanner=new FlashScanner(this.d.min);
    this.archive=archive;this.notify=notify;this.rev=0;this.dirty=false;this.q=null;this.follow=[];
    this.interrupt('Page reopened');
  }
  mark(){this.rev++;this.dirty=true}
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
    this.follow=[];this.scanner.reset();this.q=null;
  }
  configure(k,value,t){
    const d=this.d;
    const valid={min:sizes.includes(value),minMs:[0,1000,2000,2500].includes(value),
      paused:typeof value==='boolean',alerts:typeof value==='boolean'};
    if(!Object.hasOwn(valid,k)||!valid[k]||d[k]===value)return;
    d[k]=value;
    if(k==='min'||k==='minMs'){this.scanner.reset();this.scanner.min=d.min}
    this.record(t,'SET',k==='min'?'Minimum '+value+' oz':k==='minMs'?'Minimum '+value+' ms':
      k==='paused'?(value?'New entries paused':'Entries resumed'):(value?'Alerts on':'Alerts off'));
  }
  exits(sl,tp,t){
    if(![sl,tp].every(x=>ok(x)&&x>=.01&&x<=1000&&round(x)===x))return false;
    this.d.sl=sl;this.d.tp=tp;
    this.record(t,'SET','Next paper entry · SL '+sl.toFixed(2)+' · TP '+tp.toFixed(2));
    return true;
  }
  trade(x){this.scanner.trade(x)}
  quote(q,changes=[]){
    if(!good(q)){this.interrupt('Invalid book');return}
    if(this.q&&(q.t<this.q.t||q.t-this.q.t>MAX_GAP)){
      this.interrupt('Quote gap',q.t);return;
    }
    this.q=q;
    const d=this.d,p=d.open;
    if(p){
      const exit=price(q,-p.side);
      if((exit-p.sl)*p.side<=0)this.close('Stop loss');
      else if((exit-p.tp)*p.side>=0)this.close('Take profit');
    }
    this.measure(q);
    for(const a of this.scanner.update(q,changes))this.flash(a);
  }
  measure(q){
    this.follow=this.follow.filter(a=>{
      for(const h of horizons){
        if(q.t<a.t+1000*h||h in a.moves)continue;
        // A late observation is missing, not a flat or winning return.
        a.moves[h]=null;
        if(q.t-a.t-1000*h<=1000){
          const delta=Math.round(1000*(mid(q)-a.mid)*a.side)/1000;
          const s=this.d.stats[a.side][h];
          s.n++;s.sum+=delta;s.follow+=Number(delta>0);s.flat+=Number(delta===0);
          a.moves[h]=delta;
        }
        this.mark();
      }
      return !(60 in a.moves);
    });
  }
  flash(a){
    const d=this.d,q=this.q,s=a.side;
    if(a.ms<d.minMs)return;
    const f={t:a.t,start:a.start,ms:a.ms,p:a.p,oz:a.oz,side:s,base:a.base,mid:a.mid,moves:{},id:++d.checked};
    d.flashes.unshift(f);if(d.flashes.length>150)d.flashes.pop();
    const fields={side:s,p:a.p,oz:a.oz,ms:a.ms,id:f.id,start:a.start,removed:a.t};
    // An overlapping batch of depth changes counts once. A fresh addition
    // at the same price AFTER the prior removal can count immediately.
    const reason=a.reason||(a.start<(d.lastEnd[s]??0)?'Overlapping burst':'');
    if(reason){
      d.filtered++;f.decision='Filtered';f.reason=reason;
      this.record(q.t,'FILTER',reason,fields);return;
    }
    d.qualified++;d.lastEnd[s]=a.t;
    this.follow.push(f);
    const first=d.first[s];
    if(!first){
      d.first[s]={...fields};
      f.decision='1 of 2';f.reason='Waiting for the next '+sideName(s)+' removal';
      this.record(q.t,'FIRST',f.reason,fields);return;
    }
    delete d.first[s];d.pairs++;
    fields.first=first.id;f.first=first.id;
    const entry=price(q,s),sl=round(entry-s*d.sl),tp=round(entry+s*d.tp);
    const qty=Math.floor(1000*Math.min(d.balance*.005/d.sl,d.balance/entry))/1000;
    const blocked=d.paused?'New entries paused':d.open?'Already in paper '+sideName(d.open.side):
      q.ask-q.bid>=d.sl-1e-7?'Price gap reaches fixed stop':
      !(qty>=.001&&sl>0&&tp>0)?'Check paper balance and distances':'';
    f.reason=blocked||'Second '+sideName(s)+' removal';
    if(blocked){
      d.skipped++;f.decision='2 of 2 · No entry';
      this.record(q.t,'PAIR',blocked,fields);return;
    }
    f.decision='2 of 2 · Entered';f.entry=entry;
    const p=d.open={...fields,t:q.t,entry,qty,sl,tp,risk:qty*d.sl,slip:(entry-a.seen)*s};
    this.record(q.t,'ENTER',f.reason,p);
  }
  close(reason){
    const d=this.d,p=d.open,q=this.q;
    if(!p||!q)return;
    const exit=price(q,-p.side),pnl=round((exit-p.entry)*p.side*p.qty);
    d.balance=round(d.balance+pnl);d.trades++;
    if(pnl>0)d.wins++;if(pnl<0)d.losses++;if(p.gap)d.uncertain++;
    d.curve.push(d.balance);if(d.curve.length>120)d.curve.shift();
    d.last={...p,exit,pnl,end:q.t,reason};d.open=null;
    this.record(q.t,'EXIT',reason,{...p,opened:p.t,exit,pnl,balance:d.balance});
  }
}
