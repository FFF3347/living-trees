import {TreeSimulation,branchStudy,refineLeaves} from './forest/index.js';
import {Vector3} from 'three';
import {drift} from './drift.js';

const up=new Vector3(0,.91,-.43).normalize();
const axis=new Vector3(-1,0,0).applyAxisAngle(up,Math.PI/6);
const right=new Vector3().crossVectors(up,axis);
export const profile={up,axis,right,origin:new Vector3(-.028,.084,.084)};

export const fps=60,frameCount=6*fps,sourceIds=[13805,13808];

function bladeCamber(leaf){
  // Offset from the chord along the centre column, from the blade base
  // through 5/6 of its length. Exclude the irregular terminal tooth.
  const n=leaf.subdivisions,stride=2*n+1;
  const point=j=>new Vector3().fromArray(leaf.vertices,3*(j*stride+n));
  const half=5*n/6,base=point(n),chord=point(n+2*half).sub(base);
  return point(n+half).sub(base).cross(chord).length()*1000/chord.length();
}

// Both attach to the same twig. Remove its rigid motion, never their relative motion.
export function laminaTrack(){
  const tree=new TreeSimulation({species:'maple',...drift.settings(new URLSearchParams(),'maple')});
  const warm=drift.weather(tree,-138/fps);
  for(let i=0;i<138;i++)warm.advance(1/fps);
  const wind=drift.weather(tree);
  const study=branchStudy(tree,572);
  const ids=sourceIds.map(id=>study.geometry.attributes.sourceId.array.indexOf(id));
  const v=new Vector3();
  function next(){
    wind.advance(1/fps);
    study.update();
    const blades=ids.map(i=>study.sampleLeaf(i));
    if(!blades[0]||!blades[1]||blades[0].node!==blades[1].node)throw Error('Expected two live leaves on the same twig');
    const node=tree.nodes[blades[0].node],inverse=node.frame.clone().invert();
    for(const {vertices} of blades){
      for(let k=0;k<vertices.length;k+=3)v.fromArray(vertices,k).sub(node.end).applyQuaternion(inverse).toArray(vertices,k);
    }
    const hit=study.contactAt(...ids);
    if(hit){
      hit.point.sub(node.end).applyQuaternion(inverse);
      hit.normal.applyQuaternion(inverse);
    }
    return {blades,hit,speed:tree.speed};
  }
  // The section plane follows the detected contact. Between hits only its
  // offset is interpolated. Every segment comes from that tick's actual pose.
  function sections(frames){
    let a=-1,b=-1;
    for(let i=0;i<frames.length;i++){
      const frame=frames[i];
      if(frame.hit)a=i;
      if(b<i){
        b=i;
        while(b<frames.length&&!frames[b].hit)b++;
      }
      const left=frames[a]?.hit?.point||frames[b]?.hit?.point||profile.origin;
      const right=frames[b]?.hit?.point||left;
      frame.offset=left.dot(axis)+(right.dot(axis)-left.dot(axis))*(i-a)/Math.max(1,b-a);
      frame.surface=refineLeaves(frame.blades);
      frame.camber=frame.surface.map(bladeCamber);
      frame.cut=frame.surface.map(sample=>study.section(sample,axis,frame.offset));
    }
  }
  return {study,ids,next,sections};
}
