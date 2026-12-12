import fs from 'node:fs';
const tabs = await (await fetch('http://127.0.0.1:9223/json')).json();
const tab = tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080'));
if(!tab)throw new Error('App tab not found');
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
let id=0;const pending=new Map();const errors=[];
ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id){const task=pending.get(m.id);if(task){pending.delete(m.id);m.error?task.reject(new Error(m.error.message)):task.resolve(m.result);}}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);});
function send(method,params={}){return new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
const checks=[];
function check(name,value){checks.push({name,passed:!!value});if(!value)throw new Error('FAILED: '+name);}
await send('Network.enable');
await send('Network.setCacheDisabled',{cacheDisabled:true});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await send('Page.navigate',{url:'http://127.0.0.1:8080/'});
async function waitForApp(page) {
  const deadline=Date.now()+15000;
  while(Date.now()<deadline){
    try { if(await evaluate(`document.querySelector('#app[aria-busy="false"]') !== null && document.querySelector('#screen')?.classList.contains(${JSON.stringify(page)})`)) return; } catch {}
    await new Promise(resolve=>setTimeout(resolve,50));
  }
  throw new Error('App did not load: '+page);
}
await waitForApp('home');
check('Index redirects to home page',await evaluate('location.pathname==="/page/trangchu.html" && document.querySelector("h1").textContent==="Tìm sản phẩm nhanh"'));
const previousStore=await evaluate('localStorage.getItem("ux-store-data-v1")');
await evaluate('products=Inventory.migrate({products:initialProducts.map(p=>({...p}))}).products;state.rows=3;state.cols=3;mapDraft=null;saved=new Set(["hao","vina","th","dutch"]);historyItems=[{id:"vina",name:"Sữa Vinamilk",location:"Dãy 3 · Kệ A3"}];reports=reports.filter(r=>["r1","r2","r3"].includes(r.id)).map(r=>({...r,done:false}));saveData()');
await evaluate('(async()=>{applyAccount(await Auth.login({phone:"0300000000",password:"admin123"}));go("reports")})()');
check('Navigation updates page URL',await evaluate('location.pathname==="/page/phanhoi.html"'));
await send('Page.navigate',{url:'http://127.0.0.1:8080/page/phanhoi.html'});
await waitForApp('reports');
await evaluate('document.fonts.ready');
check('Initial feedback screen',await evaluate('document.querySelector("h1").textContent === "Phản hồi khách hàng"'));
check('Two today reports and one yesterday report',await evaluate('document.querySelectorAll(".report-card").length===3'));
await send('Page.enable');
let shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.mkdirSync(new URL('./verification/',import.meta.url),{recursive:true});fs.writeFileSync(new URL('./verification/reports.png',import.meta.url),Buffer.from(shot.data,'base64'));
console.log('Initial layout',await evaluate('JSON.stringify({header:document.querySelector("h1").getBoundingClientRect().toJSON(),button:document.querySelector(".update-product").getBoundingClientRect().toJSON(),nav:document.querySelector("nav").getBoundingClientRect().toJSON(),overflow:document.documentElement.scrollWidth>innerWidth})'));
await evaluate('document.querySelector("[data-action=report-edit]").click()');
check('Open product editor',await evaluate('document.querySelector("h1").textContent==="Chỉnh sửa sản phẩm"'));
await evaluate('document.querySelector("[name=price]").value="5500";document.querySelector("[data-form=product-edit]").requestSubmit()');
check('Update resolves selected report',await evaluate('document.querySelector("[role=tab][aria-selected=true]").textContent==="Đã xử lý" && document.querySelectorAll(".report-card").length===1'));
await evaluate('document.querySelector("nav [data-page=home]").click()');
check('Home navigation',await evaluate('document.querySelector("h1").textContent==="Tìm sản phẩm nhanh"'));
shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(new URL('./verification/home.png',import.meta.url),Buffer.from(shot.data,'base64'));
await evaluate('document.querySelector("[name=query]").value="Sữa";document.querySelector("[data-form=search]").requestSubmit()');
check('Search returns three milk products',await evaluate('document.querySelectorAll(".product-row").length===3'));
await evaluate('document.querySelector("[data-action=product][data-id=vina]").click()');
check('Product detail',await evaluate('document.querySelector("h2").textContent==="Sữa Vinamilk"'));
check('Owner has no save-for-later button',await evaluate('!document.querySelector("[data-action=save]")'));
await evaluate('setRole("guest");render();document.querySelector("[data-action=save]").click()');
check('Guest save requires login',await evaluate('state.page==="login"'));
await evaluate('setRole("customer");go("product",{product:"vina"});document.querySelector("[data-action=save]").click();go("saved")');
check('Unsave updates saved list',await evaluate('document.querySelectorAll(".product-row").length===3'));
await evaluate('document.querySelector("nav [data-page=home]").click();document.querySelector("[data-action=history-item][data-id=vina]").click();document.querySelector("[data-action=feedback]").click()');
check('Feedback modal opens',await evaluate('document.querySelector("dialog").open'));
await evaluate('document.querySelector("dialog textarea").value="Kiểm tra vị trí";document.querySelector("[data-form=feedback]").requestSubmit()');
check('Submit feedback closes dialog',await evaluate('!document.querySelector("dialog").open'));
await evaluate('document.querySelector("nav [data-page=map]").click()');
check('Map shelves',await evaluate('document.querySelectorAll(".shelf").length===9'));
await evaluate('applyAccount(Auth.current());go("account");document.querySelector("[data-page=manage]").click();document.querySelector("[data-action=add]").click()');
await evaluate('for(const [key,value] of Object.entries({name:"Sản phẩm kiểm tra",description:"Mô tả kiểm tra",price:"12000",aisle:"2",shelf:"B2"})){document.querySelector(`[name="${key}"]`).value=value}document.querySelector("[data-form=product-edit]").requestSubmit()');
check('Add product',await evaluate('document.querySelectorAll(".product-row").length===5'));
await evaluate('document.querySelector(".product-row:last-child [data-action=delete]").click();document.querySelector("[data-action=confirm-delete]").click()');
check('Delete product',await evaluate('document.querySelectorAll(".product-row").length===4'));
for(const width of [320,390,768]){
 await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<600});
 for(const page of ['reports','home','search','product','account','edit','map','saved','manage','login','register','forgot','otp','reset','profile','profile-edit']){
  await evaluate(`go(${JSON.stringify(page)})`);
  const info=await evaluate('JSON.stringify({overflow:document.documentElement.scrollWidth>innerWidth,broken:Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth).length})');
  const parsed=JSON.parse(info);check(`${page} at ${width}px`,!parsed.overflow&&!parsed.broken);
 }
}
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
const routes = await evaluate('pageRoutes');
for (const [page, filename] of Object.entries(routes)) {
  await send('Page.navigate', {url:`http://127.0.0.1:8080/page/${filename}.html`});
  const deadline = Date.now() + 15000;
  let ready = false;
  while(Date.now() < deadline) {
    try { ready = await evaluate(`document.querySelector('#app[aria-busy="false"]') !== null && document.querySelector('h1') !== null && state.page === ${JSON.stringify(page)}`); } catch {}
    if(ready) break;
    await new Promise(resolve=>setTimeout(resolve,50));
  }
  check(`Direct page entry: ${filename}.html`, ready);
}
check('Component cache contains only HTML fragments', await evaluate('Array.from(document.scripts).every(s=>!s.closest("#app"))'));
await evaluate('Auth.logout();applyAccount(null);go("map")');
check('Guest sees overview without route, target or editor', await evaluate('document.querySelector("[data-map-mode=overview]") && !document.querySelector(".route-svg") && !document.querySelector(".shelf.active") && !document.querySelector("#screen [data-page=map-edit]")'));
check('Overview has no back button',await evaluate('!document.querySelector(".page-header [data-action=back]")'));
await evaluate('go("map-edit")');
check('Guest cannot open map editor through navigation', await evaluate('state.page==="map" && !document.querySelector(".stepper")'));
await send('Page.navigate',{url:'http://127.0.0.1:8080/page/suabando.html'});
await waitForApp('map-page');
check('Guest direct editor URL redirects to overview',await evaluate('location.pathname==="/page/bando.html" && state.role==="guest" && !document.querySelector(".stepper")'));
await evaluate('go("product",{product:"vina"});document.querySelector("[data-action=directions]").click()');
check('Product action starts directions to selected shelf',await evaluate('state.mapMode==="directions" && document.querySelector(".shelf.active").dataset.value==="A3" && location.search.includes("mode=directions")'));
check('Directions retains back button',await evaluate('!!document.querySelector(".page-header [data-action=back]")'));
const routeA=await evaluate('document.querySelector(".route-svg path").getAttribute("d")');
await evaluate('go("product",{product:"hao"});document.querySelector("[data-action=directions]").click()');
check('Changing product updates route and destination',await evaluate(`document.querySelector('.shelf.active').dataset.value==='B1' && document.querySelector('.route-svg path').getAttribute('d')!==${JSON.stringify(routeA)}`));
check('Direction step resets on new destination',await evaluate('state.step===0'));
await evaluate('document.querySelector("nav [data-page=map]").click()');
check('Map tab always returns to overview',await evaluate('state.mapMode==="overview" && !document.querySelector(".route-svg") && !location.search.includes("mode=" )'));
await evaluate('setRole("customer");go("map")');
check('Signed-in customer has no map edit access',await evaluate('!document.querySelector("#screen [data-page=map-edit]")'));
await evaluate('go("map-edit")');
check('Signed-in customer editor guard',await evaluate('state.page==="map"'));
await evaluate('setRole("owner");go("map");document.querySelector("#screen [data-page=map-edit]").click()');
check('Owner can enter map editor',await evaluate('state.page==="map-edit" && document.querySelectorAll(".stepper").length===2'));
await evaluate('document.querySelector("[data-action=resize-map][data-key=cols][data-value=\\"1\\"]").click()');
check('Owner changes shelf layout',await evaluate('document.querySelectorAll(".shelf").length===12'));
check('Draft does not change saved layout',await evaluate('state.cols===3 && mapDraft.cols===4'));
await evaluate('document.querySelector("[data-action=save-map]").click()');
check('Overview uses updated shelf layout',await evaluate('document.querySelectorAll(".shelf").length===12'));
for(const [role,mode] of [['guest','overview'],['guest','directions'],['owner','edit']]){
 await evaluate(`setRole(${JSON.stringify(role)});go(${JSON.stringify(mode==='edit'?'map-edit':'map')},{mapMode:${JSON.stringify(mode)},product:'vina'})`);
 const capture=await send('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(new URL(`./verification/map-${mode}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
}
for(const [width,height] of [[320,568],[390,844],[768,650]]){
 await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
 for(const page of ['home','map','edit','manage']){
  await evaluate(`go(${JSON.stringify(page)})`);
  console.log('VIEWPORT',width,height,page,await evaluate('JSON.stringify({h:innerHeight,shell:document.querySelector(".app-shell").getBoundingClientRect().height,nav:document.querySelector("nav").getBoundingClientRect().bottom,doc:document.documentElement.scrollHeight,sw:document.querySelector("#screen").scrollWidth,cw:document.querySelector("#screen").clientWidth})'));
  check(`100dvh shell and bottom nav: ${page} ${width}x${height}`,await evaluate('Math.abs(document.querySelector(".app-shell").getBoundingClientRect().height-innerHeight)<1 && Math.abs(document.querySelector("nav").getBoundingClientRect().bottom-innerHeight)<1 && document.documentElement.scrollHeight<=innerHeight && document.querySelector("#screen").scrollWidth<=document.querySelector("#screen").clientWidth'));
 }
}
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await evaluate('Auth.logout();applyAccount(null);go("map")');
check('All visible controls use shared primitives',await evaluate('Array.from(document.querySelectorAll("#app button,#app a,#app input,#app textarea,#app select")).every(e=>e.dataset.ui)'));
check('Navigation uses real links with page URLs',await evaluate('Array.from(document.querySelectorAll("nav [data-action=go]")).every(e=>e.tagName==="A"&&e.href.includes("/page/"))'));
check('Primitive text escapes content',await evaluate('UI.render("text",{text:"<script>bad</script>",tag:"p"}).includes("&lt;script&gt;")'));
check('Primitive color props and variants',await evaluate('(()=>{const e=UI.create("button",{text:"Lưu",variant:"primary",background:"#123456",color:"white"});return e.dataset.variant==="primary"&&e.style.getPropertyValue("--control-bg")==="#123456"&&e.textContent==="Lưu"})()'));
check('SVG paths preserved',await evaluate('document.querySelector("nav svg path")!==null'));
check('Position marker matches legend size, core, border and ring',await evaluate('(()=>{const a=getComputedStyle(document.querySelector(".user-position")),b=getComputedStyle(document.querySelector(".legend-position"));return ["width","height","backgroundColor","borderWidth","borderColor","borderRadius","boxShadow"].every(k=>a[k]===b[k])})()'));
check('Shelf legend matches map fill and border',await evaluate('(()=>{const a=getComputedStyle(document.querySelector(".shelf")),b=getComputedStyle(document.querySelector(".legend-shelf"));return ["backgroundColor","borderColor","borderWidth"].every(k=>a[k]===b[k])})()'));
await evaluate('go("map",{mapMode:"directions",product:"vina"})');
check('Route has only one position marker',await evaluate('document.querySelectorAll(".user-position").length===1 && !document.querySelector(".route-svg circle")'));
check('Destination legend matches target shelf',await evaluate('(()=>{const a=getComputedStyle(document.querySelector(".shelf.active")),b=getComputedStyle(document.querySelector(".legend-destination"));return ["backgroundColor","borderColor","borderWidth"].every(k=>a[k]===b[k])})()'));
await evaluate('go("saved")');
check('Saved root page has no back button',await evaluate('state.page==="saved" && !document.querySelector(".page-header [data-action=back]")'));
await evaluate('Auth.logout();applyAccount(null);go("account")');
check('Guest account has one login action and no registration shortcut',await evaluate('document.querySelectorAll("#screen [data-page=login]").length===1 && !document.querySelector("#screen [data-page=register]")'));
await evaluate('document.querySelector("#screen [data-page=login]").click()');
check('Registration remains accessible from login',await evaluate('state.page==="login" && !!document.querySelector("#screen [data-page=register]")'));
await evaluate('go("home")');
check('Seven categories in horizontally scrollable row',await evaluate('document.querySelectorAll(".category").length===7 && document.querySelector(".categories").scrollWidth>document.querySelector(".categories").clientWidth && Array.from(document.querySelectorAll(".category")).every(e=>e.scrollWidth<=e.clientWidth)'));
check('Category row scrolls to last item',await evaluate('(()=>{const row=document.querySelector(".categories");row.scrollLeft=row.scrollWidth;return row.scrollLeft>0})()'));
await evaluate('document.querySelector(".category[data-value=\\"Sữa\\"]").click()');
check('Milk category contains only milk products',await evaluate('filteredProducts().length===3 && filteredProducts().every(p=>p.category==="Sữa")'));
check('Home and filters use the same categories',await evaluate('document.querySelectorAll(".chip").length===productCategories.length+1'));
check('Filtering preserves strip DOM, scroll and focus',await evaluate('(()=>{const strip=document.querySelector(".filters"),input=document.querySelector(".search-box input");strip.scrollLeft=strip.scrollWidth;const x=strip.scrollLeft,chip=strip.querySelector("[data-value=\\"Chăm sóc cá nhân\\"]");chip.focus({preventScroll:true});chip.click();return strip===document.querySelector(".filters")&&input===document.querySelector(".search-box input")&&Math.abs(strip.scrollLeft-x)<1&&document.activeElement===chip&&state.category==="Chăm sóc cá nhân"})()'));
await evaluate('(async()=>{applyAccount(await Auth.login({phone:"0300000000",password:"admin123"}));go("edit",{product:"hao"})})()');
check('Product editor offers all categories',await evaluate('document.querySelector("[name=category]").options.length===7'));
await evaluate('document.querySelector("[name=category]").value="Đồ ăn vặt";document.querySelector("[data-form=product-edit]").requestSubmit();go("search",{query:"",category:"Đồ ăn vặt"})');
check('Editing category updates filter results',await evaluate('filteredProducts().length===1 && filteredProducts()[0].id==="hao"'));
await evaluate('go("search",{query:"",category:"Chăm sóc cá nhân"})');
check('Empty category has helpful empty state',await evaluate('!document.querySelector(".product-row") && !!document.querySelector(".empty")'));
await evaluate('go("home");document.querySelector("[data-action=scan]").click()');
check('Search opens shared scanner page',await evaluate('state.page==="scanner" && scanPurpose==="search" && location.pathname.endsWith("quetma.html")'));
await evaluate('products.find(p=>p.id==="vina").barcode="TEST-VINA";receiveBarcode("TEST-VINA")');
check('Search scan returns matching results',await evaluate('state.page==="search" && state.query==="Sữa Vinamilk" && !!document.querySelector(".product-row")'));
await evaluate('setRole("owner");go("map-edit")');
check('Map save disabled before changes',await evaluate('document.querySelector("[data-action=save-map]").disabled'));
await evaluate('document.querySelector("[data-action=resize-map][data-key=rows][data-value=\\"1\\"]").click();go("home")');
check('Leaving dirty map requires confirmation',await evaluate('state.page==="map-edit"&&document.querySelector("dialog").open&&!!document.querySelector("[data-action=discard-map]")'));
await evaluate('document.querySelector("[data-action=close-modal]").click()');
check('Continue editing preserves draft',await evaluate('mapDraft.rows===4&&state.rows===3'));
await evaluate('document.querySelector("[data-action=cancel-map]").click();document.querySelector("[data-action=discard-map]").click()');
check('Discard leaves saved layout unchanged',await evaluate('state.page==="map"&&state.rows===3&&mapDraft===null'));
await evaluate('go("map-edit");document.querySelector("[data-action=resize-map][data-key=cols][data-value=\\"-1\\"]").click();document.querySelector("[data-action=resize-map][data-key=cols][data-value=\\"-1\\"]").click();document.querySelector("[data-action=save-map]").click()');
check('Cannot delete occupied shelf',await evaluate('state.page==="map-edit"&&state.cols===4&&document.querySelector("#map-error").textContent.includes("A3")'));
await evaluate('document.querySelector("[data-action=cancel-map]").click();document.querySelector("[data-action=discard-map]").click()');
console.log(JSON.stringify({checks,errors},null,2));
fs.writeFileSync(new URL('./verification/checks.json',import.meta.url),JSON.stringify({checks,errors},null,2));
await evaluate(`localStorage.setItem('ux-store-data-v1',${JSON.stringify(previousStore)});loadData();go('home')`);
ws.close();
if(errors.length)process.exitCode=1;
