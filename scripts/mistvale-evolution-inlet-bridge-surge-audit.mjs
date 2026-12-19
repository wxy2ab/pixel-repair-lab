// Validate both sight protocols and exercise the existing ledger import
// on an isolated row. No prior ledger, match or policy is modified.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {record} from './mistvale-evolution-inlet-book.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
const folder='inlet-bridge-surge-run',source='322e9a466b7e1e6e6f5d896f50c3cdecdd4db0c278e6ba6402c00a0ce924faa3'
const home=join(root,'training/mistvale/evolution')
export function audit(verify=false){
  const dir=join(home,folder,source),p=get(dir,'plan'),s=get(dir,'summary')
  const rows=get(dir,'rows'),legacy=get(dir,'legacy'),{map,seat}=p
  assert.deepEqual([digest(p),source,p.split,digest(rows),digest(legacy)],[source,s.key,'search',s.hash,s.legacyHash])
  const M=native(),restore=installKnownForts(M)
  const input={source,split:'search',revision:version([import.meta.url]),current:s.hash,legacy:s.legacyHash}
  const key=digest(input),out=join(home,'inlet-bridge-surge-audit',key)
  const target={i:map.i,index:map.index,players:map.players,seat,won:[]}
  const summary={key,source,cases:[],target}
  try{
    for(const t of [...rows,...legacy]){
      const {one,receipt,link}=verified(dir,source,map,seat,t.arm)
      const d=one.data,proof=p.entries[t.q.path],cut=proof.cut
      assert.deepEqual([link,d.combat,d.repairs,digest(d.trace.slice(0,cut)),check(M,map,one,seat),terminal(d,seat),metrics(M,map,d,seat,t.arm)],
        [t.link,p.combat,[],proof.prefix,receipt,t.result,t.report])
      const ref=verified(join(home,'inlet-retry',proof.source),proof.source,map,seat,proof.arm)
      assert.equal(ref.link,proof.link)
      assert.deepEqual(d.trace.slice(0,cut),ref.one.data.trace.slice(0,cut))
      const orders=one.orders[seat].filter(e=>e.offset>=cut)
      for(const e of orders)assert.deepEqual(d.trace[e.offset],[seat,e.round,e.action])
      if(t.legacy){
        const twin=verified(dir,source,map,seat,t.q.name)
        assert.deepEqual(one,twin.one)
        assert.equal(t.result.win,true)
        record(target,p,t,folder,'surge')
      }
      const shots=t.report.own.filter(e=>e.offset>=cut).map(e=>({...e,controller:orders.find(z=>z.offset===e.offset)?.stage??'base'}))
      const horns=orders.filter(e=>e.action.kind==='use'&&e.action.item==='skyhorn')
      summary.cases.push({arm:t.arm,result:t.result,link,full:digest(one),q:t.q,cut,shots,horns,trigger:orders.find(e=>e.stage==='command/surge'),legacy:t.legacy})
    }
  }finally{restore()}
  assert.deepEqual(target.won.map(t=>[t.arm,t.rounds,t.losses]),[['surge-2-legacy',13,1],['surge-3-legacy',11,1]])
  write(out,'plan',input,verify);write(out,'summary',summary,verify)
  console.log(key,target)
}
if(import.meta.main)audit(process.argv.includes('--verify'))
