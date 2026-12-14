// Check the film itself. Project the direction of the sun and count bright
// samples in the central part of the disc. This is a proxy for visibility,
// since both exposed leaves and antialiased edges can affect the luma.
import {writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {glint} from '../glint.js';

const fps=60,width=960,height=540,threshold=230,radius=4;
const camera=new PerspectiveCamera(32,width/height,.022,350);
const pose={species:'maple',settings:{age:1}};
const az=glint.light.bearing*Math.PI/180,el=glint.light.elevation*Math.PI/180;
const sun=new Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
const ff=spawn('ffmpeg',['-v','error','-threads','5','-i','dist/Living-Forest-Glint-4K60.mp4',
  '-an','-vf',`scale=${width}:${height}:flags=area,format=gray`,'-fps_mode','passthrough',
  '-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit'],timeout:300000});
const exit=once(ff,'exit');
const frame=Buffer.alloc(width*height),samples=[];
let filled=0;
function measure(i){
  glint.rail(camera,i/fps,pose);
  const p=sun.clone().transformDirection(camera.matrixWorldInverse);
  if(p.z>=0)return null;
  p.applyMatrix4(camera.projectionMatrix);
  const x=Math.round((p.x+1)*.5*width-.5),y=Math.round((1-p.y)*.5*height-.5);
  if(x<radius||x>=width-radius||y<radius||y>=height-radius)return null;
  let total=0,bright=0;
  for(let j=-radius;j<=radius;j++)for(let k=-radius;k<=radius;k++){
    if(k*k+j*j>radius*radius)continue;
    if(frame[(y+j)*width+x+k]>=threshold)bright++;
    total++;
  }
  return +(bright/total).toFixed(3);
}
for await(const chunk of ff.stdout){
  for(let offset=0;offset<chunk.length;){
    const n=Math.min(chunk.length-offset,frame.length-filled);
    chunk.copy(frame,filled,offset,offset+n);
    offset+=n;filled+=n;
    if(filled===frame.length){
      samples.push(measure(samples.length));
      filled=0;
    }
  }
}
assert.equal((await exit)[0],0);
assert.equal(samples.length,glint.clip*fps);
const seconds=[];
for(let i=0;i<glint.clip;i++){
  const part=samples.slice(i*fps,(i+1)*fps).filter(v=>v!==null);
  if(part.length)seconds.push({start:i,frames:part.length,min:Math.min(...part),max:Math.max(...part),
    mean:+(part.reduce((sum,x)=>sum+x,0)/part.length).toFixed(3)});
}
const result={width,height,radius,threshold,fps,seconds};
console.table(seconds);
writeFileSync('evidence/glint-sun.json',JSON.stringify(result,null,2)+'\n');
