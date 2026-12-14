// Own the full neighbour search off the presentation thread. At most one
// transform buffer can be in flight. Return both buffers for reuse.
import {Quaternion,Vector3} from './three.core.min.js';
import {LeafContacts} from './leaf-contact.js';
let solver,tree;
self.onmessage=({data})=>{
  if(data.init) {
    solver=new LeafContacts(data.init);
    tree={seed:data.seed,species:data.species,settings:{},nodes:Array.from({length:data.nodes},(_,i)=>({
      phase:data.phases[i],fullLength:1,frame:new Quaternion(),end:new Vector3()
    }))};
    return;
  }
  const {pose,feedback,time,speed,foliage}=data;
  tree.time=time;tree.speed=speed;tree.settings.foliage=foliage;tree.settings.gravity=data.gravity;tree.settings.heading=data.heading;
  tree.settings.leafBreeze=data.leafBreeze;
  tree.settings.windRipple=data.windRipple;
  for(let i=0;i<tree.nodes.length;i++){
    const n=tree.nodes[i],offset=i*9;
    n.end.fromArray(pose,offset);n.frame.fromArray(pose,offset+3);
    n.thickness=pose[offset+7];n.length=pose[offset+8];
  }
  solver.update(tree);
  for(const b of solver.blades){
    feedback[b.id*2]=b.r>.001?b.angle-b.base:0;
    feedback[b.id*2+1]=solver.flex[b.id*2+1];
  }
  const {pairs,separated,tests,corrected,best,maxAngle}=solver;
  self.postMessage({time,pose,feedback,metrics:{pairs,separated,tests,corrected,best,maxAngle}},
                   [pose.buffer,feedback.buffer]);
};
