// A spatial hash over moving blade centres. Each petiole is an angular hinge.
// Disk intersection is evaluated in 3D, independently of the camera.
import {Vector3} from '../../lib/three.core.min.js';

const V=()=>new Vector3();
const offsets=new Int32Array(27);
let p=0;
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)offsets[p++]=x+257*y+66049*z;
const hash=i=>Math.imul(i,0x9e3779b1)>>>14;
const limit=(x,bound)=>Math.max(-bound,Math.min(bound,x));

// Signed amount of translation along the cheaper blade normal required to
// separate two finite disks. Positive if their chords overlap at the common
// line of the supporting planes. The small skin handles near-parallel blades.
export function diskContact(a,b,out) {
  const x=a.p.x-b.p.x,y=a.p.y-b.p.y,z=a.p.z-b.p.z;
  const ra=a.r, rb=b.r, skin=Math.min(.0015,.10*Math.min(ra,rb));
  const d2=x*x+y*y+z*z;
  if(d2>=(ra+rb+skin)**2)return false;
  const A=a.n,B=b.n;
  const dot=A.x*B.x+A.y*B.y+A.z*B.z;
  const ss=Math.max(0,1-dot*dot),sin=Math.sqrt(ss);
  const da=x*A.x+y*A.y+z*A.z,db=x*B.x+y*B.y+z*B.z;
  const gapA=rb*sin+skin-Math.abs(da),gapB=ra*sin+skin-Math.abs(db);
  if(gapA<=0||gapB<=0)return false;
  if(ss>.0001){
    const u=Math.max(0,Math.abs(db)-skin)/sin;
    const v=Math.max(0,Math.abs(da)-skin)/sin;
    const chord=Math.sqrt(Math.max(0,ra*ra-u*u))+Math.sqrt(Math.max(0,rb*rb-v*v));
    const along=x*(A.y*B.z-A.z*B.y)+y*(A.z*B.x-A.x*B.z)+z*(A.x*B.y-A.y*B.x);
    if(along*along>chord*chord*ss)return false;
  }
  const useA=gapA<=gapB;
  const sign=(useA?da:db)>=0?1:-1;
  out.depth=Math.min(gapA,gapB);
  out.i=sign*(useA?1:dot);
  out.j=-sign*(useA?dot:1);
  return true;
}

const tmp={};
export class LeafContacts {
  constructor(attributes){
    const attr=attributes;
    this.blades=[];
    this.pairs=0;
    this.maxAngle=0;
    this.best=null;
    this.head=new Int32Array(262144);
    const N=attr.segment.length;
    this.next=new Int32Array(N);
    this.active=new Uint32Array(Math.max(256,N*4));
    this.keys=new Int32Array(N);
    this.flex=new Float32Array(2*N);
    this.xyz=new Float32Array(4*N);
    for(let i=0;i<N;i++){
      const out=V().fromArray(attr.forward,3*i),across=V().fromArray(attr.across,3*i);
      const stem=V().fromArray(attr.baseOffset,3*i);
      const normal=V().crossVectors(across,out).normalize();
      const L=out.length(),R=.29*Math.min(L,across.length());
      this.blades.push({id:i,node:attr.segment[i]-1,stem,axis:out.normalize(),normal,
        L,R,p:V(),n:V(),origin:V(),d:V(),r:0,arm:0,base:0,angle:0,delta:0,heat:0,weight:0});
    }
  }
  poseBlade(b,angle) {
    // Rotate around the petiole. The fixed offset accounts for the folded
    // midrib's curvature at 61% of the blade length.
    const cs=Math.cos(angle),sn=Math.sin(angle);
    b.p.copy(b.origin).addScaledVector(b.d,b.arm*(cs+.098*sn)).addScaledVector(b.n,b.arm*(sn-.098*cs));
    b.n.multiplyScalar(cs).addScaledVector(b.d,-sn).normalize();
  }
  correct(tree,b,increment) {
    const next=b.base+limit(b.angle+increment-b.base,.47);
    if(next===b.angle)return;
    b.angle=next;
    b.n.copy(b.normal).applyQuaternion(tree.nodes[b.node].frame);
    this.poseBlade(b,next);
  }
  update(tree) {
    const scale=Math.sqrt(tree.settings.foliage);
    this.pairs=this.tests=this.maxAngle=this.corrected=this.separated=0;
    this.best=null;
    if(!scale){this.flex.fill(0);return;}
    const clock=tree.time,wind=Math.min(2,tree.speed/8);
    const {blades,head,keys,next,xyz}=this;
    let maxR=0,best=-Infinity;
    for(const b of blades){
      const node=tree.nodes[b.node];
      const size=scale*Math.sqrt(node.thickness);
      b.r=b.R*size;
      if(b.r<=.001)continue;
      maxR=Math.max(maxR,b.r);
      b.origin.copy(b.stem).multiplyScalar(node.length/node.fullLength).applyQuaternion(node.frame).add(node.end);

      b.d.copy(b.axis).applyQuaternion(node.frame);
      b.n.copy(b.normal).applyQuaternion(node.frame);
      b.arm=b.L*.61*size;
      const phase=2*node.end.x+1.5*node.end.y+3*node.end.z+45*b.stem.x+b.id*.614;
      b.base=wind*(.142*Math.sin(4.7*clock+phase)+.088*Math.sin(12*clock+5*phase));
      b.angle=b.base;
      this.poseBlade(b,b.base);
      b.p.toArray(xyz,b.id*4);
      xyz[b.id*4+3]=b.r;
      b.delta=b.weight=b.heat=0;
    }
    const inv=1/(2*maxR+.003);
    const threshold=Math.min(.032,maxR*.46);
    head.fill(-1);
    for(let i=0;i<blades.length;i++){
      const a=blades[i];
      if(a.r<=.001){this.flex[2*i]=0;this.flex[2*i+1]=0;continue;}
      const ax=a.p.x,ay=a.p.y,az=a.p.z,r=a.r+.001501;
      const key=Math.floor(ax*inv)+257*Math.floor(ay*inv)+66049*Math.floor(az*inv);
      for(let h=0;h<27;h++){
        const k=key+offsets[h];
        for(let j=head[hash(k)];j!==-1;j=next[j]){
          if(keys[j]!==k)continue;
          const l=j*4;
          const rr=xyz[l+3]+r;
          const x=ax-xyz[l],y=ay-xyz[l+1],z=az-xyz[l+2];
          if(x*x+y*y+z*z>rr*rr)continue;
          const b=blades[j];
          this.tests++;
          if(!diskContact(a,b,tmp))continue;
          const idx=this.pairs++*2;
          if(idx===this.active.length){
            const expanded=new Uint32Array(idx*2);
            expanded.set(this.active);this.active=expanded;
          }
          this.active[idx]=i;this.active[idx+1]=j;
          if(this.observe)this.observe(i,j,tmp.depth);
          const u=tmp.i*a.arm,v=tmp.j*b.arm;
          // A Jacobi position projection in angle space. Damping comes from
          // hinge compliance and an angular cap, no camera-dependent offsets.
          const lambda=1.60*tmp.depth/(u*u+v*v+.000007);
          const da=u*lambda,db=v*lambda;
          a.delta+=da;b.delta+=db;
          a.weight++;b.weight++;
          a.heat=Math.max(a.heat,Math.min(1,.25+Math.abs(da)*3));
          b.heat=Math.max(b.heat,Math.min(1,.25+Math.abs(db)*3));
          if(a.node===b.node&&a.r>threshold&&b.r>threshold&&tmp.depth>threshold*.15){
            const score=a.p.z+a.p.x*.39+.27*a.p.y+4*tmp.depth+
              .5*Math.abs(a.n.dot(b.n))+1.2*Math.abs(a.n.z);
            if(score>best){
              best=score;
              this.best={a:i,b:j,depth:tmp.depth};
            }
          }
        }
      }
      keys[i]=key;
      const bucket=hash(key);
      next[i]=head[bucket];head[bucket]=i;
    }
    for(const b of blades) {
      if(b.r>.001&&b.weight>0)this.correct(tree,b,b.delta/b.weight);
    }
    // Project remaining overlaps again using the latest normals. The active
    // set is held fixed so the cost remains bounded in dense foliage.
    for(let pass=0;pass<2;pass++){
      for(let i=0;i<this.pairs;i++){
        const k=pass===0?2*i:2*(this.pairs-i-1);
        const a=blades[this.active[k]],b=blades[this.active[k+1]];
        if(!diskContact(a,b,tmp))continue;
        const u=tmp.i*a.arm,v=tmp.j*b.arm;
        const lambda=1.6*tmp.depth/(u*u+v*v+.000007);
        this.correct(tree,a,u*lambda);
        this.correct(tree,b,v*lambda);
      }
    }
    for(let i=0;i<this.pairs;i++){
      if(!diskContact(blades[this.active[2*i]],blades[this.active[2*i+1]],tmp))this.separated++;
    }
    for(const b of blades) {
      if(b.r<=.001)continue;
      const angular=Math.abs(b.angle-b.base);
      if(angular>.0001)this.corrected++;
      this.maxAngle=Math.max(this.maxAngle,angular);
      this.flex[b.id*2]=b.angle;
      this.flex[b.id*2+1]=b.heat;
    }
  }
}
