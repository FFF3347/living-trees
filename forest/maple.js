import {rng,clamp} from '../lib/tree.js';

// Landmark order is shared with the branching vein network. Distances
// are in 128ths of a tile. The petiole ends at the same point on every
// specimen even when the two sides of the blade are quite different.
const half=[
  [49,108],[29,105],[34,99],[23,98],[22,92],[12,88],[21,83],
  [6,74],[13,72],[5,57],[21,62],[22,53],[29,59],[38,64],
  [32,45],[24,26],[39,33],[42,22],[52,29],[56,15],[64,3]
];

function perforation(x,y,rx,ry,random){
  const turns=[];
  const n=Math.round(13+rx*6);
  const a=random()*6,b=random()*6;
  for(let i=0;i<n;i++){
    const t=2*Math.PI*i/n;
    const r=.95+.14*Math.sin(3*t+a)+.12*Math.cos(5*t+b)+.26*(random()-.5);
    turns.push([x+rx*r*Math.cos(t)+.32*ry*Math.sin(t),y+ry*r*Math.sin(t)]);
  }
  return turns;
}

function specimen(id){
  const random=rng(17209+id*65537),jitter=()=>random()-.5;
  const bend=jitter()*7, lean=jitter()*10, width=.79+.22*random();
  const notch=jitter()*16, shoulder=jitter()*12, height=.86+.14*random();
  const tips=[],contour=[[64,102]],holes=[];
  function point(i,sign){
    const [x,y]=half[i];
    const rise=(102-y)/100;
    const depth=i===13||i===18?notch:0;
    const lower=i<7&&id%4===0?Math.max(0,(7-i)/7):0;
    const u=(64-x)*width*(1-.46*lower)+jitter()*3.9;
    const dx=sign*(u-.56*depth)+lean*rise+3*Math.sin(rise*6+id);
    const dy=(i>=5&&i<=12?shoulder:0)+depth+4.1*jitter();
    return [clamp(64+dx,2,126),clamp(102-(102-y)*height+dy,2,112)];
  }
  for(let i=0;i<20;i++)tips.push(point(i,-1));
  tips.push([64+lean,3+(.99-height)*65]);
  for(let i=19;i>=0;i--)tips.push(point(i,1));
  tips.push([64,102]);
  for(const [x,y] of tips){
    const [u,v]=contour.at(-1),dx=x-u,dy=y-v,d=Math.hypot(dx,dy);
    const scallop=.15+jitter()*1.8;
    let t=0;
    // Each tooth has one long curved flank and a short uneven return.
    // Short edges are often entire. Junctions have no regular zipper.
    while(t<.999){
      const step=Math.min(1-t,(1.3+random()*3.1)/d);
      const end=t+step>.96?1:t+step;
      const height=Math.min(1,(end-t)*d*.42)*(.21+random()**1.3*1.34);
      const push=(f,h)=>{
        const z=t+(end-t)*f;
        const off=(4*z*(1-z)*scallop+h)/d;
        contour.push([clamp(u+dx*z+dy*off,.6,127.4),clamp(v+dy*z-dx*off,.6,114)]);
      };
      if((end-t)*d>1){
        push(.33,.16*height);
        push(.59+.28*random(),height);
      }
      if(end===1)contour.push([x,y]);
      else push(1,0);
      t=end;
    }
  }
  const bite=(...args)=>holes.push(perforation(...args,random));
  if(id===5){
    // Scalloped margin, a larger hole between two ribs, and pinholes.
    bite(80,45,2.8,3.7);bite(84.2,49.1,1.14,1.39);
    bite(77.8,51,.62,.85);bite(95,70,1.1,1.38);
    bite(44,65,1.75,1.08);bite(46.3,63.3,.65,.49);
    const [u,v]=tips[10];
    bite(u,v,5.6,4.9);bite(u+3.8,v+1,2.74,2.95);
  }else if([1,3,6,8,11,14].includes(id)){
    const [u,v]=tips[[3,9,11,14,17,28,33,35][id%8]];
    bite(u,v,2+random()*6,2+random()*5);
    const x=40+random()*44,y=49+random()*30;
    for(let j=0;j<id%4+2;j++){
      const r=.35+random()**2*2.1;
      bite(x+jitter()*11,y+jitter()*12,r,r*(.7+.81*random()));
    }
  }
  return {tips,contour,bend,holes};
}
export function mapleOutlines(){
  return Array.from({length:16},(_,i)=>specimen(i));
}
