// Independent native verification. No accelerator, no worker cache, no
// historical commands fed to any player. Compare orders as they are issued.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {score} from './mistvale-v13-auto-search.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {home,cycle} from './mistvale-evolution-crossfire-river-cycle.mjs'

const code=version([import.meta.url])
export function targets(result){
  return [result.first,result.second].flatMap(batch=>batch.results.flatMap(arm=>{
    const changed=arm.rows.filter(r=>r.first)
    const flips=changed.filter(r=>r.candidate.win!==r.base.win)
    const chosen=flips.length?flips:changed.slice(0,1)
    return chosen.map(row=>({stage:batch.stage,index:arm.index,i:row.i,proof:row.proof,
      reason:flips.length?row.candidate.win?'win':'loss':'changed-control'}))
  }))
}
export function reproduce(row,champion,model){
  const M=runtime(),{seat,config,trace,outcome}=row
  assert.equal(row.rival,'champion')
  assert.ok(config.seed>0&&config.seed<0x80000000)
  const g=open(config),edits=[],counts={opening:0,assist:0}
  let offset=0,own=0,attacks=0,turns=0
  try{
    const map=M.mapOf(g.view())
    assert.equal(digest(map.tiles),row.terrain)
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1313Turn(v,{weights:champion,memory})
      return v=>M.v1313Turn(v,{weights:model,memory,decide(kind,options,pick){
        if(Object.hasOwn(counts,kind))counts[kind]++
        if(pick){
          assert.ok(model.heads[kind])
          edits.push({round:v.round,offset,kind,before:options[0].name,after:options[pick].name,
            chosen:options[pick].x,default:options[0].x})
        }
        return pick
      }})
    })
    const final=play(g,players,(_,k)=>{if(k===seat)turns++},(v,k,a)=>{
      assert.deepEqual(JSON.parse(JSON.stringify([k,v.round,a])),trace[offset])
      offset++
      if(k===seat){
        own++
        if(M.v1311Strike(a))attacks++
      }
    })
    assert.equal(offset,trace.length)
    assert.equal(attacks,outcome.attacks)
    assert.equal(turns,outcome.turns)
    assert.equal(score(final,seat,map.limit),outcome.score)
    assert.deepEqual(JSON.parse(JSON.stringify(final)),row.result)
    assert.ok(edits.length,'Changed commands without a tactical intervention')
    return {hash:outcome.hash,turns,own,attacks,commands:offset,counts,edits}
  }finally{g.dispose()}
}
export async function repeat({stage=31,perSide=4,verify=false}={}){
  assert.ok(!process.execArgv.some(s=>s.startsWith('--import')||s.startsWith('--require'))&&
    !process.env.NODE_OPTIONS?.match(/--(import|require)/),'Run without preloads for native verification')
  const result=await cycle({stage,perSide,verify:true})
  const plan={code,source:result.key,summary:digest(result.summary),targets:targets(result)}
  const key=digest(plan),folder=join(home,'native',key)
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const rows=plan.targets.map(t=>{
      const id=[t.stage,t.i,t.index].join('-')
      const file=join(result.folder,'games',id+'.json.gz')
      const {row}=packed(file)
      assert.equal(digest(row),t.proof)
      const name='game-'+id
      let proof
      if(!done&&existsSync(join(folder,name+'.json'))){
        const archived=read(join(folder,name+'.json'))
        assert.equal(archived.key,key)
        assert.deepEqual(archived.target,t)
        assert.equal(archived.hash,digest(archived.proof))
        proof=archived.proof
      }else proof=reproduce(row,result.fit.champion,result.fit.models[t.index])
      write(folder,name,{key,target:t,hash:digest(proof),proof},done)
      console.error(id,t.reason,proof.commands)
      return {...t,hash:proof.hash,commands:proof.commands,edits:proof.edits.length,
        first:proof.edits[0].round,details:digest(proof)}
    })
    const summary={key,source:result.key,trainingOnly:true,commands:rows.reduce((n,t)=>n+t.commands,0),rows}
    write(folder,'summary',summary,done)
    return {folder,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},perSide:{type:'string'},
    repeat:{type:'boolean'},verify:{type:'boolean'}}})
  assert.ok(!!v.repeat!==!!v.verify)
  console.log(JSON.stringify(await repeat({stage:Number(v.stage??31),perSide:Number(v.perSide??4),verify:!!v.verify})))
}
