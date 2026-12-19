import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {history,sample} from './mistvale-evolution-truce-next-audit.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {options} from './mistvale-evolution-sequence-hard-games.mjs'
import {muster} from './mistvale-evolution-muster-policy.mjs'
import {restore} from './mistvale-evolution-rally-field-origin.mjs'
export {options}
export const home=join(root,'training/mistvale/evolution/ledger-hard')
export const previous='3cd21a592833feb96d4e1fdce6680cc262038c0490581ae66c123800d0f317cb'
const picks={'1-53':'muster','4-65':'maneuver-fixed-spear','1-20':'muster','1-119':'muster','2-103':'muster'}
export const source=digest(picks)
const revision=version([import.meta.url,...['truce-next-audit','muster-policy','muster-field',
  'sentry-hard-games','rally-field-origin','maneuver-policy','rendezvous-play'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export function sources(){
  const prior=load(previous)
  assert.equal(prior.training.after,1019)
  assert.deepEqual(prior.remaining.toSorted(),Object.keys(picks).sort())
  const {all,jobs}=history(),roots={}
  for(const [id,mode]of Object.entries(picks)){
    const a=all.find(t=>t.id===id&&t.mode===mode)
    const job=jobs.find(t=>t.id===id)
    const {data,link,log}=sample(a)
    assert.equal(a.seat,job.proof.row.seat)
    assert.equal(job.base.terrain,data.terrain)
    assert.equal(job.base.combat,data.combat)
    const controller={kind:'muster'}
    if(mode!=='muster'){
      const start=data.trace.slice(0,log[0].cut).findLast(t=>t[0]===a.seat)[1]
      Object.assign(controller,{kind:'fixed',start,stop:start+4,mode:'spear'})
    }
    roots[id]={job,data,link,controller,actual:outcome(data,a.seat),archive:a.file}
  }
  return {roots}
}
export function parent(M,ctx,model,controller){
  return controller.kind==='muster'?muster(M,ctx):restore(M,ctx,controller,model)
}
export function campaign(play,proposals,code,opts){
  const {roots}=sources()
  const db=design(roots,proposals,{previous,source,revision,code})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,play,opts)
}
