import * as T from './lib/three.module.min.js';
import {rng} from './lib/tree.js';

// Each tile contains a different silhouette, vein network and mottled surface.
// Draw in normalized specimen coordinates, y=124 at the stem attachment.
function paint(kind,c,paths) {
  const random=rng(731),jitter=()=>random()-.5;
  const profile={
    maple:[[47,108],[30,106],[35,101],[25,99],[24,93],[10,88],[16,83],[3,73],[11,71],[6,59],[21,65],[24,55],[32,60],[38,65],[34,45],[26,30],[40,34],[43,22],[51,28],[57,12],[64,2]],
    oak:[[49,110],[47,104],[35,106],[23,99],[24,94],[38,89],[13,82],[8,74],[11,69],[27,63],[8,55],[6,47],[15,39],[34,40],[21,28],[24,18],[38,14],[47,24],[50,9],[56,4],[64,2]],
    birch:[[26,101],[5,79],[7,72],[3,70],[31,32],[32,36],[64,2]],
    willow:[[17,98],[5,83],[2,67],[11,48],[35,22],[64,2]]
  }[kind];
  for(let tile=0;tile<4;tile++){
    c.save();
    c.translate((tile%2)*1024,Math.floor(tile/2)*1024);
    c.scale(8,8);
    let fill=c.createLinearGradient(0,128,18,0);
    fill.addColorStop(0,'#897244');
    fill.addColorStop(.44,'#f3edc6');
    fill.addColorStop(1,'#ffeda9');
    c.fillStyle=fill;
    c.beginPath();
    const bend=4*jitter();
    let x0=64,y0=102;
    const contour=[[64,102]];
    if(paths)paths.push({contour,bend});
    c.moveTo(x0,y0);
    function edge(x,y){
      const d=Math.hypot(x-x0,y-y0), teeth=Math.max(1,Math.round(d/(kind==='oak'?8:2.8)));
      for(let i=0;i<teeth;i++){
        const f=(i+.67)/teeth, rough=(kind==='oak'?.2:1)*(1+random()*.7);
        if(paths)contour.push([x0+(x-x0)*f+rough*(y-y0)/d,y0+(y-y0)*f-rough*(x-x0)/d],
          [x0+(x-x0)*(i+1)/teeth,y0+(y-y0)*(i+1)/teeth]);
        c.lineTo(x0+(x-x0)*f+rough*(y-y0)/d,y0+(y-y0)*f-rough*(x-x0)/d);
        c.lineTo(x0+(x-x0)*(i+1)/teeth,y0+(y-y0)*(i+1)/teeth);
      }
      x0=x;y0=y;
    }
    for(const [x,y] of profile)edge(x+3*jitter()+bend,y+3*jitter());
    for(let i=profile.length-2;i>=0;--i)edge(128-profile[i][0]+3*jitter()+bend,profile[i][1]+4*jitter());
    edge(64,102);
    c.closePath();c.fill();
    c.lineWidth=.21;c.strokeStyle='#fff3bd';c.stroke();
    c.save();c.clip();
    for(let i=0;i<2800;i++){
      const x=random()*128,y=random()*125;
      const r=.15+random()**8*1.67;
      c.beginPath();
      c.ellipse(x,y,r,r*(.46+.51*random()),x+y,0,2*Math.PI);
      c.globalAlpha=.018+random()*.092;
      c.fillStyle=random()<.43?'#ffd657':'#6a3211';
      c.fill();
    }
    function vein(x,y,X,Y,w,n) {
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x*.57+X*.43+2*jitter(),y*.43+Y*.57,X,Y);
      c.strokeStyle='#ffffea';c.globalAlpha=Math.min(.96,.34+w*.61);c.lineWidth=w;c.stroke();
      if(n===0)return;
      for(let i=0;i<7;i++){
        const t=.08+i*.117;
        const px=x+(X-x)*t,py=y+(Y-y)*t;
        for(const sign of [-1,1]){
          const angle=.65*sign+.29*jitter(),L=.22+.15*random();
          const ex=px+L*((X-x)*Math.cos(angle)-(Y-y)*Math.sin(angle));
          const ey=py+L*((X-x)*Math.sin(angle)+(Y-y)*Math.cos(angle));
          vein(px,py,ex,ey,w*.43,n-1);
        }
      }
    }
    vein(64,103,64+bend,2,1.17,2);
    for(const k of [-1,1]){
      if(kind==='maple'){
        vein(64,102,64+k*58,62,.99,2);
        vein(64,102,64+k*52,88,.76,1);
        vein(64,73,64+k*36,30,.63,1);
      }else{
        for(let y=99;y>20;y-=15)vein(64,y,64+k*60,y-36,.53,1);
      }
    }
    c.restore();
    c.beginPath();c.moveTo(64,128);c.quadraticCurveTo(64+bend,117,64,99);
    c.strokeStyle='#a5743e';c.lineWidth=2.33;c.stroke();
    c.strokeStyle='#ffdc80';c.lineWidth=.89;c.stroke();
    c.restore();
  }
}
const masks=new Map();
export function bladeMasks(kind){
  if(masks.has(kind))return masks.get(kind);
  const paths=[],noop=()=>{};
  const ctx={save:noop,restore:noop,scale:noop,translate:noop,beginPath:noop,closePath:noop,moveTo:noop,
    lineTo:noop,quadraticCurveTo:noop,fill:noop,stroke:noop,clip:noop,ellipse:noop,createLinearGradient:()=>({addColorStop:noop})};
  paint(kind,ctx,paths);
  const result=paths.map(({contour,bend})=>{
    const bits=new Uint8Array(1024*1024),N=contour.length;
    for(let row=0;row<1024;row++){
      const y=(row+.5)/8;
      const x=[];
      for(let j=0;j<N;j++){
        const p=contour[j],q=contour[(j+1)%N];
        if((p[1]<=y)!==(q[1]<=y))x.push(p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]));
      }
      x.sort((a,b)=>a-b);
      for(let i=1;i<x.length;i+=2)bits.fill(1,row*1024+Math.round(x[i-1]*8),row*1024+Math.round(x[i]*8));
      if(y>=99){
        const t=(Math.sqrt(484+28*(128-y))-22)/14;
        const u=64+2*t*(1-t)*bend;
        bits.fill(2,row*1024+Math.round((u-1.165)*8),row*1024+Math.round((u+1.165)*8));
      }
    }
    return bits;
  });
  masks.set(kind,result);
  return result;
}
export function leafTexture(kind) {
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=2048;
  const c=atlas.getContext('2d');
  paint(kind,c);
  // Canvas internally stores black in completely transparent pixels.
  // Give the atlas a warm, unassociated RGB bleed before mip generation so
  // bilinear filtering against the sky never imports a black perimeter.
  const data=c.getImageData(0,0,2048,2048).data;
  for(let i=0;i<data.length;i+=4)if(data[i+3]===0){
    data[i]=247; data[i+1]=226; data[i+2]=165;
  }
  const map=new T.DataTexture(new Uint8Array(data.buffer),2048,2048,T.RGBAFormat);
  map.flipY=true;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
