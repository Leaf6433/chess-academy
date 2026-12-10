const assert=require('node:assert/strict');
const fs=require('node:fs'); const path=require('node:path');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
 const mime={'.js':'application/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
 try {
  for (const phone of [false,true]) {
   const p=await b.newPage(phone?{...devices['iPhone 12'],serviceWorkers:'block'}:{viewport:{width:1280,height:800},serviceWorkers:'block'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.hostname!=='chess-preview.test')return route.fulfill({status:404,body:''});
    const file=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
    await route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
   });
   if(!phone)await p.addInitScript(()=>{if(!localStorage.getItem('chess.academy.v2.progress'))localStorage.setItem('chess.academy.v2.progress',JSON.stringify({version:2,opened:{1:1},practiceSolved:{'BP01-2':{at:1,assisted:true}},mastered:{2:{at:1}},review:{}}));});
   await p.goto('http://chess-preview.test/');const act=async loc=>phone?loc.tap():loc.click();const btn=n=>p.getByRole('button',{name:n});
   await act(btn(/Continue course/));await act(btn(/2. Guided practice/));
   const rows=p.locator('.lesson-row[data-qid]');assert.deepEqual((await rows.evaluateAll(x=>x.map(i=>i.dataset.qid))).slice(0,3),['BP01-1','BP01-2','L04Mpq']);
   if(!phone)assert.match(await rows.nth(1).innerText(),/Reviewed with help/);
   await act(rows.nth(0));
   const square=s=>p.locator('[data-live-board]').getByRole('button',{name:new RegExp('^'+s+' ')});
   if(phone){await square('d8').tap();await square('d7').tap();}
   else {await square('d8').focus();await p.keyboard.press('Enter');assert.equal(await square('d8').evaluate(e=>e===document.activeElement),true);await p.keyboard.press('ArrowUp');assert.equal(await square('d7').evaluate(e=>e===document.activeElement),true);await p.keyboard.press('Enter');}
   await p.getByText(/Checking immediate threats before planning/).waitFor();
   await act(btn(/Lesson practice overview/));assert.match(await rows.nth(0).innerText(),/Solved on your own/);
   await act(rows.nth(2));await p.getByText(/Find a checkmate in one/).waitFor();await act(btn(/Show a hint/));await p.getByText(/Look for a check along the back rank/).waitFor();
   for(let i=0;i<2;i++){await act(square('a2'));await act(square('a3'));}
   await act(btn('Show explanation'));await p.getByText(/your bishop covers d7/).waitFor();
   await act(btn(/Lesson practice overview/));assert.match(await rows.nth(2).innerText(),/Reviewed with help/);
   const data=await p.evaluate(()=>JSON.parse(localStorage.getItem('chess.academy.v2.progress')));
   assert.equal(data.practiceSolved['BP01-1'].assisted,false);assert.equal(data.practiceSolved.L04Mpq.assisted,true);
   if(!phone)assert.deepEqual(data.mastered[2],{at:1});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   await p.close();
  }
  console.log('PASS: Lesson 1 on desktop and 390px touch emulation; order, keyboard focus and arrows, capture, hint, reveal, progress and pre-existing mastery.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
