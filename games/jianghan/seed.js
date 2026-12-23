// World generation uses independent integer streams. Reading a forecast,
// drawing a preview or changing observer never consumes a random roll.
// One selectable seed per unsigned 32-bit value. Extending this range
// further would alias worlds in the existing fixed-width stream mixer.
export const maxSeed=0xffffffff
export const validSeed=n=>Number.isInteger(n)&&n>=0&&n<=maxSeed
export const randomSeed=(previous,random=Math.random)=>(previous+1+Math.floor(random()*maxSeed))%(maxSeed+1)
export function draw(seed,stream,index){
  let v=seed+Math.imul(stream,0x9e3779b9)+Math.imul(index,0x6d2b79f5)
  v=Math.imul(v^(v>>>16),0x7feb352d)
  v=Math.imul(v^(v>>>15),0x846ca68b)
  return (v^(v>>>16))>>>0
}
// Preserve the original nine calendars. Keep W2 and W3 in the same
// catchment and rotate the annual pattern to avoid stacking crop failures.
export function weatherCounty(seed,year,offset){
  const start=seed<9?seed+year*2:draw(seed,1,year)
  return 1+(start+offset)%9
}
export const adventureSeed=(seed,stream)=>seed<9?seed:draw(seed,stream,0)
