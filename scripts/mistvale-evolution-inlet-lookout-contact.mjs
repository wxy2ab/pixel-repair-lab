// Only sealed SEARCH records. Appending one complete page never changes
// the decision model or any earlier decision. No simulation is required.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as value} from './mistvale-evolution-inlet-lookout-fit.mjs'
import {root as baseline,read} from './mistvale-evolution-inlet-lookout-data.mjs'
import {root as stream,read as branch} from './mistvale-evolution-inlet-lookout-branches.mjs'
import {root as feed,read as ford} from './mistvale-evolution-inlet-ford-feed.mjs'
import {root as flow} from './mistvale-evolution-inlet-ford-flow.mjs'
import {pointAt} from './mistvale-evolution-inlet-lookout-contact-policy.mjs'
import {train,score,apply,tune,report,options,margins} from './mistvale-evolution-inlet-lookout-contact-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-lookout-contact.mjs')])
export const root=join(home,'..','inlet-lookout-contact',revision)
const eq=assert.deepEqual
const has=(dir,k)=>existsSync(join(dir,k+'.json'))
const key=t=>[t.i,t.seat,t.terrain].join('/')
const range=(n,start=0)=>Array.from({length:n},(_,i)=>i+start)

function reference(){
  const board=get(value,'interim'),other=get(value,'interim-controls'),stamp=get(value,'interim-seal')
  const plan=get(value,'plan'),src=get(baseline,'plan'),schema=get(baseline,'features')
  const pages=range(8,184).map(i=>get(baseline,'page-'+i).hash)
  eq([src.split,plan.split,plan.source,plan.schema,board.keys,board.through],
    ['search','search',digest(src),digest(schema),schema,191])
  eq(stamp,{key:digest(plan),through:191,source:digest(pages),models:digest({board,simple:other.simple,rule:other.rule})})
  return {board,src,stamp}
}

function check(data,visited){
  eq([data.length,new Set(data.map(t=>t.terrain)).size,new Set(data.map(t=>t.i)).size],[36,12,12])
  for(const [terrain,rows] of Map.groupBy(data,t=>t.terrain)){
    assert.ok(!visited.has(terrain))
    visited.add(terrain)
    eq(rows.map(t=>t.seat).sort(),range(rows[0].players))
    assert.ok(rows.every(t=>t.i===rows[0].i&&t.players===rows.length))
  }
}

function example(t,points,board){
  const {i,terrain,seat,players,x,results,offset}=t
  eq(x===null,offset===null)
  if(x){
    eq(x.players,players)
    assert.ok(offset>=0&&offset<results.base.actions)
  }
  const seen=pointAt(points,offset,board.keys)
  if(seen){
    assert.ok(seen.offset<=offset&&seen.x.round<=x.round)
    if(seen.offset===offset)eq(seen.x.round,x.round)
  }
  return {i,terrain,seat,players,x,results,offset,seen,opening:t.opening??'base'}
}

function old(index,fordRows,ref,visited){
  assert.ok(index>=192&&index<=210)
  const seal=get(baseline,'page-'+index),data=[]
  eq([seal.grid,seal.schema],[ref.src.stamps[index-184].grid,digest(ref.board.keys)])
  for(const t of read(index)){
    const row=fordRows.get(key(t))
    if(!row)continue
    eq([row.results.base,row.links.base,row.players],[t.y,t.link,t.players])
    data.push(example(row,t.points,ref.board))
  }
  check(data,visited)
  return data
}

function history(b,ref,visited){
  const dir=join(flow,'block-'+b),plan=get(flow,'plan'),p=get(stream,'plan')
  const seal=get(flow,'closed-'+b),rows=get(dir,'rows'),ticket=get(dir,'ticket')
  const chain=digest(b===1?plan:get(flow,'closed-'+(b-1)))
  eq([plan.split,p.split,p.schema,seal.b,seal.chain,seal.ticket,seal.rows],
    ['search','search',digest(ref.board.keys),b,chain,digest(ticket),digest(rows)])
  eq([...new Set(rows.map(t=>t.i))],plan.ids.slice((b-1)*12,b*12))
  const lookup=new Map(p.ids.slice((b-1)*36,b*36).map(([i,terrain],j)=>[i,{terrain,j:(b-1)*36+j}]))
  const cache=new Map(),data=rows.map((t,n)=>{
    const {terrain,j}=lookup.get(t.i)
    if(!cache.has(j))cache.set(j,branch(j))
    const r=cache.get(j).find(u=>u.seat===t.seat),receipt=get(dir,'seat-'+(n+1))
    eq([r.i,r.terrain,t.terrain,r.results[t.opening],r.results.base],
      [t.i,terrain,terrain,t.results.base,t.original])
    eq([digest(receipt),receipt.ticket,receipt.row,receipt.ref],
      [seal.receipts[n],seal.ticket,digest(t),r.links[t.opening]])
    return example(t,r.paths[t.opening],ref.board)
  })
  check(data,visited)
  return data
}

function ready(b){
  return has(flow,'closed-'+b)&&range(36,(b-1)*36).every(j=>has(stream,'map-'+j))
}

export async function run(mode){
  assert.ok(['run','verify','follow'].includes(mode))
  const verify=mode==='verify'
  const ref=reference(),visited=new Set()
  const oldReady=i=>has(baseline,'page-'+i)
  const stopped=()=>!verify&&existsSync(join(root,'STOP'))
  console.log(root)
  while(!range(12,192).every(oldReady)){
    if(stopped()||mode==='run')return
    assert.ok(!verify)
    await wait(10000)
  }
  const fp=get(feed,'plan')
  eq([fp.split,fp.pages],['search',36])
  const rows=range(36,1).flatMap(b=>ford(b)),bank=new Map(rows.map(t=>[key(t),t]))
  eq(bank.size,rows.length)
  const source=index=>old(index,bank,ref,visited)
  const learn=range(9,192).flatMap(source),cal=range(3,201).flatMap(source)
  const plan={revision,split:'search',reference:ref.stamp,ford:digest(fp),options,margins,
    fit:[192,200],cal:[201,203],reserved:[204,210],historical:[1,6],
    trainHash:digest(learn),calHash:digest(cal),primary:'lookout vs unchanged opening',
    ablation:'core substitutes the continuation probability only',scope:'Historical SEARCH, no promotion'}
  save(root,'plan',plan,verify)
  const {model,counts}=train(learn),validation=score(cal,model,ref.board)
  const tuning=tune(validation),ticket={plan:digest(plan),model:digest(model),counts,tuning,
    calibration:report(apply(validation,tuning.margin))}
  save(root,'model',model,verify)
  save(root,'ticket',ticket,verify)
  console.log('locked',tuning.margin,counts)
  const tracks=[{name:'historical',first:1,last:6,ready,load:i=>history(i,ref,visited)},
    {name:'reserved',first:204,last:210,ready:oldReady,load:source}]
  for(const track of tracks)Object.assign(track,{next:track.first,all:[],chain:digest(ticket)})
  do{
    for(const t of tracks){
      while(t.next<=t.last&&!stopped()){
        const i=t.next,name=t.name+'-'+i,closed='closed-'+name,done=has(root,closed)
        if(verify&&!done)break
        if(!t.ready(i)){assert.ok(!done);break}
        const page=t.load(i),result=apply(score(page,model,ref.board),tuning.margin)
        t.all.push(...result)
        const seal={source:digest(page),previous:t.chain,rows:digest(result),now:report(result),all:report(t.all)}
        save(root,name,result,verify||done)
        save(root,closed,seal,verify||done)
        t.chain=digest(seal);t.next++
        console.log(name,JSON.stringify({vsOpening:seal.all.lookout.all,vsCore:seal.all.contrast.all,observed:seal.all.observed}))
      }
    }
    if(mode!=='follow'||stopped()||tracks.every(t=>t.next>t.last))break
    await wait(12000)
  }while(true)
  if(verify)assert.ok(tracks[0].all.length>=36)
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.replace(/^--/,'')??'run')
}
