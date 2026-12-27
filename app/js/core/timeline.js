import {session,SESSIONS} from './util.js';import {closedSpans} from './market.js';
// One chronological list of everything ATLAS noticed. Nothing is added that was not measured, scheduled or logged.
export const KINDS={trades:'Trades',book:'Waiting orders',price:'Price',time:'Clock and news',data:'Missing data'};
const BOOK=new Set(['wall','pull','moved','refill','iceberg','vacuum','cancel','spread']),PRICE=new Set(['sweepUp','sweepDn','stop','trapBuy','trapSell','accept','reject','lvRej','lvAcc','expand','squeeze']);
export const kindOf=t=>BOOK.has(t)?'book':PRICE.has(t)?'price':'trades';
const dur=ms=>ms<9e4?Math.round(ms/1000)+' s':ms<54e5?Math.round(ms/6e4)+' min':(ms/36e5).toFixed(1)+' h';
export function build({ev=[],gaps=[],M=[],alerts=[],cal=[],from,to,name=''}){const o=[],near=t=>{let a=0,z=M.length;while(a<z){const m=a+z>>1;M[m].t<=t?a=m+1:z=m}const m=M[a-1];/* at the start of a minute its first price counts, not its last */return m&&t-m.t<3e5?(m.t===t?m.o:m.c):NaN};
  // The same event repeating within two minutes near the same price becomes one line.
  const last=new Map;for(const x of[...ev].sort((a,b)=>a.t-b.t)){if(x.t<from||x.t>to)continue;const k=x.type+x.side,l=last.get(k);if(l&&x.t-l.t1<12e4&&Math.abs(x.p-l.p)<1){l.n++;l.t1=x.t;l.ids.push(x.id);continue}const y={t:x.t,t1:x.t,p:x.p,kind:kindOf(x.type),title:x.name,sub:x.what,side:x.side,inf:!!x.inf,type:x.type,ev:x,n:1,ids:[x.id]};last.set(k,y);o.push(y)}
  for(const id in SESSIONS){let t=to;for(let i=0;i<20;i++){const s=session(id,t);if(s.end<from)break;if(s.weekday){if(s.start>=from&&s.start<=to)o.push({t:s.start,p:near(s.start),kind:'time',title:s.name+' starts trading',side:0,n:1});if(s.end>=from&&s.end<=to)o.push({t:s.end,p:near(s.end),kind:'time',title:s.name+' stops trading',side:0,n:1})}t=s.start-1}}
  for(const[a,z]of closedSpans(from,to)){if(a>=from&&a<=to)o.push({t:a,p:near(a-1),kind:'time',title:'Real gold closes',sub:'Nobody trades real gold for '+dur(z-a),side:0,n:1});if(z>=from&&z<=to)o.push({t:z,p:near(z),kind:'time',title:'Real gold opens',side:0,n:1})}
  for(const g of gaps)if((g.why==='connection'||g.why==='trades')&&g.to-g.from>=3000&&g.to>=from&&g.from<=to)o.push({t:g.from,p:near(g.from),kind:'data',title:g.why==='trades'?'Trades missing':'No data for '+dur(g.to-g.from),sub:g.why==='trades'?'The exchange did not send all trades.':(name||'The market')+' was not connected, or ATLAS was closed.',side:0,n:1});
  for(const a of alerts)if(a.t>=from&&a.t<=to)o.push({t:a.t,p:a.p,kind:'price',title:'Alert: '+a.n,side:0,n:1,alert:true});
  for(const c of cal)if(c.t>=from&&c.t<=to)o.push({t:c.t,p:near(c.t),kind:'time',title:c.n,sub:'Planned news',side:0,n:1});
  // New high or low of the gold hours after at least half an hour without one.
  let H=-1/0,L=1/0,th=0,tl=0;for(const m of M){if(m.h>H){if(H>-1/0&&m.t>=from&&m.t-th>=18e5)o.push({t:m.t+3e4,p:m.h,kind:'price',title:'Highest price of the last hours',sub:'Before it was '+H.toFixed(2),side:1,n:1});H=m.h;th=m.t}if(m.l<L){if(L<1/0&&m.t>=from&&m.t-tl>=18e5)o.push({t:m.t+3e4,p:m.l,kind:'price',title:'Lowest price of the last hours',sub:'Before it was '+L.toFixed(2),side:-1,n:1});L=m.l;tl=m.t}}
  return o.sort((a,b)=>b.t-a.t||b.p-a.p)}
