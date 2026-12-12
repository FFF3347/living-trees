import {TreeSimulation} from '../lib/tree.js'
import {placeLeaves} from '../lib/leaf-layout.js'
import {surfaceAudit} from '../lib/surface-audit.js'
const sim=new TreeSimulation({seed:19,wind:.25,age:.10,foliage:0});
const ease=(t,lo,hi)=>{const x=Math.min(1,Math.max(0,(t-lo)/(hi-lo)));return x*x*(3-2*x);};
const g=placeLeaves(sim),contact=g.userData.contact,colors=g.attributes.tint.array;
const ids=[28259,28258];
const pool=[];
let oldHits=0;
for(let f=0;f<510;f++) {
  const t=f/30;
  if(t<11.05)sim.configure({age:.10+.90*ease(t,-1.42,8.12),foliage:ease(t,6.54,11),wind:.22+1.2*ease(t,7.5,11)});
  if(f===333){sim.configure({wind:6.4});sim.gust(5.5);}
  sim.step(1/30);
  if(f<360||f%6!==0)continue;
  if(f===360)contact.observe=(i,j,depth)=>{
    const a=contact.blades[i],b=contact.blades[j];
    if(a.node!==b.node||a.r<.034||b.r<.034||sim.nodes[a.node].order<3)return;
    const angle=a.d.dot(b.d),tone=Math.abs(colors[i*3+1]-colors[j*3+1]);
    if(angle>.98||angle<.2||tone<.09||depth<.0001)return;
    pool.push({ids:[i,j],pre:0,post:0,diff:0,tone,angle,dist:a.p.distanceTo(b.p)/(a.r+b.r),width:Math.min(a.L,b.L)});
  };
  contact.update(sim);
  contact.observe=null;
  oldHits+=surfaceAudit(sim,g,{ids}).hits;
  for(const p of pool){
    const [a,b]=p.ids.map(k=>contact.blades[k]);
    p.pre+=surfaceAudit(sim,g,{ids:p.ids,uncorrected:true}).hits;
    p.post+=surfaceAudit(sim,g,{ids:p.ids}).hits;
    p.diff+=Math.abs(a.angle-a.base)+Math.abs(b.angle-b.base);
  }
}
console.log('pool',pool.length,'old',oldHits);
console.log(pool.filter(p=>p.pre>2&&p.post<6).sort((a,b)=>(b.dist+b.tone)-(a.dist+a.tone)).slice(0,12));
