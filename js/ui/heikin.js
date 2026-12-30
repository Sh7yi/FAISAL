import {HIGH,LOW,WINDOW,lineAt} from '../core/heikin.js';
const last=a=>a.at(-1),px=n=>n.toFixed(2);
export const modes={both:'Both',ha:'Heikin Ashi',six:'Six screens'};
export const selector=`<div class="ha-modes" role="group" aria-label="Signal strategy">${Object.entries(modes).map(([k,v])=>
  `<button type="button" data-strategy="${k}">${v}</button>`).join('')}</div>`;

export function stageName(s){
  if(s.cancelled)return 'Setup closed';
  if(s.stage===6)return '2m line broken';
  if(s.stage===5)return 'Watching 2m line';
  if(s.stage===4)return '2m pullback';
  if(s.stage===3)return '15m line broken';
  if(s.line)return 'Watching 15m line';
  return `${s.bos.length}/2 structure breaks`;
}

function chart(s,slow,tm){
  const all=slow?s.upper:s.lower,tf=slow?HIGH:LOW;
  const line=slow?s.line:s.fast,at=slow?s.breakAt:s.trigger;
  const title=slow?'15m · Structure':'2m · Pullback';
  const head=`<div class="ha-chart"><b>${title}</b>`;
  if(!all.length)return head+'<p>No complete bars yet.</p></div>';
  const start=slow?Math.min(s.bos[0]?.from??Infinity,line?.a.t??Infinity):s.breakAt;
  const cut=Number.isFinite(start)?Math.max(0,all.findIndex(b=>b.t>=start)-3):all.length;
  const B=all.slice(Math.min(cut,Math.max(0,all.length-(slow||!s.breakAt?30:14))));
  const n=B.length,dx=298/n,w=Math.min(8,dx*.62);
  const X=t=>((t-B[0].t)/tf+.5)*dx+2;
  const through=at?at-tf:last(B).t;
  const high=Math.max(...B.map(b=>b.h),line?lineAt(line,through):-Infinity);
  const low=Math.min(...B.map(b=>b.l),line?lineAt(line,through):Infinity);
  const Y=p=>18+114*(high-p)/Math.max(.01,high-low);
  let paths=[high,(high+low)/2,low].map(v=>`<path d="M0 ${Y(v)}H302" stroke="var(--line)"/><text x="359" y="${Y(v)+4}" text-anchor="end">${px(v)}</text>`).join('');
  for(const b of B){
    const x=X(b.t),col=b.c>=b.o?'var(--up)':'var(--dn)';
    paths+=`<path d="M${x} ${Y(b.h)}V${Y(b.l)}" stroke="${col}"/><rect x="${x-w/2}" y="${Y(Math.max(b.o,b.c))}" width="${w}" height="${Math.max(1,Math.abs(Y(b.c)-Y(b.o)))}" fill="${col}"/>`;
  }
  if(slow)s.bos.forEach((v,i)=>{
    const x=X(v.from),y=Y(v.p);
    paths+=`<path d="M${x} ${y}H${X(v.t)}" stroke="var(--blue)" stroke-dasharray="3 2"/>
      <text style="fill:var(--blue)" x="${x}" y="${y+(v.side>0?-5:13)}">BOS ${i+1}</text>`;
  });
  if(!slow&&s.breakAt&&s.breakAt>=B[0].t&&s.breakAt<=last(B).t+tf){
    const x=X(s.breakAt)-dx/2;
    paths+=`<path d="M${x} 11V140" stroke="var(--blue)" stroke-dasharray="4 3"/>`;
  }
  if(line){
    const {a,b}=line;
    paths+=`<path d="M${X(a.t)} ${Y(a.p)}L${X(through)} ${Y(lineAt(line,through))}" stroke="var(--gold)" stroke-width="2" fill="none"/>`;
    for(const p of [a,b])paths+=`<circle cx="${X(p.t)}" cy="${Y(p.p)}" r="3" fill="var(--gold)"/>`;
    const cross=at&&B.find(b=>b.t===through);
    if(cross)paths+=`<circle cx="${X(through)}" cy="${Y(cross.c)}" r="5" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
  }
  const cap=at?`Broke at ${tm(at)} · line ${px(lineAt(line,through))}`:
    line?`Line at last bar · ${px(lineAt(line,through))}`:slow?'Two structure breaks required':s.breakAt?'Waiting for pullback anchors':'Starts after the 15m break';
  return head+`<svg role="img" aria-label="${title} Heikin Ashi candles" viewBox="0 0 360 159">${paths}
    <text x="1" y="155">${tm(B[0].t)}</text><text x="301" y="155" text-anchor="end">${tm(last(B).t+tf)}</text></svg>
    <span>${cap}</span></div>`;
}

export function heikinDetails(s,app){
  const tm=t=>app.tm(t);
  const steps=['BOS 1','BOS 2','15m break','Pullback','2m line','2m break'];
  const times=[...Array.from({length:2},(_,i)=>s.bos[i]?s.bos[i].t+HIGH:0),s.breakAt,s.first+LOW,s.fast?.known+LOW,s.trigger];
  const status=s.cancelled?s.reason:s.stage===6?'2m break recorded at '+tm(s.trigger)+'.':
    s.reason+(s.breakAt?' Window ends at '+tm(s.breakAt+WINDOW)+'.':'');
  return `<div class="ha-guide">
    <b>Heikin Ashi · 15m → 2m</b><p>${status}</p>
    <div class="ha-steps">${steps.map((name,i)=>`<div class="${s.stage>i?'done':s.stage===i&&!s.cancelled?'next':''}">${name}<span>${s.stage>i?tm(times[i]):'—'}</span></div>`).join('')}</div>
    <div class="ha-pair">${chart(s,true,tm)}${chart(s,false,tm)}</div>
    <p>Blue marks structure breaks (BOS) and the start of the pullback window. Gold connects confirmed swings. The ring marks the candle that closed through the line.</p>
    <p>For a sell, two 15m closes break successive swing highs. A close below rising support starts a 90-minute watch. After an upward pullback, a 2m close below its own rising line completes the setup. Buys reverse those steps. Swings need two later bars on 15m and one on 2m.</p>
    <p>Only complete candles count. The 2m chart starts checking after the 15m close. The first qualifying exchange price sets entry. SL sits beyond the pullback with at least 1.25× the ordinary 2m average range. TP aims for 2× risk. Nearby 15m zones and key levels can reduce that to 1.5× or block the setup. The signal expires by the next 2m close.</p>
    <p>Times use ${app.tzn()}. These charts show price patterns. Only the card above reports a current paper setup.</p>
  </div>`;
}
