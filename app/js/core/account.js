// Paper account: one fixed rule, pretend money. It reads the big orders and the recorded seconds of
// ATLAS and never changes them. There is no way to send an order from here.
// The rule: the price is within 0.50 of a big order for the first time, then trade through the order.
// Target 2.00, stop 1.00, out after 30 minutes. One trade at a time.
// wait 0 (the owner's choice since 31 December 2026, 19:33): at once, also when the order shows up that
// close. wait 60000: only orders that have waited for a minute and are then reached by the price.
export const WAITS=[0,60000];
export const RULE={wait:0,near:50,tp:200,sl:100,hold:1800000};
export const MONEY={start:500,lot:.1,oz:10,fee:.07,leverage:200}; // fee: dollars per ounce, in and out together
const STEP=2500,PAUSE=5000,LOAD=60000;
export function at(H,t){let a=0,z=H.length;while(a<z){const m=a+z>>1;H[m].t<t?a=m+1:z=m}return a}
const real=s=>s.b*10;                                   // price of the order in cents
export const gap=(s,c)=>{const m=(c.bb+c.ba)/2;return s.side>0?m-real(s):real(s)-m}; // cents still missing
const r2=x=>Math.round(x*100)/100;
export const fresh=()=>({v:1,start:MONEY.start,balance:MONEY.start,open:null,next:null,last:0,n:0,trades:[],since:0,skipped:0,wait:RULE.wait});
export const margin=price=>price*MONEY.oz/MONEY.leverage;

export class Account{
  constructor(saved,wait=RULE.wait){this.d=saved?.v===1&&Array.isArray(saved.trades)&&Number.isFinite(saved.balance)?saved:fresh();this.d.wait=WAITS.includes(wait)?wait:RULE.wait;this.seen=new Map;this.waiting=false}
  reset(){const w=this.d.wait;this.d={...fresh(),wait:w};this.seen.clear();this.waiting=false}
  // What an open trade is worth now, after the fee.
  worth(c){const p=this.d.open;if(!p||!c)return 0;return r2(((p.side>0?c.bb:c.ba)-p.en)*p.side/100*MONEY.oz-MONEY.fee*MONEY.oz)}
  // Returns what happened. T: real trades, loaded: the trades of the last pause have arrived.
  step(segs,H,T=[],loaded=false){
    const d=this.d,out=[];
    if(!H.length)return out;
    const end=H[H.length-1].t;
    if(!d.last){d.last=end-1;d.since=end}
    // Without an open trade only the present counts.
    if(!d.open&&d.last<end-STEP){d.last=end-STEP;d.next=null}
    this.waiting=false;
    for(let i=at(H,d.last+1);i<H.length;i++){
      const c=H[i],was=d.last;
      if(d.open){
        if(c.t-was>PAUSE){
          if(!loaded&&end-c.t<LOAD){this.waiting=true;return out}
          this.pause(T,was,c.t,out);
        }
        if(d.open)this.manage(c,out);
      }
      if(d.next){
        const n=d.next;d.next=null;
        if(!d.open&&c.t-n.t<=STEP)this.enter(n,c,out);
      }
      d.last=c.t;
      if(!d.open&&end-c.t<=STEP)this.look(segs,H,i);
    }
    return out;
  }
  // Is this the moment? Each order can be used once: the first time the price comes near.
  look(segs,H,i){
    const c=H[i],b=H[i-1],wait=this.d.wait;
    for(const s of segs){
      if(s.fate!=='open'||s.low||c.t-s.t0<wait)continue;
      let k=this.seen.get(s.id);
      if(k===true)continue;
      for(let j=at(H,Math.max(s.t0+wait,(k||0)+1));j<i;j++)if(gap(s,H[j])<=RULE.near){k=true;break}
      if(k===true){this.seen.set(s.id,true);continue}
      const g=gap(s,c);
      if(g>RULE.near){this.seen.set(s.id,c.t);continue}
      this.seen.set(s.id,true);
      // Without waiting, an order that shows up close counts at once. Orders that were already there when
      // ATLAS was opened do not.
      const now=wait===0&&s.t0===c.t&&!s.near&&g>0;
      if(!this.d.next&&b&&c.t-b.t<STEP&&(now||gap(s,b)>RULE.near))
        this.d.next={t:c.t,side:-s.side,order:{side:s.side,p:s.p,oz:s.q,t0:s.t0,id:s.id},g:Math.round(g)};
    }
    if(this.seen.size>4000){const ok=new Set(segs.map(s=>s.id));for(const id of this.seen.keys())if(!ok.has(id))this.seen.delete(id)}
  }
  enter(n,c,out){
    const d=this.d,en=n.side>0?c.ba:c.bb;
    if(d.balance<margin(en/100)){d.skipped++;out.push({type:'small',t:c.t});return}
    d.open={id:++d.n,side:n.side,en,t:c.t,tp:en+n.side*RULE.tp,sl:en-n.side*RULE.sl,order:n.order,away:n.g,wait:d.wait};
    out.push({type:'open',trade:d.open});
  }
  // x: the price at which this trade could be closed, in cents.
  hit(x,t,out,exact=true){
    const p=this.d.open,g=(x-p.en)*p.side;
    if(g>=RULE.tp)this.close(p.tp,t,'target',out,exact);
    else if(g<=-RULE.sl)this.close(x,t,'stop',out,exact);
    else if(t-p.t>RULE.hold)this.close(x,t,'time',out,exact);
  }
  manage(c,out){this.hit(this.d.open.side>0?c.bb:c.ba,c.t,out)}
  // ATLAS was closed while a trade was open: go through the real trades of that time.
  pause(T,a,z,out){
    const p=this.d.open;let n=0;
    for(let i=at(T,a+1);i<T.length&&T[i].t<z;i++){
      const x=T[i],k=Math.round(x.p*100);n++;
      // A buyer in a hurry paid the higher price; selling at that moment would have given 0.10 less.
      this.hit(p.side>0?k-(x.s>0?10:0):k+(x.s<0?10:0),x.t,out,false);
      if(!this.d.open)return;
    }
    p.pause=true;if(!n)p.unseen=true;
  }
  close(x,t,why,out,exact=true){
    const d=this.d,p=d.open,move=(x-p.en)*p.side/100,usd=r2(move*MONEY.oz-MONEY.fee*MONEY.oz);
    d.balance=r2(d.balance+usd);d.open=null;
    const r={...p,out:x,end:t,why,move:r2(move),usd,balance:d.balance,...(exact?{}:{pause:true})};
    d.trades.unshift(r);if(d.trades.length>400)d.trades.pop();
    out.push({type:'close',trade:r});
  }
  // The next orders the rule could use, nearest first.
  next(segs,c,n=3){
    if(!c)return[];
    return segs.filter(s=>s.fate==='open'&&!s.low&&this.seen.get(s.id)!==true).map(s=>({s,g:gap(s,c)/100,age:c.t-s.t0})).filter(x=>x.g>0&&x.g<=10).sort((a,b)=>a.g-b.g).slice(0,n);
  }
  sum(){const T=this.d.trades,w=T.filter(x=>x.usd>0);return{n:T.length,won:w.length,lost:T.length-w.length,usd:r2(this.d.balance-this.d.start)}}
}
