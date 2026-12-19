// A pinned eight-stage training snapshot. Never follow a rotating latest
// file, create a new archive, schedule missing jobs or read another stream.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {study,home} from './mistvale-evolution-relay-games.mjs'
import {dir as rank,isolated} from './mistvale-evolution-rank-games.mjs'
import {arms} from './mistvale-evolution-rank-results.mjs'
import {best,better} from './mistvale-evolution-relay-learn.mjs'
import {archive} from './mistvale-evolution-branch-library.mjs'

const branch=join(home,'..','branch'),groups=['123','45','6','7','8']
const baseline='adbb2995fd365c819707fb6761a8b5187678c4e261392623611af388d16e86fa'
const label=t=>t.stage+'-'+t.i
const json=(folder,name)=>read(join(folder,name+'.json'))
function history(folder,key){
  assert.ok(typeof key==='string'&&/^[a-f0-9]{64}$/.test(key),'Expected an inventory history key')
  const book=json(join(folder,'inventory','history'),key)
  assert.equal(digest(book),key,'Changed inventory history')
  return book
}

function snapshot(key){
  const book=history(branch,key),{source,archives,games,total}=book
  assert.equal(source.base,baseline)
  assert.deepEqual(archives.map(t=>t.group).sort(),groups)
  assert.deepEqual(source.branches.map(t=>t.group).sort(),groups)
  assert.ok(archives.every(t=>Number.isSafeInteger(t.step)&&t.step>=8),'Incomplete focus generation')
  assert.ok(source.branches.every(t=>t.step===4),'Expected four branch generations')
  assert.equal(total.pending,0,'Pending replay')
  const original=json(join(home,'inventory'),'base')
  assert.equal(digest(original),baseline)
  assert.equal(games.length,1024)
  const upstream=history(rank,source.inventory)
  assert.deepEqual(upstream.archives,archives)
  const {branches,inventory,...inputs}=source
  assert.deepEqual(upstream.source,inputs)
  const focus=history(home,source.relay)
  assert.deepEqual(focus.archives,archives)
  assert.equal(focus.source,baseline)
  for(const [j,g] of games.entries()){
    const {id,stage,i,origin,win,solvedBy,branch:edits,...rest}=g
    assert.equal(stage,1+Math.floor(j/128))
    assert.equal(i,j%128)
    assert.equal(id,label(g))
    const base=original.games[j]
    assert.deepEqual({id,stage,i,origin,win},{id:base.id,stage:base.stage,i:base.i,origin:base.origin,win:base.win})
    const {solvedBy:prior,rank:witnesses,...former}=upstream.games[j]
    assert.deepEqual(former,focus.games[j])
    assert.deepEqual({...former,rank:witnesses},{id,stage,i,origin,win,...rest})
    assert.equal(solvedBy,prior??(edits.length?'branch':null))
  }
  assert.equal(total.before,778)
  assert.equal(games.filter(g=>!g.win).length,246)
  assert.deepEqual(book.remaining,games.filter(g=>!g.solvedBy).map(g=>g.id))
  assert.equal(total.remaining,book.remaining.length)
  assert.equal(total.added,246-total.remaining)
  assert.equal(total.won,total.before+total.added)
  return book
}

function chain(folder,cut,isBranch){
  const cfg=json(folder,'config'),rounds=[]
  let parent=digest(cfg)
  if(isBranch)assert.equal(parent,cut.config)
  for(let k=1;k<=cut.step;k++){
    const plan=json(folder,'plan-'+k),round=json(folder,'round-'+k)
    assert.equal(plan.parent,parent)
    assert.equal(plan.step,k)
    assert.equal(round.group,cut.group)
    assert.equal(round.step,k)
    assert.equal(round.plan,digest(plan))
    if(isBranch){
      assert.equal(round.parent,parent)
      assert.equal(round.results.length,cfg.tasks.length)
      assert.equal(plan.moves.length,cfg.tasks.length)
      for(const [i,result] of round.results.entries()){
        if(!result)assert.equal(plan.moves[i],null)
        else assert.deepEqual(result.program,plan.moves[i].program)
      }
    }
    parent=digest(round)
    rounds.push(round)
  }
  assert.equal(parent,cut.key)
  return {cfg,rounds}
}

// archive() is the same pure comparison used by branch-library.library().
// It accepts only confirmed improving paths. Retain tied and non-improving
// wins in the training row too, since their programs can differ elsewhere.
function checkWins(g,index,focus,row){
  const {id,stage,i,origin,confirmed}=g
  const strongest=row[best(row)]
  assert.equal(strongest.win,!!g.solvedBy,'Unexpected solved status '+id)
  if(!strongest.win)return
  const end=confirmed?focus.findIndex(t=>t.link===confirmed.link):-1
  assert.ok(!confirmed||end>=0)
  const entry=archive(id,focus.slice(0,end+1),g.rank,g.branch)
  for(const {link,hash,rounds,losses,actions,arm,program} of entry.candidates){
    const trial=row.find(t=>t.link===link)
    assert.ok(trial?.win,'Missing winning job '+id)
    const result={hash,link,rounds,losses,actions}
    for(const [k,v] of Object.entries({...result,program}))assert.deepEqual(trial[k],v)
    if(arm==='focus'||arm==='branch'){
      const folder=arm==='focus'?join(home,'confirmed','games'):join(branch,'confirmed')
      assert.deepEqual(json(folder,link),{i:index,stage,map:i,...result})
    }else{
      assert.deepEqual(json(join(rank,'confirmed','games'),link),{stage,i,id,origin,arm,...result,program})
    }
  }
  assert.ok(!better(strongest,entry.top)&&!better(entry.top,strongest),'Unconfirmed best result '+id)
  return {stage,i,origin,...entry}
}

function merge(db,index,g,focus,ranking,branches){
  const task=db.tasks[index],proof=db.proofs[index],row=[]
  const links=new Map(),seen=new Set([proof.hash])
  function add(record){
    assert.equal(record.stream,0)
    assert.equal(label(record),g.id)
    let game=links.get(record.link)
    if(!game){
      game=db.load(db.job(index,record.program,0))
      assert.equal(game.link,record.link)
      assert.equal(game.seat,proof.row.seat)
      if(row.length)assert.equal(game.combat,row[0].combat)
      links.set(game.link,game)
      // Parallel runs can encounter an identical path in different orders.
      // Recompute this flag against the full merged prefix and root trace.
      row.push({...game,duplicate:seen.has(game.hash)})
      seen.add(game.hash)
    }
    const {events,...compact}=game
    for(const [k,v] of Object.entries(compact))assert.deepEqual(record[k],v)
    if(record.offers!==undefined)assert.equal(record.offers,events.length)
  }
  const records=focus.rounds.at(-1).games[index].history
  assert.equal(records.length,g.attempts)
  assert.equal(new Set(records.map(t=>t.hash)).size,g.unique)
  const initial=focus.rounds[4].games[index].history
  assert.deepEqual(records.slice(0,initial.length),initial)
  for(const t of records)add(t)
  const first=initial.map(t=>t.link)
  if(ranking){
    assert.equal(ranking.index,index)
    assert.equal(ranking.group,g.group)
    assert.equal(ranking.origin,g.origin)
    for(const arm of arms){
      assert.equal(ranking[arm].length,1)
      const t=ranking[arm][0]
      add(t)
      first.push(t.link)
    }
  }
  assert.deepEqual([...new Set(first)],branches.cfg.initial[index])
  const accepted=[]
  for(const round of branches.rounds){
    const t=round.results[index]
    if(!t)continue
    assert.equal(t.id,g.id)
    assert.equal(t.origin,g.origin)
    assert.ok(links.has(t.prior))
    add(t)
    if(t.accepted)accepted.push(t.link)
  }
  assert.deepEqual(accepted,g.branch.map(t=>t.link))
  assert.ok(row.length)
  const entry=checkWins(g,index,records,row)
  return {item:{id:g.id,origin:g.origin,task,proof,row},entry}
}

export async function input(key){
  const book=snapshot(key),{source,total}=book
  const scores=json(rank,'summary'),proof=json(join(rank,'confirmed'),'summary')
  assert.equal(digest(scores),source.confirmation)
  assert.equal(digest(proof),source.rank)
  assert.equal(proof.source,source.confirmation)
  const ranks=new Map(scores.rows.map(t=>[t.id,t]))
  assert.equal(ranks.size,scores.rows.length)
  const games=new Map(book.games.map(g=>[g.id,g])),merged=new Map()
  for(const cut of book.archives){
    const {group}=cut
    const db=isolated(await study(group,{verify:true}),{verify:true})
    const focus=chain(join(home,'focus',group),cut,false)
    const branches=chain(join(branch,group),source.branches.find(t=>t.group===group),true)
    const {cfg}=branches
    assert.equal(cfg.input,db.key)
    assert.equal(cfg.engine,db.identity)
    assert.equal(cfg.source.confirmed,source.rank)
    assert.equal(cfg.source.rank,source.confirmation)
    assert.equal(digest(focus.rounds[4]),cfg.source.frozen[group])
    assert.equal(focus.cfg.db,db.key)
    assert.deepEqual(focus.cfg.tasks,db.tasks)
    assert.deepEqual(cfg.tasks,db.tasks)
    assert.deepEqual(cfg.excluded,focus.rounds.at(-1).previous)
    for(const [index,task] of db.tasks.entries()){
      const id=label(task),g=games.get(id)
      assert.equal(g.origin,task.origin)
      assert.equal(g.win,cfg.excluded.includes(id))
      assert.equal(focus.rounds.at(-1).games[index].id,id)
      if(g.win)continue
      assert.equal(g.group,group)
      assert.ok(!merged.has(id))
      merged.set(id,merge(db,index,g,focus,ranks.get(id),branches))
      ranks.delete(id)
    }
  }
  assert.equal(ranks.size,0)
  assert.equal(merged.size,246)
  const ordered=book.games.filter(g=>!g.win).map(g=>merged.get(g.id))
  const entries=ordered.flatMap(t=>t.entry?[t.entry]:[])
  assert.equal(entries.length,total.added)
  const library=join(branch,'library',key+'.json')
  if(existsSync(library)){
    const saved=read(library)
    assert.equal(saved.key,key)
    assert.deepEqual(saved.entries,entries)
  }
  return {key,total,items:ordered.map(t=>t.item)}
}
