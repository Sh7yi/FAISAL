# ATLAS 3.0 on a phone screen: command centre, scenarios, timeline, liquidity map, chart editing, alerts. Needs `node test/mock.mjs 8123 100`.
# The market in here is simulated (test/simulated_market.js). It never reaches the published app.
import sys,asyncio
src=open(__file__.replace('phase3_test','phone_test')).read(); exec(src[:src.index('R=[]\nasync def nolk')])
R=[]; SIM=open(__file__.replace('phase3_test.py','simulated_market.js')).read()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(w=390,h=844,theme='dark',sim=True):
            c=await b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=True,service_workers='block'); await c.add_init_script(MAP.replace("theme:'dark'","theme:'%s'"%theme)); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e)+' '+(e.stack or '')[:400]))
            for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
            await g.goto('http://localhost:8123/'); await g.wait_for_timeout(6000)
            if sim: await g.evaluate(SIM); await g.wait_for_timeout(700)
            return g
        async def go(g,h): await g.evaluate("p=>{location.hash=p}",h); await g.wait_for_timeout(700)
        async def tab(g,t): await g.evaluate("t=>{ATLAS.S.nowTab=t;location.hash='more'}",t); await g.wait_for_timeout(250); await go(g,'ask')
        async def t(n,f):
            try: r=await f(); R.append((n,bool(r)))
            except Exception as x: R.append((n,False)); print('   ',str(x)[:260])
            print('PASS' if R[-1][1] else 'FAIL',n,flush=True)
        g=await ctx()
        async def a():
            q=await ctx(sim=False); await go(q,'heat'); await q.wait_for_function("ATLAS.e._first&&!ATLAS.loading",timeout=30000); await q.wait_for_timeout(22000)
            import urllib.request; urllib.request.urlopen('http://localhost:8123/fault?refuse=14000&kill=1').read(); await q.wait_for_timeout(8000)
            await q.wait_for_function("ATLAS.fs==='live'",timeout=40000); await q.wait_for_timeout(9000); await q.evaluate("ATLAS.ch.v.mpp=300;ATLAS.ch.dirty=true"); await q.wait_for_timeout(900); await q.screenshot(path='/tmp/e2e/away.png')
            F="(()=>{const e=ATLAS.e,g=e.gaps.filter(x=>x.why==='connection').at(-1),c=ATLAS.ch,W=c.wait(e.now);return{ms:g.to-g.from,ok:!!g.ok,full:!!g.full,holes:W.filter(x=>x.holes.length).length,n:W.length,seen:e.heat.a.filter(x=>x.t>=g.from&&x.t<g.to).length,tr:e.trades.a.filter(x=>x.t>=g.from&&x.t<g.to).length}})()"
            x=await q.evaluate(F)
            y=await q.evaluate("""(async()=>{const PK=await import('/js/core/pack.js'),DB=ATLAS.DB,e=ATLAS.e,g=e.gaps.filter(x=>x.why==='connection').at(-1),H=e.heat.a,o=H.filter(x=>x.t<g.from).at(-1),R=[],M=new Map;for(let t=Math.floor(o.t/1000)*1000+1000;t<g.to;t+=1000){const m=Math.floor(t/6e4)*6e4;(M.get(m)||M.set(m,[]).get(m)).push({...o,t})}for(const[m,C]of M)R.push(PK.record('heat',m,await PK.gzip(PK.encode('heat',DB.packHeat(C)))));const blob=new Blob(R);localStorage.setItem('atlas.rec',JSON.stringify({url:'http://localhost:9999',key:'k'.repeat(24)}));const f=window.fetch;window.fetch=(u,x)=>String(u).startsWith('http://localhost:9999/v1/data')?Promise.resolve(new Response(blob)):f(u,x);const n=await ATLAS.fillOrders();await new Promise(r=>setTimeout(r,1500));return n})()""")
            z=await q.evaluate(F); d=await q.evaluate("(()=>{const H=ATLAS.e.heat.a;return H.every((x,i)=>!i||x.t>H[i-1].t)})()"); await q.screenshot(path='/tmp/e2e/away2.png'); print('  ',x,y,z,d,q.er[:2],await q.evaluate("[ATLAS.errs,ATLAS.foErr]")); ok=x['ms']>5000 and x['ok'] and x['tr']>0 and x['n']>0 and y>5 and z['full'] and z['seen']>=.9*z['ms']/1000-1 and z['n']>0 and d and not q.er; await q.context.close(); return ok
        await t('time away: price and big orders go on, and missing orders come from the recorder',a)
        async def a():
            q=await ctx(sim=False); await go(q,'live'); r=[]; J="(()=>{const c=ATLAS.ch,e=ATLAS.e,a=c.T(0),z=c.R;return[a,z,e.trades.a.filter(x=>x.t>=a&&x.t<z).length,c.vis.length,e.trades.a[0].t,ATLAS.oldS||'']})()"
            await q.wait_for_function("ATLAS.e._first&&!ATLAS.loading",timeout=30000)
            await q.evaluate("(()=>{window.SAY=[];let v='';Object.defineProperty(ATLAS,'oldS',{get:()=>v,set:x=>{v=x;SAY.push(x)}})})()")
            for back in(50,75):
                await q.evaluate("m=>{const c=ATLAS.ch;c.v.right=Date.now()-m*6e4;c.dirty=true}",back); await q.wait_for_timeout(600); r.append(back)
                await q.wait_for_function("!ATLAS._old&&!ATLAS.loading&&(()=>{const c=ATLAS.ch;return ATLAS.e.trades.a.some(x=>x.t>=c.T(0)&&x.t<c.T(0)+6e4)})()",timeout=45000); await q.wait_for_timeout(900); r.append((await q.evaluate(J))[2:4])
            await q.screenshot(path='/tmp/e2e/older.png'); n=await q.evaluate("ATLAS.e.trades.a.length"); d=await q.evaluate("(()=>{const T=ATLAS.e.trades.a;let bad=0;for(let i=1;i<T.length;i++)if(T[i].t<T[i-1].t)bad++;return[bad,new Set(T.map(x=>x.id)).size===T.length]})()")
            print('  ',r,n,d,q.er[:2]); ok='Loading older trades…' in await q.evaluate('SAY') and r[1][0]>100 and r[1][1]>50 and r[3][0]>100 and r[3][1]>50 and d[0]==0 and d[1] and not q.er; await q.context.close(); return ok
        await t('scrolling back loads older real trades by itself, in order and without doubles',a)
        async def a():
            await tab(g,'now'); q=await g.locator('.qw').count(); x=await g.inner_text('#page'); await g.locator('[data-q=aggr]').tap(); await g.wait_for_timeout(500); y=await g.inner_text('#page'); print('  ',q,'questions'); return q==8 and 'Who is stronger, buyers or sellers?' in x and 'were bought in a hurry' in y and not any(z in y for z in('NaN','undefined','Infinity'))
        await t('command centre answers nine questions and opens the evidence',a)
        async def a():
            await tab(g,'scen'); x=[(await e.inner_text()).split('\n')[0] for e in await g.locator('.sn').all()]; o=[]
            for i in range(3):
                e=g.locator('.sn').nth(i)
                if 'op' not in (await e.get_attribute('class')).split(): await e.locator('button').tap(); await g.wait_for_timeout(400)
                y=await g.locator('.sn').nth(i).inner_text(); o.append(all(k in y for k in('What speaks for it','What speaks against it','Prices to watch','It gets more likely if','The idea is wrong if')))
            z=await g.inner_text('#page'); return x==['The price goes up','The price stays where it is','The price goes down'] and all(o) and 'NaN' not in z and 'probab' not in z.lower()
        await t('three scenarios show support, contradiction, prices and conditions',a)
        async def a():
            await g.locator('#sl').tap(); await g.wait_for_function("document.querySelector('#sh table')||/past prices|missing|important/.test(document.querySelector('#sh').innerText)",timeout=60000); x=await g.inner_text('#sh'); print('  ',x[:110].replace('\n',' | ')); k=await g.evaluate("ATLAS.DB.get('kv','month:okx').then(x=>x&&x.t.length)"); return k>5000 and ('Neither' in x or 'missing' in x)
        await t('past comparable moments are counted and the candles stay on the phone',a)
        async def a():
            await tab(g,'line'); n=await g.locator('.tl').count(); i=await g.evaluate("[...document.querySelectorAll('.tl')].findIndex(x=>/stronger here|speeds up|Very big|Big buying|Big selling/i.test(x.innerText))"); T=await g.evaluate("i=>ATLAS.pages.ask&&document.querySelectorAll('.tl')[i].querySelector('time').textContent",i); await g.locator('.tl').nth(i).tap(); await g.wait_for_timeout(1500); o=[]
            for v in('heat','foot','vol'):
                await g.locator(f'#foc [data-f={v}]').tap(); await g.wait_for_timeout(900); r=await g.evaluate("(()=>{const c=ATLAS.ch,m=c.mark;return[c.X(m.t)/c.pw,c.Y(m.p)/c.ph,ATLAS.tm(m.t,1),c.panes.map(p=>p.id).join()]})()"); o.append(r); 
            print('  ',n,T,o); return n>5 and all(.3<r[0]<.75 and 0<r[1]<1 and r[2]==T and 'cvd' in r[3] and 'vol' in r[3] for r in o)
        await t('an event opens at its exact time and price on heatmap, footprint and volume, with CVD',a)
        async def a():
            m0=await g.evaluate('ATLAS.ch.mark.t'); await g.locator('#foc [data-f=next]').tap(); await g.wait_for_timeout(700); m1=await g.evaluate('ATLAS.ch.mark.t'); L=await g.evaluate('JSON.stringify(ATLAS.S.L)'); await g.locator('#foc [data-f=x]').tap(); await g.wait_for_timeout(600); return m1<=m0 and await g.evaluate("!ATLAS.foc&&!ATLAS.ch.mark&&document.querySelector('#foc').hidden&&ATLAS.mode==='live'")
        await t('stepping to the earlier event and closing returns to the live chart',a)
        async def a():
            await go(g,'heat'); await g.evaluate("ATLAS.ch.v.mpp=3000;ATLAS.ch.dirty=true"); await g.wait_for_timeout(600); q=await g.evaluate("(()=>{const c=ATLAS.ch,b=c.cv.getBoundingClientRect(),z=c.lqp.filter(v=>v.y>20&&v.y<c.ph-20&&Math.min(v.x1,c.pw)-Math.max(v.x0,0)>50);for(const v of z){const x=(Math.max(v.x0,0)+Math.min(v.x1,c.pw))/2;if([...c.evp,...c.bub].every(e=>Math.hypot(e.x-x,e.y-v.y)>30))return[b.left+x,b.top+v.y,v.s.p,c.lqp.length]}return null})()"); print('  ',q); await g.touchscreen.tap(q[0],q[1]); await g.wait_for_timeout(700); x=await g.inner_text('#sheet'); await g.evaluate('ATLAS.close()'); return 'order at' in x and 'Was waiting for' in x and 'NaN' not in x and 'undefined' not in x
        await t('a large order on the heatmap opens its life story',a)
        async def a():
            await g.locator('#lqs [data-l=one]').tap(); await g.wait_for_timeout(500); await g.locator('#lqs [data-l=mode]').tap(); await g.wait_for_timeout(500); m=await g.evaluate("ATLAS.S.heatMode"); await g.locator('#lqs [data-l=mode]').tap(); await g.locator('#lqs [data-l=sheet]').tap(); await g.wait_for_timeout(400); past=g.locator('#order-past'); y=await g.inner_text('#sheet'); live=await past.count()
            if live: await past.tap(); await g.wait_for_timeout(400)
            x=await g.inner_text('#sheet'); await g.evaluate('ATLAS.close()'); return m=='chg' and (not live or 'Live order levels' in y) and 'Prices where most orders waited' in x and ('Taken away' in x or 'New in' in x)
        await t('changes view and the list of large orders work',a)
        async def a():
            f=lambda:g.evaluate("(()=>{const c=ATLAS.ch;c.draw();return[c.lqp.map(v=>v.s.fate),c.only(),document.querySelector('#lqs').innerText]})()")
            await g.evaluate("ATLAS.ch.v.mpp=3000;ATLAS.ch.dirty=true"); await g.wait_for_timeout(600); x=await f(); await g.locator('#lqs [data-l=one]').tap(); await g.wait_for_timeout(700); await g.evaluate("ATLAS.ch.v.mpp=3000;ATLAS.ch.dirty=true"); await g.wait_for_timeout(600); y=await f(); print('  ',len(x[0]),set(x[0]),x[1],len(y[0]),set(y[0]),y[1:])
            return x[1] is False and len(set(x[0]))>1 and y[1] is True and len(y[0])>0 and set(y[0])=={'open'} and 'Next big sell' in y[2] and 'Next big buy' in y[2]
        await t('the heatmap shows only big orders that still wait, and everything on request',a)
        async def a():
            r=await g.evaluate("""(async()=>{const c=ATLAS.ch,e=ATLAS.e,H=e.heat.a,o=[];const go=()=>{const a=performance.now();c.hc=null;c.draw();o.push(Math.round(performance.now()-a))};c.v.right=null;go();const K=e.heat.a;e.heat.a=K.map(x=>({...x,t:x.t-72e5}));go();c.v.right=K[0].t-9e6;go();c.v.right=K[0].t-864e5;go();e.heat.a=[...K.slice(0,300).map(x=>({...x,t:x.t-72e5})),...K];c.v.right=null;c.v.mpp=30000;go();e.heat.a=K;c.reset();c.v.mpp=2000;go();return o})()"""); print('   ms',r); return max(r)<400
        await t('old, missing and split recordings never freeze the heatmap',a)
        async def a():
            r=await g.evaluate("""(()=>{const H=ATLAS.e.heat.a.slice(-900),q=ATLAS.e.liq;let bad=0,n=0;for(const s of q.segs){if(s.fate!=='open'||s.low||s.t0<H[0].t)continue;const c=H.at(-1),v=c.q[s.b-c.lo];n++;if(Math.sign(v)!==s.side||Math.abs(v)<.4*s.qm)bad++}return[n,bad]})()"""); print('  ',r); return r[0]>0 and r[1]==0
        await t('every order called "still shown" is really in the newest book',a)
        async def a():
            await go(g,'live'); await g.evaluate("ATLAS.ch.dr=[];ATLAS.act?.('x');0"); await g.locator('.cw [data-a=draw]').tap(); await g.wait_for_timeout(250); await g.locator('#sheet [data-k=l]').tap(); await g.wait_for_timeout(200); b0=await g.locator('.cbox canvas').first.bounding_box(); X,Y=b0['x'],b0['y']; await g.touchscreen.tap(X+80,Y+60); await g.wait_for_timeout(350); await g.touchscreen.tap(X+220,Y+130); await g.wait_for_timeout(350); d0=await g.evaluate("JSON.parse(JSON.stringify([ATLAS.ch.dr[0],ATLAS.ch.sd]))"); cdp=await g.context.new_cdp_session(g); T=lambda ty,pts:cdp.send('Input.dispatchTouchEvent',dict(type=ty,touchPoints=[dict(x=x,y=y) for x,y in pts])); await T('touchStart',[(X+220,Y+130)]); await T('touchMove',[(X+232,Y+110)]); await T('touchMove',[(X+240,Y+90)]); await T('touchEnd',[]); await g.wait_for_timeout(300); d1=await g.evaluate("JSON.parse(JSON.stringify(ATLAS.ch.dr[0]))"); await g.locator('[data-d=blue]').tap(); c=await g.evaluate('ATLAS.ch.dr[0].c'); await g.locator('[data-d=del]').tap(); n=await g.evaluate('ATLAS.ch.dr.length'); print('  ',d0,d1,c,n); return d0[1]==0 and d1['p1']!=d0[0]['p1'] and d1['p0']==d0[0]['p0'] and c=='blue' and n==0
        await t('a trend line can be drawn, moved by its end, coloured and deleted',a)
        async def a():
            await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(200); await g.locator('[data-m2=two]').tap(); await g.wait_for_timeout(1200); b0=await g.locator('.cbox canvas').first.bounding_box(); cdp=await g.context.new_cdp_session(g); X,Y=b0['x']+200,b0['y']+90; await cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=X,y=Y)])); await g.wait_for_timeout(600); r=await g.evaluate("(()=>{const a=ATLAS.ch,b=ATLAS.ch2;return[ATLAS.twoOn(),!!a.cross,b.cs&&Math.abs(b.cs.t-a.T(a.cross.x))<1,b.cross&&Math.abs(b.T(b.cross.x)-b.cs.t)<b.v.mpp*2]})()"); await cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[])); await g.wait_for_timeout(300); e=await g.evaluate("!ATLAS.ch2.cs&&!ATLAS.ch.cross"); await g.evaluate("ATLAS.S.two=0;ATLAS.save();ATLAS.route()"); print('  ',r,e); return all(r) and e
        await t('second chart: the crosshair marks the same moment on both',a)
        async def a():
            await g.wait_for_timeout(500); b0=await g.locator('.cbox canvas').first.bounding_box(); q=await g.evaluate("[ATLAS.ch.panes[0].y,ATLAS.ch.panes[0].h,ATLAS.ch.v.mpp,ATLAS.ch.h]"); cdp=await g.context.new_cdp_session(g); T=lambda ty,pts:cdp.send('Input.dispatchTouchEvent',dict(type=ty,touchPoints=[dict(x=x,y=y) for x,y in pts])); X=b0['x']+120; Y=b0['y']+q[0]; await T('touchStart',[(X,Y)]); await T('touchMove',[(X,Y-15)]); await T('touchMove',[(X,Y-30)]); await T('touchEnd',[]); await g.wait_for_timeout(300); h=await g.evaluate('ATLAS.ch.panes[0].h'); Y=b0['y']+q[3]-8; await T('touchStart',[(X,Y)]); await T('touchMove',[(X+30,Y)]); await T('touchMove',[(X+70,Y)]); await T('touchEnd',[]); await g.wait_for_timeout(300); m=await g.evaluate('ATLAS.ch.v.mpp'); print('  ',q,h,m); return h>q[1]+15 and m>q[2]*1.3
        await t('panels resize by their edge and the time axis zooms',a)
        async def a():
            await g.evaluate("ATLAS.rules.length=0;ATLAS.rules.push({id:'z',name:'Big',c:[{k:'big',v:15}],cool:1,on:true,tone:'low'})"); await go(g,'alerts'); await g.locator('[data-y="0"]').tap(); await g.wait_for_function("/alerts? in|alerts?<\\/b> in/.test(document.querySelector('#ty')?.innerHTML||'')",timeout=40000); x=await g.inner_text('#sheet'); await g.evaluate('ATLAS.close()'); print('  ',x[:90].replace('\n',' | ')); return 'an hour' in x
        await t('an alert rule can be tried on the trades in memory',a)
        async def a():
            await go(g,'scores'); await g.wait_for_timeout(500); x=await g.inner_text('#page'); n=await g.locator('#sc1 [data-i]').count()
            if n: await g.locator('#sc1 [data-i]').first.tap(); await g.wait_for_timeout(300); x+=await g.inner_text('#sheet'); await g.evaluate('ATLAS.close()')
            print('  ',n,'rows'); return n>10 and not any(z in x for z in('NaN','undefined','Infinity'))
        await t('the scorecard opens with its details',a)
        async def a():
            i=await g.evaluate("(()=>{const x=ATLAS.e.det.ev.find(x=>x.type==='large'||x.type==='cluster');ATLAS.evSheet(x);return x.type})()"); await g.wait_for_timeout(300); x=await g.inner_text('#sheet'); await g.evaluate('ATLAS.close()'); return 'hours of real past trades' in x and '30 min' in x and '1 hour' in x
        await t('an event shows its measured record and five outcomes',a)
        async def a():
            await g.evaluate("window.__end=Date.UTC(2026,11,16,15,0)"); await g.evaluate(SIM); await tab(g,'now'); await g.wait_for_timeout(600); x=await g.inner_text('#page'); await g.screenshot(path='/tmp/e2e/p3_open_now.png',full_page=False); await g.evaluate("document.querySelector('#page').scrollTop=1e4"); await g.wait_for_timeout(300); await g.screenshot(path='/tmp/e2e/p3_open_now2.png'); await go(g,'radar'); await g.wait_for_timeout(500); y=await g.inner_text('#page'); await g.screenshot(path='/tmp/e2e/p3_open_radar.png'); return 'How far does it usually move next?' in x and 'it was right in' in x and not any(z in x+y for z in('NaN','undefined','Infinity'))
        await t('in an open market the expected range appears',a)
        async def lv():
            await go(g,'lab'); await g.evaluate("document.querySelector('#ll').click();setTimeout(()=>location.hash='more',5)"); await g.wait_for_timeout(9000)
            await go(g,'journal'); await go(g,'more'); await go(g,'lab'); await g.wait_for_timeout(600); return not g.er and 'Test an idea' in await g.inner_text('#page')
        await t('leaving the candle study while it loads does not fail, and the result is there on return',lv)
        JARGON=r"(?i)\b(delta|cvd|liquidity|absorption|absorb\w*|aggress\w*|bids?|asks|spread|volatility|volatile|imbalance|inferred|withdrawn|divergence|exhaustion|sweep|vacuum|iceberg|value area|point of control|poc|vah|microprice|median|drawdown|resting|regime|detector|bullish|bearish|order book|quotes?|entry|percentile)\b"
        async def pl():
            import re as r_; bad=[]; no=[]
            for h in('live','heat','foot','dom','ask:now','ask:scen','ask:line','ask:det','profile','radar','intel','replay','lab','evlab','scores','results','journal','risk','alerts','recorder','health','settings','more'):
                k,_,q=h.partition(':')
                if q: await tab(g,q)
                else: await go(g,k)
                x=await g.inner_text('#page')
                if k=='live' and await g.locator('.pl-prices').count():
                    assert await g.locator('.pl-prices span').all_text_contents()==['Entry','SL · Stop loss','TP · Take profit']
                    x=x.replace('Entry\n','',1)
                w=set(m.group(0).lower() for m in r_.finditer(JARGON,x))
                if w: bad.append((h,sorted(w)))
                if h not in('settings','more'):
                    if await g.locator('.hp').count()!=1: no.append(h); continue
                    await (g.locator('.hp [data-help=heat]') if h=='heat' else g.locator('.hp')).tap(); await g.wait_for_timeout(150); y=await g.inner_text('#sheet'); w=set(m.group(0).lower() for m in r_.finditer(JARGON,y))
                    if w or len(y)<80: bad.append((h+' sheet',sorted(w)))
                    await g.evaluate('ATLAS.close()')
            await go(g,'live')
            for m in('layers','look','det','ws'):
                await g.locator('.cw').get_by_role('button',name='Chart menu').tap(); await g.wait_for_timeout(120); await g.locator(f'[data-m2={m}]').tap(); await g.wait_for_timeout(150); y=await g.inner_text('#sheet'); w=set(z.group(0).lower() for z in r_.finditer(JARGON,y)); await g.evaluate('ATLAS.close()')
                if w: bad.append(('menu '+m,sorted(w)))
            for t_ in await g.evaluate("Object.keys(ATLAS.TYPES)"):
                w=r_.findall(JARGON,await g.evaluate("t=>ATLAS.TYPES[t].join(' ')",t_))
                if w: bad.append((t_,w))
            print('   jargon',bad,'no explanation',no); return not bad and not no
        await t('every page explains itself, and no trader words are left',pl)
        # Which way now?
        push="""s=>{const e=ATLAS.e;for(let i=0;i<40;i++){e.vnow+=80;e.trade({t:e.vnow-1,p:+(e.last.p+(i%8==7?.1*s:0)).toFixed(1),q:1.5,s,id:'q'+Math.random()})}e._sr=null;ATLAS._st=null}"""
        h=await ctx(); await go(h,'live')
        await h.locator('.pl-older summary').tap()
        async def a():
            big="""s=>{const e=ATLAS.e;for(let i=0;i<2100;i++){e.vnow+=1000;e.trade({t:e.vnow-1,p:+(e.last.p+(i%60==7?.1*s:0)).toFixed(1),q:i%30==5?25:1.2,s:i%30==5?s:(i%3==0?s:i%2?1:-1),id:'b'+Math.random()})}e._sr=null}"""
            f=lambda:h.evaluate("(()=>{ATLAS.mods.scalp(document.querySelector('[data-mod=scalp]'));return document.querySelector('.d30').innerText.replace(/\\n/g,' | ')})()")
            await h.evaluate(big,-1); await h.wait_for_timeout(400); d=await f(); await h.screenshot(path='/tmp/e2e/dir.png'); two=await h.locator('[data-mod=scalp] .two').is_visible()
            await h.evaluate("ATLAS.e.vnow+=3000;0"); await h.evaluate(push,1); v=await h.evaluate("ATLAS.dirNow().side")
            await h.evaluate(big,1); await h.wait_for_timeout(400); u=await f()
            await h.evaluate("ATLAS.e.gaps.push({why:'connection',from:ATLAS.e.now-6e5,to:ATLAS.e.now-5e5})"); m=await f(); await h.evaluate("ATLAS.e.gaps.pop()")
            await h.locator('.d30').tap(); await h.wait_for_timeout(300); x=await h.inner_text('#sheet'); await h.locator('#pf').tap(); await h.wait_for_timeout(400); y=await h.inner_text('[data-mod=scalp]'); print('  ',d,'/',v,'/',u[:160],'/',m); j=__import__('re').search(JARGON,u+d+x+m)
            return 'DOWNWARD' in d and '30-minute study only' in d and d.count('\u2713')>=4 and '49 of 100' in d and d.index('49 of 100')<d.index('Big trades') and not two and v==-1 and 'UPWARD' in u and 'WAIT' in m and 'missing' in m and 'coin' in x and 'Who pushes?' in y and not j and not any(q in u+d+x for q in('NaN','undefined','Infinity'))
        await t('one direction from 30 minutes: reasons, not flipped by one push, honest number, fast on request',a)
        async def sc(): await h.wait_for_timeout(500); return (await h.inner_text('.le')).replace('\n',' | ')
        async def a():
            first=await h.evaluate("document.querySelector('.mods').firstElementChild.dataset.mod"); await h.evaluate(push,1); u=await sc(); await h.evaluate('ATLAS.e.vnow+=40000;0'); await h.evaluate(push,-1); await h.evaluate(push,-1); d=await sc(); x=await h.inner_text('.pl-older'); print('  ',u,'/',d); return first=='scalp' and 'BUYERS' in u and 'SELLERS' in d and 'They push' in u and 'They push' in d and 'WAIT' in x and not __import__('re').search(JARGON,x) and not any(q in x for q in('NaN','undefined','Infinity'))
        await t('which way now: first under the chart, up and down follow the trades',a)
        async def a():
            await h.locator('.le').tap(); await h.wait_for_timeout(300); x=await h.inner_text('#sheet'); await h.evaluate('ATLAS.close()'); return 'Should I enter?' in x and '58 of 100' in x and '52 of 100' in x and 'coin' in x and not __import__('re').search(JARGON,x)
        await t('which way now: the honest result opens with a tap',a)
        async def a():
            o=[]
            for k,v in dict(age=0,old=4,late=9).items(): o.append(await h.evaluate("a=>{const e=ATLAS.e;e._sc.step=()=>({id:'up',side:1,age:a,v:.1,sd:.3,nb:3,ns:1,mv:.1,n60:50});e._sr=null;ATLAS._st=null;ATLAS.mods.scalp(document.querySelector('[data-mod=scalp]'));return document.querySelector('.le').innerText.replace(/\\n/g,' ')}",v))
            for i in('even','wild','thin','gap','load','stale','mix'): o.append(await h.evaluate("i=>{const e=ATLAS.e;e._sc.step=()=>({id:i,side:0,age:0,v:.01,sd:.3,nb:3,ns:1,mv:.1,n60:3});e._sw=0;ATLAS._st=null;ATLAS.mods.scalp(document.querySelector('[data-mod=scalp]'));return document.querySelector('.le').innerText.replace(/\\n/g,' ')}",i)); await h.wait_for_timeout(120)
            print('  ',o); return all('BUYERS' in q for q in o[:3]) and 'New' in o[0] and 'Almost too late' in o[1] and 'Too late to follow' in o[2] and all(w in q for w,q in zip(('NOBODY','TOO FAST','QUIET','BIG GAP','LOADING','NO DATA','BOTH SIDES'),o[3:]))
        await t('which way now: every state has its own plain words',a)
        async def a():
            await h.evaluate("ATLAS.hold=true;ATLAS.gold={open:false,next:Date.now()+36e5,close:Date.now()-1e6};ATLAS.mods.scalp(document.querySelector('[data-mod=scalp]'));0"); x=await h.inner_text('[data-mod=scalp]'); await h.locator('[data-r]').tap(); await h.wait_for_timeout(150); y=await h.inner_text('.scm'); print('  ',x.replace('\n',' | ')[:160]); return 'CLOSED' in x and 'BUYERS' not in x and 'closed' in y
        await t('which way now: no direction while gold is closed',a)
        w=await ctx(); await go(w,'live')
        await w.locator('.pl-older summary').tap()
        async def a():
            js="""o=>{const A=ATLAS,I='flow.60-0.8-3-0|10m',r=A.P.rules.find(x=>x.id===I),g={n:100,net:.4,t:2.6,win:.6,dd:3};A.edge={combos:840,positive:41,trades:'x',days:18,cost:.225,fams:[],rules:{[I]:o==='none'?{}:o==='bad'?{check:g,last:{...g,net:-.2}}:{check:g,last:g}}};A._pv=null;A.P.pos.clear();if(o!=='silent')A.P.pos.set(I,{r,s:1,t:A.e.now-(o==='old'?9000:500),at:A.e.now+1e9,A:1,why:'Because of a test.',state:'wait'});const d=A.decide();A.P.pos.clear();return d[0]}"""
            o=[await w.evaluate(js,q) for q in('none','bad','silent','old','good')]; print('  ',o); return o==['WAIT','WAIT','WAIT','WAIT','▲ BUY']
        await t('buy or sell is only said by a rule with proof from unseen days, and only while it is new',a)
        async def a():
            await w.evaluate("ATLAS.loadEdge()"); r=await w.evaluate("""(async()=>{const A=ATLAS,e=A.e,I='flow.60-0.8-3-0|10m';A.gold={open:true};A.newPaper();const id=setInterval(()=>{},1e9);let n=0;for(let k=0;k<75;k++){for(let i=0;i<9;i++){e.vnow+=100;e.trade({t:e.vnow-1,p:+(e.last.p+(i===8&&k%3==0?.1:0)).toFixed(1),q:6,s:1,id:'p'+k+'.'+i})}e.vnow+=100;const p=Math.round(e.last.p*100);e.snap([[(p-10)/100,5]],[[p/100,5]],e.vnow);e.tick(e.vnow);if(e.secs.last.t!==n){n=e.secs.last.t;A.P.second(e,n)}A.P.quote(e.now,e.book.bb/100,e.book.ba/100)}const o=A.P.open();return[A.P.need,o.length,o[0]?.s,o[0]&&Math.abs(o[0].gap-.1)<.001,A.practice()]})()"""); await w.locator('.prac').tap(); await w.wait_for_timeout(300); x=await w.inner_text('#sheet'); await w.evaluate('ATLAS.close()'); print('  ',r,x[:200].replace('\n',' | ')); return r[0]==0 and r[1]>0 and r[2]==1 and r[3] and 'I pretend to buy' in r[4] and 'Pretend buy' in x and 'It gives up at' in x and not __import__('re').search(JARGON,x)
        await t('a practice trade opens by itself at the real prices and explains itself',a)
        async def a():
            await go(w,'results'); x=await w.inner_text('#page'); n=await w.locator('table tr[data-i]').count(); await w.locator('table tr[data-i]').first.tap(); await w.wait_for_timeout(300); y=await w.inner_text('#sheet'); await w.evaluate('ATLAS.close()'); return n==9 and 'Each one paid the costs' in x and not __import__('re').search(JARGON,x+y) and not any(q in x+y for q in('NaN','undefined','Infinity'))
        await t('the results page shows every idea with its proof or its failure',a)
        k=await ctx(sim=False)
        async def a():
            await go(k,'live'); await k.wait_for_timeout(3000); q=await k.evaluate("(()=>{window.__s=ATLAS.feed.socks[0];ATLAS.feed.lastMsg-=2000;ATLAS.feed.socks[0].onmessage=null;return 1})()"); await k.locator('[data-r]').tap(); await k.wait_for_timeout(200); m=await k.inner_text('.scm'); await k.wait_for_timeout(2500); s=await k.evaluate("[ATLAS.fs,ATLAS.feed.socks[0]!==window.__s,Date.now()-ATLAS.feed.lastMsg<1500]"); n=await k.evaluate("(()=>{window.__s=ATLAS.feed.socks[0];return 1})()"); await k.locator('[data-r]').tap(); await k.wait_for_timeout(200); m2=await k.inner_text('.scm'); same=await k.evaluate("ATLAS.feed.socks[0]===window.__s"); print('  ',m,s,m2,same); return 'Connecting' in m and s==['live',True,True] and 'Already the newest' in m2 and same
        await t('refresh connects again when the data is old, and only looks again when it is fresh',a)
        async def a():
            r=await h.evaluate("(()=>{const e=ATLAS.e;delete e._sc.step;const t=performance.now();for(let i=0;i<300;i++){e._sw=0;e._sr=null;ATLAS.scalpNow()}return(performance.now()-t)/300})()"); print('   one look: %.2f ms'%r); return r<4
        await t('which way now: one look is fast',a)
        async def st():
            await go(g,'live'); await g.wait_for_timeout(600); x=await g.inner_text('[data-mod=brief]'); await go(g,'words'); n=await g.locator('#wl div').count(); await g.fill('#wq','cvd'); m=await g.inner_text('#wl'); return 'One ounce of gold cost' in x and 'Last hour' in x and n>25 and 'Running score' in m
        await t('the live page tells the story in sentences; the word list finds trader words',st)
        print('   errors',g.er[:2]); R.append(('no software errors',not g.er)); print('PASS' if not g.er else 'FAIL','no software errors'); await g.context.close()
        c=await b.new_context(viewport=dict(width=390,height=844),device_scale_factor=1,has_touch=True,is_mobile=True,bypass_csp=True,service_workers='block'); await c.add_init_script(MAP); bad=[]
        for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
        for h in('live','heat','foot','dom','ask','more','profile','radar','intel','replay','lab','evlab','scores','results','journal','risk','alerts','recorder','health','settings','words'):
            g=await c.new_page(); e=[]; g.on('pageerror',lambda x:e.append(str(x)[:160])); g.on('console',lambda m:e.append(m.text[:160]) if m.type=='error' and '404' not in m.text else None); await g.goto('http://localhost:8123/#'+h); await g.wait_for_timeout(2600); r=await g.evaluate("[ATLAS.fs,ATLAS.page,ATLAS.err||0,document.querySelector('#page').innerText.length]")
            if r[0]!='live' or r[1]!=h or r[2] or e or 'could not' in await g.inner_text('#toast') or h=='scores' and await g.locator('#sc1 [data-i]').count()<20: bad.append((h,r,e[:1]))
            await g.close()
        R.append(('starting on any page',not bad)); print('PASS' if not bad else 'FAIL','starting directly on each of the 21 pages works',bad[:4]); await c.close()
        for sz,th in(((844,390),'dark'),((390,844),'light'),((375,667),'dark')):
            g=await ctx(*sz,theme=th); bad=[]
            for h in('live','heat','ask:now','ask:scen','ask:line','ask:det','scores','results','recorder','alerts'):
                k,_,q=h.partition(':')
                if q: await tab(g,q)
                else: await go(g,k)
                w=await g.evaluate("(()=>{const p=document.querySelector('#page');return[document.documentElement.scrollWidth-innerWidth,p.scrollWidth-p.clientWidth]})()"); x=await g.inner_text('#page')
                if max(w)>1 or any(z in x for z in('NaN','undefined','Infinity')): bad.append((h,w))
                await g.screenshot(path=f'/tmp/e2e/p3_{sz[0]}_{th}_{k}{q}.png')
            n=f'{sz[0]}x{sz[1]} {th}: new pages fit and hold no broken values'; R.append((n,not bad and not g.er)); print('PASS' if R[-1][1] else 'FAIL',n,bad,g.er[:1]); await g.context.close()
        await b.close(); print(sum(x[1] for x in R),'of',len(R)); sys.exit(0 if all(x[1] for x in R) else 1)
asyncio.run(main())
