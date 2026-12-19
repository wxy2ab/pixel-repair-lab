// SEARCH-only snapshot of every paired terminal on public round-one views.
// The browser input is c,x only. No arm order, trajectory or payoff enters x.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {existsSync,readFileSync,mkdirSync,linkSync,unlinkSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {packed} from './mistvale-evolution-jobs.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {load,merge} from './mistvale-evolution-inlet-shoal-study.mjs'
import {root as boards} from './mistvale-evolution-inlet-shoal-board.mjs'
import {root as logs} from './mistvale-evolution-inlet-shoal-log.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as stream,read} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {root as forecast} from './mistvale-evolution-inlet-shoal-forecast.mjs'
import {root as release,parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {menu} from './mistvale-evolution-inlet-relay-model.mjs'

const eq=assert.deepEqual
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export const root=join(home,'..','rl','options-input-v1')
const file=(dir,name)=>join(dir,name+'.json')
const range=(a,n)=>Array.from({length:n},(_,i)=>a+i)
const menus=Object.fromEntries(['eliminate','leaders'].flatMap(goal=>['open','limited'].flatMap(mode=>
  [2,3,4].map(n=>{const group=[goal,mode,n].join('/');return [group,menu(group)]}))))
function input(dir){
  const p=get(dir,'plan')
  eq([p.split,p.revision],['search',basename(dir)])
  return p
}
function terminal(y,seat,n,path){
  assert.match(y.hash,/^[a-f0-9]{64}$/)
  assert.ok(y.winner===null||Number.isInteger(y.winner)&&y.winner>=0&&y.winner<n)
  eq(y.win,y.winner===seat)
  assert.ok(typeof y.timeout==='boolean'&&(!y.timeout||y.winner===null))
  for(const k of ['rounds','losses','actions'])assert.ok(Number.isInteger(y[k])&&y[k]>=0)
  assert.ok(y.actions>0&&Array.isArray(path))
  let spent=0
  for(const q of path){
    assert.ok(q.spent>spent&&q.spent<y.actions)
    spent=q.spent
  }
  return {...y,cost:y.actions,commands:y.actions,checkpoints:path.length}
}
function prepare(t,schema,weights){
  const {i,seat,group,c,terrain,x}=t
  assert.match(terrain,/^[a-f0-9]{64}$/)
  eq(group,[c.goal,c.slots?'limited':'open',c.n].join('/'))
  const arms=menus[group]
  assert.ok(arms)
  for(const set of [t.paths,t.results])eq(Object.keys(set).sort(),arms.slice().sort())
  if(x!==null){
    eq(Object.keys(x),schema)
    assert.ok(Object.values(x).every(Number.isFinite))
  }
  const shoal=pick(weights,c)
  assert.ok(arms.includes(shoal),'Unregistered Shoal arm '+shoal)
  const results=Object.fromEntries(arms.map(a=>[a,terminal(t.results[a],seat,c.n,t.paths[a])]))
  return {i,seat,terrain,group,c,x:x===null?null:schema.map(k=>x[k]),shoal,results}
}

function verifySeries(b,state){
  const block=join(series,'block-'+b),tag='closed-'+b
  const seal=get(series,tag),tapes=packed(join(block,'tapes.json.gz'))
  const page=get(stream,'page-'+b),check=get(forecast,tag),scores=get(forecast,'rows-'+b)
  const ids=state.queue.slice((b-1)*36,b*36)
  eq([seal.b,seal.tapes,seal.upstream,tapes.ids],[b,digest(tapes),tapes.chain,ids])
  eq([page.chain,page.closed],[state.page,digest(seal)])
  eq([check.b,check.tag,check.chain,check.source,check.board,check.rows],
    [b,state.tags[b-1],state.forecast,digest(seal),digest(page),digest(scores)])
  state.forecast=digest(check)
  state.page=digest(page)
  // This reader also verifies the Series ticket and seal chains, feature
  // schema, upstream SEARCH plan, seat order and the public page digest.
  const data=merge(tapes.rows,read(b))
  eq(scores.length,data.length)
  for(const [k,t] of data.entries()){
    const r=scores[k]
    eq([r.i,r.seat,r.terrain,r.group,r.c,r.results,r.routes.frozen],
      [t.i,t.seat,t.terrain,t.group,t.c,t.results,pick(state.weights,t.c)])
  }
  return {data,source:{series:digest(seal),board:digest(page),forecast:digest(check),tag:check.tag}}
}

function publish(files){
  // Preflight the whole snapshot. An existing plan or data mismatch leaves
  // every file untouched. Hard-link publication also rejects racing writers.
  mkdirSync(root,{recursive:true})
  for(const [name,bytes] of files){
    const path=file(root,name)
    if(existsSync(path))assert.ok(readFileSync(path).equals(bytes),'Snapshot conflict '+path)
  }
  for(const [name,bytes] of files){
    const path=file(root,name)
    if(existsSync(path))continue
    const tmp=path+'.'+process.pid+'.tmp'
    writeFileSync(tmp,bytes,{flag:'wx'})
    try{linkSync(tmp,path)}finally{unlinkSync(tmp)}
    assert.ok(readFileSync(path).equals(bytes))
  }
}

export function run(){
  const schema=get(boards,'features'),weights=parameters()
  const p=input(boards),l=input(logs),s=input(series),v=input(stream),f=input(forecast)
  const prior=get(boards,'summary'),history=get(logs,'summary'),stamp=get(forecast,'stamp')
  eq([prior.plan,prior.features,prior.seats,history.plan,history.n],[digest(p),digest(schema),2916,digest(l),2916])
  eq([s.provenance.split,s.batch,s.frozen,v.series,v.features,v.board,f.source,stamp.plan,stamp.tags.length],
    ['search',36,digest(weights),digest(s),digest(schema),basename(boards),digest(s),digest(f),30])
  eq([schema.length,new Set(schema).size,f.queue.length],[188,188,1080])
  const sealed=range(1,30).filter(b=>existsSync(file(forecast,'closed-'+b)))
  eq(sealed,range(1,sealed.length))
  const order=[...range(184,27),...sealed]
  const sources={board:digest(prior),log:digest(history),series:digest(s),stream:digest(v),
    forecast:digest(stamp),release:basename(release),weights:digest(weights)}
  const plan={format:1,split:'search',exporter:sha(readFileSync(new URL(import.meta.url))),schema,menus,
    order,sources,publicInput:['c','x'],window:p.window,cost:'Total commands across all seats per completed arm',
    duplicates:'Keep the first whole board by terrain. Report later copies without splitting seats.',
    hash:'SHA-256 of UTF-8 JSON file bytes, no trailing newline'}
  const files=new Map(),batches=[],overlaps=[],seen=new Map(),byId=new Map(),groups={},picks={}
  let n=0,missing=0,calls=0,commands=0
  function add(id,data,source){
    const maps=Map.groupBy(data,t=>t.i),rows=[]
    eq([maps.size,data.length],[36,108])
    for(const [i,team] of maps){
      const {terrain,c,group}=team[0]
      eq(team.map(t=>t.seat).sort(),range(0,c.n))
      const ready=team.map(t=>{
        eq([t.terrain,t.group,t.c.n,t.c.first],[terrain,group,c.n,+(t.seat===0)])
        eq(t.results.base.hash,team[0].results.base.hash)
        return prepare(t,schema,weights)
      })
      if(byId.has(i))eq(byId.get(i),terrain)
      byId.set(i,terrain)
      if(seen.has(terrain)){
        overlaps.push({id,i,terrain,seats:team.length,first:seen.get(terrain)})
        continue
      }
      seen.set(terrain,{id,i})
      for(const row of ready){
        rows.push(row)
        if(row.x===null)missing++
        groups[group]=(groups[group]??0)+1
        picks[row.shoal]=(picks[row.shoal]??0)+1
        for(const y of Object.values(row.results)){calls++;commands+=y.actions}
      }
    }
    n+=rows.length
    const bytes=Buffer.from(JSON.stringify(rows))
    batches.push({id,rows:rows.length,maps:new Set(rows.map(t=>t.i)).size,hash:sha(bytes),source})
    files.set(id,bytes)
  }
  for(const j of range(184,27)){
    const info=prior.pages[j-184],page=get(boards,'page-'+j),log=get(logs,'page-'+j)
    eq([info.index,info.key,info.n,log.parent],[j,digest(page),108,page.source])
    eq(log,history.pages[j-184])
    add(j,load(j,j),{board:info.key,log:log.key})
  }
  eq([seen.size,n,missing,calls],[972,2916,prior.missing,history.calls])
  const state={queue:f.queue,tags:stamp.tags,forecast:digest(stamp),page:digest(v),weights}
  for(const b of sealed){
    const {data,source}=verifySeries(b,state)
    add(b,data,source)
  }
  const summary={split:'search',plan:digest(plan),order,batches,maps:seen.size,rows:n,missing,overlaps,
    groups,picks,terminals:calls,commands}
  publish(new Map([['plan',Buffer.from(JSON.stringify(plan))],...files,['summary',Buffer.from(JSON.stringify(summary))]]))
  console.log(root)
  console.log(JSON.stringify({...summary,batches:batches.length,overlaps:overlaps.length}))
  return summary
}
if(import.meta.main)run()
