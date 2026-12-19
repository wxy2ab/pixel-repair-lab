// Fixed-cohort check. A duplicate trace alone does not prove a policy was
// inactive. Inspect each policy's actual orders before making that claim.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {rootOf,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {root,read} from './mistvale-evolution-inlet-pending-audit.mjs'

const key='de92197a5bac747be877d0c919fecae5c9607deb22519b65a5718d97ddb5ebde'
export function check(){
  const {candidates}=read(key)
  const cases=candidates.filter(t=>t.evidence.level==='unchanged')
  const dir=rootOf('prospect-replica'),spec=get(dir,'plan')
  assert.equal(spec.split,'search')
  const rows=cases.map(({i,seat,map,base,attempts,source})=>{
    assert.equal(source,'prospect-replica')
    const j=spec.jobs.findIndex(t=>t[0]===i),p=get(dir,'map-'+(j+1))
    const folder=join(dir,''+i),plan=get(folder,'plan'),data=get(folder,'rows')
    assert.deepEqual([plan.map,plan.split,digest(plan),digest(data),p.j],[map,'search',p.key,p.hash,j])
    const row=data.find(r=>r.seat===seat),labels=Object.keys(row.links)
    assert.equal(labels.length,attempts)
    let lastTurn=0
    const evidence=labels.map(label=>{
      const {link,one}=verified(folder,p.key,map,label==='base'?null:seat,label)
      verifyTrace(one.data)
      assert.deepEqual([link,terminal(one.data,seat),one.data.hash],[row.links[label],row.results[label],base.hash])
      if(label==='base'){
        lastTurn=one.data.trace.findLast(([s])=>s===seat)[1]
        assert.equal(link,base.link)
      }else assert.deepEqual([row.first[label],one.orders[seat]],[null,[]])
      return {label,link,orders:one.orders[seat].length}
    })
    return {i,seat,hash:base.hash,lastTurn,evidence}
  })
  return {key,rows,nonBase:rows.reduce((n,r)=>n+r.evidence.length-1,0),minLastTurn:Math.min(...rows.map(t=>t.lastTurn))}
}
if(import.meta.main){
  const [flag,...args]=process.argv.slice(2)
  assert.ok(!args.length&&(!flag||flag==='--verify'))
  const result=check()
  save(join(root,key),'unchanged-receipts',result,!!flag)
  console.log(JSON.stringify({seats:result.rows.length,nonBase:result.nonBase,minLastTurn:result.minLastTurn,hash:digest(result)}))
}
