import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {union,id} from './mistvale-evolution-ledger-union.mjs'
import {fieldBook} from './mistvale-evolution-ledger-field.mjs'
import {posture} from './mistvale-evolution-ledger-watch.mjs'
import {bank} from './mistvale-evolution-ledger-team.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
import {opening} from './mistvale-evolution-detach-policy.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['ledger-field','ledger-watch','ledger-team','truce-frames',
  'truce-play','pressure-hold','detach-policy','known-forts','rendezvous-play','beacon-orders']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-ablation/'+revision
// Limited towns only. Re-create both endpoints as a control for the
// intervention, and compare their complete event streams with the panel.
export function allow(mode,variant,d){
  if(variant==='control')return false
  if(variant==='both')return true
  if(variant==='guard'||variant==='bank')return mode===variant
  if(variant==='screen')return mode==='guard'&&d.after.screens>d.before.screens
  throw Error('Unknown ablation')
}
function intervention(M,team,intent,variant,log){
  const P=masked(M),base=truce(M,team,intent,()=>'base'),cooldown={}
  let previous
  return live=>{
    const now=sense(P,live,previous)
    if(!now)return base(live)
    assert.ok(now.p.town)
    previous=now.state
    const round=live.round,d=now.state.deployment
    const mode=posture(now,opening(P,P.v4Visible(live)),null,cooldown)
    if(!allow(mode,variant,d))return base(live)
    if(mode==='bank'){
      cooldown.bank=round
      log.push({round,mode})
      const driver=team.fallback(bank(live))
      return {next(v=live){return driver.next(bank(v))}}
    }
    if(mode==='guard'){
      const a=now.state.move
      if(M.moves(live,a.id,false).some(t=>!t.z&&t.x===a.x&&t.y===a.y)){
        log.push({round,mode,role:d.role,delta:d.after.screens-d.before.screens})
        let posted=false,driver
        return {next(v=live){
          if(!posted){
            posted=true
            team.notify({round,stage:'watch',reason:'guard',action:a})
            return a
          }
          driver??=following(M,team,{round,id:a.id},v,{planning:0,released:[]})
          return driver.next(v)
        }}
      }
    }
    return base(live)
  }
}
function play(M,src,intent,variant){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,intervention(M,team,intent,variant,log),e=>repairs.push(e))
  })
  return {log,repairs,data}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,source,verify,panel})=>{
    const {i,seat,players,terrain,index}=t,src=fetch(t),before=baseline(t,src).data
    const reference=packed(join(source,'watch',i+'-'+seat+'.json.gz'))
    assert.equal(panel.trials.watch.link,reference.link)
    assert.equal(reference.link,digest([reference.request,reference.game]))
    const results={},details={}
    for(const variant of ['control','both','guard','bank','screen']){
      const file=join(dir,variant,i+'-'+seat+'.json.gz')
      const request=digest([key,t,src.proof,variant])
      const replay=()=>play(M,src,intent,variant)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=replay()
        compress(file,{game,request,link:digest([request,game])})
      }
      const {game,request:q,link}=packed(file)
      assert.equal(q,request)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,terrain)
      assert.equal(game.data.combat,before.combat)
      if(variant==='control')assert.deepEqual(game.data.trace,before.trace)
      if(variant==='both')assert.deepEqual(game.data,reference.game.data)
      if(verify)assert.deepEqual(replay(),game)
      results[variant]=terminal(game.data,seat)
      const guards=game.log.filter(t=>t.mode==='guard')
      details[variant]={link,guard:guards.length,cover:guards.filter(t=>t.delta>0).length,
        bank:game.log.length-guards.length,repairs:game.repairs.length}
    }
    return {i,seat,index,players,terrain,results,details}
  })
}
if(isMainThread&&import.meta.main){
  const db=union(),field=fieldBook(),verify=process.argv.includes('--verify')
  const map=Number(process.argv[2]||1505)
  const selected=field.rows.filter(t=>t.i===map)
  assert.equal(selected.length,selected[0].players)
  const plan={revision,engine:environment(),map,field:field.key,hash:field.summary.hash,intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'ablate',key)
  write(dir,'plan',plan,verify)
  const jobs=selected.map(panel=>({t:db.tasks.get(id(panel)),panel,source:field.dir,key,dir,verify}))
  const rows=await batch(url,tag,jobs,null,4)
  const counts=Object.fromEntries(Object.keys(rows[0].results).map(k=>[k,rows.filter(t=>t.results[k].win).length]))
  const summary={key,hash:digest(rows),counts}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
