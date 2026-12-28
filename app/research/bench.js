import {trades} from '../js/core/hist.js';import {packTrades,unpackTrades} from '../js/core/store.js';
const $=i=>document.getElementById(i),say=t=>$('s').textContent=t;let db;const P=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
const open=async()=>{if(db)return db;const r=indexedDB.open('atlas-research',1);r.onupgradeneeded=()=>r.result.createObjectStore('h');return db=await P(r)};
const S=async(m='readonly')=>(await open()).transaction('h',m).objectStore('h');
export const keys=async()=>(await P((await S()).getAllKeys())).sort((a,b)=>a-b);export const get=async k=>unpackTrades(await P((await S()).get(k)));
// Weekdays from 23 November to 18 December 2026, four hours of the New York session first, then the London morning, in an order that mixes the days.
// Nothing after 18 December is used: that part stays untouched for later checks.
const D=[];for(let t=Date.UTC(2026,10,23);t<=Date.UTC(2026,11,18);t+=864e5){const w=new Date(t).getUTCDay();if(w&&w<6&&t!==Date.UTC(2026,10,26)&&t!==Date.UTC(2026,10,27))D.push(t)}
const mix=D.map((d,i)=>[i*7%D.length,d]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),plan=[];for(const d of mix)plan.push([d+13*36e5,4]);for(const d of mix)plan.push([d+7*36e5,3]);for(const d of mix)plan.push([d+1*36e5,3]);
// Older days that no test ever looked at: 1 October to 20 November 2026. New York first, then the London morning.
export const OLD0=Date.UTC(2026,9,1),NEW0=Date.UTC(2026,10,23);const O=[];for(let t=OLD0;t<Date.UTC(2026,10,21);t+=864e5){const w=new Date(t).getUTCDay();if(w&&w<6)O.push(t)}
const omix=O.map((d,i)=>[i*10%O.length,d]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),older=[];for(const d of omix)older.push([d+13*36e5,4]);for(const d of omix)older.push([d+7*36e5,3]);
let run=false;async function collect(ev,L=plan){if(run)return;run=true;const have=new Set(await keys());let n=0,t0=Date.now();for(const[a,h]of L)for(let i=0;i<h&&run;i++){const f=a+i*36e5;if(have.has(f))continue;for(let k=0;k<4&&run;k++)try{const r=await trades('okx',f,f+36e5,{prog:(c,q)=>say(`hour ${have.size+1}: ${new Date(f).toISOString().slice(0,16)} ${c} trades ${Math.round(q*100)}%, ${n} hours in ${((Date.now()-t0)/6e4).toFixed(1)} min`),stop:()=>!run});if(!run)break;const b=packTrades(r.T);await P((await S('readwrite')).put(b,f));have.add(f);n++;break}catch(e){say('retry: '+e.message);await new Promise(r=>setTimeout(r,5000))}}run=false;say('collected '+have.size+' hours')}
$('go').onclick=collect;$('go2').onclick=()=>collect(0,older);$('stop').onclick=()=>{run=false};$('ev').onclick=async()=>(await import('./score.js')).events($('o'),say);$('ft').onclick=async()=>(await import('./score.js')).features($('o'),say);
$('s2').onclick=async()=>(await import('./scalp2.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('s3').onclick=async()=>(await import('./scalp3.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('dr').onclick=async()=>(await import('./dir.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('lo').onclick=async()=>(await import('./long.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('le').onclick=async()=>(await import('./lead.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('sl').onclick=async()=>(await import('./slow.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('s4').onclick=async()=>(await import('./scalp4.js')).run($('o'),say).catch(e=>say('error '+e.message));
const go=(id,f)=>{$(id).onclick=async()=>{say('starting');try{await f(await import('./learn.js'))}catch(e){say('error '+e.message)}}};go('ln',m=>m.run($('o'),say));go('la',m=>m.apply($('o'),say));
$('ed').onclick=async()=>(await import('./edge.js')).search($('o'),say).catch(e=>say('error '+e.message));
for(const p of['check','last'])$(p).onclick=async()=>(await import('./edge.js')).check($('o'),say,$('ids').value.split(/\s+/).filter(Boolean),p).catch(e=>say('error '+e.message));
$('sc').onclick=async()=>(await import('./scalp.js')).run($('o'),say).catch(e=>say('error '+e.message));
$('rg').onclick=async()=>(await import('./feat.js')).range($('o'),say).catch(e=>say('error '+e.message));
keys().then(k=>say(k.length+' hours are stored'));if(location.hash==='#go')collect();if(location.hash==='#old')collect(0,older);

// The result as a black and white pattern, so that it can be read from a picture of the page without typing errors.
$('pt').onclick=async()=>{const s=new Blob([$('o').textContent]).stream().pipeThrough(new CompressionStream('deflate')),b=new Uint8Array(await new Response(s).arrayBuffer()),C=4,M=16,W=Math.floor((innerWidth-2*M)/C),H=Math.floor((innerHeight-2*M)/C),cap=Math.floor(W*H/8)-12,n=Math.ceil(b.length/cap);let k=0;const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;c.style.cssText='position:fixed;left:0;top:0;z-index:9';c.setAttribute('role','button');c.setAttribute('aria-label','pattern');document.body.append(c);document.body.style.overflow='hidden';const g=c.getContext('2d');
  const draw=()=>{const p=b.subarray(k*cap,(k+1)*cap),h=new Uint8Array(12+p.length),v=new DataView(h.buffer);v.setUint32(0,p.length);v.setUint16(4,k);v.setUint16(6,n);let z=0;for(const x of p)z=(z*31+x)>>>0;v.setUint32(8,z);h.set(p,12);g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#000';for(let i=0;i<h.length*8;i++)if(h[i>>3]>>(7-i%8)&1)g.fillRect(M+(i%W)*C,M+Math.floor(i/W)*C,C,C);say(`pattern ${k+1} of ${n}, ${W} by ${H}`)};c.onclick=()=>{if(++k<n)draw();else{c.remove();document.body.style.overflow=''}};draw()};
