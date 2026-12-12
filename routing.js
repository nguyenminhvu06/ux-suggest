'use strict';
// Orthogonal aisle graph; Dijkstra for walking paths, exact open-tour DP up to 12 stops.
window.StoreRouting = (()=>{
 function plan(rows,cols,shelves,start={x:18,y:95}){
  const gx=8,gy=9.5,cw=(88-gx*(cols-1))/cols,ch=(78-gy*(rows-1))/rows;
  const xs=[3,...Array.from({length:cols-1},(_,i)=>6+(i+1)*(cw+gx)-gx/2),97];
  const ys=[5,...Array.from({length:rows-1},(_,i)=>11+(i+1)*(ch+gy)-gy/2),95];
  const nodes=[],edges=[];for(let y=0;y<ys.length;y++)for(let x=0;x<xs.length;x++){nodes.push({x:xs[x],y:ys[y]});edges.push([]);}
  const link=(a,b)=>{const d=Math.abs(nodes[a].x-nodes[b].x)+Math.abs(nodes[a].y-nodes[b].y);edges[a].push([b,d]);edges[b].push([a,d]);};
  for(let y=0;y<ys.length;y++)for(let x=0;x<xs.length;x++){const i=y*xs.length+x;if(x)link(i,i-1);if(y)link(i,i-xs.length);}
  function attach(point,vertical){
   const id=nodes.length;nodes.push(point);edges.push([]);
   for(let i=0;i<id;i++)if(vertical?nodes[i].x===point.x:nodes[i].y===point.y)link(id,i);
   return id;
  }
  const origin=attach(start,xs.includes(start.x)),targets=[],unreachable=[];
  for(const shelf of [...new Set(shelves)]){
   const match=/^([A-Z])(\d+)$/.exec(shelf),r=match?match[1].charCodeAt(0)-65:-1,c=match?Number(match[2])-1:-1;
   if(r<0||r>=rows||c<0||c>=cols){unreachable.push(shelf);continue;}
   const lane=c===0?3:xs[c],y=11+r*(ch+gy)+ch/2;
   const node=attach({x:lane,y},true);targets.push({shelf,node,x:lane,y});
  }
  function shortest(source){const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),seen=new Set();dist[source]=0;
   for(let k=0;k<nodes.length;k++){let u=-1;for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&(u<0||dist[i]<dist[u]))u=i;if(u<0||!Number.isFinite(dist[u]))break;seen.add(u);for(const [v,w]of edges[u])if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}}
   return {dist,prev};}
  const all=[origin,...targets.map(t=>t.node)],paths=all.map(shortest),n=targets.length;let order=[];
  if(n&&n<=12){const dp=new Map(),parent=new Map();for(let j=0;j<n;j++)dp.set(`${1<<j},${j}`,paths[0].dist[all[j+1]]);
   for(let mask=1;mask<(1<<n);mask++)for(let j=0;j<n;j++){const key=`${mask},${j}`,cost=dp.get(key);if(cost===undefined)continue;for(let k=0;k<n;k++)if(!(mask&(1<<k))){const next=`${mask|(1<<k)},${k}`,value=cost+paths[j+1].dist[all[k+1]];if(value<(dp.get(next)??Infinity)){dp.set(next,value);parent.set(next,j);}}}
   let mask=(1<<n)-1,last=0;for(let j=1;j<n;j++)if(dp.get(`${mask},${j}`)<dp.get(`${mask},${last}`))last=j;
   while(mask){order.unshift(last);const old=last;last=parent.get(`${mask},${last}`);mask^=1<<old;}
  }else{const left=new Set(targets.map((_,i)=>i));let at=0;while(left.size){let best=[...left].sort((a,b)=>paths[at].dist[all[a+1]]-paths[at].dist[all[b+1]])[0];order.push(best);left.delete(best);at=best+1;}}
  let at=0,distance=0;const stops=order.map(index=>{const dest=all[index+1],points=[];let cursor=dest;while(cursor!==-1){points.unshift(nodes[cursor]);if(cursor===all[at])break;cursor=paths[at].prev[cursor];}distance+=paths[at].dist[dest];at=index+1;return {...targets[index],points};});
  return {stops,unreachable,distance,exact:n<=12};
 }
 return Object.freeze({plan});
})();
