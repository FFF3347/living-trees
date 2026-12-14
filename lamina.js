import * as T from 'three';
import {leafPlate} from './forest/index.js';
import {laminaTrack,profile,fps,frameCount} from './lamina-track.js';

const select=s=>document.querySelector(s);
const canvas=select('canvas'),ctx=canvas.getContext('2d',{alpha:false});
const params=new URLSearchParams(location.search),qa=window.report&&params.get('qa');
const width=qa==='film'?3840:qa?Number(params.get('width')||1920):
  Math.min(3840,Math.max(1280,Math.ceil(Math.min(innerWidth,innerHeight*16/9)*devicePixelRatio/32)*32));
const scale=width/1920;
canvas.width=width;canvas.height=width*9/16;
ctx.scale(scale,scale);

const colors=['#ff7543','#ffce5b'],white='#f5f4ed',grey='#98a29e',mint='#69ffda';
const scene=new T.Scene(),frames=[];
const V=(...a)=>new T.Vector3(...a);
const views=[];
let renderer,plate;

// Lock both projections to the twig. Fit once over the complete take.
function view(x,y,w,h,axis,up,pad){
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,3);
  const right=V().crossVectors(up,axis).normalize();
  up.crossVectors(axis,right).normalize();
  const bounds=new T.Box2(),point=V();
  for(const {blades} of frames)for(const blade of blades){
    for(let k=0;k<36;k+=3){
      point.fromArray(blade.vertices,k);
      bounds.expandByPoint(new T.Vector2(point.dot(right),point.dot(up)));
    }
  }
  const mid=bounds.getCenter(new T.Vector2()),size=bounds.getSize(new T.Vector2());
  const centre=right.multiplyScalar(mid.x).addScaledVector(up,mid.y);
  const unit=Math.max(size.x/w,size.y/h)*pad;
  camera.up.copy(up);
  camera.position.copy(centre).add(axis.normalize());
  camera.lookAt(centre);
  camera.left=-w*unit/2;camera.right=-camera.left;
  camera.top=h*unit/2;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  function project(p){
    const v=p.clone().project(camera);
    return [x+w*(1+v.x)/2,y+h*(1-v.y)/2];
  }
  views.push({x,y,w,h,camera,project,unit,centre,axis});
}

function line(x,y,u,v,stroke,width=1){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
  ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
}
function circle(x,y,r,color,border=0){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
  if(border){ctx.strokeStyle=color;ctx.lineWidth=border;ctx.stroke();}
  else{ctx.fillStyle=color;ctx.fill();}
}
function text(str,x,y,size=22,fill=white,align='left',mono=true){
  ctx.fillStyle=fill;ctx.textAlign=align;
  ctx.font=(mono?'500 ':'400 ')+size+'px '+(mono?'Menlo,Consolas,monospace':'"Helvetica Neue",Arial,sans-serif');
  ctx.fillText(str,x,y);
}
function plus(x,y,size=8){
  line(x-size,y,x+size,y,'#56605b',1.3);line(x,y-size,x,y+size,'#56605b',1.3);
}
function mark(hit,view,side){
  const [x,y]=view.project(hit.point),radius=side?14:22;
  // Two response directions on the profile. Length is a legend, not force.
  if(side) {
    const [u,v]=view.project(hit.point.clone().add(hit.normal));
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x));
    for(let sign=0;sign<2;sign++){
      ctx.rotate(Math.PI);
      for(const [w,color] of [[6,'#000b'],[2.4,mint]]){
        line(radius+6,0,radius+41,0,color,w);
        line(radius+32,-7,radius+41,0,color,w);
        line(radius+32,7,radius+41,0,color,w);
      }
    }
    ctx.restore();
  }
  circle(x,y,radius,'#000c',6);
  circle(x,y,radius,mint,2.6);
  circle(x,y,5,'#061815');circle(x,y,3.3,mint);
  if(!side){
    for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1]]){
      line(x+dx*18,y+dy*18,x+dx*34,y+dy*34,'#000b',5);
      line(x+dx*18,y+dy*18,x+dx*34,y+dy*34,mint,2.4);
    }
  }
}
const angle=(i,j)=>frames[i].blades[j].angle*180/Math.PI;
function section(frame){
  const ref=profile.origin;
  const centre=[1564,440],magnification=2.6;
  const unit=views[1].unit/views[1].camera.zoom/magnification;
  const project=p=>[centre[0]+(p.dot(profile.right)-ref.dot(profile.right))/unit,
    centre[1]-(p.dot(profile.up)-ref.dot(profile.up))/unit];
  const side=views[1], [u,v]=side.project(ref);
  const half=282/magnification,hh=83/magnification;
  for(const k of [-1,1]){
    for(const s of [-1,1]){
      const x=u+k*half,y=v+s*hh;
      line(x,y,x-13*k,y,'#acbeb7',1.6);line(x,y,x,y-10*s,'#acbeb7',1.6);
    }
    line(u+k*half,v+hh+7,centre[0]+k*282,347,'#434e4a',1.2);
  }
  ctx.save();ctx.beginPath();ctx.rect(1282,342,564,184);ctx.clip();
  for(let x=-12;x<=12;x++)for(let y=-4;y<=4;y++){
    ctx.fillStyle='#38433e';ctx.fillRect(centre[0]+x*.005/unit,centre[1]-y*.005/unit,1.7,1.7);
  }
  ctx.lineCap='round';
  for(let j=0;j<2;j++)for(const [a,b] of frame.cut[j]){
    line(...project(a),...project(b),colors[j],4.25);
  }
  if(frame.hit)mark(frame.hit,{project},true);
  ctx.restore();
  ctx.fillStyle='black';ctx.fillRect(1276,284,148,29);
  text('Section ×2.6',1282,305,19,grey);
  if(frame.hit){
    const [cx,cy]=side.project(frame.hit.point);
    circle(cx,cy,9,'#000a',5);circle(cx,cy,9,mint,2.3);
  }
}
function graph(f){
  const x=1338,w=506,zero=795,px=i=>x+w*i/frameCount,py=a=>zero-a*4.95;
  text('Hinge angle',1276,610,32,white,'left',false);
  for(let j=0;j<2;j++){
    const a=angle(f,j),left=1542+j*164;
    circle(left,602,6,colors[j]);
    text((a>=0?'+':'−')+Math.abs(a).toFixed(1)+'°',left+19,611,24,colors[j]);
  }
  for(const a of [20,0,-20]){
    line(x,py(a),x+w,py(a),a===0?'#49504c':'#252d29',1.5);
    text(a+'°',x-17,py(a)+6,17,grey,'right');
  }
  for(let i=0;i<=6;i++){
    const u=px(i*fps);
    line(u,py(25),u,py(-25),'#222926',1.2);
    text(i+(i===6?' s':''),u,995,17,grey,'center');
  }
  for(let i=0;i<frameCount;i++){
    ctx.fillStyle=frames[i].hit?(i>f?'#245c50':mint):'#16231f';
    ctx.fillRect(px(i),946,w/frameCount+.35,6);
  }
  const u=px(f);
  line(u,py(26),u,960,'#e7ece9aa',1.5);
  for(let j=0;j<2;j++){
    for(const [lo,hi,color] of [[0,frameCount-1,colors[j]+'4c'],[0,f,colors[j]]]){
      ctx.beginPath();
      for(let i=lo;i<=hi;i++)ctx.lineTo(px(i),py(angle(i,j)));
      ctx.strokeStyle=color;ctx.lineWidth=2.8;ctx.stroke();
    }
    circle(u,py(angle(f,j)),8,'black');circle(u,py(angle(f,j)),5,colors[j]);
  }
}
function draw(f){
  const {hit,speed}=frames[f];
  plate.display(frames[f].surface,Math.min(1,f/144),scale);
  plate.shade(renderer,V(.18,-.35,.92));
  const {camera,axis,centre}=views[0];
  const turn=.23-.51*T.MathUtils.smoothstep(f,35,323);
  camera.position.copy(axis).applyAxisAngle(V(1,0,0),turn).applyAxisAngle(V(0,0,1),-.35*turn).add(centre);
  camera.lookAt(centre);
  camera.zoom=1.16+.106*T.MathUtils.smoothstep(f,0,155);
  views[0].camera.updateProjectionMatrix();
  views[1].camera.zoom=1.28;
  views[1].camera.updateProjectionMatrix();
  renderer.clear();
  for(const {x,y,w,h,camera} of views){
    renderer.setViewport(x*scale,(1080-y-h)*scale,w*scale,h*scale);
    renderer.render(scene,camera);
  }
  ctx.fillStyle='black';ctx.fillRect(0,0,1920,1080);
  ctx.drawImage(renderer.domElement,0,0,1920,1080);
  line(1214,64,1214,1016,'#303734',1.5);
  line(1276,534,1852,534,'#303734',1.5);
  for(const x of [72,1144])for(const y of [157,919])plus(x,y);
  const phase=f<58?0:f<137?1:2;
  text(['Blade geometry','Vein network','Bending & twist'][phase],70,99,43,white,'left',false);
  if(phase!==2){
    text(['12 control points   /   1,728 triangles','Pigment and transmitted light'][phase],1144,95,22,grey,'right');
  }else{
    text('Blade camber',812,95,22,grey,'right');
    for(let j=0;j<2;j++){
      const x=850+j*162;
      circle(x,87,6,colors[j]);
      text(frames[f].camber[j].toFixed(2)+' mm',x+16,95,23,colors[j]);
    }
  }
  text('Edge view',1276,98,32,white,'left',false);
  section(frames[f]);
  const status=hit?(hit.sliding?'SLIDING CONTACT':'CONTACT'):'SEPARATED';
  circle(1852-status.length*14.5-22,87,6,hit?mint:grey,hit?0:1.8);
  text(status,1852,95,24,hit?mint:grey,'right');
  graph(f);
  const length=.02*views[0].camera.zoom/views[0].unit;
  line(74,991,74+length,991,grey,2);
  for(const x of [74,74+length])line(x,984,x,998,grey,2);
  text('20 mm',92+length,998,19,grey);
  text('RED MAPLE   /   60 Hz',608,998,19,grey,'center');
  text('Wind  '+speed.toFixed(1)+' m/s',1144,998,20,white,'right');
  if(hit)mark(hit,views[0],false);
}

function cleanup(){
  plate?.dispose();renderer?.dispose();
}
async function prepare(){
  renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(canvas.width,canvas.height,false);
  renderer.setClearColor(0,0);renderer.autoClear=false;
  const {study,ids,next,sections}=laminaTrack();
  try {
    plate=leafPlate(study,ids);scene.add(plate.group);
    for(let i=0;i<frameCount;i++){
      frames.push(next());
      if(!qa&&i%12===11){
        select('#status').textContent='Simulating the branch  ·  '+Math.round(100*(i+1)/frameCount)+' %';
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
    }
    sections(frames);
  } finally {study.dispose();}
  view(40,118,1136,850,V(.02,-.88,.58),V(-.84,.35,.60),1.03);
  view(1260,103,610,228,profile.axis.clone(),profile.up.clone(),1.01);
  select('#status').hidden=true;
}

async function capture(){
  if(qa==='film'){
    const {avcCapture}=await import('./tools/avc.js');
    const enc=await avcCapture(canvas,fps,params.has('grove')?84000000:undefined);
    for(let i=0;i<frameCount;i++){draw(i);await enc.frame(i);}
    await enc.finish(frameCount);
  }else{
    for(const f of (params.get('frames')||'0,75,171,221').split(',').map(Number)){
      draw(f);
      await window.report({log:'Frame '+f+' / contact '+!!frames[f].hit,jpeg:canvas.toDataURL('image/jpeg',.99).split(',')[1]});
    }
  }
  cleanup();
  await window.report({done:true});
}

function playback(){
  const seek=select('#seek'),play=select('#play'),slow=select('#slow'),contact=select('#contact');
  select('nav').hidden=false;
  let t=0,prev=performance.now(),playing=true,rate=1,loop=false,current=-1,request,timeout;
  function show(){
    const i=Math.floor(t);
    if(i===current)return;
    current=i;draw(i);seek.value=i;
    select('output').textContent=(i/fps).toFixed(2)+' s';
  }
  function awake(){
    document.body.classList.remove('idle');
    clearTimeout(timeout);
    if(playing)timeout=setTimeout(()=>document.body.classList.add('idle'),1800);
  }
  function setPlay(value){
    prev=performance.now();playing=value;
    play.textContent=playing?'Pause':'Play';awake();
  }
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  function jump(f){
    loop=false;pressed(contact,false);
    t=Math.max(0,Math.min(frameCount-1,f));setPlay(false);show();
  }
  function advance(now){
    if(playing){
      const start=loop?147:0,end=loop?235:frameCount;
      t=start+(t-start+Math.max(0,now-prev)*fps*.001*rate)%(end-start);
      show();
    }
    prev=now;
  }
  function tick(now){
    advance(now);request=requestAnimationFrame(tick);
  }
  play.onclick=canvas.onclick=()=>setPlay(!playing);
  slow.onclick=()=>{rate=rate===1?.25:1;pressed(slow,rate!==1);};
  contact.onclick=()=>{
    loop=!loop;pressed(contact,loop);
    if(loop)t=147;
    rate=loop?.25:1;pressed(slow,loop);
    setPlay(true);show();
  };
  select('#back').onclick=()=>jump(current-1);
  select('#step').onclick=()=>jump(current+1);
  seek.oninput=()=>jump(+seek.value);
  document.addEventListener('pointermove',awake);
  document.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();jump(current+(e.key==='ArrowRight'?1:-1));}
    else if(e.code==='Space'){e.preventDefault();setPlay(!playing);}
    else if(e.key.toLowerCase()==='h')select('nav').hidden=!select('nav').hidden;
  });
  document.addEventListener('visibilitychange',()=>{prev=performance.now();});
  window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(request);cleanup();}});
  show();awake();prev=performance.now();request=requestAnimationFrame(tick);
  return {advanceBy:ms=>advance(prev+ms),stop(){cancelAnimationFrame(request);clearTimeout(timeout);}};
}

try{
  await prepare();
  if(qa==='verify'){
    const {checkViewer}=await import('./tools/lamina-check.js');
    await checkViewer({frames,renderer,plate,canvas,...playback()});
    cleanup();await window.report({done:true});
  }else if(qa)await capture();
  else playback();
}catch(error){
  cleanup();select('#status').hidden=false;
  select('#status').textContent='Playback failed · '+error.message;
  throw error;
}
