import fs from 'node:fs';
const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();const tab=tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080'));const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let seq=0;const waiting=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const t=waiting.get(m.id);waiting.delete(m.id);m.error?t.reject(m.error):t.resolve(m.result)}};const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;waiting.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Page.navigate',{url:'http://127.0.0.1:8080/page/bando.html'});for(let i=0;i<200;i++){try{if(await run('!!document.querySelector("#app[aria-busy=false]")'))break}catch{}await new Promise(r=>setTimeout(r,50))}
const result=await run(`(async()=>{
 const snapshot=localStorage.getItem('ux-store-data-v1'),account=localStorage.getItem('ux-account-id'),checks=[];const ok=(name,value)=>{checks.push({name,passed:!!value});if(!value)throw Error(name)};
 try{
  applyAccount(await Auth.login({phone:'0300000000',password:'admin123'}));loadData();
  ok('Legacy products mapped to shelf IDs and faces',products.every(p=>p.shelfId&&['A','B'].includes(p.face)&&p.floor>=1));
  ok('Seed layout and product locations valid',Shelves.validate(shelves,products).length===0);
  go('edit',{product:'vina'});ok('Dependent position fields exist',!!document.querySelector('[name=shelfId]')&&!!document.querySelector('[name=face]')&&!!document.querySelector('[name=floor]'));
  ok('Direct stock inputs and no stock action buttons',!!document.querySelector('[name=shelfQty]')&&!!document.querySelector('[name=warehouseQty]')&&!document.querySelector('[data-action=quantity]'));
  let form=document.querySelector('[data-form=product-edit]');form.elements.face.value='B';form.elements.face.dispatchEvent(new Event('change',{bubbles:true}));form.elements.floor.value='3';form.elements.shelfQty.value='9';form.elements.warehouseQty.value='22';form.requestSubmit();
  ok('Save product face floor and direct quantities',state.page==='manage'&&products.find(p=>p.id==='vina').face==='B'&&products.find(p=>p.id==='vina').floor===3&&products.find(p=>p.id==='vina').shelfQty===9);
  go('map',{mapMode:'directions',product:'vina'});ok('Single route goes to correct face',!!document.querySelector('.route-svg path')&&document.querySelector('.directions').textContent.includes('Mặt B'));
  go('map-edit');ok('Independent shelves on editor',document.querySelectorAll('.physical-shelf').length===shelves.length&&!document.querySelector('[data-action=resize-map]'));
  const originalId=products.find(p=>p.id==='vina').shelfId;selectedShelfId=originalId;render();let props=document.querySelector('[data-form=shelf-properties]');const originalX=shelves.find(s=>s.id===originalId).x;props.elements.leftCell.value=Number(props.elements.leftCell.value)-1;props.elements.leftCell.dispatchEvent(new Event('change',{bubbles:true}));
  ok('Draft edit does not mutate live layout',shelves.find(s=>s.id===originalId).x===originalX&&mapDirty());
  document.querySelector('[data-action=save-map]').click();ok('Save moved shelf preserves product link',state.page==='map'&&products.find(p=>p.id==='vina').shelfId===originalId&&shelves.find(s=>s.id===originalId).x===originalX-Shelves.GRID);
  go('map-edit');selectedShelfId=originalId;render();props=document.querySelector('[data-form=shelf-properties]');props.elements.rotation.value='90';props.elements.rotation.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('[data-action=save-map]').click();
  ok('Rotation saved without relinking products',state.page==='map'&&shelves.find(s=>s.id===originalId).rotation===90&&products.find(p=>p.id==='vina').shelfId===originalId);
  go('map-edit');selectedShelfId=originalId;render();document.querySelector('[data-action=delete-shelf]').click();ok('Occupied shelf deletion blocked',mapDraft.shelves.some(s=>s.id===originalId));mapDraft=null;go('map');
  const p=products.find(p=>p.id==='vina'),q=products.find(p=>p.id==='th');q.shelfId=p.shelfId;q.shelf=p.shelf;q.face='A';q.shelfQty=5;shopping=[{id:p.id},{id:q.id}];invalidateShoppingRoute();go('shopping-route');
  ok('Shopping route splits A and B on same shelf',shoppingRoute.stops.length===2&&new Set(shoppingRoute.stops.map(s=>s.face)).size===2);
  const first=shoppingRoute.stops[0];document.querySelector('[data-action=pick-shopping-stop]').click();ok('Pick removes only current face products',shopping.length===1&&products.find(p=>p.id===shopping[0].id).face!==first.face);
  loadData();ok('New shelf fields persist',shelves.some(s=>s.id===originalId&&s.rotation===90));
  go('edit',{product:'vina'});ok('Editor content within phone pane',document.querySelector('#screen').scrollWidth<=document.querySelector('#screen').clientWidth);
  return checks;
 }finally{localStorage.setItem('ux-store-data-v1',snapshot);if(account===null)localStorage.removeItem('ux-account-id');else localStorage.setItem('ux-account-id',account);loadData();applyAccount(Auth.current());mapDraft=null;invalidateShoppingRoute();go('map');}
})()`);
for(const width of [320,390,768]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:700,deviceScaleFactor:1,mobile:width<600});
  await run('go("map")');
  const fits=await run('document.querySelector("#screen").scrollWidth<=document.querySelector("#screen").clientWidth');
  if(!fits)throw Error('Map overflow '+width);result.push({name:'Physical map fits '+width+'px',passed:true});
}
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
console.log(result);fs.writeFileSync(new URL('./verification/physical-shelves-checks.json',import.meta.url),JSON.stringify(result,null,2));
const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(new URL('./verification/physical-map.png',import.meta.url),Buffer.from(shot.data,'base64'));ws.close();
