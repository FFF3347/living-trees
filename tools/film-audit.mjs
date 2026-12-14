import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const path=process.argv[2]||'dist/Living-Forest.mp4';
const solo=process.argv.includes('--solo');
const dance=solo||process.argv.includes('--dance');
const branch=dance||process.argv.includes('--branch');
const bark=process.argv.includes('--bark'),relief=process.argv.includes('--relief');
const sunrise=process.argv.includes('--sunrise');
const leaves=process.argv.includes('--leaves');
const rustle=process.argv.includes('--rustle');
const canopy=rustle||process.argv.includes('--canopy');
const branches=sunrise||leaves||process.argv.includes('--branches');
const crown=canopy||branches||relief||bark||process.argv.includes('--crown');
const uhd=crown||branch||process.argv.includes('--uhd');
const maple=uhd||process.argv.includes('--maple');
const frameCount=branch?600:canopy?1800:maple?900:1800;
const ff=(binary,args)=> {
  const r=spawnSync(binary,args,{timeout:120000,encoding:'utf8',maxBuffer:32e6});
  if(r.status!==0)throw Error(r.stderr||r.error);
  return r.stdout;
};
const streams=JSON.parse(ff('ffprobe',['-v','error','-show_entries',
  'stream=codec_name,width,height,color_space,color_transfer,color_primaries,r_frame_rate,duration,nb_frames,channels,sample_rate',
  '-of','json',path])).streams;
const frames=ff('ffmpeg',['-v','error','-i',path,'-an','-vf',
  'scale=160:90:flags=area,format=gray','-f','framemd5','-']).split('\n').filter(s=>s&&!s.startsWith('#')).map(l=>l.split(',').at(-1).trim());
const adjacent=frames.filter((f,i)=>i&&f===frames[i-1]).length;
const data=ff('ffmpeg',['-v','error','-i',path,'-an','-vf',
  'scale=320:180:flags=area,signalstats,metadata=mode=print:file=-','-f','null','-']);
const values=k=>Array.from(data.matchAll(new RegExp('lavfi.signalstats.'+k+'=([.0-9]+)','g')),m=>Number(m[1]));
const diff=values('YDIF'),luma=values('YAVG');
const summary={streams,frames:frames.length,adjacent,distinct:new Set(frames).size,
  minLuma:Math.min(...luma),maxLuma:Math.max(...luma),peakDifference:Math.max(...diff),
  peakFrame:diff.indexOf(Math.max(...diff))};
if(canopy){
  // Mean absolute luma change from the preceding frame, grouped by second.
  // This includes the camera arc, lighting and all actual branch movement.
  summary.lumaChangeBySecond=Array.from({length:30},(_,i)=>{
    const values=diff.slice(i*60,(i+1)*60);
    return +(values.reduce((a,b)=>a+b,0)/values.length).toFixed(4);
  });
}
console.log(summary);
if(uhd){
  const video=streams.find(s=>s.codec_name==='h264');
  if(video?.width!==3840||video?.height!==2160||video.r_frame_rate!==(branch||canopy?'60/1':'30/1')||
     Number(video.duration)!==(branch?10:30)||summary.distinct!==frameCount)throw Error('UHD delivery check failed');
}
writeFileSync(rustle?'evidence/rustle-film.json':canopy?'evidence/canopy-film.json':leaves?'evidence/folio-film.json':sunrise?'evidence/sky-film.json':branches?'evidence/limbs-film.json':relief?'evidence/relief-film.json':bark?'evidence/bark-film.json':crown?'evidence/crown-film.json':solo?'evidence/dance-release-film.json':dance?'evidence/dance-film.json':branch?'evidence/branch-film.json':process.argv.includes('--wind')?'evidence/gusts-film.json':uhd?'evidence/maple-4k-film.json':maple?'evidence/maple-film.json':'evidence/film.json',JSON.stringify(summary,null,2)+'\n');
if(frames.length!==frameCount||adjacent>0||summary.minLuma<18||summary.maxLuma>235||streams.length!==2)process.exitCode=1;
