// On-device recording (IndexedDB): order-book columns, trades and candles by minute; journal, notes and settings.
let db;const P=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
export async function open(){if(db)return db;const r=indexedDB.open('atlas',1);r.onupgradeneeded=()=>{const d=r.result;for(const s of['heat','trades','mins','events'])d.createObjectStore(s);for(const s of['journal','kv'])d.createObjectStore(s)};db=await P(r);db.onversionchange=()=>db.close();return db}
export async function put(s,k,v){const d=await open();return P(d.transaction(s,'readwrite').objectStore(s).put(v,k))}
export async function get(s,k){const d=await open();return P(d.transaction(s).objectStore(s).get(k))}
export async function del(s,k){const d=await open();return P(d.transaction(s,'readwrite').objectStore(s).delete(k))}
export async function range(s,v,a,b){const d=await open();return P(d.transaction(s).objectStore(s).getAll(IDBKeyRange.bound([v,a],[v,b])))}
export async function keys(s,v){const d=await open();return P(d.transaction(s).objectStore(s).getAllKeys(v?IDBKeyRange.bound([v,0],[v,Infinity]):undefined))}
export async function all(s){const d=await open(),o=d.transaction(s).objectStore(s);const[k,v]=await Promise.all([P(o.getAllKeys()),P(o.getAll())]);return k.map((x,i)=>[x,v[i]])}
export async function prune(before){const d=await open();for(const s of['heat','trades'])for(const v of['binance','okx','bybit','hyper'])await P(d.transaction(s,'readwrite').objectStore(s).delete(IDBKeyRange.bound([v,0],[v,before])))}
// Sizes are stored as 16-bit logarithms: relative error below 0.03 percent. Sign keeps the side.
const K=1750;export const enc=x=>x===0?0:Math.sign(x)*Math.max(1,Math.min(32767,Math.round(K*Math.log(Math.abs(x)/1e-3+1))));export const dec=y=>y===0?0:Math.sign(y)*1e-3*(Math.exp(Math.abs(y)/K)-1);
export function packHeat(C){const n=C[0].q.length,q=new Int16Array(C.length*n);C.forEach((c,i)=>{for(let j=0;j<n;j++)q[i*n+j]=enc(c.q[j])});return{n,t:Float64Array.from(C,c=>c.t),lo:Int32Array.from(C,c=>c.lo),bb:Int32Array.from(C,c=>c.bb),ba:Int32Array.from(C,c=>c.ba),q}}
export const unpackHeat=p=>Array.from(p.t,(t,i)=>({t,lo:p.lo[i],bb:p.bb[i],ba:p.ba[i],q:Float32Array.from(p.q.subarray(i*p.n,(i+1)*p.n),dec)}));
export const packTrades=T=>({t:Float64Array.from(T,x=>x.t),p:Int32Array.from(T,x=>Math.round(x.p*100)),q:Float32Array.from(T,x=>x.q*x.s)});
export const unpackTrades=p=>Array.from(p.t,(t,i)=>({t,p:p.p[i]/100,q:Math.abs(p.q[i]),s:p.q[i]>0?1:-1,id:t+'_'+i}));
