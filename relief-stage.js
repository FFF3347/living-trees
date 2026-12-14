import * as T from 'three';
import {windRail,duration} from './tree-flight.js';

// A second, continuous camera move for looking at the wood in raking light.
// Keep the orbit in polar coordinates so a chord never crosses the stem.
// Each key holds eye azimuth, distance from the axis, eye height,
// angle of the target relative to the eye, target radius, height and FOV.
const reliefKeys=[
  [-.20,.64,1.49,-.96,.241,1.55,38],
  [-.47,.63,1.61,-.67,.24,1.65,36],
  [-.87,.70,1.84,-.27,.23,1.93,36],
  [-1.12,.84,2.08,.07,.23,2.41,39],
  [-1.07,1.35,2.19,.11,.22,2.94,44],
  [-.89,1.38,1.81,.05,.21,2.06,41],
  [-.59,1.12,.83,-.02,.22,.87,40],
  [-.08,1.28,.36,-.1,.35,.22,42],
  [.48,1.69,.26,-.19,.30,.25,43],
  [1.12,1.95,.38,-.18,.30,.53,45],
  [1.52,2.06,.70,-.09,.16,1.88,49],
  [1.84,2.83,1.21,.00,.13,4.16,54],
  [2.20,5.04,2.21,.00,.07,5.48,58],
  [2.51,9.78,3.21,.00,.03,5.71,56],
  [2.70,15.55,4.74,.00,0,5.43,47],
  [2.78,17.97,5.49,.00,0,5.20,42]
];
function key(time,keys=reliefKeys){
  const i=Math.min(keys.length-2,Math.floor(time*.5));
  const t=time*.5-i;
  return keys[i].map((a,j)=>{
    const b=keys[i+1][j];
    const m=i?.5*(b-keys[i-1][j]):0;
    const n=keys[i+2]?.[j]==null?0:.5*(keys[i+2][j]-a);
    return a+(b-a)*t*t*(3-2*t)+t*(1-t)*((1-t)*m-t*n);
  });
}
// Swing inside the low willow streamers as the orbit leaves the fork.
function clearWillow(camera,time,sim,target){
  if(sim.species!=='willow'||time<=10||time>=24)return;
  const offset=.32*Math.sin(Math.PI*(time-10)/14)**2;
  camera.position.x-=offset;
  // Translate the look-at as well during the short pass below the limb.
  // Otherwise the view direction approaches vertical and rolls abruptly.
  if(target)target.x-=offset;
}

export function reliefRail(camera,time,sim,view){
  if(sim.settings.age<.99||sim.seed!==19)return windRail(camera,time,sim,view);
  const [a,r,y,da,d,h,fov]=key(T.MathUtils.clamp(time,0,duration));
  const target=new T.Vector3(.04+d*Math.sin(a+da),h,.058*h+d*Math.cos(a+da));
  const radius=r*Math.max(1,1.34/camera.aspect);
  camera.position.set(.04+radius*Math.sin(a),y,.058*y+radius*Math.cos(a));
  if(sim.species!=='maple'){
    // Keep the close view at the same clearance from each species' bark.
    // At the first fork follow its own height, then compose the full crown.
    const first=sim.branches[1][0].parent.rest;
    const wide=T.MathUtils.smoothstep(time,18,27);
    const shoulder=T.MathUtils.smoothstep(time,0,6)*(1-T.MathUtils.smoothstep(time,8,13));
    const scale=sim.nodes[0].r0/.28;
    const height={oak:1.09,birch:1.16,willow:.86}[sim.species];
    const adjust=(p,az,dist)=>{
      const rise=(first.y-2.455)*shoulder;
      const bend=(p.y+rise)/first.y;
      const extent=T.MathUtils.lerp(dist+.28*(scale-1),dist*height,wide);
      p.x=T.MathUtils.lerp(first.x*bend,.04,wide)+extent*Math.sin(az);
      p.z=T.MathUtils.lerp(first.z*bend,.058*p.y,wide)+extent*Math.cos(az);
      p.y=T.MathUtils.lerp(p.y+rise,height*p.y,wide);
    };
    adjust(target,a+da,d);
    adjust(camera.position,a,radius);
  }
  clearWillow(camera,time,sim);
  camera.up.set(0,1,0);
  camera.fov=fov;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0};
}

// A low arc around the first scaffold branch. All positions are in
// metres relative to the mature study tree. The last four keys broaden
// the field of view before coming to a stop beyond the crown.
const branchKeys=[
  [-.76,2.13,1.24,   .14,2.64,.32,  36],
  [-.62,2.25,1.25,   .21,2.68,.44,  35],
  [-.34,2.39,1.33,   .39,2.75,.60,  35],
  [-.05,2.45,1.22,   .56,2.85,.81,  36],
  [ .38,2.60,1.49,   .78,3.01,1.06, 36],
  [ .76,2.77,1.68,   .96,3.13,1.26, 37],
  [1.19,2.82,1.80,  1.22,3.14,1.23, 38],
  [1.69,2.86,1.62,  1.54,3.23,1.22, 39],
  [2.04,2.81,1.36,  1.71,3.26,1.19, 40],
  [2.22,2.60, .89,  1.61,3.32,1.20, 43],
  [2.43,2.21, .10,  1.04,3.32,1.27, 46],
  [2.95,1.80,-1.52,  .48,3.69,1.06, 50],
  [4.42,1.55,-3.91,  .14,4.48,.47,  55],
  [7.56,2.22,-7.62,  .12,5.01,.25,  52],
  [11.7,3.74,-9.67,  .11,5.17,.24,  46],
  [15.1,4.87,-9.62,  .10,5.25,.21,  41]
];
export function branchRail(camera,time,sim,view){
  if(sim.settings.age<.99||sim.seed!==19)return windRail(camera,time,sim,view);
  const [x,y,z,a,b,c,fov]=key(T.MathUtils.clamp(time,0,duration),branchKeys);
  const target=new T.Vector3(a,b,c);
  camera.position.set(x,y,z);
  const wide=T.MathUtils.smoothstep(time,18,26);
  if(sim.species!=='maple'){
    // Map the original arc into the local frame of the first scaffold.
    // Scale the tracking distance along the branch, preserve eye clearance
    // from thinner shoots and blend into the species' full-height orbit.
    const first=sim.branches[1][0];
    const rest=new T.Vector3(.05138,2.45481,.18048);
    const from=new T.Vector3(.56352,.47672,.67467).normalize();
    const turn=new T.Quaternion().setFromUnitVectors(from,first.dir);
    const scale=first.fullLength/.37722;
    const full={oak:1.09,birch:1.16,willow:.86}[sim.species];
    const aim=target.clone().sub(rest).applyQuaternion(turn).multiplyScalar(scale).add(first.parent.rest);
    const eye=camera.position.clone().sub(target).applyQuaternion(turn).multiplyScalar(Math.max(1,scale)).add(aim);
    camera.position.multiplyScalar(full).lerp(eye,1-wide);
    target.multiplyScalar(full).lerp(aim,1-wide);
  }
  const ratio=Math.max(1,1.37/camera.aspect);
  // Pull back horizontally on tall screens. Extending the sight line
  // vertically would drive the camera below the studio floor.
  const pull=(ratio-1)*wide;
  camera.position.x+=(camera.position.x-target.x)*pull;
  camera.position.z+=(camera.position.z-target.z)*pull;
  if(sim.species==='willow'&&time<9)camera.position.x+=.12*Math.cos(Math.PI*time/18)**2;
  camera.fov=fov+(1-wide)*Math.min(20,(ratio-1)*20);
  clearWillow(camera,time,sim,target);
  camera.up.set(0,1,0);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0};
}

export function reliefStage(scene,small,branches=false){
  scene.background=new T.Color(0x111919);
  const sun=new T.DirectionalLight(0xffe4c2,3.16);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(small?1024:2048);
  const edge=new T.DirectionalLight(0xffda97,2.16);
  edge.position.set(4,5,-9);
  const fill=new T.HemisphereLight(0xd4ecff,0xd6ae94,1.02);
  if(branches){
    edge.position.set(3,6,-7);
    edge.intensity=2.75;
    fill.intensity=1.16;
    const bounce=new T.DirectionalLight(0xb5d9f4,.68);
    bounce.position.set(4,-3,5);
    scene.add(bounce);
  }
  scene.add(sun,sun.target,edge,fill);

  const contact={value:null},rootScale={value:1};
  const floor=new T.Mesh(new T.PlaneGeometry(120,120).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:0x242b2c,roughness:.94}));
  floor.position.y=-.002;
  floor.receiveShadow=true;
  floor.material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{contact,rootScale});
    s.vertexShader='varying vec2 receiver;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nreceiver=position.xz;');
    s.fragmentShader='varying vec2 receiver;uniform sampler2D contact;uniform float rootScale;\n'+s.fragmentShader
      .replace('#include <opaque_fragment>',`
        float shade=texture2D(contact,.5+receiver/max(.01,rootScale*4.)).r;
        float r=length(receiver);
        outgoingLight*=1.-.98*shade;
        outgoingLight*=1.-.57*exp(-.43*r*r);
        outgoingLight=mix(outgoingLight,vec3(.0056,.0097,.0097),smoothstep(1.6,7.8,r));
        #include <opaque_fragment>`);
  };
  scene.add(floor);
  const aim=new T.Vector3(),forward=new T.Vector3(),center=new T.Vector3(0,5,.2);
  return (camera,sim,view)=>{
    contact.value=view?.rootContact??null;
    rootScale.value=sim.nodes[0].thickness;
    const dist=Math.hypot(camera.position.x,camera.position.z);
    const t=T.MathUtils.smoothstep(dist,1.2,8.5);
    camera.getWorldDirection(forward);
    aim.copy(camera.position).addScaledVector(forward,branches?.65+.32*dist*t:dist*.79);
    aim.lerp(center,t);
    sun.target.position.copy(aim);
    if(branches)sun.position.set(-6,2.4,7);
    else sun.position.set(-9,4.7,-.54);
    sun.position.normalize().multiplyScalar(14).add(aim);
    const span=Math.min(12.,.46+.71*dist+4.3*t);
    const shadow=sun.shadow;
    Object.assign(shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:34});
    shadow.camera.updateProjectionMatrix();
    shadow.bias=-.000038;
    shadow.normalBias=.0012*span;
  };
}
