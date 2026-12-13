'use strict';
// Visibility graph around shelf rectangles, Dijkstra, exact open tour <=12 stops.
window.StoreRouting=(()=>{
 const PATH_CLEARANCE=1.8,DESTINATION_GAP=4;
 function plan(layout,destinations,start={x:18,y:95},legacyStart){
  if(typeof layout==='number'){const rows=layout,cols=destinations,codes=start;layout=Shelves.seed(rows,cols);destinations=codes.map(code=>({shelfId:layout.find(s=>s.code===code)?.id||code,face:'A'}));start=legacyStart||{x:18,y:95};}
  // Leave room for the rendered stroke and numbered destination marker.
  const obstacles=layout.map(s=>{const r=Shelves.rect(s);return {left:r.left-PATH_CLEARANCE,right:r.right+PATH_CLEARANCE,top:r.top-PATH_CLEARANCE,bottom:r.bottom+PATH_CLEARANCE};});
  const inside=p=>obstacles.some(r=>p.x>r.left+1e-7&&p.x<r.right-1e-7&&p.y>r.top+1e-7&&p.y<r.bottom-1e-7);
  const targets=[],unreachable=[],seen=new Set();
  for(const d of destinations){const key=d.shelfId+'|'+d.face;if(seen.has(key))continue;seen.add(key);const shelf=layout.find(s=>s.id===d.shelfId);
   if(!shelf||!Shelves.faces(shelf).includes(d.face)){unreachable.push(key);continue;}
   const point=Shelves.target(shelf,d.face,DESTINATION_GAP);if(inside(point)||point.x<1||point.x>99||point.y<1||point.y>99){unreachable.push(key);continue;}
   targets.push({...point,shelf:shelf.code,shelfId:shelf.id,face:d.face,key});
  }
  // Route through corridor centres instead of following the obstacle edges.
  function lanes(values){const edges=[...new Set([1,99,...values])].filter(v=>v>=1&&v<=99).sort((a,b)=>a-b);return edges.slice(1).map((v,i)=>(edges[i]+v)/2);}
  const xs=[...new Set([1,99,start.x,...targets.map(t=>t.x),...lanes(obstacles.flatMap(r=>[r.left,r.right]))])].filter(x=>x>=1&&x<=99).sort((a,b)=>a-b);
  const ys=[...new Set([1,99,start.y,...targets.map(t=>t.y),...lanes(obstacles.flatMap(r=>[r.top,r.bottom]))])].filter(y=>y>=1&&y<=99).sort((a,b)=>a-b);
  const nodes=[],lookup=new Map(),edges=[];
  for(const y of ys)for(const x of xs)if(!inside({x,y})){lookup.set(x+','+y,nodes.length);nodes.push({x,y});edges.push([]);}
  function clear(a,b){return !obstacles.some(r=>a.x===b.x?a.x>r.left+1e-7&&a.x<r.right-1e-7&&Math.max(a.y,b.y)>r.top+1e-7&&Math.min(a.y,b.y)<r.bottom-1e-7:a.y>r.top+1e-7&&a.y<r.bottom-1e-7&&Math.max(a.x,b.x)>r.left+1e-7&&Math.min(a.x,b.x)<r.right-1e-7);}
  function connect(ids){for(let k=1;k<ids.length;k++){const a=ids[k-1],b=ids[k];if(clear(nodes[a],nodes[b])){const w=Math.abs(nodes[a].x-nodes[b].x)+Math.abs(nodes[a].y-nodes[b].y);edges[a].push([b,w]);edges[b].push([a,w]);}}}
  for(const y of ys)connect(xs.map(x=>lookup.get(x+','+y)).filter(i=>i!==undefined));for(const x of xs)connect(ys.map(y=>lookup.get(x+','+y)).filter(i=>i!==undefined));
  function shortest(source){const dist=nodes.map(()=>Infinity),balance=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),used=new Set();if(source===undefined)return {dist,prev};dist[source]=0;balance[source]=0;
   // Among equally short routes, spread turns through the aisles.
   for(let k=0;k<nodes.length;k++){let u=-1;for(let i=0;i<nodes.length;i++)if(!used.has(i)&&(u<0||dist[i]<dist[u]-1e-7||Math.abs(dist[i]-dist[u])<1e-7&&balance[i]<balance[u]))u=i;if(u<0||!Number.isFinite(dist[u]))break;used.add(u);for(const [v,w]of edges[u]){const mid={x:(nodes[u].x+nodes[v].x)/2,y:(nodes[u].y+nodes[v].y)/2},cost=balance[u]+w*Math.abs(Math.abs(mid.x-nodes[source].x)-Math.abs(mid.y-nodes[source].y)),next=dist[u]+w;if(next<dist[v]-1e-7||Math.abs(next-dist[v])<1e-7&&cost<balance[v]){dist[v]=next;balance[v]=cost;prev[v]=u;}}}return {dist,prev};}
  const origin=lookup.get(start.x+','+start.y),first=shortest(origin),valid=targets.filter(t=>{t.node=lookup.get(t.x+','+t.y);if(!Number.isFinite(first.dist[t.node])){unreachable.push(t.key);return false;}return true;});
  const all=[origin,...valid.map(t=>t.node)],paths=[first,...valid.map(t=>shortest(t.node))],n=valid.length;let order=[];
  if(n&&n<=12){const dp=new Map(),parents=new Map();for(let j=0;j<n;j++)dp.set(`${1<<j},${j}`,first.dist[all[j+1]]);
   for(let mask=1;mask<1<<n;mask++)for(let j=0;j<n;j++){const cost=dp.get(`${mask},${j}`);if(cost===undefined)continue;for(let k=0;k<n;k++)if(!(mask&1<<k)){const key=`${mask|1<<k},${k}`,v=cost+paths[j+1].dist[all[k+1]];if(v<(dp.get(key)??Infinity)){dp.set(key,v);parents.set(key,j);}}}
   let mask=(1<<n)-1,last=0;for(let j=1;j<n;j++)if(dp.get(`${mask},${j}`)<dp.get(`${mask},${last}`))last=j;while(mask){order.unshift(last);const prev=parents.get(`${mask},${last}`);mask^=1<<last;last=prev;}
  }else{let at=0;const left=new Set(valid.map((_,i)=>i));while(left.size){const best=[...left].sort((a,b)=>paths[at].dist[all[a+1]]-paths[at].dist[all[b+1]])[0];order.push(best);left.delete(best);at=best+1;}}
  let at=0,distance=0;const stops=order.map(index=>{const points=[];for(let c=all[index+1];c!==-1;c=paths[at].prev[c]){points.unshift(nodes[c]);if(c===all[at])break;}distance+=paths[at].dist[all[index+1]];at=index+1;return {...valid[index],points};});
  return {stops,unreachable,distance,exact:n<=12};
 }
 return Object.freeze({plan});
})();
