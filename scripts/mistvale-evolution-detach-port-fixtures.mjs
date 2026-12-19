// Deterministic training examples separate from development and deployment.
// Save choices and full traces only in the local verification folder.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {detach} from './mistvale-evolution-detach-policy.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {exportTrial} from './mistvale-evolution-detach-port.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

export const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['detach-port','detach-policy',
  'detach-lanes','known-forts','runtime','rendezvous-play','adaptive-driver','council-games','beacon-orders',
  'reactive-format','rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function tasks(){
  return [[456,0],[420,0],[315,1]].map(([i,seat])=>({index:Math.floor(i/36),i,seat,players:2}))
}
export function run(M,{proof,env},intent){
  const votes=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    const start=detach(M,team,{intent},e=>votes.push({...e}))
    return checked(M,team,start,e=>repairs.push(e))
  })
  return {data,votes,repairs}
}
export function sample(M,params,t,get,verify=false,repeat=false){
  const {folder,receipt,intent}=params,src=get(t),{proof,env}=src,policy=env.config.policy
  const {row}=proof
  assert.deepEqual([row.i,row.seat,row.config.sides,row.split,row.rival,row.config.victory],
    [t.i,t.seat,t.players,'search','v1312','leaders'])
  assert.equal(digest(policy),receipt.shared)
  const request=digest([revision,receipt.key,proof,policy,intent])
  const path=join(folder,'training',t.i+'-'+t.seat+'-'+request+'.json.gz')
  if(!existsSync(path)){
    assert.ok(!verify,'Missing training fixture')
    const result=run(M,src,intent)
    compress(path,{request,result,link:digest([request,result])})
  }
  const record=packed(path),{result,link}=record
  assert.equal(request,record.request)
  assert.equal(link,digest([request,result]))
  assert.deepEqual(result.repairs,[])
  const {data,votes}=result
  assert.equal(data.terrain,row.terrain)
  assert.equal(data.hash,traceHash(data.trace))
  assert.ok(votes.length,'Expected active fire on '+t.i+'/'+t.seat)
  if(repeat)assert.equal(digest(run(M,src,intent)),digest(result))
  const order=data.events.filter(e=>e.stage.startsWith('salvo-'))
  // A move followed by its pending shot produces only one choice. Associate
  // votes by decision, not by each reported custom command.
  const picks=order.filter((e,j)=>!(e.stage==='salvo-hit'&&order[j-1]?.stage==='salvo-move'&&
    order[j-1].offset+1===e.offset&&order[j-1].action.id===e.action.id))
  assert.equal(picks.length,votes.length)
  const expected=votes.map((e,j)=>{
    const pick=picks[j]
    assert.equal(pick.round,e.round)
    assert.equal(pick.action.id,e.id)
    return {...e,offset:pick.offset}
  })
  const until=order.at(-1).round,events=data.events.filter(e=>e.round<=until)
  for(const e of events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  return {...t,proof,policy,data,events,expected,until,link,fog:row.config.fog,route:'leaders'}
}
export function examples(M,params,verify=false,repeat=false){
  const get=input()
  return tasks().map(t=>sample(M,params,t,get,verify,repeat))
}
if(import.meta.main){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const verify=process.argv.includes('--verify'),params=exportTrial({verify}),M=runtime(),undo=installKnownForts(M)
  try{
    console.log(params.folder)
    const get=input()
    for(const t of tasks()){
      const s=sample(M,params,t,get,verify,verify)
      console.log(t.i,t.seat,s.fog,s.data.hash,s.expected.length,s.until,s.events.length,s.data.trace.length)
      console.log(s.events.filter(e=>e.stage.startsWith('salvo-')).slice(0,2))
    }
  }finally{undo()}
}
