'use strict';

window.AppData = (() => {
  const KEY='ux-store-data-v1';
  const categories=['Thực phẩm','Sữa','Đồ uống','Gia vị','Đồ ăn vặt','Giặt giũ & vệ sinh','Chăm sóc cá nhân'];
  const extra=[
    ['rice','Gạo thơm 5 kg',95000,'túi',0,'A1'],['pasta','Mì Ý 500 g',32000,'gói',0,'A2'],
    ['water','Nước uống tinh khiết 500 ml',5000,'chai',2,'A2'],['tea','Trà xanh 450 ml',10000,'chai',2,'A2'],
    ['coffee','Cà phê hòa tan',45000,'hộp',2,'A2'],['salt','Muối i-ốt 500 g',8000,'gói',3,'B2'],
    ['sauce','Nước tương 250 ml',18000,'chai',3,'B2'],['oil','Dầu ăn 1 lít',48000,'chai',3,'B2'],
    ['chips','Khoai tây chiên',12000,'gói',4,'B3'],['cookies','Bánh quy bơ',35000,'hộp',4,'B3'],
    ['omo','Nước giặt OMO Matic',145000,'túi',5,'C2'],['surf','Nước giặt Surf',98000,'túi',5,'C2'],
    ['dish','Nước rửa chén 750 ml',28000,'chai',5,'C1'],['tissue','Khăn giấy 3 lớp',22000,'gói',5,'C1'],
    ['shampoo','Dầu gội 350 ml',79000,'chai',6,'C3'],['toothpaste','Kem đánh răng 180 g',35000,'tuýp',6,'C3'],
    ['soap','Xà phòng rửa tay',24000,'chai',6,'C3']
  ];
  function seed(baseProducts,baseReports){
    const products=baseProducts.map(p=>({...p,floor:2}));
    extra.forEach(([id,name,price,unit,index,shelf],i)=>products.push({id,name,price,unit,category:categories[index],shelf,aisle:shelf.slice(1),floor:i%3+1,stock:true,image:`assets/category-${['food','milk','drink','spice','snack','cleaning','personal'][index]}.svg`,description:`${name}. Xem vị trí dãy, kệ và tầng để tìm sản phẩm trong cửa hàng.`}));
    products.forEach((p,index)=>{p.face=index%2?'B':'A';});
    return {products,reports:baseReports.map(r=>({...r})),saved:[],history:[],rows:3,cols:3};
  }
  function load(baseProducts,baseReports){
    try{
      const raw=localStorage.getItem(KEY);
      if(raw!==null){const data=JSON.parse(raw);if(Array.isArray(data.products)&&Array.isArray(data.reports)&&Array.isArray(data.history)&&Array.isArray(data.saved)&&Number.isInteger(data.rows)&&data.rows>=2&&data.rows<=5&&Number.isInteger(data.cols)&&data.cols>=2&&data.cols<=5)return Shelves.migrate(Inventory.migrate(data));}
      const initial=Shelves.migrate(Inventory.migrate(seed(baseProducts,baseReports)));localStorage.setItem(KEY,JSON.stringify(initial));return initial;
    }catch(error){throw new Error('Không thể tải dữ liệu đã lưu. Kiểm tra quyền lưu trữ rồi thử lại.');}
  }
  function save(data){try{localStorage.setItem(KEY,JSON.stringify(data));}catch{throw new Error('Không thể lưu thay đổi. Kiểm tra dung lượng và quyền lưu trữ.');}}
  function reset(){
    try{localStorage.removeItem(KEY);localStorage.removeItem('accounts');localStorage.removeItem('ux-account-id');sessionStorage.removeItem('ux-account-id');sessionStorage.removeItem('ux-demo-role');}
    catch{throw new Error('Không thể đặt lại dữ liệu. Vui lòng thử lại.');}
  }
  return Object.freeze({load,save,reset});
})();
