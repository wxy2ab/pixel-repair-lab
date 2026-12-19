// Rolling, paired training. A single sealed model serves both seats. No
// candidate outcomes from map j may enter its proposal or its model.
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
import {root as extension,schedule} from './mistvale-evolution-inlet-ferry-extension.mjs'
import {actions,extra} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {train,report,predict,examples,assess,player} from './mistvale-evolution-inlet-ferry-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-coach.mjs')])
export const root=join(home,'ferry-coach',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function protocol(input){
  return {revision,source:digest(input),more:digest(schedule(input)),split:'search',actions,
    mode:'Sequential paired training. Score fixed precomputed alternatives at twice the reference budget. Charge labels separately.'}
}
export function read(plan,map,opening,j){
  const {i,seats}=map,dir=join(panel,String(i)),rows=seats.map(k=>get(dir,'seat-'+k))
  const supplement=get(extension,'map-'+j)
  eq(get(panel,'map-'+j),{key:plan.source,j,i,opening:digest(opening),rows:digest(rows)})
  eq([supplement.key,supplement.i,supplement.j,supplement.rows.length],[plan.more,i,j,2])
  for(const [k,r] of rows.entries()){
    const side=supplement.rows[k]
    eq([r.i,r.seat,r.terrain,r.offset,r.x],[i,k,map.terrain,opening.offsets[k],opening.positions[k]])
    eq([side.i,side.seat,side.link],[i,k,r.link])
    for(const {name,start} of extra)eq(side.trials[name].offset,r.offset[start])
    Object.assign(r.trials,side.trials)
    eq(Object.keys(r.trials),actions.map(t=>t.name))
  }
  return rows
}
export async function run(mode,limit=84){
  const follow=mode==='follow',verify=mode==='verify'||mode==='audit'
  assert.ok(verify||follow||mode==='run')
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=84)
  const input=setup(),plan=protocol(input),key=digest(plan),history=[]
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  const stopped=()=>!verify&&existsSync(join(root,'STOP'))
  async function wait(src,dir,label){
    while(!has(dir,label)){
      assert.ok(follow&&alive(src),'Resume upstream '+src+' for '+label)
      await sleep(5000)
      if(stopped())return false
    }
    return true
  }
  try{
    console.log(root)
    save(panel,'plan',input,true)
    save(extension,'plan',schedule(input),true)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M)
    mask=protectedView(M)
    let chain=key
    for(const [j,map] of input.maps.slice(0,limit).entries()){
      if(stopped())return
      const {i,seats}=map,dir=join(root,String(i)),src=join(panel,String(i))
      const closed=has(root,'done-'+j),check=closed||verify
      const model=train(history,+(map.config.mode==='city'))
      save(dir,'model',{key,chain,j,i,model},check)
      if(!await wait(panel,src,'opening'))return
      const opening=get(src,'opening')
      eq([opening.key,opening.j,opening.i],[plan.source,j,i])
      const refs=seats.map(k=>context(i,k)),pred=seats.map(k=>predict(model,opening.positions[k],terminal(refs[k].base,k)))
      const ticket={chain,model:digest(model),opening:digest(opening),pred}
      save(dir,'proposal',ticket,check)
      const live=seats.map(k=>{
        if(model.gate.player==='base')return null
        const play=runOne(M,mask,map,k,'auto',dir,digest(ticket),player(model),check,mode==='verify')
        return {y:terminal(play.one.data,k),link:play.link}
      })
      for(const f of [panel,extension])if(!await wait(f,f,'map-'+j))return
      const rows=read(plan,map,opening,j)
      const sample=rows.map((t,k)=>{
        eq([t.link,t.b],[refs[k].link,terminal(refs[k].base,k)])
        const a=assess(t,pred[k])
        eq(live[k]?.y??t.b,a.results.auto)
        return {...a,live:live[k]?.link??null,training:examples(t,pred[k])}
      })
      history.push(...sample)
      const page={chain,j,i,ticket:digest(ticket),source:digest(rows),sample,report:report(history)}
      save(root,'done-'+j,page,check)
      chain=digest(page)
      console.log(j+1,i,model.gate.player,model.gate.search,model.gate.stalled?'refit':'normal')
    }
    if(limit===input.maps.length){
      for(const f of [panel,extension])if(!await wait(f,f,'summary'))return
      const models=[0,1].map(k=>train(history,k))
      save(root,'models',models,verify)
      const summary={key,chain,models:digest(models),rows:history.length,
        reports:[report(history),...[0,1].map(k=>report(history.filter(t=>t.city===k)))]}
      save(root,'summary',summary,verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??84))
