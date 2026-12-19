// One verified winning intervention chain per training map. These are
// historical witnesses, not held-out games or new simulations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'
import {exploration} from './mistvale-evolution-adaptive-restart.mjs'
import {tree,lineage} from './mistvale-evolution-adaptive-tree.mjs'

const base=join(root,'training/mistvale/evolution/adaptive')
const id=t=>t.stage+'-'+t.i
const scripts=names=>names.map(k=>'mistvale-'+k+'.mjs')
function sources(){
  const engine=simulation()
  const original=version(scripts(['parallel','v13-auto-jobs','v13-auto-planner',
    ...['kernel','rescue','frontier','sortie','confirm','openings','known-forts','recruit-menu',
      'residual-input','explore','expeditions','adaptive-town','adaptive-input','adaptive-menu',
      'adaptive-tree','adaptive-planner','adaptive'].map(k=>'evolution-'+k)]))
  const restart=version(scripts(['known-forts','adaptive-input','adaptive-town','adaptive-menu',
    'adaptive-tree','adaptive-planner','adaptive-restart','confirm','rescue','sortie','recruit-menu']
    .map(k=>'evolution-'+k)))
  return [digest([engine,original]),digest([engine,restart])]
}

// Pin the completed summaries, including discarded arms and their terminal
// hashes. Later extensions of the same directories cannot change this cohort.
function archive(name,until,source,hash){
  const dir=join(base,name),cfg=read(join(dir,'config.json')),book=read(join(dir,'until-'+until+'.json'))
  assert.equal(digest(book),hash,'Changed training archive '+name)
  assert.equal(cfg.source,source,'Changed search implementation '+name)
  assert.equal(book.key,digest(cfg))
  assert.equal(book.until,until)
  return {dir,cfg,book,hash}
}
function studies(){
  const [source,resumed]=sources()
  const hard=archive('hard',12,source,'8ee36c75d1e19b406dde3e39d69edeed6aba129b424aa97dc6b5e47ee4829f96')
  const restart=archive('hard/restart-12',15,resumed,'5bd2089c0a9ef11cdb7bb5911bf9de9a85f0784452e2812a601c923da51c9748')
  const river=archive('river-6-vs-hard-6-budget-4',4,source,'8e529c02b0ca316c7609714d950a42f8a173e9796939986791c0bf2fdcaca02e')
  assert.equal(hard.cfg.panel,'hard')
  assert.equal(river.cfg.panel,'river-6')
  assert.equal(river.cfg.cap,river.book.until)
  const training=read(join(hard.dir,'until-6.json'))
  assert.equal(training.key,hard.book.key)
  assert.equal(training.until,6)
  assert.equal(river.cfg.training,digest(training))
  assert.deepEqual(river.cfg.prior,training.table)
  const jobs=hard.cfg.tasks.flatMap((job,k)=>{
    const {win,link,spent}=hard.book.games[k].plain
    return win?[]:[{job,link,spent}]
  })
  assert.deepEqual(restart.cfg,{source:resumed,origin:hard.book.key,archive:hard.hash,prefix:12,jobs})
  assert.deepEqual(restart.book.games.map(g=>g.id),jobs.map(x=>id(x.job)))
  return {hard,restart,river}
}

function panel(data){
  const input=adaptiveInput(data.cfg.panel)
  assert.equal(input.hash,data.cfg.input)
  assert.deepEqual(input.tasks,data.cfg.tasks)
  return input
}

// A read-only slot never calls the tree's generator. Its inspection pass
// reconstructs every parent trace and checks the planner's actual choices.
function proof(input,{task,study,game,arm,ref,cap,restart}){
  const resumed=arm==='restart',key=study.book.key,folder=id(task)
  const original=resumed?'plain':arm,prior=arm==='guided'?study.cfg.prior:{}
  const history=[],prefix=restart?.cfg.prefix
  const info=resumed?restart.cfg.jobs.find(t=>id(t.job)===folder):undefined
  let link=digest([key,task,original]),restored=0
  function slot(k){
    const tail=resumed&&k>prefix
    const file=tail?join(restart.dir,'games',folder,k+'.json.gz'):
      join(study.dir,'games',folder,original+'-'+k+'.json.gz')
    const {prev,data,cost,hash}=packed(file)
    assert.equal(prev,link,'Broken parent link '+file)
    link=digest([link,data,cost])
    assert.equal(hash,link,'Corrupt search node '+file)
    restored+=cost
    history.push(data)
    if(resumed&&k===prefix){
      assert.equal(link,info.link)
      assert.equal(restored,game.plain.restored)
      assert.equal(history.slice(1).reduce((s,t)=>s+t.cost.actions,0),info.spent)
      link=digest([restart.book.key,info])
      restored=0
    }
    if(resumed&&k>=prefix&&!data.outcome.win)Object.assign(prior,exploration(history))
    return data
  }
  const until=(resumed?restart:study).book.until
  const {records,spent,win,over,replayed}=tree(input,{until,cap,prior,slot})
  assert.ok(win&&!over&&spent<=cap)
  assert.equal(records.length-1,resumed?prefix+ref.moves.length:ref.attempts)
  assert.equal(link,ref.link)
  assert.equal(spent,ref.spent+(info?.spent??0))
  assert.equal(restored,resumed?ref.rebuilt:ref.restored)
  assert.equal(replayed,ref.replayed)
  const edits=lineage(records,records.length-1),{outcome,depth}=records.at(-1)
  assert.ok(edits.length&&edits.length===depth&&outcome.win&&outcome.winner===input.row.seat)
  assert.deepEqual(edits.map(e=>[e.round,e.kind,e.a.name]),ref.solution)
  return {...input,edits,outcome,arm}
}

export function reactiveInput({worker=false}={}){
  const {hard,restart,river}=studies()
  const selected=new Map(),seeds=new Set(),terrain=new Set()
  for(const study of [hard,river]){
    const {book,cfg}=study
    assert.deepEqual(book.games.map(id),cfg.tasks.map(id))
    for(const [k,game] of book.games.entries()){
      const task=cfg.tasks[k],key=id(task)
      assert.ok(!seeds.has(game.seed)&&!terrain.has(game.terrain),'Repeated training map')
      seeds.add(game.seed)
      terrain.add(game.terrain)
      const cap=study===river?Math.ceil(.75*cfg.cap*game.root):Infinity
      const candidates=[]
      for(const arm of study===hard?['plain']:['plain','guided']){
        const ref=game[arm]
        assert.equal(ref.over,ref.spent>cap)
        if(ref.win&&!ref.over)candidates.push({arm,ref})
      }
      if(study===hard&&!game.plain.win){
        const ref=restart.book.games.find(g=>g.id===key)
        if(ref.win)candidates.push({arm:'restart',ref,restart})
      }
      if(!candidates.length)continue
      candidates.sort((a,b)=>a.ref.solution.length-b.ref.solution.length||
        a.ref.attempts-b.ref.attempts||Number(b.arm==='guided')-Number(a.arm==='guided'))
      selected.set(key,{task,study,game,cap,...candidates[0]})
    }
  }
  assert.equal(selected.size,26)
  const tasks=Array.from(selected.values(),t=>({...t.task}))
  const hash=digest({archives:[hard.hash,restart.hash,river.hash],
    choices:Array.from(selected.values(),({task,arm,ref})=>[task,arm,ref.link])})
  // Workers may wait until their first assigned task to open each complete
  // batch. The same input fingerprint and proof checks run in either mode.
  if(!worker)for(const study of [hard,river])study.input=panel(study)
  function load({stage,i,origin}){
    const item=selected.get(id({stage,i}))
    assert.ok(item&&stage===item.task.stage&&i===item.task.i&&origin===item.task.origin,
      'Task outside reactive training panel')
    const {study,game}=item
    study.input??=panel(study)
    const input=study.input.load(item.task),{row}=input
    assert.equal(row.terrain,game.terrain)
    assert.equal(row.config.seed,game.seed)
    assert.equal(row.config.sides,game.sides)
    assert.equal(row.trace.length,game.root)
    return proof(input,item)
  }
  return {tasks,hash,load}
}
