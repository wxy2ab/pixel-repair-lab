// Development inspected only early war maps. Reserve the first 20 for
// warm-up and report all remaining paired maps separately. All are SEARCH.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,home,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {root as panel,setup} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as coach,protocol,read} from './mistvale-evolution-inlet-ferry-coach.mjs'
import {fit,decide,evaluate,statistics,live} from './mistvale-evolution-inlet-ferry-shift.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-transfer.mjs')])
export const root=join(home,'ferry-transfer',revision)
const eq=assert.deepEqual,has=(d,k)=>existsSync(join(d,k+'.json'))
export const warm=20
export async function run(mode,limit=84){
  const follow=mode==='follow',verify=mode==='verify'||mode==='audit'
  assert.ok(verify||follow||mode==='run')
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=84)
  const input=setup(),up=protocol(input),plan={revision,split:'search',source:digest(up),warm,
    comparison:'First 20 training maps excluded. Original panel, same seats. New ranking, same twice-reference accounting.'}
  const unlock=verify?()=>{}:lock(root)
  const stopped=()=>!verify&&existsSync(join(root,'STOP'))
  async function wait(src,dir,label){
    while(!has(dir,label)){
      assert.ok(follow&&alive(src),'Resume upstream '+src)
      await sleep(5000)
      if(stopped())return false
    }
    return true
  }
  let mask,undo
  try{
    console.log(root)
    save(panel,'plan',input,true)
    save(coach,'plan',up,true)
    save(root,'plan',plan,verify)
    const M=native(),past=[],scores=[]
    undo=installKnownForts(M)
    mask=protectedView(M)
    let chain=digest(plan),parent=plan.source
    for(const [j,map] of input.maps.slice(0,limit).entries()){
      if(stopped())return
      const {i,seats}=map,dir=join(root,String(i)),src=join(panel,String(i)),label='done-'+j
      const check=has(root,label)||verify
      const model=fit(past)
      if(!await wait(panel,src,'opening'))return
      const opening=get(src,'opening')
      eq([opening.key,opening.j,opening.i],[up.source,j,i])
      const refs=seats.map(k=>context(i,k))
      const pred=seats.map(k=>decide(model,past,opening.positions[k],terminal(refs[k].base,k)))
      const ticket={chain,i,j,parent,model:digest(model),opening:digest(opening),pred}
      save(dir,'proposal',ticket,check)
      // Replay the public policy before reading the continuations. Include
      // every predicted intervention and both seats of periodic controls.
      const links=seats.map(k=>{
        if(pred[k].route==='base'&&j%10!==0)return null
        const a=runOne(M,mask,map,k,'shift',dir,digest(ticket),live(model),check,mode==='verify')
        return {y:terminal(a.one.data,k),link:a.link}
      })
      if(!await wait(coach,coach,label))return
      const page=get(coach,label),rows=read(up,map,opening,j)
      const prior=get(join(coach,String(i)),'proposal')
      eq([page.chain,page.ticket,page.i,page.j,page.source],[parent,digest(prior),i,j,digest(rows)])
      const batch=rows.map((t,k)=>{
        const old=page.sample[k]
        eq([t.link,t.b,t.i,t.seat],[refs[k].link,old.results.base,old.i,old.seat])
        const result=evaluate(t,pred[k],old)
        eq(links[k]?.y??t.b,result.shift)
        return result
      })
      past.push(...rows)
      scores.push(...batch)
      parent=digest(page)
      const seal={chain,parent,j,i,ticket:digest(ticket),links,batch,fit:statistics(scores.slice(0,2*warm)),
        transfer:statistics(scores.slice(2*warm))}
      save(root,label,seal,check)
      chain=digest(seal)
      console.log(j+1,i,pred.map(t=>t.route).join('/'))
    }
    if(limit===input.maps.length){
      if(!await wait(coach,coach,'summary'))return
      eq(get(coach,'summary').chain,parent)
      const model=fit(past)
      save(root,'model',model,verify)
      save(root,'summary',{plan:digest(plan),parent,chain,model:digest(model),
        warmup:statistics(scores.slice(0,2*warm)),transfer:statistics(scores.slice(2*warm))},verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??84))
