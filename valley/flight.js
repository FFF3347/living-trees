import * as T from 'three';
import {stream} from './site.js';
const v=(...args)=>new T.Vector3(...args);
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};

// Time-weighted Hermite tangents from the studio flight, with clamped ends.
// Use a monotone slope to avoid overshooting the focal plane on the macro.
function sample(keys,t){
  let i=0;
  while(i<keys.length-2&&t>keys[i+1][0])i++;
  const a=keys[Math.max(i-1,0)],b=keys[i],c=keys[i+1],d=keys[Math.min(i+2,keys.length-1)];
  const h=c[0]-b[0],u=(t-b[0])/h,r=1-u;
  function tangent(q,o,p,k){
    return (p[k]-o[k])*(o[k]-q[k])<=0?0:(p[k]-q[k])/(p[0]-q[0]);
  }
  return b.slice(1).map((value,j)=>{
    const k=j+1;
    return r*r*(1+2*u)*value+u*u*(1+2*r)*c[k]+h*(r*r*u*tangent(a,b,c,k)-r*u*u*tangent(b,c,d,k));
  });
}

export function rail({branch:b,leaf:L,foot},surface){
  const add=(point,x,y,z)=>point.clone().add(v(x,y,z));
  const under=(x,y,z)=>v(x,surface.heightAt(x,z)+y,z);
  const key=(t,eye,target,fov,roll=0)=>[t,...eye.toArray(),...target.toArray(),fov,roll];
  const root=add(foot,.46,.33,.26);
  const keys=[
    key(0,add(L,.042,-.028,.424),add(L,.023,.005,0),39,-4),
    key(1.45,add(L,.147,-.044,.544),L,40,-2.8),
    key(2.35,add(L,.40,-.184,1.02),b[6],44,-.4),
    key(3.4,add(b[5],.814,-.43,1.75),b[4],51,2.2),
    key(4.65,add(b[3],.62,-.61,1.65),b[2],57,3.6),
    key(5.75,add(foot,1.15,2.13,1.85),add(foot,.13,2.19,0),59,1),
    key(6.92,add(foot,.48,1.51,1.57),add(foot,.037,1.14,.05),60,-1.3),
    key(8.28,under(1.37,.89,1.77),root,63,-3.8),
    key(9.64,under(2.47,.69,1.06),add(root,.49,-.56,-.19),64,-2.2),
    key(10.74,under(3.02,.66,-.27),under(1.6,.16,-1.12),58,.1),
    key(11.8,under(3.78,.84,-1.29),under(3.54,.51,-3.65),62,3.6),
    key(13.3,under(5.02,.98,-3.18),v(6.1,1.06,-8.12),63,4),
    key(14.8,v(stream(-5.9),.96,-5.9),v(3.23,.98,-11.23),60,-1),
    key(16.2,v(stream(-11.6),.73,-11.6),v(.66,1.8,-20.64),57,-5),
    key(17.8,v(-.42,1.78,-19),v(1.96,3.26,-30.2),54,-2.3),
    key(19.8,v(-1.67,9.13,-27),v(8.75,10,-46),58,5),
    key(21.9,v(7.18,22.1,-34),v(31.71,18.7,-57.2),62,5.3),
    key(24,v(15.65,39.3,-30.2),v(33,26,-79),57,1.8),
    key(26.55,v(12.6,57.3,-5.41),v(24.8,32.6,-98.5),59,-2.4),
    key(30,v(-6,73.2,32.7),v(21,43,-131),58,0)
  ];
  return (camera,seconds)=>{
    const t=Math.min(30,Math.max(0,seconds));
    let [x,y,z,X,Y,Z,fov,roll]=sample(keys,t);
    const ground=surface.heightAt(x,z);
    const gap=Math.max(.29,ground+.29);
    // A soft unilateral camera constraint above the actual terrain.
    y=gap+.5*((y-gap)+Math.hypot(y-gap,.078));
    const target=v(X,Y,Z);
    camera.position.set(x,y,z);
    camera.fov=fov+Math.max(0,1.23-camera.aspect)*19;
    camera.up.set(0,1,0);
    camera.lookAt(target);
    camera.rotateZ(roll*Math.PI/180);
    camera.near=.017+.095*smooth((t-15)/10);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return {target,focus:camera.position.distanceTo(target),aperture:1-smooth((t-1.9)/4.1)};
  };
}
