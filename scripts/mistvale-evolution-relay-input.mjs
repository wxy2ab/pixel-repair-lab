// Four fixed training cohorts. Read only committed snapshots, never a
// directory's most recent result or a campaign selected by the new solver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {registerHooks} from 'node:module'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {inspect,lineage} from './mistvale-evolution-adaptive-tree.mjs'
import {choose} from './mistvale-evolution-adaptive-planner.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'
import {campaignInput} from './mistvale-evolution-campaign-input.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {earlyInput} from './mistvale-evolution-relay-early.mjs'

// The original loader validates the model pool, search assignment, probe,
// cost and all-seat root hash. Expose its per-row check in a private module,
// as in reactive-transfer-input. Each worker need only read its own rows.
const url=new URL('./mistvale-evolution-adaptive-input.mjs?relay',import.meta.url).href
const hook=registerHooks({load(id,context,next){
  const mod=next(id,context)
  if(id===url){
    const text=mod.source.toString()
    assert.equal(digest(text.replaceAll('\r\n','\n')),
      'fb6b2faaa7bf2cd0df9d3990abbf18b570e87f29b33066894969c470a099cd01','Training loader changed')
    mod.source=text+'\nexport {versions,training}\n'
  }
  return mod
}})
let api
try{api=await import(url)}finally{hook.deregister()}

const frozen={
  '45':'377d02c5ee3e879b2a5baac99e4abc02f1979883fec3d8996f931fc9a9c226fa',
  '6':'8e529c02b0ca316c7609714d950a42f8a173e9796939986791c0bf2fdcaca02e',
  '7':'6174fc4ad957fc1215324a549b80ce655c638d9bdb0c9d1008e00eae20377ec5',
  '8':'e56b578d17f2ae5e457c20198e9cbc3922be348f454a6c42379d588d31451885'
}
const sizes={'45':17,'6':43,'7':40,'8':37}
const study=frozen['45']
const paired=join(home,'../adaptive/river-6-vs-hard-6-budget-4')
const json=(dir,name)=>read(join(dir,name+'.json'))

function rounds(dir,cfg,group,first,last){
  let parent=digest(cfg),book
  for(let step=first;step<=last;step++){
    const plan=json(dir,'plan-'+step)
    book=json(dir,'round-'+step)
    assert.equal(plan.step,step)
    assert.equal(plan.parent,parent)
    assert.equal(book.step,step)
    assert.equal(book.plan,digest(plan))
    parent=digest(book)
  }
  assert.equal(parent,frozen[group],'Changed campaign search archive')
  return book
}

function remaining45(worker){
  const panel=campaignInput({worker}),{source,shared}=core()
  const dir=join(home,'evolution'),cfg=json(dir,'config')
  assert.equal(cfg.key,digest([panel.hash,source,shared]))
  assert.deepEqual(cfg.tasks,panel.tasks)
  assert.equal(cfg.source,version(['start','variants','evolve','search'].map(n=>'mistvale-evolution-campaign-'+n+'.mjs')))
  const book=rounds(dir,cfg,'45',1,9)
  assert.deepEqual(book.games.map(g=>g.id),panel.tasks.map(label))
  const won=new Set(book.games.filter(g=>g.history.some(t=>t.win)).map(g=>g.id))
  assert.deepEqual([...won],book.solved)
  return panel.tasks.filter(t=>!won.has(label(t)))
}

// The only out-of-budget win is still a valid trajectory. Verify both
// arms and keep it distinct from a win under the original search cap.
function extraWin(task,row){
  const book=json(paired,'until-4'),cfg=json(paired,'config')
  assert.equal(digest(book),frozen['6'])
  assert.equal(digest(cfg),book.key)
  const game=book.games.find(g=>g.i===task.i)
  const cap=3*game.root,arms=[]
  for(const arm of ['plain','guided']){
    const records=[],traces=[],ref=game[arm]
    let link=digest([book.key,task,arm]),spent=0
    for(let k=0;k<=ref.attempts;k++){
      const {data,prev,cost,hash}=packed(join(paired,'games',label(task),arm+'-'+k+'.json.gz'))
      assert.equal(link,prev)
      link=digest([link,data,cost])
      assert.equal(link,hash)
      const selected=k?choose(records,arm==='guided'?cfg.prior:null,cap-spent):null
      traces.push(inspect(row,records,data,selected,traces[data.parent]))
      records.push(data)
      if(k)spent+=data.cost.actions
    }
    assert.equal(link,ref.link)
    assert.equal(spent,ref.spent)
    assert.ok(spent>cap&&ref.over&&!ref.win&&records.at(-1).outcome.win)
    assert.equal(traces.at(-1).length,ref.replayed)
    const edits=lineage(records,ref.attempts)
    assert.deepEqual(edits.map(e=>[e.round,e.kind,e.a.name]),ref.solution)
    arms.push({arm,link,spent,attempts:ref.attempts,hash:records.at(-1).outcome.hash})
  }
  assert.equal(arms[0].hash,arms[1].hash)
  return {cap,arms,hash:arms[0].hash}
}

function remaining6(dir,cfg){
  const book=json(dir,'until-4')
  assert.equal(digest(book),frozen['6'])
  assert.equal(book.key,digest(cfg))
  assert.equal(book.until,cfg.cap)
  assert.deepEqual(book.games.map(label),cfg.tasks.map(label))
  const prior=json(join(home,'../adaptive/hard'),'until-6')
  assert.equal(cfg.training,digest(prior))
  assert.deepEqual(cfg.prior,prior.table)
  return cfg.tasks.filter((_,i)=>{
    const g=book.games[i],cap=Math.ceil(.75*cfg.cap*g.root)
    for(const t of [g.plain,g.guided]){
      assert.equal(t.spent,t.moves.reduce((n,m)=>n+m.actions,0))
      assert.equal(t.over,t.spent>cap)
      assert.equal(t.win,!!t.replayed&&!t.over)
    }
    // An over-budget continuation is not a solved map in this study.
    return !g.plain.win&&!g.guided.win
  })
}

function frontier(dir,cfg,group){
  const {source,shared}=core()
  const id=digest([source,shared,version(['frontier','variants','evolve','policy'].map(
    n=>'mistvale-evolution-campaign-'+n+'.mjs'))])
  assert.equal(cfg.id,id)
  assert.equal(cfg.study,study)
  assert.equal(cfg.stage,Number(group))
  const book=rounds(dir,cfg,group,0,2)
  assert.equal(book.key,digest(cfg))
  assert.deepEqual(book.games.map(g=>g.i),cfg.tasks.map(t=>t.i))
  const won=book.games.filter(g=>g.history.some(t=>t.win)).map(g=>g.i)
  assert.deepEqual(won,book.saved.map(t=>t.i))
  const tasks=cfg.tasks.filter(t=>!won.includes(t.i))
  if(group==='7'){
    const transfer=json(join(location,'transfer'),'summary')
    assert.equal(digest(transfer),'f940f8183fc6c2c9a2b2c34cebe3cf6eb0f86a788e5c62d18df184f48326941d')
    for(const {i} of tasks){
      const g=transfer.games[i]
      assert.ok(g.i===i&&g.stage===7&&!g.base&&!g.candidate)
    }
  }
  return tasks
}

function select(group,worker){
  if(group==='45')return remaining45(worker)
  const dir=group==='6'?paired:join(home,'frontier','stage-'+group)
  const cfg=json(dir,'config')
  if(!worker){
    const input=adaptiveInput('river-'+group)
    assert.equal(input.hash,group==='6'?cfg.input:cfg.archive)
    assert.deepEqual(input.tasks,cfg.tasks)
  }
  return group==='6'?remaining6(dir,cfg):frontier(dir,cfg,group)
}

export function relayInput(group,{worker=false}={}){
  if(group==='123')return earlyInput(group,{worker})
  if(typeof group==='string'&&/^river-(?:9|[1-9]\d+)$/.test(group)){
    const src=adaptiveInput(group)
    return {...src,load(task){
      assert.equal(task.stream??0,0)
      const {row,pool}=src.load(task)
      assert.ok(!row.root.win)
      return {row,pool,hash:row.root.hash}
    }}
  }
  assert.ok(typeof group==='string'&&Object.hasOwn(frozen,group),'Unknown relay group')
  const tasks=select(group,worker),index=new Map(tasks.map(t=>[label(t),t]))
  assert.equal(tasks.length,sizes[group])
  assert.equal(index.size,tasks.length)
  const revision=api.versions(),stages=group==='45'?[4,5]:[Number(group)]
  const searches=new Map(stages.map(n=>[n,api.training(n,revision)]))
  const sources=stages.map(n=>searches.get(n).id)
  const roster=tasks.map(t=>label(t)==='6-14'?{...t,overBudget:true}:{...t})
  const hash=digest({group,stream:0,archive:frozen[group],sources,tasks:roster})
  function load({stage,i,origin,stream=0}){
    const task=index.get(label({stage,i}))
    assert.ok(task&&task.stage===stage&&task.i===i&&task.origin===origin&&stream===0,'Outside relay panel')
    const search=searches.get(stage),item=search.load(i),{row}=item
    assert.equal(item.origin,origin,'Changed original training trajectory')
    assert.ok(!row.root.win&&[row,row.probe].every(path=>!path||path.trials.every(t=>!t.after.win)))
    const result={row,pool:structuredClone(search.pool),hash:row.root.hash}
    if(label(task)==='6-14')result.overBudget=extraWin(task,row)
    return result
  }
  return {hash,tasks:roster,load}
}
