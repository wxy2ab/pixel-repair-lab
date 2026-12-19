// Independent of training outcomes and of the Sentry trial on the same
// development panel. Never read any game from that trial. Frozen rules.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version,root,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {design} from './mistvale-evolution-relief-eval.mjs'
import {replay} from './mistvale-evolution-relief-eval-engine.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {axis} from './mistvale-evolution-relief-axis.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'
const revision=version([import.meta.url,...['relief-eval','relief-eval-engine','relief-axis','relief-muster',
  'relief-budget','relief-watch','relief-mask','outrider-wing','outrider-column','campaign-stats'].map(k=>
  'mistvale-evolution-'+k+'.mjs')])

export function policy(n,victory){
  assert.ok([2,3,4].includes(n)&&['leaders','eliminate'].includes(victory))
  return victory==='eliminate'?'staged':n===2?'muster':'flank'
}
function simulate(M,{policy:weights,model},map,seat){
  const {config,terrain}=map,g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    const view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],repairs=[],orders=config.races.map(()=>[]),calls=orders.map(()=>null),log=[]
    const players=config.races.map((_,k)=>{
      const brain={memory:{},weights:empty()},choose=selectPolicy({gate:true},shared(weights))
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,brain,choose)
      const ctx={fallback,notify:e=>orders[k].push({offset:trace.length,...e})}
      const name=k===seat?policy(config.sides,config.victory):'staged'
      const driver=name==='staged'?staged(M,ctx,model.intent,'both'):
        name==='flank'?axis(M,ctx,model.intent,'flank',log):budget(M,ctx,model.intent,{intent:true},log)
      return checked(M,ctx,driver,e=>repairs.push({...e,seat:k,offset:trace.length}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain,combat,trace,hash:traceHash(trace),result,repairs},orders,calls,log}
  }finally{g.dispose()}
}
export async function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=await design(),{blocks}=db
  const plan={revision,parentDesign:db.key,maps:db.plan.maps,shared:digest(db.policy),intent:digest(db.model.intent),
    split:'dev',base:'all staged-both',candidate:'leaders only. duel budget, FFA flank, otherwise staged-both',
    boards:blocks.map(t=>[t.i,t.terrain,t.players,policy(t.players,t.config.victory)]),
    tests:'uncached engine, rotate every seat. All physical histories replayed. Repeat changing outcomes and every repair.'}
  assert.equal(new Set(blocks.map(t=>t.terrain)).size,72)
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/relief/trial',key)
  const M=runtime(),release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const rows=[]
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,maps:blocks.length,active:plan.boards.filter(t=>t[3]!=='staged').length}))
    for(const [j,map] of blocks.entries()){
      const {i,terrain,seats,players,config}=map,p=join(dir,'maps',String(i))
      const method=policy(players,config.victory)
      const runOne=(seat,base)=>{
        const request=digest([key,map,seat]),name=seat===null?'base':'seat-'+seat,file=join(p,name+'.json.gz')
        if(!existsSync(file)){
          assert.ok(!verify)
          const game=simulate(M,db,map,seat)
          compress(file,{request,game,link:digest([request,game])})
        }
        const {request:stored,game,link}=packed(file)
        assert.equal(request,stored)
        assert.equal(link,digest([request,game]))
        const {data}=game
        // No sentry probe on the baseline. Pass a physical seat to the
        // common replay, which checks all actors, commands and the result.
        const receipt=replay(M,db.model,map,game,seat??0)
        const repeat=!!(data.repairs.length||base&&(
          base.data.result.winner!==data.result.winner||base.data.result.reason!==data.result.reason))
        if(repeat&&!existsSync(join(p,name+'.json'))){
          assert.ok(!verify)
          assert.deepEqual(simulate(M,db,map,seat),game)
        }
        write(p,name,{request,receipt,repeat,link},verify)
        return game
      }
      const base=runOne(null,null)
      for(const seat of seats){
        const result=method==='staged'?base:runOne(seat,base)
        assert.equal(base.data.combat,result.data.combat)
        rows.push({i,players,seat,terrain,method,results:{base:terminal(base.data,seat),candidate:terminal(result.data,seat)}})
      }
      if((j+1)%3===0)console.log('native maps',j+1,'/',blocks.length)
    }
    assert.equal(rows.length,216)
    const active=rows.filter(t=>t.method!=='staged')
    const summary={key,hash:digest(rows),all:report(rows,['base','candidate']),leaders:report(active,['base','candidate'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    write(dir,'verified',{key,hash:digest(summary)},verify)
    console.log('verified',key)
  }finally{undo();release()}
}
if(import.meta.main)await run(process.argv.includes('--verify'))
