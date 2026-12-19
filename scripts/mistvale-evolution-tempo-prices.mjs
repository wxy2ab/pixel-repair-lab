// Read real before/after balances on the public turn, including the
// price paid for a recruit, hall and hero. Quoted rank price is separate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup,original} from './mistvale-evolution-compass-games.mjs'
import {home} from './mistvale-evolution-tempo-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','../games/mistvale/engine.js',
  'mistvale-evolution-tempo-vault.mjs','mistvale-evolution-compass-games.mjs'])
const table='304ffa6058a2b22a47b8983244aa9eaa0ae3744236dbf17305d199687c2329f5'
const plans={"8":"e8c06e1393857a297d19ad9aef144b1a81e68c31847f10f88242ae92c373c6d1","9":"9e5ee66dc2609f92db2505386f13e2b2bbdc45a6f9e2ee73b80768f51bf19441","12":"b48abc291bf56058c896a5ee28bfd8feeb22e699dbec20356ca0333f98152560"}
function ledger(proof,data,score){
  const {seat,config}=proof.row,g=open(config),lines=[]
  try{
    assert.equal(traceHash(data.trace),score.hash)
    assert.deepEqual(terminal(data,seat),score)
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(r>8)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      const before=g.s.gold[0],stock={...g.s.eco?.stocks[0]}
      g.act(a)
      if(k!==seat||r<5||!['recruit','economy','hireHero'].includes(a.kind))continue
      assert.equal(g.side,seat)
      const after=g.s.gold[0]
      const materials=Object.fromEntries(Object.entries(stock).map(([k,v])=>[k,v-g.s.eco.stocks[0][k]]).filter(([,v])=>v!==0))
      lines.push({offset,r,a,before,after,paid:before-after,materials})
    }
  }finally{g.dispose()}
  return lines
}
export function run(verify=false){
  const vault=join(home,'vault',table)
  const stored=read(join(vault,'summary.json')),samples=read(join(vault,'samples.json'))
  assert.equal(digest(samples),stored.samples)
  assert.equal(digest(read(join(vault,'plan.json'))),table)
  const rows=[],get=input()
  for(const [num,alias] of Object.entries(plans)){
    const index=+num,db=setup(index),area=join(home,'economy','640ac0a5f9ad62bb38486dce587a0fa0e8130aba4b4010f5ecfe881894266011')
    const extra=join(area,'delay',alias),alternatives=read(join(extra,'rows.json'))
    assert.equal(read(join(extra,'summary.json')).hash,digest(alternatives))
    for(const t of samples.filter(t=>t.index===index&&t.decision)){
      const [i,seat]=t.id.split('/').map(Number)
      const task=db.tasks.find(t=>t.t.i===i&&t.t.seat===seat)
      const src=get(task.t),base=original(task,src)
      const unpack=(path,link)=>{
        const a=packed(join(path,i+'-'+seat+'.json.gz'))
        assert.equal(a.link,link)
        assert.equal(digest([a.request,a.game]),link)
        return a.game.data
      }
      const once=unpack(join(area,num,'2'),t.link)
      const held=unpack(extra,alternatives.find(v=>v.id===t.id).link)
      const originalOrders=ledger(src.proof,base,t.base),first=ledger(src.proof,once,t.result),
        extended=ledger(src.proof,held,t.delay)
      const chosen=first.find(x=>x.offset===t.offset)
      assert.deepEqual(extended.find(x=>x.offset===t.offset),chosen)
      assert.equal(chosen.before,t.decision.x.gold)
      assert.deepEqual(chosen.a,t.decision.action)
      rows.push({index,id:t.id,quote:t.decision.x.cost,paid:chosen.paid,originalOrders,first,extended})
    }
  }
  assert.equal(rows.length,stored.triple.n)
  const plan={revision,source:table,plans},dir=join(home,'prices',digest(plan))
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',{hash:digest(rows),n:rows.length,mismatches:rows.filter(t=>t.paid!==t.quote).map(t=>t.id)},verify)
  console.log(dir,rows.length,rows.filter(t=>t.paid!==t.quote).map(t=>t.id))
}
if(import.meta.main)run(process.argv.includes('--verify'))
