'use strict';

const component = (name, values) => window.Components.render(name, values);
const pageRoutes = {
  home:'trangchu', search:'timkiem', product:'chitietsanpham', map:'bando', 'report-detail':'chitietphanhoi',
  saved:'daluu', account:'taikhoan', reports:'phanhoi', manage:'quanlysanpham',
  edit:'suasanpham', add:'themsanpham', history:'lichsu', profile:'thongtincanhan',
  'profile-edit':'suathongtin', login:'dangnhap', register:'dangky', forgot:'quenmatkhau',
  otp:'otp', reset:'datlaimatkhau', 'reset-success':'doimatkhauthanhcong',
  'map-edit':'suabando', customers:'quanlykhachhang',sales:'banhang',scanner:'quetma','sale-edit':'suadongban','change-password':'doimatkhau',shopping:'danhsachmuasam','shopping-route':'lotrinhlayhang'
};

window.pageRoutesForUI = pageRoutes;

// Local, browser-only prototype. No account credentials or payments are sent.
const $ = (selector, root = document) => root.querySelector(selector);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const iconNames = new Set(['back','chevron','home','map','bookmark','user','search','clock','mic','scan','pin','edit','bell','cart','cart-add','feedback','close','plus','check','upload','key','lock']);
const icon = (name, extra = '') => component('shared/icon', {
  className: extra,
  paths: component(`icons/${iconNames.has(name) ? name : 'bookmark'}`)
});
const productCategories = [
  {name:'Thực phẩm',icon:'food'}, {name:'Sữa',icon:'milk'},
  {name:'Đồ uống',icon:'drink'}, {name:'Gia vị',icon:'spice'},
  {name:'Đồ ăn vặt',icon:'snack'}, {name:'Giặt giũ & vệ sinh',icon:'cleaning'},
  {name:'Chăm sóc cá nhân',icon:'personal'}
];
const categoryNames = productCategories.map(category=>category.name);
const initialProducts = [
  {id:'hao',name:'Mì Hảo Hảo tôm chua cay',price:4500,unit:'gói',stock:true,aisle:'1',shelf:'B1',category:'Thực phẩm',image:'assets/hao-hao.png',description:'Mì tôm chua cay đậm đà, tiện lợi cho bữa ăn hằng ngày.'},
  {id:'vina',name:'Sữa Vinamilk',price:7000,unit:'hộp',stock:true,aisle:'3',shelf:'A3',category:'Sữa',image:'assets/vinamilk.png',description:'Sữa tươi là loại sữa giữ nguyên vị tự nhiên, không bổ sung thêm đường mía hay các chất tạo ngọt khác.'},
  {id:'th',name:'Sữa TH true MILK',price:7500,unit:'hộp',stock:true,aisle:'3',shelf:'A3',category:'Sữa',image:'assets/th-milk.png',description:'Sữa tươi nguyên chất, hương vị tự nhiên, bổ sung dinh dưỡng cho cả gia đình.'},
  {id:'dutch',name:'Sữa Dutch Lady',price:4500,unit:'hộp',stock:false,aisle:'3',shelf:'A3',category:'Sữa',image:'assets/dutch-lady.png',description:'Sữa dinh dưỡng Dutch Lady. Sản phẩm hiện đang hết hàng, bạn có thể tham khảo các loại sữa khác.'}
];
let products = initialProducts.map(p => ({...p}));
let saved = new Set(['hao','vina','th','dutch']);
let reports = [
  {id:'r1',product:'vina',name:'Sữa tươi Vinamilk 100%',reason:'Đã hết hàng',day:'Hôm nay',time:'08:15',done:false,detail:''},
  {id:'r2',product:'hao',name:'Mì Hảo Hảo tôm chua cay',reason:'Sai vị trí trên kệ',day:'Hôm nay',time:'10:15',done:false,detail:''},
  {id:'r3',product:'hao',name:'Mì Hảo Hảo tôm chua cay',reason:'Sai vị trí trên kệ',day:'Hôm qua',time:'10:15',done:false,detail:'Không tìm thấy sản phẩm ở vị trí mà app chỉ. Hãy kiểm tra và cập nhật lại sớm đi nha.'}
];
const state = {page:'home',product:'vina',query:'',category:'Tất cả',reportTab:'pending',report:'r3',role:'guest',notifications:true,rows:3,cols:3,step:0,mapMode:'overview',profile:{name:'Nguyễn Văn Toàn',phone:'091 234 5678',email:''}};
let historyItems = [];
let dataReady = false;
let shelves=[];
let selectedShelfId=null;
function updateShelfEditMode(){
  for(const element of document.querySelectorAll('[data-map-mode=edit] .physical-shelf')){
    const selected=element.dataset.id===selectedShelfId;
    element.classList.toggle('resize-mode',selected);
    element.setAttribute('title','Kéo thân để di chuyển, kéo góc để đổi kích thước.');
  }
  for(const button of document.querySelectorAll('.shelf-rotate-control'))button.classList.toggle('active',button.dataset.id===selectedShelfId);
  updateShelfOverlapState();
}
function updateShelfOverlapState(){
  if(state.page!=='map-edit'||!mapDraft)return;
  const layout=mapDraft.shelves,rects=layout.map(Shelves.rect),conflicts=new Set();
  for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
    if(Shelves.overlaps(rects[i],rects[j])){conflicts.add(layout[i].id);conflicts.add(layout[j].id);}
  }
  for(const element of document.querySelectorAll('[data-map-mode=edit] .physical-shelf')){
    const overlapping=conflicts.has(element.dataset.id);
    element.classList.toggle('overlapping',overlapping);
    element.setAttribute('title',overlapping?'Kệ đang chồng lên kệ khác. Hãy di chuyển hoặc đổi kích thước.':'Kéo thân để di chuyển, kéo góc để đổi kích thước.');
  }
}
let shopping=[];
let shoppingRoute=null;
let shoppingOrigin={x:18,y:95};
const invalidateShoppingRoute=()=>{shoppingRoute=null;shoppingOrigin={x:18,y:95};};
const inventoryData=()=>({products,reports,saved:[...saved],history:historyItems,rows:state.rows,cols:state.cols,shopping,shelves,shelfSchema:3});
function commitInventory(next){AppData.save(next);products=next.products;invalidateShoppingRoute();}

function saveData() {
  if(!dataReady)return;
  try{AppData.save(inventoryData());}
  catch(error){toast(error.message);}
}
function loadData() {
  const data=AppData.load(initialProducts,reports);
  products=data.products;reports=data.reports;saved=new Set(data.saved);historyItems=data.history;
  state.rows=data.rows;state.cols=data.cols;shelves=data.shelves;shopping=Array.isArray(data.shopping)?data.shopping:[];dataReady=true;
}
const price = p => `${p.price.toLocaleString('vi-VN')}đ / ${p.unit}`;
const productShelf=p=>shelves.find(s=>s.id===p.shelfId);
const position = p => `Kệ ${productShelf(p)?.code||p.shelf||'chưa chọn'} · Mặt ${p.face||'A'} · Tầng ${p.floor||1}`;
const locationKey=p=>p.shelfId+'|'+p.face;
const currentProduct = () => products.find(p => p.id === state.product) || products[0];
const isSelling=p=>!!p&&p.saleStatus!=='stopped';
const productVisible=p=>!!p&&(state.role==='owner'||isSelling(p));
const visibleHistory=()=>historyItems.filter(h=>!h.id||productVisible(products.find(p=>p.id===h.id)));
const visibleShopping=()=>shopping.filter(item=>productVisible(products.find(p=>p.id===item.id)));
const viewStack = [];
let shoppingReturn=null;
try{shoppingReturn=JSON.parse(sessionStorage.getItem('ux-shopping-return')||'null');}catch{}

let mapDraft = null;
let pendingMapExit = null;
const mapDirty = () => mapDraft && JSON.stringify(mapDraft.shelves)!==JSON.stringify(shelves);
function confirmMapExit(proceed) {
  pendingMapExit=proceed;
  showModal(component('dialogs/discard-map'));
}

// Demo role only; real authorization must also be enforced by a future backend.
function setRole(role) {
  state.role = ['owner', 'customer'].includes(role) ? role : 'guest';
}
function applyAccount(account) {
  setRole(account?.role);
  state.profile = account ? {name:account.name,phone:account.phone,email:account.email} : {name:'',phone:'',email:''};

}
function pageURL() {
  const url = new URL(`page/${pageRoutes[state.page] || pageRoutes.home}.html`, document.baseURI);
  if(state.page==='report-detail')url.searchParams.set('report',state.report);
  if(state.page==='edit'&&state.editingReport)url.searchParams.set('report',state.editingReport);
  if(state.page==='manage'&&state.manageFilter&&state.manageFilter!=='all')url.searchParams.set('stock',state.manageFilter);
  if(state.page==='manage'&&state.manageSaleFilter&&state.manageSaleFilter!=='all')url.searchParams.set('selling',state.manageSaleFilter);
  if (['product', 'edit'].includes(state.page) || (state.page === 'map' && state.mapMode === 'directions')) {
    url.searchParams.set('product', state.product);
  }
  if (state.page === 'map' && state.mapMode === 'directions') url.searchParams.set('mode', 'directions');
  if(state.page==='scanner'){
    url.searchParams.set('purpose',scanPurpose);
    if(scanPurpose==='edit'){
      url.searchParams.set('product',state.product);
      if(state.editingReport)url.searchParams.set('report',state.editingReport);
    }
  }
  if(state.page==='reset-success'&&state.passwordSuccess==='change')url.searchParams.set('source','change');
  if (state.query) url.searchParams.set('query', state.query);
  if (state.category !== 'Tất cả') url.searchParams.set('category', state.category);
  return url;
}
function go(page, changes = {}, back = false) {
  if(profileDirty()){confirmProfileExit(()=>go(page,changes,back));return;}
  if(page==='inventory')page='manage';
  if(['reports','report-detail'].includes(page))page='home';
  if(page==='home'&&state.page!=='home'&&state.page!=='edit')state.requestLimit=5;
  if(page==='shopping'&&!['shopping','shopping-route'].includes(state.page)&&!back){
    shoppingReturn={page:state.page,product:state.product,query:state.query,category:state.category,scrollTop:$('#screen')?.scrollTop||0};
    try{sessionStorage.setItem('ux-shopping-return',JSON.stringify(shoppingReturn));}catch{}
  }
  if(state.page==='scanner'&&page!=='scanner')stopSaleCamera();
  if(state.page==='map-edit' && page!=='map-edit' && mapDirty()) {
    confirmMapExit(()=>go(page,changes,back));return;
  }
  if(page!=='map-edit')mapDraft=null;
  if (page === 'map-edit' && state.role !== 'owner') {
    toast('Chỉ chủ cửa hàng được chỉnh sửa bản đồ.');
    page = 'map';
    changes = {...changes, mapMode:'overview'};
  }
  if (!back && (page !== state.page || page === 'map')) {
    viewStack.push({page:state.page,product:state.product,report:state.report,query:state.query,category:state.category,mapMode:state.mapMode,step:state.step});
  }
  if (page === 'map' && !Object.hasOwn(changes, 'mapMode')) changes = {...changes, mapMode:'overview'};
  Object.assign(state, changes, {page});
  if ($('#modal').open) $('#modal').close();
  render();
  if (back) history.replaceState({page:state.page}, '', pageURL());
  else history.pushState({page:state.page}, '', pageURL());
  $('#screen').scrollTo(0,0);
  $('#screen').focus({preventScroll:true});
}
function back() {
  if(profileDirty()){confirmProfileExit(back);return;}
  if(state.page==='shopping'){
    const target=shoppingReturn&&['home','search','product','account','saved'].includes(shoppingReturn.page)?shoppingReturn:{page:'home',query:'',category:'Tất cả'};
    go(target.page,target,true);$('#screen').scrollTop=target.scrollTop||0;return;
  }
  if(state.page==='map'&&state.mapMode==='directions'){go('product',{product:state.product,mapMode:'overview',step:0},true);return;}
  if(state.page==='scanner'){
    if(['add','edit'].includes(scanPurpose)){returnToProductEditor();return;}
    go(scanPurpose==='sales'?'sales':'search',{},true);return;
  }
  if(state.page==='sale-edit'){saleEditDraft=null;go('sales',{},true);return;}
  if(state.page==='map-edit' && mapDirty()){confirmMapExit(back);return;}
  const previous = viewStack.pop();
  if (previous) go(previous.page, previous, true); else go('account', {}, true);
}
function shoppingHeader(title){return component('shared/header',{className:'has-shopping',backButton:component('shared/back-button',{icon:icon('back')}),title:escapeHTML(title),spacer:component('shared/shopping-entry',{icon:icon('cart'),count:visibleShopping().length})});}
function header(title, noBack = false) {
  return component("shared/header", { className: noBack ? 'no-back' : '', backButton: noBack ? '' : component("shared/back-button", { icon: icon('back') }), title: escapeHTML(title), spacer: noBack ? '' : component("shared/header-spacer") });
}
function primary(text, action, extra='') {return component("shared/primary-button", { action: action, attributes: extra, label: text });}
function searchBox(value='',placeholder='Tìm sản phẩm...',context='search') {
  return component("shared/search-box", { formName: context, searchIcon: icon('search'), inputLabel: placeholder, placeholder: placeholder, value: escapeHTML(value), microphoneIcon: icon('mic'), scanIcon: icon('scan') });
}
function filters() {return component("shared/filters", { chips: ['Tất cả',...categoryNames].map(c=>component("shared/filter-chip", { className: state.category===c?'active':'', value: c, pressed: state.category===c, label: c })).join('') });}
function empty(title,description,button='') {return component("shared/empty-state", { icon: icon('search'), title: title, description: description, action: button });}
function historyRow(item) {const live=products.find(p=>p.id===item.id);if(live)item={...item,name:live.name,location:position(live)};return component("shared/history-row", { productId: item.id||'', searchTerm: escapeHTML(item.name), clockIcon: icon('clock'), name: escapeHTML(item.name), location: escapeHTML(item.location), closeIcon: icon('close') });}
function productRow(p,mode='search') {
  const actions = mode==='manage' ? component("shared/product-actions", { editProductId: p.id, editLabel: escapeHTML(p.name), editIcon: icon('edit') }) : mode==='saved' ? component("shared/remove-saved-button", { productId: p.id, name: escapeHTML(p.name), closeIcon: icon('close') }) : state.role==='owner' ? '' : component('shared/shopping-quick-add',{id:p.id,name:p.name,icon:icon('cart-add'),disabled:!p.stock});
  return component("shared/product-card", { productId: p.id, buttonLabel: escapeHTML(p.name), image: p.image, imageAlt: escapeHTML(p.name), name: escapeHTML(p.name), outOfStockBadge: '', outOfStockClass: !p.stock?'out-of-stock':'', details: mode==='manage'?component('shared/manage-product-details',{saleLabel:isSelling(p)?'Đang bán':'Ngừng bán',saleClass:isSelling(p)?'':'stopped',price:price(p),location:position(p),shelfQty:p.shelfQty,warehouseQty:p.warehouseQty,unit:p.unit,shelfClass:p.shelfQty>0?'':'out',warehouseClass:p.warehouseQty>0?'':'out'}):mode==='search'?component("shared/product-location-stock", { price: price(p), location: position(p), stockClass: p.stock?'':'out', stockLabel: Inventory.label(p) }):component("shared/product-price-location", { price: price(p), stockClass: p.stock?'stock':'out', stockLabel: Inventory.label(p), location: position(p) }), actions: actions });
}
function renderHome() {
  if(state.role==='owner')return renderOwnerHome();
  return component('screens/home', {shoppingEntry:component('shared/shopping-entry',{icon:icon('cart'),count:visibleShopping().length}),searchBox:searchBox(),categories:productCategories.map(({name,icon})=>component('shared/category-card',{category:name,imageName:icon,label:name})).join(''),historyRows:visibleHistory().length?visibleHistory().slice(0,5).map(historyRow).join(''):empty('Chưa có sản phẩm đã xem','Các sản phẩm bạn mở xem chi tiết sẽ xuất hiện tại đây.')});
}
function renderOwnerHome(){
  const pending=reports.filter(r=>!r.done);
  const limit=state.requestLimit||5;
  const reportPreview=pending.slice(0,limit).map(reportCard).join('')||component('shared/owner-clear-state',{message:'Không có yêu cầu cần kiểm tra.'});
  return component('screens/owner-home',{
    ownerName:escapeHTML(state.profile.name||'Chủ cửa hàng'),
    reportPreview,
    showMore:pending.length>limit?UI.render('button',{text:'Hiển thị thêm',className:'text-link request-show-more',attributes:{'data-action':'more-requests'}}):''
  });
}
function reportCard(r) {
  const p=products.find(p=>p.id===r.product),owner=state.role==='owner';
  return component('shared/report-card',{
    name:p?.name||r.name,image:p?.image||'assets/category-food.svg',
    location:r.location||(p?position(p):'Sản phẩm không còn kinh doanh'),
    time:r.createdAt?new Date(r.createdAt).toLocaleString('vi-VN'):[r.day,r.time].filter(Boolean).join(' · '),
    stock:p?`Hiện tại · Kệ: ${p.shelfQty} · Kho: ${p.warehouseQty} ${p.unit}`:'Sản phẩm không còn kinh doanh',
    status:r.done?'Đã kiểm tra':'Chờ kiểm tra',statusClass:r.done?'resolved':'pending',
    editAction:owner&&p&&!r.done?component('shared/support-edit-action',{reportId:r.id,name:p.name,editIcon:icon('edit')}):'',
    completeAction:owner&&!r.done?UI.render('button',{text:'Đã kiểm tra',className:'secondary',variant:'secondary',attributes:{'data-action':'complete-report','data-id':r.id}}):'',
    completion:r.done&&r.resolvedAt?`Đã kiểm tra lúc ${new Date(r.resolvedAt).toLocaleString('vi-VN')}`:''
  });
}
const normalize = text => text.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').toLowerCase();
function filteredProducts() {
  const terms=normalize(state.query).trim().split(/\s+/).filter(Boolean);
  return products.filter(p=>productVisible(p)&&(state.category==='Tất cả'||p.category===state.category)&&terms.every(t=>normalize(p.name+' '+p.description).includes(t)));
}
function searchResultsHTML() {
  const list=filteredProducts();
  return list.length?component('shared/search-results',{count:list.length,queryLabel:state.query?` cho “${escapeHTML(state.query)}”`:'',cards:list.map(p=>productRow(p)).join('')}):empty('Chưa có kết quả phù hợp','Bạn có thể thử tìm theo tên khác hoặc chọn một danh mục khác.',component('shared/retry-search-button'));
}
function renderSearch() {
  return component('screens/search',{header:shoppingHeader('Kết quả tìm kiếm'),searchBox:searchBox(state.query),filters:filters(),results:searchResultsHTML()});
}
function updateSearchQuery(value) {
  state.query=value;
  const results=$('#search-results');
  if(results)results.innerHTML=searchResultsHTML();
  history.replaceState({page:state.page},'',pageURL());
}
function renderProduct() {
  const p=currentProduct(); if(!productVisible(p))return empty('Sản phẩm hiện không được bán','Vui lòng tìm sản phẩm khác.',primary('Tìm sản phẩm','go','data-page="home"'));
  return component("screens/product", { productId:p.id, feedbackButton:state.role==='owner'?'':UI.render('button',{text:'Không tìm thấy sản phẩm',variant:'secondary',className:'secondary product-feedback',attributes:{'data-action':'feedback'}}), header: shoppingHeader('Chi tiết sản phẩm'), image: p.image, imageAlt: escapeHTML(p.name), name: escapeHTML(p.name), description: escapeHTML(p.description), price: p.price.toLocaleString('vi-VN'), unit: p.unit, stockClass: p.stock?'':'out', stockLabel: Inventory.label(p), pinIcon: icon('pin'), location: position(p), shelfQty:p.shelfQty,warehouseQty:p.warehouseQty,updatedAt:new Date(p.updatedAt).toLocaleString('vi-VN'),mapButton: p.stock?primary(p.shelfQty>0?'Chỉ đường đến sản phẩm':'Xem vị trí kệ','directions',`data-id="${p.id}"`):primary('Tìm sản phẩm khác','go','data-page="home"'), saveButton:state.role==='owner'?'':UI.render('button',{text:saved.has(p.id)&&state.role==='customer'?'Đã lưu':'Lưu',className:'secondary',attributes:{'data-action':'save','aria-label':'Lưu sản phẩm để mua sau','aria-pressed':state.role==='customer'&&saved.has(p.id)}}) });
}
function menuRow(name,ico,page) {return component("shared/menu-row", { page: page, icon: icon(ico), label: name, chevronIcon: icon('chevron','end') });}
function renderAccount() {
  const guest=state.role==='guest',owner=state.role==='owner';
  return component("screens/account", { header: header(owner?'Quản lý':'Tài khoản',true), userIcon: icon('user'), name: guest?'Bạn chưa đăng nhập':escapeHTML(state.profile.name), roleLabel: guest?'Đăng nhập để lưu sản phẩm và quản lý thông tin.':owner?'Chủ cửa hàng':'Khách hàng', loginActions: guest?component("shared/account-actions", { loginButton: primary('Đăng nhập','go','data-page="login"') }):'', sectionTitle: owner?'Quản lý':'Mua sắm của bạn', menuItems: owner?menuRow('Quản lý khách hàng','cart','customers')+menuRow('Quản lý sản phẩm','bookmark','manage'):menuRow('Danh sách mua sắm','cart','shopping')+menuRow('Sản phẩm đã lưu','bookmark','saved')+menuRow('Sản phẩm đã xem','clock','history'), profileItem: guest?'':menuRow('Thông tin cá nhân','user','profile')+menuRow('Đổi mật khẩu','edit','change-password'), notifications: state.notifications, bellIcon: icon('bell'), toggleClass: state.notifications?'on':'', logoutAction: guest?'':component("shared/logout-button") });
}
function customerCard(c) {
  return component("shared/customer-card", { id: c.id, name: escapeHTML(c.name), phone: c.phone, passwordIcon:icon('key'), lockIcon:icon('lock') });
}
function renderCustomers() {
  const accounts = JSON.parse(localStorage.getItem('accounts') || '[]').filter(a => a.role === 'customer');
  const query = normalize(state.customerQuery || '');
  const filtered = accounts.filter(c => normalize(c.name).includes(query) || c.phone.includes(query));
  return component("screens/customers", { header: header('Quản lý khách hàng'), searchBox: searchBox(state.customerQuery || '', 'Tìm khách hàng...', 'customer-search'), customers: filtered.length ? filtered.map(customerCard).join('') : empty('Chưa có khách hàng', 'Khách hàng sẽ xuất hiện tại đây khi đăng ký tài khoản.') });
}
function shoppingAvailability(p){return p.shelfQty>0?'Có hàng trên kệ':p.warehouseQty>0?'Kệ trống · Còn trong kho, cần nhân viên hỗ trợ.':'Hết hàng · Chưa thể lấy sản phẩm.';}
function renderShopping(){
  const items=visibleShopping().map(item=>{const p=products.find(p=>p.id===item.id);return p?component('shared/shopping-item',{id:p.id,name:p.name,image:p.image,location:position(p),availability:(item.picked?'Đã đánh dấu lấy · ':'')+shoppingAvailability(p,item),closeIcon:icon('close')}):empty('Sản phẩm không còn kinh doanh','Bỏ sản phẩm này để tiếp tục.',UI.render('button',{text:'Bỏ sản phẩm',attributes:{'data-action':'remove-shopping','data-id':item.id}}));}).join('');
  return component('screens/shopping',{header:header('Danh sách mua sắm'),items:items||empty('Danh sách đang trống','Tìm sản phẩm và thêm các món bạn muốn lấy.'),actions:visibleShopping().some(i=>!i.picked)?primary('Xem lộ trình lấy hàng','start-shopping-route'):''});
}
function renderShoppingRoute(){
  const remaining=visibleShopping().filter(i=>!i.picked),valid=remaining.map(i=>products.find(p=>p.id===i.id)).filter(p=>p&&p.shelfQty>0);
  if(!shoppingRoute)shoppingRoute=StoreRouting.plan(shelves,valid.map(p=>({shelfId:p.shelfId,face:p.face})),shoppingOrigin);
  const plan=shoppingRoute,labels=[];for(let r=0;r<state.rows;r++)for(let c=1;c<=state.cols;c++)labels.push(String.fromCharCode(65+r)+c);
  const blocked=remaining.filter(i=>{const p=products.find(p=>p.id===i.id);return !p||p.shelfQty<=0||plan.unreachable.includes(locationKey(p));});
  const stops=plan.stops.map((stop,index)=>component('shared/shopping-stop',{number:index+1,shelf:stop.shelf,face:stop.face,className:index===0?'current':'',products:remaining.filter(i=>{const p=products.find(p=>p.id===i.id);return p&&locationKey(p)===stop.key;}).map(i=>{const p=products.find(p=>p.id===i.id);return UI.render('text',{tag:'p',text:`${p.name} · Tầng ${p.floor||1}`} )+UI.render('text',{tag:'small',text:shoppingAvailability(p,i)});}).join(''),action:index===0?UI.render('button',{text:'Đã lấy các món tại kệ này',className:'primary',attributes:{'data-action':'pick-shopping-stop','data-value':stop.key}}):''})).join('');
  const paths=plan.stops.map((stop,i)=>{const d=stop.points.map((p,j)=>`${j?'L':'M'}${p.x} ${p.y}`).join(' ');return Components.renderRaw('shared/shopping-route-path',{path:d,color:i?'#91b79b':'#217a50'});}).join('');
  const markers=plan.stops.map((stop,i)=>component('shared/shopping-route-marker',{x:stop.x,y:stop.y,number:i+1})).join('');
  const footer=(blocked.length?empty(`${blocked.length} món cần kiểm tra thêm`,'Có món hết trên kệ hoặc chưa có vị trí hợp lệ. Về danh sách để xem chi tiết.'):!remaining.length?empty('Đã hoàn thành danh sách','Bạn đã đánh dấu lấy đủ các món. Hãy kiểm tra hàng trước khi tới quầy.'):!plan.stops.length?empty('Chưa có kệ có thể ghé','Kiểm tra tồn trên kệ và liên hệ nhân viên.'): '')+primary('Về danh sách mua sắm','go','data-page="shopping"');
  return component('screens/shopping-route',{header:header('Lộ trình lấy hàng'),summary:`${plan.stops.length} điểm dừng · ${plan.exact?'Thứ tự ngắn nhất trên sơ đồ':'Thứ tự gợi ý trên sơ đồ'}`,originX:shoppingOrigin.x,originY:shoppingOrigin.y,columns:state.cols,rows:state.rows,paths,markers,shelves:shelves.map(s=>MapUI.shelfHTML(s,plan.stops[0]?.shelfId===s.id)).join(''),stops,footer});
}
function renderSaved() {
  const list=products.filter(p=>productVisible(p)&&saved.has(p.id));
  return component("screens/saved", { header: header('Sản phẩm đã lưu', true), count: list.length, cards: list.map(p=>productRow(p,'saved')).join(''), emptyState: list.length?'':empty('Chưa có sản phẩm đã lưu','Mở một sản phẩm và chọn Lưu để tìm lại nhanh hơn.',primary('Tìm sản phẩm','go','data-page="home"')) });
}
let saleLines=[];
let scanPurpose='search';
let addProductDraft=null;
let addProductDraftScroll=0;
let editProductDraft=null;
let productScanReturn=null;
let saleEditDraft=null;
const scanningProductForm=()=>['add','edit'].includes(scanPurpose);
function renderScanner(){return component('screens/scanner',{header:header(scanningProductForm()?'Quét mã vạch sản phẩm':'Quét mã sản phẩm'),instruction:scanningProductForm()?`Đưa mã vạch trên bao bì vào khung hình. Quét thành công sẽ quay lại form ${scanPurpose==='edit'?'chỉnh sửa':'thêm'} sản phẩm.`:'Đưa mã sản phẩm vào khung hình.'});}
function returnToProductEditor(){
  const target=productScanReturn||{page:scanPurpose==='edit'?'edit':'add',product:state.product,editingReport:state.editingReport||null,scrollTop:scanPurpose==='add'?addProductDraftScroll:0};
  if(viewStack.at(-1)?.page===target.page)viewStack.pop();
  go(target.page,{product:target.product,editingReport:target.editingReport},true);
  $('#screen').scrollTop=target.scrollTop;
  productScanReturn=null;
}
function renderSaleEdit(){
  if(state.role!=='owner'||!saleEditDraft)return header('Chỉnh sửa dòng bán')+empty('Chưa chọn sản phẩm','Quay lại Bán hàng và chọn sản phẩm cần sửa.',primary('Về Bán hàng','go','data-page="sales"'));
  return component('screens/sale-edit',{header:header('Chỉnh sửa dòng bán'),line:saleLineHTML(saleEditDraft)});
}
function saleCardHTML(line){
  const p=products.find(p=>p.id===line.id);if(!p)return '';
  return component('shared/sale-card',{id:p.id,name:p.name,image:p.image,sourceLabel:line.source==='both'?'Lấy từ kệ và kho':line.source==='warehouse'?'Lấy từ kho':'Lấy từ kệ',quantityLabel:line.source==='both'?`Kệ: ${line.shelfAmount} · Kho: ${line.warehouse} · Tổng: ${line.total} ${p.unit}`:`Số lượng: ${line.total} ${p.unit}`,closeIcon:icon('close'),editIcon:icon('edit')});
}
function receiveBarcode(code){
  if(scanningProductForm()){
    if(state.role!=='owner'||state.page!=='scanner')return;
    const barcode=String(code||'').trim();if(!barcode||barcode.length>64)return;
    if(scanPurpose==='edit'){
      if(!products.some(p=>p.id===state.product))return;
      if(editProductDraft?.product!==state.product)editProductDraft={product:state.product,values:{...currentProduct()}};
      editProductDraft.values.barcode=barcode;
    }else{
      addProductDraft={...addProductDraft,barcode};
    }
    returnToProductEditor();toast('Đã điền mã vạch vào sản phẩm.');return;
  }
  const p=products.find(p=>isSelling(p)&&p.barcode===code);
  if(scanPurpose==='sales'){
    if(!p){toast('Không tìm thấy sản phẩm cho mã này.');return;}
    addSaleProduct(p.id);toast(`Đã thêm ${p.name}`);
    const status=$('#sale-camera-status');if(status)status.textContent='Đã thêm sản phẩm. Tiếp tục quét hoặc quay lại danh sách.';
  }else go('search',{query:p?p.name:code,category:'Tất cả'},true);
}

const quantityTitles={sale:'Ghi nhận bán hàng',receive:'Nhập kho',transfer:'Bổ sung lên kệ',count:'Cập nhật số lượng'};
function inventoryButton(text,action,id){return UI.render('button',{text,className:'chip',attributes:{'data-action':action,'data-id':id}});}
function saleFormHTML(){return component('shared/sale-form',{searchIcon:icon('search'),scanIcon:icon('scan'),lines:saleLines.map(saleCardHTML).join('')});}
function renderSales(){
  if(state.role!=='owner')return empty('Cần quyền chủ cửa hàng','Đăng nhập tài khoản chủ cửa hàng để ghi nhận bán hàng.');
  return component('screens/sales',{header:header('Bán hàng',true),backIcon:icon('back'),form:saleFormHTML()});
}
function addSaleProduct(id){
  if(state.role!=='owner'||!products.some(p=>p.id===id&&isSelling(p)))return;
  syncSaleLines();const line=saleLines.find(l=>l.id===id);
  if(line){line.total=Number(line.total)+1;if(line.source==='both')line.shelfAmount=Number(line.shelfAmount||1)+1;}else saleLines.push({id,total:1,source:'shelf',warehouse:0,shelfAmount:1});
  const list=$('#sale-lines');if(list){list.innerHTML=saleLines.map(saleCardHTML).join('');refreshSaleSources();}
}
let saleCameraStream=null,saleScanTimer=null,saleScanToken=0;
function stopSaleCamera(){saleScanToken++;clearTimeout(saleScanTimer);saleCameraStream?.getTracks().forEach(track=>track.stop());saleCameraStream=null;const video=$('#sale-camera');if(video)video.srcObject=null;}
async function startSaleCamera(){
  stopSaleCamera();const token=saleScanToken;
  const message=$('#sale-scan-message'),retry=$('[data-action=retry-scanner]');
  if(retry)retry.hidden=true;
  message.textContent='';
  if(!window.BarcodeDetector||!navigator.mediaDevices?.getUserMedia){message.textContent=scanningProductForm()?'Thiết bị chưa hỗ trợ quét mã. Quay lại form để nhập mã vạch thủ công.':'Thiết bị chưa hỗ trợ quét mã. Hãy tìm và thêm sản phẩm bằng tên.';return;}
  try{
    const formats=await BarcodeDetector.getSupportedFormats();
    if(token!==saleScanToken||state.page!=='scanner')return;
    const supported=formats.filter(f=>['ean_13','ean_8','code_128','qr_code'].includes(f));
    if(!supported.length){message.textContent=scanningProductForm()?'Thiết bị chưa hỗ trợ định dạng mã này. Quay lại form để nhập mã vạch thủ công.':'Thiết bị chưa hỗ trợ định dạng mã này. Quay lại để tìm sản phẩm bằng tên.';return;}
    const detector=new BarcodeDetector({formats:supported});
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if(token!==saleScanToken||state.page!=='scanner'){stream.getTracks().forEach(t=>t.stop());return;}
    saleCameraStream=stream;const video=$('#sale-camera');video.srcObject=stream;message.textContent='';await video.play();
    let lastCode='',lastSeen=0;
    async function scan(){
      if(token!==saleScanToken)return;
      try{
        const codes=await detector.detect(video);const code=codes[0]?.rawValue;
        if(token!==saleScanToken||state.page!=='scanner')return;
        if(code){
          if(code!==lastCode||Date.now()-lastSeen>1800){
            receiveBarcode(code);
          }
          lastCode=code;lastSeen=Date.now();
        }
      }catch{if(token===saleScanToken)$('#sale-camera-status').textContent='Chưa đọc được mã. Giữ camera ổn định và thử lại.';}
      if(token===saleScanToken)saleScanTimer=setTimeout(scan,250);
    }
    scan();
  }catch{
    if(token!==saleScanToken||state.page!=='scanner')return;
    stopSaleCamera();
    if(message.isConnected){message.textContent=scanningProductForm()?'Không thể mở camera. Cho phép truy cập camera hoặc quay lại form để nhập mã vạch thủ công.':'Không thể mở camera. Cho phép truy cập camera hoặc tìm sản phẩm bằng tên.';if(retry)retry.hidden=false;}
  }
}
function saleLineHTML(line){
  const p=products.find(p=>p.id===line.id);if(!p)return '';
  return component('shared/sale-line',{id:p.id,name:p.name,shelf:p.shelfQty,warehouse:p.warehouseQty,unit:p.unit,total:line.total,shelfAmount:line.shelfAmount||1,warehouseAmount:line.warehouse||1,closeIcon:icon('close')});
}
function syncSaleLines(){
  for(const el of document.querySelectorAll('.sale-line')){
    const line=state.page==='sale-edit'?saleEditDraft:saleLines.find(l=>l.id===el.dataset.id);if(!line)continue;
    if(line.source==='both'){
      line.shelfAmount=el.querySelector('[name=shelf]').value;line.warehouse=el.querySelector('[name=warehouse]').value;
      line.total=Number(line.shelfAmount)+Number(line.warehouse);
    }else line.total=el.querySelector('[name=total]').value;
  }
}
function refreshSaleSources(){
  for(const el of document.querySelectorAll('.sale-line')){
    const line=state.page==='sale-edit'?saleEditDraft:saleLines.find(l=>l.id===el.dataset.id);if(!line)continue;
    const both=line.source==='both';
    for(const button of el.querySelectorAll('[data-action=sale-source]'))button.setAttribute('aria-pressed',String(button.dataset.value===line.source));
    el.querySelector('.sale-single').hidden=both;
    el.querySelector('.sale-shelf').hidden=!both;el.querySelector('.sale-warehouse').hidden=!both;
    el.querySelector('[name=total]').disabled=both;el.querySelector('[name=shelf]').disabled=!both;el.querySelector('[name=warehouse]').disabled=!both;
    el.querySelector('.sale-single-label').textContent=line.source==='warehouse'?'Số lượng từ kho':'Số lượng từ kệ';
  }
  const heading=$('#sale-list-heading');
  if(heading){
    heading.hidden=false;$('#sale-list-title').textContent=`Lượt bán hiện tại (${saleLines.length})`;
    heading.querySelector('[data-action=clear-sale]').disabled=!saleLines.length;
    if(!saleLines.length)$('#sale-lines').innerHTML=empty('Chưa có sản phẩm','Tìm tên hoặc quét mã để thêm vào lượt bán.');
  }
  const summary=$('#sale-summary');
  if(summary){summary.hidden=!saleLines.length;summary.textContent=saleLines.length?`${saleLines.length} sản phẩm · ${saleLines.reduce((sum,l)=>sum+(Number(l.total)||0),0)} đơn vị`:'';}
  const submit=$('[data-form=sale] [type=submit]');if(submit)submit.disabled=!saleLines.length;
}
function renderManage() {
  const selected=state.manageFilter||'all';
  const selling=state.manageSaleFilter||'all';
  const list=products.filter(p=>normalize(p.name).includes(normalize(state.manageQuery||'')))
    .filter(p=>selling==='active'?isSelling(p):selling==='stopped'?!isSelling(p):true)
    .filter(p=>selected==='available'?p.shelfQty+p.warehouseQty>0:selected==='out'?p.shelfQty===0&&p.warehouseQty===0:selected==='shelf-empty'?p.shelfQty===0&&p.warehouseQty>0:selected==='warehouse-empty'?p.warehouseQty===0&&p.shelfQty>0:true);
  const stockFilters=selectField('manageStockStatus','Tồn hàng',selected,[['all','Tất cả'],['available','Còn hàng'],['out','Hết hàng'],['shelf-empty','Kệ trống còn kho'],['warehouse-empty','Kho trống còn kệ']].map(([value,label])=>({value,label})));
  return component('screens/manage',{header:header('Quản lý sản phẩm'),searchBox:searchBox(state.manageQuery||'','Tìm sản phẩm...','manage-search'),saleFilter:selectField('manageSaleStatus','Trạng thái',selling,[{value:'all',label:'Tất cả'},{value:'active',label:'Đang bán'},{value:'stopped',label:'Ngừng bán'}]),stockFilters,cards:list.map(p=>productRow(p,'manage')).join(''),emptyState:list.length?'':empty('Không có sản phẩm phù hợp','Thử đổi bộ lọc trạng thái, tồn hàng hoặc từ khóa tìm kiếm.'),addIcon:icon('plus')});
}
function updateManageFilters(changes,focusSelector){
  const scrollTop=$('#screen')?.scrollTop||0;
  Object.assign(state,changes);render();
  const screen=$('#screen');if(screen)screen.scrollTop=scrollTop;
  $(focusSelector)?.focus({preventScroll:true});
  history.replaceState({page:state.page},'',pageURL());
}
function field(name,label,value='',options={}) {
  const safeValue=escapeHTML(value), hint=escapeHTML(options.placeholder||label),req=options.required===false?'':'required';
  let input=options.textarea?component("shared/textarea", { name: name, placeholder: hint, required: req, value: safeValue }):component("shared/text-input", { name: name, type: options.type||'text', value: safeValue, placeholder: hint, required: req, attributes: options.extra||'' });
  return component("shared/field", { label: options.hiddenLabel?'':component("shared/field-label", { text: label }), input: input });
}
function categoryField(value = 'Thực phẩm') {
  const select=UI.create('select',{attributes:{name:'category','aria-label':'Danh mục',required:true}});
  for(const name of categoryNames){
    const option=UI.create('option',{text:name,attributes:{value:name}});
    option.selected=name===value;
    select.append(option);
  }
  return component('shared/field',{label:component('shared/field-label',{text:'Danh mục'}),input:select.outerHTML});
}
function selectField(name,label,value,options){
  const select=UI.create('select',{attributes:{name,required:true,'aria-label':label}});
  for(const option of options){const node=UI.create('option',{text:option.label,attributes:{value:option.value}});if(String(value)===String(option.value))node.setAttribute('selected','');select.append(node);}
  return component('shared/field',{label:component('shared/field-label',{text:label}),input:select.outerHTML});
}
function productLocationFields(p){
  const s=shelves.find(s=>s.id===p.shelfId),face=s&&Shelves.faces(s).includes(p.face)?p.face:'A';
  return selectField('shelfId','Kệ',s?.id||'',[{value:'',label:'Chọn kệ'},...shelves.map(s=>({value:s.id,label:'Kệ '+s.code}))])+selectField('face','Mặt kệ',face,(s?Shelves.faces(s):['A']).map(f=>({value:f,label:'Mặt '+f})))+selectField('floor','Tầng (từ dưới lên)',p.floor||1,Array.from({length:s?Shelves.floors(s,face):1},(_,i)=>({value:i+1,label:'Tầng '+(i+1)})));
}
function productBarcodeField(p){
  const input=field('barcode','Mã vạch',p.barcode||'',{required:false,placeholder:'Nhập hoặc quét mã vạch',extra:'maxlength="64"'});
  return component('shared/barcode-field',{field:input,scanIcon:icon('scan')});
}
function renderEdit() {
  const adding=state.page==='add',p=adding?{name:'',description:'',price:'',shelfQty:0,warehouseQty:0,stock:true,aisle:'',shelf:'',image:uploadImage,...addProductDraft}:{...currentProduct(),...(editProductDraft?.product===state.product?editProductDraft.values:{})};
  return component("screens/product-edit", { header: header(adding?'Thêm sản phẩm':'Chỉnh sửa sản phẩm'), imagePreview: p.image?component("shared/product-image", { source: p.image, alt: escapeHTML(p.name) }):component("shared/upload-placeholder", { icon: icon('upload') }), nameField: field('name','Tên sản phẩm',p.name,{hiddenLabel:true,extra:'maxlength="120"'}), barcodeField:productBarcodeField(p,adding), categoryField: categoryField(p.category),saleStatusField:adding?'':selectField('saleStatus','Trạng thái',p.saleStatus||'active',[{value:'active',label:'Đang bán'},{value:'stopped',label:'Ngừng bán'}]), descriptionField: field('description','Mô tả sản phẩm',p.description,{hiddenLabel:true,textarea:true}), priceField: field('price','Đơn giá',p.price,{type:'number',hiddenLabel:true,extra:'min="1" max="1000000000" step="1"'}), quantityFields:field('shelfQty','Số lượng trên kệ',p.shelfQty,{type:'number',extra:'min="0" step="1"'})+field('warehouseQty','Số lượng trong kho',p.warehouseQty,{type:'number',extra:'min="0" step="1"'}),unitField:field('unit','Đơn vị tính',p.unit||'hộp',{extra:'maxlength="20"'}),locationFields:productLocationFields(p), submitLabel: adding?'Thêm':'Cập nhật' });
}
function renderMap() {
  const edit = state.page === 'map-edit' && state.role === 'owner';
  if(edit && !mapDraft)mapDraft={shelves:structuredClone(shelves)};
  const layout=edit?mapDraft.shelves:shelves;
  const directions = !edit && state.mapMode === 'directions';
  const p = directions ? products.find(product => product.id === state.product&&productVisible(product)) : null;
  const plan=directions&&p?StoreRouting.plan(layout,[{shelfId:p.shelfId,face:p.face}]):null;
  const canRoute=!!plan?.stops.length;
  const target=p?.shelfId;
  const editAction = !edit && !directions && state.role === 'owner' ? component('shared/edit-map-button') : '';
  const findProductButton = !edit && !directions && state.role !== 'owner' ? primary('Tìm sản phẩm','go','data-page="home"') : '';
  let route = '', details = '';
  if (edit) {
    const selected=layout.find(s=>s.id===selectedShelfId)||layout[0];selectedShelfId=selected?.id;
    details=component('shared/shelf-editor',{
      fields:selected?selectField('faceCount','Mặt kệ '+selected.code,selected.faceCount,[{value:1,label:'A'},{value:2,label:'A | B'}])+field('floorCount','Số tầng',selected.floorsA,{type:'number',extra:'min="1" max="10" step="1"'}):'',
      addButton:inventoryButton('Thêm kệ','add-shelf',''),deleteButton:selected?inventoryButton('Xóa kệ','delete-shelf',selected.id):'',
      saveButton:UI.render('button',{text:'Lưu thay đổi',className:'primary',attributes:{'data-action':'save-map',disabled:!mapDirty()}}),cancelButton:UI.render('button',{text:'Hủy',className:'secondary',attributes:{'data-action':'cancel-map'}})
    });
  } else if (canRoute) {
    const stop=plan.stops[0];
    route=component('shared/map-route',{path:stop.points.map((point,index)=>`${index?'L':'M'}${point.x} ${point.y}`).join(' ')});
    const steps=['Đi theo lối đi được đánh dấu',`Đến kệ ${stop.shelf} · Mặt ${stop.face}`,`Tìm sản phẩm tại tầng ${p.floor} (từ dưới lên)`];
    details = component('shared/map-directions', {
      name:escapeHTML(p.name), pinIcon:icon('pin'), location:escapeHTML(position(p)),
      steps:steps.map((text,index)=>component('shared/route-step',{className:state.step===index?'active':'',index,text})).join(''),editAction
    });
  } else if (directions) {
    details = component('shared/map-unavailable', {message:p?'Vị trí kệ của sản phẩm chưa có trên sơ đồ. Vui lòng chọn sản phẩm khác hoặc liên hệ cửa hàng.':'Sản phẩm không còn trong danh sách. Vui lòng chọn lại sản phẩm.',editAction});
  } else {
    details = component('shared/map-overview', {pinIcon:icon('pin'),findProductButton,editAction});
  }
  return component('screens/map', {
    header:header(edit?'Chỉnh sửa bản đồ':directions?'Chỉ đường đến sản phẩm':'Bản đồ cửa hàng', !edit && !directions),
    route,shelves:layout.map(s=>MapUI.shelfHTML(s,edit?s.id===selectedShelfId:canRoute&&s.id===target)).join(''),
    details,mode:edit?'edit':directions?'directions':'overview'
  });
}
function renderHistory() {
  const query=normalize(state.historyQuery||'');
  return component("screens/history", { header: header('Sản phẩm đã xem'), searchBox: searchBox(state.historyQuery||'','Tìm sản phẩm đã xem','history-search'), clearAction:historyItems.length?UI.render('button',{text:'Xóa tất cả',className:'secondary danger-button',attributes:{'data-action':'clear-history'}}):'', rows: visibleHistory().filter(h=>normalize(h.name).includes(query)).map(historyRow).join('') || empty(visibleHistory().length?'Không có sản phẩm đã xem phù hợp':'Chưa có sản phẩm đã xem',visibleHistory().length?'Thử tìm theo tên sản phẩm khác.':'Các sản phẩm bạn mở xem chi tiết sẽ xuất hiện tại đây.') });
}
function renderProfile() {
  return component('screens/profile-edit',{
    header:header('Thông tin cá nhân'),
    nameField:field('name','Họ tên',state.profile.name,{extra:'maxlength="120" autocomplete="name" aria-describedby="profile-name-error"'}),
    phoneField:field('phone','Số điện thoại',state.profile.phone,{type:'tel',required:false,extra:'disabled aria-describedby="profile-phone-hint"'})
  });
}
function profileNameChanged(value){
  const name=String(value||'').trim();
  return name.length>0&&name.length<=120&&name!==state.profile.name.trim();
}
function clearFormError(form){
  const errorBox=form.querySelector('#form-error');
  if(errorBox)errorBox.textContent='';
  for(const input of form.querySelectorAll('[data-form-error]')){
    input.removeAttribute('aria-invalid');input.removeAttribute('data-form-error');
    const descriptions=(input.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='form-error');
    if(descriptions.length)input.setAttribute('aria-describedby',descriptions.join(' '));else input.removeAttribute('aria-describedby');
  }
  delete form.dataset.errorDependencies;
}
function showFormError(form,error,fields=error.fields||[]){
  clearFormError(form);
  const errorBox=form.querySelector('#form-error');
  if(errorBox)errorBox.textContent=error.message;
  form.dataset.errorDependencies=JSON.stringify(error.relatedFields||fields);
  for(const name of fields){
    const input=form.elements.namedItem(name);if(!input||!input.setAttribute)continue;
    input.setAttribute('aria-invalid','true');input.setAttribute('data-form-error','');
    if(errorBox){const descriptions=new Set((input.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));descriptions.add('form-error');input.setAttribute('aria-describedby',[...descriptions].join(' '));}
  }
}
function updateFormErrorOnInput(input){
  const form=input.closest('form[data-form]');if(!form)return;
  const dependencies=JSON.parse(form.dataset.errorDependencies||'[]');
  if(dependencies.includes(input.name))clearFormError(form);
  if(input.getAttribute('aria-invalid')==='true'&&!input.hasAttribute('data-form-error')&&input.validity?.valid)input.removeAttribute('aria-invalid');
}
let pendingProfileExit=null;
function profileDirty(){
  if(!['profile','profile-edit'].includes(state.page))return false;
  const input=$('[data-form="profile"] [name="name"]');
  return !!input&&input.value.trim()!==state.profile.name.trim();
}
function confirmProfileExit(proceed){
  pendingProfileExit=proceed;
  showModal(component('dialogs/discard-profile'));
}
function renderChangePassword(){
  if(!Auth.current())return header('Đổi mật khẩu')+empty('Vui lòng đăng nhập','Đăng nhập để đổi mật khẩu tài khoản.',primary('Đăng nhập','go','data-page="login"'));
  return component('screens/change-password',{
    header:header('Đổi mật khẩu'),
    currentField:field('currentPassword','Mật khẩu hiện tại','',{type:'password',extra:'autocomplete="current-password"'}),
    passwordField:field('password','Mật khẩu mới','',{type:'password',extra:'minlength="6" autocomplete="new-password"'}),
    confirmField:field('confirm','Xác nhận mật khẩu mới','',{type:'password',extra:'minlength="6" autocomplete="new-password"'})
  });
}
function renderAuth() {
  const page=state.page;
  if(page==='reset-success'){
    const signedInChange=state.passwordSuccess==='change'&&!!Auth.current();
    return component('screens/reset-success',{header:header('Đổi mật khẩu',signedInChange),checkIcon:icon('check'),description:signedInChange?'Mật khẩu của bạn đã được cập nhật.':'Đăng nhập bằng mật khẩu mới của bạn.',actionButton:signedInChange?primary('Đóng','go','data-page="account"'):primary('Đăng nhập','go','data-page="login"')});
  }
  if(page==='otp')return component("screens/otp", { header: header('Xác thực mã OTP'), phone: escapeHTML(state.resetPhone ? state.resetPhone.slice(0,3)+' ••• ••'+state.resetPhone.slice(-2) : ''), digits: Array.from({length:6},(_,i)=>component("shared/otp-input", { index: i, labelNumber: i+1 })).join('') });
  const titles={login:'Đăng nhập',register:'Tạo tài khoản',forgot:'Quên mật khẩu',reset:'Đặt mật khẩu mới'};
  const title=titles[page];
  return component("screens/auth", { header: header(title), intro: page==='login'?'Đăng nhập để có trải nghiệm tốt hơn':page==='register'?'Sử dụng tài khoản để có trải nghiệm tốt hơn':page==='forgot'?'Thực hiện khôi phục tài khoản của bạn':'Tạo mật khẩu mới cho tài khoản của bạn.', formName: page, nameField: page==='register'?field('name','Nhập tên của bạn','',{hiddenLabel:true}):'', phoneField: page!=='reset'?field('phone','Nhập số điện thoại của bạn','',{type:'tel',hiddenLabel:true,extra:'autocomplete="tel" pattern="[0-9 +]{9,15}"'}):'', passwordField: page!=='forgot'?field('password',page==='reset'?'Nhập mật khẩu mới':'Nhập mật khẩu của bạn','',{type:'password',hiddenLabel:true,extra:'minlength="6" autocomplete="new-password"'}):'', confirmationField: page==='reset'?field('confirm','Nhập lại mật khẩu mới','',{type:'password',hiddenLabel:true,extra:'minlength="6" autocomplete="new-password"'}):'', roleSelector: '', submitLabel: page==='forgot'?'Xác minh':page==='reset'?'Đổi mật khẩu':title, links: page==='login'?component("shared/login-links"):component("shared/return-login-link") });
}
function render() {
  if(saleCameraStream)stopSaleCamera();
  saveData();
  if(state.role!=='owner'&&state.page==='sales')stopSaleCamera();
  const functions={home:renderHome,search:renderSearch,product:renderProduct,account:renderAccount,saved:renderSaved,shopping:renderShopping,'shopping-route':renderShoppingRoute,manage:renderManage,sales:renderSales,scanner:renderScanner,'sale-edit':renderSaleEdit,edit:renderEdit,add:renderEdit,map:renderMap,'map-edit':renderMap,history:renderHistory,profile:renderProfile,'profile-edit':renderProfile,'change-password':renderChangePassword,login:renderAuth,register:renderAuth,forgot:renderAuth,otp:renderAuth,reset:renderAuth,'reset-success':renderAuth,customers:renderCustomers};
  if (state.page === 'map-edit' && state.role !== 'owner') {
    state.page = 'map';
    state.mapMode = 'overview';
  }
  const el=$('#screen');
  el.className=state.page==='home'&&state.role==='owner'?'owner-home':({edit:'edit-product',add:'edit-product',product:'product-detail',map:'map-page','map-edit':'map-page',login:'auth',register:'auth',forgot:'auth',reset:'auth',otp:'auth'}[state.page]||state.page);
  el.innerHTML=(functions[state.page]||renderHome)();
  if(state.page==='map-edit')updateShelfEditMode();
  let active=['map','map-edit'].includes(state.page)?'map':state.page==='saved'?'saved':['account','manage','reports','edit','add','customers','profile','profile-edit','login','register','forgot','otp','reset','reset-success'].includes(state.page)?'account':'home';
  // The reference feedback screen has no highlighted bottom tab.
  if(['reports','report-detail'].includes(state.page))active='home';
  if(state.page==='sales')active='sales';
  if(['shopping','shopping-route'].includes(state.page))active='shopping';
  const navigation=state.role==='owner'?[['home','Trang chủ','home'],['sales','Bán hàng','scan'],['map','Bản đồ','map'],['account','Quản lý','user']]:[['home','Trang chủ','home'],['map','Bản đồ','map'],['saved','Đã lưu','bookmark'],['account','Tài khoản','user']];
  $('#navigation').innerHTML=navigation.map(([page,label,ico])=>component("shared/navigation", { className: active===page?'active':'', page: page, attributes: active===page?'aria-current="page"':'', icon: icon(ico), label: label })).join('');
  if(state.page==='sales'||state.page==='sale-edit')refreshSaleSources();
  updateCategoryScroll();
}
function updateCategoryScroll() {
  const row=$('#home-categories'),track=$('.category-scroll-track');
  if(!row||!track)return;
  const max=row.scrollWidth-row.clientWidth;
  track.hidden=max<=1;
  if(max<=1)return;
  const width=track.clientWidth;
  const thumb=Math.min(width,Math.max(width*0.75,width*row.clientWidth/row.scrollWidth));
  const offset=Math.max(0,Math.min(1,row.scrollLeft/max))*(width-thumb);
  track.style.setProperty('--scroll-thumb-width',`${thumb}px`);
  track.style.setProperty('--scroll-thumb-offset',`${offset}px`);
}
document.addEventListener('scroll',event=>{
  if(event.target.id==='home-categories')updateCategoryScroll();
},true);
window.addEventListener('resize',updateCategoryScroll);
window.addEventListener('resize',()=>closeShelfPopover());
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('.shelf-popover')){event.preventDefault();closeShelfPopover(true);}});
let toastTimer;
function toast(message){clearTimeout(toastTimer);const el=$('#toast');el.textContent=message;el.classList.add('visible');toastTimer=setTimeout(()=>el.classList.remove('visible'),3200);}
function showModal(content){const modal=$('#modal');modal.innerHTML=content;modal.showModal();}
function closeShelfPopover(restoreFocus=false){
  const popup=$('.shelf-popover');if(!popup)return;
  const map=popup.closest('.physical-map');
  const shelf=map?.querySelector('[data-shelf-inspected]');
  popup.remove();
  if(shelf){shelf.removeAttribute('data-shelf-inspected');shelf.removeAttribute('aria-expanded');shelf.removeAttribute('aria-controls');if(restoreFocus)shelf.focus({preventScroll:true});}
}
function showShelfPopover(s,anchor){
  const map=anchor?.closest('.physical-map');if(!map)return;
  const same=$('.shelf-popover')?.dataset.shelfId===s.id;
  closeShelfPopover();if(same)return;
  const template=document.createElement('template');
  template.innerHTML=component('shared/shelf-popover',{id:s.id,code:s.code,faces:s.faceCount===2?'2 mặt · A và B':'1 mặt · A',floors:s.faceCount===2&&s.floorsA!==s.floorsB?`Mặt A: ${s.floorsA} tầng · Mặt B: ${s.floorsB} tầng`:`${s.floorsA} tầng mỗi mặt`,closeIcon:icon('close')});
  const popup=template.content.firstElementChild;map.append(popup);
  anchor.setAttribute('data-shelf-inspected','');anchor.setAttribute('aria-expanded','true');anchor.setAttribute('aria-controls','shelf-popover');
  const bounds=map.getBoundingClientRect(),target=anchor.getBoundingClientRect();
  const center=(target.left+target.right)/2-bounds.left;
  const width=popup.offsetWidth,height=popup.offsetHeight;
  const left=Math.max(8,Math.min(map.clientWidth-width-8,center-width/2));
  const above=target.top-bounds.top-height-10;
  const below=above<8;
  const top=Math.max(8,Math.min(map.clientHeight-height-8,below?target.bottom-bounds.top+10:above));
  popup.style.left=left+'px';popup.style.top=top+'px';
  popup.classList.toggle('below',below);popup.style.setProperty('--arrow-x',Math.max(12,Math.min(width-12,center-left))+'px');
  popup.focus({preventScroll:true});
}
function feedbackModal(){
  if(state.role==='owner')return;
  const p=currentProduct();if(!isSelling(p)||!p.stock)return;
  showModal(component('dialogs/feedback',{productId:p.id,name:p.name,location:position(p)}));
}
function addHistory(p){if(!p)return;historyItems=historyItems.filter(h=>h.id!==p.id);historyItems.unshift({id:p.id,name:p.name,location:position(p)});historyItems=historyItems.slice(0,50);saveData();}
let uploadImage='';
let recognition;
function stopRecognition(){if(recognition){const active=recognition;recognition=null;active.stop();}}
function setVoiceState(phase,title,message){
  const visual=$('.voice-visual');if(!visual)return;
  visual.dataset.state=phase;
  $('#voice-title').textContent=title;
  $('#voice-status').textContent=message;
  $('#voice-close').textContent=phase==='listening'||phase==='starting'?'Dừng nghe':'Đóng';
}
document.addEventListener('close', event => {
  if (event.target.id === 'modal') stopRecognition();
}, true);
document.addEventListener('click',event=>{
  if(!event.target.closest('.physical-shelf,.shelf-popover'))closeShelfPopover();
  const button=event.target.closest('[data-action]');if(!button)return;
  const {action,id,value,page}=button.dataset;
  if (button.tagName === 'A') {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
  }
  if(action==='go'){go(page,page==='manage'?{manageFilter:button.dataset.stockFilter||'all',manageSaleFilter:'all',manageQuery:''}:{});return;}
  if(action==='directions'){
    if (!products.some(p=>p.id===id&&productVisible(p))) { toast('Sản phẩm không còn trong danh sách.'); return; }
    go('map',{product:id,mapMode:'directions',step:0});return;
  }
  if(action==='clear-history'){historyItems=[];render();toast('Đã xóa danh sách sản phẩm đã xem');return;}
  if(action==='remove-history-item'){historyItems=historyItems.filter(h=>h.id!==id);render();return;}
  if(action==='reset-customer-password'){
    const tempPassword = 'temp' + Math.random().toString(36).substr(2, 6);
    toast(`Mật khẩu tạm: ${tempPassword} đã được gửi qua SMS`);
    return;
  }
  if(action==='lock-customer'){
    if(confirm('Bạn có chắc muốn khóa tài khoản này?')){
      toast('Đã khóa tài khoản khách hàng');
    }
    return;
  }
  if(action==='start-sale-scan'){scanPurpose='sales';go('scanner');startSaleCamera();return;}
  if(action==='scan-product-barcode'){
    if(state.role!=='owner'||!['add','edit'].includes(state.page))return;
    const form=$('[data-form="product-edit"]');if(!form)return;
    const {image,...values}=Object.fromEntries(new FormData(form).entries());
    const draft={...values,image:uploadImage||(state.page==='edit'?currentProduct().image:'')};
    productScanReturn={page:state.page,product:state.product,editingReport:state.editingReport||null,scrollTop:$('#screen').scrollTop};
    if(state.page==='add'){addProductDraft=draft;addProductDraftScroll=productScanReturn.scrollTop;}
    else editProductDraft={product:state.product,values:draft};
    scanPurpose=state.page;go('scanner');startSaleCamera();return;
  }
  if(action==='retry-scanner'){startSaleCamera();return;}
  if(action==='edit-sale'){const line=saleLines.find(l=>l.id===id);if(line){saleEditDraft=structuredClone(line);go('sale-edit');}return;}
  if(action==='sale-source'){
    syncSaleLines();const el=button.closest('.sale-line'),line=saleEditDraft;if(!line)return;line.source=value;
    if(value==='both'){line.shelfAmount=Number(line.total)||1;line.warehouse=1;el.querySelector('[name=shelf]').value=line.shelfAmount;el.querySelector('[name=warehouse]').value=1;line.total=line.shelfAmount+1;}
    else el.querySelector('[name=total]').value=line.total;
    refreshSaleSources();return;
  }
  if(action==='sale-suggest'){
    addSaleProduct(id);$('[name=saleSearch]').value='';$('#sale-suggestions').hidden=true;$('[name=saleSearch]').focus();return;
  }
  if(action==='add-shopping'){
    const p=products.find(p=>p.id===id);if(!isSelling(p)||!p.stock)return;
    const item=shopping.find(i=>i.id===id);if(!item)shopping.push({id,picked:false});
    invalidateShoppingRoute();saveData();
    const count=$('.shopping-count');if(count)count.textContent=visibleShopping().length;
    const entry=$('.shopping-entry');if(entry)entry.setAttribute('aria-label',`Danh sách mua sắm, ${visibleShopping().length} món`);
    toast(item?'Sản phẩm đã có trong danh sách':'Đã thêm vào danh sách mua sắm');
    return;
  }
  if(action==='remove-shopping'){shopping=shopping.filter(i=>i.id!==id);invalidateShoppingRoute();render();return;}
  if(action==='start-shopping-route'){invalidateShoppingRoute();go('shopping-route');return;}
  if(action==='pick-shopping-stop'){
    const stop=shoppingRoute?.stops[0];if(!stop||stop.key!==value)return;
    shopping=shopping.filter(i=>{const p=products.find(p=>p.id===i.id);return !productVisible(p)||locationKey(p)!==value;});
    shoppingOrigin={x:stop.x,y:stop.y};shoppingRoute=null;render();return;
  }
  if(action==='clear-sale'){if(saleLines.length)showModal(component('dialogs/clear-sale'));return;}
  if(action==='confirm-clear-sale'){saleLines=[];saleEditDraft=null;$('#modal').close();render();toast('Đã xóa sản phẩm khỏi lượt bán');return;}
  if(action==='remove-sale'){syncSaleLines();saleLines=saleLines.filter(l=>l.id!==id);render();return;}
  if(action==='quantity'){
    if(state.role!=='owner')return;
    const [productId,type]=id.split('|'),p=products.find(p=>p.id===productId);if(!p)return;
    const fields=type==='count'?field('shelfQty','Số thực tế trên kệ',p.shelfQty,{type:'number',extra:'min="0" step="1"'})+field('warehouseQty','Số thực tế trong kho',p.warehouseQty,{type:'number',extra:'min="0" step="1"'}):field('amount',type==='receive'?'Số lượng nhập kho':'Số chuyển từ kho lên kệ',1,{type:'number',extra:'min="1" step="1"'});
    showModal(component('dialogs/quantity',{title:quantityTitles[type],name:p.name,productId,type,fields}));return;
  }
  if(action==='back'){back();return;}
  if(action==='product'){if(!productVisible(products.find(p=>p.id===id)))return;state.product=id;addHistory(currentProduct());go('product');return;}
  if(action==='history-item'){if(id&&products.some(p=>p.id===id&&productVisible(p))){state.product=id;addHistory(currentProduct());go('product');}else go('search',{query:value,category:'Tất cả'});return;}
  if(action==='category'){go('search',{query:'',category:value});return;}
  if(action==='filter'){
    state.category=value;
    for(const chip of document.querySelectorAll('.filters [data-action=filter]')){
      const selected=chip.dataset.value===value;chip.classList.toggle('active',selected);chip.setAttribute('aria-pressed',String(selected));
    }
    $('#search-results').innerHTML=searchResultsHTML();
    history.replaceState({page:state.page},'',pageURL());
    return;
  }
  if(action==='more-requests'){
    if(state.role!=='owner'||state.page!=='home')return;
    const screen=$('#screen'),scrollTop=screen.scrollTop;
    state.requestLimit=(state.requestLimit||5)+10;render();screen.scrollTop=scrollTop;return;
  }
  if(action==='report-edit'){
    if(state.role!=='owner')return;
    const r=reports.find(r=>r.id===id&&!r.done);
    if(r&&products.some(p=>p.id===r.product)){uploadImage='';editProductDraft=null;productScanReturn=null;go('edit',{product:r.product,editingReport:r.id});}return;
  }
  if(action==='complete-report'){
    if(state.role!=='owner'||Auth.current()?.role!=='owner')return;
    const r=reports.find(r=>r.id===id&&!r.done);if(!r)return;
    r.done=true;r.resolvedAt=new Date().toISOString();saveData();render();toast('Đã đánh dấu kiểm tra xong.');return;
  }
  if(action==='save'){if(state.role==='owner')return;if(state.role!=='customer'){go('login');toast('Đăng nhập tài khoản khách hàng để lưu sản phẩm mua sau.');return;}const p=currentProduct();if(!isSelling(p))return;if(saved.has(p.id)){saved.delete(p.id);toast('Đã bỏ lưu sản phẩm');}else{saved.add(p.id);toast('Đã lưu sản phẩm');}render();return;}
  if(action==='unsave'){saved.delete(id);render();toast('Đã bỏ lưu sản phẩm');return;}
  if(action==='edit'){uploadImage='';editProductDraft=null;productScanReturn=null;go('edit',{product:id,editingReport:null});return;}
  if(action==='add'){uploadImage='';addProductDraft=null;addProductDraftScroll=0;productScanReturn=null;go('add',{editingReport:null});return;}
  if(action==='feedback'){feedbackModal();return;}
  if(action==='close-modal'){stopRecognition();$('#modal').close();return;}
  if(action==='discard-profile'){
    const proceed=pendingProfileExit;pendingProfileExit=null;
    const input=$('[data-form="profile"] [name="name"]');
    if(input)input.value=state.profile.name;
    $('#modal').close();if(proceed)proceed();return;
  }
  if(action==='notifications'){state.notifications=!state.notifications;render();return;}
  if(action==='logout'){Auth.logout();applyAccount(null);go('account');toast('Đã đăng xuất');return;}
  if(action==='route-step'){if(state.mapMode==='directions'){state.step=Number(value);render();}return;}
  if(action==='close-shelf-popover'){closeShelfPopover(true);return;}
  if(action==='shelf')return;
  if(action==='cancel-map'){go('map');return;}
  if(action==='discard-map'){
    const proceed=pendingMapExit;pendingMapExit=null;mapDraft=null;
    $('#modal').close();if(proceed)proceed();return;
  }
  if(action==='save-map'){
    if(state.role!=='owner'||state.page!=='map-edit'||!mapDirty())return;
    const errors=Shelves.validate(mapDraft.shelves,products);
    if(!errors.length){const reachable=StoreRouting.plan(mapDraft.shelves,products.map(p=>({shelfId:p.shelfId,face:p.face})));if(reachable.unreachable.length)errors.push('Có mặt kệ chưa có lối đi từ cửa vào. Hãy di chuyển kệ để tạo lối đi.');}
    if(errors.length){$('#map-error').textContent=errors.join(' ');return;}
    try{
      const next=inventoryData();next.shelves=structuredClone(mapDraft.shelves);next.products=products.map(p=>({...p,shelf:next.shelves.find(s=>s.id===p.shelfId).code}));AppData.save(next);
      shelves=next.shelves;products=next.products;mapDraft=null;invalidateShoppingRoute();
      go('map');toast('Đã lưu thay đổi bản đồ');
    }catch(error){$('#map-error').textContent=error.message;}return;
  }
  if(action==='physical-shelf'){
    if(state.page==='map-edit'){selectedShelfId=id;updateShelfEditMode();return;}
    const s=shelves.find(s=>s.id===id);if(s)showShelfPopover(s,button);return;
  }
  if(action==='add-shelf'&&state.role==='owner'&&mapDraft){
    let n=1;while(mapDraft.shelves.some(s=>s.code==='K'+n))n++;
    const s=Shelves.create(mapDraft.shelves,'K'+n);
    if(!s){toast('Không còn vùng trống phù hợp để thêm kệ. Hãy sắp xếp lại bản đồ.');return;}
    mapDraft.shelves.push(s);selectedShelfId=s.id;render();return;
  }
  if(action==='rotate-shelf'&&state.role==='owner'&&mapDraft){
    const s=mapDraft.shelves.find(s=>s.id===id);if(!s)return;
    s.rotation=(s.rotation+90)%360;Shelves.normalize(s);selectedShelfId=id;render();return;
  }
  if(action==='delete-shelf'&&state.role==='owner'&&mapDraft){
    if(products.some(p=>p.shelfId===id)){toast('Kệ đang có sản phẩm. Chuyển sản phẩm sang kệ khác trước.');return;}
    mapDraft.shelves=mapDraft.shelves.filter(s=>s.id!==id);selectedShelfId=null;render();return;
  }
  if(action==='resend'){toast('Vui lòng nhập mã xác thực để tiếp tục.');return;}
  if(action==='scan'){scanPurpose='search';go('scanner');startSaleCamera();return;}
  if(action==='scan-search'){
    $('#modal').close();
    go('search',{query:'',category:'Tất cả'});
    $('#screen .search-box input').focus();
    return;
  }
  if(action==='voice'){
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    stopRecognition();
    showModal(component("dialogs/voice", { title: Recognition?'Đang mở micro':'Tìm bằng giọng nói', icon: icon('mic'), status: Recognition?'Cho phép truy cập micro để bắt đầu.':'Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Vui lòng dùng ô tìm kiếm.' }));
    if(Recognition){
      const active=new Recognition();recognition=active;active.lang='vi-VN';
      setVoiceState('starting','Đang mở micro','Cho phép truy cập micro để bắt đầu.');
      active.onstart=()=>{if(recognition===active)setVoiceState('listening','Đang lắng nghe','Nói tên sản phẩm bạn cần tìm.');};
      active.onresult=e=>{if(recognition!==active)return;const query=e.results[0][0].transcript;go('search',{query,category:'Tất cả'});};
      active.onerror=()=>{if(recognition===active)setVoiceState('idle','Không thể dùng micro','Kiểm tra quyền micro hoặc nhập tên sản phẩm bằng ô tìm kiếm.');};
      active.onend=()=>{if(recognition!==active)return;recognition=null;if($('.voice-visual')?.dataset.state==='listening')setVoiceState('idle','Đã dừng nghe','Chưa nhận được tên sản phẩm. Bạn có thể đóng và thử lại.');};
      try{active.start();}catch{recognition=null;setVoiceState('idle','Không thể dùng micro','Không thể khởi động micro. Vui lòng dùng ô tìm kiếm.');}
    }return;
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-form]');if(!form)return;event.preventDefault();
  const data=Object.fromEntries(new FormData(form).entries()),type=form.dataset.form;
  if(type==='shelf-properties')return;
  if(type==='sale-edit'){
    clearFormError(form);
    try{
      syncSaleLines();Inventory.apply(inventoryData(),[saleEditDraft],'sale',Auth.current());
      const index=saleLines.findIndex(l=>l.id===saleEditDraft.id);if(index<0)throw Error('Dòng bán không còn tồn tại.');
      saleLines[index]=structuredClone(saleEditDraft);saleEditDraft=null;go('sales',{},true);
    }catch(error){showFormError(form,error);}return;
  }
  if(type==='sale'||type==='quantity'){
    clearFormError(form);
    try{
      let next;
      if(type==='sale'){syncSaleLines();next=Inventory.apply(inventoryData(),saleLines,'sale',Auth.current());}
      else next=Inventory.apply(inventoryData(),[{...data,id:form.dataset.id}],form.dataset.type,Auth.current());
      commitInventory(next);
      if(type==='sale'){saleLines=[];stopSaleCamera();}
      if($('#modal').open)$('#modal').close();
      if(type==='quantity'&&state.page==='edit'){
        const p=currentProduct();const editor=$('[data-form=product-edit]');
        editor.elements.shelfQty.value=p.shelfQty;editor.elements.warehouseQty.value=p.warehouseQty;
      }else render();
      toast('Đã cập nhật số lượng');
    }catch(error){showFormError(form,error);}
    return;
  }
  if(type==='search'){
    if(state.page==='search')updateSearchQuery(data.query);
    else go('search',{query:data.query.trim(),category:'Tất cả'});
    return;
  }
  if(type==='manage-search'){state.manageQuery=data.query.trim();render();return;}
  if(type==='history-search'){state.historyQuery=data.query.trim();render();return;}
  if(type==='customer-search'){state.customerQuery=data.query.trim();render();return;}
  if(type==='product-edit'){
    clearFormError(form);
    const numeric=Number(data.price),name=data.name.trim(),shelf=shelves.find(s=>s.id===data.shelfId),face=data.face,floor=Number(data.floor),unit=data.unit.trim();
    const invalidFields=[];
    if(!name)invalidFields.push('name');if(!unit)invalidFields.push('unit');if(!shelf)invalidFields.push('shelfId');
    if(shelf&&!Shelves.faces(shelf).includes(face))invalidFields.push('face');
    if(!Number.isInteger(floor)||floor<1||(shelf&&floor>Shelves.floors(shelf,face)))invalidFields.push('floor');
    if(!Number.isFinite(numeric)||numeric<=0)invalidFields.push('price');
    if(invalidFields.length){showFormError(form,new Error('Nhập tên, đơn vị, giá hợp lệ và chọn đúng kệ, mặt, tầng.'),invalidFields);return;}
    const adding=state.page==='add';
    if(!Auth.current()||Auth.current().role!=='owner'){showFormError(form,new Error('Chỉ chủ cửa hàng được sửa sản phẩm.'));return;}
    if(!categoryNames.includes(data.category)){showFormError(form,new Error('Chọn danh mục hợp lệ cho sản phẩm.'),['category']);return;}
    const saleStatus=adding?'active':data.saleStatus;
    if(!['active','stopped'].includes(saleStatus)){showFormError(form,new Error('Chọn trạng thái hợp lệ.'),['saleStatus']);return;}
    const barcode=data.barcode.trim();
    if(barcode&&products.some(p=>p.barcode===barcode&&(adding||p.id!==state.product))){showFormError(form,new Error('Mã vạch đã được dùng cho sản phẩm khác.'),['barcode']);return;}
    try{
      const quantity=key=>{try{return Inventory.quantity(data[key]);}catch(error){error.fields=[key];throw error;}};
      const shelfQty=quantity('shelfQty'),warehouseQty=quantity('warehouseQty');
      let next=structuredClone(inventoryData());
      if(!adding){const old=next.products.find(p=>p.id===state.product);if(old.shelfQty!==shelfQty||old.warehouseQty!==warehouseQty)next=Inventory.apply(next,[{id:old.id,shelfQty,warehouseQty}],'count',Auth.current());}
      const p=adding?{id:`product-${crypto.randomUUID()}`,saleStatus:'active',unit:'hộp',image:'assets/hao-hao.png',updatedAt:new Date().toISOString()}:next.products.find(p=>p.id===state.product);
      if((p.saleStatus||'active')!==saleStatus)p.saleStatusUpdatedAt=new Date().toISOString();
      p.saleStatus=saleStatus;
      Object.assign(p,{name,barcode,category:data.category,description:data.description.trim(),price:numeric,shelfQty,warehouseQty,stock:shelfQty+warehouseQty>0,unit,shelfId:shelf.id,shelf:shelf.code,face,floor});
      const locationErrors=Shelves.validate(shelves,[p]);if(locationErrors.length)throw Object.assign(new Error(locationErrors.join(' ')),{fields:['shelfId','face','floor']});
      if(uploadImage)p.image=uploadImage;if(adding)next.products.push(p);commitInventory(next);
    }catch(error){showFormError(form,error);return;}
    if(adding){addProductDraft=null;addProductDraftScroll=0;}else editProductDraft=null;
    productScanReturn=null;
    if(state.editingReport){go('home',{editingReport:null});}else go('manage');
    toast(adding?'Đã thêm sản phẩm':'Đã cập nhật sản phẩm');return;
  }
  if(type==='feedback'){
    if(state.role==='owner'||form.dataset.busy)return;
    const p=products.find(p=>p.id===form.dataset.productId);if(!isSelling(p)||!p.stock){toast('Sản phẩm hiện không còn được bán hoặc đã hết hàng.');return;}
    const now=new Date();
    form.dataset.busy='true';
    reports.unshift({id:`report-${Date.now()}`,product:p.id,name:p.name,reason:'Không tìm thấy sản phẩm trên kệ',kind:'shelf-check',location:position(p),createdAt:now.toISOString(),day:'Hôm nay',time:now.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}),done:false});saveData();$('#modal').close();toast('Đã gửi yêu cầu kiểm tra kệ đến cửa hàng.');return;
  }
  if(['profile','login','register','forgot','otp','reset','change-password'].includes(type)) {
    if(form.dataset.busy)return;
    if(type==='profile'&&!profileNameChanged(data.name))return;
    form.dataset.busy='true';
    const submit=form.querySelector('[type=submit]');
    if(submit)submit.disabled=true;
    const origin=state.page;
    const errorBox=form.querySelector('#form-error');
    clearFormError(form);
    try {
      if(type==='profile'){applyAccount(Auth.updateProfile(data));go('profile');toast('Đã lưu thay đổi');}
      if(type==='login'||type==='register'){
        const account=await Auth[type](data);
        applyAccount(account);
        if(state.page===origin)go('account');
        toast(type==='register'?'Đã tạo tài khoản khách hàng':'Đăng nhập thành công');
      }
      if(type==='forgot'){const number=Auth.requestReset(data.phone);go('otp',{resetPhone:number});}
      if(type==='otp'){Auth.verify(Array.from({length:6},(_,i)=>data[`digit${i}`]).join(''));go('reset');}
      if(type==='change-password'){await Auth.changePassword(data);if(state.page===origin)go('reset-success',{passwordSuccess:'change'});}
      if(type==='reset'){await Auth.reset(data.password,data.confirm);if(state.page===origin)go('reset-success',{passwordSuccess:'reset'});}
    } catch(error) {
      if(form.isConnected){if(errorBox)showFormError(form,error);else toast(error.message);}
    } finally {delete form.dataset.busy;if(submit)submit.disabled=type==='profile'?!profileNameChanged(form.elements.name.value):false;}
    return;
  }
});
document.addEventListener('input',event=>{
  updateFormErrorOnInput(event.target);
  if(state.page==='search'&&event.target.name==='query'&&event.target.closest('[data-form="search"]')){
    updateSearchQuery(event.target.value);
  }
  if(event.target.closest('.sale-line')){syncSaleLines();refreshSaleSources();}
  if(event.target.name==='saleSearch'){
    const q=normalize(event.target.value.trim()),list=$('#sale-suggestions');
    list.hidden=!q;
    const matches=products.filter(p=>isSelling(p)&&normalize(p.name).includes(q)).slice(0,8);
    list.innerHTML=matches.length?matches.map(p=>component('shared/sale-suggestion',{id:p.id,image:p.image,name:p.name})).join(''):UI.render('text',{tag:'p',text:'Không tìm thấy sản phẩm phù hợp.'});
  }
  const profileForm=event.target.closest('[data-form="profile"]');
  if(profileForm){
    const name=profileForm.elements.name;
    profileForm.querySelector('[type=submit]').disabled=!!profileForm.dataset.busy||!profileNameChanged(name.value);
    if(event.target===name){const empty=!name.value.trim(),error=profileForm.querySelector('#profile-name-error');name.setAttribute('aria-invalid',String(empty));error.hidden=!empty;error.textContent=empty?'Vui lòng nhập họ tên.':'';}
  }
  if(event.target.closest('.otp-fields')){event.target.value=event.target.value.replace(/\D/g,'').slice(0,1);if(event.target.value)event.target.nextElementSibling?.focus();}
});
document.addEventListener('invalid',event=>{
  const input=event.target;
  if(input.matches('input,textarea,select')&&input.closest('form[data-form]'))input.setAttribute('aria-invalid','true');
},true);
document.addEventListener('change',event=>{
  updateFormErrorOnInput(event.target);
  if(event.target.name==='manageStockStatus'){
    if(!['all','available','out','shelf-empty','warehouse-empty'].includes(event.target.value))return;
    updateManageFilters({manageFilter:event.target.value},'[name="manageStockStatus"]');return;
  }
  if(event.target.name==='manageSaleStatus'){
    if(!['all','active','stopped'].includes(event.target.value))return;
    updateManageFilters({manageSaleFilter:event.target.value},'[name="manageSaleStatus"]');return;
  }
  if(event.target.closest('[data-form=shelf-properties]')&&mapDraft){
    const s=mapDraft.shelves.find(s=>s.id===selectedShelfId);if(!s)return;
    const key=event.target.name,value=event.target.value;
    const n=Number(value);
    if(key==='faceCount'&&[1,2].includes(n))s.faceCount=n;
    else if(key==='floorCount'&&Number.isInteger(n)&&n>=1&&n<=10){s.floorsA=n;s.floorsB=n;}
    else{toast('Chọn mặt hợp lệ và số tầng từ 1 đến 10.');render();return;}
    render();return;
  }
  if(event.target.closest('[data-form=product-edit]')&&['shelfId','face'].includes(event.target.name)){
    const form=event.target.form;$('#product-location-fields').innerHTML=productLocationFields({shelfId:form.elements.shelfId.value,face:form.elements.face.value,floor:1});return;
  }
  if(event.target.closest('.sale-line')){syncSaleLines();refreshSaleSources();}
  if(event.target.name!=='image'||!event.target.files?.[0])return;
  const file=event.target.files[0];if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){toast('Chọn ảnh PNG, JPEG hoặc WebP không quá 5 MB.');event.target.value='';return;}
  const reader=new FileReader();reader.onload=()=>{uploadImage=String(reader.result);const image=new Image();image.src=uploadImage;image.alt='Ảnh sản phẩm đã chọn';if(state.page==='add'&&addProductDraft)addProductDraft.image=uploadImage;if(state.page==='edit'&&editProductDraft?.product===state.product)editProductDraft.values.image=uploadImage;$('#upload-preview')?.replaceChildren(image);};reader.readAsDataURL(file);
});
let shelfDrag=null;
document.addEventListener('pointerdown',event=>{
  const element=event.target.closest('.physical-shelf');if(!element||state.page!=='map-edit'||state.role!=='owner')return;
  const s=mapDraft.shelves.find(s=>s.id===element.dataset.id),bounds=element.closest('.physical-map').getBoundingClientRect();
  selectedShelfId=s.id;
  for(const node of document.querySelectorAll('.physical-shelf')){
    const selected=node.dataset.id===s.id;node.classList.toggle('active',selected);node.setAttribute('aria-pressed',String(selected));
  }
  // Update only the property panel so the pressed shelf retains pointer capture.
  const preview=document.createElement('template');preview.innerHTML=renderMap();
  const fields=preview.content.querySelector('[data-form=shelf-properties]');
  if(fields)$('[data-form=shelf-properties]').replaceChildren(...fields.childNodes);
  const deleteButton=$('[data-action=delete-shelf]');if(deleteButton)deleteButton.dataset.id=s.id;
  updateShelfEditMode();element.focus({preventScroll:true});
  const r=Shelves.rect(s),corner=event.target.closest('[data-resize-corner]')?.dataset.resizeCorner;
  shelfDrag={id:s.id,startX:event.clientX,startY:event.clientY,x:s.x,y:s.y,width:s.width,height:s.height,left:r.left,top:r.top,right:r.right,bottom:r.bottom,corner,mode:corner?'resize':'move',bounds,element,moved:false};element.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove',event=>{
  if(!shelfDrag)return;const d=shelfDrag,s=mapDraft.shelves.find(s=>s.id===d.id);if(!s)return;
  const dx=(event.clientX-d.startX)/d.bounds.width*100,dy=(event.clientY-d.startY)/d.bounds.height*100;if(d.mode==='none'||Math.abs(dx)+Math.abs(dy)<.5)return;d.moved=true;
  if(d.mode==='resize'){
    const snap=value=>Math.round(value/Shelves.GRID)*Shelves.GRID;
    const west=d.corner.includes('w'),north=d.corner.includes('n');
    let left=d.left,right=d.right,top=d.top,bottom=d.bottom;
    if(west)left=Math.max(2,d.right-60,Math.min(d.right-Shelves.GRID,snap(d.left+dx)));
    else right=Math.min(98,d.left+60,Math.max(d.left+Shelves.GRID,snap(d.right+dx)));
    if(north)top=Math.max(2,d.bottom-60,Math.min(d.bottom-Shelves.GRID,snap(d.top+dy)));
    else bottom=Math.min(90,d.top+60,Math.max(d.top+Shelves.GRID,snap(d.bottom+dy)));
    let w=right-left,h=bottom-top;
    // Clamp at a square, preserving the opposite corner and the declared face axes.
    const horizontal=s.rotation%180===90;
    if(!horizontal&&w>h){w=h;if(west)left=right-w;else right=left+w;}
    if(horizontal&&h>w){h=w;if(north)top=bottom-h;else bottom=top+h;}
    s.width=horizontal?h:w;s.height=horizontal?w:h;s.x=(left+right)/2;s.y=(top+bottom)/2;
  }else Object.assign(s,Shelves.snapPosition(s,d.x+dx,d.y+dy,mapDraft.shelves));
  const next=Shelves.rect(s);d.element.style.left=next.left+'%';d.element.style.top=next.top+'%';d.element.style.width=(next.right-next.left)+'%';d.element.style.height=(next.bottom-next.top)+'%';
  updateShelfOverlapState();
});
function finishShelfDrag(){if(!shelfDrag)return;const d=shelfDrag;shelfDrag=null;if(d.moved){selectedShelfId=d.id;render();}}
document.addEventListener('pointerup',finishShelfDrag);document.addEventListener('pointercancel',finishShelfDrag);
function readPageURL() {
  const params = new URLSearchParams(location.search);
  const filename = location.pathname.split('/').pop().replace(/\.html$/, '');
  const route = Object.keys(pageRoutes).find(key => pageRoutes[key] === filename);
  const requested = params.get('screen') || route || document.body.dataset.page || 'home';
  state.page = requested==='inventory'?'manage':Object.hasOwn(pageRoutes, requested) ? requested : 'home';
  if(['reports','report-detail'].includes(state.page)){
    state.page='home';history.replaceState({page:'home'},'',new URL('page/trangchu.html',document.baseURI));
  }
  if(state.page==='manage')state.manageFilter=['available','out','shelf-empty','warehouse-empty'].includes(params.get('stock'))?params.get('stock'):'all';
  if(state.page==='manage')state.manageSaleFilter=['active','stopped'].includes(params.get('selling'))?params.get('selling'):'all';
  if(state.page==='report-detail')state.report=params.get('report')||'';
  if(state.page==='scanner')scanPurpose=['sales','add','edit'].includes(params.get('purpose'))?params.get('purpose'):'search';
  if(state.page==='edit'||(state.page==='scanner'&&scanPurpose==='edit'))state.editingReport=reports.some(r=>r.id===params.get('report'))?params.get('report'):null;
  if(state.page==='reset-success')state.passwordSuccess=params.get('source')==='change'?'change':'reset';
  const productId = params.get('product');
  if (products.some(p => p.id === productId)) state.product = productId;
  state.mapMode = state.page === 'map' && params.get('mode') === 'directions' ? 'directions' : 'overview';
  if (state.mapMode === 'directions') state.product = productId || '';
  if (state.page === 'map-edit' && state.role !== 'owner') {
    state.page = 'map';
    state.mapMode = 'overview';
    history.replaceState({page:'map'}, '', new URL('page/bando.html', document.baseURI));
  }
  state.query = params.get('query') || '';
  state.category = categoryNames.includes(params.get('category')) ? params.get('category') : 'Tất cả';
}
window.addEventListener('pagehide',stopSaleCamera);
window.addEventListener('popstate', () => {
  if(profileDirty()){
    const destination=location.href;
    history.pushState({page:state.page},'',pageURL());
    confirmProfileExit(()=>{history.replaceState(null,'',destination);readPageURL();render();});return;
  }
  if(state.page==='scanner')stopSaleCamera();
  if(state.page==='map-edit' && mapDirty()){
    const destination=location.href;
    history.pushState({page:'map-edit'},'',pageURL());
    confirmMapExit(()=>{history.replaceState(null,'',destination);readPageURL();render();});return;
  }
  mapDraft=null;
  if ($('#modal')?.open) $('#modal').close();
  readPageURL();
  render();
});
window.addEventListener('beforeunload',event=>{
  if(profileDirty()){event.preventDefault();event.returnValue='';}
  if(state.page==='map-edit'&&mapDirty()){event.preventDefault();event.returnValue='';}
});
async function startApp() {
  try {
    await window.Components.load();
    $('#app').innerHTML = component('app-shell');
    try { applyAccount(await Auth.init()); } catch(error) { applyAccount(null);toast(error.message); }
    loadData();
    readPageURL();
    render();
    history.replaceState({page:state.page}, '', location.href);
    $('#app').setAttribute('aria-busy', 'false');
    document.dispatchEvent(new Event('app-ready'));
  } catch (error) {
    $('#app').replaceChildren();
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = 'Không tải được giao diện. Hãy mở bằng server local (http://127.0.0.1:8080), không dùng file://, rồi tải lại trang.';
    $('#app').append(message);
    console.error(error);
  }
}
startApp();
