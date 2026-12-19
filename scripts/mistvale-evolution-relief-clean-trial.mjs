// Repeat all leader seats under the visible-only volley, using only the
// verified all-staged parent on the same maps. No unsealed trial inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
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
import {publicAxis,publicBudget} from './mistvale-evolution-relief-public.mjs'
import {policy} from './mistvale-evolution-relief-trial.mjs'
const revision=version([import.meta.url,...['relief-public','relief-trial','relief-axis','relief-muster',
  'relief-budget','relief-watch','relief-mask','outrider-wing','outrider-column'].map(k=>'mistvale-evolution-'+k+'.mjs')])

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
        name==='flank'?publicAxis(M,ctx,model.intent,'flank',log):publicBudget(M,ctx,model.intent,{intent:true},log)
      return checked(M,ctx,driver,e=>repairs.push({...e,seat:k,offset:trace.length}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain,combat,trace,hash:traceHash(trace),result,repairs},orders,calls,log}
  }finally{g.dispose()}
}
export async function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=await design(),{blocks}=db
  const get=k=>read(join(db.dir,k+'.json'))
  const seal=get('verified'),parent=get('summary'),control=get('rows')
  assert.equal(seal.key,db.key)
  assert.equal(seal.hash,digest(parent))
  assert.equal(seal.records,digest(get('native')))
  assert.equal(parent.hash,digest(control))
  assert.equal(control.length,216)
  const plan={revision,parent:seal,maps:db.plan.maps,shared:digest(db.policy),intent:digest(db.model.intent),
    split:'dev',base:'verified physical all-staged game',candidate:'public volley. leaders: duel budget, multiplayer flank. elimination staged.',
    boards:blocks.map(t=>[t.i,t.terrain,t.players,policy(t.players,t.config.victory)]),
    tests:'uncached. All leader seats from start. Replay and independent rerun on changed winner, timeout status or repairs.'}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/relief/clean-trial',key)
  const M=runtime(),release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const rows=[]
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,maps:blocks.length}))
    for(const [j,map] of blocks.entries()){
      const {i,players,seats,terrain,config}=map
      const method=policy(players,config.victory)
      for(const seat of seats){
        const known=control.find(t=>t.i===i&&t.seat===seat)
        assert.deepEqual([known.terrain,known.players],[terrain,players])
        const base=known.results.staged
        let candidate=base,link=null
        if(method!=='staged'){
          const request=digest([key,map,seat]),name=i+'-'+seat,path=join(dir,'games'),file=join(path,name+'.json.gz')
          if(!existsSync(file)){
            assert.ok(!verify)
            const game=simulate(M,db,map,seat)
            compress(file,{request,game,link:digest([request,game])})
          }
          const record=packed(file),{game}=record
          assert.equal(record.request,request)
          link=digest([request,game])
          assert.equal(record.link,link)
          const receipt=replay(M,db.model,map,game,seat)
          candidate=terminal(game.data,seat)
          const repeat=!!(game.data.repairs.length||candidate.winner!==base.winner||candidate.timeout!==base.timeout)
          if(repeat&&!existsSync(join(path,name+'.json'))){
            assert.ok(!verify)
            assert.deepEqual(simulate(M,db,map,seat),game)
          }
          write(path,name,{request,link,receipt,repeat},verify)
        }
        rows.push({i,seat,players,method,terrain,link,results:{base,candidate}})
      }
      if((j+1)%3===0)console.log('native maps',j+1,'/',blocks.length)
    }
    assert.equal(rows.length,216)
    const active=rows.filter(t=>t.method!=='staged')
    assert.equal(active.length,108)
    const summary={key,hash:digest(rows),all:report(rows,['base','candidate']),leaders:report(active,['base','candidate'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    write(dir,'verified',{key,hash:digest(summary)},verify)
    console.log('verified',key)
  }finally{undo();release()}
}
if(import.meta.main)await run(process.argv.includes('--verify'))
