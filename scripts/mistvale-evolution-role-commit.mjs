// Constrain the first two commands to separate the proposed attack from
// the effect of replanning after a move. No replacement of study records.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {rollout,validate} from './mistvale-evolution-fork-play.mjs'
import {dir,load} from './mistvale-evolution-role-study.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const home=join(dir,'fixed',version([import.meta.url]))
const results=join(home,'summary.json')
function proposals(){
  return load().cases.flatMap(c=>{
    const i=Number(c.id.split('-')[1])
    const {offset,round,original,gold,seat}=packed(join(dir,'tables',i+'.json.gz')).data.summary
    return c.moves.flatMap((t,k)=>{
      const p=t.matrix.pairs.find(p=>p.a===c.actor&&p.b===t.focus.enemy)
      const f=p.forward
      if(t.special||!f.legal||f.action?.kind!=='attack')return []
      return [{i,k,seat,forecast:{net:f.net,dealt:f.dealt,taken:f.taken,kill:f.kill,loss:f.loss},
        point:{offset,round,original,context:{gold},options:{fixed:[t.action,f.action]}}}]
    })
  })
}
function actual(record,point){
  const game=open(record.proof.row.config)
  try{
    for(const [, ,a] of record.base.trace.slice(0,point.offset))game.act(a)
    const [move,attack]=point.options.fixed
    game.act(move)
    const hp=id=>game.view().units.find(t=>t.id===id)?.hp??0
    const a=hp(attack.id),b=hp(attack.target)
    assert.ok(a>0&&b>0)
    game.act(attack)
    const dealt=b-hp(attack.target),taken=a-hp(attack.id)
    return {dealt,taken,net:dealt-taken}
  }finally{game.dispose()}
}
export function compare({verify=false,repeat=false}={}){
  const locked=verify||repeat||existsSync(results)
  const plan=proposals()
  write(home,'plan',plan,locked)
  const db=source('7',{worker:true}),M=runtime(),restore=installKnownForts(M)
  try{
    const rows=plan.map(t=>{
      const {i,seat,point}=t
      const record=db.load(db.tasks[i])
      const file=join(home,digest([record.base.hash,t])+'.json.gz')
      if(!existsSync(file))assert.ok(!locked)
      if(repeat||!existsSync(file)){
        const data=rollout(M,record,point,'fixed')
        if(!existsSync(file))compress(file,data)
        else assert.equal(digest(data),digest(packed(file)))
      }
      const data=packed(file)
      const outcome=validate(record.base,seat,point,'fixed',data)
      assert.ok(outcome.complete)
      return {...t,actual:actual(record,point),outcome,hash:digest(data)}
    })
    write(home,'summary',rows,locked)
    return rows
  }finally{restore()}
}
export function fixed(){
  const rows=read(results)
  assert.deepEqual(rows.map(({actual,outcome,hash,...t})=>t),proposals())
  for(const t of rows)assert.ok(t.outcome.complete&&t.outcome.issued===2)
  return rows
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}})
  console.log(home)
  for(const t of compare(values))console.log(t.i,t.k,t.actual,t.outcome.win,t.outcome.rounds,t.outcome.losses)
}
