// A local index of tapered shaft neighbourhoods, used by the rest layout
// and by the independent petiole audit on moving wood.
import {Vector3} from './three.core.min.js';
const V=()=>new Vector3(),zero=V(),a=V(),b=V(),c=V(),p=V();
const clip=x=>Math.max(0,Math.min(1,x));
export function shaftGap(start,vector,node,radius,from=0) {
  const base=node.parent?.end||zero;
  a.copy(vector);b.copy(node.vector);c.subVectors(start,base);
  const aa=a.lengthSq(),bb=b.lengthSq(),ab=a.dot(b),ac=a.dot(c),bc=b.dot(c);
  const det=aa*bb-ab*ab;
  let u=det>1e-14?clip((ab*bc-bb*ac)/det):0;
  let t=clip((ab*u+bc)/Math.max(1e-12,bb));
  u=Math.max(from,clip((ab*t-ac)/Math.max(1e-12,aa)));
  t=clip((ab*u+bc)/Math.max(1e-12,bb));
  return c.addScaledVector(a,u).addScaledVector(b,-t).length()-radius-
    1.03*node.thickness*(node.r0*(1-t)+node.r1*t);
}
export function woodCells(nodes,rest=false) {
  const cell=.24, table=new Map(),key=q=>Math.floor(q.x/cell)+257*Math.floor(q.y/cell)+66049*Math.floor(q.z/cell);
  for(const n of nodes) {
    const a=rest?(n.parent?.rest||zero):(n.parent?.end||zero);
    const x=rest?{parent:{end:a},id:n.id,r0:n.r0,r1:n.r1,thickness:1,vector:n.rest.clone().sub(a)}:n;
    if(x.thickness<.001)continue;
    const r=x.r0*x.thickness+.18;
    const end=rest?n.rest:n.end;
    for(let i=Math.floor((Math.min(a.x,end.x)-r)/cell);i<=Math.floor((Math.max(a.x,end.x)+r)/cell);i++)
      for(let j=Math.floor((Math.min(a.y,end.y)-r)/cell);j<=Math.floor((Math.max(a.y,end.y)+r)/cell);j++)
        for(let k=Math.floor((Math.min(a.z,end.z)-r)/cell);k<=Math.floor((Math.max(a.z,end.z)+r)/cell);k++){
          const id=i+j*257+k;
          if(!table.has(id))table.set(id,[]);
          table.get(id).push(x);
        }
  }
  return q=>table.get(key(q))||[];
}

export function petioleAudit(tree,geometry) {
  const index=woodCells(tree.nodes);
  const attr=geometry.attributes,stem=V(),axis=V(),normal=V(),up=V();
  let contacts=0,own=0,deep=0,leaves=0;
  for(const leaf of geometry.userData.contact.blades){
    const n=tree.nodes[leaf.node],s=Math.sqrt(tree.settings.foliage*n.thickness);
    if(s<.001)continue;
    const ext=attr.stalk?.array[leaf.id]||0;
    stem.copy(leaf.stem).multiplyScalar(n.length/n.fullLength).applyQuaternion(n.frame).add(n.end);
    axis.fromArray(attr.forward.array,3*leaf.id).applyQuaternion(n.frame);
    up.fromArray(attr.across.array,3*leaf.id).applyQuaternion(n.frame);
    normal.crossVectors(up,axis).multiplyScalar(1/up.length());
    // The free petiole runs to the start of the lamina. A collar is fused
    // into the host span. Ignore the first 15% of this attachment.
    const ca=Math.cos(leaf.angle),sa=Math.sin(leaf.angle);
    const curl=-.16*.24*.195;
    p.copy(axis).multiplyScalar((.195*ca+.195/.24*ext-curl*sa)*s)
      .addScaledVector(normal,(.195*sa+curl*ca)*s);
    if(attr.petiole){
      p.fromArray(attr.petiole.array,leaf.id*3).applyQuaternion(n.frame).multiplyScalar(.195/.24*s)
        .addScaledVector(normal,curl*ca*s).addScaledVector(axis,-curl*sa*s);
    }
    const r=up.length()*.0091*s;
    let involved=false;
    for(const other of index(stem)){
      const gap=shaftGap(stem,p,other,r,n.id===other.id?.15:0);
      if(gap<0){
        involved=true;
        contacts++;
        if(other===n)own++;
        if(gap<-.001)deep++;
      }
    }
    if(involved)leaves++;
  }
  return {leaves,contacts,own,deep};
}
