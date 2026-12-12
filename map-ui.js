'use strict';
// Rendering helpers only; shelf IDs and routing geometry live in shelves.js.
window.MapUI=(()=>{
 function shelfHTML(s,selected=false){const r=Shelves.rect(s),orientation=s.rotation===90?'horizontal':'vertical';return Components.render('shared/physical-shelf',{id:s.id,code:s.code,x:r.left,y:r.top,centerX:s.x,bottom:r.bottom,width:r.right-r.left,height:r.bottom-r.top,className:selected?'active':'',selected,orientation,faceB:s.faceCount===2?`<span class="shelf-face face-b ${orientation}">B</span>`:''});}
 return Object.freeze({shelfHTML});
})();
