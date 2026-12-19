// Score the frozen signal against the original continuation, not the
// answer provoked by a counterattack. Outcome labels never reach a player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {target,frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['maneuver-intent','maneuver-intent-fit',
  'rendezvous-sight','pivot-zero','pivot-direction','council-games','runtime','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function assess(t,aims,events){
  const {i,seat,players,cut}=t
  assert.ok(aims.length>1)
  const rows=aims.map(a=>({...a,label:target(events,seat,(a.side+seat)%players,0,cut)}))
  const press=rows.filter(t=>t.label==='press').length
  const first=events.find(e=>e.defender===seat)
  const hit=rows[0].label==='press',opposite=rows.at(-1).label==='press'
  const {stay,counter,weak,muster}=t.results
  return {i,seat,players,cut,aims:rows,press,hit,opposite,first:first?(first.actor+players-seat)%players:null,
    group:!press?'absent':hit?'hit':'miss',
    wins:{stay:stay.win,counter:counter.win,weak:weak.win,muster:muster.win}}
}
function replay(t,dir,cycle,src,M,intent){
  const {proof,env}=src,name=t.i+'-'+t.seat+'.json.gz'
  const {request,link,game}=packed(join(home,'../detach/cycle',cycle,'staged',name))
  assert.equal(request,digest([cycle,proof,env.config.policy,'staged']))
  assert.equal(link,digest([request,game]))
  const {data}=game
  assert.deepEqual(terminal(data,t.seat),t.results.stay)
  const trial=packed(join(dir,'counter',name))
  assert.deepEqual(terminal(trial.game.data,t.seat),t.results.counter)
  const {seat,cut,players}=t,g=open(proof.row.config),events=[],history=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    let aims
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(r-cut-Number(k<seat)>=4)break
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(k===seat&&r<=cut&&history.at(-1)?.round!==r){
        const v=g.view()
        v.config.seed=0
        history.push(sighting(M,v))
        if(history.length>3)history.shift()
        if(r===cut){
          assert.deepEqual(data.trace.slice(0,offset),trial.game.data.trace.slice(0,offset))
          aims=intentions(intent,history)
          assert.deepEqual(aims,trial.game.log[0].aims)
        }
      }
      if(aims&&k!==seat&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const u=g.s.units.find(u=>u.id===a.target)
        assert.ok(u?.side>0)
        events.push({offset,actor:k,round:r,defender:(u.side+k)%players,from:{id:a.id}})
      }
      g.act(a)
    }
    return assess(t,aims,events)
  }finally{g.dispose()}
}
export function run(keys,verify=false){
  const M=runtime(),intent=frozen().model.x,fetch=input()
  const rows=[],seen=new Set(),sources=[]
  for(const key of keys){
    assert.match(key,/^[a-f0-9]{64}$/)
    const dir=join(home,'direction',key),plan=get(dir,'plan'),s=get(dir,'summary'),data=get(dir,'rows')
    assert.equal(key,digest(plan))
    assert.equal(s.hash,digest(data))
    sources.push(digest(s))
    for(const t of data){
      if(t.players===2||!t.cut)continue
      const id=t.i+'/'+t.seat
      assert.ok(!seen.has(id))
      seen.add(id)
      const cycle=plan.blocks.find(b=>b.index===t.index).cycle
      rows.push(replay(t,dir,cycle,fetch(t),M,intent))
    }
  }
  const plan={revision,keys,sources},key=digest(plan),dir=join(home,'forecast',key)
  const groups=Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.group)).map(([k,g])=>[k,{
    n:g.length,...Object.fromEntries(Object.keys(g[0].wins).map(a=>[a,g.filter(r=>r.wins[a]).length]))}]))
  const summary={key,hash:digest(rows),n:rows.length,press:rows.filter(t=>t.press).length,
    hit:rows.filter(t=>t.hit).length,opposite:rows.filter(t=>t.opposite).length,
    any:rows.filter(t=>t.first).length,first:rows.filter(t=>t.first===t.aims[0].side).length,
    multiple:rows.filter(t=>t.press>1).length,groups}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv[2].split(','),process.argv.includes('--verify'))
