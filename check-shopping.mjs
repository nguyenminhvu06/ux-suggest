import fs from 'node:fs';
const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();const ws=new WebSocket(tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080')).webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const t=pending.get(m.id);pending.delete(m.id);m.error?t.reject(m.error):t.resolve(m.result)}};const send=(method,params)=>new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}))});const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
await send('Network.enable',{});await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Page.navigate',{url:'http://127.0.0.1:8080/page/danhsachmuasam.html'});for(let i=0;i<100;i++){try{if(await run('!!document.querySelector("#app[aria-busy=false]")'))break}catch{}await new Promise(r=>setTimeout(r,50))}
const checks=await run(`(()=>{
 const snapshot=localStorage.getItem('ux-store-data-v1'),originalHistory=structuredClone(historyItems),originalRole=state.role,checks=[];const ok=(name,value)=>{checks.push({name,passed:!!value});if(!value)throw Error(name)};
 try{
  setRole('customer');shopping=[];go('shopping');ok('Empty shopping list',!!document.querySelector('.empty'));
  for(const id of ['vina','th','hao']){go('product',{product:id});document.querySelector('[data-action=add-shopping]').click()}
  ok('Add three products',shopping.length===3);go('shopping');ok('Shopping list has no quantity inputs',!document.querySelector('.shopping-items input'));go('product',{product:'vina'});document.querySelector('[data-action=add-shopping]').click();ok('Duplicate does not add quantity or duplicate item',shopping.length===3);ok('Toast contains no clickable link',!document.querySelector('#toast a'));ok('Detail has shopping entry',!!document.querySelector('.shopping-entry'));go('search');ok('Search has shopping entry',!!document.querySelector('.shopping-entry'));
  go('home');ok('Home shopping shortcut shows correct count',document.querySelector('.home-title-row .shopping-count').textContent==='3');document.querySelector('.home-title-row .shopping-entry').click();ok('Home shortcut opens shopping list',state.page==='shopping');
  ok('Shopping list only has route as main action',!document.querySelector('[data-action=shopping-add-more]')&&document.querySelector('[data-action=start-shopping-route]').classList.contains('primary'));
  go('search',{query:'Sữa',category:'Tất cả'});const quick=document.querySelector('.shopping-quick-add');const oldCount=shopping.length;quick.click();ok('Quick add stays in results and avoids duplicate',state.page==='search'&&shopping.length===oldCount&&!!quick.querySelector('svg path[d="M14 8v5m-2.5-2.5h5"]')&&!quick.querySelector('.quick-add-mark')&&!quick.hasAttribute('aria-pressed'));
  for(const origin of ['home','search','product']){
    go(origin,{product:'vina',query:'Sữa',category:'Sữa'});document.querySelector('.shopping-entry').click();
    ok('Shopping back button visible from '+origin,!!document.querySelector('.page-header [data-action=back]'));
    document.querySelector('.page-header [data-action=back]').click();ok('Shopping back restores '+origin,state.page===origin&&state.query==='Sữa'&&state.product==='vina');
  }
  loadData();ok('List persists',shopping.length===3);
  const before=products.map(p=>[p.id,p.shelfQty,p.warehouseQty]);go('shopping-route');ok('Same shelf and face grouped',shoppingRoute.stops.length===new Set(shopping.map(i=>locationKey(products.find(p=>p.id===i.id)))).size);
  ok('Finite route paths',shoppingRoute.stops.every(s=>s.points.length>1)&&Number.isFinite(shoppingRoute.distance));
  const firstKey=shoppingRoute.stops[0].key,initialStops=shoppingRoute.stops.length;const firstIds=shopping.filter(i=>locationKey(products.find(p=>p.id===i.id))===firstKey).map(i=>i.id);
  document.querySelector('[data-action=pick-shopping-stop]').click();ok('Completing stop removes picked products',shoppingRoute.stops.length===initialStops-1&&firstIds.every(id=>!shopping.some(i=>i.id===id)));
  go('shopping');ok('Back list contains only unpicked products',document.querySelectorAll('.shopping-item').length===shopping.length&&shopping.every(i=>!i.picked));loadData();ok('Picked product removal persists',firstIds.every(id=>!shopping.some(i=>i.id===id)));
  shoppingRoute=null;go('shopping-route');while(shoppingRoute.stops.length)document.querySelector('[data-action=pick-shopping-stop]').click();ok('All stops completed with empty shopping list',shopping.length===0&&shoppingRoute.stops.length===0);
  ok('Picking does not decrement inventory',JSON.stringify(before)===JSON.stringify(products.map(p=>[p.id,p.shelfQty,p.warehouseQty])));
  const q=StoreRouting.plan(3,3,['A1','A1','Z9']);ok('Invalid shelves excluded and duplicates merged',q.stops.length===1&&q.unreachable.includes('Z9|A'));
  shopping=[{id:'dutch',quantity:1,picked:false}];invalidateShoppingRoute();go('shopping-route');ok('Out of stock excluded from route',shoppingRoute.stops.length===0&&document.querySelector('.empty'));
  historyItems=Array.from({length:7},(_,i)=>({id:'recent-'+i,name:'Sản phẩm '+i,location:'Kệ A1'}));go('home');
  ok('Home shows only five recent searches',document.querySelectorAll('.history-list .history-row').length===5);
  ok('Recent searches has All link beside title',document.querySelector('.recent-search-heading h2').textContent==='Tìm kiếm gần đây'&&document.querySelector('.recent-search-heading [data-page=history]').textContent==='Tất cả'&&!document.body.textContent.includes('Xem tất cả lịch sử'));
  setRole('guest');go('map');const panel=document.querySelector('.map-summary'),button=panel.nextElementSibling;
  ok('Map summary has spacing before find-product button',button.textContent==='Tìm sản phẩm'&&button.getBoundingClientRect().top-panel.getBoundingClientRect().bottom>=15);
  return checks;
 }finally{localStorage.setItem('ux-store-data-v1',snapshot);loadData();historyItems=originalHistory;setRole(originalRole);invalidateShoppingRoute();go('shopping')}
})()`);console.log(checks);fs.writeFileSync(new URL('./verification/shopping-checks.json',import.meta.url),JSON.stringify(checks,null,2));ws.close();
