import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v1312-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {option} from '../scripts/mistvale-rl-tactical.mjs'

const initial=()=>({round:5,seat:1,side:0,phase:'playing',config:{mode:'war'},eco:{},
  units:[{type:'leader',id:1,hp:10,side:0},{type:'archer',id:2,hp:10,side:1}]})
const stub={
  distance:()=>2,stats:()=>({mp:2,reach:1}),mapOf:()=>({limit:30}),
  v4Visible:v=>v,preview:(s,id,target)=>s.units.some(u=>u.id===target),
  v138Execute:()=>({next:()=>({kind:'attack',id:1,target:2,attack:0})})
}

test('a stale prefix hands off exactly once on the resolved state',()=>{
  const before=initial(),calls=[]
  const first={kind:'attack',id:1,target:2,attack:0}
  const phase={...before,units:before.units.slice(0,1)}
  const final={...phase,changed:true}
  const driver=option(stub,before,v=>{
    calls.push(['init',v])
    return {next(live){calls.push(['next',live]);return {kind:live.changed?'end':'levelHero'}}}
  },'intercept')
  assert.deepEqual(driver.next(before),first)
  assert.deepEqual(calls,[])
  assert.equal(driver.next(phase).kind,'levelHero')
  assert.equal(driver.next(final).kind,'end')
  assert.deepEqual(calls,[['init',phase],['next',phase],['next',final]])
  assert.equal(driver.interventions,1)
  assert.equal(driver.next({...before,round:6}),null)
  assert.equal(driver.next({...before,seat:0}),null)
  assert.equal(driver.next({...before,units:[]}),null)
  assert.equal(calls.length,3)
})

test('out-of-window and baseline choices preserve the unmodified driver offline',()=>{
  const portable=runInNewContext('('+option.toString()+')',{}, {codeGeneration:{strings:false,wasm:false}})
  const v=initial(),driver={next:()=>({kind:'end'})}
  const base=live=>{assert.equal(live,v);return driver}
  assert.equal(portable(stub,v,base,'base'),driver)
  assert.equal(portable(stub,v,base,'battery'),driver)
  assert.equal(portable({...stub,distance:()=>99},v,base,'intercept'),driver)
  assert.throws(()=>portable(stub,v,base,'unknown'),/Unknown tactical option/)
})

test('a projected move cannot cross an undisclosed path or bypass live occupancy',()=>{
  const v=initial()
  v.fog=true
  const a={kind:'move',id:1,x:2,y:0,z:0}
  v.units[0].mp=3
  for(const moves of [[],[{...a,path:[{x:1,y:0},{x:2,y:0}]}]]){
    const api={...stub,v138Execute:()=>({next:()=>a}),explored:(_,p)=>p.x!==1,
      moves:live=>{assert.equal(live,v);return moves}}
    const turn=option(api,v,()=>({next:()=>({kind:'end'})}),'intercept')
    assert.equal(turn.next(v).kind,'end')
    assert.equal(turn.interventions,0)
  }
})

const file=name=>new URL('../training/mistvale/evolution/'+name+'.json',import.meta.url)
const manifest=file('inlet-selfplay-bank/page-1')
const episode=file('rl/tempo-9a4474722a2666f0634715a2cbc0c6fdf271145d5717b917922949e1360eb1da/tempo/60/episode')
test('masked SEARCH 60 accepts all three prefixes and resumes on the latest board',{
  skip:!existsSync(manifest)||!existsSync(episode)
},()=>{
  const m=JSON.parse(readFileSync(manifest,'utf8')).manifest
  const {meta,data}=JSON.parse(readFileSync(episode,'utf8'))
  const map=m.maps[24]
  assert.deepEqual([m.split,map.i,meta.j,meta.terrain],['search',468060,60,map.terrain])
  const game=open(map.config),undo=installKnownForts(M),mask=protectedView(M)
  const view=()=>{
    const v=game.view()
    for(const [obj,key] of [[v,'seed'],[v,'rng'],[v.config,'seed'],[v.eco,'rng']]){
      Object.defineProperty(obj,key,{get(){throw Error('Unexpected private read '+key)}})
    }
    return v
  }
  function prefix(name){
    const saved=game.snapshot(),start=view(),commands=[]
    let resumes=0
    const driver=mask.wrap(s=>option(M,s,t=>{
      resumes++
      assert.equal(t,current)
      return {next(live){assert.equal(live,current);return {kind:'end'}}}
    },name))(start)
    let current=start
    try{
      for(let i=0;i<35;i++){
        const a=driver.next(current)
        if(a.kind==='end')break
        assert.equal(resumes,0)
        assert.ok(game.act(a))
        commands.push(a.kind)
        current=view()
      }
      assert.equal(resumes,1)
      return commands
    }finally{game.restore(saved)}
  }
  try{
    assert.equal(game.s.rng=game.s.rng>>>0,data.combat)
    assert.deepEqual(prefix('guard'),['economy','economy','hireHero'])
    assert.deepEqual(prefix('battery'),['recruit'])
    for(const [k,r,a] of data.trace.slice(0,85)){
      assert.deepEqual([game.side,game.s.round],[k,r])
      assert.ok(game.act(a))
    }
    assert.deepEqual([game.side,game.s.round],[1,5])
    assert.deepEqual(prefix('intercept'),['attack','move','attack'])
  }finally{game.dispose();mask.close();undo()}
})
