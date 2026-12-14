// Stream complete WebGL takes into a single MP4 without storing five intermediates.
// node tools/grove.mjs --grove http://127.0.0.1:8072/ /path/to/instrumental.m4a
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {once} from 'node:events';
import {species} from 'living-forest';
import {portrait} from './portrait.mjs';

const [, ,flag,base,score]=process.argv;
const tmp='/private/tmp/forest-qa';
if(flag!=='--grove'||!base||!score)throw Error('Expected --grove, local HTTP root and soundtrack');
const root=new URL(base);
if(root.protocol!=='http:'||!['localhost','127.0.0.1'].includes(root.hostname))throw Error('Local HTTP only');
const output='dist/Living-Forest-Grove-4K60.mp4';
if(existsSync(output))throw Error(output+' already exists');
const duration=+execFileSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries',
  'stream=duration','-of','csv=p=0',score],{timeout:15000});
if(!(duration>=portrait.duration))throw Error('Provide at least 34 s of music');
mkdirSync('dist',{recursive:true});
const metadata=[';FFMETADATA1','title=Living Forest · Grove'];
let start=0;
for(const {kind,name,seconds} of portrait.chapters){
  const end=start+seconds*1000;
  metadata.push('[CHAPTER]','TIMEBASE=1/1000','START='+start,'END='+end,
    'title='+species[kind].name+' · '+(name==='Mechanics'?'Leaf mechanics':'Grove'));
  start=end;
}
const chapters=tmp+'/Grove-chapters.txt';
writeFileSync(chapters,metadata.join('\n')+'\n');
const mux=spawn('ffmpeg',['-v','error','-n','-fflags','+genpts','-r','60','-f','h264','-i','pipe:0',
  '-i',score,'-f','ffmetadata','-i',chapters,'-map','0:v:0','-map','1:a:0','-map_chapters','2','-map_metadata','2',
  '-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
  '-c:a','aac','-ar','48000','-ac','2','-b:a','256k','-af',
  'atrim=duration=34,afade=t=in:d=0.08,afade=t=out:st=31.55:d=2.45,volume=-1dB',
  '-movflags','+faststart',output],{stdio:['pipe','ignore','inherit'],timeout:3600000});
const done=once(mux,'close');
let failure;
mux.stdin.on('error',e=>{failure=e;runner?.kill();});
let runner;
try{
  for(const {kind,name} of portrait.chapters){
    console.log(name,kind);
    const query=name==='Mechanics'?'lamina.html?qa=film&grove':
      'forest.html?qa=film&grove&tree&flight=drift&crown&species='+kind;
    runner=spawn(tmp+'/Runner',[new URL(query,root).href],{stdio:['ignore','pipe','inherit'],timeout:1200000});
    const complete=once(runner,'close');
    runner.stdout.on('error',e=>{failure=e;runner.kill();});
    runner.stdout.pipe(mux.stdin,{end:false});
    const [code]=await complete;
    if(failure)throw failure;
    if(code!==0)throw Error('WebKit exit '+code);
  }
  mux.stdin.end();
  if((await done)[0]!==0)throw Error('FFmpeg mux failed');
  console.log(output);
}finally{
  if(runner?.exitCode===null)runner.kill();
  if(mux.exitCode===null)mux.kill();
}
