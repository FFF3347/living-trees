import {Vector3} from 'three';
import {windRail} from './tree-flight.js';

const smooth=(a,b,t)=>{
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
};

// A hanging spray on the standard willow clears the neighbouring shoots
// throughout the gusts. Read its original instance, including its petiole.
const specimens=new WeakMap();
export function specimen(sim,view){
  if(sim.species!=='willow'||sim.seed!==19)return view.focus;
  if(specimens.has(view))return specimens.get(view);
  const index=19060,a=view.leafGeometry.attributes;
  const read=attr=>new Vector3().fromBufferAttribute(attr,index);
  const segment=sim.nodes[a.segment.getX(index)-1];
  const base=read(a.baseOffset).add(read(a.petiole)),out=read(a.forward),across=read(a.across);
  const point=base.clone().add(segment.rest).addScaledVector(out,.37);
  const normal=new Vector3().crossVectors(out,across).normalize();
  const pick={segment,base,out,across,point,normal,index};
  specimens.set(view,pick);
  return pick;
}

// A macro dolly riding the petiole frame. Only part of the hinge rotation
// follows the camera, leaving the flutter and elastic return in the shot.
export function leafRail(camera,time,sim,view){
  const f=specimen(sim,view);
  if(!f||f.segment.thickness<.1||!sim.settings.foliage)return windRail(camera,time,sim,view);
  const n=f.segment,attrs=view.leafGeometry.attributes,i=f.index;
  const h=attrs.hinge.getX(i);
  const length=f.out.length(),scale=Math.sqrt(sim.settings.foliage*n.thickness);
  const axis=f.out.clone().normalize();
  const x=f.across.clone().normalize();
  const z=new Vector3().crossVectors(x,axis);
  const sign=Math.sign(f.normal.dot(z));
  const stalk=new Vector3().fromBufferAttribute(attrs.petiole,i);
  const point=f.base.clone().sub(stalk).multiplyScalar(n.length/n.fullLength).addScaledVector(stalk,scale);
  const close=smooth(8,14,time)*(1-smooth(15,20,time));
  const release=smooth(16,29,time);
  const u=.255+.115*close;
  const curl=-.16*(u+.24)**2+.5*(attrs.curvature?.getX(i)??0)*u*u;
  point.addScaledVector(axis,(u*Math.cos(h)-curl*Math.sin(h))*length*scale)
       .addScaledVector(z,(u*Math.sin(h)+curl*Math.cos(h))*length*scale)
       .applyQuaternion(n.frame).add(n.end);
  // Keep a small, bounded drift in frame, even during a strong gust.
  const lag=f.point.clone().sub(point);
  point.addScaledVector(lag,.039*length*scale/Math.hypot(.072,lag.length()));
  const normal=f.normal.clone().applyAxisAngle(x,.42*h).applyQuaternion(n.frame);
  const pole=axis.applyAxisAngle(x,.42*h).applyQuaternion(n.frame);
  // Dampen horizon motion without filtering any of the leaf dynamics.
  normal.lerp(f.normal,.46).normalize();
  pole.lerp(f.out.clone().normalize(),.5).normalize();
  x.applyQuaternion(n.frame);
  const opening=smooth(0,8,time);
  const turn=-.30+.61*opening-(sim.species==='maple'?1.31:.71)*smooth(9,18,time)+1.0*release;
  const ray=normal.addScaledVector(x,turn).addScaledVector(pole,sign*(.14-.15*opening)).normalize();
  const distance=length*scale*(2.75-.13*opening-1.16*close+(sim.species==='oak'?2.7:5.8)*release)*Math.max(1,.82/camera.aspect);
  camera.position.copy(point).addScaledVector(ray,distance);
  camera.up.copy(pole);
  camera.fov=28+5*release;
  camera.lookAt(point);
  const willow=sim.species==='willow';
  camera.rotateZ((willow?2.34:-.35)+.27*opening-.45*close+.39*release);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const anatomy=time>=1.8&&time<10?{index:i,progress:(time-1.8)/8.2}:null;
  return {target:point,focus:distance,macro:1-.68*release,anatomy};
}

// Look across the receiver, along the ends of the lowest pendant shoots.
export function groundRail(camera,time,sim,view){
  if(sim.species!=='willow')return leafRail(camera,time,sim,view);
  const tip=sim.nodes.reduce((lowest,n)=>n.order===4&&n.rest.y<lowest.rest.y?n:lowest,sim.nodes.find(n=>n.order===4));
  const target=tip.rest.clone().lerp(tip.end,.50);
  const height=(x,z)=>sim.surface?.heightAt(x,z)??0;
  target.y=Math.max(.20+height(target.x,target.z),tip.end.y+.11);
  const angle=.39+.5*Math.sin(time*.21);
  const reach=sim.surface?2.48:1.78;
  camera.position.copy(target).add(new Vector3(reach*Math.cos(angle),sim.surface?.23:.065,reach*Math.sin(angle)));
  const eye=camera.position;
  eye.y+=height(eye.x,eye.z)-height(target.x,target.z);
  camera.up.set(0,1,0);
  camera.fov=36;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0};
}
