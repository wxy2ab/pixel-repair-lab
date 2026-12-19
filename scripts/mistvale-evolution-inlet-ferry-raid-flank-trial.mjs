import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {setup,root as revisit} from './mistvale-evolution-inlet-crown-revisit.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {flank as raid,attempts as variants} from './mistvale-evolution-inlet-ferry-raid-flank.mjs'

const eq=assert.deepEqual,revision=version([...sources('mistvale-evolution-inlet-ferry-raid-flank-trial.mjs')])
export const root=join(home,'../inlet-ferry-raid',revision)
export function panel(){
  const {jobs,key}=setup()
  eq(digest(get(revisit,'plan')),key)
  const selected=jobs.filter(t=>!t.spec.start.y.win).sort((a,b)=>a.spec.start.y.rounds-b.spec.start.y.rounds).slice(0,2)
  eq(selected.map(t=>[t.map.i,t.spec.seat]),[[7296,1],[7254,1]])
  const work=variants.map(options=>({job:selected[1],options}))
  const plan={revision,split:'search',source:key,selection:'Second of the two pilot defeats, still without a win in the previous series. Lateral waypoints and paid wind replenishment. Development only. Replay every distinct win.',
    cases:work.map(({job:{spec},options})=>({i:spec.i,seat:spec.seat,base:spec.start,options}))}
  return {work,plan,key:digest(plan)}
}
export function inspect(row,job,options,key){
  const {spec,group,j,map}=job,{seat,i}=spec
  const ref=artifact(group,j,'base'),origin=spec.items.find(t=>t.name==='base')
  eq([ref.link,row.parent,row.key,row.i,row.seat,row.arm],[origin.link,origin.link,key,i,seat,options.name])
  const {one,link}=verified(join(root,String(i)),key,map,seat,row.arm)
  const {data}=one
  eq([link,terminal(data,seat),data.combat,data.terrain],[row.link,row.y,ref.one.data.combat,map.terrain])
  verifyTrace(data)
  const changes=one.observations.map(({offset,value})=>{
    eq(data.trace[offset],[seat,value.round,value.action])
    return {offset,round:value.round,role:value.role,stock:value.stock,action:value.action}
  })
  eq(changes.length,one.orders[seat].length)
  if(changes.length)eq(data.trace.slice(0,changes[0].offset),ref.one.data.trace.slice(0,changes[0].offset))
  else eq(data.trace,ref.one.data.trace)
  const winds=changes.filter(t=>t.action.item==='tailwind').map(t=>t.round)
  const hits=changes.filter(t=>t.action.kind==='attack').map(t=>t.round)
  return {first:changes[0]?.round??null,winds,hits,commands:changes.length}
}
export function run(n,verify=false){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const {work,plan,key}=panel(),rows=[]
  assert.ok(n>0&&n<=work.length)
  console.log(root)
  save(root,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(let k=0;k<n;k++){
      if(!verify&&existsSync(join(root,'STOP')))break
      const {job,options}=work[k],{map,spec,group,j}=job,{seat,i}=spec
      const ref=artifact(group,j,'base'),name='case-'+(k+1),arm=options.name
      const cached=existsSync(join(root,name+'.json'))
      const result=rollout(M,mask,map,seat,arm,join(root,String(i)),key,raid(options),ref,null,verify,cached)
      const row={key,i,seat,parent:ref.link,...result}
      const details=inspect(row,job,options,key)
      Object.assign(row,details)
      save(root,name,row,verify||cached)
      rows.push(row)
      console.log(JSON.stringify({k:k+1,i,arm,...details,win:row.y.win,r:row.y.rounds,losses:row.y.losses}))
    }
    if(rows.length===work.length)save(root,'summary',{key,n:rows.length,hash:digest(rows),wins:rows.filter(t=>t.y.win).map(t=>[t.i,t.arm,t.y.hash])},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
