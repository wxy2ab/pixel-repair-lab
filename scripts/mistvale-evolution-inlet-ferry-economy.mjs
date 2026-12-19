import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {plans,player} from './mistvale-evolution-inlet-ferry-economy-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ferry-economy.mjs')])
export const root=join(home,'..','inlet-ferry-economy',revision)
export function collect(M){
  const ss=stages(200,203),refs=[]
  const jobs=[7296,7254,7341,7236].map(i=>{
    const s=ss.find(t=>t.plan.maps.some(m=>m.i===i))
    const j=s.rows.findIndex(t=>t.i===i&&t.seat===1)
    const map=s.plan.maps.find(m=>m.i===i),ref=artifact(s,j,'base')
    assert.equal(ref.link,s.rows[j].links.base)
    const before=terminal(ref.one.data,1)
    assert.deepEqual(before,s.rows[j].results.base)
    assert.ok(!before.win)
    assert.deepEqual(check(M,map,ref.one,null),ref.receipt)
    refs.push(ref)
    return {map,seat:1,before,source:s.grid,link:ref.link}
  })
  return {jobs,refs}
}
export function execute(dir,tag,options,actor,verify,count,only){
  const release=verify?()=>{}:lock(dir)
  let mask,undo
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {jobs,refs}=collect(M)
    const schedule=Object.keys(options).flatMap(arm=>jobs.map((_,j)=>({arm,j})))
    const plan={revision:tag,split:'search',opponent,engine:environment(),options,jobs,schedule}
    const key=digest(plan)
    save(dir,'plan',plan,verify)
    console.log(dir,key)
    let chain=key
    const rows=[]
    for(const [k,{arm,j}] of schedule.slice(0,count).entries()){
      const n=k+1,{map,seat}=jobs[j],i=map.i,name='item-'+n
      const closed=existsSync(join(dir,name+'.json'))
      if(!closed&&!verify&&existsSync(join(dir,'STOP')))return
      const rerun=verify&&(!only||n===only)
      const row=rollout(M,mask,map,seat,arm,dir,key,actor(options[arm]),refs[j],null,rerun,closed||verify)
      const {one}=verified(dir,key,map,seat,arm)
      const used=one.observations.filter(e=>e.value.stage==='procure').length
      const page={chain,key,i,seat,n,used,...row}
      save(dir,name,page,verify||closed)
      rows.push(page)
      chain=digest(page)
      if(!closed||rerun)console.log(JSON.stringify({i,n,arm,used,changed:!!row.diff,win:row.y.win,rounds:row.y.rounds,losses:row.y.losses}))
      if(n%jobs.length===0)save(dir,'summary-'+n,{key,chain,n,unique:new Set(rows.map(t=>t.y.hash)).size,
        wins:rows.filter(t=>t.y.win).map(t=>[t.i,t.arm,t.n,t.link])},verify)
    }
  }finally{mask?.close();undo?.();release()}
}
export function cli(dir,tag,options,actor){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode,n='16',select]=process.argv.slice(2)
  assert.ok(['--run','--verify'].includes(mode)&&Number.isSafeInteger(+n)&&+n>=1&&+n<=4*Object.keys(options).length)
  if(select)assert.ok(mode==='--verify'&&Number.isSafeInteger(+select)&&+select>0&&+select<=+n)
  execute(dir,tag,options,actor,mode==='--verify',+n,+select)
}
if(import.meta.main)cli(root,revision,plans,player)
