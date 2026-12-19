import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {demo,script,validate} from '../scripts/mistvale-evolution-inlet-port-core.mjs'
import {samples,fixtures} from '../scripts/mistvale-evolution-inlet-port-games.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {reference} from '../scripts/mistvale-evolution-cairn-port-public.mjs'
import {choose} from '../scripts/mistvale-evolution-inlet-model.mjs'
import {branches} from '../scripts/mistvale-evolution-inlet-field.mjs'

test('only visible split names and numeric estimates can enter the selector',()=>{
  for(const arm of branches){
    const {selector,player}=validate(demo(arm))
    assert.equal(choose(selector,{}),arm)
    assert.equal(Object.keys(player.policy).length,18)
    for(const row of Object.values(player.policy))assert.deepEqual(Object.keys(row),['pick'])
  }
  const input=demo('wheel')
  assert.throws(()=>demo('other'))
  assert.throws(()=>validate({...input,select:'bad'}))
  assert.throws(()=>validate({...input,arms:['prior']}))
  assert.throws(()=>validate({...input,arms:['wheel','wheel']}))
  assert.throws(()=>validate({...input,margin:NaN}))
  assert.throws(()=>validate({...input,trees:[]}))
  assert.throws(()=>validate({...input,trees:[{means:[Infinity]}]}))
  assert.throws(()=>validate({...input,trees:[{means:[1,1]}]}))
  assert.throws(()=>validate({...input,trees:[{means:[1],rows:[]}]}))
  for(const name of ['seed','winner','__proto__','opponentCash']){
    assert.throws(()=>validate({...input,trees:[[name,0,input.trees[0],input.trees[0]]]}),/visible split/)
  }
})

test('predeclared fixtures depend only on route, board strata and gate availability',()=>{
  const selector=validate({trees:[['cash',5,{means:[0,1]},{means:[1,0]}]],arms:['cache','chase'],margin:0}).selector
  const maps=[{i:1,players:4,config:{fog:'partial'},seats:[0,1,2,3]}]
  const rows=[0,5,6,null].map((cash,seat)=>({seat,i:1,gate:cash===null?null:{x:{cash}},
    get links(){throw Error('Links inspected')},get results(){throw Error('Outcome inspected')}}))
  const choices=demo=>samples({weights:{selector},receipt:{demo}},maps,rows).map(t=>[t.seat,t.arm])
  assert.deepEqual(choices(false),[[0,'chase'],[2,'cache'],[3,'prior']])
  assert.deepEqual(choices(true),[[0,'chase']])
})

test('single script supports independent seats, cancellation and clean fallback',async()=>{
  const code=await script(demo('rampart'))
  assert.doesNotMatch(code,/\b(?:require|exports|module|fetch|XMLHttpRequest|document|process|winner|replay|checkpoint|workerData)\b/)
  const api=new Script(code+'\n;MistvaleInlet').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  const seen=[]
  const M={v1312Model:{},v1312Turn(v,m){seen.push(m.memory);return {next:()=>({kind:'end'})}},
    v7Supported:()=>true,townLimits:s=>({actions:s.config.actions}),mapOf:()=>({}),scenarioMap:()=>({}),moves:()=>[],
    explored:()=>true,routes:()=>new Map(),wildAt(){},wildUnits:()=>[]}
  const config={sides:4,size:3,fog:'off',victory:'leaders',actions:1}
  const v={config,chapter:1,ffaId:1,side:0,seat:0,round:1,phase:'playing'},a=api.driver(M),b=api.driver(M)
  const original=M.moves
  assert.equal(a(v).next(v).kind,'end')
  assert.equal(a.choice(),null)
  v.config={...config,victory:'eliminate',actions:0}
  v.round=2
  assert.equal(a(v).next(v).kind,'end')
  assert.equal(a.choice(),null)
  b(v).next(v)
  assert.equal(b.choice(),null)
  assert.equal(seen[0],seen[1])
  assert.notEqual(seen[0],seen[2])
  assert.equal(M.moves,original)
  api.install(M)
  // installKnownForts is permanent for this instance. A synchronous
  // visibility override must restore that installed hook on exceptions.
  const installed=M.moves
  assert.equal(await M.v1313Turn(v,M.v1313Model,true,()=>false),null)
  const turn=M.v1313Turn(v)
  assert.equal(turn.route,null)
  assert.equal(turn.next(v).kind,'end')
  const fresh={...v,round:3}
  M.v1313Carry(v,fresh)
  assert.equal(M.v1313Turn(fresh).next(fresh).kind,'end')
  assert.equal(turn.next(v),null)
  assert.equal(seen[3],seen[4])
  M.v1312Turn=()=>{throw Error('Interrupted')}
  assert.throws(()=>b(v),/Interrupted/)
  assert.equal(M.moves,installed)
})

test('all five constant selectors preserve one common prefix and match the native seat for the entire game',async()=>{
  const M=native(),undo=installKnownForts(M)
  let shared
  try{
    for(const arm of branches){
      const model=demo(arm)
      const {games}=fixtures({weights:validate(model),receipt:{demo:true}})
      assert.equal(games.length,1)
      const [{map,seat,gate,game}]=games
      const frame=[map.index,map.i,seat,gate]
      shared??=frame
      assert.deepEqual(frame,shared)
      const code=await script(model)
      const api=new Script(code+'\n;MistvaleInlet').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
      const changes=[],votes=[],start=api.driver(M,t=>changes.push(t),t=>votes.push(t))
      const g=open(map.config)
      let turn,lastRound
      try{
        assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
        for(const [offset,[side,round,command]] of game.data.trace.entries()){
          assert.deepEqual([side,round],[g.side,g.s.round])
          if(side===seat&&g.s.units.some(u=>!u.side&&u.type==='leader')){
            changes.length=votes.length=0
            const v=g.view()
            v.config.seed=0
            if(round!==lastRound){turn=start(v);lastRound=round}
            const action=turn.next(v)
            assert.deepEqual(JSON.parse(JSON.stringify({action,votes,changes})),reference(game,seat,offset),arm+' offset '+offset)
            assert.equal(start.choice(),offset>=gate.offset?arm:null)
          }
          assert.ok(g.act(command))
        }
        assert.equal(start.choice(),arm)
        assert.deepEqual(g.result(),game.data.result)
      }finally{g.dispose()}
    }
  }finally{undo()}
})
