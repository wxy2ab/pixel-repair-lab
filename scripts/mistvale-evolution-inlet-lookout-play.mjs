// New unassisted execution. Only a previously played reference, public
// rules and the published models are used until the search has stopped.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {family,orders} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup} from './mistvale-evolution-inlet-lookout-flow.mjs'
import {root as trained} from './mistvale-evolution-inlet-lookout-fit.mjs'
import {root as comparison} from './mistvale-evolution-inlet-lookout-compare.mjs'
import {stream} from './mistvale-evolution-inlet-lookout-native.mjs'
import {online} from './mistvale-evolution-inlet-lookout-search.mjs'
import {reserve} from './mistvale-evolution-inlet-lookout-reserve.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-play.mjs')])
export const root=join(home,'lookout-play',revision)
const eq=assert.deepEqual
export function optimize(M,mask,map,group,seat,config,base,old,model){
  const c=scene(map.config,seat),order=orders(old.groups[family(c)],c,base)
  const traces={}
  const trial=reserve({c,base,order,model},k=>{
    const driver=actor(group,k,config),events=traces[k]=[]
    function* record(){
      for(const e of stream(M,mask,map,seat,driver)){
        events.push(e)
        yield e
      }
    }
    return online(record())
  })
  return {traces,trial}
}
export function run(mode){
  assert.ok(['run','verify','rerun'].includes(mode))
  const verify=mode!=='run',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {p,old}=setup(),model=get(trained,'model')
    const src=join(home,'variety',p.variety),config=get(src,'plan').config
    const spec={revision,split:'search',parent:digest(p),model:digest(model),old:digest(old),
      diagnostic:[[7683,1],[8642,0],[8669,2]]}
    console.log(root)
    eq([p.split,get(trained,'release').model],['search',digest(model)])
    save(root,'plan',spec,verify)
    const M=native(),out=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [i,seat] of spec.diagnostic){
      if(!verify&&existsSync(join(root,'STOP')))return
      const dir=join(src,String(i)),plan=get(dir,'plan'),{map,group}=plan,key=digest(plan)
      const j=p.ids.findIndex(t=>t[0]===i),b=Math.floor(j/6),name=i+'-'+seat
      eq([key,p.ids[j],plan.split],[get(src,'map-'+(j+1)).key,[i,map.terrain],'search'])
      const base=terminal(verified(dir,key,map,null,'base').one.data,seat)
      const file=join(root,name+'.json.gz')
      if(!existsSync(file))assert.ok(!verify)
      if(!existsSync(file)||mode==='rerun'){
        const run=optimize(M,mask,map,group,seat,config,base,old,model)
        if(!verify)compress(file,run)
        eq(digest(packed(file)),digest(run))
      }
      const {trial,traces}=packed(file),rows=get(comparison,'rows-'+b)
      eq(digest(rows),get(comparison,'closed-'+b).rows)
      const ref=rows.find(t=>t.i===i&&t.seat===seat)
      eq([trial.best,trial.spent,digest(trial.log)],[ref.calls.reserve.best,ref.calls.reserve.spent,ref.calls.reserve.hash])
      let paid=0
      const wins=[]
      for(const [k,events] of Object.entries(traces)){
        const {one,link}=verified(dir,key,map,seat,k),d=one.data
        eq(events.map(t=>t.command),d.trace.slice(0,events.length))
        eq(events.filter(e=>e.y).map(t=>t.y),events.length===d.trace.length?[terminal(d,seat)]:[])
        if(trial.best.includes(k))wins.push({k,link,y:events.at(-1).y})
        paid+=events.length
      }
      eq([paid,wins.length],[trial.spent,trial.best.length])
      const receipt={i,seat,base,paid,pause:trial.log.find(e=>e.event==='pause')??null,
        fixed:ref.calls.fixed.best,wins,hash:digest({trial,traces})}
      console.log(JSON.stringify(receipt))
      out.push(receipt)
      save(root,name,receipt,verify)
    }
    save(root,'summary',{key:digest(spec),out},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
