# Ten separate checking passes, each from one point of view. Needs `node test/mock.mjs 8123 100` running. Prices are from the TEST-ONLY exchange.
import re,sys,asyncio,json,time,math
src=open(__file__.replace('passes.py','phone_test.py')).read(); exec(src[:src.index('R=[]\nasync def nolk')])
R=[]
def rep(role,n,ok,info=''): R.append((role,n,bool(ok))); print(('PASS ' if ok else 'FAIL ')+role+': '+n+(' | '+str(info) if info!='' else ''),flush=True)
async def main():
    want=set(sys.argv[1].split(',')) if len(sys.argv)>1 else set('1 2 3 4 5 6 7 8 9 10'.split())
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--enable-precise-memory-info','--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'])
        async def ctx(w=390,h=844,venue='okx',extra='',wait=7000):
            c=await b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=False,service_workers='block',accept_downloads=True); await c.add_init_script(MAP.replace("venue:'okx'","venue:'%s'"%venue)+extra); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e)+' '+(e.stack or '')[:300])); g.on('console',lambda m:print('   console',m.text[:200]) if m.type=='error' and '404' not in m.text and '-v' in sys.argv else None)
            async def html(route): 
                r=await route.fetch(); t=await r.text(); await route.fulfill(response=r,body=t.replace('connect-src ','connect-src ws://localhost:8123 '))
            await c.route('http://localhost:8123/',html)
            for x in('https://www.okx.com/**','https://api.bybit.com/**','https://api.gold-api.com/**'): await c.route(x,rest)
            await g.goto('http://localhost:8123/'); await g.wait_for_timeout(wait); return g
        async def go(g,h): await g.evaluate("p=>{location.hash=p}",h); await g.wait_for_timeout(500)
        truth=lambda g:g.request.get('http://localhost:8123/truth')
        if '1' in want:
            g=await ctx(); x=await g.evaluate("""new Promise(r=>{const o=[],e=ATLAS.e;e.on('trade',t=>{const a=performance.now(),d=Date.now()-t.t;requestAnimationFrame(function k(){if(ATLAS.ch.perf&&document.querySelector('#last').textContent===t.p.toFixed(2)||performance.now()-a>1500)o.push([d,performance.now()-a]);else requestAnimationFrame(k)})});setTimeout(()=>r(o),12000)})"""); y=sorted(b for a,b in x); rep('Scalper','new trade price reaches the header within half a second',len(y)>30 and y[len(y)//2]<500,f'median {y[len(y)//2]:.0f} ms, {len(y)} trades')
            for tf in('1s','5s'):
                await g.locator('.cw [data-a=tf]').tap(); await g.wait_for_timeout(250); await g.locator('#sheet').get_by_text(tf,exact=True).first.tap(); await g.wait_for_timeout(700); n=await g.evaluate("(()=>{const B=ATLAS.ch.B;let bad=0;for(const b of B){if(b.h<Math.max(b.o,b.c)||b.l>Math.min(b.o,b.c)||b.b>b.v+1e-9)bad++}return[B.length,bad]})()"); rep('Scalper',f'{tf} bars are consistent',n[0]>20 and n[1]==0,n)
            rep('Scalper','no errors',not g.er,g.er[:1]); await g.context.close()
        if '2' in want:
            for v in('okx','binance','bybit','hyper'):
                g=await ctx(venue=v); await g.wait_for_timeout(14000)
                o=await g.evaluate("(()=>{const T=ATLAS.e.trades.a.filter(x=>x.m!==undefined||true).slice(-60),e=ATLAS.e;return{T:T.map(x=>[String(x.id).replace('t',''),Math.round(x.p*100),x.q,x.s]),bb:e.book.bb,ba:e.book.ba}})()")
                j=await(await truth(g)).json(); m=await g.evaluate("(()=>{const e=ATLAS.e,M=e.minutes();let bad=0,n=0;for(const x of M){if(!x.cells)continue;n++;let s=0,b=0;for(const v of x.cells.values()){s+=v[0];b+=v[1]}if(Math.abs(b-x.b)>1e-6||Math.abs(s+b-x.v)>1e-6)bad++}return[n,bad]})()")
                rep('Order-flow trader',f'{v}: footprint cells add up to each minute',m[0]>0 and m[1]==0,m)
                q=await g.evaluate("(()=>{const e=ATLAS.e,T=e.trades.a,t0=Math.ceil(T[T.length-1].t/6e4)*6e4-6e4;let s=0;for(const x of T)if(x.t>=t0)s+=x.s*x.q;const m=e.mins.get(t0);return[s,m?2*m.b-m.v:null,ATLAS.ch.B?1:0]})()"); rep('Order-flow trader',f'{v}: minute delta equals its trades',q[1] is not None and abs(q[0]-q[1])<1e-6,q[:2]); ids=[x[0] for x in o['T']]; rep('Order-flow trader',f'{v}: no trade twice',len(set(ids))==len(ids)); rep('Order-flow trader',f'{v}: bid below ask',o['bb']<o['ba']); await g.context.close()
        if '4' in want:
            g=await ctx(); 
            for w,h in((844,390),(390,844),(932,430),(390,844)):
                await g.set_viewport_size(dict(width=w,height=h)); await g.wait_for_timeout(700)
            z=await g.evaluate("[document.querySelectorAll('.tabs').length,document.querySelectorAll('[data-mod]').length,document.documentElement.scrollWidth-innerWidth]"); rep('Mobile developer','rotating four times leaves the right layout',z[0]==0 and z[1]>3 and z[2]<=0,z)
            cdp=await g.context.new_cdp_session(g); await g.evaluate("Object.defineProperty(document,'hidden',{get:()=>window.__h,configurable:true});window.__h=true;document.dispatchEvent(new Event('visibilitychange'))"); await g.wait_for_timeout(9500); await g.evaluate("window.__h=false;ATLAS.feed.lastMsg=Date.now()-9000;document.dispatchEvent(new Event('visibilitychange'))"); await g.wait_for_timeout(4500); z=await g.evaluate("[ATLAS.fs,ATLAS.e.gaps.length]"); rep('Mobile developer','returning from the background reconnects and marks the gap',z[0]=='live' and z[1]>0,z)
            await g.evaluate("location.reload()"); await g.wait_for_timeout(7000); z=await g.evaluate("(()=>{const T=ATLAS.e.trades.a;let u=0;for(let i=1;i<T.length;i++)if(T[i].t<T[i-1].t)u++;const k=T.map(x=>x.t+'|'+x.p+'|'+x.q.toFixed(3)+'|'+x.s);return[T.length,u,k.length-new Set(k).size,ATLAS.e.heat.length]})()"); rep('Mobile developer','reopening restores trades and heatmap in order',z[0]>100 and z[1]==0 and z[3]>5,z); rep('Mobile developer','no errors',not g.er,g.er[:1]); await g.context.close()
        if '5' in want:
            g=await ctx(); small=[]
            for h in('live','heat','foot','dom','ask','more','profile','radar','intel','replay','lab','evlab','scores','journal','risk','alerts','recorder','health','settings'):
                await go(g,h); s=await g.evaluate("[...document.querySelectorAll('button,select,input:not([type=checkbox]):not([hidden])')].filter(e=>e.offsetParent&&!e.closest('[hidden]')).map(e=>[e.getBoundingClientRect(),e]).filter(([r])=>r.width&&r.height&&(r.height<28||r.width<28)).map(([r,e])=>(e.textContent||e.id).trim().slice(0,14)+' '+Math.round(r.width)+'x'+Math.round(r.height))"); small+=[(h,x) for x in s]
            rep('UI/UX','no control smaller than 28 points',not small,small[:6])
            for th in('dark','light'):
                c=await g.evaluate("""th=>{document.documentElement.dataset.theme=th;const s=getComputedStyle(document.documentElement),h=n=>s.getPropertyValue('--'+n).trim(),l=x=>{const v=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]},C=(a,b)=>{const x=l(h(a)),y=l(h(b));return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};const o={};for(const k of['ink','dim','up','dn','gold','violet','blue'])o[k]=+Math.min(C(k,'bg'),C(k,'panel')).toFixed(1);return o}""",th); rep('UI/UX',f'{th} theme: every text colour has contrast of at least 4.5',min(c.values())>=4.5,c)
            lab=await g.evaluate("[...document.querySelectorAll('button')].filter(b=>!b.textContent.trim()&&!b.getAttribute('aria-label')).length"); rep('UI/UX','every icon button has a name',lab==0,lab); await g.context.close()
        if '6' in want:
            g=await ctx(); await go(g,'recorder'); await g.fill('#ru','http://localhost:8790'); await g.fill('#rk','wrong'); await g.locator('#rt').tap(); await g.wait_for_timeout(900); x=await g.inner_text('#rs'); rep('Data engineer','a wrong recorder key is refused with a clear message','numbers are wrong' in x or 'key is wrong' in x,x)
            await g.fill('#rk','000001' if open('/tmp/atlas_pair').read()!='000001' else '000002'); await g.locator('#rt').tap(); await g.wait_for_timeout(900); x=await g.inner_text('#rs'); rep('Data engineer','wrong pairing numbers are refused with a clear message','numbers are wrong' in x,x)
            await g.fill('#ru','localhost:8790/'); await g.fill('#rk',open('/tmp/atlas_pair').read()); await g.locator('#rt').tap(); await g.wait_for_timeout(1200); x=await g.inner_text('#rs'); k=await g.evaluate("(()=>{const c=JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/rec$/.test(k))));return[c.url,c.key.length>10]})()"); rep('Data engineer','six numbers connect the phone','Connected' in x and k==['http://localhost:8790',True],[x,k])
            await g.fill('#rk','test-key-for-the-phone-test'); await g.locator('#rt').tap(); await g.wait_for_timeout(900); x=await g.inner_text('#page'); rep('Data engineer','the phone connects to the recorder','recording' in x and 'OKX' in x)
            for i in range(14):
                k=await(await g.request.get('http://localhost:8790/v1/keys?venue=okx&from=0&to=9999999999999',headers={'authorization':'Bearer test-key-for-the-phone-test'})).json()
                if len(k['mins'])>=1: break
                await g.wait_for_timeout(10000)
            t=k['mins'][0]; await g.evaluate("t=>Promise.all(['heat','trades','mins'].map(s=>ATLAS.DB.del(s,['okx',t]).catch(()=>{})))",t); await go(g,'recorder'); await g.locator('#rf').tap(); await g.wait_for_timeout(5000); x=await g.inner_text('#rs'); z=await g.evaluate("async t=>{const m=await ATLAS.DB.get('mins',['okx',t]),h=await ATLAS.DB.get('heat',['okx',t]),d=await ATLAS.DB.get('trades',['okx',t]);return[m&&m.v,h&&h.t.length,d&&d.t.length,d&&Array.from(d.q).reduce((a,b)=>a+Math.abs(b),0)]}",t); j=await(await truth(g)).json(); print('   ',x,z); rep('Data engineer','a minute recorded while the phone was away arrives complete',bool(z[0]) and z[1]>=57 and z[2]>0 and abs(z[0]-z[3])<.01,z)
            await g.evaluate("ATLAS.rules.push({name:'x',on:true,cool:5,c:[{k:'priceUp',v:99999}]})"); await go(g,'recorder'); await g.locator('#rr').tap(); await g.wait_for_timeout(700); x=await g.inner_text('#rs'); rep('Data engineer','alert rules reach the recorder','knows 1 of your alerts' in x,x)
            z=await g.evaluate("(()=>{const M=ATLAS.e.minutes();let bad=0;for(let i=1;i<M.length;i++)if(M[i].t<=M[i-1].t||M[i].t%60000)bad++;return[M.length,bad,Math.abs(ATLAS.e.last.t-Date.now())]})()"); rep('Data engineer','minutes are in order, on the minute, and the clock is right',z[1]==0 and z[2]<5000,z); rep('Data engineer','no errors',not g.er,g.er[:1]); await g.context.close()
        if '7' in want:
            g=await ctx(); X='<img src=x onerror="window.__x=1">'
            await g.evaluate("""async x=>{ATLAS.rules.push({name:x,on:true,cool:5,c:[{k:'big',v:1e9}]});ATLAS.alog.unshift({t:Date.now(),n:x,p:1});await ATLAS.addNote({t:Date.now(),p:1,text:x});ATLAS.S.wsSaved['u'+x]={n:x,L:{},tf:6e4,mods:[]};ATLAS.e.det.ev.push({id:'q',type:'wall',name:x,what:x,alt:x,t:ATLAS.e.now,p:3640,side:1,m:{[x]:x},str:1,src:'okx',after:{},hi:1,lo:1});await ATLAS.DB.put('kv','rp:1',{id:1,venue:'okx',from:Date.now()-9e6,mins:30,t:Date.now()-8.9e6,log:[],marks:[{t:1,p:1,n:x}],at:1})}""",X)
            for h in('alerts','journal','live','radar','ask','replay','recorder','health'): await go(g,h); await g.wait_for_timeout(300)
            await g.evaluate("ATLAS.evSheet(ATLAS.e.det.ev.find(x=>x.id==='q'))"); await g.wait_for_timeout(200); await g.evaluate("ATLAS.close()"); await g.locator('.nope').count(); await go(g,'live'); await g.locator('[data-a=menu]').tap(); await g.locator('[data-m2=ws]').tap(); await g.wait_for_timeout(300)
            z=await g.evaluate("[window.__x||0,document.querySelectorAll('img').length]"); rep('Security','text typed by the user or stored never runs as code',z==[0,0],z)
            z=await g.evaluate("fetch('https://example.com').then(()=>'sent',()=>'blocked')"); rep('Security','the page cannot send data to an unknown address',z=='blocked',z)
            z=await g.evaluate("(()=>{const s=document.createElement('script');s.textContent='window.__y=1';document.body.append(s);return window.__y||0})()"); rep('Security','an injected script is refused by the page',z==0)
            await g.context.close(); import subprocess; s=subprocess.run("grep -rnEi '(api_?key|secret|password|passwd|bearer) *[:=] *.[A-Za-z0-9_-]{12,}' app recorder netlify test docs README.md --include=* | grep -v node_modules | head -5; git ls-files | grep -Ei 'config.json|rules.json|\\.env|\\.atlas$'",shell=True,capture_output=True,text=True,cwd=__file__.rsplit('/test/',1)[0]).stdout; rep('Security','no secret in the project',not s.strip(),s[:200])
            s=subprocess.run("grep -rnE 'order(s)?/create|placeOrder|/order\\b|sendOrder|/trade/order' app recorder netlify | head",shell=True,capture_output=True,text=True,cwd=__file__.rsplit('/test/',1)[0]).stdout; rep('Security','no order function anywhere',not s.strip(),s[:200])
        if '8' in want:
            g=await ctx(); await g.evaluate("""(()=>{const e=ATLAS.e,n=Math.floor(e.now/1000)*1000,H=[],T=[];let p=3640,r=1;const R=()=>(r=r*16807%2147483647)/2147483647;for(let i=10800;i>0;i--){p+=(R()-.5)*.3;const q=new Float32Array(400);for(let k=0;k<400;k++)q[k]=(k<200?1:-1)*R()*R()*20;H.push({t:n-i*1000,lo:Math.floor(p*10)-200,bb:Math.floor(p*100),ba:Math.floor(p*100)+10,q});for(let j=0;j<9;j++)T.push({t:n-i*1000+j*100,p:Math.round(p*10)/10,q:R()*R()*9,s:R()<.5?1:-1})}e.heat.a=[...H,...e.heat.a.filter(c=>c.t>=n)];e.trades.a=[...T,...e.trades.a.filter(c=>c.t>=n)]})()""")
            for name,js in(('3 h of heatmap and 97,000 trades on screen',"ATLAS.ch.v.mpp=108e5/320;ATLAS.ch.reset()"),('10 minutes on screen',"ATLAS.ch.v.mpp=6e5/320;ATLAS.ch.reset()")):
                await g.evaluate(js); d=await g.evaluate("new Promise(r=>{const o=[],k=()=>{const a=performance.now();ATLAS.ch.draw();o.push(performance.now()-a);if(o.length<60)requestAnimationFrame(k);else{const q=o.slice(5).sort((a,b)=>a-b);r([q[27],q[52]])}};k()})"); rep('Performance',f'drawing with {name} stays under 50 ms',d[1]<50,f'{d[0]:.1f} ms usual, {d[1]:.1f} ms slow')
            cdp=await g.context.new_cdp_session(g); await cdp.send('Performance.enable'); gm=lambda m:{x['name']:x['value'] for x in m['metrics']}; await g.reload(); await g.wait_for_timeout(12000); await cdp.send('HeapProfiler.collectGarbage'); a=gm(await cdp.send('Performance.getMetrics')); T0=time.time(); N=int(sys.argv[2]) if len(sys.argv)>2 else 240; 
            for i in range(N//20):
                await go(g,('live','heat','foot','dom','ask','radar')[i%6]); await g.wait_for_timeout(19500)
            await cdp.send('HeapProfiler.collectGarbage'); z=gm(await cdp.send('Performance.getMetrics')); dt=time.time()-T0; h0,h1=a['JSHeapUsedSize']/1e6,z['JSHeapUsedSize']/1e6; cpu=(z['TaskDuration']-a['TaskDuration'])/dt*100; rep('Performance',f'{dt/60:.0f} minutes of use: memory grows less than 8 MB a minute (the recording itself is about 3)',(h1-h0)/(dt/60)<8,f'{h0:.0f} to {h1:.0f} MB'); rep('Performance','processor use below 35% of one core',cpu<35,f'{cpu:.0f}%')
            t=time.time(); await g.reload(); 
            while not await g.evaluate("!!(window.ATLAS&&ATLAS.fs==='live'&&ATLAS.e.book.ready)"): await g.wait_for_timeout(50)
            rep('Performance','from opening to a live order book in under 3 s here',time.time()-t<3,f'{time.time()-t:.1f} s'); await g.context.close()
        if '9' in want:
            g=await ctx(); await go(g,'risk'); bad=[]
            for bal,pct,stop,lev,spr,com,tgt in((10000,1,10,500,.15,7,20),(2500,2,4.5,500,.2,7,9),(50000,.5,25,100,.15,0,50),(900,1,15,500,.15,7,30)):
                for k,v in dict(bal=bal,pct=pct,stop=stop,lev=lev,spr=spr,com=com,tgt=tgt,swap=0,days=0).items(): await g.fill(f'[data-k="{k}"]',str(v))
                per=100*(stop+spr)+com; lots=math.floor(bal/3.6725*pct/100/per*100+1e-9)/100; x=await g.inner_text('#ro'); loss=f'{lots*per*3.6725:,.0f} AED'
                if f'{lots:.2f}' not in x or loss not in x or (lots<.01)!=('no trade is small enough' in x) or 'NaN' in x: bad.append((bal,lots,loss))
                if lots>=.01:
                    w=f'{lots*(100*(tgt-spr)-com)*3.6725:,.0f} AED'
                    if w not in x: bad.append(('target',w))
            rep('Risk specialist','size, loss and target equal an independent calculation in 4 cases',not bad,bad)
            x=await g.inner_text('#page'); rep('Risk specialist','says that a stop does not guarantee its price and leverage does not lower the risk','does not guarantee' in x and 'does not make the trade safer' in x)
            allt=''
            for h in('live','ask','radar','lab','evlab','scores','replay','alerts','risk','settings'): await go(g,h); allt+=await g.inner_text('#page')
            w=re.findall(r'(?i)\b(buy now|sell now|strong buy|strong sell|guaranteed profit|sure profit|\d+% chance of (?:profit|winning))',allt); rep('Risk specialist','no buy or sell advice and no promise anywhere',not w,w[:3]); await g.context.close()
        if '10' in want:
            for sz in((390,844),(844,390)):
                g=await ctx(*sz); import random; rnd=random.Random(7); n=0; T0=time.time(); pages=('live','heat','foot','dom','ask','more','profile','radar','intel','replay','lab','evlab','scores','results','journal','risk','alerts','recorder','health','settings')
                while time.time()-T0<75:
                    if rnd.random()<.12: await go(g,rnd.choice(pages))
                    await g.evaluate("""r=>{const E=[...document.querySelectorAll('button,select,input[type=checkbox],summary,[data-i],[data-px]')].filter(e=>e.offsetParent&&!e.disabled&&!/Delete recordings|Tap again/.test(e.textContent));const e=E[Math.floor(r*E.length)];if(!e)return;if(e.tagName==='SELECT'){e.selectedIndex=Math.floor(r*7919%1*e.options.length);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}else e.click()}""",rnd.random()); n+=1
                    if rnd.random()<.25: await g.mouse.click(rnd.random()*sz[0],rnd.random()*sz[1])
                    await g.wait_for_timeout(20)
                await g.evaluate("ATLAS.rp?.stop?.();ATLAS.close()"); await go(g,'live'); await g.wait_for_timeout(1500); z=await g.evaluate("[ATLAS.err||0,ATLAS.fs]"); print('   ',await g.evaluate('ATLAS.errs||[]')); rep('Quality tester',f'{n} random taps at {sz[0]}×{sz[1]}: no error, app still runs',not g.er and z[0]==0 and z[1] in('live','closed'),[z,g.er[:2]]); await g.context.close()
        await b.close(); f=[x for x in R if not x[2]]; print(len(R)-len(f),'passed',len(f),'failed',f)
asyncio.run(main())
