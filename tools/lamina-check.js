// WebKit verification uses the actual playback controls and renderer.
export async function checkViewer({frames,renderer,plate,canvas,stop,advanceBy}){
  const el=id=>document.getElementById(id);
  const test=(ok,why)=>{if(!ok)throw Error(why);};
  const seek=el('seek'),nav=document.querySelector('nav');
  const press=key=>document.dispatchEvent(new KeyboardEvent('keydown',{key,code:key===' '?'Space':key}));
  const move=i=>{seek.value=i;seek.dispatchEvent(new Event('input'));};
  const size=canvas.getBoundingClientRect();
  test(size.width<=innerWidth&&size.height<=innerHeight,'Canvas extends beyond viewport');
  el('play').click();
  test(el('play').textContent==='Play','Pause');
  move(170);
  test(!frames[170].hit,'Approach');
  press('ArrowRight');
  test(+seek.value===171&&frames[171].hit?.sliding,'Step into contact');
  el('back').click();el('step').click();
  const pixels=()=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  const a=pixels();
  move(221);
  test(!frames[221].hit,'Release');
  move(171);
  const b=pixels();
  test(a.every((v,i)=>v===b[i]),'Different pixels on seek');
  el('contact').click();
  test(+seek.value===147&&el('slow').getAttribute('aria-pressed')==='true','Quarter speed');
  // Offscreen WebKit can suspend RAF. Advance its exact tick function.
  advanceBy(2000);
  test(+seek.value===177,'Quarter speed advances 30 ticks in two seconds');
  advanceBy(4000);
  test(+seek.value===149,'Wrap to the approach');
  press(' ');
  test(+seek.value>=147&&+seek.value<235&&el('play').textContent==='Play','Playback loop');
  press('h');test(nav.hidden,'Hide controls');press('h');test(!nav.hidden,'Show controls');
  el('contact').click();
  test(el('slow').getAttribute('aria-pressed')==='false','Exit loop');
  move(359);press('ArrowRight');test(+seek.value===359,'Last frame');
  move(0);press('ArrowLeft');test(+seek.value===0,'First frame');
  test(plate.group.children.every(m=>m.geometry.index.count===3*1728),'Triangle count');
  test(renderer.getContext().getError()===0,'WebGL error');
  stop();
  const before={...renderer.info.memory};
  plate.dispose();plate.dispose();
  const after={...renderer.info.memory};
  test(!after.textures&&!after.geometries&&!plate.group.parent,'Disposal');
  await window.report({log:JSON.stringify({width:canvas.width,height:canvas.height,solverContacts:frames.filter(x=>x.hit).length,
    samePixelsOnSeek:true,frames:frames.length,stepping:true,quarterSpeedLoop:true,hideControls:true,webglErrors:0,before,after})});
}
