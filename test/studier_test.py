# The page "Price studier" at phone size. Start `node test/mock.mjs 8123 100` first.
import sys,asyncio
from playwright.async_api import async_playwright
src=open(__file__.replace('studier_test','phone_test')).read(); exec(src[:src.index('R=[]\nasync def nolk')])
R=[]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(w=390,h=844,theme='dark',hash='studier'):
            c=await b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=True,service_workers='block')
            await c.add_init_script(MAP.replace("theme:'dark'","theme:'%s'"%theme)); g=await c.new_page(); g.er=[]
            g.on('pageerror',lambda e:g.er.append(str(e)+' '+(e.stack or '')[:300]))
            for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
            await g.goto('http://localhost:8123/#'+hash); await g.wait_for_timeout(8000); return g
        async def t(n,f):
            try: r=await f(); R.append((n,bool(r)))
            except Exception as x: R.append((n,False)); print('  ',str(x)[:300])
            print('PASS' if R[-1][1] else 'FAIL',n,flush=True)
        g=await ctx(hash='more')
        async def a():
            x=await g.inner_text('#page'); await g.get_by_role('button',name='Price studier').tap(); await g.wait_for_timeout(1500); y=await g.inner_text('#page'); return 'Price studier' in x and 'What the price did for every big order' in y and await g.evaluate("ATLAS.page==='studier'")
        await t('it is on the page “More” and opens',a)
        await g.wait_for_timeout(100000)
        async def a():
            await g.locator('[data-near="1000000000"]').tap(); await g.locator('[data-h="10"]').tap(); await g.wait_for_timeout(1300)
            await g.screenshot(path='/tmp/e2e/st_page.png'); x=await g.evaluate("({n:ATLAS.studier.list.length,k:ATLAS.studier.list.reduce((m,r)=>(m[r.fate]=(m[r.fate]||0)+1,m),{}),err:ATLAS.studier.error,rows:document.querySelectorAll('[data-r]').length,text:document.querySelector('#page').innerText})"); print('   ',x['n'],x['k'],x['rows'],x['err'])
            return x['n']>10 and x['k'].get('gone',0)+x['k'].get('traded',0)+x['k'].get('part',0)+x['k'].get('moved',0)>0 and x['rows']>5 and not x['err'] and 'NaN' not in x['text'] and 'undefined' not in x['text'] and 'null' not in x['text']
        await t('orders that stay and orders that are gone are listed',a)
        async def a():
            # The list on the screen against the order list of ATLAS and the recorded prices.
            x=await g.evaluate("""(()=>{const e=ATLAS.e,H=e.heat.a,m=c=>(c.bb+c.ba)/200;let n=0,bad=[];for(const r of ATLAS.studier.list){const s=e.liq.segs.find(s=>s.b===r.b&&s.side===r.side&&s.t0===r.t0);if(!s)continue;if(['open','cut'].includes(s.fate)||r.fate==='open')continue;n++;const g=f=>f==='moved'?'gone':f;if(g(s.fate)!==g(r.fate)||s.t1!==r.t1)bad.push([r.id,s.fate,r.fate]);const p1=H.filter(c=>c.t<=s.t1).at(-1);for(const h of[10,30,60]){const c=H.find(c=>c.t>=s.t1+h*1000);if(c&&c.t-(s.t1+h*1000)<=2000&&r.after[h]!==undefined&&Math.abs(r.after[h]-(m(c)-m(p1)))>.011)bad.push([r.id,h,r.after[h],m(c)-m(p1)])}}return{n,bad:bad.slice(0,3)}})()"""); print('   ',x); return x['n']>5 and not x['bad']
        await t('every finished order: same end and same price moves as in the recording',a)
        async def a():
            ok=True
            for w in('gone','open'):
                await g.locator(f'[data-what="{w}"]').tap(); await g.wait_for_timeout(1200); id_=await g.locator('[data-r]').first.get_attribute('data-r'); await g.locator(f'[data-r="{id_}"]').first.tap(); await g.wait_for_timeout(700); x=await g.inner_text('#sheet'); fate=await g.evaluate("i=>ATLAS.studier.list.find(r=>r.id===i).fate",id_); want={'open':'It is still there','traded':'It was filled'}.get(fate,'It was removed'); svg=await g.locator('#sheet svg').count(); await g.screenshot(path=f'/tmp/e2e/st_{w}.png'); print('   ',x[:330].replace('\n',' | '))
                ok=ok and 'order at' in x and want in x and 'This price before' in x and svg==1 and 'NaN' not in x and 'undefined' not in x and await g.evaluate("(s=>s.scrollWidth<=s.clientWidth+1)(document.querySelector('#sheet'))"); await g.evaluate('ATLAS.close()')
            await g.locator('[data-what="all"]').tap(); return ok
        await t('the story of a removed and of a waiting order',a)
        async def a():
            await g.locator('#ps-sum').scroll_into_view_if_needed(); await g.wait_for_timeout(400); await g.screenshot(path='/tmp/e2e/st_sum.png'); L=await g.locator('.ps-sum tr').all_inner_texts(); print('   ',L); ok=len(L)==8
            for r in L:
                c=r.split('\t')
                if c[1].isdigit() and int(c[1]): ok=ok and int(c[1])==int(c[2])+int(c[3])+int(c[4])
            return ok
        await t('the table adds up',a)
        async def a():
            await g.wait_for_timeout(3000); old=await g.evaluate("ATLAS.studier.list.filter(r=>r.fate!=='open'&&r.fate!=='cut'&&r.t1<ATLAS.e.now-1e4).map(r=>r.b+'/'+r.side+'/'+r.t0+'/'+r.fate.replace('moved','gone'))"); await g.reload(); await g.wait_for_timeout(9000); m=await g.evaluate("L=>({lost:L.filter(k=>!ATLAS.studier.list.some(r=>r.b+'/'+r.side+'/'+r.t0+'/'+r.fate.replace('moved','gone')===k)).length,id:new Set(ATLAS.studier.list.map(r=>r.b+'/'+r.side+'/'+r.t0)).size===ATLAS.studier.list.length,near:document.querySelector('.ps-bar .on').innerText})",old); print('   ',len(old),m); return len(old)>20 and m['lost']==0 and m['id'] and m['near']=='All'
        await t('the list and the choice stay after closing and opening',a)
        async def a():
            # Looks at the rest of ATLAS while the studier runs.
            await g.evaluate("location.hash='heat'"); await g.wait_for_timeout(2500); h=await g.inner_text('#lqs'); o=[]
            for k in('live','foot','dom','ask','desk','intel','health','settings','more'): await g.evaluate("p=>{location.hash=p}",k); await g.wait_for_timeout(500); o.append(await g.evaluate("ATLAS.page"))
            print('   ',h.replace('\n',' | '),o,g.er[:2],await g.evaluate('ATLAS.errs')); return 'Next big' in h and o==['live','foot','dom','ask','desk','intel','health','settings','more'] and not g.er and not await g.evaluate('ATLAS.errs.length')
        await t('all other pages work and there is no error',a)
        for w,h,th in((320,568,'dark'),(430,932,'light'),(844,390,'dark')):
            async def a(w=w,h=h,th=th):
                q=await ctx(w,h,th); await q.wait_for_timeout(9000); await q.locator('[data-near="1000000000"]').tap(); await q.wait_for_timeout(1200); await q.screenshot(path=f'/tmp/e2e/st_{w}.png'); ok=await q.evaluate("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.ps').scrollWidth<=document.querySelector('.ps').clientWidth+1"); ok=ok and not q.er; await q.context.close(); return ok
            await t(f'fits {w}×{h}, {th}',a)
        await b.close(); print(sum(x for _,x in R),'of',len(R))
asyncio.run(main())
