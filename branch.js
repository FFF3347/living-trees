import * as T from 'three';
import {OrbitControls} from './lib/OrbitControls.js';
import {TreeSimulation,windSequence,branchStudy,treeView} from './forest/index.js';
import {studio} from './studio.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const qa=window.report&&params.get('qa');
const tree=new TreeSimulation({wind:10,heading:-24});
for(let k=0;k<138;k++)tree.step();
const weather=windSequence(tree);
const study=branchStudy(tree,572);
const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,preserveDrawingBuffer:qa==='film'||qa==='sample'});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(37,1,.01,120);
const controls=new OrbitControls(camera,renderer.domElement);
controls.minDistance=.08;controls.maxDistance=12;
controls.enableDamping=true;controls.dampingFactor=.12;
const ground=studio(scene,true);
const floor=scene.children.filter(x=>x.isMesh);
const light=scene.children.find(x=>x.isDirectionalLight&&x.castShadow);
const view=treeView(tree,{study});
scene.add(view.group);
const blades=view.contact.blades,source=study.geometry.attributes.sourceId.array;
const edges=[source.indexOf(13805),source.indexOf(13808)];
const dancers=[source.indexOf(14200),source.indexOf(14205)];
let closeIds=edges;
const pair={a:edges[0],b:edges[1]};
const focus=new T.Vector3(),oldFocus=new T.Vector3(),eye=new T.Vector3(),delta=new T.Vector3();
let shot='wide',split=false,paused=false,last=0,elapsed=0,measured=-100,manual=false;
let width,height,slow=false;
function size(){
  const density=Math.min(devicePixelRatio,Math.sqrt(3840*2160/(innerWidth*innerHeight)));
  width=qa?Number(params.get('width')||1920):Math.floor(innerWidth*density);
  height=qa?Math.round(width*9/16):Math.floor(innerHeight*density);
  renderer.setSize(width,height,false);
  camera.aspect=width/(split?2:1)/height;
  camera.updateProjectionMatrix();
}
function track(){
  // Use the attachment geometry as a common reference for both solutions.
  // The camera never follows the relative deflection at the contact.
  const f=view.focus;
  if(shot==='wide'){
    const base=tree.nodes[1969].parent.end;
    focus.copy(tree.nodes[1974].end).lerp(base,.19);
  }else{
    focus.set(0,0,0);
    for(const id of closeIds){
      const b=blades[id];
      focus.add(b.origin).addScaledVector(b.d,b.L*(shot==='dance'?.373:.34));
    }
    focus.multiplyScalar(.5);
    if(shot==='side')focus.addScaledVector(f.out,.024);
  }
}
function frame(name){
  shot=name;manual=false;
  for(const mesh of floor)mesh.visible=shot==='wide';
  closeIds=shot==='dance'?dancers:edges;
  [pair.a,pair.b]=closeIds;
  track();
  oldFocus.copy(focus);
  const dist=shot==='wide'?3.74:shot==='side'?.238:shot==='dance'?.267:.565;
  const scale=Math.max(1,(shot==='side'?.90:shot==='dance'?1.56:.82)/camera.aspect);
  if(shot==='wide')eye.set(.32,-.78,1);
  else if(shot==='dance')eye.set(.15,-.55,-1);
  else if(shot==='side')eye.set(-.46,.13,1);
  else eye.set(.14,-1,.37);
  camera.position.copy(focus).addScaledVector(eye.normalize(),dist*scale);
  controls.target.copy(focus);
  controls.update();
  const r=shot==='wide'?1.63:.46;
  Object.assign(light.shadow.camera,{left:-r,right:r,bottom:-r,top:r});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=shot==='wide'?.003:.0005;
  for(const id of ['wide','pair','side','dance'])$(id).setAttribute('aria-pressed',id===shot);
  measured=-100;
}
function compare(flag){
  split=flag;
  $('compare').setAttribute('aria-pressed',flag);
  $('ui').classList.toggle('compare',flag);
  size();frame(shot);
}
function step(){
  weather.advance(1/60);
  view.update();
}
function draw(time,previewLeft){
  const solo=shot==='dance';
  // Follow the filmed arc in the live study until the viewer grabs the camera.
  if(solo&&!manual&&!split&&!Number.isFinite(time))time=Math.max(0,weather.time-1/60);
  const movie=Number.isFinite(time);
  track();
  delta.subVectors(focus,oldFocus);
  oldFocus.copy(focus);
  camera.position.add(delta);controls.target.add(delta);
  if(movie){
    const ease=(a,b)=>{const x=Math.max(0,Math.min(1,(time-a)/(b-a)));return x*x*(3-2*x);};
    let radius;
    if(solo){
      const arc=ease(.45,4.3)*(1-ease(6.1,10.9));
      radius=(.183+.086*arc)*Math.max(1,1.56/camera.aspect);
      eye.set(.04-.35*arc,-.02-1.21*arc,-1+.13*arc).normalize();
    }else{
      // Both halves use the same lens and target as the 1.4.0 film.
      const turn=ease(1.6,4.35)*(1-ease(5.1,7.8));
      const widen=ease(1.48,3.03)*(1-ease(6.55,8.25));
      radius=.257+.254*widen;
      eye.set(-.46+.60*turn,.13-1.13*turn,.99-.62*turn).normalize();
    }
    camera.position.copy(focus).addScaledVector(eye,radius);
    controls.target.copy(focus);
  }
  controls.update();
  light.position.copy(focus).add(eye.set(-9,16,6));
  light.target.position.copy(focus);
  light.target.updateMatrixWorld();
  ground(camera,tree);
  view.display({isolate:shot==='wide'?null:pair,macro:shot==='wide'?.39:solo?.34:.93});
  function render(mode,x,w){
    if(study.mode!==mode)study.select(mode);
    if(mode==='disk'&&previewLeft)previewLeft();
    renderer.setViewport(x,0,w,height);
    renderer.setScissor(x,0,w,height);
    renderer.render(scene,camera);
  }
  renderer.setScissorTest(split);
  const left=Math.floor(width/2);
  if(split)render('disk',0,left);
  render('surface',split?left:0,split?width-left:width);
  if(movie&&split){
    renderer.setScissor(left-1,0,2,height);
    renderer.setClearColor(0xbab7ae);renderer.clearColor();
    renderer.setScissorTest(false);
  }
  if(!qa||qa==='live')$('wind').textContent=tree.speed.toFixed(1)+' m/s';
  if(split&&!qa&&(tree.time-measured>(shot==='wide'?.45:.05)||paused&&measured!==tree.time)){
    measured=tree.time;
    if(shot==='wide'){
      $('countA').textContent=study.audit('disk').hits+' crossing pairs';
      $('countB').textContent=study.audit('surface').hits+' crossing pairs';
    }else{
      for(const [name,id] of [['disk','countA'],['surface','countB']]){
        const hits=study.audit(name,true,closeIds).pairs;
        $(id).textContent=hits.has(pair.b*1e6+pair.a)?'Intersecting':
          name==='surface'&&study.hasContact(pair.a,pair.b)?'Touching':'Separated';
      }
    }
  }
}
function pause(flag){
  paused=flag;
  $('pause').textContent=flag?'▶':'Ⅱ';
  $('pause').setAttribute('aria-label',flag?'Play':'Pause');
}
function slowMotion(flag){
  slow=flag;
  $('slow').setAttribute('aria-pressed',slow);
}
function animate(now){
  // Slow the clock, keeping the contact step and the weather identical.
  if(!paused&&last)elapsed+=Math.min(.05,(now-last)*.001)*(slow?.25:1);
  last=now;
  while(elapsed>=1/60){step();elapsed-=1/60;}
  draw();
}
function resize(){size();if(!manual)frame(shot);}
function dispose(){
  renderer.setAnimationLoop(null);
  controls.dispose();
  removeEventListener('resize',resize);
  removeEventListener('keydown',keyDown);
  view.dispose();
  scene.traverse(x=>{x.geometry?.dispose();x.material?.dispose();x.shadow?.dispose();});
  renderer.dispose();
}
controls.addEventListener('start',()=>manual=true);
addEventListener('resize',resize);
for(const name of ['wide','pair','side','dance'])$(name).onclick=()=>frame(name);
$('compare').onclick=()=>compare(!split);
$('pause').onclick=()=>pause(!paused);
$('slow').onclick=()=>slowMotion(!slow);
$('gust').onclick=()=>{tree.gust(18);pause(false);};
function keyDown(e){
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if(e.code==='KeyH')$('ui').classList.toggle('hidden');
  if(e.code==='Period'){e.preventDefault();pause(true);elapsed=0;step();draw();return;}
  const id={Space:'pause',KeyS:'slow',KeyG:'gust',Digit1:'wide',Digit2:'pair',Digit3:'side',Digit4:'dance',KeyC:'compare'}[e.code];
  if(id){e.preventDefault();$(id).click();}
}
addEventListener('keydown',keyDown);
size();
slowMotion(params.has('slow'));
compare(params.has('compare'));
frame(['pair','side','dance'].includes(params.get('shot'))?params.get('shot'):'wide');
draw();$('busy').hidden=true;
addEventListener('pagehide',e=>{if(!e.persisted)dispose();});
if(qa){
  import('./tools/branch-check.js').then(({check})=>check({qa,params,study,step,draw,renderer,tree,controls,frame,compare,dispose,camera,animate}));
}else renderer.setAnimationLoop(animate);
