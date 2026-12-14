// SI units, +Y up. Topology and mechanics work without the browser or a GPU.
import {rippleAt} from './ripple.js';
import {Contacts} from './contact.js';
import { Vector3, Quaternion } from './three.core.min.js';

export const species = Object.freeze({
  maple: { name:'Red maple', latin:'Acer rubrum', height:8.3, spread:4.15, radius:.239, crown:.25, lift:.042, bend:.175, rho:655, E:9.4, leaf:.166, aspect:.94, area:.014, color:[0x951f14,0xc8320c,0xef4e09,0xff8314,0xffc234] },
  oak:   { name:'English oak', latin:'Quercus robur', height:8.6, spread:5.15, radius:.34, crown:.22, lift:.01, bend:.25, rho:775, E:11, leaf:.19, aspect:.63, area:.015, color:[0x385316,0x5b7614,0x83971b,0xa1af27,0xbcca3c] },
  birch: { name:'Silver birch', latin:'Betula pendula', height:11.2, spread:3.05, radius:.186, crown:.2, lift:.064, bend:.10, rho:615, E:12, leaf:.137, aspect:.86, area:.008, color:[0x708a19,0xa3a926,0xb9c939,0xe7c638,0xffcf20] },
  willow:{ name:'Weeping willow', latin:'Salix babylonica', height:7.3, spread:4.1, radius:.32, crown:.23, lift:.1, bend:.14, rho:525, E:7.3, leaf:.223, aspect:.22, area:.006, color:[0x516229,0x7c8d2b,0x9fa939,0xb2ba35,0xc8c752] }
});

export function rng(seed=1) {
  let state = seed|0;
  return () => {
    let n = state = state + 0x6D2B79F5 | 0;
    n = Math.imul(n ^ n >>> 15, n | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}
export const clamp = (v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const V = (x=0,y=0,z=0)=>new Vector3(x,y,z);
const zero=V(), phi=2.39996323;
export const flexuralRigidity=(E,r)=>E*Math.PI*r**4/4;
export const bendingStress=(moment,r)=>4*Math.abs(moment)/(Math.PI*r**3);
export const windForce=(speed,area,rho=1.225,Cd=0.8)=>.5*rho*Cd*area*speed*Math.abs(speed);

function grow(spec,seed) {
  const s=species[spec], rand=rng(seed), wobble=()=>2*rand()-1;
  const nodes=[], branches=[];
  function branch(parent,order,dir,total,radius,count,depth,azimuth) {
    let tip=parent, r=radius, current=dir.clone().normalize();
    const chain=[], id=branches.length;
    branches.push(chain);
    const step=total/count;
    for(let i=0;i<count;i++){
      const f=(i+1)/count, endRadius=radius*(.05+.95*(1-f)**.76);
      const L=step*(1+.17*wobble());
      let jitter=s.bend*(order===0?.34:1);
      let up=order===0?.14:order===1?s.lift:order===2?s.lift*.85:.025;
      if(spec==='willow'&&order>=2) up=order===2?-.2:-.67;
      if(spec==='birch'&&order>2) up=-.17;
      current.add(V(wobble()*jitter,up+wobble()*jitter,wobble()*jitter)).normalize();
      const rest=(tip?.rest||zero).clone().addScaledVector(current,L);
      const leafCount=order>=3 ? (spec==='willow'?12:5)+Math.floor(rand()*6) : order===2 ? 3 : 0;
      const a={
        id:nodes.length, branch:id, parent:tip, order, dir:current.clone(), rest,
        fullLength:L, r0:r, r1:endRadius, leafCount,
        birth:Math.min(.84,depth+[.52,.33,.23,.18,.1][order]*f),
        phase:rand()*6.28,
        end:rest.clone(), vector:current.clone().multiplyScalar(L), frame:new Quaternion(),
        angle:V(), omega:V(), loadDepth:0, slide:null, force:V(), moment:V(), center:V(), inertia:0, stress:0
      };
      nodes.push(a);
      chain.push(a);
      tip=a;
      r=endRadius;
    }
    if(order===4) return;
    // Alternate daughter shoots around the local stem. A longer terminal leader
    // avoids a spherical crown on the birch and a flattened crown on the maple.
    let start=order===0?Math.floor(s.crown*count):order===1?2:1;
    for(let i=start;i<count;i++) {
      const base=chain[i], t=(i+1)/count;
      let child,L,R,n;
      const angle=azimuth+(i-start)*phi+.32*wobble();
      if(!order){
        const elevation=(spec==='birch'?.64:spec==='oak'?.13:.32)+.62*t+.24*wobble();
        child=V(Math.cos(angle),elevation,Math.sin(angle)).normalize();
        L=s.spread*(1.06-.63*t*t)*(1+.22*wobble());
        if(t===1) L*=.54;
        R=Math.max(.022,base.r0*(.4+.16*rand()));
        n=9;
      } else {
        const d=base.dir;
        let side=V().crossVectors(d, Math.abs(d.y)<.9 ? V(0,1,0) : V(0,0,1)).normalize();
        side.applyAxisAngle(d,angle);
        child=side.multiplyScalar(.84).addScaledVector(d,.78+rand()*.56);
        child.y+=order===1?.40:.14;
        if(spec==='willow'&&order>1) child.y-=1.5;
        child.normalize();
        L=total*[0,.53,.57,.56][order]*(1-.37*t)*(1+wobble()*.24);
        if(spec==='willow'&&order===2) L*=1.82;
        R=Math.max(.0032,base.r0*(.39+.08*rand()),L*.009);
        n=[0,0,6,4,3][order+1];
      }
      branch(base,order+1,child,L,R,n,Math.max(0,base.birth-.03),rand()*6.28);
    }
  }
  branch(null,0,V(.04,1,-.01),s.height,s.radius,16,0,rand()*6.28);
  // Enforce a minimum conducting cross-section at every fork. Thick daughter
  // branches can otherwise meet a taper too thin to support their own foliage.
  for(let i=nodes.length-1;i>=0;--i) {
    const n=nodes[i];
    n.r1=Math.max(n.r1, (n.pipes||0)**(1/2.28),.0014);
    n.r0=Math.max(n.r0,n.r1*1.015+.00042+.0026*n.fullLength,.0022);
    if(n.parent)n.parent.pipes=(n.parent.pipes||0)+n.r0**2.28;
  }
  return {nodes,branches};
}

const finite=(v,label)=>{ if(!Number.isFinite(v))throw new TypeError(label+' must be finite'); return v; };
export class TreeSimulation {
  constructor({species:kind='maple',seed=19,surface=null,sapling=false,...params}={}) {
    if(!Object.hasOwn(species,kind)) throw new RangeError('Unknown species '+kind);
    this.species=kind;
    this.surface=surface;
    this.seed=finite(seed,'seed')|0;
    const s=this.profile=species[kind];
    Object.assign(this,grow(kind,this.seed));
    // A sapling already carries its first leaves. Their supporting axes
    // start short and slender. All spans keep their original IDs and buds.
    this.sapling=sapling;
    if(sapling){
      let first=1;
      for(const node of this.nodes)if(node.leafCount)first=Math.min(first,node.birth);
      this.flush=first+.082;
    }
    this.settings={wind:7.5, heading:0, turbulence:.38, leafBreeze:0, windRipple:0, trunkFlex:1, modulus:s.E, damping:.26, gravity:9.81, age:1, foliage:1, payload:0};
    this.time=0;
    this.pulseTime=-100;
    this.pulseSpeed=0;
    this.accumulator=0;
    this.contacts=new Contacts(this);
    this.configure({});
    this.contacts.apply(this);
    this.configure(params);
    this.pose();
    this.evaluate();
  }
  configure(params) {
    const range={wind:[0,35], heading:[-360,360], turbulence:[0,1], leafBreeze:[0,2], windRipple:[0,1], trunkFlex:[.25,20], modulus:[.5,35], damping:[.01,1.5], gravity:[0,25], age:[.1,1], foliage:[0,2], payload:[0,12]};
    const next={...this.settings};
    for(const [key,v] of Object.entries(params)){
      if(!Object.hasOwn(range,key))throw new TypeError('Unknown parameter '+key);
      next[key]=clamp(finite(v,key),...range[key]);
    }
    this.settings=next;
    // Only the applied loads change with weather. Keep the current pose and
    // the cached mass and rigidity of each span until the tree itself changes.
    if(Object.keys(params).length && Object.keys(params).every(k=>['wind','heading','turbulence','leafBreeze','windRipple'].includes(k)))return this;
    const {age,foliage,modulus}=next,profile=this.profile;
    this.leaves=0;
    this.segmentCount=0;
    const young=this.sapling&&age<1;
    const year=(age-.1)/.9;
    const stage=young?this.flush+(1-this.flush)*year:age;
    const length=(.55+.45*stage)*(young?.11+.89*year**.9:1);
    const width=young?.024+.976*year**1.14:.18+.82*age;
    for(const a of this.nodes){
      const g=clamp((stage-a.birth)/.16,0,1);
      a.growth=g*g*(3-2*g);
      a.length=a.fullLength*a.growth*length;
      a.thickness=width*a.growth;
      a.radius=Math.max(.0022,a.r0*width);
      a.area=a.leafCount*profile.area*a.growth*foliage*(young?width:1);
      a.mass=profile.rho*Math.PI*(a.r0*a.r0+a.r0*a.r1+a.r1*a.r1)*a.thickness**2*a.length/3+.19*a.area;
      a.spring=flexuralRigidity(modulus*1e9,a.radius)/Math.max(.0001,a.length);
      // Scale compliance only along the trunk. Leave the root joint and
      // daughter springs intact. Fade in over the lower quarter in rest
      // coordinates so wind and growth cannot change the stiffness profile.
      if(a.order===0&&a.parent&&next.trunkFlex!==1){
        const weight=clamp(4*a.parent.rest.y/profile.height,0,1);
        a.spring/=1+(next.trunkFlex-1)*weight;
      }
      if(a.growth>0) {
        this.leaves+=foliage>0?a.leafCount:0;
        this.segmentCount++;
      } else {
        a.angle.set(0,0,0);
        a.omega.set(0,0,0);
      }
    }
    this.pose();
    return this;
  }
  gust(speed=14) {
    this.pulseSpeed=clamp(finite(speed,'pulse'),0,35);
    this.pulseTime=this.time;
    return this;
  }
  // Each node's transform maps offsets from its *end*, expressed in rest space.
  pose(h=0){
    let height=0;
    for(const n of this.nodes) {
      const t=n.angle.length(), s=t>1e-12?Math.sin(t/2)/t:.5;
      n.frame.set(n.angle.x*s,n.angle.y*s,n.angle.z*s,Math.cos(t/2));
      if(n.parent)n.frame.premultiply(n.parent.frame);
      n.vector.copy(n.dir).applyQuaternion(n.frame).multiplyScalar(n.length);
      n.end.copy(n.parent?.end||zero).add(n.vector);
      if(n.order)this.contacts.support(n,h);
      height=Math.max(height,n.end.y);
    }
    this.height=height;
  }
  // One postorder pass. All external loads are lumped at each span's midpoint.
  // Child torques arrive at the tip and are shifted to the span's base.
  evaluate() {
    const {wind,heading,turbulence,gravity,windRipple}=this.settings;
    const t=this.time,dx=Math.cos(heading*Math.PI/180),dz=Math.sin(heading*Math.PI/180);
    const pulse=t-this.pulseTime, dt=pulse-.83;
    const steady=wind*(1+turbulence*(.43*Math.sin(t*1.69)+.25*Math.sin(t*3.95+.43)));
    this.speed=steady+this.pulseSpeed*Math.exp(-6*dt*dt);
    this.peakStress=0;
    const arm=V(), scratch=V();
    for(const a of this.nodes){
      if(a.growth===0){
        a.force.set(0,0,0);
        a.moment.set(0,0,0);
        a.stress=a.submass=a.inertia=0;
        a.center.set(0,0,0);
        continue;
      }
      const {x,y,z}=a.end;
      const shift=dx*x+dz*z;
      const ripple=windRipple&&a.order ? .105*windRipple*wind*rippleAt(a.end,dx,dz,t):0;
      const local=steady+ripple+this.pulseSpeed*Math.exp(-6*(dt-shift/19)**2)+wind*turbulence*(.19*Math.sin(1.3*y-.7*shift+3*t)+.12*Math.cos(.74*x+.43*z+6*t));
      const u=local*clamp((.18+Math.max(0,y)/this.profile.height)**.28,.22,1.12);
      const drag=windForce(u,2*a.radius*a.length*.77+a.area*.38/(1+.052*Math.abs(u)));
      a.force.set(dx*drag,-gravity*a.mass,dz*drag);
      a.moment.crossVectors(a.vector,a.force).multiplyScalar(.5);
      a.submass=a.mass;
      a.inertia=a.mass*a.length*a.length/3;
      a.center.copy(a.end).addScaledVector(a.vector,-.5).multiplyScalar(a.mass);
    }
    this.contacts.apply(this);
    for(let i=this.nodes.length-1;i>=0;i--){
      const a=this.nodes[i], p=a.parent;
      if(a.submass>1e-12) a.center.multiplyScalar(1/a.submass);
      const axis=arm.copy(a.vector).normalize();
      const m=a.moment.dot(axis);
      a.stress=bendingStress(scratch.copy(a.moment).addScaledVector(axis,-m).length(),a.radius);
      this.peakStress=Math.max(this.peakStress,a.stress);
      if(!p)continue;
      p.force.add(a.force);
      p.moment.add(a.moment).add(scratch.crossVectors(p.vector,a.force));
      p.center.addScaledVector(a.center,a.submass);
      p.submass+=a.submass;
      // Scalar polar inertia about a point. Translate with the parallel-axis rule.
      arm.subVectors(a.center,p.end);
      p.inertia+=a.inertia+a.submass*(p.vector.lengthSq()+2*p.vector.dot(arm));
    }
    this.mass=this.nodes[0].submass;
    this.rootMoment=this.nodes[0].moment.length();
    this.baseStress=this.nodes[0].stress;
  }
  step(h=1/60) {
    if(!Number.isFinite(h)||h<=0||h>.1)throw new RangeError('Step must be in (0, .1] seconds');
    const inv=new Quaternion(), load=V();
    this.time+=h;
    this.evaluate();
    for(const a of this.nodes){
      if(a.growth<=0)continue;
      load.copy(a.moment);
      if(a.parent)load.applyQuaternion(inv.copy(a.parent.frame).invert());
      load.addScaledVector(a.dir,-load.dot(a.dir));
      const J=Math.max(a.inertia,1e-12), k=a.spring, c=2*this.settings.damping*Math.sqrt(k*J);
      // Backward Euler spring, external torque held over the step.
      a.omega.multiplyScalar(J).addScaledVector(load,h).addScaledVector(a.angle,-h*k).multiplyScalar(1/(J+h*c+h*h*k));
      a.angle.addScaledVector(a.omega,h);
      if(a.angle.lengthSq()>.22*.22) {
        a.angle.setLength(.22);
        a.omega.multiplyScalar(.2);
      }
    }
    this.pose(h);
    this.contacts.solveBall(this,h);
    return this;
  }
  advance(seconds,beforeStep) {
    this.accumulator+=clamp(finite(seconds,'seconds'),0,.2);
    const h=1/60;
    while(this.accumulator+1e-10>=h){ beforeStep?.(this); this.step(h); this.accumulator-=h; }
    return this;
  }
}
