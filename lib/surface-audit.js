// Offline measurement of the renderer's folded triangle mesh. All AABBs and
// all cutout tests are rebuilt from the requested pose. No solver pair list
// is used by this audit. The same routine can inspect just a selected twig.
import {Vector3} from './three.core.min.js';
import {supportBlade} from '../forest/blade-ground.js';
import {bladeGrid} from '../forest/leaf-curvature.js';
import {bladeMasks} from '../leaf.js';

const V=()=>new Vector3();
const tmp=V(),zero=V();
const Y=[0,.24,.62,1];
const {tri,uv}=bladeGrid();
const MAX=1e-9;

// Intersection of a triangle with a plane, parameterized by its dominant
// world coordinate. Keep UV endpoints on both triangles independently.
function planeSpan(verts,idx,offset,t,da,db,dc,axis,out) {
  const [a,b,c]=tri[t];
  let first=false;
  for(let k=0;k<3;k++){
    const f=k===0?da:k===1?db:dc,g=k===0?db:k===1?dc:da;
    if((f<0)===(g<0))continue;
    const i=k===0?a:k===1?b:c,j=k===0?b:k===1?c:a;
    const w=f/(f-g),base=offset+axis;
    const q=verts[base+i*3]*(1-w)+verts[base+j*3]*w;
    const u=uv[i][0]*(1-w)+uv[j][0]*w,v=uv[i][1]*(1-w)+uv[j][1]*w;
    if(!first){out[0]=q;out[1]=u;out[2]=v;first=true;}
    else{
      if(q<out[0]){
        out[3]=out[0];out[4]=out[1];out[5]=out[2];
        out[0]=q;out[1]=u;out[2]=v;
      }else{out[3]=q;out[4]=u;out[5]=v;}
      return;
    }
  }
}

const first=new Float64Array(6),second=new Float64Array(6);
function cutout(A,B,lo,hi,touch){
  const a=(lo-first[0])/(first[3]-first[0]),da=(hi-lo)/(first[3]-first[0]);
  const b=(lo-second[0])/(second[3]-second[0]),db=(hi-lo)/(second[3]-second[0]);
  const du=first[4]-first[1],dv=first[5]-first[2],dx=second[4]-second[1],dy=second[5]-second[2];
  const u=(first[1]+du*a)*1024,v=(first[2]+dv*a)*1024,x=(second[1]+dx*b)*1024,y=(second[2]+dy*b)*1024;
  const n=Math.ceil(1+1024*Math.max(Math.abs(du*da),Math.abs(dv*da),Math.abs(dx*db),Math.abs(dy*db)));
  const skipA=A.jump,skipB=B.jump;
  for(let k=0;k<n;k++){
    const q=(k+.5)/n;
    const i=(u+q*du*da*1024|0)+(v+q*dv*da*1024|0)*1024;
    if(!A[i]){
      if(skipA)k+=skipA[((i>>13)<<7)+((i>>3)&127)]||0;
      continue;
    }
    const j=(x+q*dx*db*1024|0)+(y+q*dy*db*1024|0)*1024;
    if(B[j]){
      if(touch){
        // Keep the sub-texel intersection for diagnostics. The dynamics
        // continue to use the centres of the two occupied texels.
        touch.u=u/1024+q*du*da;touch.v=v/1024+q*dv*da;
        touch.ax=(i%1024+.5)/1024-.5;touch.ay=1-((i>>10)+.5)/1024;
        touch.bx=(j%1024+.5)/1024-.5;touch.by=1-((j>>10)+.5)/1024;
      }
      return A[i]===2||B[j]===2?2:1;
    }
    if(skipB)k+=skipB[((j>>13)<<7)+((j>>3)&127)]||0;
  }
  return 0;
}

export function testPair(verts,planes,bounds,a,b,maskA,maskB,trace=null,touch=null) {
  const i0=a*36,j0=b*36;
  for(let i=0;i<12;i++){
    const k=a*120+i*10;
    if(planes[k+4]>bounds[6*b+3]||planes[k+7]<bounds[6*b]||
      planes[k+5]>bounds[6*b+4]||planes[k+8]<bounds[6*b+1]||
      planes[k+6]>bounds[6*b+5]||planes[k+9]<bounds[6*b+2])continue;
    const nx=planes[k],ny=planes[k+1],nz=planes[k+2],d=planes[k+3];
    const ia=i0+tri[i][0]*3,ib=i0+tri[i][1]*3,ic=i0+tri[i][2]*3;
    for(let j=0;j<12;j++){
      const l=b*120+j*10;
      if(planes[l+4]>planes[k+7]||planes[l+7]<planes[k+4]||
         planes[l+5]>planes[k+8]||planes[l+8]<planes[k+5]||
         planes[l+6]>planes[k+9]||planes[l+9]<planes[k+6])continue;
      const ja=j0+tri[j][0]*3,jb=j0+tri[j][1]*3,jc=j0+tri[j][2]*3;
      const fa=nx*verts[ja]+ny*verts[ja+1]+nz*verts[ja+2]+d;
      const fb=nx*verts[jb]+ny*verts[jb+1]+nz*verts[jb+2]+d;
      const fc=nx*verts[jc]+ny*verts[jc+1]+nz*verts[jc+2]+d;
      if((fa<0)===(fb<0)&&(fa<0)===(fc<0))continue;
      const hx=planes[l],hy=planes[l+1],hz=planes[l+2],r=planes[l+3];
      const ga=hx*verts[ia]+hy*verts[ia+1]+hz*verts[ia+2]+r;
      const gb=hx*verts[ib]+hy*verts[ib+1]+hz*verts[ib+2]+r;
      const gc=hx*verts[ic]+hy*verts[ic+1]+hz*verts[ic+2]+r;
      if((ga<0)===(gb<0)&&(ga<0)===(gc<0))continue;
      const x=Math.abs(ny*hz-nz*hy),y=Math.abs(nz*hx-nx*hz),z=Math.abs(nx*hy-ny*hx);
      const axis=x>y&&x>z?0:y>z?1:2;
      planeSpan(verts,a,i0,i,ga,gb,gc,axis,first);
      planeSpan(verts,b,j0,j,fa,fb,fc,axis,second);
      const lo=Math.max(first[0],second[0]),hi=Math.min(first[3],second[3]);
      if(hi-lo<=MAX)continue;
      if(trace){trace(i,j,first,second,lo,hi);continue;}
      const result=cutout(maskA,maskB,lo,hi,touch);
      if(result){
        if(touch){
          touch.ta=i;touch.tb=j;
          // Invert the first triangle's UV mapping, before any correction.
          const row=i>>2,fx=touch.u*2-((i>>1)&1),fy=(1-touch.v-Y[row])/(Y[row+1]-Y[row]);
          const wa=i&1?1-fy:1-fx-fy,wb=i&1?fx+fy-1:fx,wc=1-wa-wb;
          touch.px=wa*verts[ia]+wb*verts[ib]+wc*verts[ic];
          touch.py=wa*verts[ia+1]+wb*verts[ib+1]+wc*verts[ic+1];
          touch.pz=wa*verts[ia+2]+wb*verts[ib+2]+wc*verts[ic+2];
        }
        return result;
      }
    }
  }
  return 0;
}
function prepare(tree,geometry,ids,uncorrected) {
  const attrs=geometry.attributes;
  const N=ids.length;
  const vertices=new Float64Array(N*36),planes=new Float64Array(N*120),bounds=new Float64Array(N*6);
  const tiles=new Uint8Array(N);
  const petiole=V(),origin=V(),across=V(),forward=V(),normal=V(),blade=V(),bent=V(),world=V();
  let cell=.001;
  for(let u=0;u<N;u++){
    const id=ids[u],b=geometry.userData.contact.blades[id],node=tree.nodes[b.node];
    const scale=Math.sqrt(node.thickness*tree.settings.foliage);
    origin.copy(b.stem).multiplyScalar(node.length/node.fullLength).applyQuaternion(node.frame).add(node.end);
    across.fromArray(attrs.across.array,id*3).applyQuaternion(node.frame);
    forward.fromArray(attrs.forward.array,id*3).applyQuaternion(node.frame);
    normal.crossVectors(across,forward).multiplyScalar(1/Math.max(.001,across.length()));
    const angle=uncorrected?b.base:b.angle;
    blade.copy(forward).multiplyScalar(Math.cos(angle)).addScaledVector(normal,Math.sin(angle));
    bent.copy(normal).multiplyScalar(Math.cos(angle)).addScaledVector(forward,-Math.sin(angle));
    const phase=2*node.end.x+1.5*node.end.y+3*node.end.z+45*b.stem.x;
    const twist=attrs.windTwist?.array[id]??(Math.sin(tree.time*7.15+phase*6)*.097*Math.min(2,tree.speed/8));
    if(attrs.petiole)petiole.fromArray(attrs.petiole.array,3*id).applyQuaternion(node.frame);
    tiles[u]=attrs.folio?.array[id]??attrs.tile.array[2*id]+2*(1-attrs.tile.array[2*id+1]);
    const o=u*36;
    for(let j=0;j<12;j++){
      const x=uv[j][0]-.5,y=1-uv[j][1];
      const bend=uncorrected?0:(attrs.curvature?.array[id]??0);
      const z=(Math.abs(x)*.23-.16*y)*y+x*y*twist+.5*bend*Math.max(0,y-.24)**2;
      const dy=attrs.petiole?Math.max(0,y-.24):y;
      world.copy(origin).addScaledVector(petiole,scale*Math.min(1,y/.24)).addScaledVector(across,x*scale).addScaledVector(blade,dy*scale).addScaledVector(bent,z*scale);
      supportBlade(tree.surface,origin,world);
      world.toArray(vertices,o+3*j);
    }
    const q=u*6;
    bounds[q]=bounds[q+1]=bounds[q+2]=Infinity;
    bounds[q+3]=bounds[q+4]=bounds[q+5]=-Infinity;
    for(let j=0;j<12;j++){
      const i=u*120+j*10;
      const a=o+tri[j][0]*3,b=o+tri[j][1]*3,c=o+tri[j][2]*3;
      const ux=vertices[b]-vertices[a],uy=vertices[b+1]-vertices[a+1],uz=vertices[b+2]-vertices[a+2];
      const vx=vertices[c]-vertices[a],vy=vertices[c+1]-vertices[a+1],vz=vertices[c+2]-vertices[a+2];
      planes[i]=uy*vz-uz*vy;planes[i+1]=uz*vx-ux*vz;planes[i+2]=ux*vy-uy*vx;
      planes[i+3]=-planes[i]*vertices[a]-planes[i+1]*vertices[a+1]-planes[i+2]*vertices[a+2];
      for(let k=0;k<3;k++){
        const lo=planes[i+4+k]=Math.min(vertices[a+k],vertices[b+k],vertices[c+k]);
        const hi=planes[i+7+k]=Math.max(vertices[a+k],vertices[b+k],vertices[c+k]);
        bounds[q+k]=Math.min(bounds[q+k],lo);
        bounds[q+3+k]=Math.max(bounds[q+3+k],hi);
      }
    }
    for(let k=0;k<3;k++)cell=Math.max(cell,bounds[q+3+k]-bounds[q+k]);
  }
  return {vertices,planes,bounds,tiles,cell};
}

// Expose the independent folded mesh to offline motion measurements.
export {prepare as foldedSurfaces};

// A separate cache keeps the petiole intact in the ordinary studio audit.
const bare=new Map();
export function laminaMasks(kind,natural){
  const name=kind+Number(natural);
  if(!bare.has(name))bare.set(name,bladeMasks(kind,natural).map(mask=>mask.map(x=>x===1?1:0)));
  return bare.get(name);
}
export function surfaceAudit(tree,geometry,{ids=null,uncorrected=false,collect=false,laminaOnly=false}={}) {
  const chosen=ids||geometry.userData.contact.blades.filter(b=>b.r>.001).map(b=>b.id);
  const {vertices,planes,bounds,tiles,cell}=prepare(tree,geometry,chosen,uncorrected);
  const masks=(laminaOnly?laminaMasks:bladeMasks)(tree.species,!!geometry.attributes.folio);
  const N=chosen.length,inv=.5/cell;
  const heads=new Map(),next=new Int32Array(N);
  const touched=new Set(),pairs=collect?new Set():null;
  let candidates=0,hits=0,stems=0;
  for(let i=0;i<N;i++){
    const a=i*6;
    const key=Math.floor((bounds[a]+bounds[a+3])*inv)+257*Math.floor((bounds[a+1]+bounds[a+4])*inv)+66049*Math.floor((bounds[a+2]+bounds[a+5])*inv);
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
      let j=heads.get(key+dx+257*dy+66049*dz);
      if(j===undefined)continue;
      for(;j>=0;j=next[j]){
        const b=j*6;
        if(bounds[a]>bounds[b+3]||bounds[a+3]<bounds[b]||bounds[a+1]>bounds[b+4]||
           bounds[a+4]<bounds[b+1]||bounds[a+2]>bounds[b+5]||bounds[a+5]<bounds[b+2])continue;
        candidates++;
        const result=testPair(vertices,planes,bounds,i,j,masks[tiles[i]],masks[tiles[j]]);
        if(!result)continue;
        hits++;
        if(result===2)stems++;
        touched.add(chosen[i]);touched.add(chosen[j]);
        if(pairs)pairs.add(Math.max(chosen[i],chosen[j])*1e6+Math.min(chosen[i],chosen[j]));
      }
    }
    next[i]=heads.get(key)??-1;
    heads.set(key,i);
  }
  return {count:N,candidates,hits,stems,touched:touched.size,pairs};
}

// The inspection shot already isolates a pair geometrically. Refine that local
// solve against the two folded meshes every displayed frame, including motion
// between background solves. Keep the previous side of contact when possible.
export function refinePair(tree,g,pair) {
  const solver=g.userData.contact;
  const a=solver.blades[pair.a],b=solver.blades[pair.b];
  if(!a||!b||a.r<.001||b.r<.001)return;
  const aa=a.angle,bb=b.angle;
  const reverse=a.n.dot(b.n)>0?-1:1;
  const ids=[pair.a,pair.b];
  const dt=tree.time-pair.stamp;
  const old=Number.isFinite(dt)&&dt>=0&&dt<.5;
  const clamp=x=>Math.max(-.45,Math.min(.45,x));
  const set=(da,db)=>{
    a.angle=a.base+clamp(da);
    b.angle=b.base+clamp(db);
    solver.refreshBlade(tree,pair.a);
    solver.refreshBlade(tree,pair.b);
  };
  const intersect=()=>surfaceAudit(tree,g,{ids}).hits!==0;
  if(old&&dt===0){set(pair.da,pair.db);}
  else {
    const ca=aa-a.base, cb=bb-b.base;
    const alpha=old?1-Math.exp(-dt*7.5):1;
    const startA=old?pair.da+(ca-pair.da)*alpha:ca;
    const startB=old?pair.db+(cb-pair.db)*alpha:cb;
    set(startA,startB);
    const initial=intersect();
    pair.initial=initial;
    if(initial) {
      let best=Infinity,finalA=startA,finalB=startB;
      const side=pair.side||1;
      for(const amount of [.012,.025,.046,.078,.12,.17,.235,.32,.42]){
        for(const sign of [side,-side]){
          const delta=amount*sign;
          set(startA+delta,startB+delta*reverse);
          if(intersect())continue;
          const penalty=amount+(pair.side&&sign!==side?.11:0);
          if(penalty>=best)continue;
          best=penalty;
          finalA=a.angle-a.base;finalB=b.angle-b.base;
          pair.side=sign;
        }
        if(best<=amount)break;
      }
      set(finalA,finalB);
    }
    pair.stamp=tree.time;
    pair.da=a.angle-a.base;pair.db=b.angle-b.base;
  }
  pair.overlap=intersect();
  for(const id of ids){
    solver.flex[2*id]=solver.blades[id].angle;
    solver.flex[2*id+1]=pair.initial?1:solver.flex[2*id+1];
  }
  g.attributes.hinge.needsUpdate=true;
}

// Inspection-only. Traverse the same triangle/plane intervals as the audit,
// but retain *all* opaque lamina runs, not just the first successful texel.
// Each sample carries both material points through the corrected deformation.
export function contactPatch(tree,g,ids) {
  if(ids.length!==2)throw new RangeError('Select exactly two leaves');
  const before=prepare(tree,g,ids,true),after=prepare(tree,g,ids,false);
  const masks=bladeMasks(tree.species,!!g.attributes.folio);
  const A=masks[before.tiles[0]],B=masks[before.tiles[1]];
  const segments=[];
  function world(surface,blade,index,u,v){
    const [a,b,c]=tri[index], o=36*blade;
    const [x,y]=uv[a],dx=uv[b][0]-x,dy=uv[b][1]-y;
    const ex=uv[c][0]-x,ey=uv[c][1]-y,det=dx*ey-ex*dy;
    const f=((u-x)*ey-(v-y)*ex)/det,h=((v-y)*dx-(u-x)*dy)/det;
    return V().fromArray(surface.vertices,o+a*3).multiplyScalar(1-f-h)
      .addScaledVector(V().fromArray(surface.vertices,o+b*3),f)
      .addScaledVector(V().fromArray(surface.vertices,o+c*3),h);
  }
  function trace(i,j,a,b,lo,hi) {
    const u=(p,t,k)=>p[k]+(p[k+3]-p[k])*((lo+(hi-lo)*t-p[0])/(p[3]-p[0]));
    const n=Math.ceil(1+1024*Math.max(...[a,b].flatMap(p=>[1,2].map(k=>Math.abs(u(p,1,k)-u(p,0,k))))));
    const tile=(p,t)=>(u(p,t,1)*1024|0)+1024*(u(p,t,2)*1024|0);
    const sample=t=>{
      const [x,y,w,z]=[u(a,t,1),u(a,t,2),u(b,t,1),u(b,t,2)];
      return {pre:world(before,0,i,x,y),other:world(before,1,j,w,z),
        a:world(after,0,i,x,y),b:world(after,1,j,w,z)};
    };
    let low=-1;
    for(let k=0;k<=n;k++){
      const t=(k+.5)/n,inside=k<n&&A[tile(a,t)]===1&&B[tile(b,t)]===1;
      if(inside&&low<0)low=k;
      if(!inside&&low>=0){
        const first=sample((low+.5)/n),last=sample((k-.5)/n);
        segments.push({first,last,mid:sample((low+k)*.5/n),length:first.pre.distanceTo(last.pre)});
        low=-1;
      }
    }
  }
  testPair(before.vertices,before.planes,before.bounds,0,1,A,B,trace);
  // The closest sampled span to the length-weighted centre is less prone
  // to jumping across the contour than a longest-segment choice.
  const length=segments.reduce((v,s)=>v+s.length,0),center=V();
  for(const s of segments)center.addScaledVector(s.mid.pre,s.length/(length||1));
  let point=null,best=Infinity;
  for(const s of segments){
    const axis=V().subVectors(s.last.pre,s.first.pre);
    const k=Math.max(0,Math.min(1,V().subVectors(center,s.first.pre).dot(axis)/(axis.lengthSq()||1)));
    const pre=s.first.pre.clone().lerp(s.last.pre,k),cost=pre.distanceToSquared(center);
    if(cost>=best)continue;
    point={pre};best=cost;
    for(const key of ['other','a','b'])point[key]=s.first[key].clone().lerp(s.last[key],k);
  }
  return {segments,point,length};
}

// Intersect the corrected mesh with a plane. Walk the same binary lamina
// mask as the solver, so a hole or missing tooth also breaks the section.
export function bladeSection(vertices,mask,normal,offset,subdivisions=1){
  const {tri,uv}=bladeGrid(subdivisions);
  if(vertices.length!==uv.length*3)throw RangeError('Invalid surface size');
  const points=uv.map((_,i)=>V().fromArray(vertices,i*3));
  const distances=points.map(p=>p.dot(normal)-offset);
  const segments=[];
  for(const face of tri){
    const side=distances[face[0]]<0;
    if((distances[face[1]]<0)===side&&(distances[face[2]]<0)===side)continue;
    const ends=[];
    for(let k=0;k<3;k++){
      const a=face[k],b=face[(k+1)%3],da=distances[a],db=distances[b];
      if((da<0)===(db<0))continue;
      const t=da/(da-db);
      ends.push({p:points[a].clone().lerp(points[b],t),
        u:(uv[a][0]*(1-t)+uv[b][0]*t)*1024,v:(uv[a][1]*(1-t)+uv[b][1]*t)*1024});
    }
    if(!ends.length)continue;
    const [a,b]=ends,dx=b.u-a.u,dy=b.v-a.v;
    const n=Math.max(1,Math.ceil(2*Math.max(Math.abs(dx),Math.abs(dy))));
    let from=null;
    for(let k=0;k<=n;k++){
      const t=(k+.5)/n;
      const x=Math.floor(a.u+t*dx),y=Math.floor(a.v+t*dy);
      const inBlade=k<n&&x>=0&&x<1024&&y>=0&&y<1024&&mask[y*1024+x];
      if(inBlade&&!from)from=a.p.clone().lerp(b.p,k/n);
      if(!inBlade&&from){
        segments.push([from,a.p.clone().lerp(b.p,k/n)]);
        from=null;
      }
    }
  }
  return segments;
}
