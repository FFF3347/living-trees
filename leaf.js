import * as T from './lib/three.core.min.js';
import {mapleOutlines} from './forest/maple.js';
import {paint} from './forest/blade.js';
import {leafSurface} from './forest/leaf-surface.js';

const masks=new Map(),shapes=new Map();
// Reuse the exact contour stream of the contact audit, including the
// per-tile variation of tooth positions and the curvature of the petiole.
function outlines(kind){
  if(shapes.has(kind))return shapes.get(kind);
  if(kind==='maple16'){
    const result=mapleOutlines();
    shapes.set(kind,result);
    return result;
  }
  const paths=[],noop=()=>{};
  const ctx={save:noop,restore:noop,scale:noop,translate:noop,beginPath:noop,closePath:noop,moveTo:noop,
    lineTo:noop,quadraticCurveTo:noop,fill:noop,stroke:noop,clip:noop,ellipse:noop,createLinearGradient:()=>({addColorStop:noop})};
  paint(kind,ctx,paths);
  shapes.set(kind,paths);
  return paths;
}

export function bladeMasks(kind,natural=false){
  if(natural&&kind==='maple')kind='maple16';
  if(masks.has(kind))return masks.get(kind);
  const result=outlines(kind).map(({contour,bend,holes=[]})=>{
    const bits=new Uint8Array(1024*1024);
    for(let row=0;row<1024;row++){
      const y=(row+.5)/8;
      const fill=(contour,value)=>{
      const x=[],N=contour.length;
      for(let j=0;j<N;j++){
        const p=contour[j],q=contour[(j+1)%N];
        if((p[1]<=y)!==(q[1]<=y))x.push(p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]));
      }
      x.sort((a,b)=>a-b);
      for(let i=1;i<x.length;i+=2)bits.fill(value,row*1024+Math.round(x[i-1]*8),row*1024+Math.round(x[i]*8));
      };
      fill(contour,1);
      for(const hole of holes)fill(hole,0);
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
  const paths=outlines(kind==='maple'?'maple16':kind);
  const side=Math.sqrt(paths.length)*1024;
  const data=leafSurface(kind,paths);
  const map=new T.DataTexture(data,side,side,T.RGBAFormat);
  map.flipY=true;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  map.anisotropy=8;
  return map;
}
