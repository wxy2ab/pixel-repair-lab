// Test the second 4-44 improvement on exactly the eight alternative
// streams used to audit the first, retaining the original as a check.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {position} from './mistvale-evolution-observe-streams.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {folder,study,source} from './mistvale-evolution-horizon-prefix.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {dir as rescue} from './mistvale-evolution-horizon-rescue.mjs'

const revision=version([import.meta.url,'mistvale-evolution-horizon-prefix.mjs'])
export const dir=join(folder,'extension',revision)
function simulate(M,input,steps,stream){
  const {proof:{row:{config,seat,terrain},pool},first}=input
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],edits=[]
    let at=-1,cut
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:pool.champion}
      if(k!==seat)return v=>M.v1313Turn(v,model)
      return v=>{
        if(steps[at+1]?.from===v.round){
          at++
          delete memory.horizon
        }
        return horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm:steps[at]?.arm??'keep'}},e=>{
          if(e.kind==='edit')edits.push({...e,at,offset:trace.length})
        })
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>{
      if(trace.length===first.offset){
        assert.deepEqual([k,v.round,a],[seat,first.round,first.action])
        const {s,...privateState}=game.snapshot()
        const before=s.rng>>>0,after=(before+Math.imul(stream,0x9e3779b9))>>>0
        cut={offset:trace.length,view:position(v),state:digest([position(s),privateState]),before,after}
        game.s.rng=after
      }
      trace.push([k,v.round,a])
    })
    return {combat,terrain,trace,edits,cut,result,hash:traceHash(trace)}
  }finally{game.dispose()}
}
export function check(base,data,seat,start){
  assert.deepEqual(data.cut,base.cut)
  assert.equal(data.terrain,base.terrain)
  assert.equal(data.combat,base.combat)
  assert.equal(data.hash,traceHash(data.trace))
  assert.deepEqual(data.edits.filter(t=>!t.at),base.edits)
  const changes=data.edits.filter(t=>t.at===1)
  assert.equal(changes.length+base.edits.length,data.edits.length)
  assert.ok(changes.length<=3)
  if(changes.length){
    const {offset,round,original}=changes[0]
    assert.deepEqual(base.trace.slice(0,offset),data.trace.slice(0,offset))
    assert.deepEqual(base.trace[offset],[seat,round,original])
    for(const [i,e] of changes.entries()){
      assert.ok(e.round>=start&&e.round<start+5&&(!i||e.round>changes[i-1].round))
      assert.equal(e.action.kind,'hireHero')
      assert.notDeepEqual(e.action,e.original)
      assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    }
  }else{
    assert.deepEqual(data.trace,base.trace)
    assert.deepEqual(data.result,base.result)
  }
  return changes.length
}
export async function extend(verify=false){
  const input=source(),control=await study({verify:true})
  const record=read(join(rescue,'step-2-4.json'))
  const child=record.results.find(t=>t?.id===input.id)
  assert.ok(record.improved.includes(input.id)&&record.confirmed.includes(child.link))
  assert.deepEqual(child.steps,[{arm:'hire',from:12},{arm:'hire',from:19}])
  const plan={revision,control:digest(control),child:child.link,steps:child.steps}
  const release=verify?()=>{}:lock(dir),M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,verify)
    const pairs=[]
    for(const {stream,runs} of control.pairs){
      const archive=packed(join(folder,'games',stream+'-3.json.gz'))
      assert.equal(archive.link,runs[3].link)
      const file=join(dir,stream+'.json.gz')
      const fresh=!existsSync(file)
      if(fresh)assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      const data=fresh?simulate(M,input,child.steps,stream):packed(file).data
      const link=digest([plan,stream,data])
      if(!fresh)assert.equal(packed(file).link,link)
      const extra=check(archive.data,data,input.proof.row.seat,child.steps[1].from)
      const outcome=terminal(data,input.proof.row.seat)
      if(!stream){
        assert.deepEqual(outcome,child.result)
        assert.deepEqual(data.edits,child.edits)
      }
      if(fresh)compress(file,{link,data})
      pairs.push({stream,extra,before:runs[3].win,link,...outcome})
      console.log(JSON.stringify({stream,extra,win:outcome.win,rounds:outcome.rounds}))
    }
    const count=f=>pairs.slice(1).filter(f).length
    const totals={streams:pairs.length-1,changed:count(t=>t.extra),before:count(t=>t.before),
      wins:count(t=>t.win),gained:count(t=>!t.before&&t.win),lost:count(t=>t.before&&!t.win)}
    write(dir,'summary',{plan,pairs,totals},verify)
    return {dir,totals}
  }finally{restore();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(await extend(v.verify)))
}
