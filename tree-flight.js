import {Vector3} from 'three';
import {placeCamera,flightPose,period} from './forest/index.js';

// The original 24 s flight is unchanged. Track the studio's actual macro leaf
// for the opening, then arrive on the old rail with matching velocity.
const up=new Vector3(0,1,0);
export const lead=6;
export const duration=period+lead;
const smooth=(a,b,t)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
export function rail(camera,time,sim,view,freedom=0){
  const t=time-lead;
  const f=view.focus;
  const eligible=f && sim.species==='maple' && sim.seed===19 &&
    sim.settings.age>=.99 && sim.settings.foliage>0 && !sim.settings.payload;
  if(t>=0||!eligible){
    const pose=placeCamera(camera,t,sim);
    return {...pose,macro:0};
  }

  const n=f.segment;
  const point=f.base.clone().addScaledVector(f.out,.56+f.extension).applyQuaternion(n.frame).add(n.end);
  // Let the tip wander within a five-centimetre radius. A soft bound
  // preserves the opening composition even at peak deflection.
  if(freedom){
    const delta=f.point.clone().sub(point);
    point.addScaledVector(delta,freedom*.034/Math.hypot(.068,delta.length()));
  }
  const normal=f.normal.clone().applyQuaternion(n.frame);
  const across=f.across.clone().applyQuaternion(n.frame).normalize();
  const distance=Math.max(.5,.42/camera.aspect);
  const eye=point.clone().addScaledVector(normal,distance).addScaledVector(across,.045);
  const pole=f.out.clone().applyQuaternion(n.frame).normalize();
  const wide=flightPose(-1.5+(t+1.5)*smooth(-2,-1,t),camera.aspect,sim);
  const reveal=smooth(1.35,5.9,time);
  const turn=smooth(1.4,4.6,time);
  const target=point.lerp(wide.target,smooth(2.75,5.85,time));
  // Pull away along the leaf normal first so neighbouring blades don't
  // sweep across the lens as it moves to the outside of the crown.
  const travel=(Math.exp(2.8*reveal)-1)/(Math.exp(2.8)-1);
  camera.position.copy(eye).lerp(wide.eye,travel);
  camera.position.addScaledVector(normal,1.8*Math.sin(Math.PI*smooth(1.35,4.6,time)));
  camera.up.copy(pole).lerp(up,turn).normalize();
  camera.fov=39+(wide.fov-39)*reveal-13.5*freedom*smooth(.75,1.6,camera.aspect);
  camera.lookAt(target);
  camera.rotateZ(wide.bank*turn);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:1-smooth(1.7,3.95,time)};
}

// Seconds on screen, source seconds, playback slope. Slow down as the
// first front hits the whole tree and as the camera passes the main fork.
const pacing=[
  [0,0,.81],[2.5,1.96,.9],[6,6,.20],[7.1,6.23,.32],
  [9.6,9.41,.89],[11.1,10.18,.32],[12.6,10.93,.93],
  [15.6,14.95,1.16],[21,21.08,1.05],[24,24.17,1.29],
  [28.2,29.54,.42],[30,30,.20]
];
export function windRail(camera,time,sim,view){
  let i=1;
  while(i<pacing.length-1&&pacing[i][0]<time)i++;
  const [a,x,m]=pacing[i-1],[b,y,n]=pacing[i];
  const u=(time-a)/(b-a),v=1-u;
  const t=x+(y-x)*u*u*(1+2*v)+(b-a)*u*v*(v*m-u*n);
  const pose=rail(camera,t,sim,view,1-smooth(1.7,3.4,t));
  if(sim.species==='maple'&&sim.seed===19&&sim.settings.age>=.99&&!sim.settings.payload){
    const fork=smooth(7.6,9.97,t)*(1-smooth(10.55,12.48,t));
    if(fork>0){
      camera.position.y-=2.04*fork;
      camera.position.z+=.35*fork;
      pose.target.lerp(new Vector3(.05,3.92,.42),fork*.94);
      camera.lookAt(pose.target);
      camera.rotateZ(pose.bank);
      camera.updateMatrixWorld();
      pose.focus=camera.position.distanceTo(pose.target);
    }
  }
  return pose;
}
