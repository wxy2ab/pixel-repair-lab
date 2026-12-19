import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {M,empty,schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {withOrders} from '../scripts/mistvale-evolution-openings.mjs'
import {sortie} from '../scripts/mistvale-evolution-sortie.mjs'
import {installSortie,portableSortie} from '../scripts/mistvale-evolution-sortie-runtime.mjs'

const clean=data=>JSON.parse(JSON.stringify(data))
const config={...schedule({seed:17005,maps:1},1,'search')[0].config,
  seed:135,races:[0,1],race:0,size:3,fog:'all',limit:6}

// Fixed triggers are test fixtures. The portable selector has no closure.
function choose(M,live,params){
  return live.round>=params.start&&M.mapOf(live).limit>live.round?params.mode:null
}
function capture(api,params,reference=false){
  const game=open(config),memory={},other={},trace=[]
  let fired=0
  try{
    const model={memory,weights:empty()}
    if(reference)model.decide=(kind,plans,natural)=>{
      if(kind!=='order'||fired||game.s.round<params.start)return natural
      const index=plans.findIndex(p=>p.name===params.mode)
      assert.ok(index>0)
      fired++
      return index
    }
    else if(params)model.weights.sortie=params
    const result=play(game,[v=>api.v1313Turn(v,model),
      v=>M.v1312Turn(v,{...M.v1312Model,memory:other})],null,
      (v,k,a)=>trace.push([k,v.round,a]))
    if(reference)assert.equal(fired,1)
    assert.equal(result.rounds,config.limit)
    return clean({trace,result})
  }finally{game.dispose()}
}

test('Both installers reproduce the complete all-seat trajectory of one search order followed by direct play',()=>{
  const node=Object.create(M),browser=Object.create(M)
  installSortie(node,(live,params)=>choose(node,live,params),sortie)
  const code=portableSortie(choose.toString())
  assert.doesNotMatch(code,/\b(import|export|require|process)\b/)
  runInNewContext(code,{MV:browser})
  const baseline=capture(M)
  for(const params of [{mode:'rally',start:1},{mode:'rush',start:2}]){
    const expected=withOrders(()=>capture(M,params,true))
    assert.notDeepEqual(expected.trace,baseline.trace)
    assert.deepEqual(capture(node,params),expected)
    assert.deepEqual(capture(browser,params),expected)
  }
})

test('Portable autoplay can resume from a fresh live view between sortie orders',async()=>{
  const params={mode:'rush',start:2}
  const expected=withOrders(()=>capture(M,params,true))
  const api=Object.create(M)
  api.v1313Model={weights:{...empty(),sortie:params}}
  runInNewContext(portableSortie(choose.toString()),{MV:api})
  const game=open(config),memory={},trace=[]
  let prior
  try{
    while(game.s.phase==='playing'){
      const k=game.side
      let driver
      for(let i=0;;i++){
        assert.ok(i<512)
        const live=game.view()
        if(k===0){
          if(prior)api.v1313Carry(prior,live)
          prior=live
          if(!driver||live.round>=params.start&&live.round<params.start+3)
            driver=await api.v1313Turn(live,undefined,true,()=>true)
        }else driver??=M.v1312Turn(live,{...M.v1312Model,memory})
        const action=driver.next(live)
        trace.push([k,live.round,action])
        game.act(action)
        if(game.s.phase!=='playing'||game.side!==k||action.kind==='end')break
      }
    }
    assert.deepEqual(clean({trace,result:game.result()}),expected)
  }finally{game.dispose()}
})

const view=round=>({round,seat:1,chapter:7,phase:'playing',side:0})
function fake(){
  const events=[],params={mode:'rush'},model={weights:{sortie:params}}
  const api={
    v1313Model:model,
    v1313Carry(a,b){events.push(['carry',a.round,b?.round])},
    v1313Turn(s,m,search,running){
      events.push(['base',s.round,s.changed,search])
      let i=0
      const driver={next:()=>({kind:'base',i:++i})}
      return running?Promise.resolve(driver):driver
    }
  }
  installSortie(api,(s,p)=>{
    assert.equal(p,params)
    events.push(['choose',s.round])
    return s.round>=2?p.mode:null
  },state=>{
    events.push(['start',state.mode,state.left,state.focus])
    state.focus=4
    let left=2
    return ()=>left-->0?{kind:'sortie',left}:undefined
  })
  return {events,api,model}
}
test('Reentry shares the step cursor, lazy fallback and focus without consuming another turn',()=>{
  const {events,api,model}=fake(),memory={}
  const turn=(round,patch={})=>api.v1313Turn({...view(round),...patch},{...model,memory},false)
  turn(1);turn(1)
  const first=turn(2)
  assert.deepEqual(first.next(),{kind:'sortie',left:1})
  assert.deepEqual(turn(2).next(),{kind:'sortie',left:0})
  assert.ok(!events.some(([k,r])=>k==='base'&&r===2))
  assert.deepEqual(first.next({...view(2),changed:true}),{kind:'base',i:1})
  assert.deepEqual(turn(2).next(),{kind:'base',i:2})
  assert.deepEqual(events.filter(([k,r])=>k==='base'&&r===2),[['base',2,true,false]])
  assert.doesNotThrow(()=>structuredClone(memory))
  for(const r of [3,4])assert.equal(turn(r).next().kind,'sortie')
  assert.equal(first.next(),null)
  for(const r of [5,6,7])assert.equal(turn(r).next().kind,'base')
  assert.deepEqual(events.filter(([k])=>k==='choose'),[['choose',1],['choose',2]])
  assert.deepEqual(events.filter(([k])=>k==='start'),[
    ['start','rush',2,undefined],['start','rush',1,4],['start','rush',0,4]])
  assert.equal(turn(2).next().kind,'sortie')
  assert.equal(turn(2,{seat:0}).next().kind,'sortie')
  assert.equal(turn(2,{seat:0,chapter:8}).next().kind,'sortie')
  assert.equal(events.filter(([k])=>k==='start').length,6)
})

test('Browser carry preserves a paused order, rejects stale turns and clears the completed game',async()=>{
  const {api,events}=fake()
  let live=view(2),active=false
  const turn=()=>api.v1313Turn(live,undefined,true,()=>active)
  const transfer=s=>{api.v1313Carry(live,s);live=s}
  const cancelled=turn()
  assert.ok(cancelled instanceof Promise)
  assert.equal(await cancelled,null)
  assert.deepEqual(events,[])
  active=true
  const driver=await turn()
  for(const patch of [{phase:'lost'},{side:1},{seat:0},{chapter:9},{round:3}])
    assert.equal(driver.next({...live,...patch}),null)
  assert.equal(driver.next().left,1)
  active=false
  assert.equal(driver.next(),null)
  transfer(view(2))
  active=true
  assert.equal((await turn()).next().left,0)
  for(const round of [3,4,5,6]){
    transfer(view(round))
    assert.equal((await turn()).next().kind,round<=4?'sortie':'base')
  }
  assert.equal(events.filter(([k])=>k==='choose').length,1)
  api.v1313Carry(live,null)
  assert.equal((await turn()).next().kind,'sortie')
  assert.equal(events.filter(([k])=>k==='carry').length,6)
})

test('Disabled policies pass through unchanged and portable scripts reject closing tags',()=>{
  const {api,events,model}=fake()
  assert.equal(api.v1313Turn(view(2),{weights:empty()}).next().kind,'base')
  assert.deepEqual(events,[['base',2,undefined,true]])
  model.weights.sortie.mode='save'
  assert.throws(()=>api.v1313Turn(view(2),model),/Invalid sortie choice/)
  assert.throws(()=>portableSortie(' '),/source/)
  assert.throws(()=>portableSortie('function(){return "</ScRiPt>"}'),/script/)
})
