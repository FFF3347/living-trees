import {Vector3} from 'three';
import {rng,clamp} from '../lib/tree.js';

const up=new Vector3(0,1,0);
const tau=Math.PI*2;
export const ease=u=>u*u*(3-2*u);
const project=(v,d)=>v.clone().addScaledVector(d,-v.dot(d));

// A rest-space estimate of the sky seen by a bud. Sample the same crown
// even in an isolated branch study. Animation and render order cannot
// change the result. Distances and voxel width are in metres.
function skyField(nodes){
  const grid=new Map(),width=.42;
  const key=(x,y,z)=>Math.floor(x/width)+256*Math.floor(y/width)+65536*Math.floor(z/width);
  for(const n of nodes)if(n.leafCount){
    const {x,y,z}=n.rest,k=key(x,y,z);
    grid.set(k,(grid.get(k)||0)+n.leafCount);
  }
  const rays=[up];
  for(let i=0;i<8;i++)rays.push(new Vector3(Math.sin(i*tau/8),.71,Math.cos(i*tau/8)).normalize());
  return p=>{
    const light=new Vector3();
    let sky=0;
    for(const d of rays){
      let shade=0;
      for(let j=1;j<=6;j++){
        const step=width*(j+.28);
        shade+=(grid.get(key(p.x+d.x*step,p.y+d.y*step,p.z+d.z*step))||0)/(1+.17*j);
      }
      const open=Math.exp(-.018*shade);
      light.addScaledVector(d,open);
      sky+=open;
    }
    return {sky:sky/rays.length,light:light.normalize()};
  };
}

// The mechanical tree fixes the places where shoots and petioles attach.
// Build curves in the intervals between them, with a larger freedom of
// movement on the unbranched stretch before the first lateral shoot.
export function axisGrowth(tree){
  const {nodes,branches}=tree;
  const sample=skyField(nodes);
  const demand=new Float64Array(nodes.length),massCenter=nodes.map(()=>new Vector3());
  const children=new Map();
  for(let i=nodes.length-1;i>=0;i--){
    const n=nodes[i],p=n.parent;
    demand[i]+=n.leafCount;
    massCenter[i].addScaledVector(n.rest,n.leafCount);
    if(p){
      demand[p.id]+=demand[i];
      massCenter[p.id].add(massCenter[i]);
      if(p.branch!==n.branch)children.set(p.id,n);
    }
  }
  const plans=[],spans=[];
  for(const chain of branches){
    const a=chain[0],order=a.order;
    if(!order)continue;
    const slot=a.branch;
    const random=rng(tree.seed^Math.imul(slot,0x633b627d));
    const {light,sky}=sample(chain.at(-1).rest);
    const lever=massCenter[a.id].clone().divideScalar(Math.max(1,demand[a.id])).sub(a.parent.rest);
    const reach=Math.hypot(lever.x,lever.z);
    const load=clamp(reach/(6*a.r0+chain.length*a.fullLength),0,1);
    const knots=[a.parent.rest,...chain.map(n=>n.rest)].map(p=>p.clone());
    // Young axes seek light. Long laterals sag and turn upwards at their
    // first live fork. Each gets its own sweep in the horizontal plane.
    if(order===1){
      const side=new Vector3().crossVectors(a.dir,up).normalize();
      const sign=random()>.5?1:-1;
      const sweep=sign*(.11+.19*random())*(tree.species==='oak'?1.28:tree.species==='birch'?.77:1);
      const bend=.58+.71*random();
      const bow=project(up,a.dir).multiplyScalar(-(.12+.48*load)*bend)
        .addScaledVector(side,sweep).addScaledVector(project(light,a.dir),.14*sky);
      if(tree.species==='birch')bow.multiplyScalar(.59);
      if(tree.species==='willow')bow.addScaledVector(project(up,a.dir),-.18*load);
      knots[1].addScaledVector(bow,a.fullLength*.49);
      knots[2].addScaledVector(bow,a.fullLength*.58)
        .addScaledVector(side,-sweep*a.fullLength*.39);
    }
    const chords=chain.map((n,i)=>knots[i+1].clone().sub(knots[i]));
    const dirs=chords.map(v=>v.clone().normalize());
    const tangents=knots.map((_,i)=>{
      if(!i){
        const dir=dirs[0].clone();
        if(branches[a.parent.branch].at(-1)===a.parent)dir.add(a.parent.dir).normalize();
        return dir;
      }
      if(i===chain.length){
        const dir=dirs.at(-1).clone(),leader=children.get(chain.at(-1).id);
        return leader?dir.add(leader.dir).normalize():dir;
      }
      return dirs[i-1].clone().add(dirs[i]).normalize();
    });
    const plan={sky,light,load,phase:random()*tau,order,id:slot,chain,length:0};
    plans[slot]=plan;
    for(let i=0;i<chain.length;i++){
      const n=chain[i],dir=dirs[i],len=chords[i].length();
      const daughter=children.get(n.id);
      const side=project(light,dir);
      const swivel=new Vector3().crossVectors(dir,up).normalize();
      const bias=(.18+.15*random())*(random()>.5?1:-1);
      side.multiplyScalar(.35*(.85-sky)).addScaledVector(swivel,bias);
      if(daughter)side.addScaledVector(project(daughter.dir,dir),-.29);
      // The distal part turns back towards the sky. Retain the existing
      // attachment points even on long horizontal secondary branches.
      if(order===2)side.addScaledVector(project(up,dir),-.24*load);
      const flex=Math.min(n.r0*(order===1?.8:1.65),len*.118);
      const offset0=knots[i].clone().sub(n.parent.rest),offset1=knots[i+1].clone().sub(n.rest);
      const m0=tangents[i].clone().multiplyScalar(len).sub(chords[i]);
      const m1=tangents[i+1].clone().multiplyScalar(len).sub(chords[i]);
      const limit=Math.min(.48*len,4.8*n.r0);
      m0.clampLength(0,limit);m1.clampLength(0,limit);
      const shift=side.multiplyScalar(flex);
      const opposite=daughter&&i<chain.length-1
        ?sample(n.rest.clone().addScaledVector(project(daughter.dir,dir).normalize(),-.51)):null;
      const span={n,i,plan,len,start:plan.length,child:daughter,opposite,
        share:daughter?demand[daughter.id]/Math.max(1,demand[n.id]):0,
        offset(t,out){
          const q=t*(1-t);
          return out.copy(offset0).lerp(offset1,t).addScaledVector(m0,q*(1-t))
            .addScaledVector(m1,-t*q).addScaledVector(shift,16*q*q);
        },
        direction(t,out){
          return out.copy(chords[i]).addScaledVector(m0,1-4*t+3*t*t)
            .addScaledVector(m1,t*(3*t-2)).addScaledVector(shift,32*t*(1-t)*(1-2*t)).normalize();
        }};
      spans[n.id]=span;
      plan.length+=len;
    }
    // A healed bud leaves a recessed centre and a raised lip. Its position
    // belongs to the shoot rather than a repeated region of the bark map.
    plan.scars=[];
    if(order<=2){
      const count=order===1?2+Math.floor(3*random()):1;
      for(let i=0;i<count;i++)plan.scars.push({
        s:plan.length*(.14+.72*(i+.18+.64*random())/count),
        theta:tau*random(),size:.24+.31*random()
      });
    }
  }
  return {plans,spans,children};
}
