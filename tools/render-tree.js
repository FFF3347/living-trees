import {TreeSimulation,plantTree,treeView,windSequence} from '../forest/index.js';
import {growth,growthAge} from '../growth.js';
import {orbitRoute} from '../orbit.js';
import {canopyRail,canopySettings,crosswind} from '../crosswind.js';
import {leafRail,groundRail,specimen} from '../leaf-flight.js';
import {windRail,duration} from '../tree-flight.js';
import {reliefRail,branchRail} from '../relief-stage.js';

// Every recorded frame gets a fresh contact solve. In sample mode only
// requested frames are solved, so previews are for inspecting composition.
export async function capture({renderer,camera,scene,terrain,params}){
  const test=params.get('qa')==='sample';
  const samples=test?new Set((params.get('frames')||'0,10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,165,180').split(',').map(Number)):null;
  const orbit=orbitRoute(params),wide=!!orbit||params.get('flight')==='canopy';
  const fps=wide?60:30;
  const steps=60/fps;
  const count=test?Math.max(...samples)+1:(orbit?orbit.clip??orbit.seconds:duration)*fps;
  const width=test?Number(params.get('width')||1920):3840,height=width*9/16;
  renderer.setPixelRatio(1);
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  const species=params.get('species')||'maple';
  const options={species,...(orbit?orbit.settings(params,species):wide?canopySettings(params):{wind:10,heading:-24})};
  const sim=terrain.surface?plantTree({surface:terrain.surface,...options}):new TreeSimulation(options);
  const settle=orbit?orbit.weather(sim,-138/60):null;
  for(let i=0;i<138;i++)settle?settle.advance(1/60):sim.step();
  const crown=params.has('crown')||(wide&&!test);
  const rail=orbit?orbit.rail:wide?canopyRail:params.has('ground')?groundRail:params.get('flight')==='leaves'?leafRail:params.get('flight')==='branches'?branchRail:params.get('flight')==='relief'?reliefRail:windRail;
  const view=treeView(sim,{crown,lighting:terrain.lighting}),wind=orbit?orbit.weather(sim):wide?crosswind(sim):windSequence(sim);
  await view.ready;
  scene.add(view.group);
  const gl=renderer.getContext();
  if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)throw Error('Drawing buffer scaled');
  await window.report({log:'Direct WebGL 2 capture '+width+' x '+height});
  const avc=orbit&&!test?await (await import('./avc.js')).avcCapture(renderer.domElement,fps,orbit===growth||params.has('grove')?84000000:undefined):null;
  const start=performance.now();
  for(let f=0;f<count;f++){
    let pose;
    if(test&&params.has('lights')){
      const preset=params.get('lights').split(',')[f];
      if(preset)terrain.lighting.configure({lighting:preset});
    }
    if(crown){
      // Each mechanical tick updates springs, collisions and the camera,
      // even between recorded frames.
      for(let k=0;k<steps;k++){
        const at=orbit===growth?orbit.seconds*f/(orbit.seconds*fps-1):(steps*f+k)/60;
        if(orbit===growth)sim.configure({age:growthAge(at)});
        wind.advance(1/60);
        view.update(false,{camera,focusLeaf:rail===leafRail?specimen(sim,view)?.index:rail===windRail&&at<2.5?view.focus?.index:undefined});
        pose=rail(camera,at,sim,view);
      }
      if(test&&f%20===0)await window.report({});
      if(test&&!samples.has(f))continue;
    }else{
      wind.advance(1/fps);
      if(test&&!samples.has(f))continue;
      view.update();
      pose=rail(camera,f/fps,sim,view);
    }
    if(test&&params.has('lights')){
      const fixed=Number(params.get('at')||0);
      pose=rail(camera,fixed,sim,view);
    }
    if(test&&params.has('limbs')){
      const shots=[
        [[-1.1,2.28,2.37],[.49,2.98,.76]],
        [[-.08,2.43,1.25],[.57,2.86,.81]],
        [[.72,2.79,1.64],[.93,3.07,1.25]],
        [[1.69,2.91,1.52],[1.52,3.23,1.23]],
        [[2.29,2.91,1.27],[2.09,3.17,1.21]],
        [[2.22,2.65,1.18],[1.64,3.40,1.15]],
        [[0,2.18,1.25],[0,4.85,.26]],
        [[8.9,3.5,-7.2],[.16,5.21,.3]],
        [[1.46,2.88,.72],[1.4,3.26,1.19]],
        [[.65,2.23,.36],[.27,2.65,.48]],
        [[.25,1.90,4.52],[1.28,3.52,2.36]],
        [[-1.7,3.62,.44],[-.16,4.40,.65]],
        [[1.938,2.957,3.172],[1.984,2.977,3.104]],
        [[13.5,4.6,-11.7],[.06,5.1,.16]]
      ];
      const [eye,target]=shots[f];
      camera.position.fromArray(eye);
      camera.up.set(0,1,0);
      camera.fov=39;
      camera.lookAt(...target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    if(test&&params.has('bark')){
      // Identical studio views for checking silhouettes and branch insertions.
      const shots=[
        [[-.76,1.44,.62],[.02,1.64,.13]],
        [[-.80,2.18,1.01],[.02,2.69,.22]],
        [[-.76,.31,1.37],[0,.20,0]],
        [[.73,2.16,1.32],[.16,2.60,.25]],
        [[.23,.65,.62],[.06,2.99,.36]],
        [[-1.65,.76,2.6],[.02,.52,0]]
      ];
      const [eye,target]=shots[f];
      camera.position.fromArray(eye);
      camera.up.set(0,1,0);
      camera.fov=39;
      camera.lookAt(...target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    const bare=params.has('bare')||test&&params.has('limbs')&&[4,7,8,12,13].includes(f);
    view.display({bare,anatomy:pose.anatomy,clay:params.has('clay'),macro:params.has('bark')||params.has('limbs')?0:pose.macro});
    terrain(camera,sim,view);
    renderer.render(scene,camera);
    if(gl.getError()!==0)throw Error('GL error at frame '+f);
    if(avc){await avc.frame(f);continue;}
    const jpeg=renderer.domElement.toDataURL('image/jpeg',.995).split(',')[1];
    await window.report(f%60===0?{jpeg,log:'Frame '+f+' of '+count}:{jpeg});
  }
  if(avc)await avc.finish(count);
  await window.report({log:'Captured '+count+' ticks in '+Math.round(performance.now()-start)+' ms'});
  view.dispose();
  terrain.dispose?.();
  renderer.dispose();
  await window.report({done:true});
}
