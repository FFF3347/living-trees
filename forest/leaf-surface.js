import {rng} from '../lib/tree.js';

// 1024² specimens share a linear atlas. Red is relief, green is pigment,
// blue is vein thickness and alpha is the cutout, including perforations.
const size=1024;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);

function network(c,kind,tips,random){
  const jitter=()=>random()-.5;
  const root=[64,101], veins=[];
  function rib(a,b,width,curve=0){
    const x=b[0]-a[0],y=b[1]-a[1],bow=curve+.055*jitter();
    const at=t=>{
      const d=4*t*(1-t)*bow;
      return [a[0]+x*t-y*d,a[1]+y*t+x*d];
    };
    veins.push({at,width});
    return at;
  }
  // Primary veins terminating in actual lobes. Arched cross-veins between
  // adjacent ribs end on their neighbours instead of cutting across them.
  const mid=rib(root,tips[(tips.length-2)/2],1.18,.012);
  for(const sign of [-1,1]){
    const tip=i=>tips[sign<0?i:tips.length-2-i];
    if(kind==='maple'){
      const upper=rib(root,tip(15),.85,.031*sign);
      const side=rib(root,tip(9),.79,.044*sign);
      const base=rib(root,tip(1),.265,(.009+.025*jitter())*sign);
      for(const [a,b,end,count] of [[mid,upper,.62,6],[upper,side,.62,5],[side,base,.71,5]]){
        for(let j=0;j<count;j++){
          const t=(j+.83+.53*jitter())*end/(count+.12);
          const s=t+.052+.066*jitter();
          const arch=rib(a(t),b(s),.255+.105*jitter(),-(.11+.13*random())*sign);
          if(j>0)for(let k=0;k<5;k++){
            const u=(k+.5+.5*jitter())/5;
            const v=arch(u);
            const w=a(t-.064);
            const z=b(s-.064);
            const q=u+.095*jitter();
            rib(v,[mix(w[0],z[0],q),mix(w[1],z[1],q)],.138,.14*jitter());
          }
        }
      }
      rib(base(.43),tip(0),.185,.05*sign);
      rib(base(.58),tip(2),.15,.04*sign);
      const lower=rib(side(.34),tip(5),.46,.032*sign);
      for(const [parent,t,index] of [[mid,.56+.08*jitter(),17],[mid,.78+.048*jitter(),19],[upper,.57,14],[upper,.52,11],
        [upper,.77,16],[side,.63,7],[side,.65,10],[base,.51,3],[lower,.59,4]]){
        const branch=rib(parent(t),tip(index),(parent===base ? .175 : .35)+.088*jitter(),sign*(.01+.08*random()));
        for(let j=1;j<=4;j++){
          const q=j*.18;
          const v=branch(q),w=branch(q+.15);
          const k=(j%2?1:-1)*.66;
          rib(v,[w[0]+k*(w[1]-v[1]),w[1]-k*(w[0]-v[0])],.108);
        }
      }
    }else{
      const targets=kind==='oak'?[1,4,7,10,13,16]:kind==='birch'?[0,1,2,3,4,5]:[0,1,2,3,4,5,6];
      let previous;
      for(const [index,k] of targets.entries()){
        const t=.055+index*.131+.035*jitter();
        const branch=rib(mid(t),tip(k),.5-.026*index,sign*.07);
        if(previous)for(let j=1;j<=7;j++){
          const u=.114*j+.03*jitter();
          rib(previous(u),branch(u+.044),.132,.05*sign);
        }
        previous=branch;
      }
    }
  }
  c.lineCap='round';
  // Lay down the crease first, followed by the tapering ridge.
  for(const [scale,color] of [[3.25,'#536500'],[1.62,'#997d74'],[.81,'#eb99ff']]){
    for(const {at,width} of veins){
      c.globalAlpha=Math.min(1,width*2.45)*(scale>3?.55:1);
      c.strokeStyle=color;
      const steps=width>.31?21:6;
      let p=at(0);
      for(let i=1;i<=steps;i++){
        const q=at(i/steps);
        c.lineWidth=width*scale*(1.02-.81*i/steps);
        c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();
        p=q;
      }
    }
  }
  c.globalAlpha=1;
}

// Correlated pigment and relief stay attached to the leaf in UV space.
// Interpolate seeded fields once, without a per-frame noise texture pass.
function field(random){
  const values=new Float32Array(size*size);
  for(const [span,weight] of [[256,.64],[128,.47],[64,.38],[32,.26],[16,.18],[8,.13],[4,.09]]){
    const n=size/span+1;
    const seeds=Float32Array.from({length:n*n},()=>random()-.5);
    const blend=Float32Array.from({length:span},(_,i)=>smooth(i/span));
    for(let y=0;y<size;y++){
      const f=blend[y%span];
      let k=y*size;
      for(let x=0;x<n-1;x++){
        const j=Math.floor(y/span)*n+x;
        const a=mix(seeds[j],seeds[j+n],f)*weight;
        const b=mix(seeds[j+1],seeds[j+n+1],f)*weight;
        for(let u=0;u<span;u++)values[k++]+=mix(a,b,blend[u]);
      }
    }
  }
  return values;
}

// A fine, irregular mesh of minor veins between the main ribs. Warp the
// cells slightly with the pigment field to avoid a regular lattice.
function areoles(random){
  const row=96;
  const points=Float32Array.from({length:row*row*2},()=>.08+.84*random());
  return (u,v)=>{
    const ix=Math.floor(u),iy=Math.floor(v);
    let nearest=10,second=10;
    for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
      const k=(j*row+i)*2;
      const x=i+points[k]-u,y=j+points[k+1]-v;
      const d=x*x+y*y;
      if(d<nearest){second=nearest;nearest=d;}
      else if(d<second)second=d;
    }
    return Math.max(0,1-8*(second-nearest));
  };
}

export function leafSurface(kind,shapes){
  const side=Math.sqrt(shapes.length);
  const data=new Uint8ClampedArray(size*size*shapes.length*4);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  for(const [tile,{contour,tips,bend,holes=[]}] of shapes.entries()){
    const random=rng(619+tile*337);
    c.clearRect(0,0,size,size);
    c.save();c.scale(8,8);
    c.beginPath();c.moveTo(...contour[0]);
    for(const p of contour)c.lineTo(...p);
    c.closePath();
    c.fillStyle=c.strokeStyle='#727f00';
    c.fill();c.lineWidth=.21;c.stroke();
    c.save();c.clip();
    network(c,kind,tips,random);
    // Concentrated colour along the margin and small patches of senescence.
    c.globalAlpha=.45;
    c.beginPath();c.moveTo(...contour[0]);
    for(const p of contour)c.lineTo(...p);
    c.closePath();c.strokeStyle='#6d4400';c.lineWidth=.73;c.stroke();
    for(let i=0;i<290;i++){
      const x=random()*128,y=random()*111;
      const r=.055+random()**5*.80;
      c.beginPath();c.ellipse(x,y,r,r*(.45+.52*random()),x+y,0,Math.PI*2);
      c.fillStyle='#522400';c.globalAlpha=.18+.55*random();c.fill();
    }
    for(const hole of holes){
      c.globalAlpha=1;
      c.beginPath();c.moveTo(...hole[0]);
      for(const p of hole)c.lineTo(...p);
      c.closePath();
      c.strokeStyle='#984201';c.lineWidth=1.14;c.stroke();
      c.strokeStyle='#521200';c.lineWidth=.31;c.stroke();
      c.globalCompositeOperation='destination-out';
      c.fill();c.globalCompositeOperation='source-over';
    }
    c.restore();
    c.beginPath();c.moveTo(64,128);c.quadraticCurveTo(64+bend,117,64,99);
    c.strokeStyle='#664732';c.lineWidth=2.33;c.stroke();
    c.strokeStyle='#bd9367';c.lineWidth=1.04;c.stroke();
    c.restore();

    const image=c.getImageData(0,0,size,size).data;
    const texture=field(random),cells=areoles(random);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const j=x+size*y,i=j*4;
      const out=((y+Math.floor(tile/side)*size)*size*side+(tile%side)*size+x)*4;
      if(!image[i+3]){
        data[out]=114;data[out+1]=127;
        continue;
      }
      const n=texture[j],grain=random()-.5;
      const net=cells(3+x/12+.42*n,3+y/14+.36*texture[y+size*x]);
      const ridge=image[i+2]/255;
      data[out]=image[i]+n*29+grain*6+net*22;
      data[out+1]=image[i+1]+(1-ridge)*((n+.07)*127+grain*24+net*15-30*y/size);
      data[out+2]=image[i+2]+net*(1-ridge)*57;
      data[out+3]=image[i+3];
    }
  }
  return new Uint8Array(data.buffer);
}
