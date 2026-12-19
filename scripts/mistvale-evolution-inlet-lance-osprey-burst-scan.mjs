import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {load,plan as data} from './mistvale-evolution-inlet-lance-osprey-data.mjs'
import {alert} from './mistvale-evolution-inlet-lance-osprey-burst.mjs'
import {modes,risk} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {supply} from './mistvale-evolution-inlet-lance-osprey-supply.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-burst-scan.mjs')].sort())
export const root=join(home,'lance-osprey-burst-scan',revision)
export const plan={revision,split:'search',school:digest(school.plan),from:school.plan.from,modes}
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))
export function inspect(rt,m,ref,net,rows){
  const active=new Map(rows.filter(t=>alert(net,t)!==null).map(t=>[t.i,alert(net,t)]))
  const seats=m.seats.map(()=>({})),alarms=m.seats.map(()=>0)
  // Recheck every live alert against the sealed pre-command observations.
  replay(rt.M,rt.mask,m,ref.data,(k,r,a)=>r>=2&&a.kind==='end',(v,a,i,k,r)=>{
    const probability=risk(rt.M,v,net)
    eq(probability,active.get(i)??null)
    if(probability===null)return
    active.delete(i);alarms[k]++
    for(const mode of modes){
      if(seats[k][mode])continue
      const p=supply(rt.M,v,mode)
      if(p)seats[k][mode]={...p,probability,i,r}
    }
  })
  eq(active.size,0)
  return {seats,alarms}
}
export function run(mode,n){
  const verify=mode==='verify'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>plan.from&&n<=data.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const model=school.build()
    eq(get(school.root,'model'),model)
    eq(school.plan.split,plan.split)
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan),up=model.up
    const total={seats:0,alarms:0,warned:0,able:0,vigor:0,mist:0,types:{}}
    for(let j=plan.from;j<n;j++){
      const {rows,t,next}=load(j,up),tag='closed-'+j,src=source(j),{m,stamp}=src
      eq(stamp,t.stamp)
      const done=sealed(j)
      let result
      if(done&&!verify)result=get(root,tag).result
      else{
        rt??=runtime()
        result=inspect(rt,m,control(src),model.net,rows)
      }
      eq(result.seats.length,m.players)
      for(const [k,offers] of result.seats.entries()){
        total.seats++;total.alarms+=result.alarms[k]
        total.warned+=+(result.alarms[k]>0);total.able+=+(!!Object.keys(offers).length)
        for(const [arm,p] of Object.entries(offers)){
          total[arm]++;total.types[p.type]=(total.types[p.type]??0)+1
        }
      }
      const item={j,chain,stamp,next,model:digest(model),result,total}
      save(root,tag,item,done||verify)
      chain=digest(item);up=next
      if((j+1)%6===0||j+1===n)console.log(j+1,JSON.stringify(total))
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
