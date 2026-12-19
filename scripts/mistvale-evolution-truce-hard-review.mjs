// Training-only post hoc analysis. Combat counts are measured in global
// rounds, on the archived commands. The decision driver never reads this.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {walk} from './mistvale-evolution-sequence-windows.mjs'
import {home,previous} from './mistvale-evolution-truce-hard-games.mjs'
import {sealed} from './mistvale-evolution-truce-hard-seal.mjs'
import {observe,aggregate} from './mistvale-evolution-truce-hard-exchange.mjs'
export const groups={
  "return": "69a15d77e432f8338ee8427af0e2ac580b889e657928c026caba3cfcb3ad57d6",
  "wait": "bea3cc5a4bf3112ba7ee9e26fc8f564d9d9951b7b6ae6b384526d2f7955de9ef",
  "scout": "5b0a72cabbaceec713ff75001ef236aaa4cfc2fd7b71d6404cc21ed3e3af5a50",
  "tide": "8df71a833505df1e1f1414c2d7775b86b290adddc16bd2ed1def1d4e8a63b1eb",
  "edge": "f1d9a63ca00af5ccfca11e5f07247b2d1ab69966776720301425ecdaa9995a39",
  "strike": "d887d672fff278732d66b52cbf3aaca0f13c54518189f33f37d76335ad09078d"
}
const revision=version([import.meta.url,...['truce-hard-seal','truce-hard-exchange','sequence-windows',
  'sequence-volley','truce-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const sampleArms=['original','return-0','return-3','return-4','wait-0','wait-3','wait-8',
  'scout-5','tide-3','edge-1','strike-0','strike-1','strike-2']
function leaf(M,job,data){
  const g=open(job.proof.row.config)
  try{
    const mark=data.events.find(q=>q.reason==='opening')
    for(const [k,r,a]of data.trace.slice(0,mark.offset)){
      assert.deepEqual([k,r],[g.side,g.s.round]);assert.ok(g.act(a))
    }
    const w=walk(M,g,mark.target,false,25)
    assert.equal(w.leaves.length,6)
    return {offset:mark.offset,...w}
  }finally{g.dispose()}
}
export function run({verify=false,replay=false}={}){
  const {games,receipts,roots}=sealed(Object.values(groups))
  const baseline=roots['1-125'],{job}=baseline
  const plan={previous,revision,groups,receipts,baseline:baseline.link}
  const key=digest(plan),dir=join(home,'review',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),release=installKnownForts(M)
  const list=[{arm:'original',data:baseline.data,log:[]},...games.map(({row,sample})=>({
    arm:row.arm,split:row.split?.offset??null,rank:row.actual.rank,data:sample.data,log:sample.log}))]
  const find=name=>list.find(t=>t.arm===name).data
  const rows=[]
  try{
    const p=find('tide-3')
    const tree=leaf(M,job,p)
    write(dir,'windows',tree,verify)
    assert.deepEqual(find('return-4').trace,find('return-5').trace)
    for(const {arm,data,split,rank,log}of list){
      const {trace,result,hash}=data
      const out={arm,hash,rank,split,result,actions:log.length,counts:{}}
      for(const q of log)out.counts[q.reason]=(out.counts[q.reason]??0)+1
      if(arm.startsWith('strike-')){
        assert.deepEqual(trace.slice(0,tree.offset),p.trace.slice(0,tree.offset))
        const w=tree.leaves.find(w=>!w.hp&&w.line.every((a,i)=>digest(a)===digest(trace[tree.offset+i][2])))
        assert.ok(w)
        out.order=w.ranks
      }
      if(sampleArms.includes(arm)||result.winner===job.proof.row.seat){
        const ann=verify&&!replay?read(join(dir,arm+'.json')):observe(M,job,data)
        assert.equal(ann.hash,hash);assert.deepEqual(ann.result,result)
        write(dir,arm,ann,verify)
        out.annotation=digest(ann)
        out.exchange=aggregate(ann.rows,21,30)
        out.attacks=ann.leaders.filter(q=>q.unit==='leader').map(q=>[q.r,q.k,q.to,q.id,q.hp,q.after])
      }
      rows.push(out)
    }
    const tests=rows.slice(1)
    const summary={key,hash:digest(rows),windows:digest(tree),n:tests.length,
      distinct:new Set(tests.map(t=>t.hash)).size,wins:tests.filter(t=>t.result.winner===job.proof.row.seat).map(t=>t.arm)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    return {summary,rows}
  }finally{release()}
}
if(import.meta.main)run({verify:process.argv.includes('--verify'),replay:process.argv.includes('--replay')})
