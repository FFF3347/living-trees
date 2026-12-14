// Small contact primitives shared by the live solver and the offline film.
import {clearance} from '../forest/terrain.js';
import { Vector3, Quaternion } from './three.core.min.js';
const V=()=>new Vector3(), zero=V();
const clamp=x=>Math.min(1,Math.max(0,x));
const normal=V(), pa=V(),pb=V(),ab=V(),cb=V(),ac=V(),impulse=V(),torque=V();
const free=V(),tangent=V(),bent=V(),turn=new Quaternion();
function base(a) { return a.parent?.end||zero; }

// Closest point of a sphere centre to a tapered wood span. The radius is
// interpolated along its axis. A small skin covers the bark's radial ridges.
export function spanGap(point,a,radius=0,out=normal) {
  const p=base(a);
  const t=clamp(out.subVectors(point,p).dot(a.vector)/Math.max(a.vector.lengthSq(),1e-12));
  out.addScaledVector(a.vector,-t);
  const d=out.length();
  if(d>1e-10)out.multiplyScalar(1/d);
  else out.set(1,0,0);
  return d-radius-1.048*a.thickness*(a.r0*(1-t)+a.r1*t);
}

export function pairGap(a,b) {
  const A=base(a), B=base(b);
  ab.copy(a.vector);cb.copy(b.vector);ac.subVectors(A,B);
  const u=ab.lengthSq(),v=cb.lengthSq(),q=ab.dot(cb),r=ab.dot(ac),s=cb.dot(ac);
  const det=u*v-q*q;
  let x=det>1e-12?clamp((q*s-v*r)/det):0;
  let y=clamp((q*x+s)/Math.max(v,1e-12));
  x=clamp((q*y-r)/Math.max(u,1e-12));
  y=clamp((q*x+s)/Math.max(v,1e-12));
  pa.copy(A).addScaledVector(ab,x);
  pb.copy(B).addScaledVector(cb,y);
  const d=normal.subVectors(pa,pb).length();
  if(d>1e-10)normal.multiplyScalar(1/d);
  else normal.set(1,0,0);
  return d-(a.r0*(1-x)+a.r1*x)*a.thickness-(b.r0*(1-y)+b.r1*y)*b.thickness;
}
function transfer(a,point,f) {
  a.force.add(f);
  a.moment.add(torque.subVectors(point,base(a)).cross(f));
}
export class Contacts {
  constructor(tree) {
    this.surface=tree.surface;
    this.structure=tree.nodes.filter(a=>a.order<=2);
    // Pick a low, exposed branch. The anchor always lies on a genuine span.
    const b=tree.branches.find(chain=>chain[0].order===1);
    this.arm=b[1];
    this.anchor=V();
    this.ball=V();
    this.velocity=V();
    this.reaction=V();
    this.hitForce=V();
    this.previous=V();
    this.tether=.78;
    this.radius=.117;
    this.impact=0;
    this.pairs=0;
    this.active=false;
    this.floor=0;
    this.hits=0;
    this.hit=null;
    this.pool=[];
    this.graft=new Map();
    this.collect=true;
  }
  // Resolve a hanging shoot before posing its children. A normal constraint
  // rotates the whole local frame, so leaves and child joints stay welded.
  // Soft onset avoids the velocity jump of an abrupt position clamp.
  support(a,h){
    const L=a.length,p=a.parent.end,q=a.end,r=a.r1*a.thickness*1.05+.004;
    const band=Math.min(.086,.46*L);
    const sliding=h>0&&a.loadDepth>0;
    a.loadDepth=0;
    if(L<1e-6)return;
    const surface=this.surface;
    if(q.y>r+band+(surface?.heightAt(q.x,q.z)??0)+(surface?L:0))return;
    const gap=clearance(surface,q.x,q.y,q.z,r,normal);
    if(gap>=band&&(!surface||gap>=L))return;
    free.copy(a.vector).divideScalar(L);
    bent.copy(free);
    // On steep or curved ground also check the interior of the tapered span.
    for(let j=surface?0:3;j<(surface?8:4);j++){
      const t=(j%4+1)*.25;
      const d=!surface?gap:clearance(surface,p.x+t*L*bent.x,p.y+t*L*bent.y,p.z+t*L*bent.z,
        r+(a.r0-a.r1)*a.thickness*(1-t),normal);
      const skin=j===3?band:0;
      if(d>=skin)continue;
      const lift=d<=-skin?-d:(skin-d)**2/(4*skin);
      const c=bent.dot(normal),s=Math.min(1,c+lift/(L*t));
      tangent.copy(bent).addScaledVector(normal,-c);
      // A nearly vertical twig has no well-defined sliding direction. Use
      // its last tangent under load and let go progressively as it lifts.
      if(tangent.lengthSq()<1e-10)tangent.set(1,0,0).addScaledVector(normal,-normal.x);
      tangent.normalize();
      if(sliding&&j<=3){
        const hold=Math.exp(-h*11)*clamp(2*lift/(band*t));
        tangent.lerp(a.slide,hold);
        tangent.addScaledVector(normal,-tangent.dot(normal));
        if(tangent.lengthSq()<1.e-10)tangent.copy(a.slide).addScaledVector(normal,-a.slide.dot(normal));
        tangent.normalize();
      }
      bent.copy(tangent).multiplyScalar(Math.sqrt(Math.max(0,1-s*s))).addScaledVector(normal,s);
      a.loadDepth+=lift;
    }
    if(!a.loadDepth)return;
    (a.slide??=V()).copy(tangent);
    a.frame.premultiply(turn.setFromUnitVectors(free,bent));
    a.vector.copy(bent).multiplyScalar(L);
    q.copy(p).add(a.vector);
  }
  anchorPose(){
    const a=this.arm;
    const pivot=this.anchor.copy(a.end).addScaledVector(a.vector,-.42);
    // An eye below the band follows both rotation and diameter of the support.
    const offset=ac.set(0,-1,0).addScaledVector(a.dir,a.dir.y).normalize().applyQuaternion(a.frame);
    pivot.addScaledVector(offset,(a.r0*.42+a.r1*.58)*a.thickness*1.10+.018);
    return pivot;
  }
  reset() {
    this.anchorPose();
    this.ball.copy(this.anchor);
    this.ball.y-=this.tether;
    this.velocity.set(0,0,0);
    this.reaction.set(0,0,0);
    this.impact=0;
    this.hit=null;
    this.hits=0;
  }
  strike(velocity=2.65) {
    if(!this.active)return;
    const direction=ac.copy(this.anchor).setY(0).normalize();
    this.velocity.addScaledVector(direction,-velocity);
  }
  solveBall(tree,h) {
    const mass=tree.settings.payload;
    const active=mass>0&&this.arm.growth>.97&&this.anchorPose().y>1.02;
    if(active&&!this.active)this.reset();
    this.active=active;
    if(!active)return;
    const x=this.ball,v=this.velocity,a=this.anchor,R=this.radius;
    // Conservative local broad phase. The entire string, including the test
    // mass, lies within this radius of the moving anchor.
    const pool=this.pool;
    pool.length=0;
    for(const n of tree.nodes){
      if(n.growth>.01&&n.end.distanceToSquared(a)<(this.tether+n.length+R+n.r0+.2)**2)pool.push(n);
    }
    this.hit=null;
    this.impact=Math.max(0,this.impact-h*2.6);
    const sub=Math.max(1,Math.ceil(h*120)), dt=h/sub;
    const dir=tree.settings.heading*Math.PI/180;
    let hit=null;
    this.hitForce.set(0,0,0);
    for(let part=0;part<sub;part++){
      this.previous.copy(x);
      v.multiplyScalar(Math.exp(-.29*dt));
      v.y-=tree.settings.gravity*dt;
      const f=tree.speed*tree.speed*.5*1.225*Math.PI*R*R*.52;
      v.x+=f*Math.cos(dir)*dt/mass;
      v.z+=f*Math.sin(dir)*dt/mass;
      v.clampLength(0,7);
      x.addScaledVector(v,dt);
      for(let pass=0;pass<8;pass++){
        ab.subVectors(x,a).setLength(this.tether);
        x.copy(a).add(ab);
        let correction=0;
        const floorGap=clearance(this.surface,x.x,x.y,x.z,R,normal);
        if(floorGap<0){correction=-floorGap;x.addScaledVector(normal,correction);}
        for(const n of pool){
          const depth=.003-spanGap(x,n,R,normal);
          if(depth<=0)continue;
          correction=Math.max(correction,depth);
          x.addScaledVector(normal,depth);
          if(depth>1e-6){
            hit=n;
            this.impact=1;
            this.hitForce.addScaledVector(normal,-depth*mass/(dt*h));
          }
        }
        if(correction<1e-6)break;
      }
      v.subVectors(x,this.previous).multiplyScalar(1/dt);
    }
    if(hit)this.hits++;
    this.hit=hit;
    this.hitForce.clampLength(0,mass*100);
    // Approximate string tension and cap it for discontinuous growth edits.
    const radial=ab.subVectors(x,a).normalize();
    this.reaction.copy(radial).multiplyScalar(mass*Math.max(0,Math.min(60,
      -tree.settings.gravity*radial.y+v.lengthSq()/this.tether)));
  }
  apply(tree){
    if(this.active){
      transfer(this.arm,this.anchor,this.reaction);
      if(this.hit)transfer(this.hit,this.ball,this.hitForce);
    }
    this.floor=this.pairs=0;
    // Unilateral compliant contacts at pendulous shoot tips.
    for(const a of tree.nodes){
      if(!a.order||a.growth<.1)continue;
      if(!this.surface&&!a.loadDepth&&a.end.y>=a.r1*a.thickness)continue;
      const gap=clearance(this.surface,a.end.x,a.end.y,a.end.z,a.r1*a.thickness,normal);
      if(gap<0||a.loadDepth>0){
        // The geometric constraint carries the contact. Feed only a bounded
        // elastic reaction back up the chain instead of kicking the tip.
        const force=gap<0?-gap*300:Math.min(.04,1.2*a.loadDepth);
        transfer(a,a.end,impulse.copy(normal).multiplyScalar(Math.min(60,force)));
        this.floor++;
      }
    }
    // Sweep on X, then exact closest points on the two finite segments.
    // Intentional joints and their immediate neighbours remain welded.
    const spans=this.structure;
    for(const n of spans) {
      const p=base(n),r=n.r0*n.thickness;
      n.lo=Math.min(p.x,n.end.x)-r;n.hi=Math.max(p.x,n.end.x)+r;
      n.lowY=Math.min(p.y,n.end.y)-r;n.highY=Math.max(p.y,n.end.y)+r;
      n.lowZ=Math.min(p.z,n.end.z)-r;n.highZ=Math.max(p.z,n.end.z)+r;
    }
    spans.sort((a,b)=>a.lo-b.lo||a.id-b.id);
    for(let i=0;i<spans.length;i++){
      const a=spans[i];
      if(a.growth<.95)continue;
      for(let j=i+1;j<spans.length;j++){
        const b=spans[j];
        if(b.lo>a.hi)break;
        if(b.growth<.95||a.highY<b.lowY||b.highY<a.lowY||a.highZ<b.lowZ||b.highZ<a.lowZ)continue;
        if(a.branch===b.branch||a.parent===b||b.parent===a||a.parent===b.parent||
          a.parent?.parent===b||b.parent?.parent===a||a.parent?.parent===b.parent||b.parent?.parent===a.parent)continue;
        const key=Math.min(a.id,b.id)*tree.nodes.length+Math.max(a.id,b.id);
        const raw=pairGap(a,b);
        if(this.collect&&raw<0)this.graft.set(key,raw);
        // Treat pre-existing overlap as a fused crotch. Only additional
        // compression relative to the mature rest pose can generate force.
        const gap=raw-(this.graft.get(key)||0)*Math.min(a.thickness,b.thickness);
        if(gap>=0)continue;
        const f=impulse.copy(normal).multiplyScalar(Math.min(60,-gap*920));
        transfer(a,pa,f);
        transfer(b,pb,f.negate());
        this.pairs++;
      }
    }
    this.collect=false;
  }
}
