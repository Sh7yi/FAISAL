// Price studier: what the price did around every big waiting order. It only reads the list of
// big orders and the recorded seconds that ATLAS already has, and never changes them.
export const AFTER=[10,30,60,300];        // seconds after an order is gone
export const CAME=[60,300];               // seconds after an order showed up
const FLAT=.05,TOUCH=.2,AWAY=.5,FAR=10;
const r2=x=>Math.round(x*100)/100;
export const mid=c=>(c.bb+c.ba)/200;
// First recorded second at or after t.
export function at(H,t){let a=0,z=H.length;while(a<z){const m=a+z>>1;H[m].t<t?a=m+1:z=m}return a}
// Price at t, only when that moment was really recorded.
export function priceAt(H,t,slack=2000){const c=H[at(H,t)];return c&&c.t-t<=slack?mid(c):null}
// For moments without a recorded second (the app was closed): the last real trade before it.
export function tradeAt(T,t,slack=20000){let a=0,z=T.length;while(a<z){const m=a+z>>1;T[m].t<=t?a=m+1:z=m}const x=T[a-1];return x&&t-x.t<=slack?x.p:null}
const LOAD=180000; // ATLAS needs a moment to load the trades of a pause
const before=(H,t,slack=3000)=>{const c=H[at(H,t+1)-1];return c&&t-c.t<=slack?mid(c):null};
// open: still waiting. gone: taken away. used: filled by trades. lost: could not be watched to the end.
export const kind=f=>f==='open'?'open':f==='traded'?'used':f==='gone'||f==='part'||f==='moved'?'gone':'lost';
export const dir=m=>m===null||m===undefined?null:m>FLAT?1:m<-FLAT?-1:0;

export class Studier{
  constructor(saved,{max=600}={}){
    this.max=max;this.list=[];this.ids=new Map;this.rev=0;
    for(const r of Array.isArray(saved)?saved:[])if(r&&Number.isFinite(r.p)&&Number.isFinite(r.t0)){
      // It may go on when the same order is found again in the recording.
      if(r.fate==='open')r.fate='cut';
      r.ref=null;this.list.push(r);
    }
  }
  find(s){
    const end=s.fate==='open'?Infinity:s.t1;
    for(let i=this.list.length-1;i>=0;i--){
      const r=this.list[i];
      if(r.b!==s.b||r.side!==s.side)continue;
      if(s.t0<=r.t1+2000&&end>=r.t0)return r;
      // ATLAS itself found that this is the same order as before a pause.
      const h=s.holes?.at(-1);
      if(h&&kind(r.fate)==='lost'&&Math.abs(h[0]-r.t1)<=5000){r.hole=true;return r}
    }
    return null;
  }
  // segs: the big orders. H: recorded seconds, oldest first. last: newest second of the order list. T: real trades.
  step(segs,H,last,T=[]){
    if(!H.length||!(last>0))return;
    const now=mid(H[H.length-1]),seen=new Set;
    for(const s of segs){
      let r=this.ids.get(s.id);
      if(!r){
        r=this.find(s);
        if(r){
          this.ids.set(s.id,r);
          if(kind(r.fate)==='lost'||r.fate==='open'){r.ref=s.id;r.fate='open'}
        }else{
          const p0=before(H,s.t0)??priceAt(H,s.t0,3000);
          if(p0===null||Math.min(Math.abs(s.p-p0),s.fate==='open'?Math.abs(s.p-now):Infinity)>FAR)continue;
          r={id:s.id,ref:s.id,b:s.b,side:s.side,p:s.p,t0:s.t0,t1:s.t1,q:s.q0,q0:s.q0,qm:s.qm,tr:0,fate:'open',
            early:!!s.near,p0:r2(p0),d0:r2((p0-s.p)*s.side),last:s.t0-1,hi:p0,lo:p0,near:Infinity,hits:0,on:false,past:false,
            p1:null,after:{},came:{}};
          this.ids.set(s.id,r);this.list.push(r);this.rev++;
        }
      }
      if(r.ref!==s.id)continue;
      seen.add(r);
      this.watch(r,s,H,last);
    }
    for(const r of this.list){
      if(r.fate==='open'&&!seen.has(r)){r.fate='cut';this.rev++}
      this.follow(r,H,T);
    }
    if(this.list.length>this.max*1.15)this.trim();
  }
  watch(r,s,H,last){
    // While an order is shrinking it is not clear yet whether it is gone.
    const upto=s.fate==='open'?s.low?s.low-1:last:s.t1;
    for(let i=at(H,r.last+1);i<H.length&&H[i].t<=upto;i++){
      const m=mid(H[i]),gap=(m-r.p)*r.side; // above zero: the price has not reached it
      if(m>r.hi)r.hi=m;if(m<r.lo)r.lo=m;
      r.near=Math.min(r.near,Math.max(0,gap));
      if(gap<=TOUCH){if(!r.on)r.hits++;r.on=true;if(gap<-TOUCH)r.past=true}
      else if(gap>AWAY)r.on=false;
      r.last=H[i].t;r.now=r2(m);
    }
    r.t1=s.fate==='open'?Math.min(s.t1,upto):s.t1;r.q=s.q;r.qm=s.qm;r.tr=s.tr;
    if(s.fate!=='open'){
      r.fate=s.fate;r.to=s.tob===undefined?undefined:(s.tob+.5)/10;
      const p1=before(H,s.t1);r.p1=p1===null?null:r2(p1);r.d1=p1===null?null:r2((p1-r.p)*r.side);
      this.rev++;
    }
  }
  // Moves after it came and after it was gone. A moment that was not recorded stays unknown.
  follow(r,H,T=[]){
    if(r.done)return;
    const t=H[H.length-1].t,set=(box,from,base,list)=>{
      let left=0;
      for(const h of list){
        if(h in box)continue;
        if(t<from+h*1000){left++;continue}
        const p=base===null?null:priceAt(H,from+h*1000)??tradeAt(T,from+h*1000);
        if(p===null&&base!==null){r.miss??=t;if(t-r.miss<LOAD){left++;continue}}
        box[h]=p===null?null:r2(p-base);this.rev++;
      }
      return left;
    };
    let left=set(r.came,r.t0,r.p0,CAME);
    const k=kind(r.fate);
    if(k==='gone'||k==='used')left+=set(r.after,r.t1,r.p1,AFTER);else left++;
    if(!left)r.done=true;
  }
  trim(){
    const keep=new Set([...this.list.filter(r=>r.fate==='open'),...this.list.filter(r=>r.fate!=='open').slice(-this.max)]);
    this.list=this.list.filter(r=>keep.has(r));
    for(const [id,r] of this.ids)if(!keep.has(r))this.ids.delete(id);
  }
  // Orders the price came near to, the newest first.
  pick({within=Infinity,what='all',side=0}={}){
    return this.list.filter(r=>r.near<=within&&(!side||r.side===side)&&(what==='all'?kind(r.fate)!=='lost':kind(r.fate)===what))
      .sort((a,b)=>(b.fate==='open'?b.t0:b.t1)-(a.fate==='open'?a.t0:a.t1));
  }
  // How often the price was higher, lower or the same.
  sum(rows,move){
    const o={n:0,up:0,down:0,same:0,total:0};
    for(const r of rows){const m=move(r),d=dir(m);if(d===null)continue;o.n++;o.total+=m;d>0?o.up++:d<0?o.down++:o.same++}
    o.avg=o.n?o.total/o.n:null;
    return o;
  }
  // Every other big order that was at this price.
  same(r){return this.list.filter(x=>x!==r&&Math.abs(x.b-r.b)<=1&&kind(x.fate)!=='lost')}
  save(){return this.list.map(({ref,...r})=>({...r,near:Number.isFinite(r.near)?r.near:null})).map(r=>({...r,near:r.near??1e9}))}
}
