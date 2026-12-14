import {Quaternion,Vector3} from './three.core.min.js';
import {Terrain} from '../forest/terrain.js';
import {surfaceAudit} from './surface-audit.js';
import {petioleAudit} from './petioles.js';

// A snapshot captures the actual interpolated angles being displayed, even
// when the response worker has not yet returned its next solution.
export function snapshot(tree,g){
  const nodes=new Float64Array(tree.nodes.length*12);
  for(const n of tree.nodes){
    const k=n.id*12;
    n.end.toArray(nodes,k);
    n.frame.toArray(nodes,k+3);
    nodes[k+7]=n.thickness;
    nodes[k+8]=n.length/n.fullLength;
    nodes[k+9]=n.r0;nodes[k+10]=n.r1;
    nodes[k+11]=n.parent?.id??-1;
  }
  const arrays={};
  if(g.attributes.curvature)arrays.curvature=g.attributes.curvature.array.slice();
  if(g.attributes.folio)arrays.folio=g.attributes.folio.array.slice();
  for(const name of ['tile','across','forward','baseOffset','segment','stalk','hinge','petiole','windTwist'])arrays[name]=g.attributes[name].array.slice();
  // Only copy structured-cloneable data. The worker rebuilds the triangle
  // lookup in the same tree-local coordinates as the render passes.
  let ground;
  if(tree.surface?.tiles){
    const {tiles,columns,rows,stride,tileSize,bounds,elevationOffset=0}=tree.surface;
    const dx=tree.origin?.x??0,dz=tree.origin?.z??0;
    ground={columns,rows,stride,tileSize,bounds,tiles:tiles.map(({w,h,positions})=>{
      const p=positions.slice();
      for(let i=0;i<p.length;i+=3){p[i]-=dx;p[i+1]-=elevationOffset;p[i+2]-=dz;}
      return {w,h,positions:p};
    })};
  }
  return {ground,species:tree.species,foliage:tree.settings.foliage,speed:tree.speed,time:tree.time,nodes,arrays};
}
export function auditSnapshot(frame){
  const {nodes:data,species,time,foliage,speed,arrays}=frame;
  const tree={nodes:[],time,species,settings:{foliage},speed};
  if(frame.ground)tree.surface=Object.assign(Object.create(Terrain.prototype),frame.ground);
  for(let i=0;i<data.length;i+=12){
    const parent=tree.nodes[data[i+11]],end=new Vector3().fromArray(data,i);
    const vector=end.clone();
    if(parent)vector.sub(parent.end);
    tree.nodes.push({id:i/12,parent,end,vector,frame:new Quaternion().fromArray(data,i+3),
      thickness:data[i+7],length:data[i+8],fullLength:1,r0:data[i+9],r1:data[i+10]});
  }
  const blades=Array.from(arrays.segment,(segment,id)=>{
    const node=segment-1;
    const stem=new Vector3().fromArray(arrays.baseOffset,id*3);
    return {id,node,stem,angle:arrays.hinge[id*2],r:tree.nodes[node].thickness*foliage>0?1:0};
  });
  const attributes=Object.fromEntries(Object.entries(arrays).map(([k,array])=>[k,{array}]));
  const g={attributes,userData:{contact:{blades}}};
  return {time,metrics:surfaceAudit(tree,g),wood:petioleAudit(tree,g)};
}
