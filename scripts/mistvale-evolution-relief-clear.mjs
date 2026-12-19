// Re-certify every catalog win relying on a custom sortie. Run each
// controller with the public volley implementation under actual fog.
// Keep the full archived trace when the map has no fog and the rule is
// identically the native rule. Never silently retain a rejected winner.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {setup} from './mistvale-evolution-relief-adjust.mjs'
import {simulate as formation} from './mistvale-evolution-relief-fleet.mjs'
import {simulate as sortie} from './mistvale-evolution-relief-revisit.mjs'
import {publicAPI,publicAxis,publicBudget} from './mistvale-evolution-relief-public.mjs'

const home=join(root,'training/mistvale/evolution')
const revision=version([import.meta.url,...['public','axis','compare','adjust','fleet','revisit','next','catalog']
  .map(t=>'mistvale-evolution-relief-'+t+'.mjs')])
const getId=t=>t.i+'/'+t.seat
const path='relief/catalog/30e89f8ddddc99b745225146cf9a527f9789204626ac505f2dc52ded672a8122',archive='relief/ledger/d912458f4d71021d39ce942fa9563686c73391564e5982805dfabbeee678ef1a'
const more='relief/next/2aab8fdbd79e9588f804a06d8e29e9618e0c83c89684569ac00e69de529ee8a9'
const methods=['axis-flank','muster-muster','relief-one','relief-timed','relief-two','relief-three','axis-pressure']
function records(loc,step=''){
  const dir=join(home,loc),plan=read(join(dir,'plan.json')),meta=read(join(dir,step,'summary.json'))
  const rows=read(join(dir,step,'rows.json'))
  assert.equal(digest(plan),loc.split('/').at(-1))
  assert.equal(meta.key,digest(plan))
  assert.equal(digest(rows),meta.hash)
  return {rows,meta}
}
export function simulation(M,src,model,k){
  if(k==='muster-muster'||k==='muster-6-13'){
    return formation(publicAPI(M),src,model,k==='muster-muster'?{intent:true}:{time:6,gate:13})
  }
  if(k.startsWith('relief-')&&k!=='relief-budget')return sortie(publicAPI(M),src,model,k.slice(7))
  assert.ok(['axis-flank','axis-pressure','next-pressure','next-flank','relief-budget'].includes(k))
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    const start=k==='relief-budget'?publicBudget(M,team,model,{intent:true},log):
      publicAxis(M,team,model,k.split('-')[1],log)
    return checked(M,team,start,t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function run({verify=false,transfer=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),base=records(path),old=records(archive),extra=transfer?records(more,'25'):null
  const initial=extra??base
  const plan={revision,source:digest(initial.meta),fallback:digest(old.meta),model:db.plan.model,methods,
    scope:'custom volley in all catalog sortie wins. Fog off uses the identical original function.'}
  const stamp=digest(plan),dir=join(home,'relief/clear',stamp),get=input()
  const M=runtime(),undo=installKnownForts(M),release=verify?()=>{}:lock(dir)
  const rows=initial.rows,checks=[]
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,transfer}))
    for(const [i,t] of rows.entries()){
      if(!t.score.win||!t.witnessed?.path?.includes('/relief/revisit/')&&!t.witnessed?.path?.includes('/relief/next/'))continue
      const src=get(t),{proof,env}=src,id=getId(t),prior=old.rows[i]
      assert.deepEqual([prior.terrain,getId(prior)],[t.terrain,id])
      const oldFile=join(root,t.witnessed.path),loaded=packed(oldFile)
      assert.equal(digest([loaded.request,loaded.game]),loaded.link)
      assert.deepEqual(evidence(t,proof,t.arm,oldFile,loaded.link,loaded.game.data,t.score),
        {arm:t.arm,witnessed:t.witnessed,score:t.score})
      const fog=proof.row.config.fog
      const check={id,arm:t.arm,fog,previous:t.score,attempts:[]}
      checks.push(check)
      if(fog==='off'){check.result=t.score;continue}
      let replacement=prior.score.win?{arm:prior.arm,witnessed:prior.witnessed,score:prior.score}:null
      for(const k of new Set([t.arm,...methods])){
        const request=digest([revision,db.plan.model,k,proof,env.config.policy])
        const path=join(home,'relief/clear/games',revision,k),name=t.i+'-'+t.seat
        const file=join(path,name+'.json.gz')
        if(!existsSync(file)){
          assert.ok(!verify)
          const game=simulation(M,src,db.model,k)
          compress(file,{request,game,link:digest([request,game])})
        }
        const {request:recorded,game,link}=packed(file)
        assert.equal(recorded,request)
        assert.equal(link,digest([request,game]))
        assert.equal(game.data.combat,loaded.game.data.combat)
        assert.equal(game.data.terrain,t.terrain)
        const score=terminal(game.data,t.seat)
        check.attempts.push({k,score,link,path:relative(root,file).replaceAll('\\','/')})
        if(k===check.arm){
          check.diverged=score.hash!==t.score.hash
          if(check.diverged)check.at=game.data.trace.findIndex((a,n)=>JSON.stringify(a)!==JSON.stringify(loaded.game.data.trace[n]))
        }
        if(score.win){
          const win=evidence(t,proof,'public-'+k,file,link,game.data,score)
          if(verify||!existsSync(join(path,name+'.json')))assert.deepEqual(simulation(M,src,db.model,k),game)
          write(path,name,{request,link,win},verify)
          if(!replacement||better(replacement.score,score))replacement=win
        }
        if(replacement)break
      }
      Object.assign(t,replacement??{arm:prior.arm,score:prior.score,witnessed:prior.witnessed})
      check.result=t.score
      console.log(JSON.stringify({n:checks.length,id,fog,diverged:check.diverged,at:check.at,trials:check.attempts.length,won:t.score.win}))
    }
    const stats=summary(rows),sizes=[2,3,4].map(players=>{
      const a=rows.filter(t=>t.players===players)
      return {players,n:a.length,won:a.filter(t=>t.score.win).length}
    })
    const report={key:stamp,hash:digest(rows),checks:digest(checks),...stats,sizes,n:checks.length,
      replayed:checks.filter(t=>t.attempts.length).length,changed:checks.filter(t=>t.diverged).map(t=>t.id),
      lost:checks.filter(t=>!t.result.win).map(t=>t.id)}
    assert.equal(report.won,initial.meta.won-report.lost.length)
    for(const [k,t] of Object.entries({checks,rows,summary:report}))write(dir,k,t,verify)
    const file=join(dir,'seats.csv')
    const csv=['map,seat,players,winning_route,rounds,losses,trace_hash',...rows.map(t=>[t.i,t.seat,t.players,
      ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash]:['','','',''])].join(','))].join('\r\n')+'\r\n'
    if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
    else writeFileSync(file,csv,{flag:'wx'})
    console.log(JSON.stringify({stamp,won:stats.won,complete:stats.complete,n:checks.length,replayed:report.replayed,
      changed:report.changed,lost:report.lost,sizes}))
  }finally{undo();release()}
}
if(import.meta.main)run({verify:process.argv.includes('--verify'),transfer:process.argv.includes('--transfer')})
