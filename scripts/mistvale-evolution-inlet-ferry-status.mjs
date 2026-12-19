// Read-only. Do not expose partial transfer scores or any DEV trajectories.
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,home,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as vault} from './mistvale-evolution-inlet-ferry-vault.mjs'
import {root as proof} from './mistvale-evolution-inlet-ferry-proof.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as extra} from './mistvale-evolution-inlet-ferry-extension.mjs'
import {root as coach} from './mistvale-evolution-inlet-ferry-coach.mjs'
import {root as transfer,warm} from './mistvale-evolution-inlet-ferry-transfer.mjs'
import {root as seed} from './mistvale-evolution-inlet-ferry-seed-trial.mjs'
import {root as examples} from './mistvale-evolution-inlet-ferry-examples.mjs'
const audit=join(home,'ferry-audit',version(['mistvale-evolution-inlet-ferry-audit.mjs',
  ...sources('mistvale-evolution-inlet-ferry-coach.mjs')]))
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
function progress(dir,prefix='done'){
  let n=0
  while(exists(dir,prefix+'-'+n))n++
  const complete=exists(dir,'summary')
  return {n,complete,alive:alive(dir),stopped:existsSync(join(dir,'STOP')),dir}
}
export function status(){
  const tasks={panel:progress(panel,'map'),extension:progress(extra,'map'),coach:progress(coach),
    transfer:progress(transfer),seed:progress(seed),audit:progress(audit),examples:progress(examples)}
  return {scope:'SEARCH',maps:84,warm,archive:exists(vault,'summary')?get(vault,'summary'):null,
    proof:exists(proof,'summary')?get(proof,'summary').stats:null,tasks,
    training:tasks.transfer.n>=warm?get(transfer,'done-'+(warm-1)).fit:null,
    transfer:tasks.transfer.complete?get(transfer,'summary').transfer:null,
    seed:tasks.seed.complete?get(seed,'summary').transfer:null,
    audited:tasks.audit.complete?get(audit,'summary').total:null}
}
function print(s){
  console.log('Ferry 训练记录（SEARCH）')
  if(s.archive){
    const a=s.archive
    console.log('定向试验',a.count,'次，胜解覆盖从',a.before,'席增至',a.after,'席')
    for(const t of a.rescued){
      const {name,y}=t.keep[0]
      console.log(t.i,name,'第',y.rounds,'回合胜，损失',y.losses,'，去重后胜局',t.wins+'/'+t.unique)
    }
  }
  if(s.proof)console.log('引擎预算逐令复核通过',s.proof.length,'席')
  for(const [key,t] of Object.entries(s.tasks)){
    console.log(key,t.n+'/'+s.maps,t.complete?'完成':t.stopped?'已请求停止':t.alive?'运行中':'未运行')
  }
  console.log('前',s.warm,'张用于调试，后',s.maps-s.warm,'张单独统计。')
  if(s.training)console.log('调试数据',JSON.stringify(s.training))
  if(s.transfer)console.log('后续地图',JSON.stringify(s.transfer))
  if(s.seed)console.log('四个候选',JSON.stringify(s.seed))
}
if(import.meta.main){
  const s=status()
  if(process.argv.includes('--json'))console.log(JSON.stringify(s))
  else print(s)
}
