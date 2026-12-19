// Whole-map training transfer, independent of the 80 gap maps. The order
// of trials and the one playable strategy are fixed before the current map.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rally} from './mistvale-evolution-inlet-rally-policy.mjs'
import {triggers} from './mistvale-evolution-inlet-rally.mjs'
import {improves} from './mistvale-evolution-inlet-revisit-rank.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rally-series.mjs')])
export const root=join(home,'rally-series',revision)
const routes=['spread','press','wing','point']
const reward=y=>Number(y.win)-.18*Number(y.timeout)
const round=x=>Math.round(x*1e6)/1e6
export function choose(history,map){
  const rule=map.config.victory
  const reports=routes.map(arm=>{
    let seen=0,net=0,risk=0,changed=0
    for(const t of history){
      assert.notEqual(t.i,map.i)
      if(t.rule!==rule)continue
      const games=t.rows.filter(r=>r.results[arm].hash!==r.results.base.hash)
      if(!games.length)continue
      seen++
      changed+=games.length
      const diff=games.reduce((a,r)=>a+reward(r.results[arm])-reward(r.results.base),0)/t.rows.length
      net+=diff
      risk+=diff*diff
    }
    return {arm,seen,changed,net:round(net),edge:round(net-Math.sqrt(risk))}
  })
  const winner=reports.slice().sort((a,b)=>b.edge-a.edge)[0]
  const player=winner.seen>=3&&winner.edge>0?winner.arm:'base'
  // Search labels include strict improvement over an existing victory.
  // No duplicate path is rewarded, even if a second controller proposed it.
  const pairs=[]
  for(const a of routes)for(const b of routes){
    if(a===b)continue
    let utility=0
    for(const t of history){
      const mass=(t.rule===rule?1:.35)/t.rows.length
      for(const {results:r} of t.rows){
        const hit=improves(r.base,r[a]),extra=improves(r.base,r[b])
        const repeated=r[a].hash===r[b].hash&&r[a].hash!==r.base.hash
        utility+=mass*(Number(hit||extra)+.2*Number(hit)-.15*Number(repeated))
      }
    }
    pairs.push({a,b,value:round(utility)})
  }
  const {a,b}=pairs.sort((x,y)=>y.value-x.value)[0]
  return {reports,player,retry:[a,b],order:[a,b,...routes.filter(k=>k!==a&&k!==b)]}
}
function play(M,mask,stage,map,recipe,dir,key,verify){
  const j=stage.rows.findIndex(t=>t.i===map.i)
  const old=artifact(stage,j,'base'),data=old.one.data
  assert.deepEqual(check(M,map,old.one,null),old.receipt)
  const first=triggers(M,mask,map,data)
  const rows=[]
  for(const seat of map.seats){
    const t=stage.rows[j+seat],base=terminal(data,seat)
    assert.deepEqual([t.i,t.seat,t.links.base,t.results.base],[map.i,seat,old.link,base])
    const results={base},links={base:old.link}
    for(const arm of recipe.order){
      const hit=first[seat][arm]
      if(!hit){results[arm]=base;links[arm]=old.link;continue}
      const driver=(...p)=>rally(...p,arm)
      const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,verify)
      const d=one.data,orders=one.orders[seat]
      assert.deepEqual([d.combat,d.hash,d.repairs,orders[0].offset],[data.combat,receipt.hash,[],hit.offset])
      assert.deepEqual(d.trace.slice(0,hit.offset),data.trace.slice(0,hit.offset))
      for(const o of orders)assert.deepEqual(d.trace[o.offset],[seat,o.round,o.action])
      results[arm]=terminal(d,seat)
      links[arm]=link
    }
    rows.push({i:map.i,seat,results,first:first[seat],links})
  }
  return {i:map.i,rule:map.config.victory,recipe,rows}
}
export function summarize(history){
  const out={maps:history.length,seats:0,actualReplays:0,policy:{},search:{}}
  for(const {rows,recipe} of history)for(const {results:r,first} of rows){
    out.seats++
    out.actualReplays+=routes.filter(a=>first[a]).length
    for(const k of ['base',...routes,'adaptive']){
      const y=r[k==='adaptive'?recipe.player:k],b=r.base
      const t=out.policy[k]??={changed:0,wins:0,gain:0,lost:0,better:0,timeout:0}
      if(y.hash!==b.hash)t.changed++
      if(y.win)t.wins++
      if(y.win&&!b.win)t.gain++
      if(!y.win&&b.win)t.lost++
      if(b.win&&improves(b,y))t.better++
      if(y.timeout)t.timeout++
    }
    for(const [k,arms] of Object.entries({fixed:routes.slice(0,2),adaptive:recipe.retry,full:routes})){
      const t=out.search[k]??={rescued:0,improved:0,solved:0}
      if(r.base.win||arms.some(a=>r[a].win))t.solved++
      if(arms.some(a=>improves(r.base,r[a])))t[r.base.win?'improved':'rescued']++
    }
  }
  return out
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=216&&['run','verify','follow'].includes(mode))
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const spec={revision,first:205,last:210,split:'search',primary:'spread',routes}
    save(root,'plan',spec,verify)
    console.log(JSON.stringify({revision,mode,limit}))
    let chain=digest(spec)
    const history=[],seen=new Set()
    for(let index=205;index<=210;index++){
      const file=join(grid,'batch-'+index+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(grid))await wait(30000)
      if(mode==='follow'&&!existsSync(file))return
      const [stage]=stages(index,index)
      assert.equal(stage.plan.maps.length,36)
      for(const map of stage.plan.maps){
        assert.ok(!seen.has(map.terrain))
        seen.add(map.terrain)
        const name='map-'+(history.length+1),dir=join(root,''+map.i),closed=existsSync(join(root,name+'.json'))
        const recipe=choose(history,map)
        const job={chain,index,i:map.i,source:stage.grid,recipe}
        const key=digest(job)
        save(dir,'plan',job,closed||verify)
        const batch=closed&&!verify?get(dir,'rows'):play(M,mask,stage,map,recipe,dir,key,verify)
        assert.deepEqual([batch.i,batch.recipe,batch.rows.map(t=>t.seat)],[map.i,recipe,map.seats])
        save(dir,'rows',batch,closed||verify)
        history.push(batch)
        const totals=summarize(history)
        const record={chain,key,index,i:map.i,hash:digest(batch),totals}
        save(root,name,record,closed||verify)
        chain=digest(record)
        console.log(JSON.stringify({name,i:map.i,player:recipe.player,n:totals.seats,
          plays:totals.actualReplays,primary:totals.policy.spread,search:totals.search.adaptive}))
        if(history.length>=limit&&limit<216)return
      }
    }
    save(root,'summary',{chain,totals:summarize(history)},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??216),process.argv[3]?.replace(/^--/,'')??'run')
