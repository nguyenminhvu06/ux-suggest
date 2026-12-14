import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
const code=app.slice(app.indexOf('let saleCameraStream='),app.indexOf('\nfunction saleLineHTML('));
const checks=[];
function setup({available=true,formats=['ean_13'],denied=false}={}){
 const retry={hidden:false},message={textContent:'Old error',isConnected:true},status={textContent:''},track={stopped:false,stop(){this.stopped=true;}},stream={getTracks:()=>[track]},video={srcObject:null,play:async()=>{}};
 class Detector {static async getSupportedFormats(){return formats;} async detect(){return [];}}
 const ctx={window:{BarcodeDetector:available?Detector:undefined},BarcodeDetector:Detector,navigator:{mediaDevices:{getUserMedia:async()=>{if(denied)throw Error('Denied');return stream;}}},state:{page:'scanner'},scanningProductForm:()=>false,receiveBarcode:()=>{},setTimeout:()=>1,clearTimeout:()=>{},$:selector=>({'#sale-scan-message':message,'#sale-camera-status':status,'#sale-camera':video,'[data-action=retry-scanner]':retry}[selector])};
 vm.createContext(ctx);vm.runInContext(code,ctx);return {ctx,retry,message,video,stream,track};
}
async function test(name,run){await run();checks.push(name);}
await test('Active camera hides retry and clears old errors',async()=>{const m=setup();await m.ctx.startSaleCamera();assert.equal(m.retry.hidden,true);assert.equal(m.message.textContent,'');assert.equal(m.video.srcObject,m.stream);});
await test('Unsupported device hides retry',async()=>{const m=setup({available:false});await m.ctx.startSaleCamera();assert.equal(m.retry.hidden,true);assert.match(m.message.textContent,/chưa hỗ trợ/);});
await test('Unsupported formats hide retry without requesting camera',async()=>{const m=setup({formats:[]});let requested=false;m.ctx.navigator.mediaDevices.getUserMedia=async()=>{requested=true;return m.stream;};await m.ctx.startSaleCamera();assert.equal(requested,false);assert.equal(m.retry.hidden,true);assert.match(m.message.textContent,/định dạng/);});
await test('Camera access failure offers retry',async()=>{const m=setup({denied:true});await m.ctx.startSaleCamera();assert.equal(m.retry.hidden,false);assert.match(m.message.textContent,/Không thể mở camera/);});
await test('Successful retry hides button again',async()=>{const m=setup({denied:true});await m.ctx.startSaleCamera();m.ctx.navigator.mediaDevices.getUserMedia=async()=>m.stream;await m.ctx.startSaleCamera();assert.equal(m.retry.hidden,true);assert.equal(m.message.textContent,'');});
await test('Late camera failure cannot alter a newer scan',async()=>{const m=setup();let reject;m.ctx.navigator.mediaDevices.getUserMedia=()=>new Promise((_,r)=>{reject=r;});const pending=m.ctx.startSaleCamera();await new Promise(r=>setImmediate(r));m.ctx.stopSaleCamera();m.message.textContent='New scan';reject(Error('Old failure'));await pending;assert.equal(m.retry.hidden,true);assert.equal(m.message.textContent,'New scan');});
console.log(JSON.stringify({passed:checks.length,checks},null,2));
