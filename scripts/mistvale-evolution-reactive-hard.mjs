// Frozen training losses. Use the two committed summaries to select maps,
// never to initialize a policy, history or search budget on the new run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'

const base=join(root,'training/mistvale/evolution/adaptive/hard')
const label=t=>t.stage+'-'+t.i

function snapshot(dir,until,hash){
  const cfg=read(join(dir,'config.json'))
  const book=read(join(dir,'until-'+until+'.json'))
  // The summary commits every terminal link and the configuration digest,
  // including the original search version. No need to replay failed trees.
  assert.equal(digest(book),hash,'Changed hard training archive at '+until)
  assert.equal(book.key,digest(cfg),'Changed hard training configuration at '+until)
  assert.equal(book.until,until)
  assert.equal(book.maps,book.games.length)
  return {cfg,book,hash}
}

export function hardBank({worker=false}={}){
  const first=snapshot(base,12,'8ee36c75d1e19b406dde3e39d69edeed6aba129b424aa97dc6b5e47ee4829f96')
  const tail=snapshot(join(base,'restart-12'),15,'5bd2089c0a9ef11cdb7bb5911bf9de9a85f0784452e2812a601c923da51c9748')
  const {cfg,book}=first
  assert.equal(cfg.panel,'hard')
  assert.deepEqual(book.games.map(label),cfg.tasks.map(label))
  assert.deepEqual(book.arms.plain.solved,book.games.filter(g=>g.plain.win).map(label))
  const seeds=new Set(),terrain=new Set(),maps=new Map()
  const jobs=cfg.tasks.flatMap((job,i)=>{
    const game=book.games[i],arm=game.plain
    assert.ok((job.stage===4||job.stage===5)&&!maps.has(label(job)))
    assert.ok(!seeds.has(game.seed)&&!terrain.has(game.terrain),'Repeated hard training map')
    seeds.add(game.seed)
    terrain.add(game.terrain)
    maps.set(label(job),game)
    if(arm.win)return []
    assert.ok(!arm.over&&!arm.solution.length&&!arm.replayed&&arm.attempts===book.until)
    return [{job,link:arm.link,spent:arm.spent}]
  })
  assert.equal(tail.cfg.archive,first.hash)
  assert.equal(tail.cfg.origin,book.key)
  assert.equal(tail.cfg.prefix,book.until)
  assert.deepEqual(tail.cfg.jobs,jobs)
  assert.deepEqual(tail.book.games.map(g=>g.id),jobs.map(t=>label(t.job)))
  assert.deepEqual(tail.book.solved,tail.book.games.filter(g=>g.win).map(g=>g.id))
  const selected=new Map()
  for(const [i,game] of tail.book.games.entries()){
    if(game.win)continue
    assert.ok(!game.solution.length&&!game.replayed)
    assert.equal(book.until+game.moves.length,tail.book.until)
    selected.set(game.id,jobs[i].job)
  }
  assert.equal(selected.size,23)
  const tasks=Array.from(selected.values(),t=>({...t}))
  const hash=digest({archives:[first.hash,tail.hash],input:cfg.input,tasks})
  function panel(){
    const input=adaptiveInput('hard')
    assert.equal(input.hash,cfg.input)
    assert.deepEqual(input.tasks,cfg.tasks)
    return input
  }
  let input=worker?null:panel()
  function load({stage,i,origin}){
    const key=label({stage,i}),task=selected.get(key)
    assert.ok(task&&stage===task.stage&&i===task.i&&origin===task.origin,
      'Task outside unsolved training panel')
    input??=panel()
    const {row,pool}=input.load(task),game=maps.get(key)
    assert.equal(row.config.seed,game.seed)
    assert.equal(row.terrain,game.terrain)
    assert.equal(row.config.sides,game.sides)
    assert.equal(row.trace.length,game.root)
    assert.equal(row.root.win,false)
    return {row,pool}
  }
  return {tasks,hash,load}
}
