// The recording format shared by the phone and the laptop recorder. A file is a row of records: kind (1 byte), minute (8), length (4), gzip data.
// A record that was cut off (power loss) is ignored; everything before it stays readable.
export const KIND={heat:1,trades:2,mins:3,events:4},NAME=['','heat','trades','mins','events'];
const te=new TextEncoder,td=new TextDecoder;
const cat=a=>{const n=a.reduce((s,x)=>s+x.byteLength,0),o=new Uint8Array(n);let i=0;for(const x of a){o.set(new Uint8Array(x.buffer,x.byteOffset,x.byteLength),i);i+=x.byteLength}return o};
export function encode(k,v){if(k==='heat'){const h=new Uint32Array([v.t.length,v.n]);return cat([h,Float64Array.from(v.t),Int32Array.from(v.lo),Int32Array.from(v.bb),Int32Array.from(v.ba),Int16Array.from(v.q)])}
  if(k==='trades')return cat([new Uint32Array([v.t.length,0]),Float64Array.from(v.t),Int32Array.from(v.p),Float32Array.from(v.q)]);
  if(k==='mins')return te.encode(JSON.stringify({...v,cells:v.cells?[...v.cells]:null}));return te.encode(JSON.stringify(v))}
export function decode(k,u){if(k==='mins'){const v=JSON.parse(td.decode(u));if(v.cells)v.cells=new Map(v.cells);return v}if(k==='events')return JSON.parse(td.decode(u));
  const b=u.slice().buffer,[c,n]=new Uint32Array(b,0,2);let i=8;const take=(T,m)=>{const x=new T(b,i,m);i+=x.byteLength;return x};const t=take(Float64Array,c);if(k==='trades')return{t,p:take(Int32Array,c),q:take(Float32Array,c)};return{n,t,lo:take(Int32Array,c),bb:take(Int32Array,c),ba:take(Int32Array,c),q:take(Int16Array,c*n)}}
export function record(k,minute,gz){const o=new Uint8Array(13+gz.length),d=new DataView(o.buffer);o[0]=KIND[k];d.setFloat64(1,minute,true);d.setUint32(9,gz.length,true);o.set(gz,13);return o}
export function*records(u){const d=new DataView(u.buffer,u.byteOffset,u.byteLength);let i=0;while(i+13<=u.length){const k=u[i],n=d.getUint32(i+9,true);if(!NAME[k]||i+13+n>u.length)return;yield{k:NAME[k],t:d.getFloat64(i+1,true),at:i,size:13+n,gz:u.subarray(i+13,i+13+n)};i+=13+n}}
export const gzip=async u=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
export const gunzip=async u=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
