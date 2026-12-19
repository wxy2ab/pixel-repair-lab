// JSON encodes -0 as 0. Normalise just those finite features. Keep all
// other values exact and reject non-finite numbers before serialization.
export function canonical(x){
  if(typeof x==='number'){
    if(!Number.isFinite(x))throw Error('Non-finite archived stance number')
    return x===0?0:x
  }
  if(Array.isArray(x))return x.map(canonical)
  if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,canonical(v)]))
  return x
}
