'use strict';
window.Inventory = (() => {
  const quantity = value => {if(value===null||value===undefined||String(value).trim()==='')throw Error('Vui lòng nhập số lượng.');const n=Number(value);if(!Number.isSafeInteger(n)||n<0||n>1000000)throw Error('Số lượng phải là số nguyên từ 0 đến 1.000.000.');return n;};
  const invalid=(message,fields)=>Object.assign(new Error(message),{fields});
  const inputQuantity=(value,fields)=>{try{return quantity(value);}catch(error){error.fields=fields;throw error;}};
  function migrate(data){
    delete data.movements;
    for(const p of data.products){
      p.saleStatus=p.saleStatus==='stopped'?'stopped':'active';
      p.shelfQty=Number.isSafeInteger(p.shelfQty)?p.shelfQty:(p.stock===false?0:12);
      p.warehouseQty=Number.isSafeInteger(p.warehouseQty)?p.warehouseQty:(p.stock===false?0:24);
      p.updatedAt ||= new Date().toISOString();p.stock=p.shelfQty+p.warehouseQty>0;
    }
    return data;
  }
  const label=p=>p.shelfQty>0?`Trên kệ: ${p.shelfQty} ${p.unit}`:p.warehouseQty>0?'Còn trong kho':'Hết hàng';
  function apply(data,lines,type,actor){
    if(!actor||actor.role!=='owner')throw Error('Chỉ chủ cửa hàng được cập nhật số lượng.');
    if(!lines.length)throw Error('Thêm ít nhất một sản phẩm.');
    const next=structuredClone(data),seen=new Set();
    delete next.movements;
    for(const line of lines){
      if(seen.has(line.id))throw Error('Mỗi sản phẩm chỉ xuất hiện một lần trong lượt ghi nhận.');seen.add(line.id);
      const p=next.products.find(p=>p.id===line.id);if(!p)throw Error('Sản phẩm không còn tồn tại.');
      if(type==='sale'){
        if(p.saleStatus==='stopped')throw Error(`${p.name}: sản phẩm đang ngừng bán.`);
        const totalFields=line.source==='both'?['shelf','warehouse']:['total'];
        const total=inputQuantity(line.total,totalFields);if(!total)throw invalid('Số lượng bán phải lớn hơn 0.',totalFields);
        if(!['shelf','warehouse','both'].includes(line.source))throw Error('Chọn nơi lấy hàng.');
        const warehouse=line.source==='warehouse'?total:line.source==='both'?inputQuantity(line.warehouse,['warehouse']):0;
        const shelf=total-warehouse;if(shelf<0)throw invalid('Số lấy từ kho không được vượt tổng bán.',['warehouse']);
        if(line.source==='both'&&(!warehouse||!shelf))throw invalid('Chọn Kệ hoặc Kho nếu chỉ lấy từ một nơi.',[!warehouse?'warehouse':'shelf']);
        if(shelf>p.shelfQty||warehouse>p.warehouseQty)throw invalid(`${p.name}: không đủ hàng tại nguồn đã chọn.`,line.source==='both'?[...(shelf>p.shelfQty?['shelf']:[]),...(warehouse>p.warehouseQty?['warehouse']:[])]:['total']);
        p.shelfQty-=shelf;p.warehouseQty-=warehouse;
      }else if(type==='receive'){
        const amount=inputQuantity(line.amount,['amount']);if(!amount)throw invalid('Số lượng nhập phải lớn hơn 0.',['amount']);p.warehouseQty=inputQuantity(p.warehouseQty+amount,['amount']);
      }else if(type==='transfer'){
        const amount=inputQuantity(line.amount,['amount']);if(!amount||amount>p.warehouseQty)throw invalid('Số bổ sung phải lớn hơn 0 và không vượt tồn kho.',['amount']);p.warehouseQty-=amount;p.shelfQty=inputQuantity(p.shelfQty+amount,['amount']);
      }else if(type==='count'){
        p.shelfQty=inputQuantity(line.shelfQty,['shelfQty']);p.warehouseQty=inputQuantity(line.warehouseQty,['warehouseQty']);
      }else throw Error('Thao tác không hợp lệ.');
      p.stock=p.shelfQty+p.warehouseQty>0;p.updatedAt=new Date().toISOString();
    }
    return next;
  }
  return Object.freeze({migrate,apply,label,quantity});
})();
