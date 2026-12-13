'use strict';
window.Shelves=(()=>{
  const GRID=2;
  const EPS=1e-7;
  const onGrid=value=>Math.abs(value/GRID-Math.round(value/GRID))<EPS;
  function normalize(s){
    s.width=Math.max(GRID,Math.round(s.width/GRID)*GRID);
    s.height=Math.max(GRID,Math.round(s.height/GRID)*GRID);
    // width = depth, height = longitudinal edge carrying faces A/B.
    s.width=Math.min(s.width,s.height);
    const r=rect(s),w=r.right-r.left,h=r.bottom-r.top;
    const left=Math.max(2,Math.min(98-w,Math.round(r.left/GRID)*GRID));
    const top=Math.max(2,Math.min(90-h,Math.round(r.top/GRID)*GRID));
    s.x=left+w/2;s.y=top+h/2;return s;
  }
  function overlaps(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>EPS&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>EPS;}
  function seed(rows=3,cols=3){
    return Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>{
      const code=String.fromCharCode(65+r)+(c+1);
      return normalize({id:'shelf-'+code,code,x:15+c*70/Math.max(1,cols-1),y:18+r*56/Math.max(1,rows-1),width:Math.min(12,50/cols),height:Math.min(16,44/rows),rotation:0,faceCount:2,floorsA:4,floorsB:4});
    })).flat();
  }
  function create(layout,code){
    const shelf=normalize({id:'shelf-'+crypto.randomUUID(),code,x:8,y:10,width:12,height:16,rotation:0,faceCount:2,floorsA:4,floorsB:4});
    for(let top=2;top+shelf.height<=90;top+=GRID)for(let left=2;left+shelf.width<=98;left+=GRID){
      shelf.x=left+shelf.width/2;shelf.y=top+shelf.height/2;
      const r=rect(shelf);
      // Leave one cell around newly created shelves; users may join edges later.
      if(layout.some(other=>{const o=rect(other);return overlaps({left:r.left-GRID,right:r.right+GRID,top:r.top-GRID,bottom:r.bottom+GRID},o);}))continue;
      const targets=faces(shelf).map(face=>target(shelf,face));
      if(targets.some(p=>p.x<1||p.x>99||p.y<1||p.y>99))continue;
      return {...shelf};
    }
    return null;
  }
  function rect(s){const horizontal=s.rotation%180===90,w=horizontal?s.height:s.width,h=horizontal?s.width:s.height;return {left:s.x-w/2,right:s.x+w/2,top:s.y-h/2,bottom:s.y+h/2};}
  function snapPosition(s,x,y,layout=[]){
    const r=rect(s),w=r.right-r.left,h=r.bottom-r.top;
    const snapEdge=v=>2+Math.round((v-2)/GRID)*GRID;
    let left=snapEdge(x-w/2),top=snapEdge(y-h/2);
    // Align both parallel edges and adjoining edges, even for legacy off-grid sizes.
    const others=layout.filter(other=>other.id!==s.id).map(rect);
    const align=(value,candidates)=>candidates.filter(v=>Math.abs(v-value)<=.9).sort((a,b)=>Math.abs(a-value)-Math.abs(b-value))[0]??value;
    const xCandidates=others.flatMap(o=>[o.left,o.right,o.left-w,o.right-w]);
    const yCandidates=others.flatMap(o=>[o.top,o.bottom,o.top-h,o.bottom-h]);
    // Compare to the snapped value, but preserve grid when no edge is close.
    if(xCandidates.some(v=>Math.abs(v-left)<=.9))left=align(left,xCandidates);
    if(yCandidates.some(v=>Math.abs(v-top)<=.9))top=align(top,yCandidates);
    left=Math.max(2,Math.min(98-w,left));top=Math.max(2,Math.min(90-h,top));
    return {x:Math.round((left+w/2)*1000)/1000,y:Math.round((top+h/2)*1000)/1000};
  }
  const faces=s=>s.faceCount===1?['A']:['A','B'];
  const floors=(s,face)=>face==='B'?s.floorsB:s.floorsA;
  function target(s,face,gap=2){
    const r=rect(s);
    if(s.rotation===90)return {x:s.x,y:face==='B'?r.bottom+gap:r.top-gap};
    if(s.rotation===270)return {x:s.x,y:face==='B'?r.top-gap:r.bottom+gap};
    const right=s.rotation===180?face!=='B':face==='B';
    return {x:right?r.right+gap:r.left-gap,y:s.y};
  }
  function migrate(data){
    const legacy=!Array.isArray(data.shelves);
    if(legacy)data.shelves=seed(data.rows||3,data.cols||3);
    for(const [index,p]of data.products.entries()){
      if(!p.shelfId){const shelf=data.shelves.find(s=>s.code===p.shelf);if(shelf)p.shelfId=shelf.id;}
      if(!p.face)p.face='A';
      const shelf=data.shelves.find(s=>s.id===p.shelfId);
      if(shelf){p.shelf=shelf.code;if(legacy||!p.floor)p.floor=Math.max(1,Math.min(Number(p.floor)||1,floors(shelf,p.face)));}
    }
    if(data.shelfSchema!==3){
      const candidate=data.shelves.map(s=>{
        const next={...s};
        // Preserve footprint; A/B now follow the long edge under the new rule.
        if(next.width>next.height){[next.width,next.height]=[next.height,next.width];next.rotation=next.rotation===90?0:90;}
        return normalize(next);
      });
      // Preserve the old layout if automatic rounding would create an overlap.
      if(!candidate.some((s,i)=>candidate.slice(i+1).some(other=>overlaps(rect(s),rect(other)))))data.shelves=candidate;
    }
    for(const shelf of data.shelves){
      const occupied=data.products.filter(p=>p.shelfId===shelf.id).map(p=>Number(p.floor)||1);
      const count=Math.min(10,Math.max(1,Number(shelf.floorsA)||1,Number(shelf.floorsB)||1,...occupied));
      shelf.floorsA=count;shelf.floorsB=count;
    }
    data.shelfSchema=3;return data;
  }
  function validate(layout,products=[]){
    const errors=[],ids=new Set(),codes=new Set();
    if(!layout.length)errors.push('Cần ít nhất một kệ trên bản đồ.');
    for(const s of layout){
      if(!s.id||ids.has(s.id)||!s.code?.trim()||codes.has(s.code))errors.push('Mã và ID kệ phải duy nhất.');ids.add(s.id);codes.add(s.code);
      if(!['x','y','width','height'].every(k=>Number.isFinite(s[k]))||s.width<GRID||s.height<GRID||![0,90,180,270].includes(s.rotation)){errors.push(`Kệ ${s.code}: kích thước hoặc hướng xoay không hợp lệ.`);continue;}
      if(s.width>s.height+EPS)errors.push(`Kệ ${s.code}: chiều dài phải lớn hơn hoặc bằng chiều sâu.`);
      const r=rect(s);if(![s.width,s.height,r.left,r.top].every(onGrid))errors.push(`Kệ ${s.code}: vị trí và kích thước phải theo ô lưới.`);
      if(r.left<2-EPS||r.right>98+EPS||r.top<2-EPS||r.bottom>90+EPS)errors.push(`Kệ ${s.code} phải nằm trong cửa hàng và không che lối vào.`);
      if(s.floorsA!==s.floorsB)errors.push(`Kệ ${s.code}: hai mặt phải dùng cùng số tầng.`);
      if(![1,2].includes(s.faceCount)||![s.floorsA,s.floorsB].every(n=>Number.isInteger(n)&&n>=1&&n<=10))errors.push(`Kệ ${s.code}: chọn 1–2 mặt và 1–10 tầng.`);
    }
    for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){const a=rect(layout[i]),b=rect(layout[j]);if(overlaps(a,b))errors.push(`Kệ ${layout[i].code} chồng lên kệ ${layout[j].code}.`);}
    for(const p of products){const s=layout.find(s=>s.id===p.shelfId);if(!s){errors.push(`${p.name}: kệ đã bị xóa hoặc chưa được chọn.`);continue;}
      if(!faces(s).includes(p.face)||!Number.isInteger(p.floor)||p.floor<1||p.floor>floors(s,p.face))errors.push(`${p.name}: mặt hoặc tầng không còn hợp lệ tại kệ ${s.code}.`);
      const t=target(s,p.face);if(t.x<1||t.x>99||t.y<1||t.y>99||layout.some(other=>{if(other.id===s.id)return false;const r=rect(other);return t.x>r.left-1&&t.x<r.right+1&&t.y>r.top-1&&t.y<r.bottom+1;}))errors.push(`Lối tiếp cận mặt ${p.face} kệ ${s.code} đang bị chặn.`);
    }
    return [...new Set(errors)];
  }
  return Object.freeze({seed,create,rect,faces,floors,target,migrate,validate,snapPosition,normalize,overlaps,GRID});
})();
