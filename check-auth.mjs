import fs from 'node:fs';
const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();
const ws=new WebSocket(tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080')).webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
const send=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
await send('Page.navigate',{url:'http://127.0.0.1:8080/page/dangnhap.html'});
for(let i=0;i<100;i++){try{if(await run('!!document.querySelector("#app[aria-busy=false]") && typeof Auth!=="undefined"'))break;}catch{}await new Promise(r=>setTimeout(r,50));}
const result=await run(`(async()=>{
 const checks=[];const ok=(name,value)=>{checks.push({name,passed:!!value});if(!value)throw Error(name)};
 const original=localStorage.getItem('accounts'),session=localStorage.getItem('ux-account-id');
 async function submit(type,values){go(type);const form=document.querySelector('[data-form="'+type+'"]');for(const [key,value] of Object.entries(values))form.elements[key].value=value;form.requestSubmit();while(form.dataset.busy)await new Promise(r=>setTimeout(r,10));}
 try{
  localStorage.removeItem('accounts');Auth.logout();applyAccount(await Auth.init());
  ok('Default owner initialized once',JSON.parse(localStorage.accounts).length===1);
  await Auth.init();ok('Reinitialization does not duplicate owner',JSON.parse(localStorage.accounts).length===1);
  await submit('login',{phone:'0300000000',password:'wrong123'});ok('Incorrect password rejected',state.page==='login'&&!!document.querySelector('#form-error').textContent);
  await submit('login',{phone:'0300000000',password:'admin123'});ok('Owner login',state.role==='owner'&&state.profile.phone==='0300000000');
  Auth.logout();applyAccount(null);
  await submit('register',{name:'Test A',phone:'0911111111',password:'test123'});ok('Registration creates customer',state.role==='customer'&&state.profile.name==='Test A');
  await submit('register',{name:'Duplicate',phone:'0911111111',password:'test123'});ok('Duplicate phone rejected',state.page==='register'&&!!document.querySelector('#form-error').textContent);
  await submit('register',{name:'Test B',phone:'0922222222',password:'other123'});ok('Multiple accounts',JSON.parse(localStorage.accounts).length===3);
  await submit('login',{phone:'0911111111',password:'test123'});ok('Login switches correct profile',state.profile.name==='Test A');
  applyAccount(await Auth.init());ok('Session restores correct customer',state.role==='customer'&&state.profile.name==='Test A');
  go('map-edit');ok('Customer cannot edit map',state.page==='map');
  await submit('forgot',{phone:'0999999999'});ok('Unknown recovery phone rejected',state.page==='forgot'&&!!document.querySelector('#form-error').textContent);
  let blocked=false;try{await Auth.reset('new123','new123')}catch{blocked=true}ok('Reset requires OTP',blocked);
  await submit('forgot',{phone:'0911111111'});ok('Known phone enters OTP',state.page==='otp');
  await submit('otp',{digit0:'1',digit1:'2',digit2:'3',digit3:'4',digit4:'5',digit5:'6'});ok('Old OTP rejected',state.page==='otp'&&!!document.querySelector('#form-error').textContent);
  await submit('otp',{digit0:'1',digit1:'1',digit2:'1',digit3:'1',digit4:'1',digit5:'1'});ok('111111 OTP accepted',state.page==='reset');
  await submit('reset',{password:'newpass123',confirm:'different'});ok('Mismatched confirmation rejected',state.page==='reset');
  await submit('reset',{password:'newpass123',confirm:'newpass123'});ok('Reset completed',state.page==='reset-success');
  await submit('login',{phone:'0911111111',password:'test123'});ok('Old password no longer works',state.page==='login');
  await submit('login',{phone:'0911111111',password:'newpass123'});ok('New password works',state.role==='customer'&&state.profile.name==='Test A');
  await submit('login',{phone:'0922222222',password:'other123'});ok('Other account unaffected',state.profile.name==='Test B');
  ok('No plaintext passwords stored',JSON.parse(localStorage.accounts).every(a=>a.passwordHash&&a.salt&&!a.password));
  ok('Login has no role picker',!document.querySelector('[name=role]'));
  go('account');ok('Signed-in customer sees change-password settings',!!document.querySelector('[data-page=change-password]'));
  await submit('change-password',{currentPassword:'incorrect',password:'changed123',confirm:'changed123'});ok('Change password rejects wrong current password',state.page==='change-password'&&!!document.querySelector('#form-error').textContent);
  await submit('change-password',{currentPassword:'other123',password:'other123',confirm:'other123'});ok('Change password rejects same password',state.page==='change-password');
  await submit('change-password',{currentPassword:'other123',password:'changed123',confirm:'mismatch'});ok('Change password rejects mismatched confirmation',state.page==='change-password');
  await submit('change-password',{currentPassword:'other123',password:'changed123',confirm:'changed123'});ok('Change password succeeds and keeps session',state.page==='reset-success'&&Auth.current().phone==='0922222222');
  ok('Signed-in success closes to account',document.querySelector('.success-page [data-page=account]')?.textContent==='Đóng'&&!document.querySelector('.success-page [data-page=login]'));
  document.querySelector('.success-page [data-page=account]').click();ok('Closing success returns to account',state.page==='account'&&Auth.current().phone==='0922222222');
  await submit('login',{phone:'0922222222',password:'other123'});ok('Previous password invalid after change',state.page==='login');
  await submit('login',{phone:'0922222222',password:'changed123'});ok('Changed password logs in',state.page==='account');
  Auth.logout();applyAccount(null);go('account');ok('Guest has no change-password item',!document.querySelector('#screen [data-page=change-password]'));
  let denied=false;try{await Auth.changePassword({currentPassword:'changed123',password:'x123456',confirm:'x123456'})}catch{denied=true}ok('Guest cannot change password',denied);
  return checks;
 }finally{if(original===null)localStorage.removeItem('accounts');else localStorage.setItem('accounts',original);if(session===null)localStorage.removeItem('ux-account-id');else localStorage.setItem('ux-account-id',session);applyAccount(await Auth.init());go('home');}
})()`);
fs.writeFileSync(new URL('./verification/auth-checks.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));ws.close();
