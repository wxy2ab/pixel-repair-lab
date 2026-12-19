// Check a proposed player against complete strategic menus before allowing
// the new strategy to displace the incumbent. Never train from arena labels.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {empty} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {fit,windowLength} from './mistvale-evolution-fit.mjs'
import {assessSupport,fitSupport} from './mistvale-evolution-support.mjs'
import {history} from './mistvale-evolution-pilot.mjs'
import {samples} from './train-mistvale-evolution.mjs'

export function guardedFit(stage,batches,champion=empty(),profile='balanced'){
  const fitted=fit(stage,batches,champion,profile)
  const proposed=fitted.model
  const head=proposed.heads.strategy
  const menus=batches.flat().filter(r=>r.rooted&&r.kind==='strategy'&&r.naturalIndex===0)
  const original=head?assessSupport(menus,proposed):null
  const {model,stats}=menus.length?fitSupport(menus,stage):
    {model:empty(),stats:{accepted:false,validation:null,reason:'no-menus'}}
  const accepted=stats.accepted&&!champion.heads.strategy
  const heads={...proposed.heads}
  // A switch relative to V13.12 is not proof of an improvement over an
  // already changed champion. Its incumbent strategy survives that case.
  if(accepted)heads.strategy=model.heads.strategy
  else if(champion.heads.strategy)heads.strategy=champion.heads.strategy
  else delete heads.strategy
  const player={...proposed,heads}
  if(accepted)player.strategyLimit=1
  return {...fitted,model:player,stats:{...fitted.stats,strategy:{
    ...fitted.stats.strategy,proposedHead:head??null,original,menu:stats,
    updated:accepted,family:accepted?'single-edit':null,selected:accepted?heads.strategy.margin:null,
    decision:champion.heads.strategy?'incumbent':stats.reason}}}
}

// Refit a frozen stage. Reconstruct its active training window only. The
// final development benchmark and even the original arena are out of scope.
export function refit(name,stage,verify=false){
  assert.match(name,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/)
  assert.ok(Number.isSafeInteger(stage)&&stage>0)
  const dir=join(root,'training/mistvale/evolution',name),config=read(join(dir,'config.json'))
  const batches=[],ids=[]
  for(let i=Math.max(config.warm?-4:1,stage-windowLength+1);i<=stage;i++){
    if(i<=0){
      batches.push(samples(history(i+5)).player)
      ids.push('main/'+(i+5))
    }else{
      const data=packed(join(stagePath(dir,i),'examples.json.gz'))
      const path=join(stagePath(dir,i),'summary.json')
      if(existsSync(path))assert.equal(digest(data),read(path).hashes.data)
      batches.push(data.player)
      ids.push(name+'/'+i)
    }
  }
  const location=stagePath(dir,stage),{diagnosis}=read(join(location,'plan.json'))
  const previous=stage>1?read(join(stagePath(dir,stage-1),'summary.json')).champion:0
  const champion=previous?read(join(stagePath(dir,previous),'model.json')):config.baseline
  const result=guardedFit(stage,batches,champion,diagnosis.profile)
  const expected=fit(stage,batches,champion,diagnosis.profile)
  const candidate=read(join(location,'model.json'))
  assert.equal(digest(candidate.heads),digest(expected.model.heads),'Archived fit differs')
  const model={...candidate,heads:result.model.heads}
  if(result.model.strategyLimit!==undefined)model.strategyLimit=result.model.strategyLimit
  const output=join(root,'training/mistvale/evolution/transfer',name,'stage-'+String(stage).padStart(6,'0'))
  const summary={ids,examples:result.examples,profile:diagnosis.profile,stats:result.stats,
    hashes:{model:digest(model),proposed:digest(candidate),champion:digest(champion),data:digest(batches),
      source:version(['mistvale-evolution-fit.mjs','mistvale-evolution-support.mjs','mistvale-evolution-transfer.mjs'])}}
  for(const [file,obj] of [['summary.json',summary],['model.json',model]]){
    const path=join(output,file)
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(obj),'Changed '+path)
    else save(path,obj)
  }
  return {model,summary,output}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{name:{type:'string'},stage:{type:'string'},verify:{type:'boolean'}}})
  const {model,summary,output}=refit(v.name??'river',Number(v.stage??1),v.verify)
  const {original,menu,decision}=summary.stats.strategy
  console.log({output,heads:Object.keys(model.heads),original,validation:menu.validation,decision})
}
