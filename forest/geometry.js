import * as T from 'three';
import {rng} from '../lib/tree.js';

export const V=(...v)=>new T.Vector3(...v);
export function buffers(arrays,index,instanced=false){
  const g=instanced?new T.InstancedBufferGeometry():new T.BufferGeometry();
  for(const [name,[values,size]] of Object.entries(arrays))g.setAttribute(name,new T.Float32BufferAttribute(values,size));
  g.setIndex(index);
  return g;
}

export class Timber {
  pos=[];offset=[];uv=[];tri=[];
  limb(points,radii,n=6){
    let u=V(1,0,0),v=V(),length=0;
    for(let i=0;i<points.length;i++){
      const p=points[i],d=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      if(Math.abs(u.dot(d))>.99)u.set(0,0,1);
      v.crossVectors(d,u).normalize();
      u.crossVectors(v,d).normalize();
      if(i)length+=p.distanceTo(points[i-1]);
      for(let j=0;j<=n;j++){
        const a=j/n*Math.PI*2,k=this.pos.length/3;
        this.pos.push(p.x,p.y,p.z);
        const normal=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
        const r=radii[i]*(1+.039*Math.cos(7*a+length*2));
        this.offset.push(r*normal.x,r*normal.y,r*normal.z);
        this.uv.push(j/n,length);
        if(i&&j)this.tri.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
  }
  geometry(instanced=true){
    return buffers({position:[this.pos,3],swell:[this.offset,3],uv:[this.uv,2]},this.tri,instanced);
  }
}

class Cards {
  pos=[];uv=[];spray=[];tri=[];
  add(point,w,h,tile,a){
    const k=this.pos.length/3;
    for(let i=0;i<4;i++){
      this.pos.push(point.x,point.y,point.z);
      this.uv.push(i&1,i>>1);
      this.spray.push(w,h,tile,a);
    }
    this.tri.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  geometry(){
    return buffers({position:[this.pos,3],spray:[this.spray,4],uv:[this.uv,2]},this.tri,true);
  }
}

// All scales use the same scaffold and the same 3D crown centres. Detail
// adds twigs and tilted sprays, never replaces the outside contour.
export function prototypes(){
  const stem=new Timber(),pole=new Timber(),limbs=new Timber(),twigs=new Timber();
  const crown=new Cards(),infill=new Cards(),fronds=new Cards(),rand=rng(3631);
  const leader=y=>V(.062*Math.sin(10*y)*y,y,.09*y*Math.sin(8*y));
  const line=[V(0,-.07,0),V(),V(0,.125,0),...Array.from({length:8},(_,i)=>leader(.24+i*.10))];
  pole.limb([line[0],line[2],line[4],line[7],line[10]],[1.12,.958,.74,.38,.02],4);
  stem.limb(line,[1.12,1.08,.958,.87,.74,.62,.49,.38,.28,.17,.02],9);
  for(let i=0;i<25;i++){
    const t=i/24,a=i*2.39996+rand()*.39;
    const y=.285+t*.61;
    const p=leader(y);
    const reach=(.54+.37*Math.sin(t*4.14+.41))*(.81+rand()*.24);
    const tip=V(Math.cos(a)*reach,y+.106+rand()*.069,Math.sin(a)*reach);
    const mid=p.clone().lerp(tip,.54);
    mid.y+=.037*(rand()-.7);mid.x+=rand()*.12-.06;
    limbs.limb([p,mid,tip],[.47-.25*t,.27-.15*t,.026],5);
    const size=.68-.20*t+rand()*.17;
    crown.add(tip,size,size*.49,Math.floor(rand()*4),a);
    for(let j=0;j<6;j++){
      const b=a+(j%2?1:-1)*(.36+rand()*1.41);
      const base=mid.clone().lerp(tip,j/6);
      const end=base.clone().add(V(Math.cos(b)*.23,.016+rand()*.116,Math.sin(b)*.23));
      if(j===0)infill.add(end,size*.87,size*.44,i%4,b);
      const knee=base.clone().lerp(end,.5);knee.y+=.022;
      twigs.limb([base,knee,end],[.118,.061,.009],4);
      fronds.add(end,.28+rand()*.185,.139+rand()*.11,Math.floor(rand()*4),b);
    }
  }
  return {stem:stem.geometry(),pole:pole.geometry(),infill:infill.geometry(),limbs:limbs.geometry(),twigs:twigs.geometry(),crown:crown.geometry(),fronds:fronds.geometry()};
}
