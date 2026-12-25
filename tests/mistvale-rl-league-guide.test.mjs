import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {elders,guided,longer,older,plans,styles,wider} from '../scripts/mistvale-rl-league-choice.mjs'
import {reader,setup,setupNames} from '../scripts/mistvale-rl-league-worth.mjs'

// The engine of the archive is on the training machine only.
const archive=new URL('../training/mistvale/evolution/inlet-selfplay-bank/page-0.json',import.meta.url)
const skip=existsSync(archive)?false:'the handoff archive is not here'

// A playout of opening o under stream d has the chance that `chances` says, and a game of its own.
const table=(chances,asked=[],games=(o,d)=>o+d)=>(o,d)=>{
  asked.push(o+d)
  return {chance:chances[o][d],hash:games(o,d)}
}

test('the network chooses alone when nothing is played, and playouts correct it',()=>{
  const options=['a','b','c'],prior=[.05,.1,.09],asked=[]
  assert.deepEqual(guided({options,prior,steps:[],ratio:.6},()=>assert.fail('Nobody asked for a playout')),
    {pick:'b',worth:prior})
  // Two best ones are played. The first is worse than the network thought, the second better.
  const {pick,worth}=guided({options,prior,steps:[[2,1]],ratio:.6},table({b:[.2],c:[.6]},asked))
  assert.deepEqual([pick,asked],['c',['b0','c0']])
  assert.equal(worth[0],.05,'An opening without a playout keeps what the network says')
  assert.ok(worth[1]<.1&&worth[2]>.09)
  // Only differences count: the same playouts on a much better seat change nothing.
  assert.deepEqual(guided({options,prior,steps:[[2,1]],ratio:.6},table({b:[.5],c:[.9]})).worth,worth)
  // Zero means all of them.
  asked.length=0
  guided({options,prior,steps:[[0,1],[1,3]],ratio:.6},table({a:[.9,.9,.9],b:[.1],c:[.1]},asked))
  assert.deepEqual(asked,['b0','c0','a0','a1','a2'])
})

test('two openings that lead to the same games are played on as one',()=>{
  const asked=[],same=(o,d)=>(o==='b'&&d<2?'a':o)+d
  const chances={a:[.8,.8,.8,.8],b:[.8,.8,.1,.1],c:[.5,.5,.5,.5]}
  const {pick}=guided({options:['a','b','c'],prior:[.01,.02,0],steps:[[0,2],[2,4]],ratio:1},table(chances,asked,same))
  // b is a little ahead of its twin a, so a leaves the race and c takes its place. When b turns out to have been lucky,
  // so has a, which must not win because it was spared the test.
  assert.deepEqual(asked.slice(6),['b2','c2','b3','c3'])
  assert.equal(pick,'c')
  assert.throws(()=>guided({options:['a','a'],prior:[0,0],steps:[],ratio:1}),/Invalid menu/)
  assert.throws(()=>guided({options:['a','b'],prior:[0],steps:[],ratio:1}),/Invalid menu/)
})

test('the longer menu begins with the one of the web game',()=>{
  for(const group of ['eliminate/limited/2','leaders/open/4']){
    const archived=['base','early','late'],menu=longer(archived,group),short=[...archived,...wider(group)]
    assert.deepEqual(menu.slice(0,short.length),short)
    assert.deepEqual(menu.slice(short.length),elders)
    assert.equal(new Set(menu).size,menu.length)
  }
  assert.deepEqual(elders.slice(-4),Object.keys(styles).map(k=>'old/'+k))
  assert.ok(![...plans,...older].some(o=>elders.includes(o)))
})

test('the network sees the rules, the races and the turn of a seat',()=>{
  const config={races:[1,4,0],mode:'city',victory:'leaders',fog:'partial',size:4,richness:2,buildings:3,project:'trade',
    townLimits:{actions:2,build:1}}
  const known=Object.fromEntries(setup(config,1).map((v,i)=>[setupNames[i],v]))
  const wanted={'players/3':1,'race/4':1,'rival/0':1,'rival/1':1,city:1,leaders:1,'fog/partial':1,large:1,richness:2/3,
    turn:.5,limits:1,'limit/actions':.5,'limit/build':1,buildings:.5,'project/trade':1}
  assert.deepEqual(known,{...Object.fromEntries(setupNames.map(k=>[k,0])),...wanted})
  // A war without limits. Rules that belong to a city say nothing here.
  const war=setup({...config,mode:'war',townLimits:undefined},0)
  for(const k of ['limits','limit/build','city','buildings','project/trade'])assert.equal(war[setupNames.indexOf(k)],0,k)
  assert.equal(war[setupNames.indexOf('first')],1)
})

test('a network is read as it was written',()=>{
  // One member with one hidden unit that looks at the number of players, the opening `early` and the usual one.
  const at=k=>setupNames.indexOf(k),inputs=setupNames.length,column=(...own)=>Array.from({length:inputs+3},(_,i)=>
    [own.find(([k])=>k===i)?.[1]??0])
  const member={weights:[column([at('players/2'),2],[inputs,3],[inputs+2,1]),[[1]]],bias:[[-1],[0]]}
  const network={format:'mistvale-opening-worth-1',inputs:[...setupNames],parts:['early','late'],
    mean:setupNames.map(()=>0),sd:setupNames.map(()=>1),members:[member]}
  const config={races:[0,1],mode:'war',victory:'eliminate',fog:'off',size:3,richness:1}
  // In tenths: base max(0,2-1), early 2+3-1, late 1 plus 1 as the usual one. Their mean is 7/3.
  const third=n=>Math.round(n/3*.1*1e6)/1e6
  assert.deepEqual(reader(network)(config,0,['base','early','late'],'late'),[third(-4),third(5),third(-1)])
  // An input that never changed in the matches it has learned from is left out.
  const still={...network,sd:setupNames.map((k,i)=>i===at('players/2')?0:1)}
  assert.deepEqual(reader(still)(config,0,['base','early'],'late'),[-.1,.1])
  assert.throws(()=>reader(network)(config,0,['old/v11'],'late'),/never seen old\/v11/)
  assert.throws(()=>reader({...network,inputs:['players/2']}),/other inputs/)
})

test('the first training page is the one that the reviewer has seen',()=>{
  const script=fileURLToPath(new URL('../scripts/mistvale-rl-league-cast-maps.mjs',import.meta.url))
  const [maps]=execFileSync(process.execPath,[script,'300'],{encoding:'utf8',maxBuffer:1e7}).trim().split('\n').map(JSON.parse)
  assert.deepEqual([maps.length,maps[0].i,maps[0].config.seed],[36,478800,815762550])
  assert.equal(maps[0].terrain,'ef6d43adab435a6287b8803db7e72c8c68b212823bc9f0423317c1fc781c94c1')
})

test('older controllers and single styles hand the seat over to v13.12, and only the Duskborn change a match',{skip},async()=>{
  const {runtime}=await import('../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {mapAt}=await import('../scripts/mistvale-rl-arena.mjs')
  const {session}=await import('../scripts/mistvale-rl-league-player-worker.mjs')
  const rt=runtime()
  const at=(m,use)=>{
    const t=session(rt,m,0)
    try{return use(t)}finally{t.close()}
  }
  const even=m=>({...m,config:{...m.config,even:true}})
  try{
    at(mapAt(37),t=>{
      const play=o=>t.think(o,5,{look:4}).hash,base=play('base'),seen=elders.map(play)
      assert.ok(new Set([base,...seen]).size>elders.length/2,'The elders do not all play the same')
      assert.throws(()=>play('old/nothing'),/Unknown opening/)
      assert.equal(play('base'),base)
    })
    // Map 37 has no Duskborn, map 42 has them on this seat.
    for(const j of [37,42]){
      const m=mapAt(j),play=t=>t.think('old/v12d',5,{look:8}).hash
      assert.equal(at(m,play)===at(even(m),play),!m.config.races.includes(1),'map '+j)
    }
  }finally{
    rt.close()
  }
})
