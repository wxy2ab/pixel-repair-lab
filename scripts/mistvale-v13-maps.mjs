// A six-map block puts every race on every physical seat once. The schedule
// is independent of the model, the requested slice and the number of workers.
import assert from 'node:assert/strict'
import {sha} from './mistvale-parallel.mjs'

export const arenaDir=new URL('../training/mistvale/q-v13/arena/',import.meta.url)
export const pools={duel:2,three:3,four:4}
const starts={train:430000000,dev:480000000,test:510000000}
const span=10000000
const range=n=>Array.from({length:n},(_,i)=>i)

function block(split,n,b){
  const key='mistvale-v13/'+split+'/'+n+'/'+b+'/'
  const hash=k=>sha(key+k)
  const shuffle=(k,values)=>{
    const keys=values.map((_,i)=>hash(k+i))
    return range(values.length).sort((i,j)=>keys[i]<keys[j]?-1:1).map(j=>values[j])
  }
  const races=shuffle('races',range(6)),offsets=[0,1,3,4].slice(0,n)
  const size=shuffle('size',[3,3,3,4,4,4]),richness=shuffle('wealth',[1,1,2,2,3,3])
  // Include the old war/leader duel and stress city completion after combat.
  // Each race gets at least one strict, fully fogged match per six maps.
  const legacy=['war','leaders'],city=['city','eliminate']
  const extra=shuffle('extra',[['city','leaders'],['war','eliminate'],n===2?legacy:city,legacy])
  const strict=shuffle('strict',[legacy,city,extra.pop()])
  const fog=shuffle('fog',['all','partial','off'])
  const projects=shuffle('projects',['beacon','trade','off','either'])
  const caps=shuffle('caps',[null,{actions:2,trade:1},split==='test'
    ?{actions:3,trade:1,build:1,train:1,craft:1}:{actions:3,trade:2}])
  return range(6).map(j=>{
    const i=b*6+j,even=j%2===0
    // Multiplication by a unit modulo span is a permutation, so even very
    // long curricula cannot collide across splits, side counts or blocks.
    const seed=starts[split]+(n-2)*span+(7919447*i+3825403)%span
    const team=offsets.map(k=>races[(j+k)%6])
    const [mode,victory]=(even?strict:extra).pop()
    const townLimits=even?{actions:1,trade:1}:caps.pop()
    return {seed,size:size[j],races:team,sides:n,race:team[0],richness:richness[j],
      mode,victory,fog:even?'all':fog.pop(),
      ...(townLimits?{townLimits}:{}),
      ...(mode==='city'?{buildings:split==='test'&&even?6:4+parseInt(hash('city'+j)[0],16)%2,
        project:projects.pop()}:{})}
  })
}

export function maps(split,pool,count,start=0){
  const n=typeof pool==='number'?pool:pools[pool]
  assert.ok(Object.hasOwn(starts,split)&&[2,3,4].includes(n),'Expected train/dev/test and duel/three/four')
  assert.ok(Number.isInteger(count)&&count>0&&Number.isInteger(start)&&start>=0&&start+count<=span)
  const out=[]
  for(let b=Math.floor(start/6);b<Math.ceil((start+count)/6);b++)out.push(...block(split,n,b))
  return out.slice(start%6,start%6+count)
}

export const schedule=(split,pool,count,start=0)=>maps(split,pool,count,start)
  .flatMap((config,j)=>config.races.map((_,seat)=>({i:start+j,config,seat})))
