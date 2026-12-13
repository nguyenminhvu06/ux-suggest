import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';

// Exercise the app's scanner/form transitions without a browser or real camera.
const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
function appFunction(name){
  const start=source.indexOf(`function ${name}(`);
  assert(start>=0,`Missing ${name}`);
  const open=source.indexOf('{',start);
  let depth=0;
  for(let i=open;i<source.length;i++){
    if(source[i]==='{')depth++;
    if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);
  }
  throw Error(`Unclosed ${name}`);
}
function actionBranch(start,end,name){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert(a>=0&&b>a,`Missing ${name}`);
  return `function ${name}(){${source.slice(a,b)}}`;
}
const checks=[];
const test=(name,run)=>{run();checks.push(name);};
const screen={scrollTop:324};
const formError={textContent:''};
const ctx={
  window:{},crypto:webcrypto,structuredClone,URL,URLSearchParams,
  document:{baseURI:'https://example.test/'},
  state:{page:'edit',product:'milk',role:'owner',editingReport:'r1',query:'',category:'Tất cả',profile:{name:'Owner'}},
  reports:[{id:'r1'}],categoryNames:['Sữa','Thực phẩm'],
  scanPurpose:'search',addProductDraft:null,addProductDraftScroll:0,editProductDraft:null,productScanReturn:null,
  uploadImage:'data:image/png;base64,new-upload',viewStack:[],formValues:{},
  form:{},clearFormError:()=>{formError.textContent='';},showFormError:(form,error)=>{formError.textContent=error.message;},
  pageRoutes:{scanner:'quetma',edit:'suasanpham',add:'themsanpham',home:'trangchu',manage:'quanlysanpham'},
  Auth:{current:()=>({role:'owner',name:'Owner'})},
  goCalls:[],toast:()=>{},stopSaleCamera:()=>{},startSaleCamera:()=>{},
  go(page,changes={},replace=false){ctx.goCalls.push({page,changes,replace});Object.assign(ctx.state,changes,{page});},
  scanningProductForm:()=>['add','edit'].includes(ctx.scanPurpose),
  component:(name,props)=>({name,...props}),header:title=>title,icon:name=>name,
  field:(name,label,value,options)=>({name,label,value,options}),
  categoryField:value=>value,selectField:(name,label,value)=>value,
  productLocationFields:p=>({shelfId:p.shelfId,face:p.face,floor:p.floor}),
  escapeHTML:value=>String(value??''),isSelling:p=>!!p&&p.saleStatus!=='stopped',
  addSaleProduct:id=>{ctx.lastSaleProduct=id;},
  navigator:{},saleScanToken:0
};
ctx.$=selector=>selector==='#screen'?screen:selector==='[data-form="product-edit"]'?{}:selector==='#form-error'?formError:selector==='#sale-scan-message'?ctx.cameraMessage:selector==='#sale-camera-status'?{}:null;
ctx.FormData=class{entries(){return Object.entries(ctx.formValues)[Symbol.iterator]();}};
vm.createContext(ctx);
for(const file of ['inventory.js','shelves.js']){
  vm.runInContext(fs.readFileSync(new URL('./'+file,import.meta.url),'utf8'),ctx);
  Object.assign(ctx,ctx.window);
}
ctx.shelves=ctx.Shelves.seed(3,3);
ctx.products=[
  {id:'milk',name:'Original name',barcode:'OLD',image:'original.png',category:'Sữa',description:'Original',price:7000,shelfQty:12,warehouseQty:24,unit:'hộp',shelfId:'shelf-A3',shelf:'A3',face:'B',floor:2,saleStatus:'active',stock:true},
  {id:'other',name:'Other product',barcode:'DUPLICATE',price:9000,shelfQty:1,warehouseQty:1,unit:'hộp',shelfId:'shelf-A1',face:'A',floor:1,saleStatus:'active'}
];
ctx.currentProduct=()=>ctx.products.find(p=>p.id===ctx.state.product);
ctx.inventoryData=()=>({products:ctx.products,movements:[]});
ctx.commitInventory=next=>{ctx.products=next.products;ctx.committed=next;};
for(const name of ['returnToProductEditor','receiveBarcode','productBarcodeField','renderEdit','renderScanner','pageURL','readPageURL'])vm.runInContext(appFunction(name),ctx);
vm.runInContext(actionBranch("  if(action==='scan-product-barcode'){","  if(action==='retry-scanner')",'openBarcodeScanner'),ctx);
vm.runInContext(actionBranch("  if(type==='product-edit'){","  if(type==='feedback')",'submitProduct'),ctx);
function draftValues(){return {name:'Unsaved product name',category:'Sữa',saleStatus:'stopped',barcode:'OLD',description:'Unsaved description',price:'8500',shelfQty:'9',warehouseQty:'18',unit:'chai',shelfId:'shelf-A3',face:'B',floor:'3',image:{name:'upload.png'}};}
function openEditorScan(page='edit'){
  Object.assign(ctx.state,{page,product:'milk',editingReport:page==='edit'?'r1':null});
  ctx.formValues=draftValues();ctx.action='scan-product-barcode';ctx.viewStack.length=0;
  ctx.openBarcodeScanner();ctx.viewStack.push({page});
}

test('Barcode control exposes the scan action in add and edit forms',()=>{
  for(const page of ['add','edit']){ctx.state.page=page;const result=ctx.renderEdit();assert.equal(result.barcodeField.name,'shared/barcode-field');assert.equal(result.barcodeField.scanIcon,'scan');}
});
test('Edit scan preserves all unsaved values, uploaded image, product and report context',()=>{
  openEditorScan();ctx.receiveBarcode('  NEW-BARCODE  ');
  assert.equal(ctx.state.page,'edit');assert.equal(ctx.state.product,'milk');assert.equal(ctx.state.editingReport,'r1');assert.equal(screen.scrollTop,324);
  const result=ctx.renderEdit();assert.equal(result.nameField.value,'Unsaved product name');assert.equal(result.descriptionField.value,'Unsaved description');assert.equal(result.priceField.value,'8500');assert.equal(result.unitField.value,'chai');assert.equal(result.saleStatusField,'stopped');assert.equal(result.imagePreview.source,ctx.uploadImage);assert.equal(result.barcodeField.field.value,'NEW-BARCODE');assert.equal(result.locationFields.floor,'3');assert.equal(ctx.editProductDraft.values.shelfQty,'9');assert.equal(ctx.editProductDraft.values.warehouseQty,'18');
  assert.equal(ctx.products[0].barcode,'OLD','Scanning must not save metadata before Update');
});
test('Canceling edit scan restores the original barcode and the unsaved form',()=>{
  openEditorScan();ctx.returnToProductEditor();assert.equal(ctx.state.page,'edit');assert.equal(ctx.renderEdit().barcodeField.field.value,'OLD');assert.equal(ctx.renderEdit().nameField.value,'Unsaved product name');assert.equal(ctx.productScanReturn,null);assert.equal(ctx.viewStack.length,0);
});
test('Add scan returns to add and preserves its draft',()=>{
  openEditorScan('add');ctx.receiveBarcode('ADD-BARCODE');assert.equal(ctx.state.page,'add');assert.equal(ctx.renderEdit().barcodeField.field.value,'ADD-BARCODE');assert.equal(ctx.renderEdit().nameField.value,'Unsaved product name');assert.equal(ctx.addProductDraft.image,ctx.uploadImage);
});
test('Invalid scan values do not leave the scanner or overwrite a barcode',()=>{
  openEditorScan();ctx.receiveBarcode('');ctx.receiveBarcode('X'.repeat(65));assert.equal(ctx.state.page,'scanner');assert.equal(ctx.editProductDraft.values.barcode,'OLD');
});
test('Customer cannot launch product-editor scanning',()=>{
  ctx.state.page='edit';ctx.state.role='customer';ctx.openBarcodeScanner();assert.equal(ctx.state.page,'edit');ctx.state.role='owner';
});
test('Edit scan URL preserves its purpose, product ID and originating request',()=>{
  openEditorScan();const url=ctx.pageURL();assert.equal(url.searchParams.get('purpose'),'edit');assert.equal(url.searchParams.get('product'),'milk');assert.equal(url.searchParams.get('report'),'r1');ctx.location={pathname:url.pathname,search:url.search};ctx.history={replaceState:()=>{}};ctx.document.body={dataset:{}};ctx.readPageURL();assert.equal(ctx.scanPurpose,'edit');assert.equal(ctx.state.product,'milk');assert.equal(ctx.state.editingReport,'r1');
});
test('Saving a scanned duplicate barcode is rejected without committing metadata',()=>{
  openEditorScan();ctx.receiveBarcode('DUPLICATE');ctx.data={...ctx.editProductDraft.values};ctx.type='product-edit';ctx.committed=null;formError.textContent='';ctx.submitProduct();assert.match(formError.textContent,/Mã vạch đã được dùng/);assert.equal(ctx.committed,null);assert.equal(ctx.products[0].barcode,'OLD');
});
test('Update commits the scanned barcode and returns to the originating request flow',()=>{
  ctx.editProductDraft.values.barcode='UNIQUE-BARCODE';ctx.data={...ctx.editProductDraft.values};ctx.submitProduct();assert.equal(ctx.products[0].barcode,'UNIQUE-BARCODE');assert.equal(ctx.products[0].name,'Unsaved product name');assert.equal(ctx.products[0].saleStatus,'stopped');assert.equal(ctx.products[0].shelfQty,9);assert.equal(ctx.products[0].warehouseQty,18);assert.equal(ctx.products[0].image,ctx.uploadImage);assert.equal(ctx.state.page,'home');assert.equal(ctx.editProductDraft,null);
});
test('Existing search and sale scan destinations remain correct',()=>{
  ctx.products[0].saleStatus='active';ctx.products[0].barcode='LOOKUP';ctx.scanPurpose='search';ctx.state.page='scanner';ctx.receiveBarcode('LOOKUP');assert.equal(ctx.state.page,'search');assert.equal(ctx.state.query,'Unsaved product name');ctx.scanPurpose='sales';ctx.state.page='scanner';ctx.receiveBarcode('LOOKUP');assert.equal(ctx.state.page,'scanner');assert.equal(ctx.lastSaleProduct,'milk');
});
console.log(JSON.stringify({passed:checks.length,checks},null,2));
