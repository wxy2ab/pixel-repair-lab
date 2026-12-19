import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sealed} from './mistvale-evolution-sequence-hard-index.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {replay} from './mistvale-evolution-crossfire-hard-source.mjs'
import {home,previous,local,windowKey} from './mistvale-evolution-concert-hard-games.mjs'
const revision=version([import.meta.url,...['concert-hard-games','concert-hard-search','concert-hard-policy',
 'concert-hard-reserve','concert-hard-wind','concert-hard-early','sequence-hard-index','crossfire-hard-source']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function audit(verify=false){
  const prior=load(previous)
  assert.equal(prior.training.after,1017)
  assert.equal(prior.attempts.length,95)
  const {plan:stage,rows:tree,data}=local()
  const {games,receipts}=sealed(keys)
  const plan={revision,previous,windowKey,receipts}
  const key=digest(plan),dir=join(home,'review',key)
  write(dir,'plan',plan,verify)
  const rows=[]
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const {source,row,sample,job}of games){
      const {id,arm,actual,link,spec}=row,{result,trace}=sample.data
      assert.ok(prior.remaining.includes(id))
      let prefix
      if(spec.ranks){
        const {moves,buff,leaves}=tree[spec.pick],leaf=leaves[spec.branch]
        assert.equal(leaf.hp,0)
        const line=[...moves,buff,...leaf.line]
        assert.deepEqual(trace.slice(0,stage.cut),data.trace.slice(0,stage.cut))
        assert.deepEqual(trace.slice(stage.cut,stage.cut+line.length).map(t=>t[2]),line)
        prefix={n:stage.cut,choice:[spec.pick,spec.branch],commands:line.length,localRemaining:leaf.hp}
      }
      const tags=sample.log.filter(t=>t.round>=24)
      const count=reason=>tags.filter(t=>t.reason===reason).length
      const item={id,arm,source,link,prefix:prefix??null,survived:actual.survived,rank:actual.rank,
        win:actual.result.win,result,actions:row.counts,funded:count('funds'),recruits:count('reinforce'),
        shot:count('volley')+count('counter'),traceHash:actual.result.hash}
      if(arm==='concert-first0'||arm==='wind-3'||arm==='early-0'||item.win){
        if(!verify)write(dir,arm,replay(M,{job,...sample}),false)
        const audit=read(join(dir,arm+'.json'))
        assert.equal(audit.link,link)
        assert.deepEqual(audit.result,result)
        item.hits=audit.hits.filter(t=>t.unit==='leader'&&t.actor===audit.seat).map(t=>[t.round,t.id,t.target,t.hp,t.after])
        item.audit=digest(audit)
        if(prefix)assert.ok(item.hits.some(t=>t[0]===24&&t[4]===0))
      }
      rows.push(item)
    }
  }finally{undo()}
  const report={key,previous,n:rows.length,hash:digest(rows),checked:rows.filter(t=>t.prefix).length,
    distinct:new Set(rows.map(t=>t.traceHash)).size,wins:rows.filter(t=>t.win).map(t=>t.arm)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',report,verify)
  console.log(JSON.stringify(report))
  return {dir,rows,report}
}
export const keys=[
  "df6dc7ec84511f09cc33d928f937c9e2d7f5fd87be8f48a72ea1ed2a317eb012",
  "4c7671716d8f0c8f498d3431d4bc1fea7f3a11ee9b8be1821ca95a8f1a3c4da0",
  "037ac5ae936dcb21ac3384e8fb004bd64e314d8071680cba57d671b577ffb780",
  "535260bc0d1ecb779ab4e70edfe4915fc981bb89f12c18699a206844ec02fb64"
]
if(import.meta.main)audit(process.argv.includes('--verify'))
