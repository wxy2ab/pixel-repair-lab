// Prespecified, paired interventions on archived training maps. Never use
// development results for fitting or add outcomes from an acceptance panel.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {lock,runDir} from './train-mistvale-v13-auto.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {stagePath,read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {history} from './mistvale-evolution-pilot.mjs'
import {archived,batch,environment,root,version} from './mistvale-evolution-jobs.mjs'

function models(arm){
  const weights=read(join(root,'training/mistvale/evolution/warmup/model.json'))
  if(arm==='wind')return [{...empty(),stage:1,program:{wind:2,horn:1,armor:1,force:6,commit:85}}]
  assert.equal(arm,'heads')
  return ['strategy','assist'].map(kind=>({...weights,heads:{[kind]:weights.heads[kind]}}))
}
export async function controls({arm,threads=3,verify=false}){
  const candidates=models(arm)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  const dir=join(root,'training/mistvale/evolution','control-'+arm),unlock=lock(dir)
  try{
    const original=digest([environment(true),version([archived('mistvale-evolution-controls')])])
    const config=join(dir,'config.json')
    const legacy=existsSync(config)&&read(config).source===original
    if(legacy)verify=true
    const source=legacy?original:digest([environment(),version(['mistvale-evolution-controls.mjs'])])
    const record=(name,data)=>{
      const path=join(dir,name)
      if(verify||existsSync(path))assert.deepEqual(read(path),data,'Changed '+path)
      else save(path,data)
    }
    const stages=arm==='wind'?[1,2,3,4]:[5]
    record('config.json',{source,stages,arm,candidates})
    const pairs=candidates.map(()=>[])
    for(const stage of stages){
      const stageFile=(k,name)=>join(stagePath(runDir('main'),k),name)
      const previous=stage===1?empty():read(stageFile(stage-1,'model.json'))
      assert.equal(read(stageFile(stage,'summary.json')).champion,0)
      const pool={champion:empty(),previous}
      const rows=history(stage).filter(({config:c})=>arm!=='wind'||c.townLimits?.actions&&c.victory==='leaders')
      const tasks=rows.flatMap(({i,config,seat,rival})=>candidates.map((weights,j)=>({
        type:'play',job:{i,config,seat,rival},weights,file:join(dir,'play',[stage,i,j].join('-')+'.json.gz')
      })))
      const played=await batch({tasks,source,pool,threads,verify,progress:(done,total)=>{
        if(!verify&&(done===total||done%4===0)){
          save(join(dir,'status.json'),{stage,done,total})
          console.log(arm,stage,done+'/'+total)
        }
      }})
      for(const [i,r] of rows.entries())for(const [j,group] of pairs.entries()){
        const trial=played[i*candidates.length+j]
        assert.equal(trial.terrain,r.terrain)
        const own=trial.trace.filter(([k])=>k===r.seat).map(([,round,a])=>[round,a])
        const items=orders=>Object.fromEntries(['tailwind','skyhorn','cloak','elixir'].map(item=>
          [item,orders.filter(([,a])=>a.item===item).length]))
        group.push({seed:trial.seed,stage,i:r.i,seat:r.seat,sides:r.config.sides,
          base:r.root,candidate:trial.outcome,items:[items(r.original),items(own)]})
      }
    }
    const results=pairs.map((group,i)=>({candidate:candidates[i],gate:evaluate(group),
      changed:group.filter(r=>r.base.hash!==r.candidate.hash).length,
      bySides:[2,3,4].map(sides=>evaluate(group.filter(r=>r.sides===sides))),pairs:group}))
    record('summary.json',results)
    return results
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{arm:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const result of await controls({...v,threads:Number(v.threads??3)}))console.log(result.gate)
}
