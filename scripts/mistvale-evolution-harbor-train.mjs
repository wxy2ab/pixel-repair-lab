import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-harbor-games.mjs'
import {setup,menu} from './mistvale-evolution-harbor-league.mjs'
import {experts,opening,features,trainRow,fit,search} from './mistvale-evolution-harbor-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {describe} from './mistvale-evolution-harbor-contact.mjs'

const revision=version([import.meta.url,...['harbor-learn','harbor-league','harbor-contact','campaign-stats']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
export function modelSource(start=43,count=9){
  const g=setup(start,count),s=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(g.plan,get(g.dir,'plan'))
  assert.equal(s.key,g.key)
  assert.equal(s.hash,digest(rows))
  assert.deepEqual(experts,Object.keys(menu))
  const plan={revision,domain:g.plan.domain,start,count,league:g.key,rows:s.hash}
  const key=digest(plan)
  return {key,plan,dir:join(home,'train',key),rows,league:g}
}
export function roll(rows,{start,count,domain}){
  const training=[],decisions=[],epochs=[]
  const modes=['fixed','history','joint']
  for(let index=start;index<start+count;index++){
    const policy=fit(domain,training,index)
    const batch=rows.filter(t=>t.index===index)
    assert.equal(batch.length,18)
    const startSize=training.length
    const updates=[]
    for(const t of batch){
      const {i,seat,players,fog}=t
      const name=opening(policy,{players,fog,open:true,victory:'leaders'},domain)
      const live={base:t.results.base,selected:t.results[name]}
      const x=features(t),y=trainRow(t,domain)
      const trials={}
      for(const mode of modes){
        const a=search(training,domain,x,k=>y.arms[k].good,mode)
        trials[mode]={...a,actions:a.tried.reduce((n,k)=>n+t.results[k].actions,0)}
      }
      decisions.push({index,i,seat,players,name,live,trials})
      updates.push(y)
    }
    epochs.push({index,policy,startSize,update:digest(updates)})
    training.push(...updates)
  }
  const hold=decisions.filter(t=>t.index>start)
  const live=report(hold.map(t=>({...t,results:t.live})),['base','selected'])
  const budget=report(hold.map(t=>({...t,results:Object.fromEntries(modes.map(k=>[k,
    {win:t.trials[k].success,hash:digest(t.trials[k].tried),timeout:false}]))})),modes)
  const economy=Object.fromEntries(modes.map(k=>{
    const n=hold.map(t=>t.trials[k])
    return [k,{winsUnderOne:n.filter(t=>t.tried.length===1).length,
      rescued:hold.filter(t=>!t.live.base.win&&t.trials[k].success).length,
      lost:hold.filter(t=>!t.live.base.win).length,attempts:n.reduce((s,t)=>s+t.tried.length,0),
      actions:n.reduce((s,t)=>s+t.actions,0)}]
  }))
  return {decisions,epochs,training,policy:fit(domain,training,start+count),live,budget,economy}
}
export function run(verify=false){
  const {key,dir,plan,rows}=modelSource()
  const {decisions,epochs,training,policy,live,budget,economy}=roll(rows,plan)
  const contacts=Object.fromEntries(['base',...experts].map(k=>[k, Object.fromEntries([2,3,4].map(n=>{
    const group=rows.filter(t=>t.players===n)
    return [n,describe(group.map(t=>({...t.contact[k],win:t.results[k].win})))]
  }))]))
  const summary={key,policy:digest(policy),training:digest(training),epochs:digest(epochs),
    decisions:digest(decisions),live,budget,economy,contacts}
  for(const [k,v] of Object.entries({plan,epochs,training,policy,decisions,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,route:Object.fromEntries(Object.entries(policy.cells).map(([k,v])=>[k,v.name])),
    live:live.all.arms,economy,budget:budget.all.arms}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
