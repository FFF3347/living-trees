import {Vector3} from 'three';
import {OrbitControls} from '../lib/OrbitControls.js';
import {species} from 'living-forest';
import {finale} from './site.js';
import {world} from './world.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const canvas=$('world');
const manual=params.has('qa');
const n=Number(params.get('count')||10000);
const init=performance.now();
const w=world(canvas,[100,1000,10000].includes(n)?n:10000);
const {camera,forest,view,surface}=w;
const controls=new OrbitControls(camera,canvas);
controls.enabled=false;controls.maxDistance=295;
controls.minDistance=.16;controls.enableDamping=true;
const start=performance.now();
const keys=new Set(), up=new Vector3(0,1,0);
function inspect(id){
  const tree=forest.trees[id];
  if(!tree.height)return;
  take();
  const r=tree.radius;
  const angle=[-.8,.41,-.8][id];
  const x=tree.x+Math.cos(angle)*4.9*r,z=tree.z+Math.sin(angle)*4.9*r;
  camera.position.set(x,Math.max(.22,surface.heightAt(x,z)+r*1.21),z);
  camera.fov=64;camera.near=.012;camera.updateProjectionMatrix();
  controls.target.set(tree.x,tree.y+r*.45,tree.z);
  controls.update();
}
function move(dt){
  if(keys.size===0)return;
  const speed=dt*(keys.has('ShiftLeft')?21:4.8);
  const ahead=camera.getWorldDirection(new Vector3());
  const right=new Vector3().crossVectors(ahead,up).normalize();
  const held=(...codes)=>Number(codes.some(c=>keys.has(c)));
  const delta=ahead.multiplyScalar(held('KeyW','KeyZ')-held('KeyS'))
    .addScaledVector(right,held('KeyD')-held('KeyA','KeyQ'))
    .addScaledVector(up,held('KeyE')-held('KeyC')).multiplyScalar(speed);
  camera.position.add(delta);
  controls.target.add(delta);
}
let last=start,time=0,flight=true,paused=false,pose,raf,drag,timer;
function size(){
  const ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(2073600/(innerWidth*innerHeight)));
  w.resize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio));
}
function take(){
  if(!flight)return;
  flight=false;
  controls.target.copy(pose.target);
  controls.enabled=true;
  controls.update();
}
function tick(now){
  const dt=Math.max(0,now-last)/1000;
  if(!paused)time+=dt;
  last=now;
  if(!flight){
    move(Math.min(.08,dt));
    controls.update();
    const p=camera.position;
    p.y=Math.max(p.y,.19,(surface.heightAt(p.x,p.z)??0)+.19);
  }
  pose=w.draw(time,flight);
  if(flight&&time>=30)take();
  if(time>5)$('hint').style.opacity=0;
  if(!manual)raf=requestAnimationFrame(tick);
}
function pause(state){paused=state;$('pause').textContent=state?'▶':'Ⅱ'}
function replay(){
  time=0;last=performance.now();pause(false);flight=true;
  controls.enabled=false;
  forest.setYear(100);
  finale(forest.clearGusts());
  $('age').value=100;$('year').textContent='100 yr';
  pose=w.draw(0);
}
function hide(){document.body.classList.toggle('hidden')}
canvas.addEventListener('pointerdown',e=>{
  drag=[e.clientX,e.clientY];take();
},true);
canvas.addEventListener('wheel',take,{capture:true,passive:true});
canvas.addEventListener('click',e=>{
  if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>5)return;
  take();
  const hit=w.cast(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  if(!hit)return;
  const t=hit.tree;
  $('info').textContent=t?species[t.species].name+' · '+t.age+' yr · '+t.height.toFixed(1)+' m':'Wind · 22 m/s';
  pause(false);
  clearTimeout(timer);timer=setTimeout(()=>$('info').textContent='',3000);
});
canvas.addEventListener('dblclick',()=>document.body.classList.remove('hidden'));
$('age').oninput=e=>{
  take();
  const year=Number(e.target.value);forest.setYear(year);$('year').textContent=year+' yr';
};
$('pause').onclick=()=>pause(!paused);
$('play').onclick=replay;$('hide').onclick=hide;
addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.metaKey||e.altKey||e.ctrlKey)return;
  if(/^Key[WASDZQEC]$/.test(e.code)||e.code==='ShiftLeft'){
    keys.add(e.code);
    if(e.code!=='ShiftLeft')take();
  }
  if(/^Digit[123]$/.test(e.code))inspect(Number(e.code.at(-1))-1);
  if(e.code==='KeyH')hide();
  if(e.code==='KeyR')replay();
  if(e.code==='Space'){e.preventDefault();pause(!paused)}
  if(e.code==='Escape')take();
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
addEventListener('resize',size);
addEventListener('pagehide',e=>{
  if(!e.persisted){cancelAnimationFrame(raf);controls.dispose();w.dispose()}
});
if(manual){
  document.body.classList.add('hidden');
  w.resize(1920,1080);
  pose=w.draw(0);
  if(window.report)await window.report({log:'Ready in '+(performance.now()-init)+' ms'});
  if(params.get('qa')==='live'){
    const {interact}=await import('../tools/controls.js');
    await interact(w,controls,tick,start);
  }else{
    const {check}=await import('../tools/measure.js');
    await check(w,params);
  }
}else{
  size();pose=w.draw(0);
  if(/^[123]$/.test(params.get('ground')))inspect(Number(params.get('ground'))-1);
  last=performance.now();raf=requestAnimationFrame(tick);
}
$('load').hidden=true;
