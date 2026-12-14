import {Vector3,MathUtils} from 'three';
import {lightingPresets,lightRanges} from './forest/index.js';

const labels={bearing:'Azimuth',elevation:'Elevation',scattering:'Scattering',rays:'Shafts',haze:'Haze',exposure:'Exposure'};
const $=id=>document.getElementById(id);
export function lightPanel({rig,enable,canvas,camera,params}){
  const button=$('light-open'),body=$('light-body'),aim=$('light-aim'),tiles=new Map();
  const abort=new AbortController();
  const listen=(node,type,handler,capture=false)=>node.addEventListener(type,handler,{capture,signal:abort.signal});
  const controls=new Map();
  let placing=false,pointer=null;
  function place(on){
    placing=on;
    aim.setAttribute('aria-pressed',String(on));
    canvas.classList.toggle('place-light',on);
  }
  function show(on){
    if(!on)place(false);
    body.hidden=!on;
    button.setAttribute('aria-expanded',String(on));
  }
  function remember(){
    const {settings:s}=rig;
    const id=rig.enabled?s.lighting:'studio';
    const url=new URL(location.href);
    function write(search){
      search.set('lighting',id);
      const base={...lightingPresets[s.lighting],scattering:1,rays:1,haze:1,exposure:0};
      for(const key of controls.keys()){
        if(rig.enabled&&Math.abs(s[key]-base[key])>.0001)search.set(key,String(+s[key].toFixed(3)));
        else search.delete(key);
      }
    }
    write(url.searchParams);
    if(!window.report)history.replaceState(null,'',url);
    for(const link of [$('branch-shot'),$('wood-shot'),$('leaf-shot')]){
      const target=new URL(link.href);
      write(target.searchParams);
      link.href=target;
    }
  }
  function update(){
    const s=rig.settings,id=rig.enabled?s.lighting:'studio';
    const {name}=lightingPresets[id]||{name:'Studio'};
    button.querySelector('span').textContent=rig.enabled?name:'Lighting';
    button.querySelector('.orb').style.background=tiles.get(id).firstElementChild.style.background;
    for(const [key,b] of tiles)b.setAttribute('aria-pressed',String(id===key));
    $('light-tune').hidden=!rig.enabled;
    $('light-name').textContent=name;
    aim.textContent=s.lighting==='moon'?'Place moon':'Place sun';
    for(const [key,{input,value,angle}] of controls){
      input.value=String(s[key]);
      input.style.setProperty('--p',(s[key]-Number(input.min))/(input.max-input.min)*100+'%');
      value.value=s[key].toFixed(angle?1:2)+(angle?'°':key==='exposure'?' EV':'');
    }
  }
  for(const [key,preset] of Object.entries({...lightingPresets,studio:{name:'Studio'}})){
    const choice=document.createElement('button'),orb=document.createElement('i');
    choice.type='button';
    choice.dataset.light=key;
    orb.className='orb';
    orb.style.background='center / cover no-repeat url("./lights/'+key+'.jpg")';
    choice.append(orb,preset.name);
    $('light-presets').append(choice);
    tiles.set(key,choice);
    listen(choice,'click',()=>{
      enable(key!=='studio');
      if(rig.enabled)rig.configure({lighting:key});
      place(false);
      update();
      remember();
    });
  }
  for(const [key,[min,max]] of Object.entries(lightRanges)){
    const row=document.createElement('label'),input=document.createElement('input'),value=document.createElement('output');
    const angle=key==='bearing'||key==='elevation';
    input.type='range';
    input.id='sun-'+key;
    input.setAttribute('aria-label',labels[key]);
    Object.assign(input,{min,max,step:angle?.1:.01});
    row.append(labels[key],input,value);
    $('light-values').append(row);
    controls.set(key,{input,value,angle});
    listen(input,'input',()=>{rig.configure({[key]:Number(input.value)});update();});
    listen(input,'change',remember);
  }
  listen(button,'click',()=>show(body.hidden));
  listen(aim,'click',()=>place(!placing));
  listen($('light-reset'),'click',()=>{
    rig.reset();enable(true);place(false);update();remember();
  });
  listen(window,'keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||$('notes').open)return;
    if(e.code==='KeyI'||e.code==='Escape'&&!body.hidden){
      e.stopImmediatePropagation();
      show(body.hidden);
    }
    if(e.code==='KeyH'&&placing)place(false);
  },true);

  const ray=new Vector3();
  function steer(e){
    const r=canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height,.4)
      .unproject(camera).sub(camera.position).normalize();
    rig.configure({bearing:MathUtils.radToDeg(Math.atan2(ray.x,ray.z)),
      elevation:MathUtils.radToDeg(Math.asin(MathUtils.clamp(ray.y,-1,1)))});
    update();
  }
  listen(canvas,'contextmenu',e=>{if(rig.enabled)e.preventDefault();},true);
  listen(canvas,'pointerdown',e=>{
    if(!rig.enabled||!(e.button===2||e.altKey||placing)){
      if(!body.hidden)show(false);
      return;
    }
    e.preventDefault();e.stopImmediatePropagation();
    if(pointer!==null)return;
    pointer=e.pointerId;
    if(e.isTrusted)canvas.setPointerCapture(pointer);
    steer(e);
  },true);
  listen(canvas,'pointermove',e=>{
    if(pointer!==e.pointerId)return;
    e.stopImmediatePropagation();steer(e);
  },true);
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    listen(canvas,name,e=>{
      if(pointer!==e.pointerId)return;
      e.stopImmediatePropagation();
      pointer=null;
      remember();
    },true);
  }
  update();
  if(rig.enabled||params.has('lighting'))queueMicrotask(remember);
  if(params.has('lightsPanel'))show(true);
  return ()=>abort.abort();
}
