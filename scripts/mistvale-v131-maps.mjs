// Independent development and test panels. Each twelve-map cycle reverses
// the six races between the 1/1 challenge group and the other three budgets.
import assert from 'node:assert/strict'
import {sha} from './mistvale-parallel.mjs'
import {pools} from './mistvale-v13-maps.mjs'
export {pools}
export const arenaDir=new URL('../training/mistvale/q-v131/arena/',import.meta.url)

const starts={dev:640000000,test:710000000}
const span=10000000
const range=n=>Array.from({length:n},(_,i)=>i)
function block(split,n,b){
  const key=(split==='test'?'mistvale-v131-confirm/':'mistvale-v131/')+split+'/'+n+'/'+Math.floor(b/2)+'/'
  function shuffle(label,list,pair=false){
    const keys=list.map((_,i)=>sha(key+(pair?'both':b)+'/'+label+'/'+i))
    return range(list.length).sort((a,c)=>keys[a].localeCompare(keys[c],'en')).map(i=>list[i])
  }
  const races=shuffle('race',range(6),true)
  const shifts=[0,1,...shuffle('seat',[2,3,4,5],true)].slice(0,n)
  const sizes=shuffle('size',[3,4,3,4,3,4]),richness=shuffle('stock',[1,1,2,2,3,3])
  const leaders=['war','leaders'],siege=['city','eliminate']
  const misc=shuffle('goals',[['city','leaders'],['war','eliminate'],leaders,n===2?leaders:siege])
  const hard=shuffle('strict',[leaders,siege,misc.pop()])
  const fog=shuffle('fog',['off','partial','all'])
  const projects=shuffle('engineering',['beacon','trade','either','off'])
  // Rotate projects and category caps across fog, map size and victory rules.
  // Half the category challenges also budget one project stage per turn.
  const limits=shuffle('limits',[null,{actions:2,trade:1},
    {actions:3,trade:1,train:1,build:1,craft:1,...(b%2?{project:1}:{})}])
  return range(6).map(j=>{
    const i=6*b+j,strict=j%2===0
    const seed=starts[split]+(n-2)*span+(i*7419023+1924129)%span
    const team=shifts.map(k=>races[(j+k+b%2)%6])
    const [mode,victory]=(strict?hard:misc).pop()
    const townLimits=strict?{actions:1,trade:1}:limits.pop()
    return {seed,sides:n,races:team,race:team[0],size:sizes[j],richness:richness[j],
      mode,victory,fog:strict?'all':fog.pop(),...(townLimits?{townLimits}:{}),
      ...(mode==='city'?{buildings:strict?6:4+(i+b)%2,project:projects.pop()}:{})}
  })
}

export function maps(split,pool,count,start=0){
  const n=typeof pool==='number'?pool:pools[pool]
  assert.ok(Object.hasOwn(starts,split)&&[2,3,4].includes(n))
  assert.ok(Number.isInteger(start)&&start>=0&&Number.isInteger(count)&&count>0&&start+count<=span)
  const out=[]
  for(let b=Math.floor(start/6);b<Math.ceil((start+count)/6);b++)out.push(...block(split,n,b))
  return out.slice(start%6,start%6+count)
}

export const schedule=(split,pool,count,start=0)=>maps(split,pool,count,start)
  .flatMap((config,j)=>config.races.map((_,seat)=>({i:start+j,config,seat})))
