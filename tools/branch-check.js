export async function check({qa,params,study,step,draw,renderer,tree,controls,frame,compare,dispose,camera,animate}){
  const gl=renderer.getContext();
  const snap=()=>renderer.domElement.toDataURL('image/jpeg',.99).split(',')[1];
  const flush=()=>{
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    if(gl.getError()!==0)throw Error('WebGL failure');
  };
  await window.report({log:'Branch '+study.branch+' · '+study.geometry.instanceCount+' leaves · '+gl.drawingBufferWidth+' × '+gl.drawingBufferHeight});
  if(qa==='film'||params.has('reel')){
    const solo=params.has('solo');
    compare(!solo);frame(solo?'dance':'side');
    // For the version comparison, restore the old solver's two visible
    // instances on the left only. Selecting surface restores all attributes
    // from the live solver before the right view. No image is composited.
    let baseline,ids;
    const a=study.geometry.attributes;
    if(params.has('dance')&&!solo){
      baseline=await (await fetch(new URL('../evidence/dance-v140-poses.json',import.meta.url))).json();
      ids=baseline.sources.map(id=>a.sourceId.array.indexOf(id));
      if(baseline.version!=='1.4.0'||baseline.poses.length!==600||ids.join()!=='106,109')throw Error('Wrong contact reference');
    }
    function previous(pose){
      for(let k=0;k<ids.length;k++){
        a.hinge.setXY(ids[k],pose[4*k],pose[4*k+1]);
        a.windTwist.setX(ids[k],pose[4*k+2]);
        a.curvature.setX(ids[k],pose[4*k+3]);
      }
    }
    for(let i=0;i<600;i++){
      step();
      if(qa!=='film'&&i%25!==0)continue;
      const check=baseline&&a.hinge.getX(ids[0]);
      draw(i/60,baseline?()=>previous(baseline.poses[i]):undefined);flush();
      if(baseline&&a.hinge.getX(ids[0])!==check)throw Error('Reference leaked into the live pose');
      const jpeg=snap();
      await window.report(i%120===0?{jpeg,log:'Frame '+i+' of 600'}:{jpeg});
    }
  }else if(qa==='sample'){
    for(const i of [0,1,2]){
      if(i)for(let k=0;k<30;k++)step();
      for(const shot of ['wide','pair','side']){
        frame(shot);draw();flush();
        await window.report({jpeg:snap()});
      }
    }
  }else if(qa==='live'&&params.has('fence')){
    // Allow at most two frames in flight, without blocking on readPixels.
    const queue=[],delays=[],costs=[];
    // WKWebView throttles timers in a hidden window. Yield to the host
    // instead and measure unpaced completed work, not presentation rate.
    const wait=()=>window.report({});
    async function retire(){
      const sync=queue.shift();
      let code;
      while((code=gl.clientWaitSync(sync,0,0))===gl.TIMEOUT_EXPIRED)await wait();
      if(code===gl.WAIT_FAILED)throw Error('Fence wait failed');
      gl.deleteSync(sync);
    }
    for(let i=0;i<15;i++){step();draw();}
    flush();
    const start=performance.now();
    let last=start;
    do{
      if(queue.length===2)await retire();
      await wait();
      const time=performance.now();
      if(delays.length||time>start)delays.push(time-last);
      last=time;
      step();draw();
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(!sync)throw Error('No sync object');
      queue.push(sync);gl.flush();
      costs.push(performance.now()-time);

    }while(performance.now()-start<30000);
    while(queue.length)await retire();
    const elapsed=(performance.now()-start)/1000;
    const dist=a=>{
      a.sort((x,y)=>x-y);
      return {median:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1],max:a.at(-1)};
    };
    await window.report({log:JSON.stringify({frames:costs.length,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
      elapsed,rate:costs.length/elapsed,intervalMs:dist(delays),cpuMs:dist(costs),error:gl.getError()})});
  }else if(qa==='live'){
    const frames=[],busy=[],start=performance.now();
    let last=0,begin,previous;
    await new Promise(resolve=>{
      let id;
      function finish(){
        cancelAnimationFrame(id);clearTimeout(timer);resolve();
      }
      const timer=setTimeout(finish,45000);
      function sample(now){
        const tick=performance.now();
        animate(now);
        if(tick-start>1200){
          if(!begin){begin=tick;previous=tree.time;}
          if(last){frames.push(now-last);busy.push(performance.now()-tick);}
          last=now;
        }
        if(tick-begin>=30000)finish();
        else id=requestAnimationFrame(sample);
      }
      id=requestAnimationFrame(sample);
      setTimeout(()=>{if(!last)finish();},4000);
    });
    const dist=a=>{
      if(!a.length)return null;
      const sorted=a.slice().sort((a,b)=>a-b);
      return {median:sorted[Math.ceil(a.length*.5)-1],p95:sorted[Math.ceil(a.length*.95)-1],max:sorted.at(-1)};
    };
    const data={width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,count:study.geometry.instanceCount,
      elapsed:frames.reduce((a,b)=>a+b,0)/1000,simulated:tree.time-previous,frames:frames.length,
      intervalMs:dist(frames),mainThreadMs:dist(busy)};
    data.rate=data.frames/data.elapsed;
    await window.report({log:JSON.stringify(data)});
  }else if(qa==='bench'){
    const times=[],physics=[],reference=[],integrate=[],draws=[],steps=Number(params.get('frames')||1800);
    for(let i=-30;i<steps;i++){
      const start=performance.now();
      step();const stop=performance.now();draw();flush();
      if(i>=0){
        times.push(performance.now()-start);
        physics.push(study.stats.surfaceMs);reference.push(study.stats.controlMs);integrate.push(stop-start);draws.push(performance.now()-stop);
      }
      if(i%4===0)await window.report({});
    }
    const dist=a=>{
      const sorted=a.slice().sort((a,b)=>a-b);
      return {median:sorted[Math.ceil(steps*.5)-1],p95:sorted[Math.ceil(steps*.95)-1],max:sorted.at(-1),within:a.filter(t=>t<=1000/60).length};
    };
    const data={width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,steps,count:study.geometry.instanceCount,
      total:dist(times),surfaceOnly:dist(physics),controlOnly:dist(reference),step:dist(integrate),draw:dist(draws),times};
    await window.report({log:JSON.stringify(data)});
  }else if(qa==='verify'&&params.has('pairAudit')){
    const ids=params.has('solo')?[501,506]:[106,109],source=study.geometry.attributes.sourceId.array;
    const result={source:ids.map(id=>source[id]),frames:600,disk:0,surface:0,both:0,created:0,supported:0,contactRuns:[]};
    for(let i=0;i<600;i++){
      step();
      const old=study.audit('disk',false,ids).hits;
      const now=study.audit('surface',false,ids).hits;
      result.disk+=old;result.surface+=now;
      if(study.hasContact(...ids)){
        result.supported++;
        const last=result.contactRuns.at(-1);
        if(last&&last[1]===i-1)last[1]=i;
        else result.contactRuns.push([i,i]);
      }
      if(old&&now)result.both++;
      if(!old&&now)result.created++;
      if(i%60===0)await window.report({});
    }
    if(result.surface!==0||!result.supported)throw Error('Pair lost contact or intersected');
    await window.report({log:JSON.stringify(result)});
  }else if(qa==='verify'){
    const $=id=>document.getElementById(id);
    const data={};
    for(const name of ['pair','side','dance','compare','pause','wide','gust']){
      $(name).click();step();draw();flush();
      data[name]=$(name).getAttribute('aria-pressed')??$(name).getAttribute('aria-label')??true;
    }
    data.gust=tree.pulseSpeed;
    $('slow').click();
    const t0=tree.time;
    for(let i=1;i<=9;i++)animate(i*17);
    data.quarterSteps=Math.round((tree.time-t0)*60);
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'Period'}));
    const t1=tree.time;
    animate(190);
    data.manualStep=Math.round((t1-t0)*60)-data.quarterSteps;
    if(data.quarterSteps!==2||data.manualStep!==1||tree.time!==t1||$('pause').getAttribute('aria-label')!=='Play')throw Error('Playback');
    $('slow').click();
    data.before={...renderer.info.memory};
    data.control=study.audit('disk').hits;
    data.blades=study.audit('surface').hits;
    if(data.gust!==18||data.compare!=='true'||data.side!=='true'||data.dance!=='true'||data.pause!=='Play'||data.blades>=data.control)throw Error('Controls');
    dispose();data.after={...renderer.info.memory};
    if(data.after.geometries||data.after.textures)throw Error('Resources retained '+JSON.stringify(data));
    await window.report({log:JSON.stringify(data),done:true});
    return;
  }
  dispose();
  await window.report({done:true});
}
