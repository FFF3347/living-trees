import {Vector3} from 'three';
import {stemSides} from '../forest/stem.js';

// Pull a lower-stem section directly out of the loaded WebGL geometry.
// Keep the horizontal relief and lean. Level each course for a flat seat,
// weld the UV seam and close both cut ends. Export millimetres, Z up.
export function trunkSolid(tree,view,height=160){
  const {position,segment,jointWeight}=view.group.children[0].geometry.attributes;
  const n=stemSides,profiles=[];
  for(let start=0;segment.getX(start)<5;start+=n+1){
    const span=segment.getX(start);
    if(!span)continue;
    const center=tree.nodes[span-1].rest.clone().lerp(tree.nodes[span].rest,jointWeight.getX(start));
    if(center.y<.59||center.y>2.20)continue;
    profiles.push({center,start});
  }
  const points=[],faces=[];
  const lo=profiles[0].center.y,hi=profiles.at(-1).center.y;
  const scale=height/(hi-lo);
  for(const {center,start} of profiles){
    const base=points.length;
    for(let j=0;j<n;j++){
      const v=new Vector3().fromBufferAttribute(position,start+j).add(center);
      points.push(new Vector3(v.x,-v.z,center.y-lo).multiplyScalar(scale));
      if(base>0){
        const a=base+j,b=base+(j+1)%n;
        faces.push([a-n,b-n,b],[a-n,b,a]);
      }
    }
  }
  const top=points.length-n;
  for(const [offset,flip] of [[0,true],[top,false]]){
    const mid=points.length;
    points.push(points.slice(offset,offset+n).reduce((v,p)=>v.add(p),new Vector3()).divideScalar(n));
    for(let j=0;j<n;j++){
      const a=offset+j,b=offset+(j+1)%n;
      faces.push(flip?[mid,b,a]:[mid,a,b]);
    }
  }
  const buffer=new ArrayBuffer(84+50*faces.length);
  new Uint8Array(buffer).set(new TextEncoder().encode('Living Forest | Maple 19 | section | mm'));
  const data=new DataView(buffer);
  data.setUint32(80,faces.length,true);
  let pos=84;
  const normal=new Vector3(),tmp=new Vector3();
  for(const face of faces){
    const [a,b,c]=face.map(i=>points[i]);
    normal.subVectors(b,a).cross(tmp.subVectors(c,a)).normalize();
    for(const v of [normal,a,b,c])for(const x of v){
      data.setFloat32(pos,x,true);
      pos+=4;
    }
    pos+=2;
  }
  return new Uint8Array(buffer);
}
