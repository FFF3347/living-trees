import {mkdtempSync,copyFileSync,writeFileSync,cpSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

const folder = mkdtempSync(join(tmpdir(),'living-forest-'));
function run(cmd,args,cwd=folder){
  return execFileSync(cmd,args,{cwd,encoding:'utf8',timeout:120000});
}
const pack = JSON.parse(run('npm',['pack','--json','--pack-destination',folder],process.cwd()))[0];
for(const file of ['index.html','main.js','check.ts'])copyFileSync('examples/minimal/'+file,join(folder,file));
writeFileSync(join(folder,'package.json'),JSON.stringify({private:true,type:'module'}));
const args=['install','--ignore-scripts','--no-audit','--no-fund','--prefer-offline','./'+pack.filename,
  'three@0.171.0','typescript@5.9.3','@types/three@0.171.0'];
if(process.argv.includes('--offline'))args.push('--offline');
run('npm',args);
run('node_modules/.bin/tsc',['--noEmit','--strict','--module','nodenext','--target','es2022','check.ts']);
const smoke=run('node',['--input-type=module','-e',`
  import {Forest, Terrain, TreeSimulation, plantTree, treeView, leafPlate, refineLeaves, windSequence, branchStudy, forestLight, lightingPresets} from 'living-forest';
  import {Forest as Sim} from 'living-forest/simulation';
  import assert from 'node:assert/strict';
  const {readFileSync}=await import('node:fs');
  const bytes=readFileSync('node_modules/living-forest/forest/assets/cloud-cells.dat');
  const lighting=forestLight({lighting:'dawn',clouds:bytes,backlight:true,pollen:400});
  assert.equal(lighting.group.children.find(n=>n.isPoints).geometry.attributes.position.count,400);
  assert.equal(lighting.cloudy,true);
  assert.equal(lighting.setTime(7).setClouds(null).cloudy,false);
  assert.equal(Object.keys(lightingPresets).length,7);
  assert.equal(lighting.configure({lighting:'moon'}).settings.bearing,21);
  lighting.dispose();
  const surface=new Terrain({bounds:[-32,-32,32,32],columns:96,height:(x,z)=>x*.1});
  const forest=new Forest({surface,count:80,seed:21});
  assert.ok(forest instanceof Sim);
  assert.equal(forest.trees.length,80);
  const legacy=new TreeSimulation().step();
  const maple=plantTree({surface,x:4,z:7});
  assert.equal(maple.settings.trunkFlex,1);
  const stem=maple.branches[0][7],k=stem.spring;
  maple.configure({trunkFlex:4});
  assert.equal(stem.spring,k/4);
  maple.configure({trunkFlex:1});
  assert.equal(maple.settings.windRipple,0);
  assert.equal(maple.configure({windRipple:.8}).settings.windRipple,.8);
  maple.configure({windRipple:0});
  assert.equal(maple.settings.leafBreeze,0);
  assert.equal(maple.configure({leafBreeze:1}).settings.leafBreeze,1);
  maple.configure({leafBreeze:0});
  assert.ok(maple instanceof TreeSimulation);
  assert.equal(maple.leaves,42438);
  assert.equal(typeof treeView,'function');
  const breeze=windSequence(maple);
  breeze.advance(1/30);
  assert.equal(breeze.time,1/30);
  assert.equal(maple.pulseSpeed,14);
  const branch=branchStudy(maple,572);
  assert.equal(branch.geometry.instanceCount,513);
  assert.equal(typeof leafPlate,'function');
  assert.equal(branch.sampleLeaf(106).sourceId,13805);
  assert.equal(branch.sampleLeaf(109).vertices.length,36);
  const pair=refineLeaves([branch.sampleLeaf(106), branch.sampleLeaf(109)]);
  assert.equal(pair[0].vertices.length,25*37*3);
  assert.equal(branch.contactAt(106,109)!==null,branch.hasContact(106,109));
  assert.equal(typeof branch.hasContact(106,109),'boolean');
  assert.ok(branch.audit().hits<branch.audit('disk').hits);
  branch.dispose();
  assert.ok(Math.abs(maple.origin.y-.4)<1e-6);
  console.log(JSON.stringify({presets:Object.keys(lightingPresets).length,planted:forest.trees.length,leaves:legacy.leaves,branchLeaves:branch.geometry.instanceCount}));
  forest.dispose();
`]);
if(process.argv.includes('--local-example')){
  mkdirSync('dist',{recursive:true});
  copyFileSync(join(folder,pack.filename),join('dist',pack.filename));
  for(const dep of ['living-forest','three']){
    cpSync(join(folder,'node_modules',dep),join('examples/minimal/node_modules',dep),{recursive:true});
  }
}
console.log(JSON.stringify({filename:pack.filename,sha:pack.shasum,bytes:pack.size,strictTypes:true,...JSON.parse(smoke)}));
