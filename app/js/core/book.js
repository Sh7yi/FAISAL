import {key,binOf} from './util.js';
// One venue's displayed order book. Quantities in ounces. The best prices are kept current.
export class Book{
  constructor(){this.reset()}
  reset(){this.b=new Map;this.a=new Map;this.bb=0;this.ba=0;this.ready=false;this.t=0;this.nb=new Map;this.na=new Map}
  scan(){let m=0;for(const k of this.b.keys())if(k>m)m=k;this.bb=m;m=Infinity;for(const k of this.a.keys())if(k<m)m=k;this.ba=m===Infinity?0:m}
  snapshot(bids,asks,t){this.b.clear();this.a.clear();this.nb.clear();this.na.clear();for(const x of bids)this._set(this.b,this.nb,x);for(const x of asks)this._set(this.a,this.na,x);this.scan();this.ready=true;this.t=t}
  _set(m,n,x){const k=key(+x[0]),q=+x[1],o=m.get(k)||0;if(q>0){m.set(k,q);if(x[2]!=null)n.set(k,+x[2])}else{m.delete(k);n.delete(k)}return[k,o,q>0?q:0]}
  // Applies changes; calls cb(side,key,old,new) for each, side +1 bid / -1 ask.
  delta(bids,asks,t,cb){for(const x of bids){const[k,o,q]=this._set(this.b,this.nb,x);if(cb&&o!==q)cb(1,k,o,q);if(q>0){if(k>this.bb)this.bb=k}else if(k===this.bb){let m=0;for(const y of this.b.keys())if(y>m)m=y;this.bb=m}}
    for(const x of asks){const[k,o,q]=this._set(this.a,this.na,x);if(cb&&o!==q)cb(-1,k,o,q);if(q>0){if(!this.ba||k<this.ba)this.ba=k}else if(k===this.ba){let m=Infinity;for(const y of this.a.keys())if(y<m)m=y;this.ba=m===Infinity?0:m}}this.t=t}
  get crossed(){return this.bb>0&&this.ba>0&&this.bb>=this.ba}
  get mid(){return this.bb&&this.ba?(this.bb+this.ba)/2:0}
  get spread(){return this.bb&&this.ba?this.ba-this.bb:NaN}
  get qb(){return this.b.get(this.bb)||0} get qa(){return this.a.get(this.ba)||0}
  // Size-weighted fair price between the two best quotes (in cents).
  get micro(){const x=this.qb,y=this.qa;return x+y>0?(this.ba*x+this.bb*y)/(x+y):this.mid}
  depth(c){let b=0,a=0;const m=this.mid;for(const[k,q]of this.b)if(k>=m-c)b+=q;for(const[k,q]of this.a)if(k<=m+c)a+=q;return[b,a]}
  top(n,side){const m=side>0?this.b:this.a,cnt=side>0?this.nb:this.na;return[...m].sort((x,y)=>side>0?y[0]-x[0]:x[0]-y[0]).slice(0,n).map(([k,q])=>[k,q,cnt.get(k)])}
  // Volume by price bin: Float32Array over [lo,lo+n), bids positive, asks negative.
  bins(lo,n){const o=new Float32Array(n);for(const[k,q]of this.b){const i=binOf(k)-lo;if(i>=0&&i<n)o[i]+=q}for(const[k,q]of this.a){const i=binOf(k)-lo;if(i>=0&&i<n){if(o[i]>0){if(q>o[i])o[i]=-q}else o[i]-=q}}return o}
}
