// Pool ONLY the common staged policy with the same frozen reference.
// The two learned gates are different interventions, each on one panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-circuit-control.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'

const revision=version([import.meta.url,'mistvale-evolution-campaign-stats.mjs'])
const panels=['maneuver-arena','council-arena/candidate/a1ebc5bd5657cb0cd987c31b3643fa67d889e2292fdaadd8415146ac7b4345ef','circuit-arena/candidate/3b398853d8014ce2087313f47700a898f6df0a1d81833a4708fc6383eae2ba3d']
export function assess(verify=false){
  const root=join(home,'..'),list=[],links=[],seen=new Set()
  const intent=frozen().seal
  let opponent
  for(const [j,path] of panels.entries()){
    const folder=join(root,path),source=join(root,path.split('/')[0])
    const model=read(join(source,'model.json')),shared=digest(model.shared)
    opponent??=shared
    assert.equal(opponent,shared)
    const rows=read(join(folder,'rows.json')),summary=read(join(folder,'summary.json'))
    assert.equal(rows.length,216)
    assert.equal(summary.hash,digest(rows))
    const manifest=read(join(source,'manifest.json'))
    if(!j)assert.deepEqual(manifest.candidate,{name:'both',model:intent})
    else{
      const plan=read(join(folder,'plan.json'))
      assert.equal(plan.manifest,digest(manifest))
      const reference=read(join(source,'reference',plan.reference,'plan.json'))
      assert.equal(digest(reference),plan.reference)
      assert.deepEqual(reference.model,intent)
      assert.equal(reference.manifest,plan.manifest)
    }
    for(const index of [33+2*j,34+2*j]){
      const p=read(join(source,'dev-'+index,'shared','plan.json'))
      assert.deepEqual([p.index,p.split,p.stream,p.opponent],[index,'dev',0,opponent])
    }
    const maps=new Set(rows.map(r=>r.terrain))
    assert.equal(maps.size,72)
    for(const t of maps){
      assert.ok(!seen.has(t),'Repeated terrain')
      seen.add(t)
    }
    for(const {i,seat,terrain,players,rule,results} of rows){
      const {shared,staged,intent}=results
      list.push({i,seat,players,terrain,rule,results:{shared,staged:j?staged:intent}})
    }
    links.push({path,hash:digest(summary)})
  }
  const stats=rs=>report(rs,['shared','staged'])
  const summary={revision,links,opponent,intent,hash:digest(list),full:stats(list),
    leaders:stats(list.filter(t=>t.rule==='leaders')),eliminate:stats(list.filter(t=>t.rule==='eliminate'))}
  const dir=join(home,'series',digest(summary))
  write(dir,'rows',list,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,all:summary.full.all,byPlayers:Object.values(summary.full.byPlayers)
    .map(t=>[t.games,t.arms.shared.wins,t.arms.staged.wins,t.pairs.stagedVsShared.ci95PP])}))
  return summary
}
if(import.meta.main)assess(process.argv.includes('--verify'))
