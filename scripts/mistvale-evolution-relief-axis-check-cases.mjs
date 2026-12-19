// Retrospective only. Inspect the originally proposed landing immediately
// before the first divergence and record the next few own orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {setup,load} from './mistvale-evolution-relief-axis-check.mjs'

const revision=version([import.meta.url,'mistvale-evolution-relief-axis-check.mjs'])
function sample(M,proof,data,change){
  const {config,seat}=proof.row,g=open(config),orders=[]
  const {offset,round}=change,original=change.old.action
  assert.equal(original.kind,'move')
  let orphan=false
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [j,[actor,r,action]] of data.trace.entries()){
      assert.equal(actor,g.side)
      assert.equal(r,g.s.round)
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){g.remnantTurns[actor]++;orphan=true}
      if(j>=offset){
        if(actor!==seat||r!==round||orders.length>=8)break
        const before=M.v4Visible(g.view()),unit=before.units.find(t=>t.id===action.id)
        const hp=()=>g.s.units.find(t=>t.id===action.target)?.hp??0
        const target=action.kind==='attack'?hp():null
        const known=M.explored(before,original)
        const legal=action.kind==='move'?M.moves(g.view(),action.id,false).find(p=>
          p.x===action.x&&p.y===action.y&&!p.z):null
        if(action.kind==='move')assert.ok(legal)
        const step={offset:j,action,type:unit?.type??null,known,
          pathVisible:legal?legal.path.every(p=>M.explored(before,p)):null}
        assert.ok(g.act(action))
        if(target!==null)step.damage={target:action.target,before:target,after:hp()}
        orders.push(step)
      }else assert.ok(g.act(action))
      if(actor!==g.side||action.kind==='end')orphan=false
    }
    return orders
  }finally{g.dispose()}
}
export function run(verify=false){
  const db=setup(),meta=read(join(db.dir,'summary.json')),index=read(join(db.dir,'index.json'))
  assert.equal(meta.key,db.key)
  assert.equal(meta.hash,digest(index))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const cases=meta.changes.map(({id,k})=>{
      const {job}=db.jobs.find(t=>t.id===id)
      const {proof}=db.getSource(job)
      const {report,game}=load(db,id,k)
      assert.equal(digest(report),index.find(t=>t.id===id&&t.k===k).hash)
      const original=packed(join(k==='budget'?db.base:db.folder,k,id.replace('/','-')+'.json.gz'))
      assert.equal(original.link,digest([original.request,original.game]))
      assert.equal(original.link,report.source)
      const prior=sample(M,proof,original.game.data,report.change),next=sample(M,proof,game.data,report.change)
      assert.equal(prior[0].known,next[0].known)
      assert.deepEqual(prior[0].action,report.change.old.action)
      if(report.change.now.action)assert.deepEqual(next[0].action,report.change.now.action)
      return {id,k,round:report.change.round,prior,next}
    })
    const plan={revision,source:digest(meta)},key=digest(plan)
    const dir=join(db.dir,'cases',key)
    write(dir,'plan',plan,verify)
    write(dir,'rows',cases,verify)
    write(dir,'summary',{key,hash:digest(cases)},verify)
    console.log(JSON.stringify({key,first:cases.map(t=>[t.id,t.k,t.prior[0].known,t.prior[0].pathVisible,t.next[0].pathVisible])}))
  }finally{undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
