// A weather sequence drives the original 60 Hz mechanics. Each pair is a
// pulse launch in seconds and its peak added velocity in metres per second.
export const windPulses=Object.freeze([
  [0,14],[2.75,10],[5.76,18],[8.4,12],[11.07,15],[14.42,17],
  [17.85,12],[20.28,14],[23.65,18],[26.33,11],[28.1,17]
].map(Object.freeze));

export function weatherAt(seconds){
  const t=((seconds%30)+30)%30;
  const a=t*2*Math.PI/30;
  // Wind direction turns more slowly than the individual pressure fronts.
  const wind=10.5+2.8*Math.sin(3*a-.45)+2.1*Math.cos(7*a)+1.5*Math.sin(11*a);
  const heading=-28+42*Math.sin(2*a-.3)+19*Math.sin(5*a+.57);
  return {wind,heading,turbulence:.61};
}

// One driver belongs to one tree. Starting it leaves the accumulated
// position and velocity of every branch intact.
export function windSequence(tree,offsetSeconds=0){
  if(!Number.isFinite(offsetSeconds))throw new TypeError('Expected a time in seconds');
  const pulses=new Map(windPulses.map(([at,peak])=>[Math.round(at*60),peak]));
  let frame=Math.round(offsetSeconds*60);
  function input(){
    const tick=((frame++%1800)+1800)%1800;
    tree.configure(weatherAt(tick/60));
    const pulse=pulses.get(tick);
    if(pulse)tree.gust(pulse);
  }
  return {advance(seconds){tree.advance(seconds,input);},get time(){return frame/60;}};
}
