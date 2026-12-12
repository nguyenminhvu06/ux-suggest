const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();const ws=new WebSocket(tabs.find(t=>t.url.startsWith('http://127.0.0.1:8080')).webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let id=0;const jobs=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const t=jobs.get(m.id);jobs.delete(m.id);m.error?t.reject(m.error):t.resolve(m.result)}};const send=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;jobs.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}))});const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Page.navigate',{url:'http://127.0.0.1:8080/page/bando.html'});for(let i=0;i<100;i++){try{if(await run('!!document.querySelector("#app[aria-busy=false]")'))break}catch{}await new Promise(r=>setTimeout(r,50))}
await run('setRole("owner");go("map-edit");selectedShelfId=mapDraft.shelves[4].id;shelfEditMode="resize";render()');
try{
 for(const corner of ['nw','ne','sw','se']){
  await run('mapDraft.shelves.find(s=>s.id===selectedShelfId).rotation=0;Object.assign(mapDraft.shelves.find(s=>s.id===selectedShelfId),{x:50,y:50,width:12,height:16});render()');
  const point=await run(`(()=>{const r=document.querySelector('.resize-mode [data-resize-corner=${corner}]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+(corner.includes('w')?-15:15),y:point.y+(corner.includes('n')?-15:15),button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+(corner.includes('w')?-15:15),y:point.y+(corner.includes('n')?-15:15),button:'left',clickCount:1});
  const r=await run('Shelves.rect(mapDraft.shelves.find(s=>s.id===selectedShelfId))');
  const fixedX=corner.includes('w')?r.right===56:r.left===44,fixedY=corner.includes('n')?r.bottom===58:r.top===42;
  if(!fixedX||!fixedY||r.right-r.left<=12||r.bottom-r.top<=16)throw Error('Failed corner '+corner+JSON.stringify(r));console.log(corner,'resizes and anchors opposite corner');
 }
 await run('document.querySelector("[data-action=rotate-shelf]").click()');
 if(!await run('mapDraft.shelves.find(s=>s.id===selectedShelfId).rotation===90'))throw Error('rotate');console.log('Rotate button passes');
 for(const rotation of [0,90]){
  await run(`Object.assign(mapDraft.shelves.find(s=>s.id===selectedShelfId),{x:50,y:50,width:12,height:16,rotation:${rotation}});render()`);
  const p=await run('(()=>{const r=document.querySelector(".resize-mode [data-resize-corner=se]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});
  const end={x:p.x+(rotation===0?120:0),y:p.y+(rotation===90?120:0)};
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...end,button:'left',buttons:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',...end,button:'left',clickCount:1});
  if(!await run('(()=>{const s=mapDraft.shelves.find(s=>s.id===selectedShelfId);return s.width===s.height&&s.width>=Shelves.GRID})()'))throw Error('Square clamp '+rotation);
  console.log('Long-edge rule clamps to square, rotation '+rotation);
 }
 await run('const f=document.querySelector("[data-form=shelf-properties]");f.elements.widthCells.value=30;f.elements.widthCells.dispatchEvent(new Event("change",{bubbles:true}))');
 if(!await run('(()=>{const s=mapDraft.shelves.find(s=>s.id===selectedShelfId);return s.width<=s.height})()'))throw Error('Form rule');console.log('Form enforces depth <= length');
}finally{await run('mapDraft=null;go("map")');ws.close()}
