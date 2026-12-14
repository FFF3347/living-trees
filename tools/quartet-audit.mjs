// Inspect the muxed files, including the order, timing and picture at every
// chapter boundary. Decode the complete master once and compare the storm
// segment with the stand-alone cut by hashing its video packets.
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {portrait} from './portrait.mjs';
import {programme,stormOrder,orbitSeconds,takeSeconds,stormSeconds} from '../orbit.js';

const title=portrait?.title??'Quartet';
const fps=60,cut=programme.length*orbitSeconds,total=portrait?portrait.duration:cut+stormOrder.length*stormSeconds;
const master='dist/Living-Forest-'+title+'-4K60.mp4',storm='dist/Living-Forest-Squall-4K60.mp4';
const probe=(path,...args)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...args,path],
  {encoding:'utf8',timeout:120000,maxBuffer:16e6}));
function inspect(path,duration,chapters){
  const meta=probe(path,'-show_entries','stream=codec_name,codec_type,color_space,color_transfer,color_primaries,width,height,channels,sample_rate,duration,r_frame_rate,nb_frames:chapter=start_time,end_time:chapter_tags=title');
  const video=meta.streams.find(x=>x.codec_type==='video'),audio=meta.streams.find(x=>x.codec_type==='audio');
  assert.equal(video.width,3840);assert.equal(video.height,2160);
  assert.equal(video.codec_name,'h264');assert.equal(video.color_space,'bt709');
  assert.equal(video.r_frame_rate,'60/1');assert.equal(+video.nb_frames,duration*fps);
  assert.equal(+video.duration,duration);assert.equal(audio.channels,2);
  assert.equal(+audio.sample_rate,48000);assert.ok(Math.abs(+audio.duration-duration)<.022);
  assert.equal(meta.chapters.length,chapters);
  const {packets}=probe(path,'-select_streams','v:0','-show_packets','-show_entries','packet=pts_time,flags,data_hash','-show_data_hash','sha256');
  packets.sort((a,b)=>+a.pts_time-b.pts_time);
  assert.equal(packets.length,duration*fps);
  let error=0;
  for(const [i,p] of packets.entries()){
    error=Math.max(error,Math.abs(i/fps-Number(p.pts_time)));
    assert.ok(p.data_hash);
  }
  assert.ok(error<.0001,'Irregular presentation timestamp');
  let offset=0;
  for(const [i,ch] of meta.chapters.entries()){
    assert.equal(+ch.start_time,offset);
    assert.ok(packets[offset*fps].flags.includes('K'));
    offset+=portrait?.chapters?.[i].seconds??(portrait?portrait.seconds:path===storm||offset>=cut?stormSeconds:takeSeconds);
    assert.equal(+ch.end_time,offset);
  }
  assert.equal(offset,duration);
  return {meta:{...meta,maxTimeError:error},hashes:packets.map(p=>p.data_hash)};
}

const long=inspect(master,total,portrait?portrait.order.length:programme.length*2+stormOrder.length);
const short=portrait?null:inspect(storm,total-cut,stormOrder.length);
if(short)assert.deepEqual(long.hashes.slice(cut*fps),short.hashes);
let preserved;
if(title==='Drift-Study'){
  const source=process.env.DRIFT_MASTER||'dist/Living-Forest-Drift-4K60.mp4';
  const original=probe(source,'-select_streams','v:0','-show_packets','-show_entries','packet=data_hash','-show_data_hash','sha256');
  const kept=[];
  let frame=0;
  for(const shot of portrait.chapters){
    if(shot.name==='Drift')kept.push(...long.hashes.slice(frame,frame+shot.seconds*fps));
    frame+=shot.seconds*fps;
  }
  assert.equal(kept.length,original.packets.length);
  for(const [i,p] of original.packets.entries())assert.equal(kept[i],p.data_hash,'Changed Drift packet '+i);
  preserved=kept.length;
}
const width=256,height=144,size=width*height;
const frames=new Set(),takes=long.meta.chapters.map(ch=>({start:+ch.start_time,end:+ch.end_time,title:ch.tags.title,
  minLuma:255,maxLuma:0,peakStep:0,peakFrame:0,cutStep:null,differences:[]}));
let index=0,take=0,filled=0,previous=Buffer.alloc(size),current=Buffer.alloc(size);
const ff=spawn('ffmpeg',['-v','error','-threads','6','-filter_threads','3','-i',master,'-an',
  '-vf','scale='+width+':'+height+':flags=area,format=gray','-fps_mode','passthrough',
  '-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit'],timeout:900000});
const done=new Promise((resolve,reject)=>{
  ff.on('error',reject);
  ff.on('close',code=>code===0?resolve():reject(Error('Decode failed '+code)));
});
for await(const buffer of ff.stdout){
  for(let offset=0;offset<buffer.length;){
    const n=Math.min(buffer.length-offset,size-filled);
    buffer.copy(current,filled,offset,offset+n);
    offset+=n;filled+=n;
    if(filled<size)continue;
    if(index===takes[take].end*fps)take++;
    const shot=takes[take];
    frames.add(createHash('sha256').update(current).digest('hex'));
    let change=0,y=0;
    for(let j=0;j<size;j++){change+=Math.abs(current[j]-previous[j]);y+=current[j];}
    change/=size;
    shot.minLuma=Math.min(shot.minLuma,y/size);
    shot.maxLuma=Math.max(shot.maxLuma,y/size);
    if(index===shot.start*fps){
      if(index)shot.cutStep=change;
      console.log('Checking',shot.title,index);
    }else{
      shot.differences.push(change);
      if(change>shot.peakStep){shot.peakStep=change;shot.peakFrame=index;}
    }
    [previous,current]=[current,previous];filled=0;index++;
  }
}
await done;
assert.equal(index,total*fps);
assert.equal(filled,0);
assert.equal(frames.size,index,'Repeated frame');
for(const shot of takes){
  // The first plate is a fine wire mesh on pure black.
  assert.ok(shot.minLuma>(title==='Lamina'||shot.title.endsWith('Leaf mechanics')?1:12)&&shot.maxLuma<242);
  const d=shot.differences.sort((a,b)=>a-b);
  shot.medianStep=d[Math.floor(d.length/2)];
  shot.p95Step=d[Math.floor(.95*d.length)];
  delete shot.differences;
}
const summary={film:long.meta,standalone:short?.meta,identicalStormPackets:short?.hashes.length,
  identicalDriftPackets:preserved,decoded:index,distinct:frames.size,analysisSize:[width,height],takes};
writeFileSync('evidence/'+title.toLowerCase()+'-film.json',JSON.stringify(summary,(k,v)=>typeof v==='number'?+v.toFixed(7):v,2)+'\n');
console.log(index,'frames and',frames.size,'distinct pictures');
