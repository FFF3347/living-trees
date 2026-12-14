import {Vector3,DataTexture,RedFormat,LinearFilter} from 'three';
import {rng,clamp} from '../lib/tree.js';

const TAU=2*Math.PI;
export const stemSides=256;
const sides=stemSides,neck=.29;
const up=new Vector3(0,1,0);
const gauss=x=>Math.exp(-x*x);

// The longitudinal grain bends around the shoulder of a bough and flows
// into the root flutes. Keep it in rest space as the skeleton bends.
export function stemUV(turn,height){
  const a=TAU*turn;
  return [
    turn+.174+.017*Math.sin(1.86*height+a)+.009*Math.cos(3*a-.9*height),
    .17+.636*height+.034*Math.sin(2*a+height*.74)+.009*Math.sin(5*a-height*1.65)
  ];
}

function profile(a,h,phase){
  const flute=.5+.5*Math.cos(7*(Math.PI/2-a)+phase+.62*h);
  return 1+.044*Math.sin(3*a-.56*h)+.024*Math.cos(5*a+.9*h)
    +.014*Math.sin(9*a-1.8*h)+.008*Math.cos(16*a+.76*h)
    +(.14+.36*flute)*Math.exp(-h*4.55);
}

// Dense rings only on the main shaft. An intermediate ring interpolates
// adjacent pose-table entries, without adding a joint to the simulation.
export function stemMesh(sim,{position,normal,uv,index,segment,woodAxis,ageShade,barkSkin},growth){
  const chain=sim.branches[0];
  const phase=rng(sim.seed)()*TAU;
  const boughs=new Map();
  for(const [a] of sim.branches)if(a.order===1){
    const shoot=growth?.spans[a.id];
    boughs.set(a.parent.id,{r0:a.r0,dir:shoot?shoot.direction(0,new Vector3()):a.dir,
      load:shoot?.plan.load??.5});
  }
  const x=new Vector3(0,0,1);
  const axis=new Vector3(),tangent=new Vector3(),radial=new Vector3();
  const cross=new Vector3();
  const rows=[];
  let run=0;
  for(let i=0;i<chain.length;i++){
    const node=chain[i],next=chain[i+1]||node;
    const above=next.dir.clone().add(node.dir).normalize();
    const below=i?chain[i-1].dir.clone().add(node.dir).normalize():up;
    const n=Math.ceil(node.fullLength/(i<5?.0055:i<10?.010:i<13?.022:.042));
    const r0=i?chain[i-1].r1:node.r0;
    for(let k=i?1:0;k<=n;k++){
      const t=k/n,lift=i?0:neck*(1-t),h=run+node.fullLength*t+lift;
      const center=node.rest.clone().addScaledVector(node.dir,node.fullLength*(t-1));
      const start=segment.length;
      rows.push({start,center});
      axis.copy(below).lerp(above,t).normalize();
      x.addScaledVector(axis,-axis.dot(x)).normalize();
      tangent.crossVectors(axis,x);
      const radius=r0+(node.r1-r0)*t;
      const strength=clamp((radius-.035)/.15,0,1);
      for(let j=0;j<=sides;j++){
        const u=j/sides,a=(j%sides)*TAU/sides;
        radial.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(tangent,Math.sin(a));
        // Asymmetric lobes, eccentric grain and taper above the root crown.
        let bulge=profile(a,h,phase);
        let bend=0,shade=1;
        for(let m=i-1;m<=i;m++){
          const arm=boughs.get(m);
          if(!arm)continue;
          const delta=h-run-(m===i?node.fullLength:0);
          const lateral=arm.dir.dot(radial);
          if(lateral<=0)continue;
          const offset=arm.dir.dot(cross.crossVectors(radial,axis));
          const rise=arm.dir.dot(axis);
          const width=arm.r0*1.85;
          const y=(delta-radius*rise)/width;
          const w=gauss(y)*gauss(offset*radius/width)*lateral;
          // Broader shoulders under long cantilevers and paired ribs
          // straddling the shallow groove above each insertion.
          const spread=offset*radius/width;
          const buttress=gauss((y+.68)*1.16)*gauss(spread*1.52)*lateral;
          const ridge=gauss((Math.abs(spread)-.45)*4.8)*gauss((y-.71)*2.28)*lateral;
          bulge+=.22*w+(.064+.128*arm.load)*buttress+.084*ridge;
          bend+=.084*offset*w;
          shade-=.25*w+.14*buttress;
        }
        const d=radius*bulge;
        position.push(radial.x*d,radial.y*d+lift,radial.z*d);
        normal.push(0,0,0);
        uv.push(...stemUV(u+bend,h));
        segment.push(node.id);
        barkSkin.push(t,.060*strength);
        ageShade.push(clamp((radius-.016)*11,0,1),shade);
        woodAxis.push(0);
        if(k&&j){
          const b=start+j,p=b-sides-1;
          index.push(p-1,p,b,p-1,b,b-1);
        }
      }
    }
    run+=node.fullLength;
  }
  stemNormals(rows,position,normal);
  return rows;
}

export function stemNormals(rows,position,normal){
  const tangent=new Vector3(),axis=new Vector3(),ringNormal=new Vector3();
  // Differentiate on the surface, not the cylindrical proxy. Identical
  // neighbours on both copies of the wrap ensure a continuous lighting seam.
  const last=rows.length-1,tmp=new Vector3();
  for(let i=0;i<=last;i++){
    const {start}=rows[i],lo=rows[Math.max(i-1,0)],hi=rows[Math.min(i+1,last)];
    for(let j=0;j<=sides;j++){
      const p=start+(j+sides-1)%sides,q=start+(j+1)%sides;
      tangent.fromArray(position,3*q).sub(tmp.fromArray(position,3*p));
      axis.fromArray(position,3*(hi.start+j)).add(hi.center)
        .sub(tmp.fromArray(position,3*(lo.start+j))).sub(lo.center);
      ringNormal.crossVectors(tangent,axis).normalize().toArray(normal,3*(start+j));
    }
  }
}

// One continuous surface from the first stem ring to the buried root tips.
// Ground elevation is read at the final XZ of every vertex, in metres.
// Only the root shell needs refitting when the tree changes thickness.
function roots(seed){
  const random=rng(seed),phase=random()*TAU;
  const roots=Array.from({length:7},(_,i)=>({
    a:Math.PI/2-(i*TAU-phase)/7,
    end:3.06+random()*2.52, width:.33+.25*random(),
    rise:.49+.32*random(),bend:random()-.5,
    fork:(random()>.5?-1:1)*(.43+.27*random()),start:2.2+random()*.8,
    noise:TAU*random()
  }));
  function crest(a,d){
    let h=0;
    for(const root of roots){
      const t=clamp((d-1)/(root.end-1),0,1);
      if(t===1)continue;
      const wave=Math.sin(t*8+root.noise),swing=(.60*root.bend+.14*wave)*t;
      const delta=a-root.a-swing;
      if(Math.cos(delta)<.65)continue;
      const x=d*Math.sin(delta),width=root.width*(1-.57*t)*(1+.12*wave);
      const primary=gauss(x/width);
      const split=Math.max(0,d-root.start);
      const side=.69*gauss((x-split*root.fork)/(.58*width));
      const ridge=Math.max(primary,side)+.10*Math.min(primary,side);
      h=Math.max(h,ridge*root.rise*(1-t)**1.12*(1+.125*Math.sin(root.noise+14*t)));
    }
    return h;
  }
  return {crest,phase};
}

const clearance=(d,ridge)=>ridge-.112-.032*Math.max(0,d-3);

export function rootShell(sim,scale){
  const {phase,crest}=roots(sim.seed);
  const r=sim.nodes[0].r0;
  const positions=[],indices=[],shade=[],uv=[],strength=[];
  const width=2*sides,steps=60;
  for(let row=0;row<=steps;row++){
    const size=row?width:sides;
    for(let j=0;j<=size;j++){
      const u=j/size,a=TAU*(j%size)/size;
      const top=profile(a,neck,phase);
      // Dense sampling in the concave transition under the collar.
      const t=Math.min(1,row/14);
      const d=top+(1.83-top)*t**1.58+Math.max(0,row-14)*.092;
      const x=r*d*Math.sin(a),z=r*d*Math.cos(a);
      const grade=sim.surface?sim.surface.heightAt(x*scale,z*scale):0;
      if(!Number.isFinite(grade))throw new RangeError('Root leaves the terrain');
      const ridge=crest(a,d);
      const soil=grade/scale;
      const gap=r*clearance(d,ridge);
      const form=1-(1-t)**1.65;
      const y=(1-form)*neck+form*soil+form*gap;
      const darkness=1-form*(1-clamp(gap/(.48*r),0,1));
      const id=shade.length;
      positions.push(x,y,z);
      const s=stemUV(u,neck-t*neck-(d-top)*r*.59);
      uv.push(s[0]-.031*t*Math.sin(7*(Math.PI/2-a)+phase)*Math.min(2,d-1),s[1]);
      shade.push((.21+.79*Math.sqrt(darkness))*(1-.41*t));
      strength.push(.060*darkness*(1-.48*t));
      if(!row||!j)continue;
      const p=id-size-1;
      if(row===1){
        const k=Math.floor((j-1)/2);
        indices.push(k,id-1,id);
        if(!(j%2))indices.push(k,id,k+1);
      }else indices.push(p-1,id-1,id,p-1,id,p);
    }
  }
  return {positions,indices,shade,uv,strength};
}

// Occlusion under a tree on a flat receiver. Project the same spreading
// ridges used by the mesh and integrate their coverage at two radii.
export function rootContact(sim){
  const {crest}=roots(sim.seed),r=sim.nodes[0].r0;
  const size=384,mask=new Float32Array(size*size);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=((i+.5)/size-.5)*4/r,z=((j+.5)/size-.5)*4/r;
    const d=Math.hypot(x,z);
    if(d>6)continue;
    const gap=clearance(d,crest(Math.atan2(x,z),d));
    mask[j*size+i]=Math.max(clamp((1.77-d)*3,0,1),clamp(.59+gap*3.7,0,1));
  }
  const work=new Float32Array(mask.length);
  function integrate(radius){
    // Two separable running means. The outer border is empty.
    for(const stride of [1,size]){
      for(let y=0;y<size;y++){
        const offset=stride===1?size*y:y;
        let sum=0;
        for(let x=-radius;x<size;x++){
          if(x+radius<size)sum+=mask[offset+(x+radius)*stride];
          if(x>radius)sum-=mask[offset+(x-radius-1)*stride];
          if(x>=0)work[offset+x*stride]=sum/(2*radius+1);
        }
      }
      mask.set(work);
    }
  }
  // Horizontal then vertical, twice for a soft falloff at the soil.
  integrate(2);
  const contact=mask.slice();
  integrate(8);
  const pixels=Uint8Array.from(mask,(v,i)=>Math.round(255*clamp(.58*contact[i]+.42*v,0,1)));
  const texture=new DataTexture(pixels,size,size,RedFormat);
  texture.magFilter=texture.minFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

// Earlier direct imports from the maple study.
export {stemMesh as mapleStem,rootShell as mapleFoot};
