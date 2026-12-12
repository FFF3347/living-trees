// A 30 fps studio study of contact on the folded blades. Angles, markings and
// the two wipe panels are driven from a single mechanical time step.
import * as T from 'three';
import {TreeSimulation,clamp} from './lib/tree.js';
import {treeView} from './canopy.js';
import {closeUpLens} from './lens.js';
import {contactPatch} from './lib/surface-audit.js';
import {advanceTree,stepPair,paired,pairIds,stressShot,ease as s} from './lib/contact-motion.js';

const V=(...xyz)=>new T.Vector3(...xyz);
const W=1920,H=1080,TAU=2*Math.PI;
const paper='#edece8',ink='#16362e',muted='#43594f',accent='#16ffed',second='#ffe871';
const mono=n=>'500 '+n+'px Menlo,monospace';
const serif=n=>n+'px Georgia,serif';
const mm=v=>(v*1000).toFixed(1)+' mm';
const speed=v=>v.toFixed(1)+' m/s';
const degrees=v=>(v>=0?'+':'')+(v*180/Math.PI).toFixed(1)+'°';
const shots=[
  [0,'01   /   ACER RUBRUM','Canopy motion'],
  [36,'02   /   BEFORE CORRECTION','Contact line'],
  [132,'03   /   LOCAL SOLVE','Leaf separation'],
  [222,'04   /   MATCHED TIME STEP','Before and after'],
  [363,'05   /   FLEXIBLE HINGES','Petiole rotation'],
  [450,'06   /   LEAF CLUSTER','Wind direction'],
  [551,'07   /   MOTION FIELD','Crown sweep'],
  [627,'08   /   BRANCH LOAD','Bending stress'],
  [790,'09   /   RED MAPLE','Living Trees']
];

export function film({scene,camera,renderer,terrain,rig,params}){
  document.documentElement.classList.add('filming');
  Object.assign(camera,{aspect:W/H,near:.022,fov:36});
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);renderer.setSize(W,H,false);
  const lens=closeUpLens(renderer,W,H);
  const output=document.createElement('canvas');
  Object.assign(output,{id:'film',width:W,height:H});
  document.body.append(output);
  const c=output.getContext('2d',{alpha:false});
  let sim,view,frame,pair,patch,focal,tips,tipSpeed;
  const strain=new Float32Array(900);
  const project=(p,offset=0)=>{
    const a=p.clone().project(camera);
    return [(a.x+1)*W*.5+offset,(1-a.y)*H*.5];
  };
  function init(){
    view?.dispose();
    sim=new TreeSimulation({seed:19,wind:11,turbulence:.28});
    view=treeView(sim);scene.add(view.group);
    rig.group.visible=false;
    frame=-31;
    pair={a:pairIds[0],b:pairIds[1]};
    // A copper and a gold specimen, both shaded by the same studio lights.
    // Tint is purely visual and leaves the cutouts and dynamics unchanged.
    const tint=view.leafGeometry.attributes.tint;
    for(const id of pairIds){
      const copper=id===pair.b;
      tint.setXYZ(id,tint.getX(id)*(copper?1.1:.74),
        tint.getY(id)*(copper?.17:.77),tint.getZ(id)*(copper?.31:.88));
    }
    tint.needsUpdate=true;
    const solveCrown=view.contact.update.bind(view.contact);
    // No off-screen leaf passes during the branch-only shot. The selected pair
    // uses the local mesh solver instead of its neighbours' disk approximation.
    view.contact.update=tree=>{if(!paired(frame)&&!stressShot(frame))solveCrown(tree);};
    tips=sim.branches.filter(chain=>chain.at(-1).order===4).map(chain=>{
      const tip=chain.at(-1);
      return {tip,track:Array.from({length:16},()=>tip.end.clone()),speed:0};
    });
  }
  function solve(f,target){
    advanceTree(sim,f);
    if(f>=0){
      strain[f]=sim.baseStress/1e6;

    }
    if(paired(f)&&paired(target))stepPair(sim,view.leafGeometry,pair);
    if(f<=35||(f>=535&&f<627)){
      tipSpeed=0;
      for(const m of tips){
        const p=m.track.pop();
        m.speed=m.tip.end.distanceTo(m.track[0])*30;
        m.track.unshift(p.copy(m.tip.end));
        tipSpeed+=m.speed;
      }
      tipSpeed/=tips.length;
    }
  }
  function cameraAt(t){
    const target=V();
    camera.up.set(0,1,0);
    if(paired(frame)){
      const [a,b]=pairIds.map(id=>view.contact.blades[id]);
      const axis=a.d.clone().add(b.d).normalize();
      const front=a.normal.clone().add(b.normal).applyQuaternion(sim.nodes[a.node].frame).normalize();
      front.addScaledVector(axis,-front.dot(axis)).normalize();
      const side=axis.clone().cross(front);
      // Rotate around the two leaf axes, keeping their true contact patch
      // centred even as the branch turns in the wind.
      const split=frame>=222&&frame<363;
      let distance,tilt,roll;
      if(frame<132){
        distance=.345-.201*s(t,1.17,4.46);
        tilt=-.03-.64*s(t,1.27,4.54);
        roll=-.12+.15*s(t,1.23,4.4);
      }else if(frame<222){
        distance=.144-.049*s(t,4.4,7.4);
        tilt=-.67-.56*s(t,4.4,6.73);
        roll=.03-.12*s(t,4.4,7.4);
      }else if(split){
        distance=.165-.052*s(t,7.2,12.18);
        tilt=-.72-.45*s(t,7.17,11.48);
        roll=.015;
      }else{
        distance=.186+.146*s(t,12,15);
        tilt=-1.09+.91*s(t,12,14.94);
        roll=-.09+.24*s(t,12,15.25);
      }
      target.copy(a.p).lerp(b.p,.5).addScaledVector(axis,-.007);
      front.applyAxisAngle(side,tilt);
      camera.up.copy(axis).applyAxisAngle(side,tilt).applyAxisAngle(front,roll);
      camera.position.copy(target).addScaledVector(front,distance);
    }else if(frame>=450&&frame<551){
      const f=view.focus,n=f.segment;
      target.copy(f.base).addScaledVector(f.out,.33).applyQuaternion(n.frame).add(n.end);
      const d=.34+.52*s(t,15,18.5);
      const side=f.across.clone().applyQuaternion(n.frame);
      const normal=f.normal.clone().applyQuaternion(n.frame);
      camera.position.copy(target).addScaledVector(normal,d).addScaledVector(side,-.22+.42*s(t,15,18.45));
      camera.up.copy(f.out).applyQuaternion(n.frame).normalize();
    }else{
      let D,angle,up;
      if(frame<36){
        D=9.98-3.22*s(t,-.33,1.43);
        angle=.39-.25*s(t,-.59,1.6);
        target.set(.24,6.76+.66*s(t,0,1.27),0);up=2.53;
      }else if(frame<627){
        D=8.7+6.3*s(t,18.17,21.04);angle=-.58+.77*s(t,17.84,21.4);
        target.set(.17,6.97-.56*s(t,18.37,21),0);up=2.14;
      }else if(frame<790){
        D=11.65+8.08*s(t,20.9,25.35);
        angle=.19+.83*s(t,20.44,26.68);up=1.93+.92*s(t,20.9,25.76);
        target.set(0,6.25-1.05*s(t,20.9,24.85),0);
      }else{
        D=17.9+2.05*s(t,26.3,30.12);angle=1.02+.78*s(t,25.2,30.62);up=3.07;
        target.set(0,.47+.49*sim.height,0);
      }
      camera.position.set(D*Math.sin(angle),target.y+up,D*Math.cos(angle));
    }
    camera.lookAt(target);camera.updateMatrixWorld();
    focal=camera.position.distanceTo(target);
  }
  function drawText(str,x,y,font=mono(21),color=ink,align='left'){
    c.font=font;c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y);
  }
  function line(x,y,u,v,color=ink,width=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function disc(x,y,r,color,fill=true,width=2){
    c.beginPath();c.arc(x,y,r,0,TAU);
    if(fill){c.fillStyle=color;c.fill();}
    else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function arrow(x,y,X,Y,color){
    const angle=Math.atan2(Y-y,X-x);
    for(const [col,width] of [['#042f35be',8],[color,3.8]]){
      line(x,y,X,Y,col,width);
      for(const d of [-.46,.46])line(X,Y,X-15*Math.cos(angle+d),Y-15*Math.sin(angle+d),col,width);
    }
  }
  function gradient(y1,y2){
    const ramp=c.createLinearGradient(0,y1,0,y2);
    ramp.addColorStop(0,'rgba(237,236,232,0)');
    ramp.addColorStop(.64,'rgba(237,236,232,.92)');
    ramp.addColorStop(1,paper);
    c.fillStyle=ramp;c.fillRect(0,Math.min(y1,y2),W,Math.abs(y2-y1));
  }
  function motionField(){
    // All samples in each trail are projected through this frame's camera.
    // A pan itself cannot create a vector. Length represents 15 frame intervals.
    c.save();c.lineCap='round';
    const occupied=new Set();
    for(const {track,speed} of tips){
      const [x,y]=project(track[0]);
      if(x<20||x>W-20||y<17||y>H-136)continue;
      const k=Math.floor(x/60)+50*Math.floor(y/48);
      if(occupied.has(k))continue;
      occupied.add(k);
      const [x0,y0]=project(track[15]);
      if(Math.abs(x-x0)+Math.abs(y-y0)<1.85)continue;
      c.beginPath();c.moveTo(x,y);
      for(let j=1;j<16;j++)c.lineTo(...project(track[j]));
      c.strokeStyle='#102f39a8';c.lineWidth=5.3;c.stroke();
      const g=c.createLinearGradient(x,y,x0,y0);
      g.addColorStop(0,speed>.4?'#72fff0':'#fffcdd');
      g.addColorStop(1,'rgba(250,241,159,.01)');
      c.lineWidth=2.9;c.strokeStyle=g;c.stroke();
      disc(x,y,4.3,'#102f2f');disc(x,y,3.1,speed>.4?'#85ffdf':'#fff7cc');
    }
    c.restore();
  }
  function trace(t,side,offset=0){
    if(!patch.point)return;
    const pin=patch.point;
    const [cx,cy]=project(pin.pre,offset);
    const active=side==='pre',pulse=((t-1.2+.001)%1.09)/1.09;
    c.save();c.lineJoin='round';c.lineCap='round';
    if(offset){c.beginPath();c.rect(offset<0?0:W/2,0,W/2,H);c.clip();}
    const edge=(key,color)=>{
      c.beginPath();
      for(const q of patch.segments){
        c.moveTo(...project(q.first[key],offset));
        c.lineTo(...project(q.last[key],offset));
      }
      c.strokeStyle='#002630c6';c.lineWidth=9;c.stroke();
      c.shadowBlur=13;c.shadowColor=color;c.strokeStyle=color;c.lineWidth=4.4;c.stroke();
      c.shadowBlur=0;c.strokeStyle='#fbfff7';c.lineWidth=1.1;c.stroke();
    };
    if(active){
      edge('pre',accent);
      c.save();
      c.globalAlpha=(1-pulse)**1.55;
      disc(cx,cy,18+76*pulse,accent,false,5);
      disc(cx,cy,28+89*pulse,'#113e3d',false,1.7);
      c.restore();
      disc(cx,cy,15,'#042628b0');disc(cx,cy,13,accent,false,3);
      disc(cx,cy,5,'#fff');
    }else{
      edge('a',accent);edge('b',second);
      const [ax,ay]=project(pin.a,offset),[bx,by]=project(pin.b,offset);
      const d=Math.hypot(ax-bx,ay-by)||1,ux=(ax-bx)/d,uy=(ay-by)/d;
      // Point to material coordinates from outside. The arrows do not
      // exaggerate the separation or move the location of the contacts.
      for(const [x,y,sign,color] of [[ax,ay,1,accent],[bx,by,-1,second]]){
        const len=72+13*Math.sin(t*6.2);
        arrow(x+sign*ux*len,y+sign*uy*len,x+sign*ux*11,y+sign*uy*11,color);
        disc(x,y,7,'#103434');disc(x,y,4.6,color);
      }
    }
    c.restore();
  }
  function renderPair(before,offset=0){
    const attrs=view.leafGeometry.attributes,flex=view.contact.flex;
    for(const id of pairIds){
      const b=view.contact.blades[id];
      flex[2*id]=before?b.base:b.angle;
    }
    attrs.hinge.needsUpdate=true;
    renderer.render(scene,camera);
    if(offset)c.drawImage(renderer.domElement,W/4,0,W/2,H,offset<0?0:W/2,0,W/2,H);
    else c.drawImage(renderer.domElement,0,0,W,H);
  }
  function plotStress(){
    const left=W-455,right=W-72,base=832;
    const scale=c.createLinearGradient(73,0,423,0);
    for(const [p,col] of [[0,'#2349a3'],[.34,'#32e8cc'],[.62,'#ffe134'],[1,'#fa361e']])scale.addColorStop(p,col);
    c.fillStyle=scale;c.fillRect(73,base,350,9);
    drawText('0',73,base-14,mono(20));drawText('20+ MPa',423,base-14,mono(20),ink,'right');
    drawText('Base stress',left,base-123,mono(20),muted);
    drawText(strain[frame].toFixed(2)+' MPa',right,base-123,mono(22),ink,'right');
    const start=frame-120,top=20;
    for(let j=0;j<=2;j++)line(left,base-j*48,right,base-j*48,'#a1aea6',.9);
    c.beginPath();
    for(let j=start;j<=frame;j++)c.lineTo(left+(j-start)*(right-left)/120,base-96*strain[j]/top);
    c.lineWidth=3.5;c.strokeStyle='#ac4324';c.stroke();
    disc(right,base-96*strain[frame]/top,5.5,'#ac4324');
  }
  function desk(shot){
    const [at,code,title]=shots[shot],next=shots[shot+1]?.[0]||900;
    const split=shot===3;
    c.save();
    if(shot===7||shot===8){
      // Preserve the contact shadow in the centre of the wide view.
      for(const side of [0,1]){
        const x=side?W-172:172,y=shot===7?891:978;
        const haze=c.createRadialGradient(x,y,130,x,y,shot===7?470:380);
        haze.addColorStop(0,'rgba(237,236,232,.87)');
        haze.addColorStop(1,'rgba(237,236,232,0)');
        c.fillStyle=haze;c.fillRect(0,0,W,H);
      }
    }else gradient(782,H);
    const density=shot===0||shot===6;
    if(split){
      line(W/2,0,W/2,H,'#f5f3ea',5);
      gradient(147,0);
    }
    c.globalAlpha=clamp((frame-at+3)/7,0,1)*clamp((next-frame+2)/6,0,1);
    if((shot===0&&frame<6)||(shot===8&&frame>890))c.globalAlpha=1;
    if(split){
      drawText('A    /    FREE MOTION',W/4,71,mono(23),ink,'center');
      drawText('B    /    CONTACT SOLVE',3*W/4,71,mono(23),ink,'center');
      for(const [x,label,value] of [[W/4,'Crossing trace',mm(patch.length)],[3*W/4,'Point separation',patch.point?mm(patch.point.a.distanceTo(patch.point.b)):'—']]){
        drawText(label,x,935,mono(21),muted,'center');
        drawText(value,x,1006,serif(58),ink,'center');
      }
    }else{
      drawText(code,74,925,mono(20),muted);
      drawText(title,72,1002,serif(61),ink);
      const right=W-74;
      let label='Wind speed',value=speed(sim.speed);
      if(density){label='Mean tip speed';value=speed(tipSpeed);}
      if(shot===1||shot===2&&frame<143){label='Crossing trace';value=mm(patch.length);}
      if(shot===2&&frame>=143){label='Point separation';value=patch.point?mm(patch.point.a.distanceTo(patch.point.b)):'—';}
      if(shot===4){label='Hinge angles';value=degrees(pair.da)+'   /   '+degrees(pair.db);}
      if(shot===5){label='Wind bearing';value=Math.round(sim.settings.heading)+'°';}
      if(shot===8){label='Wind speed';value=speed(sim.speed);}
      drawText(label,right,925,mono(20),muted,'right');
      drawText(value,right,992,mono(39),ink,'right');
      if(density||shot===5){
        const value=density?sim.leaves.toLocaleString('en-US')+' leaves':speed(sim.speed);
        drawText(value,W/2,964,mono(23),ink,'center');
      }
      if(shot===7)plotStress();
      if(shot===4){
        for(const [index,id] of pairIds.entries()){
          const b=view.contact.blades[id];
          const [x,y]=project(b.origin);
          if(x<4||x>W-4||y<40||y>850)continue;
          const side=index?-1:1,col=index?'#865114':'#075649';
          line(x,y,x+side*99,y+42,col,1.7);line(x+side*99,y+42,x+side*202,y+42,col,1.7);
          disc(x,y,9,paper);disc(x,y,8,col,false,3);
          drawText(index?'B':'A',x+side*183,y+29,mono(25),col,'center');
        }
      }
    }
    c.restore();
  }
  function renderAt(sec){
    const f=clamp(Math.round(Number(sec)*30)||0,0,899);
    if(!sim||frame>f)init();
    while(frame<f)solve(++frame,f);
    const t=f/30,shot=shots.findLastIndex(row=>row[0]<=f);
    const local=paired(f),stress=stressShot(f),macro=shot===5;
    const isolate=local?pair:null;
    view.display({wire:shot===4,outline:false,macro,isolate});
    view.update(stress);
    cameraAt(t);terrain(camera,sim);
    if(local){
      // Slow the visible opening over 24 frames. Interpolate the two real
      // hinge rotations and recompute the material positions in 3D, so the
      // arrows stay on the rendered surfaces throughout the transition.
      const blades=pairIds.map(id=>view.contact.blades[id]);
      const solved=blades.map(b=>b.angle);
      const ramp=s(f,142,166);
      if(shot===2)for(const b of blades)b.angle=b.base+(b.angle-b.base)*ramp;
      patch=contactPatch(sim,view.leafGeometry,pairIds);
      if(shot===3){
        renderPair(true,-W/4);renderPair(false,W/4);
        trace(t,'pre',-W/4);trace(t,'post',W/4);
      }else{
        const before=shot===1||f<143;
        renderPair(before);trace(t,before?'pre':'post');
      }
      blades.forEach((b,i)=>b.angle=solved[i]);
    }else{
      if(macro)lens(scene,camera,focal,4.32);else renderer.render(scene,camera);
      c.drawImage(renderer.domElement,0,0,W,H);
      if(shot===0||shot===6)motionField();
    }
    desk(shot);
    return output;
  }
  window.renderAt=renderAt;
  renderAt(Number(params.get('t'))||0);
  window.ready=true;
}
