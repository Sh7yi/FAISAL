# The page "Paper account" at phone size. Start `node test/mock.mjs 8123 100` first. The distance to an order is bigger here only, inside the test page; stop and target are set with the app's own buttons.
import sys,asyncio
from playwright.async_api import async_playwright
src=open(__file__.replace('account_test','phone_test')).read(); exec(src[:src.index('R=[]\nasync def nolk')])
R=[]; FAST="import('/js/core/account.js?v=3').then(m=>{m.RULE.near=80;return true})"
SET=lambda g:g.evaluate("(({sl,tp})=>({sl,tp}))(ATLAS.account.d.set)")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(w=390,h=844,theme='dark',hash='account',fast=True,c=None):
            if not c:
                c=await b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=True,service_workers='block'); await c.add_init_script(MAP.replace("theme:'dark'","theme:'%s'"%theme))
                for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
            g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e)+' '+(e.stack or '')[:300]))
            await g.goto('http://localhost:8123/#'+hash); await g.wait_for_timeout(5000)
            if fast: await g.evaluate(FAST)
            await g.wait_for_timeout(3000); return g
        async def t(n,f):
            try: r=await f(); R.append((n,bool(r)))
            except Exception as x: R.append((n,False)); print('  ',str(x)[:300])
            print('PASS' if R[-1][1] else 'FAIL',n,flush=True)
        g=await ctx(hash='more',fast=False)
        async def a():
            x=await g.inner_text('#page'); await g.get_by_role('button',name='Paper account').tap(); await g.wait_for_timeout(1500); y=await g.inner_text('#page'); await g.screenshot(path='/tmp/e2e/pa_new.png'); return 'Paper account' in x and 'Price studier' in x and 'No waiting' in y and 'Wait 1 minute' in y and await g.evaluate("ATLAS.account.mine&&ATLAS.account.d.wait===0&&ATLAS.account.both.map(d=>d.start).join()==='500,500'")
        await t('on the page “More”; two new accounts with $500, no waiting first',a)
        async def a():
            i=g.locator('#page input[data-pt=sl]'); j=g.locator('#page input[data-pt=tp]'); first=[await i.input_value(),await j.input_value()]; say=await g.inner_text('.pa-set')
            await i.fill('5'); await g.wait_for_timeout(1900); bad=await g.inner_text('#page [data-say=sl]'); s0=await SET(g)
            await i.fill('50'); await j.fill('60'); await g.locator('h1').first.tap(); await g.wait_for_timeout(1900); s1=await SET(g); t1=await g.inner_text('.pa-set')
            await g.locator('#page [data-k=tp][data-by="10"]').tap(); await g.locator('#page [data-k=tp][data-by="10"]').tap(); await g.locator('#page [data-k=tp][data-by="-10"]').tap(); await g.wait_for_timeout(1300); s2=await SET(g); await j.fill('60')
            await g.evaluate("location.hash='more'"); await g.wait_for_timeout(1900); s3=await SET(g); o=await g.evaluate("(({sl,tp})=>({sl,tp}))(ATLAS.account.both[1].set)"); st=await g.evaluate("(({sl,tp})=>({sl,tp}))(JSON.parse(localStorage.getItem('atlas.account.v1.okx.now')).set)"); await g.evaluate("location.hash='account'"); await g.wait_for_timeout(900); await g.screenshot(path='/tmp/e2e/pa_set.png')
            print('   ',first,bad,s0,s1,s2,s3,o,st); return first==['100','200'] and '1.00 in price: −$10.70' in say and '2.00 in price: +$19.30' in say and 'Write 20' in bad and s0=={'sl':100,'tp':200} and s1=={'sl':50,'tp':60} and '−$5.70' in t1 and s2['tp']==70 and s3==st=={'sl':50,'tp':60} and o=={'sl':100,'tp':200}
        await t('stop and target in points: typed, with plus and minus, wrong numbers refused, saved, only this account',a)
        async def a():
            i=g.locator('#page input[data-pt=min]'); f=await i.input_value(); x=await g.inner_text('#page'); M=lambda:g.evaluate("ATLAS.account.d.set.min")
            await i.scroll_into_view_if_needed(); await g.locator('[data-min="100"]').tap(); await g.wait_for_timeout(500); m1=await M(); y=await g.inner_text('#page'); await g.screenshot(path='/tmp/e2e/pa_size.png')
            n=await g.evaluate("(()=>{const L=ATLAS.e.liq,a=L.segs.filter(s=>s.t1>L.last-36e5);return[a.length,a.filter(s=>s.qm>=100).length]})()")
            await g.locator('#page [data-k=min][data-by="-10"]').tap(); await g.wait_for_timeout(1200); m2=await M()
            await i.fill('9999'); await g.wait_for_timeout(1900); bad=await g.inner_text('#page [data-say=min]'); m3=await M()
            await g.locator('[data-min="0"]').tap(); await g.wait_for_timeout(500); m4=await M(); on=await g.locator('[data-min].on').all_inner_texts(); s=await SET(g); o=await g.evaluate("ATLAS.account.both[1].set.min")
            print('   ',f,m1,m2,m3,m4,on,bad,n,[l for l in y.split('\n') if 'at least 100' in l or 'Too small' in l][:2],[l for l in x.split('\n') if 'About $' in l][:2])
            return f=='0' and m1==100 and m2==90 and m3==90 and m4==0 and on==['Any'] and 'Write 0 to 5000' in bad and s=={'sl':50,'tp':60} and o==0 and 'Every big order counts' in x and 'About $' in x and 'Only orders of at least 100 oz' in y
        await t('how big the order must be: buttons, plus and minus, wrong numbers refused, sizes are shown',a)
        await g.evaluate(FAST)
        async def a():
            seen=False
            for i in range(900):
                x=await g.evaluate("({o:ATLAS.account.d.open,n:ATLAS.account.d.trades.length,txt:document.querySelector('#pa-open').innerText})")
                if x['o'] and x['txt'] and not seen: seen=True; await g.wait_for_timeout(2500); await g.screenshot(path='/tmp/e2e/pa_open.png')
                if x['n']>=3 and seen: break
                await g.wait_for_timeout(300)
            d=await g.evaluate("ATLAS.account.d"); print('   ',[(q['side'],q['en'],q['out'],q['why'],q['usd']) for q in d['trades']],d['balance'],await g.evaluate("ATLAS.account.error")); s=sum(q['usd'] for q in d['trades'])
            return seen and len(d['trades'])>=2 and abs(d['balance']-500-s)<.005 and all(q['side']==-q['order']['side'] and abs(q['usd']-((q['out']-q['en'])*q['side']/10-.7))<.006 for q in d['trades']) and not await g.evaluate("ATLAS.account.error")
        await t('it opens and closes trades by itself, in the right direction, and the money adds up',a)
        async def a():
            await g.locator('[data-w="60000"]').tap(); await g.wait_for_timeout(700); x=await g.inner_text('#page'); d=await g.evaluate("ATLAS.account.both.map(d=>[d.wait,d.balance,d.trades.length])"); await g.screenshot(path='/tmp/e2e/pa_min.png'); w=await g.evaluate("ATLAS.account.d.wait"); await g.locator('[data-w="0"]').tap(); await g.wait_for_timeout(700); v=await g.evaluate("ATLAS.account.d.wait"); print('   ',d); return 'orders that waited 1 minute' in x and 'Size of the order' not in x and w==60000 and v==0 and d[0][2]>=2
        await t('both accounts run side by side and can be looked at',a)
        async def a():
            # Every trade against the recorded buy and sell prices of that second.
            x=await g.evaluate("ATLAS.account.d.trades.filter(t=>!t.pause).map(t=>{const H=ATLAS.e.heat.a,a=H.find(c=>c.t===t.t),z=H.find(c=>c.t===t.end);return[a&&(t.side>0?a.ba:a.bb)===t.en,z&&(t.why==='target'?(t.side>0?z.bb>=t.out:z.ba<=t.out):(t.side>0?z.bb:z.ba)===t.out)]})"); print('   ',x); return len(x)>1 and all(q[0] and q[1] for q in x)
        await t('opened and closed at the recorded buy and sell prices',a)
        async def a():
            x=await g.evaluate("({T:ATLAS.account.d.trades.map(t=>[t.order.oz,t.usd,t.order.x]),R:[...document.querySelectorAll('.pa-by tr')].slice(1).map(r=>[...r.cells].map(c=>c.innerText))})"); print('   ',x); await g.locator('.pa-by').scroll_into_view_if_needed(); await g.wait_for_timeout(300); await g.screenshot(path='/tmp/e2e/pa_by.png')
            G=[(0,50),(50,100),(100,1e9)]; ok=len(x['R'])==3
            for (a_,z),row in zip(G,x['R']):
                q=[t for t in x['T'] if a_<=t[0]<z]; u=round(sum(t[1] for t in q),2); ok=ok and int(row[1])==len(q) and (row[3]=='–' if not q else abs(float(row[3].replace('−','-').replace('$','').replace('+',''))-u)<.006)
            return ok and all(t[2]>=0 for t in x['T'])
        await t('the results by order size add up',a)
        async def a():
            await g.locator('[data-t]').first.tap(); await g.wait_for_timeout(600); x=await g.inner_text('#sheet'); n=await g.locator('#sheet svg').count(); await g.screenshot(path='/tmp/e2e/pa_story.png'); ok=await g.evaluate("(s=>s.scrollWidth<=s.clientWidth+1)(document.querySelector('#sheet'))"); await g.evaluate('ATLAS.close()'); print('   ',x[-330:].replace('\n',' ')); return 'had waited' in x and 'About $' in x and 'fee' in x and n==1 and ok and 'NaN' not in x and 'undefined' not in x
        await t('the story of a trade with its picture',a)
        async def a():
            # A trade that is open: stop to the opening price, no target, wrong numbers refused, then a wide stop and target.
            await g.evaluate("Object.assign(ATLAS.account.both[0].set,{sl:600,tp:900})"); ok=False
            for i in range(900):
                o=await g.evaluate("ATLAS.account.d.open")
                if o and abs(o['tp']-o['en'])==900 and await g.locator('#pa-mod').count(): ok=True; break
                await g.wait_for_timeout(300)
            if not ok: print('    no trade'); return False
            await g.locator('#pa-mod').tap(); await g.wait_for_timeout(500); S=g.locator('#sheet'); v=[await S.locator('[data-pt=sl]').input_value(),await S.locator('[data-pt=tp]').input_value()]; x=await S.inner_text(); await g.screenshot(path='/tmp/e2e/pa_mod.png')
            await S.locator('[data-pt=tp]').fill('-3000'); await g.wait_for_timeout(300); bad=await g.inner_text('#pm-bad'); dis=await g.locator('#pm-ok').is_disabled(); await g.screenshot(path='/tmp/e2e/pa_mod_bad.png')
            await S.locator('[data-set=tp]').tap(); await S.locator('[data-pt=sl]').fill('700'); await S.locator('[data-k=sl][data-by="10"]').tap(); await S.locator('[data-k=sl][data-by="10"]').tap(); await S.locator('[data-k=sl][data-by="-10"]').tap(); await g.wait_for_timeout(300); y=await S.inner_text(); wide=await S.evaluate("s=>s.scrollWidth<=s.clientWidth+1"); await g.locator('#pm-ok').tap(); await g.wait_for_timeout(700)
            q=await g.evaluate("ATLAS.account.d.open"); st=await g.evaluate("JSON.parse(localStorage.getItem('atlas.account.v1.okx.now')).open"); hid=await g.locator('#sheet').is_hidden(); card=await g.inner_text('#pa-open'); await g.screenshot(path='/tmp/e2e/pa_after.png'); print('   ',v,bad,dis,q and (q['side'],q['en'],q['sl'],q['tp']),hid)
            ok=v==['600','900'] and '−$60.70' in x and '+$89.30' in x and 'already there' in bad and dis and 'No take profit' in y and wide and hid and q['id']==o['id'] and (q['en']-q['sl'])*q['side']==710 and q['tp'] is None and st['sl']==q['sl'] and 'none' in card and len(q['was'])==1
            # stop at the opening price: allowed only while the price is on the good side
            for i in range(200):
                w=await g.evaluate("(()=>{const p=ATLAS.account.d.open,c=ATLAS.e.heat.a.at(-1);return p&&((p.side>0?c.bb:c.ba)-p.en)*p.side})()")
                if w is None: print('    closed before'); return ok
                if w>30: break
                await g.wait_for_timeout(300)
            else: print('    price stayed on the other side'); return ok
            await g.locator('#pa-mod').tap(); await g.locator('#sheet [data-set=sl][data-to="0"]').tap(); await g.wait_for_timeout(150); z=await g.inner_text('#sheet'); await g.screenshot(path='/tmp/e2e/pa_be.png'); await g.locator('#pm-ok').tap(); await g.wait_for_timeout(500); q=await g.evaluate("ATLAS.account.d.open||ATLAS.account.d.trades[0]"); print('    at my price',q['sl']==q['en']); return ok and '−$0.70' in z and q['sl']==q['en']
        await t('the open trade: change stop and target, refused when the price is already there',a)
        async def a():
            await g.wait_for_timeout(600); q=await ctx(hash='account',c=g.context); x=await q.inner_text('#pa-state'); m=await q.evaluate("ATLAS.account.mine"); r=await q.locator('#pa-reset').is_disabled(); await q.close(); return 'another window' in x and not m and r
        await t('a second window does not trade in the same account',a)
        async def a():
            n=await g.evaluate("[ATLAS.account.d.trades.length,ATLAS.account.d.trades[0].id]"); await g.reload(); await g.wait_for_timeout(7000); m=await g.evaluate("[ATLAS.account.d.trades.length,ATLAS.account.d.trades.some(t=>t.id===%d)]"%n[1]); print('   ',n,m); return m[0]>=n[0] and m[1]
        await t('the account stays after closing and opening',a)
        async def a():
            await g.locator('#pa-reset').scroll_into_view_if_needed(); await g.locator('#pa-reset').tap(); await g.wait_for_timeout(700); x=await g.inner_text('#pa-reset'); await g.wait_for_timeout(4500); y=await g.inner_text('#pa-reset'); k=await g.evaluate("ATLAS.account.d.trades.length"); await g.locator('#pa-reset').tap(); await g.wait_for_timeout(300); await g.locator('#pa-reset').tap(); await g.wait_for_timeout(700); d=await g.evaluate("ATLAS.account.d"); return 'again' in x and 'Reset' in y and k>0 and d['balance']==500 and not d['trades']
        await t('reset needs two taps',a)
        async def a():
            o=[]
            for k in('live','heat','foot','dom','ask','desk','studier','intel','settings','more'): await g.evaluate("p=>{location.hash=p}",k); await g.wait_for_timeout(600); o.append(await g.evaluate("ATLAS.page"))
            print('   ',o,g.er[:2],await g.evaluate('ATLAS.errs')); return o[1]=='heat' and o[6]=='studier' and len(set(o))==10 and not g.er and not await g.evaluate('ATLAS.errs.length')
        await t('all other pages work and there is no error',a)
        for w,h,th in((320,568,'dark'),(430,932,'light'),(844,390,'dark')):
            async def a(w=w,h=h,th=th):
                q=await ctx(w,h,th); await q.wait_for_timeout(5000); await q.screenshot(path=f'/tmp/e2e/pa_{w}.png'); ok=await q.evaluate("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.pa').scrollWidth<=document.querySelector('.pa').clientWidth+1"); ok=ok and not q.er; await q.context.close(); return ok
            await t(f'fits {w}×{h}, {th}',a)
        await b.close(); print(sum(x for _,x in R),'of',len(R))
asyncio.run(main())
