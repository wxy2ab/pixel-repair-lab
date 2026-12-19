// A supervised example is a paired change to one decision, not a win
// without a control. Group folds by map. Equal traces share unit weight
// within the seat, and unchanged trajectories have zero contrast weight.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,home,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {root as panel,setup} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as extension} from './mistvale-evolution-inlet-ferry-extension.mjs'
import {root as coach,protocol,read} from './mistvale-evolution-inlet-ferry-coach.mjs'
const code=version(['mistvale-evolution-inlet-ferry-audit.mjs',...sources('mistvale-evolution-inlet-ferry-coach.mjs')])
const audit=join(home,'ferry-audit',code)
const revision=version([...sources('mistvale-evolution-inlet-ferry-examples.mjs')])
export const root=join(home,'ferry-examples',revision)
const eq=assert.deepEqual
export function paired(t){
  const groups=Map.groupBy(actions,q=>t.trials[q.name].y.hash)
  const input=[],targets=[],receipts=[]
  for(const {start,name} of actions){
    const {b}=t,{y,seal}=t.trials[name]
    const changed=y.hash!==b.hash,weight=changed?1/groups.get(y.hash).length:0
    input.push({round:start,choice:name,x:t.x[start]})
    targets.push({win:y.win,timeout:y.timeout,delta:Number(y.win)-Number(b.win),strict:strict(b,y),
      rounds:b.win&&y.win?y.rounds-b.rounds:null,losses:b.win&&y.win?y.losses-b.losses:null,weight})
    receipts.push({hash:y.hash,seal})
  }
  return {input,targets,group:{terrain:t.terrain,i:t.i,seat:t.seat,base:t.b,link:t.link,receipts}}
}
export function report(rows){
  const stats={}
  for(const [index,{name}] of actions.entries()){
    const ys=rows.map(t=>t.targets[index]),n=f=>ys.filter(f).length
    stats[name]={wins:n(t=>t.win),saved:n(t=>t.delta===1),lost:n(t=>t.delta===-1),
      polished:n(t=>t.strict&&t.delta===0),unchanged:n(t=>!t.weight)}
  }
  return stats
}
const has=(d,k)=>existsSync(join(d,k+'.json'))
export async function run(mode){
  const verify=mode==='verify',follow=mode==='follow'
  assert.ok(verify||follow||mode==='run')
  const input=setup(),source=protocol(input),proof=get(audit,'plan')
  eq(proof.coach,digest(source))
  const plan={revision,split:'search',audit:digest(proof),warm:20,actions}
  const unlock=verify?()=>{}:lock(root)
  const records=[]
  let chain=plan.audit
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const n=follow||verify&&has(root,'summary')?84:plan.warm
    for(const [j,map] of input.maps.slice(0,n).entries()){
      const label='done-'+j
      while(!has(audit,label)){
        assert.ok(follow&&alive(audit),'Resume upstream audit')
        if(existsSync(join(root,'STOP')))return
        await sleep(8000)
      }
      if(!verify&&existsSync(join(root,'STOP')))return
      const receipt=get(audit,label)
      eq([receipt.audit,receipt.j,receipt.i],[chain,j,map.i])
      chain=digest(receipt)
      eq([receipt.coach,receipt.panel,receipt.extension],
        [digest(get(coach,label)),digest(get(panel,'map-'+j)),digest(get(extension,'map-'+j))])
      const opening=get(join(panel,String(map.i)),'opening')
      const rows=read(source,map,opening,j)
      eq(get(coach,label).source,digest(rows))
      const batch=rows.map(paired)
      for(const [k,r] of batch.entries()){
        eq(Math.round(r.targets.reduce((a,t)=>a+t.weight,0)),receipt.distinct[k].distinct)
      }
      save(root,label,{chain,batch},verify)
      records.push(...batch)
      if(j+1===plan.warm||j+1===input.maps.length){
        const name=j+1===plan.warm?'warm':'all'
        const features=records.flatMap(t=>t.input),targets=records.flatMap(t=>t.targets)
        const groups=records.map(t=>t.group)
        const objects={features,targets,groups}
        const hashes={}
        for(const [k,v] of Object.entries(objects)){
          save(root,name+'-'+k,v,verify)
          hashes[k]=digest(v)
        }
        const summary={chain,hashes,total:receipt.total,arms:report(records)}
        save(root,name==='warm'?'warm':'summary',summary,verify)
        console.log(name,features.length,receipt.total.distinct)
      }
    }
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
