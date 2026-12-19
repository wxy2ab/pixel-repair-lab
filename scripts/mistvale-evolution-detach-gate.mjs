// Rebuild both models in chronological order before evaluating. Development
// results never enter this training-only gate. Reuse the whole-board paired
// bootstrap to compare equal numbers of completed attempts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {warm,report as results} from './mistvale-evolution-detach-cycle.mjs'
import {decision,update,alternatives} from './mistvale-evolution-detach-learning.mjs'
const revision=version([import.meta.url,'mistvale-evolution-detach-cycle.mjs','mistvale-evolution-detach-learning.mjs',
  'mistvale-evolution-campaign-stats.mjs'])
const home=join(root,'training/mistvale/evolution/detach')
const cycles=["22f85717143cf8ff4a90cac8fea3e8b994b4b20d24716a4727988392858a08b1","38bead868e8a5e4c6e4ca6299b7f454ea3933da71dbca62e4e3d5226582a1367"]
function extract(t){
  const {players,i,seat,results:r,pick}=t
  const search=alternatives(pick,r,players)
  assert.deepEqual(search,t.search)
  const attempt=method=>{
    const {used,win}=search[method]
    return {win,timeout:r[used.at(-1)].timeout,hash:digest(used.map(k=>r[k].hash))}
  }
  return {i,seat,players,results:{staged:r.staged,proposal:r[pick.primary],fixedLow:attempt('fixed'),
    fixedHigh:attempt('opposite'),search:attempt('learnedRetry')}}
}
export function evaluate(rows){
  const samples=rows.map(extract)
  const player=report(samples,['staged','proposal'])
  const search=report(samples,['fixedLow','fixedHigh','search'])
  const a=player.all.pairs.proposalVsStaged
  const b=search.all.pairs.searchVsFixedHigh,c=search.all.pairs.searchVsFixedLow
  const counts=results(rows)
  assert.equal(counts.search.learnedRetry.attempts,counts.search.opposite.attempts)
  assert.equal(counts.search.learnedRetry.attempts,counts.search.fixed.attempts)
  const candidate=a.ci95PP?.[0]>0?'proposal':'staged'
  const retry=b.ci95PP?.[0]>0&&c.ci95PP?.[0]>0?'search':
    counts.search.opposite.wins>=counts.search.fixed.wins?'fixedHigh':'fixedLow'
  return {counts,player,search,recommendation:{candidate,retry}}
}
export function run(verify=false){
  const initial=warm(),rows=[],receipts=[]
  let parent=digest(initial),memory=initial.model
  for(const key of cycles){
    const get=n=>read(join(home,'cycle',key,n+'.json'))
    const plan=get('plan'),meta=get('summary'),data=get('rows')
    assert.equal(digest(plan),key)
    assert.equal(meta.hash,digest(data))
    assert.equal(meta.key,key)
    assert.equal(plan.parentHash,parent)
    assert.deepEqual(get('initial'),memory)
    for(const j of [1,2,3]){
      const group=get(j+'/rows')
      const jobs=plan.boards.slice(6*(j-1),6*j).flat().map(t=>({...t,pick:decision(memory,t.players,t.cap)}))
      assert.deepEqual(get(j+'/decisions'),jobs)
      assert.equal(jobs.length,group.length)
      for(const [k,t] of group.entries())for(const field of Object.keys(jobs[k]))
        assert.deepEqual(t[field],jobs[k][field])
      assert.deepEqual(get(j+'/summary'),results(group))
      for(const all of Map.groupBy(group,t=>t.terrain).values()){
        assert.equal(all.length,all[0].players)
        memory=update(memory,all)
      }
      assert.deepEqual(get(j+'/model'),memory)
      rows.push(...group)
    }
    assert.deepEqual(rows.slice(-data.length),data)
    assert.equal(digest(memory),meta.model)
    assert.deepEqual(get('model'),memory)
    parent=digest(meta)
    receipts.push(parent)
  }
  assert.equal(new Set(rows.map(t=>t.terrain)).size,36)
  const plan={revision,cycles,receipts,comparison:'Single recommendations versus staged with volley. Retry after failure versus both one-retry orders. Training only.'}
  const key=digest(plan),dir=join(home,'gate',key),scores=evaluate(rows)
  const s={key,...scores,model:digest(memory)}
  write(dir,'plan',plan,verify)
  write(dir,'model',memory,verify)
  write(dir,'summary',s,verify)
  console.log(JSON.stringify({key,counts:s.counts,recommendation:s.recommendation,player:s.player.all.pairs,search:s.search.all.pairs}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
