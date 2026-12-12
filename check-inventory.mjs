import fs from 'node:fs';
const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();const ws=new WebSocket(tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080')).webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let id=0;const tasks=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const t=tasks.get(m.id);tasks.delete(m.id);m.error?t.reject(m.error):t.resolve(m.result)}};const send=(method,params)=>new Promise((resolve,reject)=>{const i=++id;tasks.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}))});
await send('Network.enable',{});await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Page.navigate',{url:'http://127.0.0.1:8080/page/quanlysoluong.html'});
async function run(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
for(let i=0;i<100;i++){try{if(await run('document.querySelector("#app[aria-busy=false]")!==null'))break}catch{}await new Promise(r=>setTimeout(r,50))}
const checks=await run(`(async()=>{
 const checks=[],snapshot=localStorage.getItem('ux-store-data-v1'),session=sessionStorage.getItem('ux-account-id');
 const ok=(name,value)=>{checks.push({name,passed:!!value});if(!value)throw Error(name)};
 try{
  const actor=await Auth.login({phone:'0300000000',password:'admin123'});applyAccount(actor);go('inventory');
  ok('Owner stock screen',!!document.querySelector('.inventory-row'));
  const p=products.find(p=>p.id==='vina');p.shelfQty=12;p.warehouseQty=24;saveData();
  const initial=inventoryData();const wrong=[{id:'vina',total:2,source:'both',warehouse:1},{id:'th',total:999999,source:'shelf'}];let rejected=false;try{Inventory.apply(initial,wrong,'sale',actor)}catch{rejected=true}ok('Multi-product failure is atomic',rejected&&p.shelfQty===12&&p.warehouseQty===24);
  document.querySelector('nav [data-page=sales]').click();ok('Sales is independent root page',state.page==='sales'&&!document.querySelector('.inventory-tabs')&&!document.querySelector('.page-header [data-action=back]'));document.querySelector('[name=product]').value='vina';document.querySelector('[data-action=add-sale]').click();
  addSaleProduct('vina');ok('Repeated product increments quantity instead of duplicating',saleLines.length===1&&Number(saleLines[0].total)===2);
  const el=document.querySelector('.sale-line');el.querySelector('[name=total]').value=2;el.querySelector('[name=source]').value='both';el.querySelector('[name=warehouse]').value=1;el.querySelector('[name=source]').dispatchEvent(new Event('change',{bubbles:true}));
  ok('Split source shows computed shelf quantity',!el.querySelector('.sale-split').hidden&&el.querySelector('.sale-shelf-count').textContent==='1');
  document.querySelector('[data-form=sale]').requestSubmit();ok('Split sale subtracts each source',products.find(p=>p.id==='vina').shelfQty===11&&products.find(p=>p.id==='vina').warehouseQty===23);
  ok('Sale creates history and clears draft',movements[0].type==='sale'&&saleLines.length===0);
  commitInventory(Inventory.undo(inventoryData(),movements[0].id,actor));ok('Undo restores stock',products.find(p=>p.id==='vina').shelfQty===12&&products.find(p=>p.id==='vina').warehouseQty===24);
  commitInventory(Inventory.apply(inventoryData(),[{id:'vina',amount:5}],'receive',actor));ok('Receive adds warehouse',products.find(p=>p.id==='vina').warehouseQty===29);
  commitInventory(Inventory.apply(inventoryData(),[{id:'vina',amount:4}],'transfer',actor));ok('Transfer preserves total',products.find(p=>p.id==='vina').shelfQty===16&&products.find(p=>p.id==='vina').warehouseQty===25);
  rejected=false;try{Inventory.apply(inventoryData(),[{id:'vina',shelfQty:0,warehouseQty:2}],'count',actor,'')}catch{rejected=true}ok('Count requires reason',rejected);
  commitInventory(Inventory.apply(inventoryData(),[{id:'vina',shelfQty:0,warehouseQty:2}],'count',actor,'Kiểm kê cuối ngày'));
  go('product',{product:'vina'});ok('Customer sees warehouse-only state',document.querySelector('.badge').textContent==='Còn trong kho'&&document.querySelector('[data-action=directions]').textContent==='Xem vị trí kệ');
  rejected=false;try{Inventory.apply(inventoryData(),[{id:'vina',amount:1}],'receive',{role:'customer'})}catch{rejected=true}ok('Customer cannot mutate inventory',rejected);
  loadData();ok('Quantities and movements survive reload',products.find(p=>p.id==='vina').warehouseQty===2&&movements.length>0);
  go('inventory');inventoryTab='history';render();ok('History screen renders',!!document.querySelector('.inventory-row'));
  return checks;
 }finally{localStorage.setItem('ux-store-data-v1',snapshot);loadData();if(session===null)sessionStorage.removeItem('ux-account-id');else sessionStorage.setItem('ux-account-id',session);applyAccount(Auth.current());go('home')}
})()`);
console.log(checks);fs.writeFileSync(new URL('./verification/inventory-checks.json',import.meta.url),JSON.stringify(checks,null,2));ws.close();
