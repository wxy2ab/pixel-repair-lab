// Search additional live policies on seats without a winner. No seat
// gets a second retry until every unresolved seat had a first pass.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {maneuver} from './mistvale-evolution-maneuver-policy.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {files,home} from './mistvale-evolution-beacon-data.mjs'
import {folder as source} from './mistvale-evolution-beacon-atlas.mjs'
import {verifyResult} from './mistvale-evolution-beacon-adapt.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...[...files,'beacon-atlas','beacon-adapt',
  'beacon-data','beacon-orders'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const routes=['local','deploy','spear','bait','volley','press']
export function priority(counts,group,arm){
  const total=counts[arm]??{n:0,w:0},seen=counts[group+'/'+arm]??{n:0,w:0}
  // Shrink the same-rule estimate toward the pooled sample, plus
  // exploration for plans not yet tested in this game type.
  const prior=(total.w+1)/(total.n+6)
  return (seen.w+4*prior)/(seen.n+4)+.24/Math.sqrt(1+seen.n)
}
export function choose(counts,group,attempts){
  const pool=routes.filter(arm=>!attempts.some(t=>t.arm===arm))
  assert.ok(pool.length)
  const options=pool.map(arm=>({arm,weight:priority(counts,group,arm)}))
  return options.sort((a,b)=>b.weight-a.weight)[0].arm
}
export function queue(rows){
  const strength=new Map([...Map.groupBy(rows,t=>t.terrain)].map(([k,v])=>[k,v.filter(t=>t.score.win).length]))
  return rows.filter(t=>!t.score.win).sort((a,b)=>strength.get(a.terrain)-strength.get(b.terrain)||
    a.score.actions-b.score.actions||a.i-b.i||a.seat-b.seat)
}
function play(M,src,intent,arm){
  const {proof,env}=src
  const repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    const start=arm==='local'||arm==='deploy'?staged(M,team,intent,arm):
      v=>maneuver(M,v,team,arm)
    return checked(M,team,start,t=>repairs.push(t))
  })
  return {data,repairs}
}
export function run({passes=2,verify=false,through}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(passes)&&passes>=1&&passes<=routes.length)
  const atlas=read(join(source,'summary.json')),rows=read(join(source,'rows.json'))
  assert.equal(digest(rows),atlas.hash)
  const jobs=queue(rows),stage=frozen()
  const spec={revision,source:digest(atlas),intent:stage.seal.key,routes,jobs:jobs.map(t=>[t.i,t.seat,t.terrain])}
  const key=digest(spec),dir=join(home,'retry',key)
  const M=runtime(),get=input(),seen=new Map(),counts={},wins=[],attempts=[]
  const release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  try{
    write(dir,'plan',spec,verify)
    console.log(JSON.stringify({dir,passes,jobs:jobs.length,base:atlas.won}))
    for(let pass=1;pass<=passes;pass++){
      const stamp='pass-'+pass,done=verify||existsSync(join(dir,stamp+'.json'))
      for(const t of jobs){
        const {i,seat,players,terrain}=t,id=i+'/'+seat
        if(!seen.has(id))seen.set(id,[])
        const history=seen.get(id)
        if(history.some(x=>x.score.win))continue
        const src=get(t),{proof}=src
        assert.equal(proof.row.split,'search')
        assert.equal(proof.row.terrain,terrain)
        assert.equal(proof.row.rival,'v1312')
        const group=players+'/'+proof.row.config.victory,arm=choose(counts,group,history)
        const file=join(dir,stamp,i+'-'+seat+'.json.gz')
        const request=digest([key,pass,arm,proof,src.env.config.policy])
        if(!existsSync(file)){
          assert.ok(!done)
          const game=play(M,src,stage.model.x,arm)
          compress(file,{request,game,link:digest([request,game])})
        }
        const {game,link,request:submitted}=packed(file)
        assert.equal(submitted,request)
        assert.equal(link,digest([request,game]))
        assert.equal(game.data.terrain,terrain)
        const score=terminal(game.data,seat)
        verifyResult(score)
        if(score.win){
          const receipt={id,pass,arm,link,score}
          const name='proof-'+i+'-'+seat
          if(!existsSync(join(dir,name+'.json'))){
            assert.ok(!done)
            assert.deepEqual(play(M,src,stage.model.x,arm),game)
          }
          write(dir,name,receipt,done)
          wins.push(receipt)
        }
        const row={id,arm,group,pass,link,score,repairs:game.repairs.length}
        history.push(row)
        attempts.push(row)
        for(const k of [arm,group+'/'+arm]){
          const c=counts[k]??={n:0,w:0}
          c.n++;c.w+=Number(score.win)
        }
        const n=attempts.length
        if(n%10===0||score.win)console.log(JSON.stringify({n,pass,id,arm,win:score.win,newWins:wins.length}))
        if(n%20===0||score.win)write(dir,'checkpoint-'+n,{key,pass,n,wins,counts,hash:digest(attempts)},verify)
        if(n===through)return
      }
      write(dir,stamp,{key,pass,attempts,wins,counts,total:atlas.won+wins.length},done)
      console.log(JSON.stringify({pass,n:attempts.length,wins:wins.length,total:atlas.won+wins.length}))
    }
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{passes:{type:'string'},through:{type:'string'},verify:{type:'boolean'}}})
  run({...v,passes:Number(v.passes??2),through:v.through?Number(v.through):undefined})
}
