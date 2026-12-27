// The market in a few plain sentences, for someone who has never traded. Only measured values; every sentence disappears when its number is missing.
const f2=x=>Number.isFinite(x)?x.toFixed(2):'–',f1=x=>x.toFixed(1),oz=x=>{const a=Math.abs(x);return a>=1000?(a/1000).toFixed(1)+'k':a>=10?a.toFixed(0):a.toFixed(1)};
// i: {r: reading, exp: expected ranges|null, walls, closed: true when the text describes the last moments before the close}
export function story(i){const{r,exp,walls=[],closed=false}=i,o=[],add=(k,t,s='')=>o.push({k,t,s});if(!(r?.p>0))return o;const g=k=>(r.mtf||[]).find(x=>x.k===k&&x.ok),d5=g(5),h1=g(60),R=r.regime||{},was=closed?'was':'is';
  add('Price',`One ounce of gold ${closed?'cost':'costs'} ${f2(r.p)} dollars.`);
  // Size of the hour in words, against a usual hour of the last day.
  if(h1){const c=h1.chg,big=R.hr>0&&R.ur>0?R.hr/R.ur:NaN,w=Number.isFinite(big)?big>1.6?' That is a big move for one hour.':big<.6?' That is a small move for one hour.':' That is a normal hour.':'';add('Last hour',Math.abs(c)<.15*(R.hr||1)&&Math.abs(c)<1?`The price ended almost where it started. In between it covered ${f1(R.hr)} dollars.${w}`:`The price went ${c>0?'up':'down'} ${f2(Math.abs(c))} dollars.${w}`,Math.abs(c)<.3?'':c>0?'up':'dn')}
  if(d5&&r.thin)add('Last 5 minutes',`Almost nobody ${closed?'was trading':'is trading'}: only ${oz(d5.v)} ounces.`);
  else if(d5){const c=d5.chg,m=Math.abs(c)<.1?`The price ${closed?'did not move':'has not moved'}.`:`The price went ${c>0?'up':'down'} ${f2(Math.abs(c))} dollars.`;let s='';if(Number.isFinite(d5.dpct)){const b=Math.round(50+d5.dpct/2),a=Math.abs(d5.dpct);s=a<8?` Buyers and sellers ${closed?'were':'are'} equally strong.`:` ${d5.dpct>0?'Buyers':'Sellers'} ${closed?'were':'are'} ${a>=30?'much ':a<15?'a little ':''}stronger: of 100 ounces, ${d5.dpct>0?b+' were bought':100-b+' were sold'} in a hurry.`}add('Last 5 minutes',m+s,Math.abs(d5.dpct||0)<8?'':d5.dpct>0?'up':'dn')}
  // The nearest big order on each side.
  const near=s=>walls.filter(w=>w.side===s).sort((a,b)=>Math.abs(a.dist)-Math.abs(b.dist))[0],a=near(-1),b=near(1);if(a||b)add('Big orders waiting',[a&&`Someone wants to sell ${oz(a.q)} ounces at ${f2(a.p)}, ${f2(Math.abs(a.dist))} higher.`,b&&`Someone wants to buy ${oz(b.q)} ounces at ${f2(b.p)}, ${f2(Math.abs(b.dist))} lower.`,'The price may slow down there. They can also change their mind.'].filter(Boolean).join(' '));
  // Nearest price to watch above and below.
  const L=r.levels||[],up=L.filter(l=>l.d>.15).sort((x,y)=>x.d-y.d)[0],dn=L.filter(l=>l.d<-.15).sort((x,y)=>y.d-x.d)[0],nm=l=>{const n=l.n.split(', ')[0];return n};if(up||dn)add('Prices to watch',[up&&`Above: ${f2(up.p)} (${nm(up)}).`,dn&&`Below: ${f2(dn.p)} (${nm(dn)}).`].filter(Boolean).join(' '));
  const E=exp?.[15];if(E&&!closed)add('Next 15 minutes',`The price will probably move about ${f1(E[2])} dollars in total. Nobody knows if up or down.`);
  return o}
