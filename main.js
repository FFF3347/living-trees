import * as T from 'three';
import {OrbitControls} from './lib/OrbitControls.js';
import {TreeSimulation,species} from './lib/tree.js';
import {treeView} from './canopy.js';
import {studio} from './studio.js';
import {testMass} from './apparatus.js';
import {film} from './film.js';
import {film as variations} from './variations.js';
import {film as studyFilm} from './study-film.js';
import {film as contactFilm} from './contact-film.js';
import {closeUpLens} from './lens.js';
import {snapshot} from './lib/snapshot.js';

const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
function main(){
  const filming=params.get('film')==='1';
  const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,alpha:false,preserveDrawingBuffer:filming,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(39,1,.022,350);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  controls.dampingFactor=.12;
  controls.maxPolarAngle=Math.PI*.54;
  controls.minDistance=.65;
  controls.maxDistance=26;
  controls.autoRotateSpeed=.6;
  const terrain=studio(scene,!filming&&innerWidth<680);
  const rig=testMass();
  scene.add(rig.group);
  if(filming){
    const capture=params.has('study')?studyFilm:params.has('contactsfilm')?contactFilm:params.has('variations')?variations:film;
    capture({scene,camera,renderer,terrain,rig,params});
    return;
  }
  let auditWorker=null;
  let sim,view,stress=params.get('mode')==='stress',running=true;
  let inspection=null,lens,pair=null,original=params.get('pair')==='original';
  let wire=params.get('mode')==='wire', outline=params.has('outline'), contacts=params.has('contacts');
  const narrow=()=>innerWidth<=785;
  const panelVisible=()=>narrow()?$('panel').classList.contains('visible'):!document.body.classList.contains('compact');
  function togglePanel(force) {
    const visible=force??!panelVisible();
    document.body.classList.toggle('compact',!narrow()&&!visible);
    $('panel').classList.toggle('visible',narrow()&&visible);
    $('menu').setAttribute('aria-expanded',visible);
    $('menu').textContent=visible?'−':'Controls';
    resize();
  }
  let seed=Number(params.get('seed')||19)||19;
  const history=[], chart=$('chart').getContext('2d');
  const rows=[
    ['wind','Wind speed',0,24,.1,' m/s',1],
    ['turbulence','Turbulence',0,1,.01,'%',0,100],
    ['modulus','Wood stiffness',1,20,.1,' GPa',1],
    ['damping','Damping ratio',.02,1,.01,'%',0,100],
    ['age','Growth',.1,1,.01,'%',0,100],
    ['heading','Wind bearing',-180,180,1,'°',0],
    ['gravity','Gravity',0,19.62,.01,' m/s²',2],
    ['foliage','Leaf area',0,1.5,.01,'%',0,100],
    ['payload','Test mass',0,10,.5,' kg',1]
  ];
  function sliders() {
    for(const [k,name,min,max,step,unit,digits,mult=1] of rows){
      const v=sim.settings[k];
      $(k).value=v;
      $(k+'Value').textContent=(v*mult).toFixed(digits)+unit;
      $(k).style.setProperty('--p',((v-min)/(max-min)*100)+'%');
    }
  }
  for(const [k,name,min,max,step] of rows) {
    const div=document.createElement('div');
    div.className='row';
    div.innerHTML='<label for="'+k+'">'+name+'<output id="'+k+'Value" for="'+k+'"></output></label><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="'+k+'">';
    $(['age','wind'].includes(k)?'controls':'loads').append(div);
    $(k).oninput=()=>{
      sim.configure({[k]:Number($(k).value)});
      if(k==='age'||k==='payload'){
        sim.contacts.solveBall(sim,1/120);
        if(inspection&&sim.settings.age<.97)frame();
      }
      if(k==='foliage'&&inspection&&sim.settings.foliage===0)frame();
      sim.evaluate();
      sliders();
      view.update(stress);
      refresh(false);
    };
  }
  function resize() {
    const w=innerWidth,h=innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=w/h<.8?68:39;
    camera.setViewOffset(w,h,narrow()||!panelVisible()?0:87,0,w,h);
    camera.updateProjectionMatrix();
  }
  function inspect(mode) {
    inspection=mode;
    controls.enabled=mode!=='leaf'&&mode!=='pair';
    if(mode!=='pair')pair=null;
    $('pair').setAttribute('aria-pressed',mode==='pair');
    $('pair').textContent=mode==='pair'?'Whole tree':'Inspect leaf contacts ↗';
    $('probe').hidden=!contacts&&!pair||stress;
    document.body.classList.toggle('inset',!!mode);
    $('macro').setAttribute('aria-pressed',mode==='leaf');
    $('macro').textContent=mode==='leaf'?'Whole tree':'Leaf detail';
    if(mode){
      camera.fov=39;
      camera.updateProjectionMatrix();
      controls.autoRotate=false;
      $('orbit').setAttribute('aria-pressed',false);
      if($('panel').classList.contains('visible'))$('menu').click();
    }
    camera.up.set(0,1,0);
    if(view)styleView();
  }
  function frame() {
    inspect(null);
    camera.fov=innerWidth/innerHeight<.8?68:39;
    camera.updateProjectionMatrix();
    const w=innerWidth,h=innerHeight;
    const aspect=(w-(narrow()?0:224))/h;
    const scale=sim.settings.age;
    const size=Math.max(1.8,sim.profile.height*1.20,sim.profile.spread*2.6/aspect)*(.34+.66*scale);
    const d=Math.min(25.5,size*(camera.fov>40?.89:1.96));
    const y=sim.profile.height*.605*(.12+.88*scale);
    controls.target.set(0,y,0);
    camera.position.set(.19*d,y+d*(params.get('view')==='level'?-.09:.23),d*.98);
    controls.update();
  }
  function refresh(record=true) {
    $('strike').textContent=sim.contacts.active&&sim.contacts.impact>0?'Contact':'Swing mass';
    $('macro').disabled=!view.focus;
    $('pair').disabled=!view.contact.best&&!pair;
    $('paircount').textContent=view.contact.pairs.toLocaleString('en-US');
    $('separated').textContent=view.contact.separated.toLocaleString('en-US');
    $('adjusted').textContent=view.contact.corrected.toLocaleString('en-US');
    $('theta').textContent=(view.contact.maxAngle*180/Math.PI).toFixed(1)+'°';
    $('rotation').hidden=!pair;
    $('inspector').hidden=!pair;
    $('edgeState').textContent=pair?.overlap?'Surface crossing':'Pair surfaces clear';
    if(pair){
      for(const [id,k] of [['first',pair.a],['second',pair.b]]){
        const b=view.contact.blades[k];
        const angle=(b.angle-b.base)*180/Math.PI;
        $(id).textContent=(id==='first'?'A ':'B ')+(angle>=0?'+':'')+angle.toFixed(1)+'°';
      }
    }
    $('height').textContent=sim.height.toFixed(2)+' m';
    $('count').textContent=(stress?sim.segmentCount:sim.leaves).toLocaleString('en-US');
    $('count').nextSibling.textContent=stress?'SEGMENTS':'LEAVES';
    $('speed').textContent=sim.speed.toFixed(1)+' m/s';
    const value=sim.baseStress/1e6;
    $('root').textContent=value.toFixed(2)+' MPa';
    if(record){history.push(value); if(history.length>145)history.shift();}
    chart.clearRect(0,0,500,95);
    chart.strokeStyle='#243d3022';
    chart.lineWidth=1;
    chart.beginPath();
    for(let i=1;i<=4;i++){
      chart.moveTo(0,i*22);chart.lineTo(500,i*22);
    }
    chart.stroke();
    const scale=78/Math.max(4,...history);
    chart.beginPath();
    history.forEach((x,i)=>chart.lineTo(499+(i-history.length+1)*3.45,88-scale*x));
    chart.strokeStyle='#2c7258';chart.lineWidth=2.7;chart.stroke();
    chart.fillStyle='#2c7258';chart.beginPath();chart.arc(495,88-value*scale,4.3,0,Math.PI*2);chart.fill();
  }
  function styleView(){
    view.display({wire:wire&&!stress,outline,contacts:contacts&&!stress,isolate:pair,macro:inspection==='leaf'});
    $('contacts').setAttribute('aria-pressed',contacts);
    $('outline').setAttribute('aria-pressed',outline);
    $('outline').disabled=wire||stress;
    $('probe').hidden=stress||(!contacts&&!pair);
  }
  function mode(state){
    if(state&&(inspection==='leaf'||inspection==='pair'))frame();
    stress=state;
    $('natural').setAttribute('aria-pressed',!state&&!wire);
    $('wire').setAttribute('aria-pressed',wire&&!state);
    styleView();
    $('stress').setAttribute('aria-pressed',state);
    $('legend').hidden=!state;
    view.update(stress);
    refresh(false);
  }
  function build(kind,settings={}) {
    auditWorker?.terminate();
    $('auditReport').hidden=true;
    $('audit').disabled=false;
    $('audit').textContent='Check surfaces';
    view?.dispose();
    pair=null;
    sim=new TreeSimulation({species:kind,seed,...settings});
    history.length=0;
    // Prime the plot with the actual settling response, one sample per 50 ms.
    for(let i=0;i<138;i++) {
      sim.step();
      if(i%3===2)history.push(sim.baseStress/1e6);
    }
    view=treeView(sim,{stream:true});
    // Use straight alpha testing for direct presentation in WebKit.
    // Alpha-to-coverage on an opaque composited canvas can tint silhouettes.
    view.group.children[1].material.alphaToCoverage=false;
    scene.add(view.group);
    $('species').value=kind;
    $('latin').textContent=sim.profile.latin;
    mode(stress);
    sliders();frame();
  }
  function play(v){
    running=v;
    $('status').textContent=running?'LIVE':'PAUSED';
    $('pause').setAttribute('aria-label',running?'Pause':'Play');
    $('pause').textContent=running?'Ⅱ':'▶';
  }
  for(const [k,s] of Object.entries(species)) $('species').add(new Option(s.name,k));
  $('species').onchange=()=>build($('species').value,{...sim.settings,modulus:species[$('species').value].E});
  $('natural').onclick=()=>{wire=false;mode(false);};
  $('wire').onclick=()=>{wire=true;mode(false);};
  $('stress').onclick=()=>{wire=false;mode(true);};
  $('contacts').onclick=()=>{contacts=!contacts;mode(false);};
  $('outline').onclick=()=>{outline=!outline;styleView();};
  $('pause').onclick=()=>play(!running);
  $('orbit').onclick=()=>{
    if(inspection==='leaf'||inspection==='pair')frame();
    controls.autoRotate=!controls.autoRotate;
    $('orbit').setAttribute('aria-pressed',controls.autoRotate);
  };
  $('frame').onclick=frame;
  $('gust').onclick=()=>{play(true);sim.gust();};
  $('macro').onclick=()=>{
    if(inspection==='leaf'){frame();return;}
    if(!view.focus)return;
    if(sim.settings.age<.97||sim.settings.foliage===0){
      sim.configure({age:1,foliage:1});
      sliders();
    }
    mode(false);
    inspect('leaf');
    lens??=closeUpLens(renderer,Math.min(1920,renderer.domElement.width),Math.min(1200,renderer.domElement.height));
  };
  $('pair').onclick=()=>{
    if(pair){frame();return;}
    if(!view.contact.best)return;
    mode(false);
    pair=sim.species==='maple'&&sim.seed===19&&sim.settings.age>.99
      ?(original?{a:28259,b:28258}:{a:37905,b:37900}):{...view.contact.best};
    const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
    $('nextPair').hidden=sim.species!=='maple'||sim.seed!==19;
    $('nextPair').textContent=original?'Second pair':'Original pair';
    pair.edge=params.get('view')==='edge';
    pair.tilt=pair.edge?1:0;
    $('edge').textContent=pair.edge?'Front view':'Side view';
    pair.direction=a.n.clone().addScaledVector(b.n,Math.sign(a.n.dot(b.n))).normalize();
    if(pair.direction.z<0)pair.direction.negate();
    inspect('pair');refresh(false);
  };
  $('nextPair').onclick=()=>{
    const inclined=pair?.edge;
    original=!original;
    frame();
    $('pair').click();
    if(pair&&pair.edge!==inclined)$('edge').click();
  };
  $('edge').onclick=()=>{
    if(!pair)return;
    pair.edge=!pair.edge;
    $('edge').textContent=pair.edge?'Front view':'Side view';
  };
  $('strike').onclick=()=>{
    play(true);
    inspect('mass');
    if(!sim.contacts.active) {
      sim.configure({age:1,payload:sim.settings.payload||2.5});
      sim.step();
      sliders();
    }
    const c=sim.contacts;
    c.reset();
    c.strike();
    const direction=c.anchor.clone().setY(0).normalize();
    controls.target.copy(c.anchor).addScaledVector(direction,-.20);
    controls.target.y-=.40;
    const d=Math.max(2.5,3.5*innerHeight/innerWidth);
    camera.position.copy(controls.target).add(new T.Vector3(direction.z*d,.13,-direction.x*d));
    controls.update();
  };
  $('reset').onclick=()=>{
    seed=19;
    controls.autoRotate=false;
    $('orbit').setAttribute('aria-pressed','false');
    stress=outline=wire=contacts=false;
    build(sim.species);play(true);
  };
  $('seed').onclick=()=>{seed=(seed+1)|0;build(sim.species,sim.settings);};
  $('audit').onclick=()=>{
    auditWorker?.terminate();
    const frame=snapshot(sim,view.leafGeometry);
    const report=$('auditReport');
    report.hidden=false;
    $('audit').disabled=true;
    $('audit').textContent='Checking…';
    report.textContent='Canopy at '+frame.time.toFixed(2)+' s';
    const finish=()=>{
      auditWorker?.terminate();
      auditWorker=null;
      $('audit').disabled=false;
      $('audit').textContent='Check surfaces again';
    };
    try {
      auditWorker=new Worker(new URL('./lib/check-worker.js',import.meta.url),{type:'module'});
      auditWorker.onmessage=({data})=>{
        const locale=n=>n.toLocaleString('en-US');
        report.innerHTML='<span>Snapshot · '+data.time.toFixed(2)+' s</span>'+
          locale(data.metrics.hits)+' leaf pairs cross<br>'+
          locale(data.metrics.touched)+' blades involved<br>'+
          locale(data.wood.contacts)+' stalk–wood hits';
        finish();
      };
      auditWorker.onerror=()=>{report.textContent='Surface worker unavailable.';finish();};
      auditWorker.postMessage(frame);
    }catch{report.textContent='Surface worker unavailable.';finish();}
  };
  $('info').onclick=()=>{
    $('segments').textContent=sim.profile.name+' · Seed '+seed+' · '+sim.branches.length.toLocaleString('en-US')+' branches · '+sim.segmentCount.toLocaleString('en-US')+' active segments';
    $('notes').showModal();
  };
  $('menu').onclick=()=>togglePanel();
  $('scene').addEventListener('pointerdown',()=>{if($('panel').classList.contains('visible'))$('menu').click();});
  addEventListener('keydown',e=>{
    if(e.code==='KeyH'&&!$('notes').open)togglePanel();
    if(e.code==='Space' && e.target===document.body && !$('notes').open){e.preventDefault();play(!running);}
  });
  addEventListener('resize',()=>{togglePanel(!narrow());frame();});
  togglePanel(!narrow());
  const initial={};
  for(const [name,,min,max] of rows){
    const v=Number(params.get(name));
    if(params.has(name)&&Number.isFinite(v))initial[name]=Math.max(min,Math.min(max,v));
  }
  build(Object.hasOwn(species,params.get('species'))?params.get('species'):'maple',initial);
  if(params.has('gust'))sim.gust();
  if(params.has('audit'))$('audit').click();
  if(params.get('demo')==='leaf')$('macro').click();
  if(params.get('demo')==='pair')$('pair').click();
  if(params.get('demo')==='contact'){
    $('strike').click();
    for(let i=0;i<16;i++)sim.step();
    refresh();
  }
  const target=new T.Vector3(),dir=new T.Vector3(),side=new T.Vector3();
  let last=performance.now(), prev=sim.time;
  function paint(now){
    const dt=Math.min(.085,(now-last)/1000);
    last=now;
    if(running){
      sim.advance(dt);
      view.update(stress);
      if(sim.time-prev>=.049||prev>sim.time){refresh();prev=sim.time;}
    }
    if(inspection==='pair'&&pair){
      const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
      target.copy(a.origin).lerp(b.origin,.5).lerp(a.p,.36).lerp(b.p,.31);
      const distance=Math.max(.59,(a.L+b.L)*1.78)*Math.max(1,.86*innerHeight/innerWidth);
      camera.up.copy(a.d).add(b.d).normalize();
      pair.tilt+=(Number(pair.edge)-pair.tilt)*(1-Math.exp(-dt*9));
      dir.copy(pair.direction).applyAxisAngle(camera.up,pair.tilt*1.22);
      camera.position.copy(target).addScaledVector(dir,distance);
      if(Math.abs(pair.direction.dot(camera.up))>.82)camera.up.set(0,1,0);
      camera.lookAt(target);
      rig.group.visible=false;
      terrain(camera,sim);
      renderer.render(scene,camera);
    } else if(inspection==='leaf') {
      const f=view.focus,n=f.segment;
      target.copy(f.base).addScaledVector(f.out,.56+(f.extension||0)).applyQuaternion(n.frame).add(n.end);
      dir.copy(f.normal).applyQuaternion(n.frame);
      side.copy(f.across).applyQuaternion(n.frame).normalize();
      const d=Math.max(.5,.42*innerHeight/innerWidth);
      camera.position.copy(target).addScaledVector(dir,d).addScaledVector(side,.045);
      camera.up.copy(f.out).applyQuaternion(n.frame).normalize();
      camera.lookAt(target);
      terrain(camera,sim);
      rig.update(sim,camera);
      lens(scene,camera,camera.position.distanceTo(target),4.1);
    } else {
      controls.update(dt);
      terrain(camera,sim);
      rig.update(sim,camera);
      renderer.render(scene,camera);
    }
    requestAnimationFrame(paint);
  }
  paint(last);
}
try{main();}catch(e){
  $('error').hidden=false;
  $('error').textContent='Living Trees needs WebGL 2. '+e.message;
  console.error(e);
}
