// Original stereo ambience for the offline flight. Filtered noise drives the
// water and the travelling gust. The few calls are frequency sweeps.
import {crosswind,firstBreeze} from '../crosswind.js';
import {TreeSimulation,rng,windPulses} from 'living-forest/simulation';
import {writeFileSync} from 'node:fs';

const gusts=process.argv.includes('--wind');
const canopy=process.argv.includes('--canopy');
const maple=canopy||gusts||process.argv.includes('--maple');
const rand=rng(35),rate=48000,n=rate*30,TAU=Math.PI*2;
const channels=[new Float32Array(n),new Float32Array(n)];
const buffer=Buffer.alloc(44+n*4);
const gaussian=(x,t,w)=>Math.exp(-((x-t)**2)/(w*w));
function pan(index,x,v,p){
  if(index<0||index>=n)return;
  channels[0][index]+=x*Math.cos(p*Math.PI/2)*v;
  channels[1][index]+=x*Math.sin(p*Math.PI/2)*v;
}
// Sample the actual mechanical clock for the wind bed. Delay the far
// side by the propagation time across the crown, reversing with the gust.
function canopyEnvelope(){
  const tree=new TreeSimulation({species:'maple',...firstBreeze});
  for(let j=0;j<138;j++)tree.step();
  const wind=crosswind(tree),samples=[];
  for(let i=0;i<1800;i++){
    wind.advance(1/60);
    const strength=Math.min(1.15,tree.speed/29);
    samples.push({strength,side:Math.sin(tree.settings.heading*Math.PI/180)});
  }
  const at=t=>samples[Math.max(0,Math.min(1799,Math.floor(60*t)))];
  return [0,1].map(c=>{
    const levels=new Float32Array(1801);
    let breeze=0;
    for(let i=0;i<=1800;i++){
      const t=i/60;
      const incoming=at(t-.06+(2*c-1)*.144*at(t).side).strength;
      breeze+=(incoming-breeze)*(incoming>breeze?.28:.078);
      levels[i]=.062+.79*breeze+.094*incoming;
    }
    return levels;
  });
}
const levels=canopy?canopyEnvelope():null;
for(const [c,track] of channels.entries()){
  let slow=0,mid=0,lows=0,rumble=0,spark=0,air=0;
  for(let i=0;i<n;i++){
    const t=i/rate,white=rand()*2-1;
    slow+=.003*(white-slow);
    mid+=.078*(white-mid);
    lows+=.024*(white-lows);
    air+=.22*(white-air);
    rumble+=.013*(lows-rumble);
    spark+=.60*(white-spark);
    const stream=maple?0:gaussian(t,15.9,3.53);
    const arrival=t-.13*c;
    let wind=maple
      ?.145+.055*Math.sin(1.6*t)+.34*gaussian(arrival,.32,.63)+.61*gaussian(arrival,4.34,.56)
        +.56*gaussian(arrival,6.68,.58)+.17*gaussian(arrival,10.2,2.6)+.12*gaussian(arrival,22,.94)
        +.74*gaussian(arrival,24.26,.87)
      :.25+.09*Math.sin(1.78*t+.86*c)+.12*Math.sin(.55*t)+1.23*gaussian(t,26.76+1.53*c,1.15);
    if(gusts){
      wind=.12+.049*Math.sin(1.52*t)+.037*Math.cos(3.8*t);
      for(const [at,peak] of windPulses){
        const delta=arrival-at-.78;
        if(Math.abs(delta)<2.2)wind+=peak*(.038*gaussian(delta,0,.45)+.012*gaussian(delta,.37,.78));
      }
    }
    if(levels){
      const position=t*60,j=Math.floor(position),samples=levels[c];
      wind=samples[j]+(samples[j+1]-samples[j])*(position-j);
    }
    const rustle=.56+.28*Math.cos(5.3*t+.75*c)+.14*Math.sin(31.4*t);
    track[i]=(rumble-slow)*wind*1.86+(mid-lows)*(.084*wind+.19*stream)
      +(spark-air)*(.048*wind*rustle+.073*stream)+.065*air*stream;
  }
}
if(!maple)for(let i=0;i<1370;i++){
  const start=8+rand()*15,amp=.035*gaussian(start,16.1,2.53)*rand();
  const f=330+rand()**2*2350,p=rand(),length=.038+rand()*.091;
  for(let j=0;j<length*rate;j++){
    const t=j/rate,q=t/length;
    pan(Math.floor(start*rate)+j,Math.sin(TAU*f*t*(1+.2*q)),amp*Math.sin(q*Math.PI)**2,p);
  }
}
if(!maple)for(const [s,key,azimuth] of [[.92,2400,.72],[5.11,1930,.26],[9.67,2900,.7],[17.61,2320,.21],[22.22,1940,.62]]){
  for(let k=0;k<4;k++){
    const start=s+k*.18+.026*rand(),duration=.083+rand()*.114;
    let phase=0;
    for(let j=0;j<duration*rate;j++){
      const q=j/(duration*rate);
      const f=key*(1+.27*Math.sin(q*3.14)+.06*Math.cos(30*q)+.17*Math.sin(k*4));
      phase+=TAU*f/rate;
      const x=Math.sin(phase)+.22*Math.sin(phase*2.01);
      const amp=.043*Math.sin(Math.PI*q)**2*(1-.13*k);
      const sample=Math.floor(start*rate)+j;
      pan(sample,x,amp,azimuth);
      pan(sample+4000,x,amp*.15,1-azimuth);
    }
  }
}
// Fade in and leave a tail as the front clears the valley.
for(let i=0;i<n;i++)for(let c=0;c<2;c++){
  const gain=Math.min(1,i/(.35*rate),(n-1-i)/(1.25*rate));
  buffer.writeInt16LE(Math.round(30200*Math.tanh(2.7*channels[c][i]*gain)),44+i*4+c*2);
}
buffer.write('RIFF');buffer.writeUInt32LE(buffer.length-8,4);buffer.write('WAVEfmt ',8);
buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(2,22);
buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*4,28);buffer.writeUInt16LE(4,32);
buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(n*4,40);
writeFileSync('/private/tmp/forest-qa/'+(canopy?'crosswind':gusts?'gusts':maple?'leaves':'air')+'.wav',buffer);
