import test from 'node:test'
import assert from 'node:assert/strict'
import {M,createLeague,playLeague} from '../scripts/mistvale-league.mjs'

const end={kind:'end'}
const pass=()=>({next:()=>end})
const lord=(s,side)=>s.units.find(u=>u.side===side&&u.type==='leader')
const start=s=>structuredClone({
  gold:s.gold[0],stock:s.eco.stocks[0],orders:s.commands[0],
  yield:M.economy.production(s,0),income:M.income(s),
  cells:M.recruitCells(s).length,
  army:s.units.filter(u=>!u.side).map(u=>[u.type,M.distance(lord(s,0),u),u.hp,u.mp])
})

test('both armies have player openings, keeps, income and fog on both large sizes and all six rosters',()=>{
  for(let race=0;race<6;race++){
    const size=3+race%2
    const game=createLeague({seed:8130+race,size,race,fog:'all'}),{s}=game
    try{
      const map=M.mapOf(s),initial=start(s)
      assert.deepEqual([map.w,map.h],size===3?[33,25]:[41,31])
      assert.deepEqual(initial.army.map(r=>r[1]),[0,2,2,1,1,1])
      assert.equal(M.townRace(s,1),race)
      assert.equal(M.v4Visible(s).units.length,6)
      assert.equal(M.v7Supported(s),true)
      assert.deepEqual(map.waves,[])
      assert.equal(new Set(s.units.map(M.villageKey)).size,12)
      const blue=lord(s,0),red=lord(s,1)
      assert.ok(M.explored(s,blue)&&!M.explored(s,red))
      assert.equal(s.eco.owners.filter(i=>!i).length,2)
      game.act(end)
      assert.equal(game.side,1)
      assert.equal(s.side,0)
      assert.equal(M.mapOf(s).tiles,map.tiles)
      assert.ok(!M.explored(s,blue)&&M.explored(s,red))
      assert.deepEqual(start(s),initial)
      assert.equal(M.v7Supported(s),true)
      assert.deepEqual(M.recruitTypes(s),M.rosterFor(race))
      game.act(end)
      assert.equal(game.side,0)
      assert.equal(s.round,2)
      assert.equal(s.gold[0],initial.gold+initial.income)
      for(const [key,n] of Object.entries(initial.stock))
        assert.equal(s.eco.stocks[0][key],n+initial.yield[key])
    }finally{game.dispose()}
  }
})

test('one town action each, independent recruits, vaults and hero stats survive handoffs',()=>{
  const game=createLeague({seed:823,race:1,opponent:2,townLimits:{actions:1,trade:1}}),{s}=game
  try{
    const open=start(s),mill={kind:'economy',op:'build',type:'mill'}
    const leaders=[lord(s,0),lord(s,1)]
    M.gainHeroXP(leaders[1],20)
    leaders[1].hero.level=8
    const max=M.stats(leaders[1]).hp
    assert.equal(leaders[1].hero.xp,20)
    s.bag.potion=2
    for(const [seat,race] of [1,2].entries()){
      assert.equal(game.side,seat)
      assert.equal(M.townRace(s),race)
      assert.equal(M.townRace(s,1),seat?1:2)
      assert.equal(s.gold[0],open.gold)
      assert.deepEqual(s.eco.stocks[0],open.stock)
      assert.ok(M.economy.quote(s,mill))
      game.act(mill)
      assert.ok(M.townBlocked(s,'actions'))
      assert.equal(M.ecoCount(s,0),1)
      if(seat){
        assert.deepEqual(s.bag,{})
        assert.equal(M.stats(lord(s,0)).hp,max)
        s.bag.boots=1
      }
      const type=M.rosterFor(race)[0]
      const r=M.stats(M.twilightUnit(s,{type,side:0}))
      game.act({kind:'recruit',type,...M.recruitCells(s)[0]})
      assert.equal(s.gold[0],open.gold-r.cost)
      assert.equal(s.units.at(-1).hp,r.hp)
      assert.ok(s.units.at(-1).acted)
      game.act(end)
    }
    assert.deepEqual(s.bag,{potion:2})
    assert.equal(M.ecoCount(s,1),1)
    assert.equal(M.stats(lord(s,1)).hp,max)
    assert.equal(s.units.find(u=>u.id===13).acted,false)
    assert.equal(s.units.find(u=>u.id===14).acted,true)
    assert.ok(!M.townBlocked(s,'actions'))
    game.act(end)
    assert.deepEqual(s.bag,{boots:1})
  }finally{game.dispose()}
})

test('the red and blue controllers see their own fog, never hidden troops, budgets or random streams',()=>{
  const schedule=[],actions=[],views=[]
  const result=playLeague({seed:133,limit:2,race:3,opponent:4,fog:'all'},[pass,pass],
    (s,i,driver)=>{
      assert.equal(s.side,0)
      assert.equal(s.gold[1],0)
      assert.ok(Object.values(s.eco.stocks[1]).every(v=>v===0))
      assert.equal(s.seed,0)
      assert.ok(!('rng' in s)&&!('rng' in s.eco))
      assert.ok(s.units.every(u=>!u.side))
      assert.ok(!s.eco.owners.includes(1))
      assert.equal(driver.next(s),end)
      assert.equal(M.mapOf(M.strategyFork(s,41)),M.mapOf(s))
      schedule.push([i,s.round])
      views.push(s)
    },(s,i,a)=>actions.push([i,s.round,a.kind]))
  assert.deepEqual(schedule,[[0,1],[1,1],[0,2],[1,2]])
  assert.deepEqual(actions,schedule.map(row=>[...row,'end']))
  assert.ok(views.every(v=>v.units.every(u=>!u.side)))
  assert.equal(result.winner,null)
  assert.equal(result.reason,'timeout')
  assert.deepEqual(result.commands,[2,2])
  assert.deepEqual(result.losses,[0,0])
})

test('the same legal leader kill awards the physical winner from either seat',()=>{
  for(const seat of [0,1]){
    const game=createLeague({seed:44,race:0,opponent:2}),{s}=game
    try{
      if(seat)game.act(end)
      const a=lord(s,0),b=lord(s,1)
      Object.assign(b,M.recruitCells(s)[0],{hp:1})
      s.rng=3
      assert.ok(M.preview(s,a.id,b.id,0))
      const events=game.act({kind:'attack',id:a.id,target:b.id,attack:0})
      assert.ok(events.some(e=>e.kind==='death'&&e.id===b.id))
      assert.equal(game.result().winner,seat)
      assert.equal(game.result().losses[1-seat],1)
      assert.equal(game.result().lordHP[1-seat],0)
    }finally{game.dispose()}
  }
})

test('a real policy can play both turns deterministically without mutating the campaign map cache',()=>{
  const cfg={seed:44,race:1,size:3,fog:'all',mode:'war',difficulty:2,length:1,sides:2,
    victory:'leaders',neutral:'off',frontier:'off'}
  const campaign=M.createExpedition(cfg)
  const map=M.mapOf(campaign),before=structuredClone(map)
  const policy=s=>M.v10Turn(s)
  const run=()=>playLeague({...cfg,opponent:5,limit:2},[policy,policy])
  const first=run()
  assert.deepEqual(run(),first)
  assert.ok(first.commands.every(n=>n>2))
  assert.deepEqual(M.mapOf(campaign),before)
})

