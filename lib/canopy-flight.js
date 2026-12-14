import {Vector3} from './three.core.min.js';

// Seconds, camera XYZ, point of interest XYZ, vertical field of view, roll.
// The close pass follows the open fork behind the central stem of maple 19.
// On a different topology the camera stays outside the crown.
export const period=24, opening=250/30;
const keys=[
  [0,      11.55, 6.45, 8.75,   -.35,5.08,.27,  46,   -1.0],
  [1,       8.32, 4.90, 3.95,   -.28,5.55,.54, 47,   -2.2],
  [2,       4.33, 3.24,  .57,   -.19,5.91,.89, 56,   -4.3],
  [2.84,    2.35, 4.05, -.14,   -.49,6.19,1.44, 60,   -3.5],
  [3.55,    1.22, 4.42, -.62,   -.09,6.95,2.1,62,   -2.0],
  [4.25,     .10, 4.54, -.94,    .72,7.63,2.11,64,     .8],
  [5.0,    -1.28, 4.28,-1.27,     .87,6.85,1.48,61,    3.4],
  [5.94,   -3.9,  3.92,-1.86,    .27,6.5,.72, 55,    4.5],
  [7.05,  -10.10, 5.57,-1.62,   -.24,5.67,.43, 46,    2.5],
  [opening,-15.8, 9.19, 4.55,   -.32,5.05,.34, 39,     .5],
  [10.3,  -12.77,12.48,12.33,   -.35,4.91,.22, 37,    -.8],
  [12.7,   -1.73,15.19,13.62,   -.41,5.67,.39, 36,   -2.4],
  [14.6,    4.16,14.32, 6.47,   -.61,7.27,.96, 40,   -4.5],
  [16.1,    3.75,12.01,  .29,   -.38,8.05,.55, 47,   -1.6],
  [17.6,    1.44,12.33,-6.38,   -.21,7.14,.43, 43,    2.5],
  [19.5,    6.08, 8.32,-14.18,  -.31,5.03,.35, 41,    2.8],
  [21.5,   16.59, 6.15,-5.61,   -.32,4.93,.29, 39,    1.2],
  [23,     14.64, 7.13, 3.60,   -.32,4.86,.29, 39,     .1]
];

function between(t){
  // Cubic Hermite interpolation with time-based tangents. Signed delays at
  // the loop boundary give the same velocity on both sides of the seam.
  const n=keys.length;
  let i=0;
  while(i+1<n && t>=keys[i+1][0])i++;
  const a=keys[(i+n-1)%n],b=keys[i],c=keys[(i+1)%n],d=keys[(i+2)%n];
  const ta=a[0]-(i===0?period:0),tb=b[0],tc=c[0]+(i===n-1?period:0),td=d[0]+(i>=n-2?period:0);
  const u=(t-tb)/(tc-tb),r=1-u,l=tc-tb;
  const values=[];
  for(let k=1;k<b.length;k++){
    const pre=(c[k]-a[k])/(tc-ta),post=(d[k]-b[k])/(td-tb);
    values.push(r*r*(1+2*u)*b[k]+u*u*(1+2*r)*c[k]+l*(r*r*u*pre-r*u*u*post));
  }
  return values;
}

const rad=Math.PI/180;
const smooth=x=>{x=Math.min(1,Math.max(x,0));return x*x*(3-2*x);};
export function flightPose(seconds,aspect=16/9,tree){
  const t=(seconds%period+period)%period;
  let [x,y,z,tx,ty,tz,fov,bank]=between(t);
  const close=(!tree || (tree.seed===19 && tree.species==='maple' &&
    tree.settings.age>=.99 && !tree.settings.payload));
  if(!close){
    const a=t/period*2*Math.PI;
    const lift=(1-Math.cos(2*a))*.5;
    const size=.34+.66*tree.settings.age;
    const H=tree.profile.height*size;
    const radius=Math.max(H*1.97,tree.profile.spread*size*3.22);
    const d=radius*(1-.37*lift);
    x=d*Math.sin(a+.8); z=d*Math.cos(a+.8);
    y=H*(.72+.73*lift);tx=tz=bank=0;ty=H*(.60+.21*lift);
    fov=42;
  }
  // Fit portrait displays by backing up on the wide segments only.
  // Never push a near camera sideways into another branch.
  const distance=Math.hypot(x-tx,y-ty,z-tz);
  const portrait=smooth((1.12-aspect)/.68);
  const widen=smooth((distance-5.6)/8.7);
  const extra=portrait*(10+7*widen);
  const scale=1+widen*Math.max(0,.96/aspect-1)*.50;
  const target=new Vector3(tx,ty,tz);
  const eye=new Vector3(x,y,z).sub(target).multiplyScalar(scale).add(target);
  if(tree?.origin){eye.add(tree.origin);target.add(tree.origin);}
  return {eye,target,fov:fov+extra,bank:bank*rad,focus:distance*scale};
}

export function placeCamera(camera,seconds,tree){
  const pose=flightPose(seconds,camera.aspect,tree);
  camera.position.copy(pose.eye);
  camera.fov=pose.fov;
  camera.up.set(0,1,0);
  camera.lookAt(pose.target);
  camera.rotateZ(pose.bank);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return pose;
}
