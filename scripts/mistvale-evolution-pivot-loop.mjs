// Calibrate on 33-36. Each later generation seals predictions before
// collecting local alternatives. Never use development games for updates.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,home,source,design,run as locate} from './mistvale-evolution-pivot-source.mjs'
import {book,run as play,schedule,revision as games} from './mistvale-evolution-pivot-games.mjs'
import {train,outcome,measure} from './mistvale-evolution-pivot-fit.mjs'
import {pick,player} from './mistvale-evolution-pivot-learn.mjs'
import {learn,forecast,compare} from './mistvale-evolution-pivot-rescue.mjs'
import {allocate,generate} from './mistvale-evolution-pivot-generate.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,...['pivot-source','pivot-games','pivot-generate','pivot-fit','pivot-learn',
 'pivot-rescue','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const scope='staged'
const initial=['6abdb1154ee7e7bc4255e985d13be62836bd26fcd70b1b6505451560a8dcb77e','0fb88f993ee221143866515bd4a95abf95d9d9faf2810f5abae1134b9bd5557c']
const options=['pressure','local','adaptive']
const by=(xs,fn)=>Object.fromEntries(xs.map(k=>[k,fn(k)]))
export function scores(block){
  const results={}
  for(const n of [1,2,3,4]){
    const rows=block.map(t=>compare(t,t.orders,n))
    const panel=report(rows,options)
    const cost=by(options,k=>{
      const arms=rows.map(t=>t.results[k])
      return {wins:arms.filter(a=>a.win).length,attempts:arms.reduce((v,a)=>v+a.used.length,0),
        actions:arms.reduce((v,a)=>v+a.actions,0)}
    })
    if(n===1)assert.equal(new Set(options.map(k=>cost[k].attempts)).size,1)
    if(n===4)for(const row of rows){
      assert.equal(new Set(options.map(k=>row.results[k].win)).size,1)
      assert.equal(row.results.adaptive.win,Object.values(block.find(t=>t.i===row.i&&t.seat===row.seat).outcomes).some(t=>t.win))
    }
    const passed=['Pressure','Local'].every(k=>panel.all.pairs['adaptiveVs'+k].ci95PP?.[0]>0)
    const best=cost.local.wins>cost.pressure.wins?'local':'pressure'
    results[n]={cost,panel,prefer:passed?'adaptive':best}
  }
  return results
}
export function diagnose(last){
  const performance=measure(last),retry=scores(last)
  const {counts:c,coverage}=performance
  return {first:performance.recommendation.player,primaryNet:c.primary-c.stay,unresolved:last.length-coverage,
    afterOne:retry[1].prefer,afterTwo:retry[2].prefer,
    retryNet:retry[1].cost.adaptive.wins-Math.max(retry[1].cost.pressure.wins,retry[1].cost.local.wins),
    unused:coverage-Math.max(...Object.values(retry[1].cost).map(t=>t.wins))}
}
function frozen(){
  const rows=[]
  let model={},search={}
  for(const key of initial){
    const dir=join(home,'forward',key),s=get(dir,'summary'),raw=get(dir,'rows')
    assert.equal(key,digest(get(dir,'plan')))
    assert.equal(s.key,key)
    assert.equal(digest(raw),s.hash)
    for(const group of Map.groupBy(raw,r=>r.index).values()){
      for(const r of group){
        assert.deepEqual(pick(model,r.state),r.pick)
        const orders=forecast(search,{source:r.outcomes.stay,state:r.state,players:r.players})
        rows.push({...r,orders})
      }
      model=train(model,group)
      search=learn(search,group)
    }
    assert.equal(digest(model),s.model)
  }
  return {rows,model,search}
}
async function generation(db,n,prior,env,verify,threads){
  if(!verify&&!existsSync(join(design(n,scope).dir,'summary.json')))await locate(n,scope,false,threads)
  const panels=source(n,scope),{model,search,rows}=db
  const last=rows.slice(-108),guard=diagnose(last)
  const known=new Set(rows.map(t=>t.terrain))
  const current=env.batches.find(t=>t.index===n).maps.filter(t=>t.victory==='leaders')
  assert.equal(current.length,18)
  assert.equal(new Set(panels.rows.map(t=>t.terrain)).size,18)
  for(const {terrain,i} of current){
    const group=panels.rows.filter(t=>t.i===i&&t.terrain===terrain)
    assert.ok(group.length&&group.length===group[0].players&&!known.has(terrain))
  }
  const plan={revision,games,n,prior,guard,source:digest(panels.summary),player:digest(model),search:digest(search),
    allocation:digest(allocate(n))}
  const key=digest(plan),dir=join(home,'loop',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const picks=panels.rows.map(t=>{
      const state=t.point?.state??null
      const choice=pick(model,state)
      const orders=forecast(search,{source:t.source,state,players:t.players})
      return {choice,orders}
    })
    write(dir,'predictions',picks,verify)
    write(dir,'candidate',player(model),verify)
    write(dir,'search',search,verify)
    console.log(JSON.stringify({key,n,guard}))
    const arms=['reinforce','drive']
    for(const k of arms){
      if(!verify&&!existsSync(join(schedule(n,scope,k).dir,'summary.json')))await play(n,scope,k,false,threads)
    }
    const data=by(arms,k=>book(n,scope,k))
    const cycle=join(home,'../detach/cycle',panels.plan.cycle),other=get(cycle,'rows')
    assert.equal(digest(other),get(cycle,'summary').hash)
    let j=-1
    const block=panels.rows.map((t,i)=>{
      if(t.point)j++
      const {choice,orders}=picks[i]
      const r=outcome(t,choice,other[i],by(arms,k=>t.point?data[k].rows[j]:null))
      const next=compare(r,orders,1).results[guard.afterOne]
      const first=r.results[guard.first]
      return {...r,orders,guarded:{first,next}}
    })
    const updated={model:train(model,block),search:learn(search,block)}
    const summary={key,hash:digest(block),samples:by(arms,k=>digest(data[k].summary)),weights:digest(updated),
      next:diagnose(rows.slice(-54).concat(block)),counts:measure(block).counts}
    write(dir,'rows',block,verify)
    write(dir,'updated',updated,verify)
    write(dir,'summary',summary,verify)
    return {...updated,rows:rows.concat(block),entry:{n,key,hash:digest(summary)}}
  }finally{release()}
}
export async function run(through,{verify=false,threads=3,collect=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=36&&through<16384)
  assert.ok(!verify||!collect)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  let db=frozen()
  const entries=[]
  if(collect&&through>36)await generate(through,threads)
  const env=through===36?null:allocate(through)
  for(let n=37;n<=through;n++){
    db=await generation(db,n,entries.at(-1)?.hash??digest(initial),env,verify,threads)
    entries.push(db.entry)
  }
  const plan={revision,initial,entries,through,first:through===36?33:37}
  const key=digest(plan),dir=join(home,'optimizer',key)
  const rows=db.rows.filter(t=>t.index>=plan.first),evidence=measure(rows)
  const performance=scores(rows),decision=diagnose(db.rows.slice(-108))
  const guarded=through===36?null:report(rows.map(t=>({i:t.i,seat:t.seat,players:t.players,
    results:{stay:t.results.stay,first:t.guarded.first,pressure:t.results.pressureFirst,next:t.guarded.next}})),
    ['stay','first','pressure','next'])
  const summary={key,hash:digest(rows),performance,decision,guarded,evidence}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  write(dir,'next-player',decision.first==='primary'?player(db.model):{},verify)
  write(dir,'next-search',db.search,verify)
  console.log(JSON.stringify({key,first:plan.first,through,counts:evidence.counts,decision,
    coverage:evidence.coverage,cost:by([1,2,3,4],n=>performance[n].cost)}))
}
if(import.meta.main)await run(Number(process.argv[2]??36),{verify:process.argv.includes('--verify'),
  collect:process.argv.includes('--collect'),threads:Number(process.env.PIVOT_WORKERS||3)})
