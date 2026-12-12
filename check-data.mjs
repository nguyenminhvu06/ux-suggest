import fs from 'node:fs';
const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();
const ws=new WebSocket(tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080')).webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
const send=(method,params)=>new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
const r=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
const original={data:localStorage.getItem('ux-store-data-v1'),accounts:localStorage.getItem('accounts'),session:sessionStorage.getItem('ux-account-id')};
const checks=[];const ok=(name,value)=>{checks.push({name,passed:!!value});if(!value)throw Error(name)};
try{
 localStorage.setItem('unrelated-test','keep');AppData.reset();await Auth.init();loadData();applyAccount(null);go('home');
 ok('Seeds 21 products',products.length===21);
 ok('All seven categories have products',categoryNames.every(c=>products.some(p=>p.category===c)));
 ok('All shelves contain products',Array.from({length:3},(_,r)=>Array.from({length:3},(_,c)=>String.fromCharCode(65+r)+(c+1))).flat().every(s=>products.some(p=>p.shelf===s)));
 ok('Initial history and saved are empty',historyItems.length===0&&saved.size===0);
 ok('Default owner restored',JSON.parse(localStorage.accounts).length===1&&JSON.parse(localStorage.accounts)[0].phone==='0300000000');
 ok('Unrelated local data retained',localStorage.getItem('unrelated-test')==='keep');
 addHistory(products.find(p=>p.id==='omo'));addHistory(products.find(p=>p.id==='vina'));addHistory(products.find(p=>p.id==='omo'));
 ok('History deduplicated and ordered',historyItems.length===2&&historyItems[0].id==='omo');
 products[0].price=12345;saved.add('vina');state.rows=4;saveData();loadData();
 ok('Products persist',products[0].price===12345);
 ok('History persists',historyItems.length===2&&historyItems[0].id==='omo');
 ok('Saved products and map persist',saved.has('vina')&&state.rows===4);
 go('history');document.querySelector('[data-action=clear-history]').click();loadData();ok('Clear history persists',historyItems.length===0);
 go('account');ok('Reset available without login',state.role==='guest'&&!!document.querySelector('[data-action=reset-data]'));
 document.querySelector('[data-action=reset-data]').click();ok('Reset requires confirmation',document.querySelector('dialog').open&&!!document.querySelector('[data-action=confirm-reset-data]'));
 document.querySelector('[data-action=close-modal]').click();ok('Cancel leaves data unchanged',products[0].price===12345);
 return checks;
}finally{
 for(const [key,value] of [['ux-store-data-v1',original.data],['accounts',original.accounts]]){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
 if(original.session===null)sessionStorage.removeItem('ux-account-id');else sessionStorage.setItem('ux-account-id',original.session);
 localStorage.removeItem('unrelated-test');await Auth.init();loadData();applyAccount(Auth.current());go('home');
}})()`});
if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));
fs.writeFileSync(new URL('./verification/data-checks.json',import.meta.url),JSON.stringify(r.result.value,null,2));console.log(r.result.value);ws.close();
