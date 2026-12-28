// Plain explanations: one line on top of every page, a longer one behind it, and a list of words. Written for someone who has never traded.
// line: always visible. rows: [what you see, what it means]. tip: what to keep in mind.
const HELP={
 live:{line:'Every bubble is a real trade. Green: somebody bought. Red: somebody sold.',rows:[
  ['The big number on top','What one ounce of gold costs right now, in dollars. An ounce is about 31 grams.'],
  ['Bubbles','Gold that changed hands. A bigger bubble is more gold. Green: the buyer was in a hurry. Red: the seller was in a hurry.'],
  ['Bright stripes','Orders that are waiting. Somebody says “I will buy (or sell) at this price”. Brighter means bigger.'],
  ['Small green and red bars','Bought minus sold. Green up: more was bought. Red down: more was sold.'],
  ['Blue line','All those bars added up, like the score in a game. Going up: buyers are winning. Going down: sellers are winning.'],
  ['Dashed lines','Prices that many people watch, for example the highest price of yesterday.'],
  ['Diamonds','Something unusual happened there. Tap one to read what.'],
  ['ONLY SELL or ONLY BUY','The side that most reasons of the last 30 minutes point to. If you trade, stay on this side. NO SIDE means: do not enter.'],
  ['✓ and ✗','✓ is a reason for this side, ✗ is a reason against it, ! is a big order in the way. Reasons that do not count are not shown.'],
  ['The yellow line','How often this was right before. As long as it is close to 50 of 100, it is like a coin.'],
  ['Text below it','The same story in words.']],
  tip:'Every trade has a buyer and a seller. “Bought” here means the buyer did not want to wait and paid the price right away.'},
 heat:{line:'Only big orders that are still waiting. Deleted ones disappear by themselves.',rows:[
  ['Red line above the price','Somebody wants to sell a lot of gold there. The price often slows down or turns around there.'],
  ['Green line below the price','Somebody wants to buy a lot of gold there. The price often stops falling there for a moment.'],
  ['“Sell 80 oz, 12 min”','How much is waiting, and for how long. An order that has waited long is more serious than a new one.'],
  ['The line is gone','The order was used up, or its owner took it away. You do not need it any more.'],
  ['Dotted part','The app was closed then. The same order was there before and after, so it is most likely still the same one.'],
  ['From left to right','Time. The right side is now. The white line is the price.'],
  ['Show all','Shows every waiting order, also the small and the deleted ones.']],
  tip:'A waiting order is not a promise. The owner can take it away at any moment, also just before the price gets there.'},
 foot:{line:'Each box: how much was sold (left) and bought (right) at that price.',rows:[
  ['One column','One minute, or the time you choose at the top left.'],['One box','One price. The left number was sold, the right number was bought, in ounces.'],
  ['Bold red or green number','That side was at least three times stronger there.'],['Darker blue box','More gold was traded there.'],['Gold frame','The price with the most trading in that column.'],
  ['Number under the column','Bought minus sold for the whole column.']],
  tip:'The thin candle on the left of a column shows where the price started and ended. Green: it went up. Red: it went down.'},
 dom:{line:'The waiting line. Green wants to buy, red wants to sell.',rows:[
  ['The yellow price','The price of the last trade.'],['Want to buy','Ounces that people want to buy at that price. They hope it gets cheaper.'],['Want to sell','Ounces that people want to sell at that price. They hope it gets more expensive.'],
  ['Just sold, just bought','What was really traded there in the last minute.'],['Longer bar','A bigger order.'],['Tap a price','See more about it, or get an alert there.']],
  tip:'More green than red does not mean that the price goes up. Orders can disappear in a second.'},
 'ask:now':{line:'Simple questions about gold, answered from real numbers. Tap an answer to see why.',rows:[
  ['Big text on top','The short answer to “what is going on?”'],['Green and red bar','Buyers against sellers in the last 5 minutes.'],['“A guess”','I cannot measure this directly. It may be wrong.'],['How far does it usually move next?','The usual distance in dollars. It never says up or down.']],
  tip:'This tells you what is happening now. Nobody can know what happens next.'},
 'ask:scen':{line:'The price can go up, stay, or go down. Here is what speaks for each one.',rows:[
  ['yes / no','How many things speak for it and against it right now.'],['It gets more likely if…','Things to watch for. A green tick means it is already true.'],['The idea is wrong if…','When this happens, forget the idea.'],['Similar moments','I looked at the last 30 days and counted what happened when it looked like now.']],
  tip:'All three can happen at any time. More “yes” is not a promise.'},
 'ask:line':{line:'Everything unusual that happened, newest first. Tap one to see it on the chart.',rows:[
  ['Green diamond','It speaks for higher prices.'],['Red diamond','It speaks for lower prices.'],['Empty diamond','It is a guess, not a measurement.'],['Gold diamond','News, clock times and other things without a side.'],['×2','It happened two times close together.']],
  tip:'In my tests these signals did not tell where the price goes. Use them to understand what happened.'},
 'ask:det':{line:'All the details. The signs that point up and down, and a place to ask questions.',rows:[],tip:'Signs only describe this moment.'},
 profile:{line:'Long bars show the prices where most gold was traded.',rows:[
  ['Bars on the right','One bar for each price. Longer means more gold was traded there.'],['Busiest price','The price with the most trading of all.'],['Busy zone','The area that holds about 70% of all trading. Most people found these prices fair.'],['Outside the zone','Prices where little was traded. The price often moves faster there.']],
  tip:'Choose the time at the top, for example only today or only London.'},
 radar:{line:'Every number I measure. Tap a row to read what it means.',rows:[],tip:'You do not need this page. The Now page says the same in words.'},
 intel:{line:'When is the next big news, and what does gold cost on other exchanges?',rows:[],tip:'Around big news the price can jump within one second. Many people wait until it is over.'},
 replay:{line:'Watch a past day as if it was live, and practise. No real money.',rows:[['Pick a day and press Start','Real old trades play like a film.'],['Buy and Sell','Only practice trades.'],['At the end','I tell you what you did well and what to watch out for.']],tip:'You cannot see the future in it. It is the same as it was that day.'},
 scores:{line:'I tested every signal on real past trades. This is the honest result.',rows:[['Right','How often the price went the way the signal said, after 15 minutes. Guessing gives about 50%.'],['Average $','What you would have won or lost for each ounce, on average.'],['Next minute','1.20× means: after this signal the price moved 20% more than usual, up or down.']],tip:'A signal that is right half of the time is like throwing a coin.'},
 lab:{line:'Do you have an idea, like “buy after a busy minute”? Test it on past prices.',rows:[['1. Load past prices','More days are better.'],['2. Pick an idea and press Test','I pretend to trade it every time it happened.'],['3. Read the result','Look at “Later days”. An idea that only worked in the earlier days was luck.']],tip:'Good results in the past do not promise anything.'},
 evlab:{line:'Test the signals on a day you choose.',rows:[],tip:'Use many days. One day proves nothing.'},
 journal:{line:'Write down your trades and thoughts. Later you see what works for you.',rows:[],tip:'Write why you made a trade before you know how it ends.'},
 risk:{line:'Before you trade: how much can I lose, and how big may the trade be?',rows:[['Lot','A size. One lot is 100 ounces. When gold moves 1 dollar, one lot wins or loses 100 dollars.'],['Stop','The point where you give up and close the trade, so that a loss stays small.'],['Leverage','Trading with borrowed money. It makes wins and losses bigger.'],['Money blocked','What your broker puts aside while the trade is open.']],tip:'Most people who trade gold for a short time lose money. Only use money you can lose.'},
 alerts:{line:'I can make a sound when something happens, so you do not have to watch.',rows:[['Easiest','Tap “New alert”, choose “Price rises to”, write a price, save.'],['Ready to use','Four alerts that are already made.'],['Test it on past trades','See how often it would have called you.']],tip:'An alert says “look now”. It never says buy or sell.'},
 results:{line:'The honest answer, with every number. No rule may say BUY or SELL before it proves itself here.',rows:[['Old days','The days on which I searched for ideas. These numbers always look too good.'],['New days','Days that no test had ever seen. This is the exam.'],['Live','Practice trades with the real prices of the moment. No real money.'],['proof / no proof','Proof means: it earned money in the exam, and clearly more than luck.'],['Deepest fall on the way','The biggest loss from a top to a bottom, when all trades are added up.']],tip:'A coin is also right half of the time. Only look at what is left after costs.'},
 recorder:{line:'A small helper on your laptop. It saves the gold market while your phone sleeps.',rows:[],tip:'The laptop must be on and awake.'},
 health:{line:'Can you trust the numbers right now? This page tells you.',rows:[],tip:'If the dot at the top right is not green, the numbers may be old.'}};
// [word in this app, word that traders use, meaning]
const WORDS=[['Ounce (oz)','','A weight for gold, about 31 grams.'],['Buyer in a hurry','aggressive buyer','He does not wait for a better price. He buys now. The same goes for a seller.'],['Waiting order','limit order, liquidity','“I will buy or sell, but only at this price.” It waits until the price comes, or until its owner takes it away.'],['Waiting line','order book','All waiting orders together.'],['Buy price and sell price','bid and ask','You can sell at one and buy at the other. Buying is always a little more expensive.'],['Gap','spread','The difference between the buy price and the sell price. You pay it with every trade.'],['Bought minus sold','delta','How much more was bought in a hurry than sold in a hurry.'],['Running score','CVD','All “bought minus sold” added up during the day.'],['Heatmap','','A map of the waiting orders. Bright means big.'],['Footprint','','Shows for every price how much was bought and sold there.'],['Busiest price','point of control, POC','The price where most gold was traded.'],['Busy zone','value area','The prices that hold about 70% of the trading.'],['Average price of the day','VWAP','What people paid on average today.'],['Break out','breakout','The price goes past a price that held it before.'],['Price stuck','absorption','Many buy, but the price does not rise, because someone sells to all of them. Or the other way round.'],['Fast jump','sweep','A trade so big or fast that it runs through several prices at once.'],['Few orders waiting','liquidity vacuum','Little is in the way, so the price can move fast.'],['Hidden order','iceberg','A big order that only shows a small part. Nobody can really see it.'],['Price and score disagree','divergence','The price goes one way, the buyers or sellers go the other way.'],['Jumpy','volatile','The price moves a lot in a short time.'],['Stop','stop loss','A price where a losing trade closes by itself.'],['Lot','','The size of a trade. One lot of gold is 100 ounces.'],['Leverage','','Trading with borrowed money. It makes wins and losses bigger.'],['Exchange','','A place where people trade. This app shows OKX, Binance, Bybit or Hyperliquid.'],['Real gold','spot and COMEX','The big gold markets. They close at the weekend and one hour every night.'],['Contract without an end date','perpetual future','What is traded on these exchanges. Its price follows gold, but it is not a gold bar.'],['Asia, London, New York','sessions','The three parts of the day. Most trading happens when London and New York are awake.'],['Signal','','I noticed something unusual. It is not advice to buy or sell.'],['A guess','inferred','I cannot measure it directly, so it can be wrong.'],['Luck','','If guessing gives the same result, the signal is worth nothing.']];
export const helpGlue=(app,{$,esc})=>{
const strip=k=>`<button class="hp" data-help="${k}"><span>${HELP[k].line}</span><u>${HELP[k].rows.length?'How to read this':'More'} ›</u></button>`;
app.helpSheet=k=>{const h=HELP[k];if(!h)return;app.sheet(`<h1>How to read this page</h1><p>${h.line}</p>${h.rows.length?`<dl class="hl">${h.rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`:''}<p class="note">${h.tip}</p><div class="row"><button class="btn p" id="hk">Got it</button><button class="btn" id="hw">Word list</button></div>`,s=>{$('#hk',s).onclick=()=>app.close();$('#hw',s).onclick=()=>{app.close();app.go('words')}})};
// Puts the line on a page. Chart pages get it above the chart, the live page under it, all others under the title.
app.helpIn=k=>{if(!HELP[k])return;const p=$('#page');if(!p||app.foc||app.rp||$('.hp',p))return;const h=strip(k);
  if(k==='live'){const f=$('.mods>[data-mod=scalp]:first-child',p);f?f.insertAdjacentHTML('afterend',h):$('.mods',p)?.insertAdjacentHTML('afterbegin',h)}
  else if(k==='heat'||k==='foot'){const c=$('.cw',p);if(!c)return;p.insertAdjacentHTML('afterbegin',h);c.style.height=`calc(100% - ${k==='heat'?50:52}px - ${$('.hp',p).offsetHeight}px)`}
  else if(k==='dom')p.insertAdjacentHTML('afterbegin',h);else if(k==='profile')$('#pi',p)?.insertAdjacentHTML('beforebegin',h);
  else if(k.startsWith('ask:'))$('#nt',p)?.insertAdjacentHTML('afterend',h);
  else{const t=$('.wrap .seg',p)||$('.wrap h1',p);t?.insertAdjacentHTML('afterend',h)}
  const b=$('.hp',p);if(b)b.onclick=e=>{e.stopPropagation();app.helpSheet(k)}};
for(const k in app.pages){const g=app.pages[k],f=g.show;if(!HELP[k]||!f)continue;g.show=function(...a){const r=f.apply(this,a);app.helpIn(k);return r}}
app.pages.words={show(){$('#page').innerHTML=`<div class="wrap"><h1>Word list</h1><p>What the words in this app mean. The small word is what traders say.</p><input id="wq" type="search" placeholder="Search a word" autocomplete="off"><dl class="hl" id="wl"></dl></div>`;const d=()=>{const q=$('#wq').value.trim().toLowerCase(),L=WORDS.filter(w=>!q||w.join(' ').toLowerCase().includes(q));$('#wl').innerHTML=L.map(([a,t,m])=>`<div><dt>${a}${t?` <small>${t}</small>`:''}</dt><dd>${m}</dd></div>`).join('')||`<p class="dim">No word like “${esc(q)}”.</p>`};$('#wq').oninput=d;d()}};
app.HELP=HELP;app.WORDS=WORDS};
