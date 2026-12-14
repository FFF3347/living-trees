// Run from the repo root after compiling tools/WebKit.swift as Runner.
import {spawn} from 'node:child_process';
import {createWriteStream,writeFileSync,mkdirSync} from 'node:fs';
import {finished} from 'node:stream/promises';
import {once} from 'node:events';
import {orbitRoute} from '../orbit.js';
const temp='/private/tmp/forest-qa';
const [base,mode,name,query='']=process.argv.slice(2);
if(!/^[\w-]+$/.test(name)||!['legacy','studio','gpu','stills','roots','bench','film','verify','minimal','live','sample'].includes(mode))throw Error('Use MODE NAME OPTIONS');
const study=new URLSearchParams(query).has('tree');
const branch=new URLSearchParams(query).has('branch');
const plate=new URLSearchParams(query).has('lamina');
const url=new URL(plate?'lamina.html':branch?'branch.html':mode==='studio'?'tools/studio.html':['legacy','minimal'].includes(mode)?'index.html':study?'forest.html':'population.html',base);
if(!['127.0.0.1','localhost'].includes(url.hostname)||url.protocol!=='http:')throw Error('Local HTTP only');
url.search='qa='+mode+'&'+query;
mkdirSync(temp,{recursive:true});
const orbit=study&&orbitRoute(url.searchParams);
// A dense willow in UHD can outlast a short QA run. The native runner
// also watches the interval between submitted frames.
const runner=spawn(temp+'/Runner',[url.href],{timeout:orbit&&mode==='film'?3600000:1200000});
const result=once(runner,'exit');
let lines='';
runner.stderr.setEncoding('utf8');
runner.stderr.on('data',chunk=>{lines+=chunk;process.stderr.write(chunk.length>700?chunk.slice(0,420)+'…\n':chunk)});
let sink;
if(mode==='film'&&(orbit||plate)){
  // The growth portrait can use the last fifteen seconds of a local score.
  const music=orbit?.name==='growth'&&process.argv[6]?
    ['-sseof','-15','-i',process.argv[6],'-map','0:v:0','-map','1:a:0',
      '-af','aresample=48000,apad,atrim=duration=15,afade=t=in:d=0.35,afade=t=out:st=13.9:d=1.1,volume=-1dB',
      '-c:a','aac','-b:a','256k','-ac','2']:[];
  const ff=spawn('ffmpeg',['-v','error','-n','-fflags','+genpts','-r','60','-f','h264','-i','pipe:0',...music,
    '-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    '-movflags','+faststart',temp+'/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']});
  sink=once(ff,'exit').then(([code])=>{if(code)throw Error('AVC mux failed')});
  runner.stdout.pipe(ff.stdin);
}else if(mode==='film'){
  const canopy=study&&url.searchParams.get('flight')==='canopy';
  const fps=branch||canopy?60:study?30:Number(url.searchParams.get('fps')||60);
  const gusts=study&&url.searchParams.has('audio');
  const audio=gusts||branch?['-i',temp+(canopy?'/crosswind.wav':'/gusts.wav'),'-c:a','aac','-b:a','224k']:[];
  if(branch)audio.push('-t','10','-af','afade=t=out:st=9.22:d=0.78');
  const ff=spawn('ffmpeg',['-loglevel','error',gusts||branch?'-n':'-y','-f','mjpeg','-framerate',String(fps),'-i','pipe:0',...audio,
    '-vf','scale='+(study||branch?'iw:ih':'1920:1080')+':flags=lanczos:out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf',url.searchParams.has('crown')?'18':study?'15':'16','-movflags','+faststart',(gusts||branch?'dist/':temp+'/')+name+'.mp4'],{stdio:['pipe','ignore','inherit']});
  sink=once(ff,'exit').then(([code])=>{if(code)throw Error('FFmpeg failed')});
  runner.stdout.pipe(ff.stdin);
}else{
  const solid=mode==='verify'&&url.searchParams.has('solid');
  const file=createWriteStream(solid?'dist/'+name+'.stl':temp+'/'+name+'.mjpg');
  sink=finished(file);
  runner.stdout.pipe(file);
}
const [[status]]=await Promise.all([result,sink]);
if(status!==0)throw Error('WebKit exit '+status);
if(['legacy','studio','gpu','bench','verify','minimal','live'].includes(mode)){
  const data=JSON.parse(lines.trim().split('\n').filter(x=>x.startsWith('{')).at(-1));
  writeFileSync('evidence/'+name+'.json',JSON.stringify(data)+'\n');
}
