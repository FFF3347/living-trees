import * as T from 'three';
import {rng} from '../lib/tree.js';
import {paint} from './blade.js';

function canvas(w,h=w){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
function texture(ctx,repeat=false){
  const map=new T.CanvasTexture(ctx.canvas);
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=2;
  return map;
}
export function bladeTexture(kind){
  const c=canvas(1024);
  c.scale(.5,.5);
  paint(kind,c);
  return texture(c);
}

// Alpha-cut, mipmapped sprays. Red stores light penetration, green the
// local blade tint and blue the amount of exposed wood. One row per habit.
export function sprays(){
  const size=384,c=canvas(size*4,size*2),rand=rng(713);
  const blade=new Path2D('M0 0 Q-0.76 -0.36 0 -1 Q0.77 -0.4 0 0Z');
  for(let row=0;row<2;row++)for(let tile=0;tile<4;tile++){
    c.save();
    c.translate(tile*size,row*size);
    c.beginPath();c.rect(1,1,size-2,size-2);c.clip();
    c.scale(size/384,size/384);
    const clusters=[];
    for(let i=0;i<64;i++){
      const a=rand()*6.283,d=Math.sqrt(rand())*(.81+.10*Math.sin(5*a+tile));
      const x=192+Math.cos(a)*d*159,y=184+Math.sin(a)*d*(row?114:151);
      clusters.push({x,y,d,a,k:rand()});
    }
    for(const {x,y,d,a,k} of clusters){
      const light=128+75*k-48*d;
      const length=row?65+rand()*103:42;
      const endX=row?x+(x-192)*.16:x+Math.cos(a)*length;
      const endY=row?y+length:y+Math.sin(a)*length;
      c.strokeStyle='rgb(62,65,235)';c.lineWidth=1.05;
      c.beginPath();
      c.moveTo(192+(x-192)*.64,(row?63:124)+.41*y);
      c.quadraticCurveTo(x,y-28,endX,endY);
      c.stroke();
      for(let i=0;i<(row?62:47);i++){
        const f=rand(),side=(rand()-.5)*(row?32:73);
        const px=row?x+side+(endX-x)*f:x+Math.cos(a)*f*length-Math.sin(a)*side;
        const py=row?y+length*f-30:y+Math.sin(a)*f*length+Math.cos(a)*side;
        const size=(row?16:9)+rand()*12;
        const tint=light+rand()*60-(py-185)*.26;
        c.save();c.translate(px,py);c.rotate(row?3.14+rand()-.5:a+1.55+2*(rand()-.5));
        c.scale(size*(row?.26:.74+rand()*.53),size);
        c.fillStyle='rgb('+Math.floor(tint)+','+Math.floor(108+rand()*145)+',0)';
        c.fill(blade);c.restore();
      }
    }
    c.restore();
  }
  return texture(c);
}

export function bark(){
  const c=canvas(512,1024),rand=rng(1173);
  c.fillStyle='#91747a';c.fillRect(0,0,512,1024);
  // Repeated layers at three scales, with a common wavy grain.
  for(let band=0;band<3;band++)for(let i=0;i<[1350,5100,17500][band];i++){
    const sx=rand()*512,sy=rand()*1024,w=(.3+rand()**2*1.7)*[5.4,1.72,.46][band];
    const h=w*(2.7+rand()*12),q=rand()*2-1;
    for(let dy=0;dy>=-1024;dy-=1024){
      c.beginPath();
      for(let n=0;n<=10;n++){
        const t=n*.1,y=sy+h*t;
        const x=sx+Math.sin(y*.036+sx*.018)*4+q*h*Math.sin(t*4)*.026+Math.sin(y*.19)*.82;
        c.lineTo(x,y+dy);
      }
      c.lineWidth=w;
      c.strokeStyle=rand()<.45?'rgba(34,37,49,.48)':'rgba(237,201,159,.31)';
      c.stroke();
    }
  }
  return texture(c,true);
}

// A projected woodland light field. A separate, much smaller root shadow is
// applied by the collar mesh. The host may sample this texture on its terrain.
export function shadowField(){
  const size=1024, data=new Uint8Array(size*size);
  const map=new T.DataTexture(data,size,size,T.RedFormat);
  map.magFilter=map.minFilter=T.LinearFilter;
  const brushes=new Map();
  function stamp(x,z,r,opacity){
    const radius=Math.max(1,Math.min(128,Math.round(r)));
    let brush=brushes.get(radius);
    if(!brush){
      const stride=2*radius+1;
      brush=new Uint8Array(stride*stride);
      for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
        const d=(i*i+j*j)/(radius*radius);
        brush[(j+radius)*stride+i+radius]=255*Math.max(0,1-d);
      }
      brushes.set(radius,brush);
    }
    const u=Math.round(x)-radius,v=Math.round(z)-radius;
    const stride=radius*2+1;
    const left=Math.max(0,u),right=Math.min(size,u+stride);
    const bottom=Math.min(size,v+stride);
    for(let j=Math.max(0,v);j<bottom;j++){
      let k=j*size+left,b=(j-v)*stride+left-u;
      for(let i=left;i<right;i++,k++,b++){
        data[k]=data[k]*(1-opacity*brush[b]);
      }
    }
  }
  const update=(forest,sun)=>{
    const [x0,z0,x1,z1]=forest.bounds;
    const sx=size/(x1-x0),sz=size/(z1-z0);
    data.fill(255);
    for(const t of forest.trees){
      if(t.height<.01)continue;
      const {x,z,height:h,width:w}=t;
      stamp((x-x0)*sx,(z-z0)*sz,w*.74*sx,.85/255);
      for(let i=1;i<=3;i++){
        const a=h*i*.38,b=w*(.85+i*.09);
        stamp((x-x0-a*sun.x)*sx,(z-z0-a*sun.z)*sz,b*sx,.52/255);
      }
    }
    map.needsUpdate=true;
  };
  return {map,update};
}
// High-resolution contact texture around the observer. Quantisation is an
// integer number of texels so a re-centre never shifts an existing shadow.
export function contactField(){
  // Safari defers thousands of Canvas gradient draws until texImage2D.
  // Stamp the same source-over radial profiles directly into an R8 field.
  const size=1024,scale=size/32,data=new Uint8Array(size*size);
  const map=new T.DataTexture(data,size,size,T.RedFormat);
  map.magFilter=map.minFilter=T.LinearFilter;
  const bounds=new T.Vector4(),brushes=new Map();
  let previous='';
  function brush(radius){
    if(brushes.has(radius))return brushes.get(radius);
    const side=2*radius+1;
    const kernel=new Uint8Array(side*side);
    for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
      const u=Math.sqrt(i*i+j*j)/radius;
      const alpha=u<.52?.74-.27*u/.52:.47*Math.max(0,(1-u)/.48);
      kernel[(j+radius)*side+i+radius]=Math.round(255*alpha);
    }
    brushes.set(radius,kernel);
    return kernel;
  }
  function stamp(x,z,w){
    const r=Math.min(128,Math.max(1,Math.round(w*scale)));
    const left=Math.round((x-bounds.x)*scale-.5)-r,top=Math.round((z-bounds.y)*scale-.5)-r;
    const side=2*r+1,first=Math.max(0,left),last=Math.min(size,left+side);
    const bottom=Math.min(size,top+side),kernel=brush(r);
    if(first>=last)return;
    for(let j=Math.max(0,top);j<bottom;j++){
      let k=j*size+first,b=(j-top)*side+first-left;
      for(let i=first;i<last;i++,k++,b++){
        data[k]-=((data[k]-74)*kernel[b]+128)>>8;
      }
    }
  }
  function update(eye,roots,forest){
    const x0=Math.round(eye.x/8)*8-16,z0=Math.round(eye.z/8)*8-16;
    const ids=[];
    for(const id of roots.keys()){
      const {x,z,radius}=forest.trees[id],d=radius*7+.04;
      if(x>=x0-d&&z>=z0-d&&x<=x0+32+d&&z<=z0+32+d)ids.push(id);
    }
    ids.sort((a,b)=>a-b);
    const key=[forest.version,x0,z0,...ids].join(',');
    if(key===previous)return;
    previous=key;
    bounds.set(x0,z0,x0+32,z0+32);
    data.fill(255);
    for(const id of ids){
      const t=forest.trees[id],root=roots.get(id),a=root.geometry.attributes.position;
      stamp(t.x,t.z,t.radius*2.55);
      for(const [i,w] of root.userData.contact)stamp(t.x+a.getX(i),t.z+a.getZ(i),w*2.05+.036);
    }
    map.needsUpdate=true;
  }
  return {map,bounds,update};
}
