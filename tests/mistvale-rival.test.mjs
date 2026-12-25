// 对手模式 without a browser: the packed player against the records of round 6, the choice of an opening, the board as
// the player at the screen sees it, and stored matches. The dialogs and the threads: mistvale-rival-ui.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'
import {choose,narrow,plans,older,wider} from '../scripts/mistvale-rl-league-choice.mjs'

const root=new URL('../games/mistvale/',import.meta.url)
const drawn=['ui.js','battle-fx.js','board.js','game.js','rival-ui.js']
for(const [,file] of readFileSync(new URL('index.html',root),'utf8').matchAll(/script src="([\w-]+\.js)"/g))
  if(!drawn.includes(file))await import(new URL(file,root))
const M=globalThis.MV,copy=x=>JSON.parse(JSON.stringify(x))
const sha=x=>createHash('sha256').update(x).digest('hex').slice(0,16)
const records=JSON.parse(readFileSync(new URL('fixtures/mistvale-rival-round6.json',import.meta.url),'utf8'))

// Games of the other modes with the page's own AI, as one line each.
function others(){
  const play=(s,rounds,pilot)=>{
    const log=[]
    while(s.phase==='playing'&&s.round<=rounds){
      const {side}=s,turn=!side&&pilot?M.v1312Turn(s,M.v1312Model,true):null
      for(let i=0;i<300&&s.phase==='playing'&&s.side===side;i++){
        const a=turn?.next(s)??M.ai(s),events=a&&M.act(s,a)
        if(!events)M.act(s,{kind:'end'})
        log.push(events?a:{kind:'end'})
      }
    }
    return [s.phase,s.round,log.length,sha(JSON.stringify([log,s.units]))].join(' ')
  }
  const expedition={seed:99,sides:2,mode:'war',victory:'leaders',fog:'partial',size:3,race:2,richness:2,difficulty:1}
  return [play(M.startClassic(3,1,7),4),play(M.startTide(2,1,7),4),play(M.createExpedition(expedition),4,true)]
}
const untouched=others(),brain=M.rivalBrain()

test('The generated player is what its sources give',async()=>{
  const script=fileURLToPath(new URL('../scripts/build-mistvale-rival.mjs',import.meta.url))
  const {stdout}=await promisify(execFile)(process.execPath,[script,'--check'])
  assert.match(stdout,/up to date/)
})

test('The page thinks and plays exactly like the training machine',()=>{
  for(const {map,config,seat,option,stream,want:[how,chance,at,hash]} of records.playouts){
    const host=brain.host({config,human:0,salt:0}),got=host.think({seat,option,stream})
    host.close()
    assert.deepEqual([got.how,got.at,got.hash],[how,at,hash],map)
    assert.ok(Math.abs(got.chance-chance)<1e-6,map+' '+got.chance)
  }
  // One real game, turn by turn through the match on the page and the rivals in a thread. Nobody sits at the screen:
  // the seat that was tested has its opening, the other one plays v13.12.
  const {config,seat,arm,salt,at,chance,hash}=records.game,human=1-seat
  const match=brain.match({config,human,salt}),host=brain.host({config,human,salt}),trace=[]
  while(!match.over){
    const turn=match.turn
    for(const a of host.turn({seat:turn,arm:turn===seat?arm:'base',point:match.point()})){
      // Whatever the page shows in between must not reach the game.
      trace.push([turn,match.state().round,a])
      assert.ok(match.act(a),'Refused '+JSON.stringify(a))
    }
  }
  const {winner,rounds}=match.result()
  assert.deepEqual([sha(trace.map(a=>JSON.stringify(a)+'\n').join('')),rounds,+(winner===seat)],[hash,at,chance])
  host.close()
  match.close()
})

test('Asking for playouts one step at a time leads to the pick of the trials',()=>{
  let x=7
  const random=()=>(x=Math.imul(x^x>>>15,0x2c1b3c6d)+0x9e3779b9>>>0)/2**32
  const routes=['prior','base','selector','guild','line','caravan','foundry','raid','needle']
  for(let i=0;i<300;i++){
    const wide=i%3>0,archived=routes.slice(0,3+i%7),options=[...archived,...wide?[...plans,...older]:[]],usual=archived[i%3]
    const plan={options,usual,steps:brain.STEPS[wide?'wide':'archived'],bonus:.05}
    // Coarse chances for ties, few hashes for twins: openings that led to the same games.
    const table=new Map(),hashes=1+i%6,coarse=i%2===0
    const playout=(o,d)=>{
      const k=o+d
      if(!table.has(k))table.set(k,{chance:coarse?Math.round(random()*8)/8:random(),hash:'g'+Math.floor(random()*hashes)})
      return table.get(k)
    }
    const played=[],wanted=narrow(plan,(o,d)=>(played.push(o+d),playout(o,d)))
    // The shorter menu is thought through as in round 6, but for the order of openings that are equally good.
    if(!wide&&!coarse)assert.equal(choose({archived,extra:[],usual,dice:[4,4],keep:4,bonus:.05},playout).picks.archived,wanted)
    const done=new Map()
    let answer,steps=0
    while((answer=brain.next(plan,(o,d)=>done.get(o+d))).pick===undefined){
      assert.ok(answer.missing.length,'A step without work')
      // The page starts all of them at once and gets the answers in any order, so it asks again after each one.
      for(const [o,d] of answer.missing.sort(()=>random()-.5)){
        assert.ok(!done.has(o+d),'Asked twice')
        done.set(o+d,playout(o,d))
      }
      assert.ok(++steps<=4)
    }
    assert.equal(answer.pick,wanted)
    assert.deepEqual([...done.keys()].sort(),played.sort())
    // Cut short, the rival makes the most of what it has: nothing, some openings, all under one stream, everything.
    const hasty=known=>brain.hasty(plan,(o,d)=>known(o,d)?done.get(o+d):undefined)
    assert.equal(hasty(()=>false),usual)
    assert.equal(hasty((o,d)=>!d&&o!==options.at(-1)),usual)
    assert.equal(hasty((o,d)=>!d||o===usual),narrow({...plan,steps:[[0,1]]},(o,d)=>done.get(o+d)))
    assert.equal(hasty(()=>true),wanted)
  }
})

test('Every setup gives a map, a seat for the player and a menu for the rivals',()=>{
  const {rivalOptions:options}=M,pick=(list,i)=>list[i%list.length]
  const drafts=Array.from({length:30},(_,i)=>M.rivalDraft({...Object.fromEntries(Object.entries(options).map(([k,list],n)=>[k,pick(list,Math.floor(i/(1+n%3))+n)])),seed:1000+i}))
  for(const draft of drafts){
    const {human,config}=M.rivalConfig(draft),map=M.rivalMap(draft)
    assert.equal(config.sides,draft.rivals+1)
    assert.equal(new Set(config.races).size,config.sides)
    assert.equal(human,draft.order==='first'?0:draft.order==='last'?draft.rivals:human)
    assert.ok(human>=0&&human<config.sides)
    assert.deepEqual([map.w,map.h],draft.size===3?[33,25]:[41,31])
    // The player's army is side 0 on the preview too.
    const lords=map.spawns.filter(u=>u.type==='leader')
    assert.deepEqual(lords.map(u=>u.side).sort(),config.races.map((_,i)=>i))
    for(let seat=0;seat<config.sides;seat++){
      const {options,usual,steps,bonus,most}=brain.plan(config,seat,'archived'),wide=brain.plan(config,seat,'wide')
      assert.ok(options.includes(usual)&&options.includes('base'))
      assert.deepEqual([steps,bonus,wide.steps],[[[0,4],[4,8]],.05,[[0,2],[6,4],[3,8]]])
      assert.deepEqual([wide.options.slice(0,options.length),wide.usual],[options,usual])
      assert.ok(wide.options.length>=options.length+plans.length+older.length&&new Set(wide.options).size===wide.options.length)
      // The number that the progress is measured by. Openings that lead to the same games need fewer.
      for(const plan of [{options,usual,steps,bonus,most},wide]){
        let n=0
        narrow(plan,(o,d)=>(n++,{chance:plan.options.indexOf(o)/99,hash:o+d}))
        assert.equal(n,plan.most)
      }
      assert.ok(wide.most<most*2)
    }
  }
  assert.equal(brain.plan(M.rivalConfig(drafts[0]).config,0,'plain'),null)
  assert.deepEqual(wider('x/limited/x').slice(0,4),['guild+caravan','guild+foundry','line+caravan','line+foundry'])
  // Races that the player has set stay where they are, whoever goes first.
  for(const order of options.order){
    const {human,config}=M.rivalConfig(M.rivalDraft({rivals:3,order,peoples:[5,-1,0,-1],seed:4}))
    const race=side=>config.races[(human+side)%4]
    assert.deepEqual([race(0),race(2)],[5,0])
  }
  // Anything unknown in a stored draft falls back to a playable one.
  const odd=M.rivalDraft({rivals:9,level:'none',size:0,peoples:[1,2],seed:-4,extra:1})
  assert.deepEqual([odd.rivals,odd.level,odd.size,odd.peoples,'extra' in odd],[1,'archived',3,[-1,-1,-1,-1],false])
  assert.ok(Number.isInteger(odd.seed)&&odd.seed>=0)
})

// The lord of `side` with one hit point left beside a fresh unit of the army that is to move.
function corner(match,side){
  const point=match.point(),{units}=point.s,victim=units.find(u=>u.side===side&&u.type==='leader')
  const taken=p=>units.some(u=>u.x===p.x&&u.y===p.y&&(u.z??0)===(p.z??0))
  const spot=M.neighbors(victim.x,victim.y,victim.z).find(p=>!taken(p)&&!['w','m'].includes(M.mapOf(match.state()).tiles?.[p.y]?.[p.x]))
  const killer=units.find(u=>!u.side&&u.type!=='leader')
  victim.hp=1
  Object.assign(killer,{x:spot.x,y:spot.y,z:spot.z??0,mp:3,acted:false})
  match.back(point)
  return {id:killer.id,target:victim.id}
}
// Strike until the lord has fallen. Every blow of a unit costs it its action, so it gets it back.
function strike(match,side){
  for(let i=0;i<40&&!match.over&&match.state().units.length;i++){
    const {id,target}=corner(match,side)
    assert.ok(match.act({kind:'attack',id,target}),'No attack')
    if(!match.point().s.units.some(u=>u.id===target))return true
  }
  return match.over
}
const table=(races,human,more={})=>({config:{seed:77,sides:races.length,races,mode:'war',size:3,victory:'leaders',fog:'off',richness:2,...more},human,salt:5})

test('The player is always side 0, whoever moves, and may take a step back',()=>{
  const match=brain.match(table([2,4,0],1)),first=match.state()
  // Seat 0 moves first, seen from seat 1 that is the last of the two rivals.
  assert.deepEqual([match.turn,first.side,first.round],[0,2,1])
  assert.deepEqual([0,1,2].map(side=>M.townRace(first,side)),[4,0,2])
  // A move of the rival arrives under its own colour.
  const point=match.point(),mover=point.s.units.find(u=>!u.side&&M.moves(point.s,u.id).length),[to]=M.moves(point.s,mover.id)
  const events=match.act({kind:'move',id:mover.id,x:to.x,y:to.y,z:to.z??0})
  assert.ok(events.length)
  assert.equal(match.state().units.find(u=>u.id===mover.id).side,2)
  for(const e of events)if(Number.isInteger(e.side))assert.equal(e.side,2)
  // Nothing happens on an illegal command, and nobody may move the units of others.
  const before=JSON.stringify(match.state())
  const foreign=match.state().units.find(u=>!u.side)
  for(const a of [{kind:'move',id:foreign.id,x:foreign.x,y:foreign.y+1,z:0},{kind:'nonsense'},{},{kind:'attack',id:mover.id,target:foreign.id}])
    assert.equal(match.act(a),null)
  assert.equal(JSON.stringify(match.state()),before)
  match.act({kind:'end'})
  assert.deepEqual([match.turn,match.state().side],[1,0])
  // The step back of the player.
  const start=match.point(),mine=JSON.stringify(match.state()),own=match.state().units.find(u=>!u.side&&M.moves(match.state(),u.id).length)
  const step=M.moves(match.state(),own.id)[0]
  assert.ok(match.act({kind:'move',id:own.id,x:step.x,y:step.y,z:step.z??0}))
  assert.notEqual(JSON.stringify(match.state()),mine)
  match.back(start)
  assert.equal(JSON.stringify(match.state()),mine)
  match.close()
})

test('Won, lost and drawn matches end as such for the player at the screen',()=>{
  // One against one, the player strikes first.
  const won=brain.match(table([0,1],0))
  assert.ok(strike(won,1))
  assert.deepEqual([won.state().phase,won.state().reason,won.over,won.result().winner],['won','expedition',true,0])
  assert.equal(won.act({kind:'end'}),null)
  won.close()
  // The same blow by the rival.
  const lost=brain.match(table([0,1],1))
  assert.ok(strike(lost,1))
  assert.deepEqual([lost.state().phase,lost.state().reason,lost.over],['lost','fallen',true])
  lost.close()
  // Three armies: the player is out, the other two are still at it.
  const out=brain.match(table([0,1,2],1))
  assert.ok(strike(out,1))
  assert.deepEqual([out.state().phase,out.state().reason,out.over],['lost','fallen',false])
  assert.equal(out.result().outAt[1],1)
  out.close()
  // Three armies: one rival is out, the match goes on.
  const on=brain.match(table([0,1,2],0))
  assert.ok(strike(on,1))
  assert.deepEqual([on.state().phase,on.over,on.result().outAt],['playing',false,[null,1,null]])
  assert.ok(!on.state().units.some(u=>u.side===1))
  on.close()
  // Where every unit has to go, an army fights on without its lord.
  const headless=brain.match(table([0,1],1,{victory:'eliminate'}))
  assert.ok(strike(headless,1))
  assert.deepEqual([headless.state().phase,headless.over],['playing',false])
  assert.ok(headless.state().units.some(u=>!u.side)&&!headless.state().units.some(u=>!u.side&&u.type==='leader'))
  headless.close()
  // Nobody has won when the time is up.
  const late=brain.match(table([0,1],0)),point=late.point()
  point.s.round=M.mapOf(late.state()).limit
  late.back(point)
  assert.ok(late.act({kind:'end'}))
  assert.equal(late.state().phase,'playing')
  assert.ok(late.act({kind:'end'}))
  assert.deepEqual([late.state().phase,late.state().reason,late.over],['lost','timeout',true])
  late.close()
})

// The lord of the army that is to move, with one hit point left, attacks until a counter strike fells it.
function stumble(match){
  const start=match.point()
  for(let i=1;i<200;i++){
    const point=structuredClone(start),{units}=point.s,lord=units.find(u=>!u.side&&u.type==='leader'),foe=units.find(u=>u.side===1&&u.type!=='leader')
    const spot=M.neighbors(lord.x,lord.y,lord.z).find(p=>!units.some(u=>u.x===p.x&&u.y===p.y&&(u.z??0)===(p.z??0))&&!['w','m'].includes(M.mapOf(match.state()).tiles?.[p.y]?.[p.x]))
    lord.hp=1
    Object.assign(foe,{x:spot.x,y:spot.y,z:spot.z??0})
    point.s.rng=start.s.rng+7919*i>>>0
    match.back(point)
    const events=match.act({kind:'attack',id:lord.id,target:foe.id})
    if(events.some(e=>e.kind==='death'&&e.id===lord.id))return events
  }
  assert.fail('The lord never fell')
}

test('The page hears of every army that falls, once and under its own colour',()=>{
  // The army right behind the death that has beaten it.
  const told=events=>{
    const kinds=events.map(e=>e.kind),i=kinds.indexOf('rout')
    assert.deepEqual([kinds.filter(k=>k==='rout').length,kinds[i-1]],[1,'death'],kinds.join())
    return events[i].side
  }
  // Struck down by another army: the engine says so itself.
  const struck=brain.match(table([0,1,2],0))
  let events
  do{
    const {id,target}=corner(struck,2)
    events=struck.act({kind:'attack',id,target})
  }while(!events.some(e=>e.kind==='death'))
  assert.equal(told(events),2)
  struck.close()
  // Fallen in its own turn, of which the engine only reports the death. The player's lord, a rival's, the last rival's.
  for(const [races,human,phase] of [[[0,1,2],0,'lost'],[[0,1,2],2,'playing'],[[0,1],1,'won']]){
    const match=brain.match(table(races,human)),n=races.length
    assert.equal(told(stumble(match)),(n-human)%n)
    assert.deepEqual([match.state().phase,match.result().outAt[0]],[phase,1])
    match.close()
  }
  // An army that fights on without its lord has not fallen yet.
  const headless=brain.match(table([0,1,2],2,{victory:'eliminate'}))
  assert.ok(!stumble(headless).some(e=>e.kind==='rout'))
  headless.close()
})

// The player's own turn in the hands of the ordinary AI.
function own(match){
  for(let i=0;i<30&&match.state.phase==='playing'&&!match.state.side;i++){
    const a=M.ai(match.state)
    if(!a||a.kind==='end'||!match.act(a))break
  }
  if(match.state.phase==='playing'&&!match.state.side)match.act({kind:'end'})
}
async function rivals(match){
  while(match.state.phase==='playing'&&match.state.side){
    const a=await match.next()
    assert.ok(match.act(a),'Refused '+JSON.stringify(a))
  }
}
const bare=s=>JSON.stringify({...s,ffaId:0})
// A match whose dice are always the same.
const open=(draft,watch)=>{
  const setup=M.rivalSetup(M.rivalDraft(draft))
  setup.streams=setup.streams.map((list,seat)=>list?.map((_,i)=>1000*seat+i)??null)
  return M.rivalMatch({setup:{...setup,salt:20261224}},watch)
}

test('A match that is opened again goes on like one that was never closed',async()=>{
  for(const draft of [{rivals:1,level:'archived',seed:12,order:'last',fog:'all'},{rivals:2,level:'plain',seed:15,mode:'city',pace:'one',order:'random'}]){
    const match=open(draft),saves=[]
    await rivals(match)
    while(match.state.phase==='playing'&&match.state.round<=7){
      saves.push(copy(match.store()))
      own(match)
      if(match.state.round===4&&match.state.side)saves.push(copy(match.store()))
      await rivals(match)
    }
    const whole=copy(match.store()),end=bare(match.state)
    // Without threads there is no thinking ahead, and the match says so.
    assert.equal(match.spare,draft.level!=='plain')
    assert.equal(match.progress(),null)
    match.close()
    for(const save of saves.filter((_,i)=>i%2===1)){
      const again=M.rivalMatch(save)
      assert.equal(again.commands,save.trace.length)
      while(again.commands<whole.trace.length){
        const want=whole.trace[again.commands]
        if(again.state.side)assert.deepEqual(copy(await again.next()),want)
        assert.ok(again.act(want))
      }
      assert.equal(bare(again.state),end)
      assert.deepEqual(copy(again.store()),whole)
      again.close()
    }
  }
})

test('A step can be taken back only if it has shown nothing',()=>{
  const match=open({rivals:1,level:'plain',seed:23,fog:'partial'}),{state}=match
  const steps=state.units.filter(u=>!u.side).flatMap(u=>M.moves(state,u.id).map(p=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})))
  const seen={quiet:0,news:0}
  for(const a of steps){
    const start=JSON.stringify(match.state),fog=JSON.stringify(match.state.fog)
    assert.ok(match.act(a))
    const quiet=JSON.stringify(match.state.fog)===fog&&match.state.rng===state.rng
    assert.equal(match.canUndo,quiet)
    seen[quiet?'quiet':'news']++
    if(!quiet){
      assert.equal(match.undo(),null)
      break
    }
    assert.equal(JSON.stringify(match.undo()),start)
    assert.deepEqual([match.commands,match.canUndo],[0,false])
  }
  assert.ok(seen.quiet&&seen.news,JSON.stringify(seen))
  match.close()
})

test('Altered records are refused, and a match counts once',async()=>{
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{store.set(k,String(v))}}
  const had=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  try{
    const match=open({rivals:1,level:'plain',seed:9})
    for(let i=0;i<2;i++){own(match);await rivals(match)}
    const good=copy(match.store())
    M.rivalMatch(copy(good)).close()
    const change=f=>{const raw=copy(good);f(raw);return raw}
    for(const [name,f] of Object.entries({
      'a missing command':r=>r.trace.splice(r.trace.findIndex(a=>a.kind==='end'),1),'a foreign command':r=>r.trace.splice(2,0,{kind:'attack',id:1,target:2}),
      'no commands':r=>{r.trace='none'},'another map':r=>{r.setup.config.seed++},'more resources':r=>{r.setup.config.richness=3},
      'another seat':r=>{r.setup.human=1},'the dice of a rival gone':r=>{r.setup.streams[1]=null},'another level':r=>{r.setup.level='wide'},
      'a draft of its own':r=>{r.setup.draft.size=5},'another version':r=>{r.rival=2},'nothing':r=>{delete r.setup},
    }))assert.throws(()=>M.rivalMatch(change(f)).close(),name)
    assert.throws(()=>M.rivalMatch(null))
    // Playouts and an opening that no rival could have.
    const thinking=open({rivals:1,level:'archived',seed:9}),plan=copy(thinking.store())
    thinking.close()
    for(const f of [r=>{r.openings={1:'nonsense'}},r=>{r.thoughts={1:[['base',0,'end',2,9,'0123456789abcdef']]}},r=>{r.thoughts={1:[['<b>',0,'end',1,9,'0123456789abcdef']]}}]){
      const raw=copy(plan)
      f(raw)
      assert.throws(()=>M.rivalMatch(raw).close())
    }
    // Resigning ends the match, also after it is loaded again. It goes into the score sheet once.
    assert.deepEqual(M.rivalScores().plain,[0,0,0])
    M.countRival(match)
    assert.deepEqual(M.rivalScores().plain,[0,0,0])
    match.resign()
    assert.deepEqual([match.state.phase,match.state.reason,match.canUndo],['lost','resigned',false])
    M.countRival(match)
    M.countRival(match)
    const again=M.rivalMatch(copy(match.store()))
    assert.deepEqual([again.state.phase,again.state.reason,again.store().over],['lost','resigned',true])
    M.countRival(again)
    assert.deepEqual(M.rivalScores(),{plain:[0,1,0],archived:[0,0,0],wide:[0,0,0]})
    store.set('mistvale:rival:record','{"plain":[1,"x",0],"wide":[2,3,4]}')
    assert.deepEqual(M.rivalScores(),{plain:[0,0,0],archived:[0,0,0],wide:[2,3,4]})
    again.close()
    match.close()
  }finally{
    if(had)Object.defineProperty(globalThis,'localStorage',had)
    else delete globalThis.localStorage
  }
})

// The troops that Dawnfolk and Duskborn have in common. The campaigns give the player weaker foes for the same price.
const common=['leader','infantry','archer','priest','rider','mage']
const force=u=>{const {hp,mp,heal,cost,attacks}=M.stats(u);return [hp,mp,heal,cost,attacks.map(a=>[a.damage,a.strikes])]}
// Counts how often the strength of a common troop of the Duskborn is looked up while `f` runs, and how often without the
// mark. A recruit gets the mark at the end of the command that brings it. So every command has to begin without a troop
// that lacks it.
async function lookups(f){
  const {baseRank,act}=M,n=[0,0]
  let busy=false
  M.act=(s,a)=>{
    n[1]+=s.units.filter(u=>!u.even).length
    busy=true
    try{return act(s,a)}finally{busy=false}
  }
  M.baseRank=u=>{
    if(common.includes(u.type)&&M.armyIndex(u)===1&&!u.tideLord&&!u.bookLord&&(u.even||!busy))n[+!u.even]++
    return baseRank(u)
  }
  try{await f()}finally{Object.assign(M,{baseRank,act})}
  return n
}

test('In a match the Duskborn are as strong as the Dawnfolk',async()=>{
  // The mark means something from the first such match on.
  M.evenMatch({units:[]})
  for(const type of common)for(const branch of [0,1,2]){
    const dawn={type,side:0,branch},dusk={type,side:1,branch},even={...dusk,even:true}
    assert.deepEqual(force(even),force(dawn))
    assert.deepEqual(force({...dawn,twilight:true,even:true}),force(dawn))
    assert.ok(M.stats(dusk).hp<M.stats(dawn).hp)
    // Everything else stays: names, looks, wards, and Dawnfolk with the mark.
    const rest=({hp,mp,heal,attacks,...r})=>JSON.stringify({...r,attacks:attacks.map(({damage,strikes,...a})=>a)})
    assert.equal(rest(M.stats(even)),rest(M.stats(dusk)))
    assert.equal(M.baseRank({...dawn,even:true}),M.baseRank(dawn))
  }
  for(const mode of ['war','city'])for(const order of ['first','last']){
    const match=open({rivals:2,level:'plain',seed:31,mode,order,peoples:[1,0,4,-1]})
    const dusk=s=>s.units.filter(u=>M.townRace(s,u.side)===1&&common.includes(u.type))
    assert.equal(match.setup.config.even,true)
    assert.ok(dusk(match.state).length>=3)
    for(const u of dusk(match.state))assert.deepEqual([u.even,u.hp,force(u)],[true,M.stats(u).hp,force({...u,side:0,twilight:false,even:false})])
    if(order==='first'){
      const {x,y,z=0}=M.recruitCells(match.state)[0]
      assert.ok(match.act({kind:'recruit',type:'infantry',x,y,z}))
      const guard=match.state.units.at(-1)
      assert.deepEqual([guard.type,guard.side,M.stats(guard).name.zh,guard.even,guard.hp,guard.mp],['infantry',0,'骸骨守卫',true,34,0])
    }
    // The rivals set up a board of their own when they move for the first time, and mark its troops right after.
    own(match)
    await rivals(match)
    // Bought, promoted and borrowed troops too, in the hands of the player and of the rivals, and whatever these imagine.
    const [marked,bare]=await lookups(async()=>{
      for(let i=0;i<4;i++){own(match);await rivals(match)}
    })
    assert.ok(marked>1000)
    assert.equal(bare,0)
    assert.ok(match.state.units.every(u=>u.even))
    assert.equal(M.stats(M.twilightUnit(match.state,{type:'infantry',side:0})).hp,34)
    match.close()
  }
})

test('A match from before that change goes on with the weaker Duskborn',async()=>{
  const setup=M.rivalSetup(M.rivalDraft({rivals:1,level:'plain',seed:31,peoples:[1,0,-1,-1]}))
  setup.streams=[null,Array.from({length:8},(_,i)=>i)]
  delete setup.config.even
  const old=M.rivalMatch({setup:{...setup,salt:7}}),guard=s=>s.units.find(u=>!u.side&&u.type==='infantry')
  assert.deepEqual([guard(old.state).hp,'even' in old.state,old.state.units.some(u=>u.even)],[30,false,false])
  for(let i=0;i<3;i++){own(old);await rivals(old)}
  const save=copy(old.store()),end=bare(old.state)
  assert.ok(!('even' in save.setup.config))
  old.close()
  const again=M.rivalMatch(save)
  assert.equal(bare(again.state),end)
  again.close()
  for(const even of [false,1,null])assert.throws(()=>M.rivalMatch({...save,setup:{...save.setup,config:{...save.setup.config,even}}}))
})

// Matches with the rules of supply-rules.js. `f` arranges the board before the first command.
function staged(f,more={supply:true}){
  const match=brain.match(table([0,1],0,more)),point=match.point()
  Object.assign(point.s.gold,{0:99})
  for(const k in point.s.eco.stocks[0])point.s.eco.stocks[0][k]=99
  f(point.s)
  match.back(point)
  return match
}
const troop=(s,type,side=0)=>s.units.find(u=>u.side===side&&u.type===type)
const build=(s,type)=>{s.eco.sites[M.mapOf(s).economy.plots.findIndex(p=>!p.home&&p.type===type)]={type,side:0,level:1,branch:0}}
// All free hexes of the surface where `u` can stand.
function grounds(s,u){
  const {w,h}=M.mapOf(s),list=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p={x,y,z:0}
    if(!s.units.some(v=>v!==u&&M.distance(v,p)===0)&&M.canStand(s,p,u))list.push(p)
  }
  return list
}

test('In a match a refill carries a troop further, but not into a blow',()=>{
  // The rider, the mage and the guard stand around one enemy. The first two have marched already.
  const arrange=s=>{
    const foe=troop(s,'infantry',1)
    for(const type of ['rider','mage','infantry']){
      const u=troop(s,type)
      Object.assign(u,grounds(s,u).find(p=>M.distance(p,foe)===1),{mp:type==='infantry'?M.stats(u).mp:0})
    }
    s.bag={elixir:1,tailwind:1,hourglass:1}
  }
  const match=staged(arrange),{state,act}=match,at=type=>troop(state(),type),foe=troop(state(),'infantry',1).id
  const hit=type=>({kind:'attack',id:at(type).id,target:foe}),curse=()=>({kind:'skill',id:at('mage').id,skill:'haze',target:foe})
  const {id:rider}=at('rider'),{id:mage}=at('mage')
  assert.ok(M.targets(state(),rider).includes(foe)&&M.skillTargets(state(),mage,'haze').includes(foe))
  assert.ok(act({kind:'use',id:rider,item:'elixir'}))
  assert.deepEqual([at('rider').mp,M.rushed(state(),at('rider')),M.rushed(state(),at('mage'))],[M.stats(at('rider')).mp,true,false])
  // The board offers no blow, the match accepts none, and the reason can be told.
  assert.deepEqual([M.targets(state(),rider),M.preview(state(),rider,foe),act(hit('rider'))],[[],null,null])
  assert.match(M.supplyReason(state(),hit('rider')).zh,/急行军.*下回合/)
  assert.ok(M.targets(state(),mage).includes(foe))
  assert.ok(M.moves(state(),rider).length)
  // The incense counts for those whom it moves on, so the guard may still strike.
  const before=match.point()
  assert.ok(act({kind:'use',id:rider,item:'tailwind'}))
  assert.deepEqual(state().units.filter(u=>u.rushed).map(u=>u.type).sort(),['mage','rider'])
  assert.deepEqual([M.skillTargets(state(),mage,'haze'),M.skillPreview(state(),mage,'haze',foe),act(curse()),act(hit('mage'))],[[],null,null,null])
  // Healing is no blow.
  assert.equal(M.supplyReason(state(),{kind:'skill',id:mage,skill:'heal'}),null)
  assert.ok(act(hit('infantry')))
  // The next turn begins with a clear mind, also for an enemy who counts the blows that may come.
  assert.ok(act({kind:'end'}))
  assert.ok(!match.point().s.units.some(u=>u.rushed))
  assert.ok(act({kind:'end'}))
  assert.equal(state().round,2)
  if(troop(state(),'infantry',1))assert.ok(M.targets(state(),rider).includes(foe)&&act(hit('rider')))
  // The hourglass gives back the attack, as it says.
  match.back(before)
  before.s.units.find(u=>u.id===rider).acted=true
  match.back(before)
  assert.ok(act({kind:'use',id:rider,item:'hourglass'})&&act(hit('rider')))
  match.close()
  // A guardian can still be won over, but not be struck.
  const tame=staged(s=>{
    arrange(s)
    const u=troop(s,'rider'),den=M.wildUnits(s).find(v=>!v.z)
    Object.assign(u,grounds(s,u).find(p=>M.distance(p,den)===1),{rushed:true})
  }),{id}=troop(tame.state(),'rider'),{wild:den}=M.wildUnits(tame.state()).find(v=>!v.z),info=M.wildInfo(tame.state(),den,id)
  assert.ok(info.ready&&info.adjacent&&info.previews.length&&!info.previews.some(Boolean))
  assert.equal(tame.act({kind:'encounter',id,den,decline:true}),null)
  assert.equal(!!tame.act({kind:'encounter',id,den}),info.tamed)
  tame.close()
  // Without the mark in the setup everything is as before.
  const old=staged(arrange,{}),{id:free}=troop(old.state(),'rider')
  assert.ok(old.act({kind:'use',id:free,item:'elixir'})&&old.act({kind:'attack',id:free,target:foe}))
  assert.ok(!old.state().units.some(u=>u.rushed))
  old.close()
})

test('The order to march and a skill that gives movement tire a troop as well',()=>{
  // A rider who has spent its movement beside an enemy, the wind guide Fiora behind it and a guard who has not moved yet.
  let origin=1
  while(M.heroVariant('fiora',origin).quality)origin++
  const match=staged(s=>{
    const foe=troop(s,'infantry',1),u=troop(s,'rider'),guard=troop(s,'infantry')
    Object.assign(u,grounds(s,u).find(p=>M.distance(p,foe)===1),{mp:0})
    Object.assign(guard,grounds(s,guard).find(p=>M.distance(p,u)===1&&M.distance(p,foe)===1))
    const p=grounds(s,u).find(p=>M.distance(p,u)===2&&M.distance(p,foe)>1)
    M.spawn(s,{...p,side:0,type:'sunwing',hero:{id:'fiora',level:1,xp:0,talents:{},origin}})
    s.commands[0]={points:5,used:false}
  }),{state,act}=match,start=match.point(),ids=type=>troop(state(),type).id
  const [rider,guard,guide,foe]=[ids('rider'),ids('infantry'),ids('sunwing'),troop(state(),'infantry',1).id],hit={kind:'attack',id:rider,target:foe}
  const tired=()=>state().units.filter(u=>u.rushed).map(u=>u.id),mp=()=>state().units.find(u=>u.id===rider).mp
  for(const order of ['ward','charge']){
    assert.ok(act({kind:'order',order,id:rider}),order)
    assert.deepEqual([tired(),M.targets(state(),rider).includes(foe)],[[],true],order)
    match.back(start)
  }
  const wind={kind:'skill',id:guide,skill:'art_fiora',target:rider}
  assert.match(M.skillPreview(state(),guide,'art_fiora',rider).detail.zh,/移动力 \+3 · 下回合才能攻击/)
  for(const order of [{kind:'order',order:'march',id:rider},wind]){
    assert.ok(act(order),order.kind)
    assert.deepEqual([tired(),mp(),M.targets(state(),rider),act(hit)],[[rider],3,[],null],order.kind)
    // The guard had all its movement left.
    assert.ok(M.targets(state(),guard).includes(foe))
    match.back(start)
  }
  assert.ok(act(hit))
  match.close()
})

test('In a match drill, studies and gear reach troops within three hexes of a site of their army',()=>{
  const match=staged(()=>{}),{s}=match.point(),{villages,sources,plots}=M.mapOf(s).economy,home=M.economy.keep(s,0)
  match.close()
  s.eco.owners=s.eco.owners.map(()=>-1)
  const ground=grounds(s,troop(s,'leader')),supplied=p=>M.supplied(s,{...p,side:0})
  // Only the hexes around one site at a time count. Nobody else is near.
  const reach=(p,had=[])=>[1,2,3,4,5].map(n=>{
    const ring=ground.filter(q=>M.distance(p,q)===n&&had.every(o=>M.distance(o,q)>3)).map(supplied)
    assert.ok(ring.length&&ring.every(x=>x===ring[0]),n+' hexes from '+JSON.stringify(p))
    return ring[0]
  })
  const near=[true,true,true,false,false],none=[false,false,false,false,false],far=list=>list.findIndex(p=>!p.z&&M.distance(p,home)>8)
  assert.deepEqual(reach(home),near)
  const village=villages[far(villages)],source=far(sources),plot=far(plots)
  assert.deepEqual(reach(village,[home]),none)
  s.villages[M.villageKey(village)]=1
  assert.deepEqual(reach(village,[home]),none)
  s.villages[M.villageKey(village)]=0
  assert.deepEqual(reach(village,[home]),near)
  delete s.villages[M.villageKey(village)]
  for(const [site,own] of [[sources[source],side=>{s.eco.owners[source]=side}],[plots[plot],side=>{s.eco.sites[plot]=side<0?null:{type:plots[plot].type,side,level:1,branch:0}}]])
    for(const side of [-1,1,0,-1]){
      own(side)
      assert.deepEqual(reach(site,[home]),side?none:near)
    }
  // Nothing leaves a keep on which an enemy stands.
  const {x,y,z=0}=home
  s.units=s.units.filter(u=>M.distance(u,home))
  Object.assign(troop(s,'rider',1),{x,y,z})
  assert.deepEqual(reach(home),none)
})

test('A site that has just been won supplies nobody until the next turn',()=>{
  // Otherwise a raider could step on the deposit beside a keep and be armed and drilled there, right before the blow.
  const {villages,sources,plots}=M.mapOf(staged(()=>{}).point().s).economy
  const wins={
    village:[villages,(s,i)=>{delete s.villages[M.villageKey(villages[i])]}],
    source:[sources,(s,i)=>{s.eco.owners[i]=1}],
    building:[plots,(s,i)=>{s.eco.sites[i]={type:plots[i].type,side:1,level:1,branch:0}}],
  }
  for(const [name,[list,prepare]] of Object.entries(wins)){
    let site
    const match=staged(s=>{
      const home=M.economy.keep(s,0),i=list.findIndex(p=>!p.z&&M.distance(p,home)>8)
      build(s,'academy')
      s.bag={cloak:1}
      prepare(s,i)
      site=list[i]
      const u=troop(s,'rider')
      Object.assign(u,grounds(s,u).find(p=>M.distance(p,site)===1))
      assert.ok(!M.supplied(s,u)&&!M.rushed(s,u),name)
    }),{act}=match,{id}=troop(match.state(),'rider'),equip={kind:'equip',id,item:'cloak'},train={kind:'economy',op:'train',type:'vigor',id}
    const start=match.point(),why=()=>M.supplyReason(match.state(),equip)?.zh
    assert.match(why(),/据点 3 格以内/)
    assert.ok(act({kind:'move',id,x:site.x,y:site.y}),name)
    assert.ok(M.townSites(match.state()).some(p=>p.side===0&&M.distance(p,site)===0),name)
    assert.match(why(),/新占或新建的据点，下回合才有补给/)
    assert.deepEqual([act(equip),act(train)],[null,null],name)
    const won=match.point()
    // A move that is taken back leaves no trace.
    match.back(start)
    assert.match(why(),/据点 3 格以内/)
    match.back(won)
    assert.ok(act({kind:'end'})&&act({kind:'end'}),name)
    assert.deepEqual([match.turn,why()],[0,undefined],name)
    assert.ok(act(equip)&&act(train),name)
    match.close()
  }
  // The same holds for a building of one's own that has only just been put up.
  let type
  const match=staged(s=>{
    const u=troop(s,'rider'),ground=grounds(s,u)
    build(s,'academy')
    s.bag={cloak:1}
    const plot=plots.find((p,i)=>p.home===0&&!s.eco.sites[i]&&ground.some(q=>M.distance(p,q)<=3&&!M.supplied(s,{...q,side:0})))
    type=plot.type
    Object.assign(u,ground.find(q=>M.distance(plot,q)<=3&&!M.supplied(s,{...q,side:0})))
  }),{act}=match,{id}=troop(match.state(),'rider'),equip={kind:'equip',id,item:'cloak'},train={kind:'economy',op:'train',type:'vigor',id}
  const why=()=>M.supplyReason(match.state(),equip)?.zh
  assert.match(why(),/据点 3 格以内/)
  assert.ok(act({kind:'economy',op:'build',type}))
  assert.match(why(),/新占或新建的据点，下回合才有补给/)
  assert.deepEqual([act(equip),act(train)],[null,null])
  assert.ok(act({kind:'end'})&&act({kind:'end'}))
  assert.equal(why(),undefined)
  // An upgrade is no new site.
  const {plots:all}=M.mapOf(match.state()).economy,index=all.findIndex((p,i)=>p.home===0&&p.type===type&&match.state().eco.sites[i])
  assert.ok(act({kind:'economy',op:'upgrade',type,index,branch:1}))
  assert.equal(why(),undefined)
  assert.ok(act(equip)&&act(train))
  match.close()
})

test('A troop without supply is refused everywhere, and told why',()=>{
  const orders=(hero,archer,skill)=>({
    equip:{kind:'equip',id:archer,item:'cloak'},train:{kind:'economy',op:'train',type:'vigor',id:archer},learn:{kind:'learn',id:archer,skill},
    level:{kind:'levelHero',id:hero,method:'resources'},unequip:{kind:'unequip',id:hero},
  })
  for(const away of [false,true]){
    const match=staged(s=>{
      build(s,'hall')
      build(s,'academy')
      s.bag={cloak:2,prism:1}
    }),{act}=match
    const [{id:hero}]=act({kind:'hireHero',hero:M.heroOffers(match.state()).find(o=>!o.reason).id}),{id:archer}=troop(match.state(),'archer')
    assert.ok(act({kind:'equip',id:hero,item:'prism'}))
    const start=match.point()
    for(const id of [hero,archer]){
      const u=start.s.units.find(u=>u.id===id)
      Object.assign(u,{acted:false},away?grounds(start.s,u).find(p=>!M.supplied(start.s,{...p,side:0})):{})
    }
    match.back(start)
    const state=match.state(),unit=id=>state.units.find(u=>u.id===id),skill=M.studyList({...state,supply:false},unit(archer)).find(k=>!k.reason).id
    const list=orders(hero,archer,skill),point=match.point()
    for(const [name,order] of Object.entries(list)){
      assert.equal(/据点 3 格以内/.test(M.supplyReason(state,order)?.zh),away,name)
      const cost=JSON.stringify([state.gold,state.bag,state.eco.stocks]),done=act(order)
      assert.equal(!!done,!away,name)
      if(away)assert.equal(JSON.stringify([match.state().gold,match.state().bag,match.state().eco.stocks]),cost)
      match.back(point)
    }
    // What the dialogs ask before they offer a button.
    assert.equal(M.usable(state,unit(archer),'cloak'),!away)
    assert.equal(!!M.economy.quote(state,list.train),!away)
    assert.equal(M.studyList(state,unit(archer)).some(k=>!k.reason),!away)
    const ways=Object.fromEntries(M.heroUpgrade(state,unit(hero)).methods.map(m=>[m.id,m.reason?.zh??'']))
    assert.deepEqual([/3 格以内/.test(ways.resources),/3 格以内/.test(ways.xp)],[away,false])
    // The quartermaster passes over them, and leaves them what they wear.
    assert.equal(M.gearCandidates(state,'cloak').some(c=>[hero,archer].includes(c.unit.id)),!away)
    act({kind:'autoEquip',scope:'all',id:hero,replace:true})
    const {gear}=match.state().units.find(u=>u.id===hero),bow=match.state().units.find(u=>u.id===archer).gear
    if(away)assert.deepEqual([gear,bow],['prism',undefined])
    else assert.ok(gear&&bow)
    match.close()
  }
})

test('The rivals keep to these rules and never plan with a refill',()=>{
  // The recorded game was decided by four rounds of incense. The same rivals, the same map and dice, with the rules.
  const {config,seat,arm,salt}=records.game,human=1-seat,{recipes}=M.economy,brews=copy(recipes)
  const play=config=>{
    const match=brain.match({config,human,salt}),host=brain.host({config,human,salt}),used=[]
    while(!match.over){
      const turn=match.turn,round=match.state().round
      for(const a of host.turn({seat:turn,arm:turn===seat?arm:'base',point:match.point()})){
        if(['elixir','tailwind'].includes(a.item??a.type))used.push(round)
        assert.ok(match.act(a),'Refused '+JSON.stringify(a))
      }
      assert.deepEqual(copy(recipes),brews)
    }
    const {rounds}=match.result()
    host.close()
    match.close()
    return {used,rounds}
  }
  const old=play(config),now=play({...config,supply:true})
  assert.ok(old.used.length>4)
  assert.deepEqual(now.used,[])
  assert.ok(now.rounds>old.rounds)
  // An army that fights on without its lord asks the adviser of the campaigns, who must not send it on errands either.
  const orphan=staged(s=>{
    const u=troop(s,'archer')
    s.units=s.units.filter(v=>v.side||v===u)
    build(s,'academy')
    build(s,'quarry')
    s.gold[0]=0
    // Enough for a lesson in health and for nothing else.
    Object.assign(s.eco.stocks[0],{wood:0,stone:3,metal:0,gem:1,crystal:0})
    Object.assign(u,{hp:9},grounds(s,u).find(p=>!M.supplied(s,{...p,side:0})))
  },{mode:'city',victory:'eliminate',buildings:2,supply:true}),state=orphan.state()
  assert.equal(M.ecoAI({...state,supply:false})?.op,'train')
  assert.notEqual(M.ecoAI(state)?.op,'train')
  orphan.close()
})

test('A rival marches on only where nobody is near',()=>{
  const plan=(away,used=false)=>{
    const match=staged(s=>{
      const foe=troop(s,'infantry',1),u=troop(s,'rider'),{reach}=M.stats(u)
      s.units=[u,troop(s,'leader'),troop(s,'leader',1),foe]
      Object.assign(u,grounds(s,u).find(p=>M.distance(p,foe)===3+reach+away&&M.distance(p,troop(s,'leader',1))>=3+reach+away),{mp:0})
      s.commands[0]={points:5,used}
    }),v=match.state(),{id}=troop(v,'rider'),seen=[],march={kind:'order',order:'march',id}
    const turn=M.supplyPlayer(()=>({next(v){seen.push(v.commands[0].used);return v.commands[0].used&&!used?{kind:'end'}:march}}))(v),answer=turn.next(v)
    assert.equal(v.commands[0].used,used)
    match.close()
    return [answer.kind,seen]
  }
  assert.deepEqual(plan(0),['end',[false,true]])
  assert.deepEqual(plan(1),['order',[false]])
  // Asked once only, whatever the answer is.
  assert.deepEqual(plan(0,true),['order',[true]])
})

test('A rival that aims without asking for targets is asked again',()=>{
  const match=staged(s=>{
    const foe=troop(s,'infantry',1),u=troop(s,'rider')
    Object.assign(u,grounds(s,u).find(p=>M.distance(p,foe)===1),{rushed:true})
  }),v=match.state(),{id}=troop(v,'rider'),target=troop(v,'infantry',1).id,blow={kind:'attack',id,target,attack:0}
  const spent=v=>v.units.filter(u=>u.acted).map(u=>u.id),seen=[],before=copy(v)
  const eager=M.supplyPlayer(()=>({next(v){seen.push(spent(v));return spent(v).length?{kind:'recruit'}:blow}}))
  assert.deepEqual([eager(v).next(v),seen],[{kind:'recruit'},[[],[id]]])
  // Whoever insists has finished its turn, and the board that it was shown stays as it was.
  assert.deepEqual(M.supplyPlayer(()=>({next:()=>blow}))(v).next(v),{kind:'end'})
  assert.deepEqual(copy(v),before)
  // An order that the rules allow passes at once.
  assert.deepEqual(M.supplyPlayer(()=>({next:()=>({kind:'move',id})}))(v).next(v),{kind:'move',id})
  match.close()
})

test('New matches have these rules and three town actions a turn, older ones go on without',async()=>{
  assert.deepEqual([M.rivalDraft().pace,M.rivalConfig(M.rivalDraft()).config.townLimits,M.rivalConfig(M.rivalDraft()).config.supply],['some',{actions:3,trade:2,build:2,train:1},true])
  const setup=M.rivalSetup(M.rivalDraft({rivals:1,level:'plain',seed:31,pace:'free'}))
  setup.streams=[null,Array.from({length:8},(_,i)=>i)]
  delete setup.config.supply
  const old=M.rivalMatch({setup:{...setup,salt:7}})
  assert.ok(!('supply' in old.state))
  for(let i=0;i<3;i++){own(old);await rivals(old)}
  const save=copy(old.store()),end=bare(old.state)
  assert.ok(!('supply' in save.setup.config))
  old.close()
  const again=M.rivalMatch(save)
  assert.equal(bare(again.state),end)
  again.close()
  for(const supply of [false,1,null])assert.throws(()=>M.rivalMatch({...save,setup:{...save.setup,config:{...save.setup.config,supply}}}))
  // Unlimited town actions were what the dialog began with. They do not outlive the match, everything else does.
  const next=setup=>M.rivalDraft(M.rivalNext(setup)),{draft}=setup
  assert.deepEqual(next(setup),{...draft,pace:'some'})
  assert.deepEqual(next({...setup,draft:{...draft,pace:'one'}}),{...draft,pace:'one'})
  assert.deepEqual(next(M.rivalSetup(draft)),draft)
  assert.equal(next(undefined).pace,'some')
})

// Has to stay last, after matches and rivals have run on this page.
test('The other modes play as if the rivals had never been there',()=>assert.deepEqual(others(),untouched))
