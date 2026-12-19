// Read the sealed hard proposals and replay control orders only. Never open
// a trial outcome or ask an AI to play a continuation in this diagnostic.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {basename,join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {roots,readPursuit} from './mistvale-evolution-duel-pursuit.mjs'
import {home,proposal} from './mistvale-evolution-contact-trials.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

// Only the matrix asks this facade to enumerate wild posts. The underlying
// engine still owns occupancy, line of sight, encounters and pathfinding.
export function opponentEngine(M){
  return Object.create(M,{wildUnits:{value:()=>[]}})
}

const revision=version([import.meta.url,'mistvale-evolution-contact-trials.mjs',
  'mistvale-evolution-observe-data.mjs','mistvale-evolution-runtime.mjs'])
const source=join(home,'hard'),tag='contact-correction/'+revision
export const dir=join(source,'correction',revision)
const levels={one:1,three:3,five:5}
const json=(folder,name)=>read(join(folder,name+'.json'))
const sealed={
  plan:'a5824a95f60960a9124c42eb776866a540b9ef3fe462a31b7b69a1880924a8dc',
  proposals:'ed8617f2c384989c54c663702e4aa53473c04f96c173f4068e91671bbe9917bf'
}
function inputs(){
  const db=roots(),p=readPursuit(),records=db.rows.filter(t=>p.remaining.includes(t.id))
  assert.equal(new Set(p.remaining).size,73)
  assert.deepEqual(records.map(t=>t.id),p.remaining)
  const tasks=records.map(t=>[t.id,t.base.hash])
  const original=json(source,'plan'),list=packed(join(source,'proposals.json.gz'))
  assert.deepEqual(original,{revision:basename(home),key:digest([db.key,p.summary]),group:'hard',tasks})
  assert.deepEqual(json(source,'seal'),sealed)
  assert.deepEqual({plan:digest(original),proposals:digest(list)},sealed)
  assert.equal(list.length,records.length)
  assert.equal(list.filter(Boolean).length,66)
  return {plan:{revision,source:sealed,tasks},records,list}
}

// Check *all* actual destinations, paths and special cells, before either
// search narrows that legal set to the six candidate first moves.
function checkLegal(M,E,record,point){
  const [receipt]=atPoints(M,record,[point],v=>{
    const {original}=point
    assert.deepEqual(record.base.trace[point.offset][2],original)
    const s=M.v4Visible(v)
    const before=landings(M,s,original.id,{root:true})
    const after=landings(E,s,original.id,{root:true})
    assert.deepEqual(after,before)
    const available=before.filter(p=>!p.hold&&!p.special).map(({x,y,z,cost})=>
      [digest({kind:'move',id:original.id,x,y,z}),cost])
    return {before:digest(before),after:digest(after),legal:before.length-1,
      special:before.filter(p=>p.special).length,available}
  })
  return receipt
}
if(workerData===tag){
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  const E=opponentEngine(M)
  await batch(new URL(import.meta.url),tag,null,record=>{
    const fixed=proposal(E,record)
    return {fixed,receipt:fixed?checkLegal(M,E,record,fixed.point):null}
  })
}

const key=r=>digest(r.action)
function inspect(old,fixed,name,receipt){
  const a=old.trees[name],b=fixed.trees[name]
  const candidate=t=>t.ranks.find(r=>!r.original)
  const available=new Map(receipt.available)
  for(const [p,t] of [[old,a],[fixed,b]]){
    assert.equal(t.depth,levels[name])
    assert.equal(t.stats.legal,receipt.legal)
    assert.equal(t.stats.special,receipt.special)
    assert.equal(t.stats.roots,t.ranks.length)
    assert.equal(new Set(t.ranks.map(key)).size,t.ranks.length)
    assert.deepEqual(t.ranks.filter(r=>r.original).map(r=>r.action),[p.point.original])
    assert.deepEqual(p.point.options[name],[candidate(t).action])
    for(const r of t.ranks){
      assert.equal(available.get(key(r)),r.cost)
      assert.ok(Number.isFinite(r.value))
    }
  }
  assert.deepEqual(b.focus,a.focus)
  assert.deepEqual(b.ranks.map(key).sort(),a.ranks.map(key).sort())
  const changes=[]
  for(const r of a.ranks){
    const q=b.ranks.find(x=>key(x)===key(r))
    assert.equal(q.prior,r.prior)
    const line=digest(q.line)!==digest(r.line)
    const teams=digest(q.teams)!==digest(r.teams)
    if(q.value!==r.value||q.contact!==r.contact||q.partner!==r.partner||line||teams)
      changes.push({action:r.action,original:r.original,value:[r.value,q.value],
        contact:[r.contact,q.contact],partner:[r.partner,q.partner],line,teams})
  }
  const choice=r=>({action:r.action,value:r.value,contact:r.contact,partner:r.partner})
  return {roots:a.ranks.length,changes,
    selected:[choice(candidate(a)),choice(candidate(b))],
    best:[choice(a.ranks[0]),choice(b.ranks[0])]}
}
function compare(id,old,fixed,receipt){
  if(!old){
    assert.equal(fixed,null)
    assert.equal(receipt,null)
    return {id,offered:false}
  }
  assert.ok(fixed&&receipt,id)
  const context=p=>({...p.point,options:{reset:p.point.options.reset},board:p.board})
  assert.equal(digest(context(old)),digest(context(fixed)),id)
  assert.equal(receipt.before,receipt.after)
  assert.equal(receipt.available.length,receipt.legal-receipt.special)
  const depths={}
  for(const name of Object.keys(levels))depths[name]=inspect(old,fixed,name,receipt)
  return {id,offered:true,offset:old.point.offset,round:old.point.round,depths}
}

function summarize(plan,rows,proposals,receipts){
  const active=rows.filter(r=>r.offered),depths={}
  const changed=([a,b])=>key(a)!==key(b)
  for(const name of Object.keys(levels)){
    const ids=fn=>active.filter(r=>fn(r.depths[name])).map(r=>r.id)
    const scores=t=>t.value[0]!==t.value[1]
    const contact=t=>t.contact[0]!==t.contact[1]
    const roots=active.flatMap(r=>r.depths[name].changes)
    depths[name]={selectedChanged:ids(t=>changed(t.selected)),bestChanged:ids(t=>changed(t.best)),
      scoreChanged:ids(t=>t.changes.some(scores)),contactChanged:ids(t=>t.changes.some(contact)),
      lineChanged:ids(t=>t.changes.some(c=>c.line)),teamChanged:ids(t=>t.changes.some(c=>c.teams)),
      roots:active.reduce((n,r)=>n+r.depths[name].roots,0),
      scores:roots.filter(scores).length,contacts:roots.filter(contact).length}
  }
  const union=k=>active.filter(r=>Object.values(depths).some(d=>d[k].includes(r.id))).map(r=>r.id)
  return {plan:digest(plan),hash:digest(rows),proposals:digest(proposals),receipts:digest(receipts),
    count:rows.length,offered:active.length,legal:{checked:active.length,same:true,
      destinations:receipts.reduce((n,r)=>n+(r?.legal??0),0)},depths,
    selectedChanged:union('selectedChanged'),bestChanged:union('bestChanged'),
    scoreChanged:union('scoreChanged'),contactChanged:union('contactChanged')}
}
function analyze({plan,list},proposals,receipts){
  assert.equal(proposals.length,list.length)
  assert.equal(receipts.length,list.length)
  const rows=list.map((item,i)=>compare(plan.tasks[i][0],item,proposals[i],receipts[i]))
  const summary=summarize(plan,rows,proposals,receipts)
  return {dir,plan,summary,rows,proposals,receipts}
}
export function readCorrection(){
  const input=inputs()
  assert.deepEqual(json(dir,'plan'),input.plan)
  const db=analyze(input,packed(join(dir,'proposals.json.gz')),packed(join(dir,'receipts.json.gz')))
  assert.deepEqual(json(dir,'rows'),db.rows)
  assert.deepEqual(json(dir,'summary'),db.summary)
  return db
}
export async function run({threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  const input=inputs(),locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',input.plan,locked)
    const out=await batch(new URL(import.meta.url),tag,input.records,null,threads)
    const db=analyze(input,out.map(t=>t.fixed),out.map(t=>t.receipt))
    for(const key of ['proposals','receipts']){
      const file=join(dir,key+'.json.gz')
      if(!locked&&!existsSync(file))compress(file,db[key])
      assert.equal(digest(packed(file)),digest(db[key]))
    }
    write(dir,'rows',db.rows,locked)
    write(dir,'summary',db.summary,locked)
    return readCorrection()
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  const {summary}=await run({threads:Number(values.threads??2),verify:values.verify})
  console.log(JSON.stringify({dir,summary}))
}
