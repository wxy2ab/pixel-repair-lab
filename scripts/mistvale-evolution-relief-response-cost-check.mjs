// Independently project the already chosen shot, then check the online
// scorer against both valuations preserved by the initial audit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup,receipt} from './mistvale-evolution-sentry-lab.mjs'
import {home,train,test,source,block,commit} from './mistvale-evolution-relief-response-source.mjs'
import {sameShotCost} from './mistvale-evolution-relief-response-cost.mjs'

const revision=version([import.meta.url,'mistvale-evolution-relief-response-cost.mjs'])
function compare(M,db,t){
  const task=db.tasks[t.j],start=db.load(task),{config,split}=start.proof.row
  const {offset,pick}=t.decision
  assert.equal(split,'search')
  const solo=t.links.solo?receipt(db,task,'solo').value.data:start.base
  assert.equal(solo.hash,t.solo.hash)
  const game=open(config)
  try{
    let orphan=false
    for(const [index,[actor,round,a]] of solo.trace.entries()){
      assert.equal(game.side,actor)
      assert.equal(game.s.round,round)
      if(!orphan&&!game.s.units.some(t=>!t.side&&t.type==='leader')){orphan=true;game.remnantTurns[actor]++}
      if(index===offset){
        assert.equal(actor,t.seat)
        const v=game.view()
        v.config.seed=0
        let s=M.v4Visible(v)
        if(pick.fire.kind==='move'){
          const p=landings(M,s,a.id,{root:true}).find(p=>!p.special&&p.x===a.x&&p.y===a.y&&!p.z)
          assert.ok(p&&!p.hold)
          s=place(s,a.id,p)
        }
        const {guard,attack}=pick
        const cost=sameShotCost(M,s,guard.id,guard,attack,pick.x.kill)
        assert.ok(cost)
        for(const field of ['free','fixed','price','canFire','couldFire'])assert.equal(cost[field],t.extra.x[field])
        assert.equal(cost.retainsHalf,t.extra.x.fixed>=.5*t.extra.x.free)
        return {index:t.index,i:t.i,seat:t.seat,cost}
      }
      assert.ok(game.act(a))
      if(actor!==game.side||a.kind==='end')orphan=false
    }
    throw Error('Missing scheduled shot')
  }finally{game.dispose()}
}
export function check(verify=false){
  const M=runtime(),undo=installKnownForts(M)
  try{
    const prices=[],proof=[]
    for(const index of [...train,...test]){
      const {samples,seal}=block(index)
      const db=setup(index)
      prices.push(...samples.map(t=>compare(M,db,t)))
      proof.push(seal)
    }
    const spec={source,revision,proof},key=digest(spec),d=join(home,'cost',key)
    const summary={key,n:prices.length,prices:digest(prices)}
    for(const [k,t] of Object.entries({spec,prices,summary}))commit(d,k,t,verify)
    return summary
  }finally{undo()}
}
if(import.meta.main)console.log(check(process.argv.includes('--verify')))
