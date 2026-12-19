// Regenerate four training fixtures with a symmetric public ray boundary.
// No prior outcome, previously chosen continuation or development game is read.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'
import {sweep} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {training} from './mistvale-evolution-inlet-training.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {pack,cli} from './mistvale-evolution-inlet-ray.mjs'

const raid='99ee0e68314867d54c97b7e897d4a8904848f604508d4b401a193b817615c948'
const panel='341c049b7c83f2c574e831cace630700ec433fe560e05f263ba0c6a11e299a7b'
const revision=version([...sources('mistvale-evolution-inlet-ray-games.mjs')])
function source(dir,key){
  const plan=get(join(root,'training/mistvale/evolution',dir,key),'plan')
  assert.deepEqual([digest(plan),plan.split],[key,'search'])
  return {key,maps:plan.maps}
}
function sample({key,maps},i,seat,branch){
  const map=maps.find(m=>m.i===i)
  assert.ok(map&&map.seats.includes(seat))
  const {sides,victory,townLimits}=map.config
  assert.equal(branch,townLimits?.actions?'base':sides===4&&victory==='eliminate'?'raid':'field')
  return {source:key,map,seat,branch}
}
export function fixtures(artifact,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const team=source('inlet/panel',panel)
  const tasks=[sample(source('tideline/compare',raid),5108,0,'raid'),
    sample(team,5443,0,'field'),sample(team,5500,1,'field'),sample(training(),6625,2,'base')]
  const {weights}=artifact
  const plan={revision,engine:environment(),bundle:artifact.key,split:'search',
    protocol:'Training maps only. Every seat under protectedView. V13.12 opponents. No warm starts.',tasks}
  const key=digest(plan),dir=join(artifact.folder,'training',key)
  write(dir,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),games=[],rows=[]
  try{
    for(const {map,seat,branch} of tasks){
      const file=path(dir,map,seat,branch)
      if(!existsSync(file)){
        assert.ok(!verify,'Missing reference')
        const blocked=[],mask=protectedView(M,b=>blocked.push(b))
        let one
        try{
          one=game(M,mask,map,seat,(P,ctx,base,record)=>branch==='raid'?
            sweep(P,ctx,base,record,weights.raid):control(P,ctx,base,record,weights.player,x=>choose(weights.selector,x)))
        }finally{mask.close()}
        one.blocked=blocked
        const request=digest([key,map.i,map.terrain,seat,branch]),receipt=check(M,map,one,seat)
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link}=verified(dir,key,map,seat,branch)
      assert.deepEqual(check(M,map,one,seat),receipt)
      assert.deepEqual(one.data.repairs,[])
      const decisions=one.observations.filter(t=>t.value.stage==='decision')
      assert.ok(decisions.length<2)
      const d=decisions[0],gate=d?{offset:d.offset,round:d.value.round,x:d.value.x,
        prefix:digest(one.data.trace.slice(0,d.offset))}:null
      const arm=d?.value.arm??(branch==='field'?'prior':branch)
      games.push({map,seat,index:map.index,arm,key,link,game:one,gate})
      const row={i:map.i,index:map.index,seat,branch,arm,link,trace:one.data.hash,commands:one.data.trace.length,
        decisions:decisions.length,interventions:one.orders[seat].length,checksDenied:one.blocked.length,
        ownDenied:one.blocked.filter(b=>b.seat===seat).length,repairs:0}
      rows.push(row)
      console.log(row.i,seat,arm,row.commands,row.checksDenied,row.ownDenied)
    }
  }finally{undo()}
  write(dir,'summary',{key,rows},verify)
  return {key,games}
}
if(import.meta.main){
  const verify=cli()
  console.log(fixtures(await pack(verify),verify).key)
}
