import test from 'node:test'
import assert from 'node:assert/strict'
import {M,createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'

const end={kind:'end'}
const pass=()=>({next:()=>end})
const lord=(s,side)=>s.units.find(u=>u.side===side&&u.type==='leader')
const cap={actions:1,trade:1}
const build=type=>({kind:'economy',op:'build',type})
function match(config,check){
  const game=createFFA(config)
  try{check(game,game.s)}finally{game.dispose()}
}

test('physical seats retain their keep, race and identical opening budgets after every handoff',()=>{
  for(const races of [[0,1,2],[3,4,5,0]]){
    const n=races.length
    match({seed:8715+n,races,size:n,fog:'all',townLimits:cap},(game,s)=>{
      const initial=structuredClone({gold:s.gold[0],stock:s.eco.stocks[0],orders:s.commands[0]})
      const keeps=races.map((_,i)=>lord(s,i))
      const yields=[]
      assert.equal(new Set(s.units.map(M.villageKey)).size,n*6)
      for(const [seat,race] of races.entries()){
        const map=M.mapOf(s)
        assert.equal(game.side,seat)
        assert.equal(s.side,0)
        assert.equal(s.round,1)
        assert.ok(M.v7Supported(s))
        assert.deepEqual(map.waves,[])
        assert.deepEqual(M.recruitTypes(s),M.rosterFor(race))
        assert.deepEqual(races.map((_,i)=>M.townRace(s,i)),races.slice(seat).concat(races.slice(0,seat)))
        assert.equal(M.recruitCells(s).length,3)
        assert.equal(lord(s,0),keeps[seat])
        assert.equal(s.eco.owners.filter(i=>!i).length,2)
        assert.deepEqual(s.units.filter(u=>!u.side).map(u=>M.distance(keeps[seat],u)),[0,2,2,1,1,1])
        assert.deepEqual({gold:s.gold[0],stock:s.eco.stocks[0],orders:s.commands[0]},initial)
        assert.deepEqual(s.bag,{})
        s.bag.potion=seat+1
        game.act(build('mill'))
        assert.equal(M.townCounts(s).actions,1)
        assert.equal(M.townBlocked(s,'trade'),'actions')
        assert.equal(M.economy.quote(s,build('quarry')),null)
        assert.equal(M.ecoCount(s,0),1)
        for(const [i,b] of s.eco.sites.entries())if(b)assert.equal(b.side,map.economy.plots[i].home)
        yields.push({gold:s.gold[0]+M.income(s),stock:{...s.eco.stocks[0]},income:M.economy.production(s,0)})
        game.act(end)
      }
      for(const [seat,start] of yields.entries()){
        assert.equal(game.side,seat)
        assert.equal(s.round,2)
        assert.deepEqual(s.bag,{potion:seat+1})
        assert.equal(s.gold[0],start.gold)
        for(const [key,n] of Object.entries(start.stock))assert.equal(s.eco.stocks[0][key],n+start.income[key])
        assert.equal(M.townCounts(s).actions,0)
        game.act({kind:'economy',op:'sell',type:'wood',amount:1})
        assert.equal(M.townCounts(s).trade,1)
        assert.equal(M.townBlocked(s,'build'),'actions')
        game.act(end)
      }
    })
  }
})

test('full fog isolates all views, future draws, other treasuries and observations kept across rounds',()=>{
  const turns=[],actions=[],views=[]
  const result=playFFA({seed:8823,races:[3,2,0,5],mode:'city',project:'either',limit:2,fog:'all'},
    Array(4).fill(pass),(s,i,driver)=>{
      assert.equal(driver.next(s),end)
      assert.equal(s.side,0)
      assert.equal(s.units.length,6)
      assert.ok(s.units.every(u=>!u.side))
      assert.ok(s.eco.owners.every(n=>n<1))
      assert.deepEqual(s.gold.slice(1),[0,0,0])
      assert.ok(s.eco.stocks.slice(1).every(stock=>Object.values(stock).every(n=>!n)))
      assert.ok(!('rng' in s)&&!('rng' in s.eco))
      assert.equal(s.seed,0)
      assert.equal(M.mapOf(M.strategyFork(s,5)),M.mapOf(s))
      turns.push([s.round,i])
      views.push(s)
    },(s,i,a)=>actions.push([s.round,i,a.kind]))
  assert.deepEqual(turns,[[1,0],[1,1],[1,2],[1,3],[2,0],[2,1],[2,2],[2,3]])
  assert.deepEqual(actions,turns.map(row=>[...row,'end']))
  assert.ok(views.every(v=>v.units.every(u=>!u.side)))
  assert.equal(result.winner,null)
  assert.equal(result.reason,'timeout')
  assert.deepEqual(result.commands,[2,2,2,2])
  assert.deepEqual(result.outAt,[null,null,null,null])
  assert.ok(result.city.every(c=>!c.complete))
})

test('hidden purchases, guardian losses, spoils and construction cannot change a rival observation',()=>{
  match({seed:4,races:[1,3,0],fog:'all',mode:'city',project:'trade'},(game,s)=>{
    const before=game.view(),map=M.mapOf(s)
    const plot=map.economy.plots.findIndex(p=>p.home===1&&!M.explored(s,p))
    const cache=map.loot.findIndex(p=>!M.explored(s,p))
    const guard=M.wildUnits(s).find(g=>!M.explored(s,g))
    assert.ok(plot>=0&&cache>=0&&guard&&!M.explored(s,map.treasure))
    s.nextId+=10
    s.gold[1]+=1000
    s.eco.stocks[1].gem+=50
    s.eco.projects[1]={type:'trade',level:2,round:1}
    s.eco.capitals[1]={type:'guild',level:2,round:1}
    s.eco.sites[plot]={side:1,type:map.economy.plots[plot].type,level:1,branch:0}
    s.eco.forts[M.villageKey(map.economy.plots[plot])]={side:1,level:2}
    s.wild[guard.wild]={hp:0,phase:'fallen'}
    s.taken.push(cache)
    s.opened=true
    lord(s,1).hp=1
    assert.deepEqual(game.view(),before)
  })
})

test('a defeated lord drops equipment into its own vault, simulations cannot duplicate it and contact is private',()=>{
  match({seed:44,sides:3,fog:'all',victory:'eliminate'},(game,s)=>{
    const a=lord(s,0),b=lord(s,1)
    Object.assign(b,M.recruitCells(s)[0],{hp:1,gear:'boots'})
    const attack={kind:'attack',id:a.id,target:b.id,attack:0}
    const fork=M.strategyFork(game.view(),3)
    assert.ok(M.act(fork,attack).some(e=>e.kind==='death'))
    s.rng=3
    assert.ok(game.act(attack).some(e=>e.kind==='death'))
    assert.deepEqual(s.bag,{})
    assert.deepEqual(game.result().outAt,[null,null,null])
    game.act(end)
    assert.deepEqual(s.bag,{boots:1})
    assert.ok(game.view().units.some(u=>u.id===a.id))
    game.act(end)
    assert.deepEqual(s.bag,{})
    assert.ok(!game.view().units.some(u=>u.id===a.id))
  })
})

test('skill durations survive skipped opponents and expire on the correct player turn',()=>{
  match({seed:11,sides:4},(game,s)=>{
    const chief=lord(s,0),ally=s.units.find(u=>!u.side&&u!==chief)
    s.units=s.units.filter(u=>u.side!==1)
    game.act({kind:'skill',skill:'rally',id:chief.id,target:ally.id})
    assert.deepEqual(game.result().outAt,[null,1,null,null])
    for(const [seat,round] of [[2,1],[3,1],[0,2],[2,2],[3,2],[0,3]]){
      game.act(end)
      assert.deepEqual([game.side,s.round],[seat,round])
      assert.equal(!!ally.effects?.some(e=>e.skill==='rally'),round<3)
    }
  })
})

test('lord deaths on counterattack obey the selected victory rule at every seat, including round wrap',()=>{
  for(const victory of ['eliminate','leaders'])for(const seat of [0,1,2]){
    match({seed:44,sides:3,victory},(game,s)=>{
      for(let i=0;i<seat;i++)game.act(end)
      const a=lord(s,0),b=lord(s,1)
      Object.assign(b,M.recruitCells(s)[0])
      s.rng=3
      a.hp=1
      const events=game.act({kind:'attack',id:a.id,target:b.id,attack:0})
      assert.ok(events.some(e=>e.kind==='death'&&e.id===a.id))
      const r=game.result()
      assert.equal(s.phase,'playing')
      assert.equal(r.winner,null)
      assert.equal(r.lordHP[seat],0)
      assert.equal(r.losses[seat],1)
      if(victory==='eliminate'){
        assert.equal(game.side,seat)
        assert.equal(r.outAt[seat],null)
        assert.equal(r.survivors[seat],5)
        game.act(end)
      }else{
        assert.equal(r.outAt[seat],1)
        assert.equal(r.survivors[seat],0)
      }
      assert.equal(game.side,(seat+1)%3)
      assert.equal(s.round,seat===2?2:1)
      game.act(end)
      game.act(end)
      assert.equal(game.side,victory==='eliminate'?seat:(seat+1)%3)
    })
  }
})

test('only the last army can win and a surviving town still has to finish the economic objectives',()=>{
  const config={seed:904,sides:3,mode:'city',victory:'eliminate',project:'trade',buildings:4,townLimits:cap}
  match(config,(game,s)=>{
    game.act(end)
    // A solitary seat must receive exactly one production tick for each end.
    s.units=s.units.filter(u=>!u.side)
    s.gold[0]=500
    for(const k in s.eco.stocks[0])s.eco.stocks[0][k]=100
    for(const type of ['mill','quarry','market','academy']){
      game.act(build(type))
      assert.equal(game.winner,null)
      const next=s.round+1
      game.act(end)
      assert.equal(s.round,next)
      assert.equal(game.side,1)
    }
    for(let i=1;i<=3;i++){
      game.act({kind:'economy',op:'project',type:'trade'})
      assert.equal(game.result().city[1].project,i)
      if(i<3){
        assert.equal(game.winner,null)
        game.act(end)
      }
    }
    assert.deepEqual(game.result().outAt,[1,null,1])
    assert.equal(game.winner,1)
    assert.deepEqual(game.result().city[1],{buildings:4,project:3,complete:true})
    assert.equal(game.result().reason,'expedition')
  })
  match({...config,limit:1},(game,s)=>{
    s.units=s.units.filter(u=>!u.side)
    game.act(build('mill'))
    game.act(end)
    assert.equal(game.result().reason,'timeout')
    assert.equal(game.winner,null)
  })
})

test('a real lordless army can eliminate both opponents and finish its own project after combat',()=>{
  // A two-turn raid kills the second lord. Its troops counterattack, eliminate
  // both idle opponents and need another two turns to finish construction.
  const move=(id,x,y)=>({kind:'move',id,x,y,z:0})
  const attack=id=>({kind:'attack',id,target:7,attack:0})
  const raid=[
    [move(1,7,4),move(2,13,2),move(3,10,3),move(4,11,3),move(5,9,3),move(6,10,4)],
    [{kind:'order',order:'charge',id:3},move(3,14,3),attack(3),move(6,12,3),attack(6),move(5,13,1),attack(5)]
  ]
  function raider(s){
    let i=0
    return {next:()=>raid[s.round-1]?.[i++]??end}
  }
  for(const limit of [9,10]){
    const config={seed:547,size:0,races:[5,3,4],mode:'city',buildings:4,project:'trade',
      victory:'eliminate',townLimits:cap,limit}
    const seen=new Set()
    const result=playFFA(config,[raider,pass,pass],(s,i,d)=>{
      const key=s.round+'/'+i
      assert.ok(!seen.has(key))
      seen.add(key)
      if(!lord(s,0))assert.equal(d.plan.name,'remnant')
    },s=>assert.ok(M.townCounts(s).actions<=1))
    assert.deepEqual(result.outAt,[6,null,8])
    assert.deepEqual(result.lordHP,[0,0,0])
    assert.equal(result.remnantTurns[1],limit-1)
    assert.equal(result.winner,limit===10?1:null)
    assert.equal(result.reason,limit===10?'expedition':'timeout')
    assert.equal(result.city[1].complete,limit===10)
  }
})

test('mixed V11 and V12 drivers can replay the same limited multiplayer opening without external state',()=>{
  const config={seed:585,races:[5,1,4],fog:'all',townLimits:cap,victory:'eliminate',mode:'city',limit:2}
  const v11=s=>M.v11Turn(s),v12=s=>M.v12xTurn(s)
  const run=()=>playFFA(config,[v11,v12,v11],undefined,(s,i,a)=>{
    assert.ok(a&&a.kind)
    assert.ok(M.townCounts(s).actions<=1)
    assert.ok(M.townCounts(s).trade<=1)
  })
  const first=run()
  assert.deepEqual(run(),first)
  assert.ok(first.commands.every(n=>n>2))
})
