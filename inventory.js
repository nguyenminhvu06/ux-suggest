'use strict';
window.Inventory = (() => {
  const quantity = value => {if(value===null||value===undefined||String(value).trim()==='')throw Error('Vui lòng nhập số lượng.');const n=Number(value);if(!Number.isSafeInteger(n)||n<0||n>1000000)throw Error('Số lượng phải là số nguyên từ 0 đến 1.000.000.');return n;};
  function migrate(data){
    data.movements ||= [];
    for(const p of data.products){
      p.saleStatus=p.saleStatus==='stopped'?'stopped':'active';
      p.shelfQty=Number.isSafeInteger(p.shelfQty)?p.shelfQty:(p.stock===false?0:12);
      p.warehouseQty=Number.isSafeInteger(p.warehouseQty)?p.warehouseQty:(p.stock===false?0:24);
      p.updatedAt ||= new Date().toISOString();p.stock=p.shelfQty+p.warehouseQty>0;
    }
    return data;
  }
  const label=p=>p.shelfQty>0?`Trên kệ: ${p.shelfQty} ${p.unit}`:p.warehouseQty>0?'Còn trong kho':'Hết hàng';
  function apply(data,lines,type,actor,reason=''){
    if(!actor||actor.role!=='owner')throw Error('Chỉ chủ cửa hàng được cập nhật số lượng.');
    if(!lines.length)throw Error('Thêm ít nhất một sản phẩm.');
    const next=structuredClone(data),seen=new Set(),changes=[];
    for(const line of lines){
      if(seen.has(line.id))throw Error('Mỗi sản phẩm chỉ xuất hiện một lần trong lượt ghi nhận.');seen.add(line.id);
      const p=next.products.find(p=>p.id===line.id);if(!p)throw Error('Sản phẩm không còn tồn tại.');
      const before={shelfQty:p.shelfQty,warehouseQty:p.warehouseQty};
      if(type==='sale'){
        if(p.saleStatus==='stopped')throw Error(`${p.name}: sản phẩm đang ngừng bán.`);
        const total=quantity(line.total);if(!total)throw Error('Số lượng bán phải lớn hơn 0.');
        if(!['shelf','warehouse','both'].includes(line.source))throw Error('Chọn nơi lấy hàng.');
        const warehouse=line.source==='warehouse'?total:line.source==='both'?quantity(line.warehouse):0;
        const shelf=total-warehouse;if(shelf<0)throw Error('Số lấy từ kho không được vượt tổng bán.');
        if(line.source==='both'&&(!warehouse||!shelf))throw Error('Chọn Kệ hoặc Kho nếu chỉ lấy từ một nơi.');
        if(shelf>p.shelfQty||warehouse>p.warehouseQty)throw Error(`${p.name}: không đủ hàng tại nguồn đã chọn.`);
        p.shelfQty-=shelf;p.warehouseQty-=warehouse;
      }else if(type==='receive'){
        const amount=quantity(line.amount);if(!amount)throw Error('Số lượng nhập phải lớn hơn 0.');p.warehouseQty=quantity(p.warehouseQty+amount);
      }else if(type==='transfer'){
        const amount=quantity(line.amount);if(!amount||amount>p.warehouseQty)throw Error('Số bổ sung phải lớn hơn 0 và không vượt tồn kho.');p.warehouseQty-=amount;p.shelfQty=quantity(p.shelfQty+amount);
      }else if(type==='count'){
        if(!reason.trim())throw Error('Nhập lý do kiểm kê điều chỉnh.');p.shelfQty=quantity(line.shelfQty);p.warehouseQty=quantity(line.warehouseQty);
      }else throw Error('Thao tác không hợp lệ.');
      p.stock=p.shelfQty+p.warehouseQty>0;p.updatedAt=new Date().toISOString();
      changes.push({id:p.id,name:p.name,before,after:{shelfQty:p.shelfQty,warehouseQty:p.warehouseQty}});
    }
    next.movements.unshift({id:crypto.randomUUID(),type,actor:actor.name,at:new Date().toISOString(),reason,changes});
    return next;
  }
  function undo(data,id,actor){
    if(actor?.role!=='owner')throw Error('Chỉ chủ cửa hàng được hoàn tác.');
    const next=structuredClone(data),movement=next.movements.find(m=>m.id===id);
    if(!movement||movement.undone||movement.type==='undo')throw Error('Không thể hoàn tác lượt này.');
    for(const change of movement.changes){
      const p=next.products.find(p=>p.id===change.id);
      const newer=next.movements.slice(0,next.movements.indexOf(movement)).some(m=>m.changes.some(c=>c.id===change.id));
      if(!p||newer||p.shelfQty!==change.after.shelfQty||p.warehouseQty!==change.after.warehouseQty)throw Error('Sản phẩm đã có thay đổi tiếp theo. Hãy kiểm kê để điều chỉnh.');
    }
    for(const c of movement.changes){const p=next.products.find(p=>p.id===c.id);Object.assign(p,c.before,{updatedAt:new Date().toISOString()});p.stock=p.shelfQty+p.warehouseQty>0;}
    movement.undone=true;
    next.movements.unshift({id:crypto.randomUUID(),type:'undo',actor:actor.name,at:new Date().toISOString(),reason:'Hoàn tác '+movement.id,changes:movement.changes.map(c=>({...c,before:c.after,after:c.before}))});
    return next;
  }
  return Object.freeze({migrate,apply,undo,label,quantity});
})();
