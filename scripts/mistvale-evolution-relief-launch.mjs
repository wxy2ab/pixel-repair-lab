// Post-game diagnostic. Recover the exact public shot which raised the
// contact flag, without changing any action or fitting a new policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {design} from './mistvale-evolution-relief-eval.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {musterPlan} from './mistvale-evolution-relief-muster.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'

const home=join(root,'training/mistvale/evolution/relief')
const test=join(home,'clean-trial/a97c8f543dbd05ae5665c48637d7a70b7e0628d6667b1c9b867598ada8fabcaf')
const revision=version([import.meta.url,...['relief-mask','relief-muster','maneuver-stage',
  'rendezvous-sight','contact-field'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const get=name=>read(join(test,name+'.json'))

function observe(M,config,seat,data,order,focus){
  const g=open(config)
  let remnant=false
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [actor,round,a] of data.trace){
      assert.ok(g.side===actor&&g.s.round===round)
      if(actor===seat&&round===order.round){
        const v=g.view()
        v.config.seed=0
        const encounter=local(masked(M,v),v)
        assert.ok(encounter)
        const frame=sighting(M,v)
        assert.equal(frame.wind,order.wind)
        const goal=M.v7Context(M.v4Visible(v)).ranked.find(t=>t.side===focus)?.goal
        assert.ok(goal)
        assert.deepEqual(musterPlan(M.distance,frame,order.axes,goal,true),order.order)
        const otherwise=musterPlan(M.distance,frame,order.axes,goal,false).launch
        return {shot:encounter,otherwise}
      }
      if(!remnant&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        g.remnantTurns[actor]++
        remnant=true
      }
      assert.ok(g.act(a))
      if(actor!==g.side||a.kind==='end')remnant=false
    }
    throw Error('Missing launch turn')
  }finally{g.dispose()}
}
export function counts(rows){
  const contact=rows.filter(t=>t.shot)
  const forced=contact.filter(t=>!t.otherwise)
  const pair=xs=>({n:xs.length,base:xs.filter(t=>t.base).length,candidate:xs.filter(t=>t.candidate).length})
  const cases=xs=>({all:pair(xs),unready:pair(xs.filter(t=>!t.ready)),
    unknownFocus:pair(xs.filter(t=>!t.focus)),different:pair(xs.filter(t=>t.focus&&t.focus!==t.shot.side))})
  return {all:pair(rows),contact:cases(contact),onlyTrigger:cases(forced),
    remaining:pair(rows.filter(t=>!t.shot||t.otherwise)),ready:pair(rows.filter(t=>t.ready))}
}
export async function run(verify=false){
  const seal=get('verified'),s=get('summary'),panel=get('rows')
  assert.deepEqual(seal,{key:digest(get('plan')),hash:digest(s)})
  assert.equal(s.key,seal.key)
  assert.equal(s.hash,digest(panel))
  const db=await design()
  assert.equal(get('plan').maps,db.plan.maps)
  const plan={revision,seal,method:'First legal local shot at launch versus same-round column target. OnlyTrigger varies one flag, not the game.'}
  const key=digest(plan),dir=join(home,'launch',key)
  const M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const t of panel.filter(t=>t.method!=='staged')){
      const {i,seat,players,terrain}=t
      const map=db.blocks.find(b=>b.i===i&&b.terrain===terrain)
      const {request,game}=packed(join(test,'games',i+'-'+seat+'.json.gz'))
      assert.equal(request,digest([seal.key,map,seat]))
      assert.equal(t.link,digest([request,game]))
      const order=game.log.find(t=>t.order?.launch)
      const round=order?.round??null
      const focus=game.log.find(t=>t.round===round&&t.launched)?.focus??null
      const {shot,otherwise}=order?.contact?observe(M,map.config,seat,game.data,order,focus):{shot:null,otherwise:null}
      rows.push({i,seat,players,round,shot,focus,otherwise,
        ready:order?.order.ready??null,wind:order?.wind??null,
        base:t.results.base.win,candidate:t.results.candidate.win})
    }
  }finally{undo()}
  assert.equal(rows.length,108)
  const result={key,hash:digest(rows),...counts(rows),
    byPlayers:[2,3,4].map(players=>({players,...counts(rows.filter(t=>t.players===players))}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',result,verify)
  console.log(JSON.stringify({...result,byPlayers:undefined}))
}
if(import.meta.main)await run(process.argv.includes('--verify'))
