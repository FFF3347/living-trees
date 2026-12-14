// Reconstruct the shot with the same mechanical substeps used at capture.
// Project every leaf-bearing span, including both ends, into screen space.
import {PerspectiveCamera,Vector3,Frustum,Matrix4} from 'three';
import {TreeSimulation} from 'living-forest';
import {crosswind,canopyRail,firstBreeze} from '../crosswind.js';
const camera=new PerspectiveCamera(30,16/9,.022,350);
const species=process.argv[2]??'maple';
const tree=new TreeSimulation({species,...firstBreeze});
for(let k=0;k<138;k++)tree.step();
const wind=crosswind(tree);
const rest=tree.nodes.map(n=>n.end.clone());
const last=tree.nodes.map(n=>n.end.clone());
const twigs=tree.nodes.filter(n=>n.leafCount);
const arms=tree.branches.filter(b=>b[0].order===1).map(b=>b.at(-1));
const tips=tree.branches.filter(b=>b[0].order===4).map(b=>b.at(-1));
const v=new Vector3(),frame=new Frustum(),clip=new Matrix4();
let edgeDistance=Infinity;
let low=Infinity,high=0,maxBranch=0,maxTip=0,maxDelta=0;
let direction=0,reverse=0,quiet=0;
const inset={left:1,right:1,top:1,bottom:1},worst={};
const samples=[];
for(let k=0;k<1800;k++){
  const seconds=k/60;
  wind.advance(1/60);
  const shot=canopyRail(camera,seconds,tree);
  frame.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const speed=tree.speed;
  low=Math.min(low,speed);high=Math.max(high,speed);
  const cross=speed*Math.sin(tree.settings.heading*Math.PI/180);
  direction=Math.max(direction,cross);
  reverse=Math.min(reverse,cross);
  if(speed<4)quiet++;
  let x1=1,x2=0,y1=1,y2=0;
  for(const n of twigs){
    for(const p of [n.end,n.parent.end]){
      for(let i=0;i<4;i++)edgeDistance=Math.min(edgeDistance,frame.planes[i].distanceToPoint(p));
      v.copy(p).project(camera);
      const u=.5+.5*v.x,w=.5-.5*v.y;
      x1=Math.min(x1,u);x2=Math.max(x2,u);
      y1=Math.min(y1,w);y2=Math.max(y2,w);
    }
  }
  for(const [side,gap] of Object.entries({left:x1,right:1-x2,top:y1,bottom:1-y2})){
    if(gap<inset[side]){inset[side]=gap;worst[side]=seconds;}
  }
  let deflection=0,delta=0,travel=0;
  for(const n of arms)deflection=Math.max(deflection,n.end.distanceTo(rest[n.id]));
  for(const n of tips){
    delta=Math.max(delta,n.end.distanceTo(last[n.id]));
    last[n.id].copy(n.end);
    travel=Math.max(travel,n.end.distanceTo(rest[n.id]));
  }
  maxDelta=Math.max(maxDelta,delta);maxBranch=Math.max(maxBranch,deflection);maxTip=Math.max(maxTip,travel);
  if(k%15===0)samples.push({seconds,speed,cross,deflection,travel,delta,height:y2-y1,width:x2-x1,distance:shot.focus});
}
console.log(JSON.stringify({species,steps:1800,low,high,direction,reverse,quietSeconds:quiet/60,maxBranch,maxTip,maxDelta,edgeDistance,inset,worst,samples},
  (k,v)=>typeof v==='number'?+v.toFixed(5):v,2));
