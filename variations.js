import * as T from 'three';
import {TreeSimulation,clamp} from './lib/tree.js';
import {treeView} from './canopy.js';
import {closeUpLens} from './lens.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const s=(t,lo,hi)=>{const x=clamp((t-lo)/(hi-lo),0,1);return x*x*(3-2*x);};
const W=1920,H=1080;

export function film({scene,camera,renderer,terrain,rig,params}){
  document.documentElement.classList.add('filming');
  camera.aspect=W/H;
  camera.near=.022;
  camera.fov=36;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);
  renderer.setSize(W,H,false);
  const lens=closeUpLens(renderer,W,H);
  const output=document.createElement('canvas');
  output.id='film';
  output.width=W;output.height=H;
  document.body.append(output);
  const c=output.getContext('2d',{alpha:false});
  let sim,view,frame=-1,focal,pair;
  function init(){
    view?.dispose();
    sim=new TreeSimulation({seed:19,wind:.25,age:.10,foliage:0});
    view=treeView(sim);
    scene.add(view.group);
    frame=-1;
    focal=1;
    pair=null;
  }
  const stressHistory=[];
  function solve(f){
    const t=f/30;
    const age=.1+.9*s(t,-.41,2.04);
    const foliage=.04*s(t,1.6,2.1)+.96*s(t,2.07,4.73);
    const wind=.35+1.15*s(t,2,4.8)+12.5*s(t,5.2,7.55)-10.5*s(t,8.14,9.94)
                      +5.2*s(t,10.33,12.73)-4.8*s(t,15.35,17.63)
                      +11.6*s(t,18.17,20.34)-11.1*s(t,21.41,23.65)+2.3*s(t,26.67,28.5);
    const heading=-12+137*s(t,9.21,12.86)-125*s(t,13.24,15.61);
    sim.configure({age,foliage,wind,heading,turbulence:.22});
    if(f===705)sim.gust(15);
    sim.step(1/30);
    stressHistory[f]=sim.baseStress/1e6;
    if(f===390){
      view.update();
      // The seed-19 pair selected by tests/pair-search.js shares a twig and
      // repeatedly intersects before projection. Both corrections remain live.
      pair={a:37905,b:37900};
      if(pair){
        const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
        const n=a.n.clone().addScaledVector(b.n,Math.sign(a.n.dot(b.n))).normalize();
        if(n.z<0)n.negate();
        pair.direction=n;
        pair.distance=clamp((a.L+b.L)*1.78,.61,.85);
      }
    }
  }
  function cameraAt(t) {
    const target=V();
    camera.up.set(0,1,0);
    if(t<9) {
      const g=s(t,-.41,2.04);
      const D=4.25+16.7*g-1.15*s(t,1.94,5.86)+.42*s(t,5.86,9);
      const a=-.61+1.04*s(t,-.42,9);
      target.set(0,.31+.493*sim.height,0);
      camera.position.set(D*Math.sin(a),target.y+1.43+1.25*g,D*Math.cos(a));
    }else if(t<13){
      const f=view.focus,n=f.segment;
      target.copy(f.base).addScaledVector(f.out,.53+(f.extension||0)).applyQuaternion(n.frame).add(n.end);
      const d=.75-.4*s(t,8.85,12.8);
      const side=f.across.clone().applyQuaternion(n.frame);
      const front=f.normal.clone().applyQuaternion(n.frame);
      camera.position.copy(target).addScaledVector(front,d).addScaledVector(side,.132-.164*s(t,9,13));
      camera.up.copy(f.out).applyQuaternion(n.frame).normalize();
    }else if(t<17.8&&pair){
      const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
      target.copy(a.origin).lerp(b.origin,.5).lerp(a.p,.39).lerp(b.p,.31);
      const f=s(t,13,17.8),d=pair.distance;
      const orbit=a.d.clone().add(b.d).normalize();
      const normal=pair.direction.clone().applyAxisAngle(orbit,-.14+1.3*f);
      camera.position.copy(target).addScaledVector(normal,d*(.79-.2*s(t,13.5,16.81)));
      camera.up.copy(a.d).add(b.d).normalize();
      if(Math.abs(normal.dot(camera.up))>.82)camera.up.set(0,1,0);
    }else{
      const end=s(t,26.3,30),angle=-.33+.62*s(t,17.8,26.3)+.58*end;
      const D=20.6-.6*s(t,20,24.5)-.1*end;
      target.set(0,.26+.49*sim.height,0);
      camera.position.set(Math.sin(angle)*D,target.y+2.97,Math.cos(angle)*D);
    }
    camera.lookAt(target);
    focal=camera.position.distanceTo(target);
  }
  const shots=[
    [0,'01    /    SEED 19','Growth'],
    [2,'02    /    FOLIAGE','Leaf area'],
    [5.2,'03    /    WIND LOAD','Wind speed'],
    [9,'04    /    LEAF DETAIL','Wind direction'],
    [13,'05    /    PETIOLE RESPONSE','Leaf contact'],
    [17.8,'06    /    LOAD PATH','Bending stress'],
    [23.5,'07    /    TRANSIENT LOAD','Wind gust'],
    [26.3,'08    /    ACER RUBRUM','Living Trees']
  ];
  function annotation(){
    const leaves=view.contact.blades;
    const a=leaves[pair.a],b=leaves[pair.b];
    const project=p=>{const q=p.clone().project(camera);return [(q.x+1)*W/2,(1-q.y)*H/2];};
    c.save();
    for(const [blade,color,label] of [[a,'#e6471a','A'],[b,'#046557','B']]){
      const [px,py]=project(blade.p);
      const [ox,oy]=project(blade.origin);
      const [tx,ty]=project(blade.p.clone().addScaledVector(blade.n,.062));
      c.strokeStyle=color;
      c.fillStyle=color;
      c.lineWidth=3;
      c.beginPath();c.arc(ox,oy,6,0,Math.PI*2);c.stroke();
      c.setLineDash([6,6]);c.beginPath();c.moveTo(ox,oy);c.lineTo(px,py);c.stroke();
      c.setLineDash([]);
      c.beginPath();c.arc(px,py,7,0,Math.PI*2);c.fill();
      c.beginPath();c.moveTo(px,py);c.lineTo(tx,ty);c.stroke();
      c.beginPath();c.arc(tx,ty,4,0,Math.PI*2);c.fill();
      const lx=blade===a?150:W-150;
      const ly=H*.43+(blade===a?-68:70);
      c.font='500 20px Menlo,monospace';
      c.textAlign=lx<W/2?'left':'right';
      const response=(blade.angle-blade.base)*180/Math.PI;
      c.fillText(label+'   '+(response>=0?'+':'')+response.toFixed(1)+'°',lx,ly);
      c.globalAlpha=.68;
      c.lineWidth=1.25;
      c.beginPath();c.moveTo(lx,ly+13);c.lineTo(lx+(lx<W/2?156:-156),ly+13);c.lineTo(px,py);c.stroke();
      c.globalAlpha=1;
    }
    c.restore();
  }
  function overlay(t){
    const i=shots.filter(a=>a[0]<=t).length-1;
    const [at,tag,label]=shots[i], end=shots[i+1]?.[0]||30;
    const {age,foliage,heading,wind}=sim.settings;
    c.save();
    if(i===4&&pair)annotation();
    const g=c.createLinearGradient(0,800,0,H);
    g.addColorStop(0,'rgba(237,236,232,0)');
    g.addColorStop(.67,'rgba(237,236,232,.92)');
    g.addColorStop(1,'rgba(237,236,232,1)');
    if(i===3||i===4){c.fillStyle=g;c.fillRect(0,800,W,280);}
    c.globalAlpha=s(t,at,at+.2)*(1-s(t,end-.19,end));
    c.fillStyle='#436358';c.font='500 19px Menlo,monospace';c.fillText(tag,76,935);
    c.fillStyle='#1e2d28';c.font='normal 55px Georgia,serif';c.fillText(label,74,1004);
    const pct=x=>Math.round(100*x)+'%', speed=x=>x.toFixed(1)+' m/s';
    const stress=i===5||i===6;
    const val=[age,foliage,wind/16,(heading+180)/360,wind/16,wind/16,sim.speed/24,foliage][i];
    const value=[pct(age),pct(foliage),speed(wind),Math.round(heading)+'°',speed(wind),speed(wind),speed(sim.speed),pct(foliage)][i];
    const sub=[sim.segmentCount.toLocaleString('en-US')+' spans',sim.leaves.toLocaleString('en-US')+' leaves','Wind setting','Bearing','Wind setting','Wind setting','Local speed','Leaf area'][i];
    c.font='500 21px Menlo,monospace';c.fillStyle='#3b5148';
    const left=W-482,right=W-79;
    c.fillText(sub,left,951);
    c.font='500 28px Menlo,monospace';c.textAlign='right';c.fillStyle='#163b31';c.fillText(value,right,951);
    function line(x,y,X,Y,colour,w=2){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=colour;c.lineWidth=w;c.stroke();}
    line(left,985,right,985,'#b6c0b9',3);
    for(let k=0;k<=20;k++){const x=left+(right-left)*k/20;line(x,995,x,k%5?1000:1006,'#76837c',1);}
    const u=left+(right-left)*clamp(val,0,1);
    line(left,985,u,985,'#167d66',5);
    c.beginPath();c.arc(u,985,9,0,2*Math.PI);c.fillStyle='#125b49';c.fill();
    if(stress){
      const ramp=c.createLinearGradient(76,0,409,0);
      for(const [p,col] of [[0,'#234eff'],[.34,'#38ffdb'],[.62,'#ffe33a'],[1,'#ff351c']])ramp.addColorStop(p,col);
      c.fillStyle=ramp;c.fillRect(78,854,331,7);
      c.fillStyle='#253933';c.font='18px Menlo,monospace';c.fillText('20+ MPa',409,839);
      c.textAlign='left';c.fillText('0',76,839);
      const h=stressHistory.slice(Math.max(0,frame-149),frame+1);
      const top=Math.max(20,...h);
      c.textAlign='right';c.font='20px Menlo,monospace';
      c.fillText('Base stress     '+(sim.baseStress/1e6).toFixed(2)+' MPa',right,734);
      for(let n=0;n<=3;n++)line(left,870-38*n,right,870-38*n,'#a8b6ac',.8);
      for(let k=1;k<h.length;k++)line(left+(k-1)*403/149,870-114*h[k-1]/top,left+k*403/149,870-114*h[k]/top,'#b5411d',2.8);
    }
    c.restore();
  }
  function renderAt(sec){
    const f=clamp(Math.round(Number(sec)*30)||0,0,899);
    if(!sim||frame>f)init();
    while(frame<f)solve(++frame);
    const t=f/30, stress=t>=17.8&&t<26.3, macro=t>=9&&t<13;
    const isolate=t>=13&&t<17.8?pair:null;
    view.display({wire:t<1.8||t>=13&&t<14.54,macro,outline:false,isolate});
    view.update(stress);
    cameraAt(t);
    terrain(camera,sim);
    rig.group.visible=false;
    if(macro)lens(scene,camera,focal,4.15);
    else renderer.render(scene,camera);
    c.drawImage(renderer.domElement,0,0,W,H);
    overlay(t);
    return output;
  }
  window.renderAt=renderAt;
  renderAt(Number(params.get('t'))||0);
  window.ready=true;
}
