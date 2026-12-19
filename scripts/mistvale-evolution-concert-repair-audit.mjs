// Reconstruct the precise support vote for the repeatedly fitted single
// strategy head. These are sampled menus, not actual complete-game labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {assessSupport,strategyMenu} from './mistvale-evolution-support.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-concert-repair-fit.mjs'
import {source,keyFit} from './mistvale-evolution-concert-repair-trial.mjs'
const revision=version([import.meta.url,...['support','concert-repair-fit','concert-repair-trial',
  'river-distinct'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function support(rows,samples,model){
  const xs=samples.filter(t=>t.kind==='strategy'&&t.rooted&&t.naturalIndex===0)
  const stats=assessSupport(xs,model),roots=new Map(rows.map(t=>[t.seed,t]))
  const observations=[]
  for(const [seed,menus] of Map.groupBy(xs,t=>t.seed)){
    const root=roots.get(seed)
    assert.ok(root&&seed<0x80000000)
    for(const [at,group] of Map.groupBy(menus.toSorted((a,b)=>a.at-b.at),t=>t.at)){
      assert.ok(group.every(t=>t.seat===root.seat))
      const options=strategyMenu(group[0].b)
      const chosen=M.v13AutoPick('strategy',options,model)
      if(!chosen)continue
      const row=group.find(t=>t.choice===chosen)
      observations.push({seed,stage:root.stage,i:root.i,rival:root.rival,at,chosen,win:root.win,
        measured:!!row,swing:row?.swing??null,edited:row?!!(Number(root.win)+row.swing):null})
      break
    }
  }
  const measured=observations.filter(t=>t.measured)
  assert.equal(measured.length,stats.observed)
  assert.equal(observations.length,stats.switches)
  assert.equal(measured.filter(t=>t.swing===1).length,stats.gained)
  assert.equal(measured.filter(t=>t.swing===-1).length,stats.lost)
  const rootWins=measured.filter(t=>t.win).length
  const split=xs=>({n:xs.length,original:xs.filter(t=>t.win).length,rescued:xs.filter(t=>t.swing===1).length,
    broken:xs.filter(t=>t.swing===-1).length})
  return {stats,rootWins,rootLosses:measured.length-rootWins,byRival:Object.fromEntries(
    [...Map.groupBy(measured,t=>t.rival)].map(([k,xs])=>[k,split(xs)])),observations}
}
function relay(){
  const dir=join(river,'..','relay')
  return ['45','6','7','8','123',...Array.from({length:27},(_,j)=>'river-'+(9+j))].map(group=>{
    const rec=(...p)=>read(join(dir,...p,'focus',group,'round-9.json'))
    const t=rec(),proof=rec('confirmed')
    assert.equal(t.group,group)
    assert.equal(proof.key,digest(t))
    assert.deepEqual(t.solved,proof.ids)
    return {group,key:proof.key,remaining:t.remaining,won:t.solved.length,improved:t.improved.length}
  })
}
export function audit(verify=false){
  const {plan,rows}=source(),samples=[],history=[]
  for(let stage=27;stage<=35;stage++){
    const dir=stagePath(river,stage),load=k=>read(join(dir,k+'.json'))
    const s=load('summary'),fit=load('fit'),model=load('model')
    assert.equal(digest(fit),s.hashes.fit)
    assert.equal(digest(model),s.hashes.model)
    if(stage<=34){
      const link=plan.links.find(t=>t.stage===stage)
      assert.equal(digest(s),link.commit)
      assert.equal(signature(fit.model),link.fit)
      if(stage>=29){
        const data=packed(join(dir,'examples.json.gz'))
        assert.equal(s.hashes.data,digest(data))
        samples.push(...data.player)
      }
    }
    history.push({stage,champion:s.champion,planner:s.planner.active,reason:s.reason,
      originalWins:s.originalWins,revisedWins:s.revisedWins,fit:signature(fit.model),submitted:signature(model)})
  }
  const original=support(rows,samples,plan.original)
  const replacement=support(rows,samples,plan.decision.model)
  const groups=relay()
  const result={revision,keyFit,history,groups,original,replacement}
  const key=digest(result),dir=join(home,'audit',key)
  write(dir,'summary',result,verify)
  return {dir,key,result}
}
if(import.meta.main){
  const {key,result:r}=audit(process.argv.includes('--verify'))
  console.log(key,r.groups.reduce((a,b)=>a+b.remaining,0))
  for(const k of ['original','replacement'])console.log(k,r[k].stats,r[k].byRival)
}
