import {Vector3} from 'three';
import {breeze} from './breeze.js';

// Share the exact Breeze wind. Each pair of trees shares a single approach
// and retreat across a cut. The sun stays fixed in world coordinates.
const views={
  // Start on the approach (0) or exit (1), wide and near radii, target
  // heights, near eye height and offset along the horizontal tangent.
  maple:  [0,22.4, 7.95,5.12,6.62,3.84, 1.64],
  oak:    [1,24.8, 8.65,5.63,6.82,3.64,-2.13],
  birch:  [0,25.3, 7.49,5.83,7.69,5.15,-.91],
  willow: [1,19.8, 8.26,4.26,4.85,2.95, 2.07]
};
function rail(camera,time,tree){
  const [phase,outer,inner,height,aim,eye,side]=views[tree.species];
  const t=time/breeze.clip+phase;
  const wave=.5-.5*Math.cos(t*Math.PI);
  const approach=wave*(1.67-.67*wave);
  const s=t-1;
  const yaw=(112+60*s-27.5*Math.sin(s*Math.PI/3)-1.25*Math.sin(s*Math.PI))*Math.PI/180;
  const scale=.34+.66*tree.settings.age;
  const x=Math.sin(yaw),z=Math.cos(yaw);
  const radius=(outer+(inner-outer)*approach)*scale*Math.max(1,1.54/camera.aspect);
  const h=(height+(aim-height)*approach)*(.12+.88*tree.settings.age);
  const drift=side*approach*scale;
  const target=new Vector3(z*drift,h,-x*drift);
  const wide=1.85+.58*Math.sin(yaw-.9);
  camera.position.set(target.x+x*radius,(wide+(eye-wide)*approach)*scale,target.z+z*radius);
  camera.fov=32;
  camera.up.set(0,1,0);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0,take:0};
}
export const sunlit={
  ...breeze,skyToggle:true,name:'sunlit',rail,seconds:breeze.clip*6,
  light:{bearing:-68,elevation:19.6,exposure:-.41,haze:.29,rays:.8,scattering:1.05}
};
