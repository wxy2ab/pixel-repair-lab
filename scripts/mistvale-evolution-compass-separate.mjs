// Rebuild training heads BEFORE program selection. Keep independent
// immutable decisions beside the existing producer, with no changes
// to the live executable or to any old hash chain.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {stagePath,read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {windowLength} from './mistvale-evolution-fit.mjs'
import {guardedFit} from './mistvale-evolution-transfer.mjs'
import {learnProgram} from './mistvale-evolution-strategy.mjs'

const base=join(root,'training/mistvale/evolution'),river=join(base,'river')
const revision=version([import.meta.url,'train-mistvale-evolution.mjs',...['strategy','fit','support',
  'transfer','jobs','adapt'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(base,'compass','separated',revision)
export function compose(champion,fitted,strategy,patch=null){
  const fit=structuredClone(fitted)
  const stage=fit.stage
  assert.ok(stage>champion.stage)
  assert.deepEqual(fit.program,champion.program)
  const accepted=!!strategy.accept&&!patch
  const programOnly={...structuredClone(champion),stage,program:structuredClone(strategy.program)}
  const combined={...structuredClone(fit),program:structuredClone(strategy.program)}
  const submitted=patch?{...structuredClone(champion),...structuredClone(patch),stage}:
    structuredClone(accepted?combined:fit)
  return {fit,programOnly,combined,submitted,accepted}
}
export function distinguish(actual,stored){
  const pure=digest(actual.fit),observed=digest(stored.model)
  if(pure===observed)return 'intact'
  assert.ok(actual.accepted&&observed===digest(actual.combined),'Unexplained fitted model mismatch')
  return 'includes-program'
}
function source(k,name){return read(join(stagePath(river,k),name+'.json'))}
function checked(k,name,hash){
  const v=source(k,name)
  assert.equal(digest(v),hash)
  return v
}
export function reconstruct(k,verify=false){
  const n=read(join(river,'status.json')).history.length
  assert.ok(Number.isInteger(k)&&k>=windowLength&&k<=n)
  const summary=source(k,'summary'),prior=source(k-1,'summary')
  assert.equal(summary.stage,k)
  assert.equal(prior.stage,k-1)
  const incumbent=prior.champion
  const champion=incumbent?checked(incumbent,'model',source(incumbent,'summary').hashes.model):
    read(join(river,'config.json')).baseline
  assert.equal(champion.stage,incumbent)
  const batch=[],hashes=[]
  let programs
  for(let j=k-windowLength+1;j<=k;j++){
    const ref=source(j,'summary'),data=packed(join(stagePath(river,j),'examples.json.gz'))
    assert.equal(digest(data),ref.hashes.data)
    hashes.push({stage:j,hash:ref.hashes.data})
    batch.push(data.player)
    if(j===k)programs=data.programs
  }
  const profile=summary.diagnosis.profile
  const before=digest(champion)
  const fitted=guardedFit(k,batch,champion,profile)
  const strategy=learnProgram(programs,champion.program??null,profile==='strict')
  assert.equal(digest(strategy),digest(summary.strategy))
  assert.equal(digest(fitted.stats),digest(summary.training))
  const patch=summary.experiment?.selected?summary.experiment.patch:null
  const actual=compose(champion,fitted.model,strategy,patch)
  assert.equal(digest(champion),before)
  assert.equal(actual.accepted,summary.programAccepted)
  checked(k,'model',summary.hashes.model)
  assert.equal(digest(actual.submitted),summary.hashes.model)
  const recorded=checked(k,'fit',summary.hashes.fit)
  assert.equal(digest(recorded.program),digest(strategy.program))
  const status=distinguish(actual,recorded)
  const info={revision,k,profile,hashes,source:digest(summary),incumbent,champion:before,
    submitted:summary.hashes.model,oldFit:summary.hashes.fit,status,accepted:actual.accepted,
    clean:digest(actual.fit),combined:digest(actual.combined),programOnly:digest(actual.programOnly)}
  const path=join(dir,String(k)),sealed=verify||existsSync(join(path,'summary.json'))
  for(const name of ['fit','combined','programOnly','submitted'])write(path,name,actual[name],sealed)
  write(path,'summary',info,sealed)
  console.log(JSON.stringify({dir,k,status,accepted:info.accepted,fit:info.clean,submitted:info.submitted}))
  return info
}
// Never fit an incomplete or uncommitted period. A contiguous future
// range can be monitored independently of the training process.
export async function follow(start,last,verify=false){
  assert.ok(Number.isInteger(start)&&Number.isInteger(last)&&start>=windowLength&&last>=start&&last-start<64)
  const begin=Date.now()
  for(let k=start;k<=last;k++){
    for(;;){
      const status=read(join(river,'status.json'))
      if(status.history.length>=k)break
      assert.ok(!verify&&Date.now()-begin<86400000&&
        !['paused','error'].includes(status.phase)&&existsSync(join(river,'trainer.pid')),'Stage not committed')
      await delay(60000)
    }
    reconstruct(k,verify)
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{start:{type:'string'},through:{type:'string'},verify:{type:'boolean'}}})
  const start=Number(v.start??22)
  await follow(start,Number(v.through??start),v.verify)
}
