import {Vector3,InstancedBufferAttribute} from 'three';
import {clamp,rng} from '../lib/tree.js';
import {stemUV,stemSides} from './stem.js';
import {ease} from './axis-growth.js';

const tau=2*Math.PI,up=new Vector3(0,1,0);
const V=()=>new Vector3();
const smooth=(a,b,t)=>ease(clamp((t-a)/(b-a),0,1));
const bell=x=>Math.exp(-x*x);
const mix=(a,b,w)=>a+(b-a)*w;

// The first woody interval of a daughter often has a nonconsecutive
// parent ID. Keep both actual joint IDs, including on the small spurs.
export function limbMesh(sim,g,growth,study,shaft){
  const {position,normal,uv,index,segment,woodAxis,ageShade,barkSkin}=g;
  const {plans,spans}=growth;
  const rows=[],grafts=[],joints=[],frames=[],joins=[];
  const first=segment.length;
  const axis=V(),x=V(),y=V(),radial=V(),offset=V(),base=V(),dir=V(),v=V();
  const origin=V(),local=V(),stem=V(),onto=V();
  const stemWalk=[];
  let walk=0;
  for(const n of sim.branches[0])stemWalk.push(walk+=n.fullLength);
  if(shaft){
    const {start}=shaft.at(-1);
    frames[sim.branches[0].at(-1).id]={start,sides:stemSides,x:V().fromArray(position,3*start).normalize()};
  }
  const stats={axes:[0,0,0,0],shoots:0,buds:0,scars:0,leaders:0};
  function vertex(span,t,p,d,u,w,maturity,shade,relief){
    const {n,i}=span;
    segment.push(n.parent.id+1);
    woodAxis.push(n.branch);
    joints.push(n.id+1,i===0?1:0);
    position.push(p.x,p.y,p.z);
    normal.push(d.x,d.y,d.z);
    uv.push(u,w);
    ageShade.push(maturity,shade);
    barkSkin.push(t,relief);
  }
  function link(a,b,sides){
    for(let j=0;j<sides;j++)index.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j);
  }
  // Bridge a terminal leader to the previous ring even when it changes
  // resolution. A duplicate edge lets the isolated-branch shader hide
  // either axis. It has exactly the same parent weights throughout growth.
  function carry(old,span,spin,grain,end,count){
    const {start,sides}=old;
    const edge=segment.length;
    joins.push({start,edge,sides});
    stats.leaders++;
    for(let j=0;j<=sides;j++){
      const i=start+j;
      vertex(span,1,v.fromArray(position,3*i),dir.fromArray(normal,3*i),
        spin+j/sides,grain,ageShade[2*i],ageShade[2*i+1],0);
      segment[edge+j]=segment[i];
      joints[joints.length-2]=span.n.parent.id+1;
      joints[joints.length-1]=0;
    }
    let a=0,b=0;
    while(a<sides||b<count){
      if((a+1)*count<=(b+1)*sides){
        index.push(edge+a,edge+a+1,end+b);
        a++;
      }else{
        index.push(edge+a,end+b+1,end+b);
        b++;
      }
    }
  }
  function cap(start,count,point){
    for(let j=0;j<count;j++)index.push(start+j,start+j+1,point);
  }

  // Opposite buds on the current year's growth, plus short surviving
  // shoots opposite selected laterals. Ring profiles close to a blunt tip.
  function spur(span,t,root,heading,length,radius,seed,bud,divide=false){
    const sides=bud?8:7;
    const bx=V().crossVectors(heading,Math.abs(heading.y)<.91?up:new Vector3(1,0,0)).normalize();
    const by=V().crossVectors(heading,bx),drift=by.clone().applyAxisAngle(heading,seed);
    const bands=bud?[[-.145,.29],[.14,.85],[.41,1],[.68,.82],[.88,.52],[.97,.29]]:[[0,1.55],[.14,1.27],[.29,.9],[.45,.78],[.52,.8],[.66,.55],[.81,.47],[.96,.27]];
    const q=V(),r=V(),center=V();
    const bend=bud?.14:.29*Math.sin(seed);
    const elbow=bud?0:.058*Math.cos(seed*3);
    const joint=V();
    let prev;
    for(const [f,size] of bands){
      const start=segment.length;
      center.copy(root).addScaledVector(heading,length*f).addScaledVector(drift,length*bend*f*f)
        .addScaledVector(bx,length*elbow*Math.sin(f*tau));
      if(f===.52)joint.copy(center);
      for(let j=0;j<=sides;j++){
        const a=tau*(j%sides)/sides;
        r.copy(bx).multiplyScalar(Math.cos(a)).addScaledVector(by,Math.sin(a));
        const scale=bud?.074*Math.cos(2*a+seed+5*f):.075*Math.sin(3*a+seed);
        q.copy(center).addScaledVector(r,radius*size*(1+scale));
        dir.copy(r).addScaledVector(heading,bud?(f-.41)*(f>.87?2.74:1.55):.17).normalize();
        vertex(span,t,q,dir,j/sides,bud?f:f*1.81+seed,bud?-1:mix(.54,.08,f),.65+.31*f,0);
      }
      if(prev!=null)link(prev,start,sides);
      prev=start;
    }
    q.copy(root).addScaledVector(heading,length).addScaledVector(drift,bend*length);
    cap(prev,sides,segment.length);
    vertex(span,t,q,heading,.5,bud?1:seed+1.85,bud?-1:.11,.9,0);
    if(bud){stats.buds++;return;}
    stats.shoots++;
    const budSize=clamp(radius*.39,.00085,.0021);
    spur(span,t,q,heading,budSize*2.8,budSize,seed,true);
    if(divide){
      const lateral=heading.clone().addScaledVector(bx,elbow<0?-.91:.91)
        .addScaledVector(up,.37).normalize();
      spur(span,t,joint,lateral,length*.43,radius*.46,seed+1.6,false);
    }
  }

  for(const chain of sim.branches){
    const a=chain[0],id=a.branch,order=a.order;
    if(!order||study&&!study.axes.has(id))continue;
    const plan=plans[id],parent=a.parent;
    const random=rng(Math.imul(id,99991)^sim.seed);
    const sides=[0,52,19,10,7][order];
    const attached=sim.branches[parent.branch].at(-1)!==parent;
    const lip=attached&&(!study||study.axes.has(parent.branch));
    const across=V(),lower=V(),protrusion=V();
    const startRow=rows.length;
    const parentRadius=parent.r1;
    const old=frames[parent.id],leader=!attached&&old;
    stem.copy(parent.dir);
    const parentAngle=Math.atan2(a.dir.x,a.dir.z)/tau;
    const {phase,load,sky}=plan;
    stats.axes[order-1]++;
    stats.scars+=plan.scars.length;
    let prev,grain=id*.3183099%1;
    spans[a.id].direction(0,axis);
    x.crossVectors(Math.abs(axis.y)<.95?up:new Vector3(1,0,0),axis).normalize();
    if(leader)x.copy(old.x);
    const spin=phase/tau;
    const roll=Array.from({length:sides+1},(_,j)=>{
      const angle=tau*(j%sides)/sides;
      return {angle,cos:Math.cos(angle),sin:Math.sin(angle)};
    });
    const limbs=[];
    for(let i=0;i<chain.length;i++){
      const n=chain[i],span=spans[n.id],{len,start,child}=span;
      const r0=i?chain[i-1].r1:n.r0;
      const steps=order===1?Math.ceil(len/(i<3?.012:.023)):
        order===2?Math.max(4,Math.ceil(len/(i===0?.016:.041))):
        order===3?(i?4:6):(i?2:3);
      const pitch=1/Math.max(.075,Math.PI*(r0+n.r1)*1.26);
      for(let k=i||leader?1:0;k<=steps;k++){
        const t=k/steps,s=start+t*len;
        const radius=mix(r0,n.r1,t);
        const mature=smooth(.0025,.047,radius);
        const row=segment.length;
        span.direction(t,axis);
        // Rotation-minimising transport keeps the grain continuous.
        x.addScaledVector(axis,-axis.dot(x)).normalize();
        y.crossVectors(axis,x);
        span.offset(t,offset);
        base.copy(n.parent.rest).lerp(n.rest,t);
        origin.copy(base).add(offset);
        local.copy(origin).sub(parent.rest);
        const inCollar=lip&&s<parentRadius*4.5+a.r0*3;
        const next=child&&sim.branches[id].at(-1)!==n?child:null;
        const back=i?spans[chain[i-1].id].child:null;
        lower.copy(axis).multiplyScalar(stem.dot(axis)).sub(stem).normalize();
        // The underside of the shoulder runs farther down the parent.
        // The upper side carries a narrow ridge and a groove against it.
        const entry=local.dot(stem);
        across.copy(local).addScaledVector(stem,-entry);
        const entryR=parentRadius-(order===1?.028:.035)*entry;
        const terminalBuds=order===4&&i===chain.length-1;
        const girth=1+(.028+.048*load)*Math.sin(phase+s*3.15)
          +.022*Math.sin(s*11+phase*7)+.012*Math.sin(s*29+phase*2);
        for(let j=0;j<=sides;j++){
          const {angle,cos,sin}=roll[j],u=j/sides;
          radial.copy(x).multiplyScalar(cos).addScaledVector(y,sin);
          const upper=radial.y;
          const tension=upper*(.045+.09*load);
          let d=girth*(1+tension+.046*Math.cos(2*angle+phase+.59*s)
            +.028*Math.sin(3*angle+phase*1.9-s*2.32)
            +.019*Math.sin(7*angle+phase*4+s*4.2));
          let bend=0,shade=.97,collar=0,warp=0;
          for(let h=0;h<2;h++){
            const bud=h?back:next;
            if(!bud)continue;
            const dot=radial.dot(bud.dir);
            const axial=h?t*len:(t-1)*len;
            const ratio=bud.r0/radius;
            const dist=(axial-bud.dir.dot(axis)*radius*.34)/(radius+bud.r0);
            const flank=bell(dist*1.35)*Math.max(0,dot+.38);
            const supply=h?spans[chain[i-1].id].share:span.share;
            d+=flank*(.12+.28*ratio+.14*supply)+bell(2*dist)*.073;
            bend+=.081*flank*dir.crossVectors(radial,axis).dot(bud.dir);
            shade-=.13*flank;
          }
          for(const scar of plan.scars){
            const dz=(s-scar.s)/(radius*scar.size*1.29);
            if(Math.abs(dz)>2.5)continue;
            const da=angle-scar.theta;
            const ds=2*Math.sin(.5*da)/scar.size;
            const e=Math.hypot(ds,dz);
            d+=.18*bell((e-1)*3.2)-.105*bell(e*1.35);
            warp+=.012*dz*bell(e*.78);
            bend-=.047*ds*bell(e*.77);
            shade*=1-.65*bell(e*1.31);
          }
          if(inCollar){
            const down=radial.dot(lower);
            protrusion.copy(across).addScaledVector(radial,radius)
              .addScaledVector(stem,-radius*radial.dot(stem));
            const exit=(protrusion.length()-entryR)/a.r0;
            const weight=.5+.5*down;
            const shoulder=1-smooth(-.38,1.04+weight*.86,exit);
            collar=1-smooth(.02,1.06,exit);
            const ridge=bell((exit-.41)*4.3)*(1-weight);
            d+=shoulder*(.28+.40*weight)+.17*ridge;
            shade*=1-.26*collar-.13*bell((exit-.06)*5);
            bend+=.035*radial.dot(stem)*shoulder;
          }
          // Petiole bases swell slightly on a new shoot.
          if(terminalBuds)d+=.18*bell((t-.91)*12);
          dir.copy(radial);
          v.copy(offset).addScaledVector(radial,d*radius);
          if(inCollar){
            onto.copy(local).addScaledVector(radial,d*radius);
            const height=onto.dot(stem);
            onto.addScaledVector(stem,-height).normalize();
            dir.lerp(onto,.56*collar).normalize();
            if(order===1){
              const angle=Math.atan2(onto.x,onto.z)/tau;
              const [pu,pv]=stemUV(angle+Math.round(parentAngle-angle),stemWalk[parent.id]+height);
              grafts.push(segment.length,pu,pv,collar);
            }else if(old){
              let angle=Math.atan2(onto.dot(old.y),onto.dot(old.x))/tau;
              angle+=Math.round(old.facing-angle);
              grafts.push(segment.length,old.u+angle,old.v+height*old.pitch,collar);
            }
          }
          const twist=.022*Math.sin(2*angle+s*2+phase)+.015*Math.cos(3*angle-s*3.5);
          const relief=radius*(.061+.273*mature)*(1-.56*collar);
          vertex(span,t,v,dir,u+spin+twist+bend,grain+len*t*pitch+.018*Math.sin(angle*2+phase)+warp,
            mix(mature,order===1?1:smooth(.0025,.047,parentRadius),collar),
            Math.max(.32,shade),relief);
        }
        if(prev!=null)link(prev,row,sides);
        else if(leader)carry(old,span,spin,grain,row,sides);
        rows.push({start:row,sides,base:base.clone(),prev:prev==null?null:rows.length-1,next:null});
        if(prev!=null)rows.at(-2).next=rows.length-1;
        prev=row;
      }
      grain+=len*pitch;
      if(child){
        frames[n.id]={start:prev,sides,x:x.clone(),y:y.clone(),u:spin,v:grain,pitch,
          facing:Math.atan2(child.dir.dot(y),child.dir.dot(x))/tau};
        if(i<chain.length-1&&order<=3){
          limbs.push({span,axis:axis.clone(),side:child.dir.clone().addScaledVector(axis,-child.dir.dot(axis)).normalize()});
        }
      }
    }
    const last=spans[chain.at(-1).id];
    if(!last.child||study&&!study.axes.has(last.child.branch)){
      cap(prev,sides,segment.length);
      vertex(last,1,axis.clone().multiplyScalar(last.n.r1*.48),axis,.5,grain,.04,.7,0);
    }
    if(startRow===rows.length)throw Error('Missing limb');
    // On maple a strong lateral can suppress its opposite. Keep a small
    // shoot or a dormant bud rather than mirroring the full branch.
    for(const {span,axis:along,side} of limbs){
      // Retain opposite maple buds. In the other crowns the small
      // lateral grows at a different azimuth on successive nodes.
      if(sim.species==='maple')side.negate();
      else side.applyAxisAngle(along,(span.i%2?-1:1)*(sim.species==='oak'?2.38:2.08));
      const r=span.n.r1;
      const exposed=span.opposite;
      const light=.35*sky+.65*exposed.sky;
      const vigour=light*(1-.49*span.share);
      const length=Math.min(.41,r*(4.2+13*vigour))*(.84+.38*random());
      const live=random()<.14+.51*vigour;
      if(!live&&order===1)continue;
      const start=side.clone().multiplyScalar(r*(live?.52:.82));
      const heading=side.clone().addScaledVector(along,.53+.61*random())
        .addScaledVector(exposed.light,.55*light).normalize();
      if(sim.species==='willow'&&order>1)heading.addScaledVector(up,-.83).normalize();
      if(live)spur(span,1,start,heading,length,r*(.09+.076*random()),phase+span.i,false,length>.073);
      else spur(span,1,start,heading,Math.min(.014,1.18*r),Math.min(.0031,.31*r),phase,true);
    }
    if(order===4){
      const r=last.n.r1;
      const tip=axis.clone();
      spur(last,1,V(),tip,r*3.55,r*1.18,phase,true);
      const signs=sim.species==='maple'||sim.species==='oak'?[-1,1]:[id%2?1:-1];
      for(const sign of signs){
        const start=tip.clone().multiplyScalar(-r*2.6).addScaledVector(x,r*.65*sign);
        const heading=tip.clone().addScaledVector(x,.71*sign).normalize();
        spur(last,1,start,heading,r*(2.65+.42*random()),r*.81,phase+sign,true);
      }
    }
  }
  return {first,rows,grafts,joints,stats,joins};
}

// Adjacent samples belong to different mechanical spans. Differentiate in
// one common rest frame, keeping the duplicated wrap edges coincident.
export function limbNormals(mesh,position,normal){
  const {rows}=mesh,du=V(),dv=V(),temp=V(),out=V(),reference=V();
  for(const row of rows){
    const {start,sides}=row;
    const lo=rows[row.prev]||row,hi=rows[row.next]||row;
    for(let j=0;j<sides;j++){
      const p=3*(start+j);
      du.fromArray(position,3*(start+(j+1)%sides)).sub(temp.fromArray(position,3*(start+(j+sides-1)%sides)));
      dv.fromArray(position,3*(hi.start+j)).add(hi.base)
        .sub(temp.fromArray(position,3*(lo.start+j))).sub(lo.base);
      out.crossVectors(du,dv).normalize();
      reference.fromArray(normal,p);
      if(out.dot(reference)<0)out.negate();
      out.lerp(reference,.26).normalize().toArray(normal,p);
    }
    const seam=3*(start+sides);
    for(let k=0;k<3;k++){
      position[seam+k]=position[start*3+k];
      normal[seam+k]=normal[start*3+k];
    }
  }
  for(const {edge,start,sides} of mesh.joins){
    for(const a of [position,normal])a.copyWithin(edge*3,start*3,(start+sides+1)*3);
  }
}

// Only the wood end of the petiole follows the new centreline. Preserve
// the hinge, blade and contact poses of the original tree verbatim.
export function bindPetioles(geometry,growth){
  const {baseOffset,segment}=geometry.attributes;
  const delta=new Float32Array(3*segment.count),inset=new Float32Array(delta.length),v=V(),radial=V();
  for(let i=0;i<segment.count;i++){
    const span=growth.spans[segment.getX(i)-1],n=span.n;
    radial.fromBufferAttribute(baseOffset,i);
    const along=radial.dot(n.dir);
    const t=clamp(1+along/n.fullLength,0,1);
    radial.addScaledVector(n.dir,-along);
    // Growth scales length and radius differently. Remove the original
    // radial offset before applying the new one at the wood scale.
    radial.toArray(inset,3*i);
    span.offset(t,v).addScaledVector(radial,.54).toArray(delta,3*i);
  }
  geometry.setAttribute('woodJoin',new InstancedBufferAttribute(delta,3));
  geometry.setAttribute('woodRadial',new InstancedBufferAttribute(inset,3));
}

export {limbMesh as mapleLimbs};
