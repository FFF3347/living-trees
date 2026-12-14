import {Vector3} from '../lib/three.core.min.js';
import {supportBlade} from './blade-ground.js';
import {windState,orientInWind} from '../lib/orientation.js';
import {laminaMasks,testPair} from '../lib/surface-audit.js';

const V=()=>new Vector3();
const clamp=(x,b)=>Math.min(b,Math.max(-b,x));
const rows=[0,.24,.62,1];
const triangles=[];
for(let y=0;y<3;y++)for(let x=0;x<2;x++){
  const i=y*3+x;
  triangles.push(i,i+1,i+3,i+1,i+4,i+3);
}

// The hinge, blade curvature and torsion are independent coordinates.
// Backward Euler against a moving rest pose with a compliant spring.
export function integrate(q,v,target,f,d,h){
  return (v+h*f*f*(target-q))/(1+2*d*f*h+f*f*h*h);
}

// Change of a contact point for a unit change of angle, curvature and twist.
// Use the triangle's interpolated weights, including the rigid petiole.
function jacobian(b,x,y,tri,verts,old,offset){
  const row=Math.floor(tri/4),col=(tri>>1)&1;
  let u=(x+.5)*2-col,v=(y-rows[row])/(rows[row+1]-rows[row]);
  const j=b.j;
  j.hinge.set(0,0,0);j.velocity.set(0,0,0);
  let curve=0,roll=0;
  const upper=tri&1;
  for(let k=0;k<3;k++){
    const i=triangles[3*tri+k],p=offset+3*i;
    const w=upper?(k===0?1-v:k===1?u+v-1:1-u):(k===0?1-u-v:k===1?u:v);
    const s=rows[Math.floor(i/3)],r=(i%3-1)*.5;
    const t=Math.max(0,s-.24);
    const z=(Math.abs(r)*.23-.16*s)*s+r*s*b.roll+.5*b.curve*t*t;
    j.hinge.addScaledVector(b.side,t*w).addScaledVector(b.forward,-z*w);
    curve+=w*.5*t*t;roll+=w*s*r;
    j.velocity.x+=(verts[p]-old[p])*w;
    j.velocity.y+=(verts[p+1]-old[p+1])*w;
    j.velocity.z+=(verts[p+2]-old[p+2])*w;
  }
  j.curve.copy(b.side).multiplyScalar(curve);
  j.roll.copy(b.side).multiplyScalar(roll);
  return j;
}
// A pressure near the midrib mostly rotates the blade. The margin can
// yield in torsion. The same inverse stiffnesses enter both calculations.
const bendWeight=2,twistWeight=4;
function project(b,dir,sign){
  const j=b.j;
  j.h=j.hinge.dot(dir)*sign;
  j.c=j.curve.dot(dir)*sign;
  j.t=j.roll.dot(dir)*sign;
  return b.compliance*(j.h*j.h+bendWeight*j.c*j.c+twistWeight*j.t*j.t);
}
function displace(b,impulse){
  const j=b.j,w=impulse*b.compliance;
  b.theta=clamp(b.theta+j.h*w-b.free,.72)+b.free;
  b.curve=clamp(b.curve+bendWeight*j.c*w,.94);
  b.roll=clamp(b.roll+twistWeight*j.t*w,.90);
}

// For each triangle, find lower bounds on the three barycentric weights
// over opaque 8×8 mask blocks. Each occupied point lies in the smaller
// triangle w = minWeight + (1 - sum(minWeight)) * barycentric. Empty
// triangles can be culled. Retain the full mesh for the exact cutout test.
function materialBounds(blocks){
  const bounds=new Float64Array(12*4);
  for(let i=0;i<12;i++){
    const row=i>>2,col=(i>>1)&1,dy=rows[row+1]-rows[row];
    let a=1,b=1,c=1;
    for(let k=0;k<blocks.length;k++){
      if(blocks[k])continue;
      const x=(k&127)/64-col,y=(1-(k>>7)/128-rows[row])/dy;
      const x1=x+1/64,y0=y-1/(128*dy);
      if(x1<0||x>1||y<0||y0>1)continue;
      if(i&1){
        if(x1+y<1)continue;
        a=Math.min(a,1-y);b=Math.min(b,x+y0-1);c=Math.min(c,1-x1);
      }else{
        if(x+y0>1)continue;
        a=Math.min(a,1-x1-y);b=Math.min(b,x);c=Math.min(c,y0);
      }
    }
    a=Math.max(0,a-1e-7);b=Math.max(0,b-1e-7);c=Math.max(0,c-1e-7);
    bounds.set([a,b,c,1-a-b-c],4*i);
  }
  return bounds;
}

// A Chebyshev distance field on 8x8 blocks. A segment advances by
// less than one texel per sample in either UV direction. Jumping over
// completely empty intervening blocks cannot hide a narrow tooth.
const jumpTables=new WeakMap();
function accelerate(source){
  if(jumpTables.has(source))return jumpTables.get(source);
  const mask=source.subarray(0);
  const a=mask.jump=new Uint16Array(128*128).fill(128);
  for(let i=0;i<source.length;i++)if(source[i])a[((i>>13)<<7)+((i>>3)&127)]=0;
  mask.bounds=materialBounds(a);
  for(const step of [1,-1])for(let i=step===1?0:a.length-1;i>=0&&i<a.length;i+=step){
    const row=i-step*128;
    if(row>=0&&row<a.length)a[i]=Math.min(a[i],1+a[row]);
    if((i&127)!==(step===1?0:127)){
      a[i]=Math.min(a[i],1+a[i-step]);
      if(row>=0&&row<a.length)a[i]=Math.min(a[i],1+a[row-step]);
    }
    if((i&127)!==(step===1?127:0)&&row>=0&&row<a.length)a[i]=Math.min(a[i],1+a[row+step]);
  }
  for(let k=0;k<a.length;k++)a[k]=8*Math.max(0,a[k]-1);
  jumpTables.set(source,mask);
  return mask;
}

export class BladeSurfaceSolver {
  constructor(tree,geometry,friction,indices=null){
    this.friction=friction;
    const a=geometry.attributes,all=geometry.userData.contact.blades;
    const blades=indices?indices.map(i=>all[i]):all;
    const n=blades.length;
    // A local solve can read the original crown directly. Only the four
    // shelter samples need remapping because orientInWind uses a local slot.
    this.shelter=indices?new Float32Array(4*n):a.shelter.array;
    if(indices)for(let i=0;i<n;i++)this.shelter.set(a.shelter.array.subarray(4*indices[i],4*indices[i]+4),4*i);
    this.blades=blades.map((b,id)=>({...b,id,sourceId:b.sourceId??b.id,origin:V(),across:V().fromArray(a.across.array,3*b.id),
      rest:V().fromArray(a.forward.array,3*b.id),axisX:V(),axisY:V(),axisZ:V(),side:V(),forward:V(),
      compliance:Math.max(.45,Math.min(1.8,(b.L/.166)**2)),rate:0,cRate:0,tRate:0,
      j:{hinge:V(),curve:V(),roll:V(),velocity:V()}}));
    this.surface=tree.surface;
    this.vertex=V();
    this.masks=laminaMasks(tree.species,!!a.folio).map(accelerate);
    this.tiles=blades.map(b=>this.masks[a.folio?.array[b.id]??a.tile.getX(b.id)+2*(1-a.tile.getY(b.id))]);
    this.order=this.blades.map(b=>b.id);
    this.flex=new Float32Array(n*2);this.twist=new Float32Array(n);this.bend=new Float32Array(n);
    this.vertices=new Float64Array(36*n);this.old=this.vertices.slice();
    this.planes=new Float64Array(120*n);this.bounds=new Float64Array(6*n);
    this.touch={};this.direction=V();this.tangent=V();this.delta=V();this.normal=V();
    this.retry=[];this.history=new Map();this.tick=0;
  }
  clear(){this.history.clear();this.retry.length=0;}
  hasContact(i,j){
    const key=Math.min(i,j)*this.blades.length+Math.max(i,j);
    return this.history.get(key)?.tick===this.tick;
  }
  // Full folded surface, same vertices as the shadow and colour passes.
  mesh(b){
    const data=this.vertices,planes=this.planes,box=this.bounds,i=b.id;
    const sn=Math.sin(b.theta),cs=Math.cos(b.theta);
    const fy=b.forward.copy(b.axisY).multiplyScalar(cs).addScaledVector(b.axisZ,sn);
    const fz=b.side.copy(b.axisZ).multiplyScalar(cs).addScaledVector(b.axisY,-sn);
    const fx=b.axisX,o=b.origin,p=b.stalk;
    let q=i*36,loX=Infinity,loY=Infinity,loZ=Infinity,hiX=-Infinity,hiY=-Infinity,hiZ=-Infinity;
    for(let j=0;j<4;j++){
      const s=rows[j],t=Math.max(0,s-.24),k=j?1:0;
      for(let x=-.5;x<=.5;x+=.5){
        const z=(Math.abs(x)*.23-.16*s)*s+x*s*b.roll+.5*b.curve*t*t;
        const v=this.vertex.set(o.x+k*p.x+x*fx.x+t*fy.x+z*fz.x,
          o.y+k*p.y+x*fx.y+t*fy.y+z*fz.y,o.z+k*p.z+x*fx.z+t*fy.z+z*fz.z);
        if(this.surface||v.y<.013)supportBlade(this.surface,o,v);
        const X=data[q++]=v.x,Y=data[q++]=v.y,Z=data[q++]=v.z;
        loX=Math.min(loX,X);loY=Math.min(loY,Y);loZ=Math.min(loZ,Z);
        hiX=Math.max(hiX,X);hiY=Math.max(hiY,Y);hiZ=Math.max(hiZ,Z);
      }
    }
    const l=6*i;
    box[l]=loX;box[l+1]=loY;box[l+2]=loZ;
    box[l+3]=hiX;box[l+4]=hiY;box[l+5]=hiZ;
    const limits=this.tiles[i].bounds;
    for(let j=0;j<12;j++){
      const a=36*i+3*triangles[j*3],d=36*i+3*triangles[j*3+1],e=36*i+3*triangles[j*3+2];
      const u=data[d]-data[a],v=data[d+1]-data[a+1],w=data[d+2]-data[a+2];
      const x=data[e]-data[a],y=data[e+1]-data[a+1],z=data[e+2]-data[a+2],k=120*i+10*j;
      const nx=planes[k]=v*z-w*y,ny=planes[k+1]=w*x-u*z,nz=planes[k+2]=u*y-v*x;
      planes[k+3]=-nx*data[a]-ny*data[a+1]-nz*data[a+2];
      const m=j*4,s=limits[m+3];
      for(let h=0;h<3;h++){
        const A=data[a+h],B=data[d+h],C=data[e+h];
        const base=limits[m]*A+limits[m+1]*B+limits[m+2]*C;
        planes[k+4+h]=s<0?Infinity:base+s*Math.min(A,B,C);
        planes[k+7+h]=s<0?-Infinity:base+s*Math.max(A,B,C);
      }
    }
  }
  hit(i,j,touch=null){
    return testPair(this.vertices,this.planes,this.bounds,i,j,this.tiles[i],this.tiles[j],null,touch);
  }
  resolve(i,j,h,initial,cleanup=false){
    const t=this.touch,a=this.blades[i],b=this.blades[j];
    if(!this.hit(i,j,t))return;
    const key=i*this.blades.length+j,prev=this.history.get(key);
    if(!cleanup)this.contacts++;
    const ja=jacobian(a,t.ax,t.ay,t.ta,this.vertices,this.old,i*36);
    const jb=jacobian(b,t.bx,t.by,t.tb,this.vertices,this.old,j*36);
    // Pick the face with the larger response. Retain its contact side
    // through subsequent frames to avoid a jump to the opposite side.
    const dir=this.direction.fromArray(this.planes,i*120+t.ta*10).normalize();
    const alt=this.normal.fromArray(this.planes,j*120+t.tb*10).normalize();
    const w1=project(a,dir,1)+project(b,dir,-1);
    const w2=project(a,alt,1)+project(b,alt,-1);
    if(w2>w1)dir.copy(alt);
    const velocity=this.delta.subVectors(ja.velocity,jb.velocity);
    const persistent=prev&&this.tick-prev.tick<=3;
    if(persistent){
      if(dir.dot(prev.normal)<0)dir.negate();
      // Adjacent triangles need not have the same normal. Carry the load
      // across that seam while the patch moves over the folded surface.
      dir.lerp(prev.normal,.37).normalize();
    }else if(!initial&&velocity.dot(dir)>0)dir.negate();
    const w=project(a,dir,1)+project(b,dir,-1);
    if(w<1e-8)return;
    const a0=a.theta,a1=a.curve,a2=a.roll,b0=b.theta,b1=b.curve,b2=b.roll;
    const restore=()=>{a.theta=a0;a.curve=a1;a.roll=a2;b.theta=b0;b.curve=b1;b.roll=b2;};
    const span=Math.sqrt(w);
    // Spend a smaller correction budget on secondary contacts in a cluster.
    const limit=initial?.46:Math.min(.22,h*(cleanup?1.2:3.2));
    const test=step=>{
      restore();
      displace(a,step);displace(b,step);
      this.mesh(a);this.mesh(b);
      return !this.hit(i,j);
    };
    // Use the normal travel of the two material points to bracket separation.
    // Search only on contact and re-test the mask even for small corrections.
    let impulse=0,sign=1,clear=false;
    const approach=Math.max(0,-velocity.dot(dir))/span;
    const first=initial?.023:Math.max(.005,Math.min(.023,1.3*approach+.001));
    for(const amount of [first,.067,.14,.27,.46]){
      impulse=amount/span;
      if(test(impulse)){clear=true;break;}
      if((!persistent||amount>=.14)&&test(-impulse)){sign=-1;clear=true;break;}
    }
    if(!clear||impulse*span>limit){
      impulse=(clear?limit:Math.min(.026,limit))/span;
      clear=test(impulse*sign);
    }
    if(clear){
      let low=0,high=impulse;
      for(let attempt=0;attempt<7&&(high-low)*span>.001;attempt++){
        const mid=(low+high)*.5;
        if(test(mid*sign))high=mid;else low=mid;
      }
      // A small separation keeps the teeth on the margin from chattering.
      const safe=Math.min(impulse,high+.0012/span);
      impulse=test(safe*sign)?safe:high;
      if(impulse!==safe)test(impulse*sign);
    }
    dir.multiplyScalar(sign);
    const mem=prev||{normal:V(),point:V()};
    mem.point.set(t.px,t.py,t.pz);
    if(mem.tick!==this.tick)mem.sliding=false;
    mem.normal.copy(dir);mem.tick=this.tick;
    if(clear&&!cleanup)this.retry.push(i,j);
    this.history.set(key,mem);
    a.heat=b.heat=1;
    if(initial||cleanup||!this.friction)return;

    const vn=velocity.dot(dir);
    const tangent=this.tangent.copy(velocity).addScaledVector(dir,-vn);
    const slip=tangent.length();
    if(slip<=1e-7)return;
    tangent.multiplyScalar(1/slip);
    const wt=project(a,tangent,1)+project(b,tangent,-1);
    if(wt<=1e-9)return;
    // The smooth Coulomb cap resists small slips and lets larger ones glide.
    // Roll back friction alone if it pushes one of the lobes back through.
    const bound=this.friction*impulse;
    const friction=Number.isFinite(bound)?bound*Math.tanh((slip/wt)/bound):slip/wt;
    const aa=a.theta,ac=a.curve,ar=a.roll,ba=b.theta,bc=b.curve,br=b.roll;
    displace(a,-friction);displace(b,-friction);
    this.mesh(a);this.mesh(b);
    if(clear&&this.hit(i,j)){
      a.theta=aa;a.curve=ac;a.roll=ar;b.theta=ba;b.curve=bc;b.roll=br;
      this.mesh(a);this.mesh(b);
    }else{
      mem.sliding=true;this.sliding++;this.drag+=friction*wt;
    }
  }
  step(tree,dt){
    const initial=!Number.isFinite(dt)||dt<0||dt>.2;
    const h=initial?1/60:Math.max(dt,1e-5);
    if(initial)this.history.clear();
    this.old.set(this.vertices);
    this.tick++;this.contacts=0;this.sliding=0;this.drag=0;
    const field=windState(tree);
    for(const b of this.blades){
      const n=tree.nodes[b.node],scale=Math.sqrt(tree.settings.foliage*n.thickness);
      b.active=scale>1e-4;
      if(!b.active){b.theta=undefined;this.flex[2*b.id]=this.flex[2*b.id+1]=this.bend[b.id]=this.twist[b.id]=0;continue;}
      const free=b.free=orientInWind(n,b,field,this.shelter);
      if(!b.stalk)b.stalk=V();
      b.origin.copy(b.stem).multiplyScalar(n.length/n.fullLength).applyQuaternion(n.frame).add(n.end);
      b.stalk.copy(b.petiole).applyQuaternion(n.frame).multiplyScalar(scale);
      b.axisX.copy(b.across).applyQuaternion(n.frame).multiplyScalar(scale);
      b.axisY.copy(b.rest).applyQuaternion(n.frame).multiplyScalar(scale);
      b.axisZ.crossVectors(b.axisX,b.axisY).divideScalar(Math.max(.001*scale,b.axisX.length()));
      const curve=.43*free+.26*b.twist;
      if(initial||b.theta===undefined){
        b.theta=free;b.curve=curve;b.roll=b.twist;b.rate=b.cRate=b.tRate=0;b.heat=0;
      }
      // A loaded blade yields to its neighbour. As the pressure fades, the
      // three underdamped modes recover their free wind response separately.
      const support=b.heat;
      b.heat*=Math.exp(-9*h);
      b.last=b.theta;b.lastC=b.curve;b.lastT=b.roll;
      const freq=22/Math.sqrt(b.compliance)*(1-.44*support);
      b.theta+=h*integrate(b.theta,b.rate,free,freq,.65-.10*support,h);
      b.curve+=h*integrate(b.curve,b.cRate,curve,freq*1.42,.51-.16*support,h);
      b.roll+=h*integrate(b.roll,b.tRate,b.twist,freq*1.18,.53-.20*support,h);
      this.mesh(b);
    }
    const order=this.order,box=this.bounds;
    const retry=this.retry;
    retry.length=0;
    order.sort((i,j)=>box[6*i]-box[6*j]);
    for(let k=0;k<order.length;k++){
      const a=order[k],u=a*6;
      if(!this.blades[a].active)continue;
      for(let l=k+1;l<order.length;l++){
        const b=order[l],v=b*6;
        if(box[u+3]+.004<box[v])break;
        if(!this.blades[b].active||box[v+3]<box[u]||box[u+4]<box[v+1]||box[v+4]<box[u+1]||
           box[u+5]<box[v+2]||box[v+5]<box[u+2])continue;
        const i=Math.min(a,b),j=Math.max(a,b);
        this.resolve(i,j,h,initial);
      }
    }
    // A later contact can move a blade through its earlier neighbour.
    // Recheck affected pairs in reverse order without doubling friction.
    for(let k=retry.length-2;k>=0;k-=2)this.resolve(retry[k],retry[k+1],h,initial,true);
    for(const b of this.blades)if(b.active){
      const i=b.id;
      b.rate=initial?0:clamp((b.theta-b.last)/h,3);
      b.cRate=initial?0:clamp((b.curve-b.lastC)/h,5);
      b.tRate=initial?0:clamp((b.roll-b.lastT)/h,6);
      this.flex[2*i]=b.theta;this.flex[2*i+1]=b.heat;
      this.twist[i]=b.roll;this.bend[i]=b.curve;
    }
    for(const [key,p] of this.history)if(this.tick-p.tick>4)this.history.delete(key);
  }
}
