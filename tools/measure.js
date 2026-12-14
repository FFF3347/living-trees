const send=payload=>window.report?window.report(payload):new Promise(done=>{
  if(payload.log)console.log(payload.log);
  requestAnimationFrame(done);
});

function quantiles(values){
  const a=values.slice().sort((a,b)=>a-b);
  return {min:a[0],median:a[Math.ceil(a.length/2)-1],p95:a[Math.ceil(a.length*.95)-1],max:a.at(-1)};
}
export async function check(w,params){
  const {gl,canvas,view,forest,camera}=w,qa=params.get('qa');
  const pixel=new Uint8Array(4);
  const finish=()=>gl.readPixels(960,540,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  finish();
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const setup={count:forest.trees.length,gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
    api:gl.getParameter(gl.VERSION),ua:navigator.userAgent,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight};
  await send({log:JSON.stringify(setup)});
  if(qa==='verify'){
    const assert=(x,label)=>{if(!x)throw Error(label)};
    const t=forest.trees[0],snapshot=()=>JSON.stringify(forest.trees.map(t=>[t.x,t.y,t.z,t.radius,t.height]));
    const trees=snapshot();
    const first=view.roots.get(0);
    const memory=()=>({...w.renderer.info.memory});
    const snapshotBefore=memory();
    w.draw(8.5);
    const click=w.cast(0,0);
    assert(click?.tree?.id===0,'Oak not selectable');
    const timed=forest.gusts.at(-1);
    assert(timed.x===t.x&&timed.z===t.z,'Gust misplaced');
    const farTime=forest.seek(8.81).motion(t,0);
    const local=forest.motion(t,1);
    assert(Math.abs(local.pulse)>.2,'Gust failed');
    assert(local.x===farTime.x&&local.z===farTime.z,'Wind phase changed');
    assert(local.flex!==0&&farTime.flex===0,'Detail modes');
    for(const d of [16,29,37,45,12]){
      camera.position.set(t.x+d,t.y+2,t.z);
      camera.lookAt(t.x,t.y+1,t.z);
      w.draw(8.81,false);
      if(d<40)assert(view.roots.get(0)?.geometry.attributes.position.array.every((v,i)=>v===first.geometry.attributes.position.array[i]),'Root moved');
    }
    const years=[];
    for(const year of [0,20,43,100,15,100]){
      const started=performance.now();
      forest.setYear(year);w.draw(8.81);finish();
      years.push([year,forest.trees.filter(t=>t.height>0).length,performance.now()-started]);
    }
    assert(trees===snapshot(),'Rewind changed tree data');
    for(let i=0;i<60;i++)w.draw(i*.5);
    w.draw(0);finish();
    const afterLoop=memory();
    w.dispose();view.dispose();forest.dispose();
    const disposed=memory();
    assert(disposed.geometries===0&&disposed.textures===0&&!view.group.parent,'GPU leak '+JSON.stringify(disposed));
    assert(!forest.trees.length&&!forest.cells.size,'CPU leak');
    await send({log:JSON.stringify({...setup,snapshotBefore,afterLoop,disposed,click:click.tree.id,pulse:local.pulse,years})});
  }else if(qa==='bench'){
    for(let i=0;i<36;i++){w.draw(i*30/36);finish()}
    const times=[],visible=[],near=[],profile=[];
    const sample=params.has('profile');
    const timer={};
    if(sample){
      for(const [obj,name,key] of [[view,'addRoot','root'],[view.contact,'update','contact'],[view,'update','view'],[w.renderer,'render','submit']]){
        const fn=obj[name].bind(obj);
        obj[name]=(...args)=>{
          const start=performance.now(),v=fn(...args);
          timer[key]=(timer[key]||0)+performance.now()-start;
          return v;
        };
      }
    }
    const n=Number(params.get('frames')||600);
    for(let i=0;i<n;i++){
      if(sample)timer.root=timer.contact=timer.view=timer.submit=0;
      const start=performance.now();
      w.draw(i*30/n);
      const submitted=performance.now();
      finish();
      if(sample)profile.push([i,timer.root,timer.contact,timer.view,timer.submit,performance.now()-submitted,view.roots.size]);
      times.push(performance.now()-start);
      visible.push(view.stats.visible);near.push(view.stats.near);
      if(i%100===0)await send({log:'sample '+i});
      else if(i%5===0)await send({tick:true});
    }
    await send({log:JSON.stringify({...setup,n,ms:quantiles(times),visible:quantiles(visible),near:quantiles(near),
      mean:times.reduce((a,b)=>a+b)/n,frames:times,trees:visible,profile:sample?profile:undefined})});
  }else{
    const fps=Number(params.get('fps')||60);
    const times=params.has('times')?params.get('times').split(',').map(Number):
      Array.from({length:fps*30},(_,i)=>i/fps);
    const width=Number(params.get('width')||1920);
    w.resize(width,Math.round(width*9/16));
    for(const [i,t] of times.entries()){
      if(qa==='roots'){
        const tree=forest.trees[t];
        const angle=Number(params.get('angle')||.41);
        const r=tree.radius*4.1;
        const x=tree.x+Math.cos(angle)*r,z=tree.z+Math.sin(angle)*r;
        camera.position.set(x,w.surface.heightAt(x,z)+tree.radius*.83,z);
        camera.lookAt(tree.x,tree.y+tree.radius*.47,tree.z);
        camera.fov=61;camera.updateProjectionMatrix();
        w.draw(0,false);
      }else w.draw(t);
      const jpeg=canvas.toDataURL('image/jpeg',.975).split(',')[1];
      if(i%60===0||times.length<32)await send({log:'frame '+i+' '+t+' '+JSON.stringify(view.stats)});
      await send({jpeg});
    }
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
  await send({done:true});
}
