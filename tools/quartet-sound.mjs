// One continuous stereo field across the eight cuts. The speed, projected
// direction and listening distance come from the 60 Hz capture replay.
import {rng} from 'living-forest/simulation';
import {readFileSync,writeFileSync} from 'node:fs';
import {portrait as short} from './portrait.mjs';
import {programme,orbitSeconds,stormSeconds,stormOrder} from '../orbit.js';

const temp='/private/tmp/forest-qa',fps=60,rate=48000,hz=rate/fps;
const load=name=>JSON.parse(readFileSync(temp+'/'+name+'-motion.json'));
function score(chapters){
  const takes={Drift:load('Drift'),Mechanics:load('Lamina')};
  return chapters.flatMap(({name,sourceStart,kind,seconds})=>
    takes[name].slice(sourceStart*fps,(sourceStart+seconds)*fps).map(([speed,side,focus,slip])=>
      [speed,side,focus,slip??0,kind]));
}
const cues=short?.chapters?score(short.chapters):short?load(short.score):load('Quartet').concat(load('Squall'));
const turn=fps*orbitSeconds*programme.length;
if(cues.length!==(short?short.duration*fps:turn+fps*stormSeconds*stormOrder.length))throw Error('Incomplete replay');
const length=cues.length*hz,random=rng(462),noise=()=>random()*2-1;
const spectrum={maple:.91,birch:1.17,oak:.74,willow:1.04};
const mix=[new Float32Array(length),new Float32Array(length)];
const at=i=>cues[Math.min(cues.length-1,Math.max(0,i))];

function envelopes(ear){
  let wind=.2,leaves=.3,space=0,bite=1;
  const samples=[];
  for(let i=0;i<=cues.length;i++){
    const [,side,focus,slip=0]=at(i);
    const [speed]=at(i-3+Math.round(8*ear*side));
    const gust=Math.min(1.46,speed/(short?.speed??28));
    const kind=short?.chapters?at(i)[4]:short?short.order[Math.min(short.order.length-1,Math.floor(i/fps/short.seconds))]:i<turn?programme[Math.floor(i/fps/orbitSeconds)]:
      stormOrder[Math.min(stormOrder.length-1,Math.floor((i-turn)/fps/stormSeconds))];
    const near=Math.min(1,4.6/focus);
    space+=.084*(near-space);
    bite+=.062*(spectrum[kind]-bite);
    wind+=(gust-wind)*(gust>wind?.24:.068);
    leaves+=.19*(Math.sqrt(gust)+.23*slip-leaves);
    samples.push([.068+.79*wind,.06+.032*space+(.19+.52*space)*leaves*bite]);
  }
  return samples;
}
const env=[envelopes(-1),envelopes(1)];
const bands=()=>({bottom:0,low:0,rumble:0,branch:0,airy:0,bright:0,swell:0});
const filters=[bands(),bands()];
for(let i=0;i<length;i++){
  const frame=Math.floor(i/hz),p=i/hz-frame;
  const centre=noise();
  for(let c=0;c<2;c++){
    const a=env[c][frame],b=env[c][frame+1],f=filters[c];
    const wind=a[0]+(b[0]-a[0])*p,leaves=a[1]+(b[1]-a[1])*p;
    const source=.68*centre+.72*noise();
    f.bottom+=.0038*(source-f.bottom);
    f.low+=.033*(source-f.low);
    f.rumble+=.017*(f.low-f.rumble);
    f.branch+=.114*(source-f.branch);
    const local=noise();
    f.airy+=.18*(local-f.airy);
    f.bright+=.58*(local-f.bright);
    f.swell+=.00058*(noise()-f.swell);
    const lift=1+.29*Math.tanh(f.swell*115);
    mix[c][i]=(f.rumble-f.bottom)*wind*1.32+(f.branch-f.low)*(.088*wind+.04*leaves)
      +(f.bright-f.airy)*leaves*.048*lift;
  }
}
// Small asynchronous swishes from neighbouring blades. Use a soft attack
// and a different centre frequency and stereo position for each cluster.
for(let i=0;i<length;){
  const frame=Math.floor(i/hz),power=env[0][frame][1];
  const pan=random()*Math.PI/2,seconds=.042+random()*.17,cutoff=.21+.39*random();
  const amp=(.013+.04*random())*power;
  let slow=0,quick=0;
  for(let k=0;k<rate*seconds&&k+i<length;k++){
    const n=noise(),env=Math.sin(Math.PI*k/seconds/rate)**2;
    slow+=.12*(n-slow);quick+=cutoff*(n-quick);
    const sound=(quick-slow)*env*amp;
    mix[0][i+k]+=sound*Math.cos(pan);
    mix[1][i+k]+=sound*Math.sin(pan);
  }
  i+=Math.floor(rate*(.012+.048*random())/(.42+power));
}
const pcm=Buffer.alloc(length*4);
for(let i=0;i<length;i++){
  const k=Math.min(1,i/(rate*.44),(length-1-i)/(rate*1.3));
  const fade=k*k*(3-2*k);
  for(let c=0;c<2;c++)pcm.writeInt16LE(Math.round(30000*Math.tanh(4.1*mix[c][i]*fade)),4*i+2*c);
}
writeFileSync(temp+'/'+(short?.score??'Quartet')+'-stereo.s16le',pcm);
console.log('Stereo',length/rate,'seconds at',rate,'Hz');
