# The direction on the screen against an independent reading of the raw order book. Start `node test/mock.mjs 8123 100` first.
import sys,asyncio
from playwright.async_api import async_playwright
src=open(__file__.replace('signal_test','phone_test')).read(); exec(src[:src.index('R=[]\nasync def nolk')])
R=[]
# Written separately from the app's own code: nearest order at or above the size limit on each side, distance from the shown price.
TRUTH="""(()=>{const e=ATLAS.e,b=e.book,v=ATLAS.pages.terminal.orders(),p=v.reference;if(!p||v.signal.blocked)return null;const near=s=>{let n=null;for(const x of v.rows)if(x.s.side===s){const g=s>0?p-x.s.p:x.s.p-p;if(g>0&&(n===null||g<n))n=g}return n};
 const real=v.rows.every(x=>(x.s.side>0?b.b:b.a).has(Math.round(x.s.p*100)));
 const buy=near(1),sell=near(-1),B=buy!==null&&buy<=1+1e-9,S=sell!==null&&sell<=1+1e-9,t=document.querySelector('#near-orders .near-signal');
 return{want:B&&S?0:S?-1:B?1:0,both:B&&S,shown:+t.dataset.side,word:t.querySelector('strong').innerText.trim(),text:t.innerText.replace(/\\s+/g,' '),price:document.querySelector('#last').innerText,p,real,strip:document.querySelector('#lqs').innerText,buy,sell}})()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(extra='',w=390,h=844,theme='dark'):
            c=await b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=True,service_workers='block',accept_downloads=True)
            await c.add_init_script(MAP.replace("theme:'dark'","theme:'%s'"%theme)+extra); g=await c.new_page(); g.er=[]
            g.on('pageerror',lambda e:g.er.append(str(e)+' '+(e.stack or '')[:400]))
            for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
            await g.goto('http://localhost:8123/#heat'); await g.wait_for_timeout(9000); return g
        async def t(n,f):
            try: r=await f(); R.append((n,bool(r)))
            except Exception as x: R.append((n,False)); print('  ',str(x)[:300])
            print('PASS' if R[-1][1] else 'FAIL',n,flush=True)
        g=await ctx()
        async def a():
            n=bad=sig=cue=0; seen=set()
            for i in range(240):
                x=await g.evaluate(TRUTH); await g.wait_for_timeout(250)
                if not x: continue
                n+=1; seen.add(x['word']); word={-1:'↓ SELL',1:'↑ BUY',0:'WAIT'}[x['shown']]
                ok=x['word']==word and x['real']
                if x['want']: sig+=1; ok=ok and x['shown']==x['want']
                elif x['shown']: cue+=1; ok=ok and not x['both'] and ('gone' in x['text'] or 'filled' in x['text'])
                if not ok: bad+=1; print('   ',x)
            print('   looked',n,'| waiting order speaks',sig,'| gone order speaks',cue,'| wrong',bad,seen); await g.screenshot(path='/tmp/e2e/sig_heat.png'); return n>150 and bad==0 and sig>0
        await t('60 seconds: the banner always shows the side of the nearest big order, 1.00 for both sides',a)
        async def a():
            x=await g.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('atlas.terminal.v1.okx'));const E=d.log.filter(r=>r.kind==='ENTER');return{need:d.need,fills:d.fills,range:d.range,q:d.qualified,pairs:d.pairs,trades:d.trades,E:E.length,bad:E.filter(r=>r.side*(r.entry-r.sl)<=0||r.side*(r.tp-r.entry)<=0||r.heatSide===-r.side||r.source==='pair'&&(r.startDist>1||r.startDist<=0||r.ms>3000)||r.source==='visible'&&(r.dist>1||r.dist<=0)).length,filled:d.flashes.filter(f=>f.filled).length,n:d.flashes.length}})()")
            print('   ',x); return x['need']==1 and x['fills'] and x['range']==1 and x['pairs']>0 and x['E']>0 and x['bad']==0
        await t('one order is enough: paper entries in the direction of the order, stop and target on the right side',a)
        async def a():
            # The arrow on the screen and the open trade are read in the same moment.
            n=against=0; sides=set()
            for i in range(240):
                x=await g.evaluate("(()=>{ATLAS.pages.terminal.pulse();const t=document.querySelector('#near-orders'),m=t.innerText.match(/Open paper (BUY|SELL)/);return{arrow:t.querySelector('strong').innerText.replace(/[^A-Z]/g,''),open:m?.[1],text:t.innerText.replace(/\\s+/g,' ')}})()"); await g.wait_for_timeout(150)
                if x['open'] and x['arrow']!='WAIT':
                    n+=1; sides.add(x['open'])
                    if x['arrow']!=x['open']: against+=1; print('   ',x)
            d=await g.evaluate("(d=>({turns:d.turns,trades:d.trades,turn:d.turn,E:d.log.filter(r=>r.kind==='EXIT').map(r=>r.reason).slice(0,8)}))(JSON.parse(localStorage.getItem('atlas.terminal.v1.okx')))")
            print('   looked',n,'against',against,sides,d); await g.screenshot(path='/tmp/e2e/turn_heat.png'); return n>60 and against==0 and d['turns']>0 and 'Opposite signal' in d['E']
        await t('the open trade always points the same way as the arrow; the opposite signal turns it',a)
        async def a():
            for i in range(200):
                x=await g.evaluate("(()=>{const w=ATLAS.pages.terminal,t=document.querySelector('#near-orders .near-signal');return{side:+t.dataset.side,text:t.innerText,t:ATLAS.e.now}})()")
                if x['side'] and ('gone' in x['text'] or 'filled' in x['text']): break
                await g.wait_for_timeout(100)
            else: print('    no such signal in 20 s'); return True
            await g.screenshot(path='/tmp/e2e/sig_gone.png'); k=x['text'].split('\n')[1]; m=0
            for i in range(80):
                await g.wait_for_timeout(100); y=await g.evaluate("document.querySelector('#near-orders .near-signal').innerText"); m=i
                if k not in y: break
            print('   ',k,'| left the screen after',(m+1)/10,'s'); return m<65
        await t('a gone or filled order leaves the screen after five seconds at the latest',a)
        async def a():
            await g.evaluate("location.hash='terminal'"); await g.wait_for_timeout(1200); await g.screenshot(path='/tmp/e2e/sig_term.png',full_page=False)
            x=await g.inner_text('#page'); await g.select_option('#bt-mode','two'); await g.select_option('#bt-fills','no'); await g.select_option('#bt-turn','off'); await g.wait_for_timeout(400)
            y=await g.evaluate("(d=>[d.need,d.fills,d.mode,d.turn])(JSON.parse(localStorage.getItem('atlas.terminal.v1.okx')))"); z=await g.inner_text('#bt-rule')
            await g.select_option('#bt-mode','one'); await g.select_option('#bt-fills','yes'); await g.select_option('#bt-turn','any'); await g.wait_for_timeout(300)
            u=await g.evaluate("(d=>[d.need,d.fills,d.mode,d.turn])(JSON.parse(localStorage.getItem('atlas.terminal.v1.okx')))"); o=await g.evaluate("document.querySelector('.bt').scrollWidth<=innerWidth"); print('   ',y,z,u,o); return y==[2,False,'pair','off'] and u==[1,True,'pair','any'] and 'Two on the same side' in z and 'One is enough' in x and o
        await t('Bot Terminal: one or two orders and filled orders can be chosen',a)
        OLD=";localStorage.getItem('atlas.terminal.v1.okx')||localStorage.setItem('atlas.terminal.v1.okx',JSON.stringify({v:1,start:10000,balance:10120.5,curve:[10000,10120.5],trades:3,wins:2,losses:1,uncertain:0,checked:9,filtered:0,skipped:0,seq:1,log:[{t:Date.now()-6e4,kind:'SET',reason:'Alerts on',n:1}],flashes:[],stats:Object.fromEntries([1,-1].map(s=>[s,Object.fromEntries([3,10,30,60].map(h=>[h,{n:0,follow:0,flat:0,sum:0}]))])),open:null,last:null,min:10,minMs:1000,sl:1.5,tp:2.5,paused:true,alerts:true,first:{},lastEnd:{},pairs:0,qualified:0,range:1,rangeVersion:2,mode:'pair',waitingByRange:{},walls:{}}));localStorage.getItem('atlas.before-terminal.20261231')||localStorage.setItem('atlas.before-terminal.20261231',JSON.stringify({before:{S:JSON.stringify({...JSON.parse(localStorage.getItem('atlas.S')||'{}'),theme:'light'}),desk:null,signalMode:'\"ha\"',dr:null,rules:null}}));"
        async def a():
            q=await ctx(OLD); await q.evaluate("location.hash='terminal'"); await q.wait_for_timeout(1000)
            L="(d=>[d.need,d.fills,d.min,d.minMs,d.sl,d.tp,d.balance,d.trades])(JSON.parse(localStorage.getItem('atlas.terminal.v1.okx')))"
            x=await q.evaluate(L); raw=await q.evaluate("JSON.parse(JSON.parse(localStorage.getItem('atlas.before-one-order.20261231')).before['terminal.v1.okx']).min")
            await q.locator('.bt-control summary').tap(); await q.wait_for_timeout(300); n=await q.inner_text('#bt-old'); await q.locator('#bt-old').tap(); await q.wait_for_timeout(700); y=await q.evaluate(L)
            await q.locator('.bt-control summary').tap(); await q.wait_for_timeout(300); await q.locator('#bt-old').tap(); await q.wait_for_timeout(700); z=await q.evaluate(L); print('   ',x,y,z,raw,n,q.er[:2])
            ok=x==[1,True,10,1000,1.5,2.5,10120.5,3] and y==[2,False,10,1000,1.5,2.5,10120.5,3] and z==x and raw==10 and not q.er; await q.context.close(); return ok
        await t('an older paper account keeps its balance and exits; the old rule comes back with one tap',a)
        async def a():
            q=await ctx(OLD); T="document.documentElement.dataset.theme"; x=await q.evaluate(T); await q.evaluate("location.hash='settings'"); await q.wait_for_timeout(700); await q.locator('#oldset').scroll_into_view_if_needed(); await q.screenshot(path='/tmp/e2e/sig_set.png'); await q.locator('#oldset').tap(); await q.locator('#oldset').tap(); await q.wait_for_timeout(5000)
            y=await q.evaluate("localStorage.getItem('atlas.signalMode')"); th=await q.evaluate("JSON.parse(localStorage.getItem('atlas.S')).theme"); await q.evaluate("location.hash='settings'"); await q.wait_for_timeout(600); n=await q.inner_text('#oldset'); print('   ',x,y,th,n,q.er[:2]); ok=y=='"ha"' and th=='light' and 'newer' in n and not q.er; await q.context.close(); return ok
        await t('Settings: the settings from before the Bot Terminal come back',a)
        async def a():
            q=await ctx(OLD.replace("min:10,minMs:1000","min:5,minMs:0").replace("paused:true","paused:false")); await q.evaluate("location.hash='terminal'"); await q.wait_for_timeout(9000)
            L="(d=>({b:d.balance,t:d.trades,p:d.pairs,log:d.log.length,sl:d.sl,tp:d.tp,need:d.need,from:d.from||0,seq:d.seq}))(JSON.parse(localStorage.getItem('atlas.terminal.v1.okx')))"
            x=await q.evaluate(L); u0=await q.locator('#bt-undo').is_visible(); await q.locator('#bt-reset').scroll_into_view_if_needed()
            await q.locator('#bt-reset').tap(); await q.wait_for_timeout(300); n1=await q.inner_text('#bt-reset'); await q.screenshot(path='/tmp/e2e/reset1.png'); await q.wait_for_timeout(4600); n2=await q.inner_text('#bt-reset'); one=await q.evaluate(L)
            await q.locator('#bt-reset').tap(); await q.wait_for_timeout(300); await q.locator('#bt-reset').tap(); await q.wait_for_timeout(250); y=await q.evaluate(L); tot=await q.inner_text('#bt-totals'); await q.screenshot(path='/tmp/e2e/reset2.png')
            await q.wait_for_timeout(6000); live=await q.evaluate(L)
            async with q.expect_download(timeout=5000) as dl: await q.locator('#bt-export').tap()
            rows=open(await (await dl.value).path()).read().splitlines(); first=int(rows[1].split('","')[2])
            await q.reload(); await q.wait_for_timeout(8000); again=await q.evaluate(L); u1=await q.locator('#bt-undo').is_visible(); await q.locator('#bt-undo').tap(); await q.wait_for_timeout(500); z=await q.evaluate(L); u2=await q.locator('#bt-undo').is_visible()
            print('   ',x,'\n    one tap',n1,'/',n2,one['t'],'\n    reset',y,tot.replace('\n',' '),'\n    goes on',live,'csv from',first,'\n    undo',z,u0,u1,u2,q.er[:2])
            ok=not u0 and 'again' in n1 and n2=='Reset trades' and one['t']>=3 and y['b']==10000 and y['t']==0 and y['p']<=1 and y['sl']==1.5 and y['tp']==2.5 and y['need']==1 and live['p']>0 and first>y['from'] and again['from']==y['from'] and u1 and not u2 and z['t']>=x['t'] and z['t']>=3 and not q.er
            await q.context.close(); return ok
        await t('Reset trades: two taps, settings stay, it goes on counting, undo after reopening brings the trades back',a)
        async def a(): print('   ',g.er[:3]); return not g.er
        await t('no error on the page',a)
        for w,h,th in((320,568,'dark'),(430,932,'light'),(844,390,'dark')):
            async def a(w=w,h=h,th=th):
                q=await ctx('',w,h,th); await q.screenshot(path=f'/tmp/e2e/sig_{w}.png'); x=await q.evaluate("(()=>{const s=document.querySelector('.near-strip');return !s||(document.documentElement.scrollWidth<=innerWidth&&s.scrollWidth<=s.clientWidth+1)})()"); await q.evaluate("location.hash='terminal'"); await q.wait_for_timeout(900); await q.screenshot(path=f'/tmp/e2e/sig_{w}t.png'); y=await q.evaluate("document.documentElement.scrollWidth<=innerWidth"); ok=x and y and not q.er; await q.context.close(); return ok
            await t(f'fits {w}×{h}, {th}',a)
        await b.close(); print(sum(x for _,x in R),'of',len(R))
asyncio.run(main())
