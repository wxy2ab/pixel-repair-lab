// --write / --verify checks both official panels. --regression, --fresh,
// or --delta checks one report only, without simulating any new battles.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {M} from './mistvale-v10-runtime.mjs'
import {dir,digest,fingerprint,history,load,opening,panel,report,sha,source} from './benchmark-mistvale-v11.mjs'

const [mode,...rest]=process.argv.slice(2)
assert.ok(!rest.length&&['--write','--verify','--regression','--delta','--fresh'].includes(mode),
  'Use --write, --verify, --regression, --delta or --fresh')
const seen={seeds:new Set(),maps:new Set(),openings:new Set()}
const integer=(x,min=0)=>assert.ok(Number.isSafeInteger(x)&&x>=min,'Invalid count '+x)
const unique=(set,value)=>{
  assert.ok(!set.has(value),'Repeated input '+value)
  set.add(value)
}
const round=x=>Math.round(1e6*x)/1e6
const files={}

function game(s,meta,g,p){
  for(const field of ['rounds','turns','commands'])integer(g[field],1)
  for(const field of ['hp','maxHP','casualties','samples','probes'])integer(g[field])
  assert.equal(g.rounds,g.turns)
  assert.ok(g.rounds<=meta.limit)
  assert.equal(g.bySide.length,meta.sides)
  for(const count of g.bySide)integer(count)
  assert.equal(g.bySide.reduce((a,b)=>a+b),g.commands)
  assert.ok(g.bySide[0]>=g.turns)
  assert.equal(g.decisions.length,g.turns)
  let samples=0,probes=0
  for(const [i,d] of g.decisions.entries()){
    assert.equal(d.length,5)
    const [turn,k,plan,n,m]=d
    assert.equal(turn,i+1)
    integer(k)
    assert.ok(k<M[p+'Names'].length)
    assert.equal(plan,M[p+'Names'][k])
    integer(n)
    integer(m)
    samples+=n
    probes+=m
  }
  assert.equal(samples,g.samples)
  assert.equal(probes,g.probes)
  assert.ok(['leader','expedition','timeout'].includes(g.reason))
  assert.equal(g.won,g.reason==='expedition')
  assert.equal(g.hp===0,g.reason==='leader')
  assert.equal(g.maxHP===0,g.reason==='leader')
  assert.ok(g.hp<=g.maxHP)
  assert.equal(g.lordHP,g.maxHP?round(g.hp/g.maxHP):0)
  const required=meta.sides-1+(meta.mode==='city'?meta.buildings+3*Number(meta.project!=='off'):0)
  assert.equal(g.progress.required,required)
  integer(g.progress.current)
  assert.ok(g.progress.current<=required)
  if(g.won)assert.equal(g.progress.current,required)
  if(g.reason==='timeout'){
    assert.equal(g.rounds,meta.limit)
    assert.ok(g.progress.current<required)
  }
  const start=s.units.filter(u=>!u.side),v=g.survival
  for(const values of [v,g.economy,g.idle])for(const x of Object.values(values))integer(x)
  assert.equal(v.initial,start.length)
  assert.equal(v.initialHP,start.reduce((n,u)=>n+u.hp,0))
  assert.equal(v.initialSurvivors+v.initialLosses,v.initial)
  assert.ok(v.retainedHP<=v.initialHP&&v.retainedHP>=v.initialSurvivors)
  assert.equal(v.initialLosses+v.reinforcementLosses,g.casualties)
  assert.equal(v.survivors+g.casualties,v.initial+v.reinforcements)
  assert.ok(v.initialSurvivors<=v.survivors&&g.economy.wearers<=v.survivors)
  assert.equal(g.decisive,g.won&&g.rounds*5<=meta.limit*2&&
    g.casualties<=1&&g.maxHP>0&&g.hp*4>=g.maxHP*3)
  // Count accepted town orders independently. The engine also validates
  // the complete purchase and spending history during --verify replays.
  const counts=new Map(),limits=M.townLimits(s)
  let previous=1
  for(const entry of g.activity){
    assert.equal(entry.length,5)
    const [turn,op,item,n,amount]=entry
    integer(turn,previous)
    previous=turn
    assert.ok(turn<=g.turns&&typeof item==='string')
    integer(n,1)
    integer(amount)
    if(['learn','equip','use'].includes(op))continue
    if(!counts.has(turn))counts.set(turn,{actions:0,trade:0})
    const c=counts.get(turn)
    c.actions++
    if(op==='buy'||op==='sell'){
      c.trade++
      assert.ok([1,3,5].includes(n))
    }else assert.equal(n,1)
    for(const key of ['actions','trade'])if(limits[key])assert.ok(c[key]<=limits[key])
  }
  for(const [op,field] of Object.entries({buy:'buys',sell:'sales',build:'builds',upgrade:'upgrades',
    train:'training',equip:'equips',use:'consumables',learn:'learned'}))
    assert.equal(g.activity.filter(a=>a[1]===op).length,g.economy[field])
}

function coverage(rows){
  assert.equal(rows.length,72)
  const groups=Object.groupBy(rows,r=>r.meta.sides+'-'+r.meta.fog)
  assert.equal(Object.keys(groups).length,9)
  for(const group of Object.values(groups)){
    assert.equal(group.length,8)
    for(const rule of [m=>m.size===3,m=>m.mode==='war',m=>m.victory==='leaders',m=>m.townLimits])
      assert.equal(group.filter(r=>rule(r.meta)).length,4)
    const caps=group.filter(r=>r.meta.townLimits).map(({meta:{townLimits:t}})=>t.actions+'-'+t.trade)
    assert.deepEqual(caps.sort(),['2-1','2-2','3-1','3-2'])
  }
  for(let race=0;race<6;race++){
    const g=rows.filter(r=>r.meta.race===race)
    assert.equal(g.length,12)
    for(const sides of [2,3,4])assert.equal(g.filter(r=>r.meta.sides===sides).length,4)
    for(const fog of ['off','partial','all'])assert.equal(g.filter(r=>r.meta.fog===fog).length,4)
  }
}

function totals(rows,policies,stats){
  assert.equal(stats.n,rows.length)
  for(const p of policies){
    const gs=rows.map(r=>r[p]),score=stats.scores[p]
    assert.equal(score.wins,gs.filter(g=>g.reason==='expedition').length)
    assert.equal(score.losses,gs.filter(g=>!g.won).length)
    assert.equal(score.decisive,gs.filter(g=>g.decisive).length)
    assert.equal(score.casualties,gs.reduce((n,g)=>n+g.survival.initialLosses+g.survival.reinforcementLosses,0))
  }
  for(const [pair,changes] of Object.entries(stats.pairs)){
    const [p,q]=pair.split('-vs-')
    assert.equal(stats.scores[p].wins-stats.scores[q].wins,changes.gained.length-changes.dropped.length)
    assert.equal(stats.scores[p].decisive-stats.scores[q].decisive,
      changes.gainedDecisive.length-changes.droppedDecisive.length)
  }
}

async function check(name){
  const header=await load(name),{indices,prior}=panel(name)
  const file=name+'.json',text=source(new URL(file,dir))
  files[file]=sha(text)
  const data=JSON.parse(text),{rows,groups,scores,pairs,n}=data
  assert.equal(n,indices.length)
  assert.equal(rows.length,indices.length)
  if(name==='fresh')coverage(rows)
  const oldSeeds=new Set(name==='fresh'?[...history().values()].map(r=>r.seed):[])
  for(const [i,row] of rows.entries()){
    const index=indices[i]
    assert.equal(row.index,index)
    const {s,board}=opening(index),{meta}=board
    assert.ok(!oldSeeds.has(board.seed))
    unique(seen.seeds,board.seed)
    unique(seen.maps,board.mapSHA256)
    unique(seen.openings,board.openingSHA256)
    assert.equal(meta.difficulty,2)
    assert.ok([3,4].includes(meta.size)&&[2,3,4].includes(meta.sides))
    assert.deepEqual([meta.w,meta.h],meta.size===3?[33,25]:[41,31])
    assert.equal(meta.sides,s.gold.length)
    for(const key of ['actions','trade'])assert.equal(M.townLimits(s)[key],meta.townLimits?.[key]??0)
    if(prior)assert.deepEqual({...board,v10:row.v10},prior.get(index))
    for(const p of header.policies)game(s,meta,row[p],p)
    assert.deepEqual(row,{...board,...Object.fromEntries(header.policies.map(p=>[p,row[p]]))})
  }
  totals(rows,header.policies,data)
  assert.deepEqual(fingerprint(name),header)
  assert.deepEqual(data,report(rows,header))
  console.log(file,n,'verified maps',header.policies.map(p=>[p,scores[p].wins,scores[p].decisive]))
  return {n,models:header.models,hashes:header.hashes,scores,pairs,groups}
}

if(['--write','--verify'].includes(mode)){
  const regression=await check('regression'),fresh=await check('fresh')
  assert.equal(seen.maps.size,604)
  assert.equal(regression.hashes.v11,fresh.hashes.v11)
  assert.equal(regression.models.v11,fresh.models.v11)
  const audit={maps:seen.maps.size,files,regression,fresh}
  const file=new URL('audit.json',dir)
  if(mode==='--write')writeFileSync(file,JSON.stringify(audit,null,2)+'\n')
  else assert.equal(digest(JSON.parse(source(file))),digest(audit),'Changed V11 audit')
}else await check(mode.slice(2))
