import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';

const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
const checks=[];
const test=async(name,run)=>{await run();checks.push(name);};
const memory=()=>{const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};};
const listeners={};
const ctx={window:{},localStorage:memory(),sessionStorage:memory(),crypto:webcrypto,TextEncoder,structuredClone,document:{addEventListener:(name,handler)=>{listeners[name]=handler;}}};
vm.createContext(ctx);
for(const file of ['auth.js','inventory.js']){vm.runInContext(fs.readFileSync(new URL('./'+file,import.meta.url),'utf8'),ctx);Object.assign(ctx,ctx.window);}
for(const name of ['clearFormError','showFormError','updateFormErrorOnInput']){const start=app.indexOf(`function ${name}(`),end=app.indexOf('\nfunction ',start+1);assert(start>=0&&end>start);vm.runInContext(app.slice(start,end),ctx);}
const nativeStart=app.indexOf("document.addEventListener('invalid',"),nativeEnd=app.indexOf('},true);',nativeStart)+9;vm.runInContext(app.slice(nativeStart,nativeEnd),ctx);
const authStart=app.indexOf("  if(['profile','login','register','forgot','otp','reset','change-password'].includes(type))"),authEnd=app.indexOf("\n});\ndocument.addEventListener('input'",authStart);assert(authStart>=0&&authEnd>authStart);vm.runInContext('async function submitAuth(){'+app.slice(authStart,authEnd)+'}',ctx);

function makeForm(names){
  const controls={},error={textContent:''},submit={disabled:false};
  const form={dataset:{},isConnected:true,elements:{namedItem:name=>controls[name]},querySelector:s=>s==='#form-error'?error:s==='[type=submit]'?submit:null,querySelectorAll:()=>Object.values(controls).filter(c=>c.hasAttribute('data-form-error'))};
  for(const name of names){const attributes=new Map();const field={name,value:'',validity:{valid:true},setAttribute:(k,v)=>attributes.set(k,String(v)),getAttribute:k=>attributes.get(k)??null,removeAttribute:k=>attributes.delete(k),hasAttribute:k=>attributes.has(k),closest:s=>s==='form[data-form]'?form:null,matches:s=>s==='input,textarea,select'};controls[name]=field;form.elements[name]=field;}
  return {form,controls,error,submit};
}
async function capture(run){try{await run();assert.fail('Expected a validation error');}catch(error){if(error.code==='ERR_ASSERTION')throw error;return error;}}
const fields=error=>Array.from(error.fields||[]);
const Auth=ctx.Auth;
await Auth.register({name:'Error test',phone:'0911111111',password:'correct123'});
let loginError,forgotError,otpError,mismatchError;

await test('Invalid phone format identifies only the phone field',async()=>assert.deepEqual(fields(await capture(()=>Auth.requestReset('123'))),['phone']));
await test('Unknown recovery phone identifies only the phone field',async()=>{forgotError=await capture(()=>Auth.requestReset('0999999999'));assert.deepEqual(fields(forgotError),['phone']);});
await test('Generic login failure marks both credential fields',async()=>{loginError=await capture(()=>Auth.login({phone:'0911111111',password:'wrong123'}));assert.deepEqual(fields(loginError),['phone','password']);});
await test('Duplicate registration leaves name/password unmarked',async()=>assert.deepEqual(fields(await capture(()=>Auth.register({name:'Another',phone:'0911111111',password:'correct123'}))),['phone']));
await test('Incorrect OTP identifies all six digits',async()=>{Auth.requestReset('0911111111');otpError=await capture(()=>Auth.verify('123456'));assert.deepEqual(fields(otpError),Array.from({length:6},(_,i)=>'digit'+i));});
await test('Password mismatch marks confirmation and depends on both values',async()=>{Auth.verify('111111');mismatchError=await capture(()=>Auth.reset('newpass123','different123'));assert.deepEqual(fields(mismatchError),['confirm']);assert.deepEqual(Array.from(mismatchError.relatedFields),['password','confirm']);});
await test('Incorrect current password marks the current-password field',async()=>assert.deepEqual(fields(await capture(()=>Auth.changePassword({currentPassword:'wrong123',password:'newpass123',confirm:'newpass123'}))),['currentPassword']));
await test('Reusing the current password marks the new-password field',async()=>assert.deepEqual(fields(await capture(()=>Auth.changePassword({currentPassword:'correct123',password:'correct123',confirm:'correct123'}))),['password']));
await test('Short password and empty name identify their own controls',async()=>{assert.deepEqual(fields(await capture(()=>Auth.register({name:'Another',phone:'0922222222',password:'123'}))),['password']);assert.deepEqual(fields(await capture(()=>Auth.updateProfile({name:'  '}))),['name']);});
await test('Recovery error adds invalid state and preserves existing hint association',()=>{const {form,controls,error}=makeForm(['phone']);controls.phone.setAttribute('aria-describedby','phone-hint');ctx.showFormError(form,forgotError);assert.equal(controls.phone.getAttribute('aria-invalid'),'true');assert.equal(controls.phone.getAttribute('aria-describedby'),'phone-hint form-error');assert.equal(error.textContent,forgotError.message);});
await test('Editing an unrelated field keeps the current error visible',()=>{const {form,controls,error}=makeForm(['phone','name']);ctx.showFormError(form,forgotError);ctx.updateFormErrorOnInput(controls.name);assert.equal(controls.phone.getAttribute('aria-invalid'),'true');assert.equal(error.textContent,forgotError.message);});
await test('Editing a related field clears its error but retains permanent hints',()=>{const {form,controls,error}=makeForm(['phone']);controls.phone.setAttribute('aria-describedby','phone-hint');ctx.showFormError(form,forgotError);ctx.updateFormErrorOnInput(controls.phone);assert.equal(controls.phone.getAttribute('aria-invalid'),null);assert.equal(controls.phone.getAttribute('aria-describedby'),'phone-hint');assert.equal(error.textContent,'');});
await test('Editing one OTP digit clears the old six-digit group error',()=>{const {form,controls,error}=makeForm(Array.from({length:6},(_,i)=>'digit'+i));ctx.showFormError(form,otpError);assert(Object.values(controls).every(c=>c.getAttribute('aria-invalid')==='true'));ctx.updateFormErrorOnInput(controls.digit2);assert(Object.values(controls).every(c=>!c.hasAttribute('aria-invalid')));assert.equal(error.textContent,'');});
await test('Changing the original password also clears a confirmation mismatch',()=>{const {form,controls}=makeForm(['password','confirm']);ctx.showFormError(form,mismatchError);assert(!controls.password.hasAttribute('aria-invalid'));assert.equal(controls.confirm.getAttribute('aria-invalid'),'true');ctx.updateFormErrorOnInput(controls.password);assert(!controls.confirm.hasAttribute('aria-invalid'));});
await test('System failures do not falsely mark editable fields',()=>{const {form,controls,error}=makeForm(['phone','password']);ctx.showFormError(form,loginError);ctx.showFormError(form,new Error('Không lưu được tài khoản.'));assert(Object.values(controls).every(c=>!c.hasAttribute('aria-invalid')));assert.equal(error.textContent,'Không lưu được tài khoản.');});
await test('Native required/pattern validation receives a red-border state',()=>{const {controls}=makeForm(['phone']);controls.phone.validity.valid=false;listeners.invalid({target:controls.phone});assert.equal(controls.phone.getAttribute('aria-invalid'),'true');controls.phone.validity.valid=true;ctx.updateFormErrorOnInput(controls.phone);assert(!controls.phone.hasAttribute('aria-invalid'));});
await test('The real login submit catch renders field-level errors and re-enables submit',async()=>{const mock=makeForm(['phone','password']);Object.assign(ctx,{form:mock.form,type:'login',data:{phone:'0911111111',password:'wrong123'},state:{page:'login'},toast:()=>{},applyAccount:()=>{},go:()=>{throw Error('Unexpected navigation');}});await ctx.submitAuth();assert.equal(mock.error.textContent,loginError.message);assert.equal(mock.controls.phone.getAttribute('aria-invalid'),'true');assert.equal(mock.controls.password.getAttribute('aria-invalid'),'true');assert.equal(mock.submit.disabled,false);});
await test('The real recovery submit catch marks only the failed phone field',async()=>{const mock=makeForm(['phone']);Object.assign(ctx,{form:mock.form,type:'forgot',data:{phone:'0999999999'},state:{page:'forgot'}});await ctx.submitAuth();assert.equal(mock.controls.phone.getAttribute('aria-invalid'),'true');assert.equal(mock.error.textContent,forgotError.message);});

const data={products:[{id:'p',name:'Milk',saleStatus:'active',shelfQty:12,warehouseQty:24}],movements:[]},owner={role:'owner',name:'Owner'};
await test('Overselling one source marks its editable quantity',async()=>assert.deepEqual(fields(await capture(()=>ctx.Inventory.apply(data,[{id:'p',source:'shelf',total:13}],'sale',owner))),['total']));
await test('Split-sale errors identify the individual failing source',async()=>{assert.deepEqual(fields(await capture(()=>ctx.Inventory.apply(data,[{id:'p',source:'both',total:40,warehouse:30}],'sale',owner))),['warehouse']);assert.deepEqual(fields(await capture(()=>ctx.Inventory.apply(data,[{id:'p',source:'both',total:15,warehouse:2}],'sale',owner))),['shelf']);});
await test('Count and transfer validation preserve the relevant field names',async()=>{assert.deepEqual(fields(await capture(()=>ctx.Inventory.apply(data,[{id:'p',shelfQty:12,warehouseQty:-1}],'count',owner,'Review'))),['warehouseQty']);assert.deepEqual(fields(await capture(()=>ctx.Inventory.apply(data,[{id:'p',amount:25}],'transfer',owner))),['amount']);});
await test('Field-error metadata does not change valid inventory updates',()=>{const next=ctx.Inventory.apply(data,[{id:'p',source:'both',total:5,warehouse:3}],'sale',owner);assert.equal(next.products[0].shelfQty,10);assert.equal(next.products[0].warehouseQty,21);assert.equal(data.products[0].shelfQty,12);});
console.log(JSON.stringify({passed:checks.length,checks},null,2));
