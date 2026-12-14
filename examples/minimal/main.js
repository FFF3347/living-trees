import * as THREE from 'three';
import {Terrain, terrainGeometry, plantTree, treeView, windSequence, forestLight} from 'living-forest';

const scene=new THREE.Scene();
scene.background=new THREE.Color(0xedece8);
const backlight=new URLSearchParams(location.search).has('backlight');
const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.022,180);
camera.position.set(10,backlight?3.7:7.4,15);
camera.lookAt(0,5.8,0);
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);

const air=backlight?{backlight:true,pollen:800,elevation:8,bearing:-146,haze:.38}:{};
const lighting=forestLight({lighting:'gold',span:9,...air});
lighting.setTarget(new THREE.Vector3(0,5.2,0));
scene.add(lighting.group);

// Four tiles meet under the trunk, half a metre above the scene origin.
const surface=new Terrain({bounds:[-24,-24,24,24],columns:128,tileSize:64,
  height:(x,z)=>.5+.22*x-.06*z+.32*Math.sin(.37*z)});
const soil=new THREE.MeshStandardMaterial({color:0x8d8367,roughness:.95});
lighting.applyTo(soil);
const tiles=surface.tiles.map(tile=>new THREE.Mesh(terrainGeometry(tile),soil));
for(const tile of tiles)tile.receiveShadow=true;
scene.add(...tiles);
const tree=plantTree({surface,x:0,z:0,seed:19,species:'maple',wind:10,heading:-24,leafBreeze:1,windRipple:backlight ? .82 : 0});
const view=treeView(tree,{stream:true,crown:true,lighting});
const weather=windSequence(tree);
scene.add(view.group);
const gust=()=>tree.gust(10);
renderer.domElement.addEventListener('click',gust);

let last;
function draw(ms){
  weather.advance((ms-(last??ms))/1000);
  last=ms;
  lighting.setTime(tree.time);
  view.update(false,{camera});
  renderer.render(scene,camera);
}
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.fov=Math.max(40,2*Math.atan(.3/camera.aspect)*180/Math.PI);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(3840*2160/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight);
}
function dispose(){
  renderer.setAnimationLoop(null);
  renderer.domElement.removeEventListener('click',gust);
  removeEventListener('resize',resize);
  view.dispose();
  for(const tile of tiles)tile.geometry.dispose();
  soil.dispose();
  lighting.dispose();
  renderer.dispose();
}

resize();
await view.ready;
if(window.report && location.search.includes('qa=minimal')){
  draw(0);
  gust();
  for(let i=1;i<=6;i++)draw(i*1000/30);
  const gl=renderer.getContext();
  const jpeg=renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1];
  const stats={count:1,crown:!!view.crown,curved:view.leafGeometry.attributes.curvature.count,leaves:view.leafGeometry.instanceCount,draws:renderer.info.render.calls,
    width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,error:gl.getError()};
  dispose();
  stats.lighting=lighting.settings.lighting;
  stats.windRipple=tree.settings.windRipple;
  stats.detached=view.group.parent===null&&lighting.group.parent===null;
  if(stats.error||!stats.detached||stats.leaves!==42438||!stats.crown||stats.curved!==stats.leaves)throw Error('Package smoke test');
  await window.report({log:JSON.stringify(stats),jpeg,done:true});
}else{
  addEventListener('resize',resize);
  renderer.setAnimationLoop(draw);
  addEventListener('pagehide',e=>{if(!e.persisted)dispose()});
}
