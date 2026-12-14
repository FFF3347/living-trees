import {DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter} from 'three';
import {rng,clamp} from '../lib/tree.js';
import {sampleRelief} from './relief.js';

const wrap=(x,n)=>(x%n+n)%n;
const sat=x=>clamp(x,0,1);
const smooth=x=>{x=sat(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+t*(b-a);

// Periodic rest-space fields. The CPU engraver and colour/depth passes use
// the same height and the same UVs through every graft and root transition.
function field(n,m,random){
  const a=Float32Array.from({length:n*m},()=>random()-.5);
  return (u,v)=>{
    const x=wrap(u*n,n),y=wrap(v*m,m),i=x|0,j=y|0,ii=(i+1)%n;
    const r=j*n,s=((j+1)%m)*n,t=smooth(x-i);
    return mix(mix(a[r+i],a[r+ii],t),mix(a[s+i],a[s+ii],t),smooth(y-j));
  };
}

export function barkGrain(kind,size=768){
  const random=rng({oak:7737,willow:1159,birch:911}[kind]);
  const h=new Float32Array(size*size),marks=new Float32Array(h.length);
  const broad=field(6,5,random),med=field(19,12,random),fine=field(83,62,random);
  const fibre=field(190,39,random),flake=field(14,73,random);
  const birch=kind==='birch',willow=kind==='willow';
  const cols=willow?27:21,rows=willow?4:8;
  const sites=Array.from({length:cols*rows},()=>[.16+.68*random(),.16+.68*random()]);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i+.5)/size,v=(j+.5)/size,k=i+j*size;
    const a=broad(u,v),b=med(u,v),c=fine(u,v),d=fibre(u,v),e=flake(u,v);
    if(birch){
      // Overlapping, thin horizontal runs of light bark.
      const paper=flake(u+.003*c,v+.022*a+.006*b+.001*c);
      const split=smooth((paper-.19)*13);
      h[k]=.032*paper+.018*b-.024*split+.009*c;
      marks[k]=.07+.21*split+.065*b;
    }else{
      // Distance between the first two neighbouring plates controls the
      // fissure. A willow has longer interleaving fibres than an oak.
      const x=cols*(u+.043*a+.019*b+.006*c+.003*d);
      const y=rows*(v+.06*b+.018*c+.015*e);
      const ix=Math.floor(x),iy=Math.floor(y);
      let first=10,second=10;
      for(let r=iy-1;r<=iy+1;r++)for(let q=ix-1;q<=ix+1;q++){
        const site=sites[wrap(r,rows)*cols+wrap(q,cols)];
        const dx=x-q-site[0],dy=y-r-site[1],z=dx*dx+dy*dy;
        if(z<first){second=first;first=z;}else if(z<second)second=z;
      }
      const gap=Math.sqrt(second)-Math.sqrt(first);
      const split=1-smooth(gap/(willow?.25:.165));
      const swell=smooth(gap*2.1);
      h[k]=.09*swell-(willow?.22:.17)*split+.042*d+.048*b+.025*c;
      marks[k]=sat(.08+.82*split+.17*b+.14*d);
    }
  }
  if(birch){
    // Short dark pores, peeling strips and raised edges. Wrap both axes.
    for(let k=0;k<840;k++){
      const x=random()*size,y=random()*size;
      const l=(.002+.036*random()**4)*size,t=(.0006+.003*random()**3)*size;
      const bow=(random()-.5)*t*1.8;
      for(let i=Math.floor(-l);i<=l;i++){
        const u=i/l,w=(.55+.58*random())*(1-u*u)*t;
        const mid=y+bow*u*u+.17*t*Math.sin(7*u);
        for(let j=Math.floor(mid-2*t);j<=mid+2*t;j++){
          const at=wrap(j,size)*size+wrap(Math.floor(x+i),size);
          const s=(j-mid)/(w+.2),dark=smooth(1.45-Math.abs(s));
          marks[at]=Math.max(marks[at],dark);
          h[at]+=.022*Math.exp(-5*(s-1.1)**2)-.051*dark;
        }
      }
    }
  }
  const bytes=new Uint8Array(4*h.length);
  const sample=(i,j)=>h[wrap(j,size)*size+wrap(i,size)];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const k=j*size+i;
    bytes[4*k]=255*sat(.5+h[k]*1.6);
    bytes[4*k+1]=255*sat(marks[k]);
    bytes[4*k+2]=255*sat(.5+1.38*(sample(i-1,j)-sample(i+1,j)));
    bytes[4*k+3]=255*sat(.5+1.38*(sample(i,j-1)-sample(i,j+1)));
  }
  const map=new DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return {map,relief:sampleRelief(sample,size)};
}
