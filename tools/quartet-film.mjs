// Join independently rendered camera takes. A continuous wind track bridges
// the species cuts. Chapter titles are metadata, never rendered into the shot.
import {execFileSync} from 'node:child_process';
import {writeFileSync,mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {species} from 'living-forest';
import {portrait} from './portrait.mjs';
import {programme,orbitSeconds,takeSeconds,stormOrder,stormSeconds} from '../orbit.js';

const temp='/private/tmp/forest-qa';
const masters=process.env.QUARTET_PARTS||temp;
const pcm=join(temp,(portrait?.score??'Quartet')+'-stereo.s16le');
const cut=programme.length*orbitSeconds;
const total=portrait?portrait.duration:cut+stormOrder.length*stormSeconds;
assert.equal(statSync(pcm).size,total*48000*4);
mkdirSync('dist',{recursive:true});
const parts=portrait?.chapters??(portrait?portrait.order.map(kind=>({name:portrait.title,kind,seconds:portrait.seconds})):[
  ...programme.map(kind=>({name:'Orbit',kind,seconds:orbitSeconds})),
  ...stormOrder.map(kind=>({name:'Squall',kind,seconds:stormSeconds}))
]);
function joinFilm(title,offset){
  const list=[],metadata=[';FFMETADATA1','title=Living Forest · '+title];
  const output='dist/Living-Forest-'+title+'-4K60.mp4';
  let start=0,header;
  for(const {name,kind,seconds} of parts.slice(offset)){
    const file=join(masters,name+'-'+kind+'.mp4');
    const [v]=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',
      '-show_data_hash','sha256',file],{timeout:30000})).streams;
    const count=seconds*60;
    assert.equal(v.codec_name,'h264');
    assert.equal(v.color_space,'bt709');
    assert.equal(v.width,3840);
    assert.equal(v.height,2160);
    assert.equal(v.r_frame_rate,'60/1');
    assert.equal(+v.nb_frames,count);
    assert.equal(+v.duration,seconds);
    assert.equal(v.extradata_hash,header??v.extradata_hash,'AVC configuration changed');
    header=v.extradata_hash;
    list.push("file '"+file+"'");
    const wide=kind==='maple'||kind==='oak';
    const shots=portrait?.chapters?[name==='Mechanics'?'Leaf mechanics':name]:portrait?[portrait.title]:name==='Squall'?['Storm']:wide?['Crown','Leaves']:['Leaves','Crown'];
    for(const shot of shots){
      const ms=seconds*1000/shots.length;
      metadata.push('[CHAPTER]','TIMEBASE=1/1000','START='+start,'END='+(start+ms),
        'title='+species[kind].name+' · '+shot);
      start+=ms;
    }
    console.log(kind,count,'frames');
  }
  const video=join(temp,title+'-parts.txt'),chapters=join(temp,title+'-chapters.txt');
  writeFileSync(video,list.join('\n')+'\n');
  writeFileSync(chapters,metadata.join('\n')+'\n');
  execFileSync('ffmpeg',['-v','error','-n','-f','concat','-safe','0','-i',video,
    '-f','s16le','-ar','48000','-ac','2',...(offset?['-ss',String(cut)]:[]),'-i',pcm,
    '-f','ffmetadata','-i',chapters,'-map','0:v:0','-map','1:a:0','-map_metadata','2','-map_chapters','2',
    '-c:v','copy','-c:a','aac','-b:a','256k',...(offset?['-af','afade=t=in:d=0.33']:[]),
    '-movflags','+faststart',output],{timeout:300000,stdio:'inherit'});
  console.log(output);
}
if(portrait)joinFilm(portrait.title,0);
else{
  if(!process.argv.includes('--storm-only'))joinFilm('Quartet',0);
  if(!process.argv.includes('--main-only'))joinFilm('Squall',programme.length);
}
