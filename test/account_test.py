# The page "Paper account" at phone size. Start `node test/mock.mjs 8123 100` first. Target and stop are smaller here only, inside the test page.
import sys,asyncio
from playwright.async_api import async_playwright
src=open(__file__.replace('account_test','phone_test')).read(); exec(src[:src.index('R=[]\nasync def nolk')])
R=[]; FAST="import('/js/core/account.js').then(m=>{m.RULE.near=80;m.RULE.tp=60;m.RULE.sl=50;return true})"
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
            await g.locator('[data-w="60000"]').tap(); await g.wait_for_timeout(700); x=await g.inner_text('#page'); d=await g.evaluate("ATLAS.account.both.map(d=>[d.wait,d.balance,d.trades.length])"); await g.screenshot(path='/tmp/e2e/pa_min.png'); w=await g.evaluate("ATLAS.account.d.wait"); await g.locator('[data-w="0"]').tap(); await g.wait_for_timeout(700); v=await g.evaluate("ATLAS.account.d.wait"); print('   ',d); return 'orders that waited 1 minute' in x and w==60000 and v==0 and d[0][2]>=2
        await t('both accounts run side by side and can be looked at',a)
        async def a():
            # Every trade against the recorded buy and sell prices of that second.
            x=await g.evaluate("ATLAS.account.d.trades.filter(t=>!t.pause).map(t=>{const H=ATLAS.e.heat.a,a=H.find(c=>c.t===t.t),z=H.find(c=>c.t===t.end);return[a&&(t.side>0?a.ba:a.bb)===t.en,z&&(t.why==='target'?(t.side>0?z.bb>=t.out:z.ba<=t.out):(t.side>0?z.bb:z.ba)===t.out)]})"); print('   ',x); return len(x)>1 and all(q[0] and q[1] for q in x)
        await t('opened and closed at the recorded buy and sell prices',a)
        async def a():
            await g.locator('[data-t]').first.tap(); await g.wait_for_timeout(600); x=await g.inner_text('#sheet'); n=await g.locator('#sheet svg').count(); await g.screenshot(path='/tmp/e2e/pa_story.png'); ok=await g.evaluate("(s=>s.scrollWidth<=s.clientWidth+1)(document.querySelector('#sheet'))"); await g.evaluate('ATLAS.close()'); print('   ',x[-330:].replace('\n',' ')); return 'had waited' in x and 'fee' in x and n==1 and ok and 'NaN' not in x and 'undefined' not in x
        await t('the story of a trade with its picture',a)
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
