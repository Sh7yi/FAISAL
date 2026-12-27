# End-to-end phone test. Start `node test/mock.mjs 8123 100` first. Prices come from the TEST-ONLY exchange, never the live app.
import sys,asyncio,json,time
from playwright.async_api import async_playwright
SHOT=[]; W,HH=(int(x) for x in ('390x844' ).split('x')); WAIT=8; V='okx'; TH='dark'
MAP="""(()=>{const O=WebSocket;const m=u=>u.includes('ws.okx')?'ws://localhost:8123/okx':u.includes('bybit')?'ws://localhost:8123/byb':u.includes('hyperliquid')?'ws://localhost:8123/hl':u.includes('ws-fapi')?'ws://localhost:8123/bin-api':u.includes('/public/')?'ws://localhost:8123/bin-p':u.includes('/market/')?'ws://localhost:8123/bin-m':u;window.WebSocket=class extends O{constructor(u){super(m(u))}};if(!localStorage.getItem('atlas.S'))localStorage.setItem('atlas.S',JSON.stringify({venue:'%s',theme:'%s',back:30,weekend:(window.__wk||'show')}))})()"""%(V,TH)
async def rest(route):
    u=route.request.url
    import urllib.parse as up,random
    q=dict(up.parse_qsl(up.urlparse(u).query)); H={'access-control-allow-origin':'*','content-type':'application/json'}
    if 'history-candles' in u or 'candles' in u:
        st={'1m':60000,'5m':300000,'1H':3600000,'1Dutc':86400000}[q['bar']]; b=int(q.get('before',0)); a=int(q.get('after',time.time()*1000)); n=int(q.get('limit',100)); o=[]
        t=((a-1)//st)*st
        while t>b and len(o)<n:
            r=random.Random(t//st); w=lambda k:3647+6*__import__('math').sin(k/st/97)+2*__import__('math').sin(k/st/13); op,c=w(t),w(t+st); v=int(r.random()*9e5*(st/60000)**.7)
            o.append([str(t),f'{op:.1f}',f'{max(op,c)+r.random()*1.5:.1f}',f'{min(op,c)-r.random()*1.5:.1f}',f'{c:.1f}',str(v),str(v/1000),'0','1']); t-=st
        return await route.fulfill(status=200,headers=H,body=json.dumps({'code':'0','data':o}))
    if 'history-trades' in u:
        TS=lambda i:1798000000000+i*700
        i=((int(q['after'])-1-1798000000000)//700) if q['type']=='2' else int(q['after'])-1; o=[]
        import math
        for k in range(i,i-100,-1):
            r=random.Random(k); o.append({'instId':'XAU-USDT-SWAP','tradeId':str(k),'px':f"{3647+6*math.sin(TS(k)/60000/97)+2*math.sin(TS(k)/60000/13)+r.choice([-.1,0,.1]):.1f}",'sz':str(int(math.exp(r.gauss(0,1.1))*900)+1),'side':'buy' if r.random()<.5 else 'sell','ts':str(TS(k))})
        return await route.fulfill(status=200,headers=H,body=json.dumps({'code':'0','data':o}))
    if 'gold-api' in u: return await route.fulfill(status=200,headers=H,body=json.dumps({'price':3646.2,'updatedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}))
    if 'tickers' in u: return await route.fulfill(status=200,headers=H,body=json.dumps({'retCode':0,'time':time.time()*1000,'result':{'list':[{'lastPrice':'3647.1','bid1Price':'3647.1','ask1Price':'3647.2','indexPrice':'3646','openInterest':'1','volume24h':'28000','fundingRate':'0'}]}}))
    if 'market/ticker' in u: return await route.fulfill(status=200,headers=H,body=json.dumps({'code':'0','data':[{'last':'3647.1','bidPx':'3647','askPx':'3647.1','volCcy24h':'62000','ts':'1'}]}))
    return await route.abort()

R=[]
async def nolk(g): return await g.evaluate("(ATLAS.sheet('<p>x</p>'),(r=>(ATLAS.close(),r))(!document.querySelector('#sheet').onclick))")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(w=390,h=844,venue='okx',theme='dark',extra=''):
            c=await b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=True,service_workers='block',accept_downloads=True)
            await c.add_init_script(MAP.replace("venue:'okx'","venue:'%s'"%venue).replace("theme:'dark'","theme:'%s'"%theme)+extra); g=await c.new_page(); g.er=[]
            g.on('pageerror',lambda e:g.er.append(str(e)+' '+(e.stack or '')[:400]))
            for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
            await g.goto('http://localhost:8123/'); await g.wait_for_timeout(7000); return g
        async def go(g,h): await g.evaluate("p=>{location.hash=p}",h); await g.wait_for_timeout(700)
        async def t(n,f):
            try: r=await f(); R.append((n,bool(r),'' if r else 'false'))
            except Exception as x: R.append((n,False,str(x)[:220]))
            print('PASS' if R[-1][1] else 'FAIL',n,R[-1][2],flush=True)
        g=await ctx(); shot=lambda n:g.screenshot(path=f'/tmp/e2e/{n}.png')
        async def a():
            return await g.evaluate("ATLAS.fs==='live'&&ATLAS.e.book.ready&&ATLAS.e.trades.length>50")
        await t('live feed joins',a)
        async def a():
            st=[]
            for n in('Waiting orders','Trades as bubbles','Price bars','Footprint: who traded','Busy prices'):
                x=g.get_by_role('button',name=n,exact=True).first; k=await g.evaluate('JSON.stringify(ATLAS.ch.S?.L||ATLAS.S.L||{})'); await x.tap(); await g.wait_for_timeout(250); st.append(k!=await g.evaluate('JSON.stringify(ATLAS.ch.S?.L||ATLAS.S.L||{})')); await x.tap(); await g.wait_for_timeout(150)
            print('  layer switches',st); return all(st)
        await t('layer buttons switch layers on and off',a)
        async def ok(): return await g.evaluate("(()=>{const s=document.querySelector('#sheet');return !s.hidden&&s.scrollWidth<=s.clientWidth+1&&s.innerText.length>20})()")
        for n in('▾','Helper lines','Draw','ws','layers','look','det'):
            async def a(n=n):
                if n in('ws','layers','look','det'): await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(250); await g.locator(f'[data-m2={n}]').tap()
                else: await g.locator('.cw').get_by_role('button',name=n,exact=(n!='▾')).first.tap()
                await g.wait_for_timeout(350); v=await ok(); await shot('sheet_'+('tf' if n=='▾' else n)); await g.locator('#shade').tap(position=dict(x=20,y=20)); await g.wait_for_timeout(200); return v
            await t('sheet '+n,a)
        async def a():
            ids=await g.evaluate("(async()=>{const o=[];document.querySelector('[data-a=menu]').click();await 0;document.querySelector('[data-m2=ws]').click();for(const b of document.querySelectorAll('[data-w]'))o.push(b.dataset.w);ATLAS.close();return o})()"); bad=[]
            for w in ids:
                await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(150); await g.locator('[data-m2=ws]').tap(); await g.wait_for_timeout(150); await g.locator(f'[data-w="{w}"]').tap(); await g.wait_for_timeout(900); x=await g.inner_text('#page'); c=await g.evaluate("ATLAS.S.ws"); f=await g.evaluate("document.querySelector('#page').scrollWidth-document.querySelector('#page').clientWidth")
                if c!=w or f>1 or any(q in x for q in('NaN','undefined','Infinity')): bad.append(w)
                await shot('ws_'+w)
            print('  ',len(ids),'workspaces',bad); return len(ids)>=10 and not bad
        await t('every workspace opens cleanly',a)
        async def a():
            await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(150); await g.locator('[data-m2=ws]').tap(); await g.wait_for_timeout(150); await g.locator('[data-w="scalp"]').tap(); await g.wait_for_timeout(500); await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(150); await g.locator('[data-m2=ws]').tap(); m0=await g.evaluate('ATLAS.S.mods.join()'); await g.locator('[data-dn="brief"]').tap(); await g.wait_for_timeout(200); m1=await g.evaluate('ATLAS.S.mods.join()'); await g.fill('#wn','Mine'); await g.locator('#wsv').tap(); await g.wait_for_timeout(200); k=await g.evaluate("ATLAS.S.ws+Object.keys(ATLAS.S.wsSaved).join()"); await g.locator('#wdl').tap(); await g.wait_for_timeout(200); k2=await g.evaluate("Object.keys(ATLAS.S.wsSaved).length"); await g.evaluate('ATLAS.close()'); return m0!=m1 and 'uMine' in k and k2==0
        await t('panels move, own workspace saves and deletes',a)
        async def a():
            v0=await g.evaluate('JSON.stringify([ATLAS.ch.v.mpp,ATLAS.ch.v.ppp])'); c=g.locator('.cbox canvas').first; bx=await c.bounding_box(); cdp=await g.context.new_cdp_session(g); X=bx['x']+180;Y=bx['y']+150
            T=lambda ty,pts:cdp.send('Input.dispatchTouchEvent',dict(type=ty,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(pts)]))
            await T('touchStart',[(X-30,Y),(X+30,Y)])
            for k in range(1,9): await T('touchMove',[(X-30-k*8,Y),(X+30+k*8,Y)])
            await T('touchEnd',[]); await g.wait_for_timeout(300); v1=await g.evaluate('JSON.stringify([ATLAS.ch.v.mpp,ATLAS.ch.v.ppp])'); r0=await g.evaluate('ATLAS.ch.v.right??0')
            await T('touchStart',[(X,Y)]); 
            for k in range(1,9): await T('touchMove',[(X+k*12,Y)])
            await T('touchEnd',[]); await g.wait_for_timeout(300); r1=await g.evaluate('ATLAS.ch.v.right??0'); print('  zoom',v0,v1,'pan',r0,r1); return v0!=v1 and r0!=r1
        await t('pinch zooms and one finger pans',a)
        async def a():
            await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(250)
            async with g.expect_download(timeout=5000) as d: await g.locator('[data-m2=shot]').tap()
            return (await d.value).suggested_filename.endswith('.png')
        await t('chart snapshot saves a picture',a)
        async def a():
            await go(g,'alerts'); await g.locator('#na').tap(); await g.wait_for_timeout(300); p0=await g.evaluate('ATLAS.e.last.p'); await g.select_option('#sheet [data-j="0"]','big'); await g.wait_for_timeout(200); await g.fill('#sheet [data-v="0"]','0.001'); await shot('alert_edit'); await g.locator('#sheet #sv').tap(); await g.wait_for_timeout(3500); await go(g,'alerts'); await shot('alerts'); n=await g.evaluate('ATLAS.alog.length'); await g.wait_for_timeout(3000); m=await g.evaluate('ATLAS.alog.length'); print('  fired',n,'then',m); return n==1 and m==1
        await t('alert fires once and respects its waiting time',a)
        async def a():
            await g.evaluate("ATLAS.alog.length=0;ATLAS.rules.length=0;ATLAS.rules.push({c:[{k:'big',v:.001},{k:'priceUp',v:99999}],cool:1,on:true,tone:'low',last:0})"); await g.wait_for_timeout(3500); return await g.evaluate('ATLAS.alog.length')==0
        await t('combined alert stays silent when one part is false',a)
        async def a():
            await go(g,'replay'); await g.select_option('#rl','15'); await g.locator('#rg').tap(); await g.wait_for_function('!!ATLAS.rp',timeout=60000); await g.wait_for_timeout(500); s0=await g.evaluate('({t:ATLAS.rp.t,i:ATLAS.rp.i,mx:ATLAS.rp.e.trades.last?.t||0})'); await g.select_option('#sp','60'); await g.locator('#pl').tap(); await g.wait_for_timeout(3000); s1=await g.evaluate('({t:ATLAS.rp.t,i:ATLAS.rp.i,mx:ATLAS.rp.e.trades.last?.t||0,n:ATLAS.rp.e.trades.length})'); await shot('replay'); print('  ',s0,s1); return s1['t']>s0['t'] and s1['mx']<=s1['t'] and s1['i']>s0['i']
        await t('replay plays real order and never shows a later trade',a)
        async def a():
            await g.fill('#lq','0.1'); await g.locator('#n3').tap(); await g.wait_for_timeout(300); await g.fill('#ls','3'); await g.fill('#lt','50'); await g.locator('#bb').tap(); await g.wait_for_timeout(700); o=await g.evaluate('JSON.stringify(ATLAS.rp.pos)'); await shot('replay_pos'); 
            if await g.locator('#px2').count(): await g.locator('#px2').tap()
            await g.wait_for_timeout(400); await g.locator('#mk').tap(); await g.fill('#bn','note'); await g.locator('#bs').tap(); await g.wait_for_timeout(300); await g.locator('#qx').tap(); await g.wait_for_timeout(600); rv=await g.inner_text('#sheet'); await shot('review'); await g.evaluate('ATLAS.close()'); await go(g,'replay'); await g.wait_for_timeout(500); sv=await g.inner_text('#ss'); assert 'How did it go?' in rv and 'Every trade had a stop' in rv and '1 trades' in sv and 'Continue' in sv, sv[:200]; await go(g,'journal'); await g.wait_for_timeout(500); await shot('journal'); x=await g.inner_text('#jl'); print('  ',(o or '')[:90]); return 'practice' in x
        await t('paper trade is written to the journal as paper',a)
        async def a():
            await g.locator('#jt').tap(); await g.fill('#sheet #b','0.1'); await g.fill('#sheet #c','3600'); await g.fill('#sheet #d','3610'); await g.fill('#sheet #f','1'); await g.locator('#sheet #sv').tap(); await g.wait_for_timeout(400); return '+99.00 USD' in await g.inner_text('#jl')
        await t('alert pop-up handlers do not leak into the journal',lambda:nolk(g))
        await t('journal profit: 0.1 lot, $10 move, $1 cost = +99',a)
        async def a():
            await go(g,'risk')
            for k,v in dict(bal=10000,pct=1,stop=10,spr=.15,com=7).items(): await g.fill(f'[data-k="{k}"]',str(v))
            x=await g.inner_text('#ro'); return '0.02' in x and '75 AED' in x
        await t('risk centre: 10,000 AED, 1%, $10 stop = 0.02 lot, 75 AED',a)
        async def a():
            await go(g,'lab'); await g.select_option('#ld','7'); await g.locator('#ll').tap(); await g.wait_for_selector('#lt',timeout=60000); await g.locator('#lt').tap(); await g.wait_for_timeout(1500); await shot('lab'); x=await g.inner_text('#lr'); await g.locator('#la').tap(); await g.wait_for_timeout(9000); y=await g.inner_text('#lr'); await shot('lab_all'); return 'Later days' in x and y.count('Later days')>3
        await t('research lab tests one idea and all ideas',a)
        async def a():
            await go(g,'evlab'); await g.select_option('#el','2'); await g.locator('#eg').tap(); await g.wait_for_selector('#ev1',timeout=110000); await g.wait_for_timeout(400); x=await g.inner_text('#eo'); await g.locator('tr[data-i]').first.tap(); await g.wait_for_timeout(400); y=await g.inner_text('#sheet'); await g.evaluate('ATLAS.close()'); await g.select_option('#ev1','900'); await g.wait_for_timeout(900); z=await g.inner_text('#eo'); await g.locator('[data-x]').first.tap(); await g.wait_for_timeout(500); w=await g.inner_text('#eo'); return 'real trades' in x and 'Later' in y and 'NaN' not in x+y+z and 'Nothing is tested' in w
        await t('event research loads, explains, recalculates and removes',a)
        async def a():
            await go(g,'dom'); await g.wait_for_timeout(600); await g.locator('#dl [data-px]').nth(5).tap(); await g.wait_for_timeout(300); x=await g.inner_text('#sheet'); n=await g.evaluate('ATLAS.rules.length'); await g.locator('#pa').tap(); await g.wait_for_timeout(200); m=await g.evaluate('ATLAS.rules.pop()&&ATLAS.rules.length'); await g.get_by_role('button',name='Show changes').tap(); await g.wait_for_timeout(900); y=await g.inner_text('#dl'); await shot('dom_changes'); await g.get_by_role('button',name='Show trades').tap(); return 'Waiting to buy' in x and m==n and 'Change, 10 s' in y
        await t('order book: tap a price, set an alert, see changes',a)
        async def a():
            await go(g,'live'); await g.wait_for_timeout(400); await g.evaluate("ATLAS.ch.v.right=ATLAS.ch.add(ATLAS.ch.R,-600000);ATLAS.ch.dirty=true"); await g.wait_for_timeout(400); v=await g.locator('#jump').is_visible(); await g.locator('#jump').tap(); await g.wait_for_timeout(400); return v and not await g.locator('#jump').is_visible() and await g.evaluate('ATLAS.ch.v.right===null')
        await t('the Newest button appears after scrolling back and returns',a)
        async def a():
            await go(g,'recorder'); await g.fill('#ru','localhost:1'); await g.locator('#rt').tap(); await g.wait_for_timeout(1500); x=await g.inner_text('#rs'); v=await g.evaluate("(async()=>{const b=await ATLAS.exportRecords(ATLAS.S.venue,0,Date.now());const u=new Uint8Array(await b.arrayBuffer());const r=await ATLAS.importRecords(u,ATLAS.S.venue);return[b.size,r.n,r.skip]})()"); print('  ',x,v); return 'does not answer' in x and v[0]>1000 and v[1]==0 and v[2]>0
        await t('recorder page: clear message without a recorder; own recording exports and is not doubled',a)
        async def a():
            await g.evaluate("ATLAS.S.nowTab='det'"); await go(g,'ask'); o=[]
            b0=await g.inner_text('#br')
            for q in await g.evaluate("[...document.querySelectorAll('[data-q]')].map(x=>x.dataset.q)"):
                await g.fill('#aq',q) if await g.locator('#aq').count() else None; await g.evaluate("q=>[...document.querySelectorAll('[data-q]')].find(x=>x.dataset.q===q)?.click()",q); await g.wait_for_timeout(350); x=await g.inner_text('#page'); o.append('NaN' not in x and 'undefined' not in x)
            await shot('ask'); print('  answers',len(o),sum(o)); return len(o)>8 and all(o) and 'Signs that point up' in b0 and 'Could it break out?' in b0
        await t('every suggested question gets an answer without broken numbers',a)
        async def a():
            await go(g,'settings'); await g.select_option('[data-k="theme"]','light'); await g.wait_for_timeout(300); await shot('settings_light'); await g.select_option('[data-k="cur"]','USD'); await go(g,'risk'); x=await g.inner_text('#ro'); await go(g,'settings'); await g.select_option('[data-k="cur"]','AED'); await go(g,'live'); await g.wait_for_timeout(1200); await shot('live_light'); await go(g,'settings'); await g.select_option('[data-k="theme"]','dark'); return 'USD' in x
        await t('theme and currency settings work',a)
        async def a():
            bad=[]
            for h in('live','heat','foot','dom','profile','radar','ask','intel','replay','lab','journal','risk','alerts','health','settings','more','ask','evlab','scores','recorder'):
                await go(g,h); x=await g.inner_text('#page')
                for w in('NaN','undefined','Infinity','[object'): 
                    if w in x: bad.append((h,w))
            print('  ',bad); return not bad
        await t('no broken values on any page',a)
        async def a():
            await go(g,'live'); d0=await g.evaluate('ATLAS.feed.stats.drops'); await g.request.get('http://localhost:8123/fault?kill=1'); await g.wait_for_timeout(250); x=await g.inner_text('#stat'); await g.wait_for_timeout(7000); y=await g.inner_text('#stat'); d1=await g.evaluate('ATLAS.feed.stats.drops'); print('  ',x,'→',y,d0,d1); return d1>d0 and 'Live' in y and 'Live' not in x
        await t('a dropped connection is shown, then recovers',a)
        async def a():
            m0=await g.evaluate('performance.memory?.usedJSHeapSize/1e6'); f=await g.evaluate("new Promise(r=>{let n=0,t0=performance.now(),w=0,l=t0;const k=t=>{w=Math.max(w,t-l);l=t;n++;t-t0<5000?requestAnimationFrame(k):r([n/5,w])};requestAnimationFrame(k)})"); pf=await g.evaluate('(a=>[a[a.length>>1],a[Math.floor(a.length*.95)]])([...ATLAS.ch.perf].sort((a,b)=>a-b))'); print('  fps, longest frame ms',f,'draw ms median, 95%',pf,'heap MB',m0); return f[0]>30
        await t('screen stays above 30 frames a second',a)
        print('  page errors',g.er); R.append(('no page errors in the main run',not g.er,str(g.er)[:200]))
        q=await ctx()
        async def a():
            await q.evaluate("(()=>{const O=WebSocket;window.WebSocket=class extends O{constructor(u){super('ws://localhost:1/x')}};ATLAS.connect('hyper')})()"); await q.wait_for_timeout(600); x=await q.inner_text('#last'); y=await q.inner_text('#page'); await q.wait_for_timeout(2500); z=await q.inner_text('#last'); return x=='–' and z=='–' and 'were bought and' not in y
        await t('changing market never leaves the old market\'s numbers on screen',a); await q.context.close()
        q=await ctx(extra=';')
        async def a():
            await q.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('atlas.S'));s.weekend='hide';localStorage.setItem('atlas.S',JSON.stringify(s))})()"); await q.reload(); await q.wait_for_timeout(8000)
            o=await q.evaluate("ATLAS.gold.open"); x=await q.inner_text('#gold') if not o else ''; st=await q.evaluate("({hold:ATLAS.hold,fs:ATLAS.fs,last:ATLAS.e.last?.t,close:ATLAS.gold.close,mx:Math.max(...ATLAS.e.minutes().map(m=>m.t)),wk:ATLAS.e.minutes().filter(m=>!ATLAS.MK.isOpen(m.t)).length,msgs:ATLAS.feed.stats.msgs,tr:ATLAS.e.trades.a.filter(t=>t.t>=ATLAS.gold.close).length})")
            if o: print('  gold is open now: closed mode not tested'); return st['fs']=='live'
            p0=await q.inner_text('#last'); await q.wait_for_timeout(2500); p1=await q.inner_text('#last'); print('  ',x.replace(chr(10),' '),st,p0); bad=[]
            for h in('live','heat','foot','dom','ask','radar','profile','intel','replay','lab','alerts','health'):
                await go(q,h); y=await q.inner_text('#page')
                if any(w in y for w in('NaN','undefined','Infinity','Collecting live')): bad.append(h)
            print('  ',bad); ok=st['hold'] and p0==p1 and st['mx']<st['close'] and st['wk']==0 and st['msgs']==0 and st['tr']==0 and not bad
            await q.locator('#gold button').tap(); await q.wait_for_timeout(5000); z=await q.inner_text('#gold'); return ok and 'Not real gold' in z and await q.evaluate("ATLAS.fs==='live'") and not q.er
        await t('gold closed: price frozen at the close, no weekend data anywhere, one tap shows it',a); await q.context.close()
        q=await ctx()
        async def a():
            await q.evaluate("(()=>{const O=WebSocket;window.WebSocket=class extends O{constructor(u){super('ws://localhost:1/x')}};const e=ATLAS.e;ATLAS.feed.close();e.book.ready=false;e.last={...e.last,t:e.now-36e5}})()"); await go(q,'ask'); x=await q.inner_text('#page'); await go(q,'live'); y=await q.inner_text('#page'); return 'Nothing new is coming in' in x and 'Nothing new is coming in' in y and 'signs' not in y
        await t('old data is never judged as if it were now',a); await q.context.close()
        for v in('binance','bybit','hyper'):
            q=await ctx(venue=v)
            async def a(): 
                x=await q.evaluate("ATLAS.fs==='live'&&ATLAS.e.book.ready&&!ATLAS.e.book.crossed&&ATLAS.e.trades.length>5"); await q.screenshot(path=f'/tmp/e2e/v_{v}.png'); return x and not q.er
            await t('market '+v+' goes live',a); await q.context.close()
        q=await ctx(extra=";(()=>{const O=WebSocket;window.WebSocket=class extends O{constructor(u){super('ws://localhost:1/x')}}})()")
        async def a():
            await q.wait_for_timeout(5000); x=await q.inner_text('#net'); y=await q.inner_text('#page'); await q.screenshot(path='/tmp/e2e/unreach.png'); return 'does not answer' in x and '50%' not in y
        await t('unreachable market: says so, shows no invented values',a); await q.context.close()
        for w,h in((320,568),(360,740),(430,932),(844,390)):
            q=await ctx(w,h)
            async def a():
                bad=[]
                for x in('live','heat','foot','dom','profile','radar','intel','replay','risk','alerts','health','settings','ask','evlab','scores','recorder'):
                    await go(q,x); o=await q.evaluate('[document.documentElement.scrollWidth-innerWidth,document.querySelector("#page").scrollWidth-document.querySelector("#page").clientWidth]')
                    if max(o)>1: bad.append((x,o))
                    if x in('live','risk'): await q.screenshot(path=f'/tmp/e2e/w{w}_{x}.png')
                if w>h:
                    await go(q,'live')
                    for n in('Story','Orders','Trades','Signals','Mine'): await q.locator('.tabs').get_by_text(n,exact=True).tap(); await q.wait_for_timeout(300); await q.screenshot(path=f'/tmp/e2e/land_{n}.png')
                    z=await q.evaluate("(()=>{const c=document.querySelector('.cw canvas').getBoundingClientRect();return c.bottom<=innerHeight+1&&c.width>300})()")
                    if not z: bad.append('chart does not fit')
                print('  ',bad); return not bad and not q.er
            await t(f'fits a {w}×{h} screen',a); await q.context.close()
        await b.close(); f=[r for r in R if not r[1]]; print(len(R)-len(f),'passed',len(f),'failed',f)
asyncio.run(main())
