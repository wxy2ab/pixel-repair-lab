// Train on full matched outcomes only. Every held-out batch excludes all
// seats and every decision of each map from both heads. No dev input.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,blocks} from './mistvale-evolution-council-games.mjs'
import {setup,ledger} from './mistvale-evolution-council-response.mjs'
import {frozen as pressure} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {fit as forest} from './mistvale-evolution-rendezvous-learn.mjs'
import {consult} from './mistvale-evolution-council-policy.mjs'

const revision=version([import.meta.url,...['council-games','council-response','council-policy',
  'rendezvous-learn','maneuver-intent-fit'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'fit',revision)
const specs={trees:96,depth:4,draws:24,seed:19430}
export function treeRule(input,{seed=specs.seed,min=10,cut=0}={}){
  if(input.length<min)return false
  const fields=Object.keys(input[0].x).sort()
  const items=input.map(({key,x,y})=>{
    assert.ok(Number.isFinite(y)&&y>=-1&&y<=1)
    assert.deepEqual(Object.keys(x).sort(),fields)
    return {key,x:fields.map(k=>x[k]),y:[(y+1)/2]}
  })
  const leaf=Math.max(min,Math.floor(items.length/13))
  const fit=forest(items,{...specs,seed,leaf})
  function convert(t){
    if(t.length===1)return 2*t[0]-1
    return [fields[t[0]],t[1],convert(t[2]),convert(t[3])]
  }
  return {trees:fit.trees.map(convert),cut}
}
export function heads(rows){
  const adoption=[],alert=[]
  for(const {terrain:key,decisions,results:r} of rows){
    if(!decisions.length){
      assert.equal(r.shared.hash,r.staged.hash)
      assert.equal(r.staged.hash,r.response.hash)
      continue
    }
    const [a,b]=decisions
    assert.equal(a.kind,'adopt')
    const delta=Number(r.staged.win)-Number(r.shared.win)
    const adjust=Number(r.response.win)-Number(r.staged.win)
    adoption.push({key,x:a.fields,delta,adjust})
    if(b){
      assert.equal(b.kind,'alert')
      alert.push({key,x:b.fields,y:adjust})
    }else assert.equal(r.staged.hash,r.response.hash)
  }
  // A neutral estimate for the second decision avoids using future
  // knowledge about whether an interruption wins in this particular seat.
  const estimate=weight=>treeRule(adoption.map(t=>({...t,y:t.delta+weight*t.adjust})),{min:18,cut:1e-6})
  const react=treeRule(alert,{min:8,seed:1154,cut:1e-6})
  return {
    paired:{adopt:estimate(.5),alert:react},
    deliberate:{adopt:estimate(0),alert:false},
    flexible:{adopt:estimate(1),alert:true},
    alertOnly:{adopt:true,alert:react}
  }
}
export function select(model,decisions){
  if(!decisions.length||!consult(model.adopt,decisions[0].fields))return 'shared'
  if(decisions.length===2&&consult(model.alert,decisions[1].fields))return 'response'
  return 'staged'
}
export function split(rows,block){
  const fit=rows.filter(t=>t.index!==block),hold=rows.filter(t=>t.index===block)
  const keys=new Set(fit.map(t=>t.terrain))
  assert.ok(fit.length&&hold.length&&!hold.some(t=>keys.has(t.terrain)),'Map appears in training and validation')
  return {fit,hold}
}
export function predict(rows,groups){
  return groups.flatMap(group=>{
    const {fit,hold}=split(rows,group),models=heads(fit)
    return hold.map(({i,index,seat,players,decisions,results})=>{
      const picks=Object.fromEntries(Object.entries(models).map(([k,m])=>[k,select(m,decisions)]))
      const wins=Object.fromEntries(Object.entries({...picks,shared:'shared',staged:'staged',response:'response'})
        .map(([k,choice])=>[k,Number(results[choice].win)]))
      return {i,index,seat,players,picks,wins}
    })
  })
}
export function metrics(rows,name){
  const wins=rows.filter(t=>t.wins[name]).length
  const gained=rows.filter(t=>t.wins[name]&&!t.wins.shared).length
  const lost=rows.filter(t=>!t.wins[name]&&t.wins.shared).length
  const adopt=rows.filter(t=>t.picks[name]&&t.picks[name]!=='shared').length
  const respond=rows.filter(t=>t.picks[name]==='response').length
  return {wins,gained,lost,adopt,respond}
}
export function fit(verify=false){
  const db=setup(),{summary,rows}=ledger(db),intent=pressure()
  assert.equal(rows.length,432)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,144)
  const predicted=predict(rows,blocks)
  assert.equal(predicted.length,rows.length)
  const models=heads(rows)
  const names=Object.keys(models)
  const statistics=Object.fromEntries([...names,'shared','staged','response'].map(name=>[name,metrics(predicted,name)]))
  // Always test one learned policy independently, even if the training
  // comparison is negative. This does not publish it or change defaults.
  const eligible=names.filter(k=>statistics[k].adopt>0)
  const selected=eligible.sort((a,b)=>statistics[b].wins-statistics[a].wins||statistics[a].lost-statistics[b].lost)[0]??'paired'
  const model={intent:intent.model.x,...models[selected]}
  const plan={revision,source:db.key,parent:digest(summary),intention:intent.seal.key,blocks,specs,n:rows.length,
    maps:[...new Set(rows.map(t=>t.terrain))],predictions:digest(predicted),statistics,selected,
    byBlock:blocks.map(index=>({index,...metrics(predicted.filter(t=>t.index===index),selected)}))}
  const key=digest([plan,model])
  const locked=verify||existsSync(join(dir,'seal.json'))
  write(dir,'plan',plan,locked)
  write(dir,'predictions',predicted,locked)
  write(dir,'model',model,locked)
  write(dir,'seal',{key},locked)
  console.log(JSON.stringify({dir,key,selected,statistics,byBlock:plan.byBlock}))
  return {key,plan,model}
}
export function frozen(){
  const plan=read(join(dir,'plan.json')),model=read(join(dir,'model.json')),{key}=read(join(dir,'seal.json'))
  assert.equal(plan.revision,revision)
  assert.equal(digest([plan,model]),key)
  assert.equal(plan.predictions,digest(read(join(dir,'predictions.json'))))
  assert.equal(plan.intention,pressure().seal.key)
  return {key,plan,model}
}
if(import.meta.main)fit(process.argv.includes('--verify'))
