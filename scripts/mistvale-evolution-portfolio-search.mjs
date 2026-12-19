// Restartable rounds over the union of the three earlier searches.
// Commit a round only after an independent replay of each new win.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {best,better} from './mistvale-evolution-relay-learn.mjs'
import {compare} from './mistvale-evolution-rank-stats.mjs'
import {input} from './mistvale-evolution-portfolio-input.mjs'
import {fit,paired,plan,specOf} from './mistvale-evolution-portfolio-select.mjs'
import {run} from './mistvale-evolution-portfolio-games.mjs'

const root=join(home,'../portfolio/continuation')
const revision=()=>version([import.meta.url,...['portfolio-games','portfolio-input','portfolio-policy',
  'portfolio-select','routing-buff','relay-focus','relay-learn','rank-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
function prepare(items,step,model){
  const jobs=[],skipped=[]
  for(const [i,t] of items.entries()){
    const moves=step===1?paired(t,model,i):plan(t,model,step-1,i)
    const prior=t.row[best(t.row)]
    if(!moves&&!prior.win)skipped.push(t.id)
    for(const m of moves??[]){
      assert.ok(t.row[m.parent])
      jobs.push({i,id:t.id,prior:prior.link,parentLink:t.row[m.parent].link,
        cost:prior.actions,...m})
    }
  }
  return {step,model,skipped,jobs:jobs.sort((a,b)=>b.cost-a.cost)}
}

function comparison(moves,games,items){
  const pairs=new Map()
  for(const [j,m] of moves.entries())if(m.paired){
    const {task:{stage,i},proof:{row:{config,seat}}}=items[m.i]
    const players=config.sides
    if(!pairs.has(m.id))pairs.set(m.id,{stage,i,id:m.id,players,rootActions:m.cost})
    const t=games[j]
    const g={...t,stage,i,players,stream:0,seat,edits:t.events.filter(e=>e.choice!==0).length}
    pairs.get(m.id)[m.operator==='patch'?'ranked':'random']=[g]
  }
  return pairs.size?{ranked:'patch',random:'focus',...compare([...pairs.values()])}:null
}

const champion=t=>({link:t.link,hash:t.hash,spec:specOf(t),rounds:t.rounds,losses:t.losses,actions:t.actions})
export function update(items,moves,games){
  const trials=[],changed=[],pending=new Map()
  for(const [index,m] of moves.entries()){
    const {row,proof,id}=items[m.i],t=games[index]
    assert.equal(id,t.id)
    assert.deepEqual(t.spec,m.spec)
    assert.equal(t.combat,row[0].combat)
    if(!pending.has(id))pending.set(id,{row,prior:row[best(row)]})
    assert.equal(pending.get(id).prior.link,m.prior)
    assert.equal(m.parentLink,row[m.parent].link)
    if(m.operator==='buff'&&!t.casts)assert.equal(t.hash,row[m.parent].hash)
    const duplicate=t.hash===proof.hash||row.some(g=>g.hash===t.hash)
    const entry={...t,duplicate,operator:m.operator,refine:m.refine,parent:m.parentLink}
    if(m.operator==='buff'){
      entry.supportParent=m.parentLink
      entry.supportMode=m.spec.support
    }
    row.push(entry)
    const {events,...saved}=entry
    trials.push(saved)
  }
  // A paired search has no order between arms. Compare its best result
  // once against the actual entry champion, never against its sibling.
  for(const [id,{prior,row}] of pending){
    const t=row[best(row)]
    if(t.win&&better(t,prior))changed.push({id,wasWin:prior.win,previous:prior.link,
      parent:t.parent,operator:t.operator,...champion(t)})
  }
  return {trials,changed}
}

async function advance(state,opts){
  const {items,parent,step,folder,total}=state
  const locked=existsSync(join(folder,'round-'+step+'.json'))
  const config=prepare(items,step,fit(items)),{jobs:moves,skipped}=config
  write(folder,'plan-'+step,{parent,...config},opts.verify||locked)
  const jobs=moves.map(({i,id,spec})=>({proof:items[i].proof,id,spec}))
  console.log(JSON.stringify({step,trials:moves.length,skipped:skipped.length,history:config.model.history}))
  const games=await run(folder,jobs,{threads:opts.threads,verify:opts.verify||locked})
  const pairedStats=step===1?comparison(moves,games,items):null
  const {trials,changed}=update(items,moves,games)
  const wins=games.flatMap((t,i)=>t.win?[jobs[i]]:[])
  if(!locked&&!opts.verify||opts.replay)await run(folder,wins,{threads:opts.threads,replay:true})
  const proof=wins.length?games.filter(t=>t.win).map(t=>({id:t.id,hash:t.hash,link:t.link})):[]
  write(folder,'confirmed-'+step,proof,opts.verify||locked)
  const unresolved=[],library=[]
  for(const {id,row,origin} of items){
    const g=row[best(row)]
    if(g.win)library.push({id,origin,...champion(g)})
    else unresolved.push(id)
  }
  const summary={step,won:total.before+library.length,remaining:unresolved.length,
    newWins:changed.filter(t=>!t.wasWin).length,improvements:changed.filter(t=>t.wasWin).length,
    trials:trials.length,actions:trials.reduce((n,t)=>n+t.actions,0),duplicates:trials.filter(t=>t.duplicate).length,
    confirmed:proof.length,skipped}
  assert.equal(summary.won+unresolved.length,1024)
  assert.equal(summary.won,state.won+summary.newWins)
  const book={parent,step,plan:digest({parent,...config}),proof:digest(proof),summary,
    trials,changed,pairedStats,library,unresolved}
  write(folder,'round-'+step,book,opts.verify||locked)
  console.log(JSON.stringify(summary))
  return {...state,parent:digest(book),step:step+1,won:summary.won}
}
export async function search({key,until=6,threads=5,verify=false,replay=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const release=verify?()=>{}:lock(root)
  try{
    const manifest=join(root,'config.json')
    key??=existsSync(manifest)?read(manifest).key:digest(read(join(home,'../branch/inventory/latest.json')))
    assert.match(key,/^[0-9a-f]{64}$/)
    const snapshot=read(join(home,'../branch/inventory/history',key+'.json'))
    assert.equal(digest(snapshot),key)
    assert.ok(snapshot.archives.every(t=>t.step===9),'Waiting for round 9 and all confirmations')
    const {items,total}=await input(key)
    const config={key,total,revision:revision(),
      initial:items.map(({id,row})=>({id,links:row.map(t=>t.link)}))}
    write(root,'config',config,verify)
    let state={items,total,parent:digest(config),folder:root,step:1,won:total.won}
    while(state.step<=until)state=await advance(state,{threads,verify,replay})
    return {key:state.parent,won:state.won}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{key:{type:'string'},threads:{type:'string'},until:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['until','threads'])if(k in v)v[k]=Number(v[k])
  console.log(JSON.stringify(await search(v)))
}
