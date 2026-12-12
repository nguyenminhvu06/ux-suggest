'use strict';

const component = (name, values) => window.Components.render(name, values);
const pageRoutes = {
  home:'trangchu', search:'timkiem', product:'chitietsanpham', map:'bando',
  saved:'daluu', account:'taikhoan', reports:'phanhoi', manage:'quanlysanpham',
  edit:'suasanpham', add:'themsanpham', history:'lichsu', profile:'thongtincanhan',
  'profile-edit':'suathongtin', login:'dangnhap', register:'dangky', forgot:'quenmatkhau',
  otp:'otp', reset:'datlaimatkhau', 'reset-success':'doimatkhauthanhcong',
  'map-edit':'suabando', customers:'quanlykhachhang'
};

window.pageRoutesForUI = pageRoutes;

// Local, browser-only prototype. No account credentials or payments are sent.
const $ = (selector, root = document) => root.querySelector(selector);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const iconNames = new Set(['back','chevron','home','map','bookmark','user','search','clock','mic','scan','pin','edit','bell','cart','feedback','close','plus','check','upload']);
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
const state = {page:'reports',product:'vina',query:'',category:'Tất cả',reportTab:'pending',report:'r3',role:'guest',notifications:true,rows:3,cols:3,step:0,mapMode:'overview',profile:{name:'Nguyễn Văn Toàn',phone:'091 234 5678',email:''}};
let historyItems = [{name:'Sữa Vinamilk',id:'vina',location:'Dãy 2 - Kệ C2'},{name:'Nước giặt OMO Matic',id:null,location:'Dãy 2 - Kệ C2'},{name:'Nước giặt Surf',id:null,location:'Dãy 2 - Kệ C2'}];
const price = p => `${p.price.toLocaleString('vi-VN')}đ / ${p.unit}`;
const position = p => `Dãy ${p.aisle} · Kệ ${p.shelf}`;
const currentProduct = () => products.find(p => p.id === state.product) || products[0];
const viewStack = [];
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
  if (['product', 'edit'].includes(state.page) || (state.page === 'map' && state.mapMode === 'directions')) {
    url.searchParams.set('product', state.product);
  }
  if (state.page === 'map' && state.mapMode === 'directions') url.searchParams.set('mode', 'directions');
  if (state.query) url.searchParams.set('query', state.query);
  if (state.category !== 'Tất cả') url.searchParams.set('category', state.category);
  return url;
}
function go(page, changes = {}, back = false) {
  if (page === 'map-edit' && state.role !== 'owner') {
    toast('Chỉ chủ cửa hàng được chỉnh sửa bản đồ.');
    page = 'map';
    changes = {...changes, mapMode:'overview'};
  }
  if (!back && (page !== state.page || page === 'map')) {
    viewStack.push({page:state.page,product:state.product,query:state.query,category:state.category,mapMode:state.mapMode,step:state.step});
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
  const previous = viewStack.pop();
  if (previous) go(previous.page, previous, true); else go('account', {}, true);
}
function header(title, noBack = false) {
  return component("shared/header", { className: noBack ? 'no-back' : '', backButton: noBack ? '' : component("shared/back-button", { icon: icon('back') }), title: escapeHTML(title), spacer: noBack ? '' : component("shared/header-spacer") });
}
function primary(text, action, extra='') {return component("shared/primary-button", { action: action, attributes: extra, label: text });}
function searchBox(value='',placeholder='Tìm sản phẩm...',context='search') {
  return component("shared/search-box", { formName: context, searchIcon: icon('search'), inputLabel: placeholder, placeholder: placeholder, value: escapeHTML(value), microphoneIcon: icon('mic'), scanIcon: icon('scan') });
}
function filters() {return component("shared/filters", { chips: ['Tất cả',...categoryNames].map(c=>component("shared/filter-chip", { className: state.category===c?'active':'', value: c, pressed: state.category===c, label: c })).join('') });}
function empty(title,description,button='') {return component("shared/empty-state", { icon: icon('search'), title: title, description: description, action: button });}
function historyRow(item) {return component("shared/history-row", { productId: item.id||'', searchTerm: escapeHTML(item.name), clockIcon: icon('clock'), name: escapeHTML(item.name), location: escapeHTML(item.location), chevronIcon: icon('chevron','chevron') });}
function productRow(p,mode='search') {
  const actions = mode==='manage' ? component("shared/product-actions", { productId: p.id, deleteLabel: escapeHTML(p.name), closeIcon: icon('close'), editProductId: p.id, editLabel: escapeHTML(p.name), editIcon: icon('edit') }) : mode==='saved' ? component("shared/remove-saved-button", { productId: p.id, name: escapeHTML(p.name), closeIcon: icon('close') }) : icon('chevron');
  return component("shared/product-card", { productId: p.id, buttonLabel: escapeHTML(p.name), image: p.image, imageAlt: escapeHTML(p.name), name: escapeHTML(p.name), details: mode==='search'?component("shared/product-location-stock", { location: position(p), stockClass: p.stock?'':'out', stockLabel: p.stock?'Còn hàng':'Hết hàng' }):component("shared/product-price-location", { price: price(p), stockClass: p.stock?'stock':'out', stockLabel: p.stock?'Còn hàng':'Hết hàng', location: position(p) }), actions: actions });
}
function renderHome() {
  return component('screens/home', {searchBox:searchBox(),categories:productCategories.map(({name,icon})=>component('shared/category-card',{category:name,imageName:icon,label:name})).join(''),historyRows:historyItems.slice(0,3).map(historyRow).join('')});
}
function reportCard(r) {
  const selected = state.report===r.id;
  return component("shared/report-card", { className: selected||r.id==='r2'?'selected':'', reportId: r.id, selected: selected, name: escapeHTML(r.name), reason: escapeHTML(r.reason), day: r.day, time: r.time, details: selected&&r.detail?component("shared/report-details", { message: escapeHTML(r.detail) }):'', status: r.done?component("shared/report-status"):'' });
}
function renderReports() {
  const done=state.reportTab==='done', list=reports.filter(r=>r.done===done), count=reports.filter(r=>!r.done&&r.day==='Hôm nay').length;
  return component("screens/reports", { header: header('Phản hồi khách hàng'), pendingSelected: !done, pendingClass: !done?'active':'', pendingCount: count, doneSelected: done, doneClass: done?'active':'', sections: list.length?['Hôm nay','Hôm qua'].map(day=>{const items=list.filter(r=>r.day===day);return items.length?component("shared/report-section", { day: day, cards: items.map(reportCard).join('') }):''}).join(''):empty('Chưa có phản hồi đã xử lý','Các phản hồi sẽ xuất hiện ở đây sau khi bạn cập nhật sản phẩm.'), updateAction: !done&&list.length?component("shared/report-update-button"):'' });
}
const normalize = text => text.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').toLowerCase();
function filteredProducts() {
  const terms=normalize(state.query).trim().split(/\s+/).filter(Boolean);
  return products.filter(p=>(state.category==='Tất cả'||p.category===state.category)&&terms.every(t=>normalize(p.name+' '+p.description).includes(t)));
}
function renderSearch() {
  const list=filteredProducts();
  return component("screens/search", { header: header('Kết quả tìm kiếm'), searchBox: searchBox(state.query), filters: filters(), results: list.length?component("shared/search-results", { count: list.length, queryLabel: state.query?` cho “${escapeHTML(state.query)}”`:'', cards: list.map(p=>productRow(p)).join('') }):empty('Chưa có kết quả phù hợp','Bạn có thể thử tìm theo tên khác hoặc chọn một danh mục khác.',component("shared/retry-search-button")) });
}
function renderProduct() {
  const p=currentProduct(); if(!p)return empty('Không tìm thấy sản phẩm','Sản phẩm không còn trong danh sách.');
  return component("screens/product", { header: header('Chi tiết sản phẩm'), image: p.image, imageAlt: escapeHTML(p.name), name: escapeHTML(p.name), description: escapeHTML(p.description), price: p.price.toLocaleString('vi-VN'), unit: p.unit, stockClass: p.stock?'':'out', stockLabel: p.stock?'Còn hàng':'Hết hàng', pinIcon: icon('pin'), location: position(p), mapButton: primary('Chỉ đường đến sản phẩm','directions',`data-id="${p.id}"`), saved: saved.has(p.id), saveLabel: saved.has(p.id)?'Đã lưu':'Lưu' });
}
function menuRow(name,ico,page) {return component("shared/menu-row", { page: page, icon: icon(ico), label: name, chevronIcon: icon('chevron','end') });}
function renderAccount() {
  const guest=state.role==='guest',owner=state.role==='owner';
  return component("screens/account", { header: header('Tài Khoản',true), userIcon: icon('user'), name: guest?'Bạn chưa đăng nhập':escapeHTML(state.profile.name), roleLabel: guest?'Đăng nhập để lưu sản phẩm và quản lý thông tin.':owner?'Chủ cửa hàng':'Khách hàng', editAction: guest?'':component("shared/profile-edit-button", { icon: icon('edit') }), loginActions: guest?component("shared/account-actions", { loginButton: primary('Đăng nhập','go','data-page="login"') }):'', sectionTitle: owner?'Quản lý':'Mua sắm của bạn', menuItems: owner?menuRow('Quản lý khách hàng','cart','customers')+menuRow('Quản lý sản phẩm','bookmark','manage')+menuRow('Phản hồi từ khách hàng','feedback','reports'):menuRow('Sản phẩm đã lưu','bookmark','saved')+menuRow('Lịch sử tìm kiếm','clock','history'), profileItem: guest?'':menuRow('Thông tin cá nhân','user','profile'), notifications: state.notifications, bellIcon: icon('bell'), toggleClass: state.notifications?'on':'', logoutAction: guest?'':component("shared/logout-button") });
}
function renderSaved() {
  const list=products.filter(p=>saved.has(p.id));
  return component("screens/saved", { header: header('Sản phẩm đã lưu', true), count: list.length, cards: list.map(p=>productRow(p,'saved')).join(''), emptyState: list.length?'':empty('Chưa có sản phẩm đã lưu','Mở một sản phẩm và chọn Lưu để tìm lại nhanh hơn.',primary('Tìm sản phẩm','go','data-page="home"')) });
}
function renderManage() {
  const list=products.filter(p=>normalize(p.name).includes(normalize(state.manageQuery||'')));
  return component("screens/manage", { header: header('Quản lý sản phẩm'), searchBox: searchBox(state.manageQuery||'','Tìm sản phẩm...','manage-search'), cards: list.map(p=>productRow(p,'manage')).join(''), emptyState: list.length?'':empty('Không tìm thấy sản phẩm','Thử tìm theo tên sản phẩm khác.'), addIcon: icon('plus') });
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
function renderEdit() {
  const adding=state.page==='add',p=adding?{name:'',description:'',price:'',stock:true,aisle:'',shelf:'',image:''}:currentProduct();
  return component("screens/product-edit", { header: header(adding?'Thêm sản phẩm':'Chỉnh sửa sản phẩm'), imagePreview: p.image?component("shared/product-image", { source: p.image, alt: escapeHTML(p.name) }):component("shared/upload-placeholder", { icon: icon('upload') }), nameField: field('name','Tên sản phẩm',p.name,{hiddenLabel:true,extra:'maxlength="120"'}), categoryField: categoryField(p.category), descriptionField: field('description','Mô tả sản phẩm',p.description,{hiddenLabel:true,textarea:true}), priceField: field('price','Đơn giá',p.price,{type:'number',hiddenLabel:true,extra:'min="1" max="1000000000" step="1"'}), inStockSelected: p.stock?'selected':'', outOfStockSelected: p.stock?'':'selected', aisleField: field('aisle','Dãy',p.aisle,{hiddenLabel:true,extra:'maxlength="10"'}), shelfField: field('shelf','Kệ',p.shelf,{hiddenLabel:true,extra:'maxlength="10"'}), submitLabel: adding?'Thêm':'Cập nhật' });
}
function renderMap() {
  const edit = state.page === 'map-edit' && state.role === 'owner';
  const directions = !edit && state.mapMode === 'directions';
  const p = directions ? products.find(product => product.id === state.product) : null;
  const labels = [];
  for (let r=0;r<state.rows;r++) for (let c=0;c<state.cols;c++) labels.push(String.fromCharCode(65+r)+(c+1));
  const target = p?.shelf;
  const canRoute = directions && p && labels.includes(target);
  const editAction = !edit && state.role === 'owner' ? component('shared/edit-map-button') : '';
  let route = '', details = '';
  if (edit) {
    details = component('shared/map-controls', {
      steppers: ['rows','cols'].map((key,i)=>component('shared/map-stepper', {
        dimension:i?'cột':'hàng', key, decreaseLabel:i?'cột':'hàng', value:state[key], increaseKey:key, increaseLabel:i?'cột':'hàng'
      })).join('')
    });
  } else if (canRoute) {
    // Simulated exact user position. The route follows the gaps between shelves.
    const col = Number(target.slice(1))-1;
    const row = target.charCodeAt(0)-65;
    const gapX=8, gapY=9.5, cellX=(88-gapX*(state.cols-1))/state.cols, cellY=(78-gapY*(state.rows-1))/state.rows;
    const left=6+col*(cellX+gapX), top=11+row*(cellY+gapY);
    const lane = col===0 ? 3 : left-gapX/2;
    const end = col===0 ? left : left+Math.min(cellX*.15,2);
    const y = top+cellY/2;
    route = component('shared/map-route', {path:`M18 95 H${lane} V${y} H${end}`});
    const steps=['Từ vị trí của bạn, đi tới lối đi giữa các kệ',`Đi dọc lối đi tới hàng ${target[0]}`,`Dừng tại kệ ${target}`];
    details = component('shared/map-directions', {
      name:escapeHTML(p.name), pinIcon:icon('pin'), location:escapeHTML(position(p)),
      steps:steps.map((text,index)=>component('shared/route-step',{className:state.step===index?'active':'',index,text})).join(''),editAction
    });
  } else if (directions) {
    details = component('shared/map-unavailable', {message:p?'Vị trí kệ của sản phẩm chưa có trên sơ đồ. Vui lòng chọn sản phẩm khác hoặc liên hệ cửa hàng.':'Sản phẩm không còn trong danh sách. Vui lòng chọn lại sản phẩm.',editAction});
  } else {
    details = component('shared/map-overview', {pinIcon:icon('pin'),editAction});
  }
  return component('screens/map', {
    header:header(edit?'Chỉnh sửa bản đồ':directions?'Chỉ đường đến sản phẩm':'Bản đồ cửa hàng', !edit && !directions),
    mapAttributes:'style="aspect-ratio:358/326;min-height:326px"',route,
    columns:state.cols,gridStyle:`grid-template-rows:repeat(${state.rows},1fr);`,
    shelves:labels.map(label=>component('shared/map-shelf',{className:canRoute&&label===target?'active':'',shelf:label,label,selected:!!canRoute&&label===target,text:label})).join(''),
    details,mode:edit?'edit':directions?'directions':'overview'
  });
}
function renderHistory() {
  const query=normalize(state.historyQuery||'');
  return component("screens/history", { header: header('Lịch sử tìm kiếm'), searchBox: searchBox(state.historyQuery||'','Tìm kiếm lịch sử','history-search'), rows: historyItems.filter(h=>normalize(h.name).includes(query)).map(historyRow).join('') });
}
function renderProfile() {
  const edit=state.page==='profile-edit';
  if(!edit)return component("screens/profile", { header: header('Thông tin cá nhân'), values: [['Họ tên',state.profile.name],['Email',state.profile.email||'chưa cập nhật'],['Số điện thoại',state.profile.phone]].map(([k,v])=>component("shared/profile-value", { label: k, value: escapeHTML(v) })).join(''), editButton: primary('Chỉnh sửa thông tin','go','data-page="profile-edit"') });
  return component("screens/profile-edit", { header: header('Chỉnh sửa thông tin'), nameField: field('name','Họ tên',state.profile.name), emailField: field('email','Email',state.profile.email,{type:'email',required:false,placeholder:'Nhập email...'}), phoneField: field('phone','Số điện thoại',state.profile.phone,{type:'tel'}) });
}
function renderAuth() {
  const page=state.page;
  if(page==='reset-success')return component("screens/reset-success", { header: header('Đổi mật khẩu'), checkIcon: icon('check'), loginButton: primary('Đăng nhập','go','data-page="login"') });
  if(page==='otp')return component("screens/otp", { header: header('Xác thực mã OTP'), phone: escapeHTML(state.resetPhone ? state.resetPhone.slice(0,3)+' ••• ••'+state.resetPhone.slice(-2) : ''), digits: Array.from({length:6},(_,i)=>component("shared/otp-input", { index: i, labelNumber: i+1 })).join('') });
  const titles={login:'Đăng nhập',register:'Tạo tài khoản',forgot:'Quên mật khẩu',reset:'Đặt mật khẩu mới'};
  const title=titles[page];
  return component("screens/auth", { header: header(title), intro: page==='login'?'Đăng nhập để có trải nghiệm tốt hơn':page==='register'?'Sử dụng tài khoản để có trải nghiệm tốt hơn':page==='forgot'?'Thực hiện khôi phục tài khoản của bạn':'Tạo mật khẩu mới cho tài khoản của bạn.', formName: page, nameField: page==='register'?field('name','Nhập tên của bạn','',{hiddenLabel:true}):'', phoneField: page!=='reset'?field('phone','Nhập số điện thoại của bạn','',{type:'tel',hiddenLabel:true,extra:'autocomplete="tel" pattern="[0-9 +]{9,15}"'}):'', passwordField: page!=='forgot'?field('password',page==='reset'?'Nhập mật khẩu mới':'Nhập mật khẩu của bạn','',{type:'password',hiddenLabel:true,extra:'minlength="6" autocomplete="new-password"'}):'', confirmationField: page==='reset'?field('confirm','Nhập lại mật khẩu mới','',{type:'password',hiddenLabel:true,extra:'minlength="6" autocomplete="new-password"'}):'', roleSelector: '', submitLabel: page==='forgot'?'Xác minh':page==='reset'?'Đổi mật khẩu':title, links: page==='login'?component("shared/login-links"):component("shared/return-login-link") });
}
function render() {
  const functions={home:renderHome,reports:renderReports,search:renderSearch,product:renderProduct,account:renderAccount,saved:renderSaved,manage:renderManage,edit:renderEdit,add:renderEdit,map:renderMap,'map-edit':renderMap,history:renderHistory,profile:renderProfile,'profile-edit':renderProfile,login:renderAuth,register:renderAuth,forgot:renderAuth,otp:renderAuth,reset:renderAuth,'reset-success':renderAuth,customers:()=>`${header('Quản lý khách hàng')}${empty('Chưa có khách hàng','Khách hàng sẽ xuất hiện tại đây khi có thông tin được ghi nhận.')}`};
  if (state.page === 'map-edit' && state.role !== 'owner') {
    state.page = 'map';
    state.mapMode = 'overview';
  }
  const el=$('#screen');
  el.className=({edit:'edit-product',add:'edit-product',product:'product-detail',map:'map-page','map-edit':'map-page',login:'auth',register:'auth',forgot:'auth',reset:'auth',otp:'auth'}[state.page]||state.page);
  el.innerHTML=(functions[state.page]||renderHome)();
  let active=['map','map-edit'].includes(state.page)?'map':state.page==='saved'?'saved':['account','manage','reports','edit','add','customers','profile','profile-edit','login','register','forgot','otp','reset','reset-success'].includes(state.page)?'account':'home';
  // The reference feedback screen has no highlighted bottom tab.
  if(state.page==='reports')active='';
  $('#navigation').innerHTML=[['home','Trang chủ','home'],['map','Bản đồ','map'],['saved','Đã lưu','bookmark'],['account','Tài khoản','user']].map(([page,label,ico])=>component("shared/navigation", { className: active===page?'active':'', page: page, attributes: active===page?'aria-current="page"':'', icon: icon(ico), label: label })).join('');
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
let toastTimer;
function toast(message){clearTimeout(toastTimer);const el=$('#toast');el.textContent=message;el.classList.add('visible');toastTimer=setTimeout(()=>el.classList.remove('visible'),3200);}
function showModal(content){const modal=$('#modal');modal.innerHTML=content;modal.showModal();}
function feedbackModal(){showModal(component("dialogs/feedback", { messageField: field('detail','Nội dung phản hồi','',{textarea:true,required:false,placeholder:'Chia sẻ thêm để cửa hàng kiểm tra...'}) }));}
function addHistory(p){historyItems=historyItems.filter(h=>h.id!==p.id);historyItems.unshift({id:p.id,name:p.name,location:position(p)});}
let uploadImage='';
let recognition;
function stopRecognition(){if(recognition){recognition.stop();recognition=null;}}
document.addEventListener('close', event => {
  if (event.target.id === 'modal') stopRecognition();
}, true);
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');if(!button)return;
  const {action,id,value,page}=button.dataset;
  if (button.tagName === 'A') {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
  }
  if(action==='go'){go(page);return;}
  if(action==='directions'){
    if (!products.some(p=>p.id===id)) { toast('Sản phẩm không còn trong danh sách.'); return; }
    go('map',{product:id,mapMode:'directions',step:0});return;
  }
  if(action==='back'){back();return;}
  if(action==='product'){state.product=id;addHistory(currentProduct());go('product');return;}
  if(action==='history-item'){if(id&&products.some(p=>p.id===id)){state.product=id;addHistory(currentProduct());go('product');}else go('search',{query:value,category:'Tất cả'});return;}
  if(action==='category'){go('search',{query:'',category:value});return;}
  if(action==='filter'){state.category=value;render();return;}
  if(action==='select-report'){state.report=id;render();return;}
  if(action==='report-tab'){state.reportTab=value;render();return;}
  if(action==='report-edit'){const r=reports.find(r=>r.id===state.report&&!r.done)||reports.find(r=>!r.done);if(r){uploadImage='';go('edit',{product:r.product,editingReport:r.id});}return;}
  if(action==='save'){const p=currentProduct();if(saved.has(p.id)){saved.delete(p.id);toast('Đã bỏ lưu sản phẩm');}else{saved.add(p.id);toast('Đã lưu sản phẩm');}render();return;}
  if(action==='unsave'){saved.delete(id);render();toast('Đã bỏ lưu sản phẩm');return;}
  if(action==='edit'){uploadImage='';go('edit',{product:id,editingReport:null});return;}
  if(action==='add'){uploadImage='';go('add',{editingReport:null});return;}
  if(action==='delete'){const p=products.find(p=>p.id===id);showModal(component("dialogs/delete-product", { name: escapeHTML(p.name), productId: id }));return;}
  if(action==='confirm-delete'){products=products.filter(p=>p.id!==id);saved.delete(id);$('#modal').close();render();toast('Đã ngừng kinh doanh sản phẩm');return;}
  if(action==='feedback'){feedbackModal();return;}
  if(action==='close-modal'){stopRecognition();$('#modal').close();return;}
  if(action==='notifications'){state.notifications=!state.notifications;render();return;}
  if(action==='logout'){Auth.logout();applyAccount(null);go('account');toast('Đã đăng xuất');return;}
  if(action==='route-step'){if(state.mapMode==='directions'){state.step=Number(value);render();}return;}
  if(action==='shelf'){
    if(state.page==='map-edit')return;
    const items=products.filter(p=>p.shelf===value);
    showModal(component('shared/map-shelf-dialog',{shelf:value,products:items.map(p=>productRow(p)).join(''),emptyState:items.length?'':empty('Chưa có sản phẩm tại kệ này','Chọn kệ khác hoặc tìm theo tên sản phẩm.')}));return;
  }
  if(action==='resize-map'){
    if(state.role!=='owner'||state.page!=='map-edit'){toast('Chỉ chủ cửa hàng được chỉnh sửa bản đồ.');return;}
    const key=button.dataset.key;
    if(!['rows','cols'].includes(key))return;
    state[key]=Math.max(2,Math.min(5,state[key]+Number(value)));render();return;
  }
  if(action==='resend'){toast('Vui lòng nhập mã xác thực để tiếp tục.');return;}
  if(action==='scan'){showModal(component('dialogs/scan',{icon:icon('scan')}));return;}
  if(action==='scan-search'){
    $('#modal').close();
    go('search',{query:'',category:'Tất cả'});
    $('#screen .search-box input').focus();
    return;
  }
  if(action==='voice'){
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    showModal(component("dialogs/voice", { title: Recognition?'Đang lắng nghe':'Tìm bằng giọng nói', icon: icon('mic'), status: Recognition?'Nói tên sản phẩm bạn cần tìm.':'Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Vui lòng dùng ô tìm kiếm.' }));
    if(Recognition){recognition=new Recognition();recognition.lang='vi-VN';recognition.onresult=e=>{const query=e.results[0][0].transcript;go('search',{query,category:'Tất cả'});};recognition.onerror=()=>{if($('#voice-status'))$('#voice-status').textContent='Không thể dùng micro. Kiểm tra quyền micro hoặc nhập tên sản phẩm.';};try{recognition.start();}catch{toast('Không thể khởi động micro');}}return;
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-form]');if(!form)return;event.preventDefault();
  const data=Object.fromEntries(new FormData(form).entries()),type=form.dataset.form;
  if(type==='search'){go('search',{query:data.query.trim(),category:'Tất cả'});return;}
  if(type==='manage-search'){state.manageQuery=data.query.trim();render();return;}
  if(type==='history-search'){state.historyQuery=data.query.trim();render();return;}
  if(type==='product-edit'){
    const numeric=Number(data.price),name=data.name.trim(),aisle=data.aisle.trim().replace(/^Dãy\s*/i,''),shelf=data.shelf.trim().replace(/^Kệ\s*/i,'').toUpperCase();
    if(!name||!aisle||!shelf||!Number.isFinite(numeric)||numeric<=0){$('#form-error').textContent='Nhập tên, đơn giá hợp lệ, dãy và kệ của sản phẩm.';return;}
    const adding=state.page==='add',p=adding?{id:`product-${Date.now()}`,unit:'hộp',category:'Thực phẩm',image:'assets/hao-hao.png'}:currentProduct();
    if(!categoryNames.includes(data.category)){$('#form-error').textContent='Chọn danh mục hợp lệ cho sản phẩm.';return;}
    Object.assign(p,{name,category:data.category,description:data.description.trim(),price:numeric,stock:data.stock==='true',aisle,shelf});if(uploadImage)p.image=uploadImage;if(adding)products.push(p);
    if(state.editingReport){const report=reports.find(r=>r.id===state.editingReport);if(report)report.done=true;go('reports',{reportTab:'done',editingReport:null});}else go('manage');
    toast(adding?'Đã thêm sản phẩm':'Đã cập nhật sản phẩm');return;
  }
  if(type==='feedback'){
    const p=currentProduct();reports.unshift({id:`report-${Date.now()}`,product:p.id,name:p.name,reason:data.reason,day:'Hôm nay',time:new Date().toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}),done:false,detail:data.detail.trim()});$('#modal').close();toast('Chúng tôi đã nhận được báo cáo từ bạn');return;
  }
  if(['profile','login','register','forgot','otp','reset'].includes(type)) {
    if(form.dataset.busy)return;
    form.dataset.busy='true';
    const submit=form.querySelector('[type=submit]');
    if(submit)submit.disabled=true;
    const origin=state.page;
    const errorBox=form.querySelector('#form-error');
    if(errorBox)errorBox.textContent='';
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
      if(type==='reset'){await Auth.reset(data.password,data.confirm);if(state.page===origin)go('reset-success');}
    } catch(error) {
      if(form.isConnected){if(errorBox)errorBox.textContent=error.message;else toast(error.message);}
    } finally {delete form.dataset.busy;if(submit)submit.disabled=false;}
    return;
  }
});
document.addEventListener('input',event=>{
  if(event.target.closest('.otp-fields')){event.target.value=event.target.value.replace(/\D/g,'').slice(0,1);if(event.target.value)event.target.nextElementSibling?.focus();}
});
document.addEventListener('change',event=>{
  if(event.target.name!=='image'||!event.target.files?.[0])return;
  const file=event.target.files[0];if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){toast('Chọn ảnh PNG, JPEG hoặc WebP không quá 5 MB.');event.target.value='';return;}
  const reader=new FileReader();reader.onload=()=>{uploadImage=String(reader.result);const image=new Image();image.src=uploadImage;image.alt='Ảnh sản phẩm đã chọn';$('#upload-preview').replaceChildren(image);};reader.readAsDataURL(file);
});
function readPageURL() {
  const params = new URLSearchParams(location.search);
  const filename = location.pathname.split('/').pop().replace(/\.html$/, '');
  const route = Object.keys(pageRoutes).find(key => pageRoutes[key] === filename);
  const requested = params.get('screen') || route || document.body.dataset.page || 'home';
  state.page = Object.hasOwn(pageRoutes, requested) ? requested : 'home';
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
window.addEventListener('popstate', () => {
  if ($('#modal')?.open) $('#modal').close();
  readPageURL();
  render();
});
async function startApp() {
  try {
    await window.Components.load();
    $('#app').innerHTML = component('app-shell');
    try { applyAccount(await Auth.init()); } catch(error) { applyAccount(null);toast(error.message); }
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
