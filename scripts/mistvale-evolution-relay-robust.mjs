// Paired combat streams on one selected training map. Stream zero selected
// the winning program and is kept out of every fresh-stream comparison.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {home,study} from './mistvale-evolution-relay-games.mjs'
import {replay} from './mistvale-evolution-relay-replay.mjs'

const id='4-96',dir=join(home,'robust',id)
const frozen='beae80457dcaec6708202a5df10418f08cb5838ca0b5102f99e208845406ba2f'
const streams=[0,31,32,33,34]
const programs={
  base:{base:'base'},shared:{base:'shared'},flank:{base:'flank'},
  sharedAxis:{base:'shared',axis:'flank'},baseAxis:{base:'base',axis:'flank'}
}
const names=Object.keys(programs)
const compact=({events,...rest})=>({...rest,decisions:events.length,signature:digest(events)})

function select(db){
  const archive=name=>read(join(home,'search','45',name+'.json'))
  const config=archive('config')
  assert.equal(config.db,db.key)
  assert.deepEqual(config.tasks,db.tasks)
  const i=db.tasks.findIndex(t=>label(t)===id)
  assert.ok(i>=0)
  let parent=digest(config),game,move
  for(let k=1;k<=5;k++){
    const plan=archive('plan-'+k),book=archive('round-'+k)
    assert.equal(plan.parent,parent)
    assert.equal(plan.step,k)
    assert.equal(book.group,'45')
    assert.equal(book.step,k)
    assert.equal(book.plan,digest(plan))
    parent=digest(book)
    game=book.games[i]
    assert.equal(game.id,id)
    assert.equal(game.old,false)
    if(k<5)assert.equal(game.first,-1)
    else move=plan.moves[i]
  }
  assert.equal(parent,frozen,'Changed relay round 5')
  assert.equal(game.first,game.history.findIndex(g=>g.win))
  assert.equal(game.first,game.history.length-1)
  const winner=game.history[game.first]
  assert.equal(winner.step,5)
  assert.deepEqual(winner.program,programs.sharedAxis)
  assert.deepEqual(move.program,winner.program)
  for(const {source,duplicate,step,...expected} of game.history){
    const actual=db.load(db.job(i,expected.program))
    assert.deepEqual(compact(actual),expected,'Changed original training trajectory')
  }
  return {i,program:winner.program,link:winner.link}
}

function summarize(blocks){
  const count=blocks.length
  const arms=Object.fromEntries(names.map(name=>{
    const row=blocks.map(b=>b[name])
    const wins=row.filter(g=>g.win).length,timeouts=row.filter(g=>g.timeout).length
    const values=Object.fromEntries(['rounds','losses','actions','edits','share'].map(field=>
      [field,row.map(g=>g[field]).sort((a,b)=>a-b)]))
    return [name,{wins,defeats:count-wins-timeouts,timeouts,winRate:wins/count,values}]
  }))
  function contrast(a,b){
    const gainedOn=[],lostOn=[]
    let sharedWins=0,changed=0
    for(const block of blocks){
      const x=block[a],y=block[b]
      if(x.hash!==y.hash)changed++
      if(x.win&&y.win)sharedWins++
      else if(x.win)gainedOn.push(x.stream)
      else if(y.win)lostOn.push(x.stream)
    }
    const gained=gainedOn.length,lost=lostOn.length
    return {a,b,gained,lost,net:gained-lost,gainedOn,lostOn,changed,sharedWins,
      neither:count-gained-lost-sharedWins}
  }
  const vsBase=Object.fromEntries(names.slice(1).map(a=>[a,contrast(a,'base')]))
  const vsShared=Object.fromEntries(names.slice(2).map(a=>[a,contrast(a,'shared')]))
  const pairs=[...Object.values(vsBase),...Object.values(vsShared),
    contrast('sharedAxis','flank'),contrast('baseAxis','flank'),contrast('sharedAxis','baseAxis')]
  return {streams:blocks.map(b=>b.base.stream),games:count*names.length,arms,vsBase,vsShared,pairs}
}

export async function robust({threads=3,verify=false}={}){
  assert.ok(isMainThread&&Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const db=await study('45',{threads,verify}),selection=select(db)
  const {i,link,program}=selection
  const jobs=streams.flatMap(stream=>names.map(name=>db.job(i,programs[name],stream)))
  const config={id,frozen,db:db.key,selection,programs,streams,jobs,
    version:version([import.meta.url,'mistvale-evolution-relay-replay.mjs'])}
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const {hash,rounds,losses,actions}=db.load(db.job(i,program))
    const proof={i,stage:4,map:96,hash,link,rounds,losses,actions}
    // Verify mode only checks the committed proof and referenced game logs.
    if(!verify)assert.deepEqual(await replay(db,[selection],threads),[proof])
    const rows=await db.run(jobs,verify||existsSync(join(dir,'summary.json')))
    assert.equal(rows.length,jobs.length)
    const blocks=streams.map((stream,k)=>{
      const block={}
      for(const [j,name] of names.entries()){
        const g=rows[k*names.length+j]
        assert.equal(label(g),id)
        assert.equal(g.stream,stream)
        assert.deepEqual(g.program,programs[name])
        assert.equal(g.seat,db.proofs[i].row.seat)
        assert.ok(Number.isSafeInteger(g.combat))
        if(j)assert.equal(g.combat,block.base.combat)
        else assert.equal(g.edits,0)
        block[name]=compact(g)
      }
      return block
    })
    assert.equal(new Set(blocks.map(b=>b.base.combat)).size,streams.length)
    assert.equal(blocks[0].base.hash,db.proofs[i].hash)
    assert.equal(blocks[0].sharedAxis.link,link)
    const summary={id,key:digest(config),replay:proof,actions:rows.reduce((n,g)=>n+g.actions,0),
      original:summarize(blocks.slice(0,1)),fresh:summarize(blocks.slice(1)),
      method:'One selected training map. Fresh streams vary combat only. Each pair compares a against b.'}
    write(dir,'summary',{...summary,blocks},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  console.log(JSON.stringify(await robust(v)))
}
