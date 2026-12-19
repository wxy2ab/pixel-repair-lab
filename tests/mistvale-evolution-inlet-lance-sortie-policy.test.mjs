import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {Script} from 'node:vm'
import {constants,setPriority} from 'node:os'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'
import {source} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {sortie,arms,eta} from '../scripts/mistvale-evolution-inlet-lance-sortie-policy.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,plain=x=>JSON.parse(JSON.stringify(x))
const fail=()=>assert.fail('Illegal order, hidden terrain or private stream')
test('flyers have an earlier estimated arrival; unknown formations and late starts defer',()=>{
  const M={distance:()=>17,v4Visible:v=>v}
  const rank={mp:5,reach:2}
  eq(eta(M,{},null,rank),4)
  eq(eta(M,{},null,{...rank,mobility:{fly:true}}),3)
  eq(arms,['wing','escort'])
  assert.throws(()=>sortie('castle'))
  const base=()=>({next:()=>({kind:'end'})})
  for(const arm of arms){
    const start=sortie(arm)(M,{notify:fail},base,fail)
    for(const round of [1,5,13]){
      const v={units:[],phase:'playing',side:0,round}
      eq(start(v).next(v),{kind:'end'})
    }
  }
})

async function bundled(){
  const out=await build({entryPoints:['scripts/mistvale-evolution-inlet-lance-sortie-policy.mjs'],
    platform:'browser',format:'iife',globalName:'portable',bundle:true,minify:true,write:false,metafile:true})
  eq(Object.values(out.metafile.outputs)[0].imports,[])
  const code=out.outputFiles[0].text
  assert.doesNotMatch(code,/node:|\b(?:fetch|require|process|document|traceHash|winner|replay|XMLHttpRequest)\b|Math\.random/)
  return new Script(code+'\n;portable').runInNewContext({})
}

// Keep this a legality fixture. Other seats pass and the incumbent ends
// the remaining part of our turn. No match outcome or win rate is tested.
function commands({M,mask},m,arm,factory,until=1){
  const g=open(m.config),events=[],notes=[]
  const base=()=>({next:()=>({kind:'end'})})
  const ctx={fallback:base,notify:e=>events.push(plain(e))}
  const make=mask.wrap(checked(M,ctx,factory(arm)(M,ctx,base,e=>notes.push(plain(e))),fail))
  try{
    g.s.rng=g.s.rng>>>0
    let last=0,driver
    while(g.s.phase==='playing'&&g.s.round<=until){
      if(g.side){assert.ok(g.act({kind:'end'}));continue}
      const v=g.view(),rng=g.s.rng
      v.config.seed=0
      // Poison the private stream descriptors for every observed turn.
      for(const [o,k] of [[v,'seed'],[v,'rng'],[v.eco,'rng']])
        if(o)Object.defineProperty(o,k,{get:fail,enumerable:true,configurable:true})
      if(last!==v.round){last=v.round;driver=make(v)}
      const a=driver.next(v)
      eq(g.s.rng,rng)
      if(a.kind!=='end'){
        const e=events.at(-1)
        eq([e.stage,e.arm,e.action,e.round],['sortie',arm,plain(a),v.round])
        if(a.kind==='move'){
          const p=M.moves(v,a.id,false).find(t=>M.distance(t,a)===0)
          assert.ok(p&&p.path.every(t=>!v.fog||M.explored(v,t)))
        }
        if(a.kind==='attack'){
          const victim=v.units.find(u=>u.id===a.target)
          assert.ok(victim&&(!v.fog||M.explored(v,victim)))
          assert.ok(M.preview(v,a.id,a.target,a.attack))
        }
      }
      assert.ok(g.act(a),'Real engine must accept each step')
    }
    assert.ok(events.some(t=>t.round===1&&t.action.kind==='move'))
    assert.ok(events.some(t=>t.round===1&&t.action.kind==='recruit'))
    for(const [r,xs] of Map.groupBy(events,t=>t.round)){
      assert.ok(xs.length<=30)
      eq(notes.filter(t=>t.round===r).length,1)
    }
    return {events,notes}
  }finally{g.dispose()}
}

test('native first-turn orders in both rules, all seat counts and a fogged contact',async()=>{
  const web=await bundled(),rt=runtime()
  try{
    const pair=source(9).m
    eq([pair.players,pair.config.victory,pair.config.townLimits.actions],[2,'leaders',1])
    const wing=commands(rt,pair,'wing',sortie)
    const escort=commands(rt,pair,'escort',sortie)
    eq([wing.notes[0].arrival,escort.notes[0].arrival],[7,8])
    eq([wing.events[0].action.type,escort.events[0].action.type],['sanctum','infantry'])
    eq(commands(rt,pair,'wing',web.sortie),wing)
    eq(commands(rt,pair,'escort',web.sortie),escort)
    const sizes=new Set([pair.players]),rules=new Set([pair.config.victory])
    for(const j of [34,3,2]){
      const {m}=source(j)
      sizes.add(m.players);rules.add(m.config.victory)
      for(const arm of arms)commands(rt,m,arm,sortie)
    }
    eq([...sizes].sort(),[2,3,4])
    eq([...rules].sort(),['eliminate','leaders'])
    const {m}=source(21)
    eq(m.config.fog,'all')
    const scout=commands(rt,m,'wing',sortie)
    assert.ok(scout.events.some(e=>e.why==='scout'))
    assert.ok(commands(rt,pair,'escort',sortie,9).events.some(e=>e.action.kind==='attack'))
  }finally{rt.close()}
})
