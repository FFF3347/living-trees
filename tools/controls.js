export async function interact(w,controls,tick,start){
  const {canvas,forest,camera,gl}=w;
  const key=(code,type='keydown')=>dispatchEvent(new KeyboardEvent(type,{code}));
  const checks=[];
  function assert(x,label){
    if(!x)throw Error(label);
    checks.push(label);
  }
  tick(start+8500);
  const options={clientX:innerWidth*.5,clientY:innerHeight*.5};
  canvas.dispatchEvent(new MouseEvent('click',options));
  assert(controls.enabled&&forest.gusts.length===2,'select + gust');
  const here=camera.position.clone();
  key('KeyW');tick(start+8560);key('KeyW','keyup');
  assert(camera.position.distanceTo(here)>.1,'move');
  const age=document.getElementById('age');
  for(const year of [3,50,100]){
    age.value=year;age.dispatchEvent(new Event('input'));
    tick(start+8560+year);
    assert(forest.year===year,'year '+year);
  }
  for(let i=1;i<=3;i++){
    key('Digit'+i);tick(start+8700+i);
    assert(Math.abs(controls.target.x-forest.trees[i-1].x)<.01,'ground '+i);
  }
  key('KeyH');
  assert(!document.body.classList.contains('hidden'),'show controls');
  key('Space');const t=forest.time;tick(start+9000);
  assert(forest.time===t,'pause');
  key('KeyR');
  assert(!controls.enabled&&forest.gusts.length===1&&forest.time===0,'restart');
  const jpeg=canvas.toDataURL('image/jpeg',.93).split(',')[1];
  assert(gl.getError()===0,'WebGL');
  await window.report({log:JSON.stringify({checks}),jpeg,done:true});
}
