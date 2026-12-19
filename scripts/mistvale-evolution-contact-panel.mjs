// Freeze every corrected choice before consulting any held-out outcomes.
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
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {evaluate} from './mistvale-evolution-duel-games.mjs'
import {controls} from './mistvale-evolution-duel-book.mjs'
import {home,aliases,readTrials,summarize} from './mistvale-evolution-contact-trials.mjs'
import {opponentEngine} from './mistvale-evolution-contact-correction.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {contactSearch} from './mistvale-evolution-contact-search.mjs'

const revision=version([import.meta.url,...['contact-correction','contact-search','contact-trials',
  'duel-book','observe-data','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const source=join(home,'test'),tag='contact-panel/'+revision
export const dir=join(source,'panel',revision)
const levels={one:1,three:3,five:5}
const json=(folder,key)=>read(join(folder,key+'.json'))
const file=(folder,j,arm)=>join(folder,'games',j+'-'+arm+'.json.gz')
const menu=t=>t.ranks.map(r=>digest([r.action,r.original,r.cost,r.prior])).sort()
function fix(M,E,{record,prior}){
  if(!prior)return null
  return atPoints(M,record,[prior.point],(v,p)=>{
    const {original}=p,s=M.v4Visible(v)
    assert.deepEqual(record.base.trace[p.offset][2],original)
    assert.equal(s.gold[0],p.context.gold)
    const cells=landings(M,s,original.id,{root:true})
    assert.deepEqual(landings(E,s,original.id,{root:true}),cells)
    const options={reset:[original]},trees={}
    for(const [arm,depth] of Object.entries(levels)){
      const t=trees[arm]=contactSearch(E,v,original,{depth})
      assert.deepEqual(t.focus,prior.trees[arm].focus)
      assert.deepEqual(menu(t),menu(prior.trees[arm]))
      assert.equal(t.stats.legal,cells.length-1)
      assert.equal(t.stats.special,cells.filter(t=>t.special).length)
      options[arm]=[t.ranks.find(r=>!r.original).action]
    }
    return {point:{...p,options},board:prior.board,trees}
  })[0]
}
if(workerData===tag){
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  const E=opponentEngine(M)
  await batch(new URL(import.meta.url),tag,null,t=>t.prior!==undefined?fix(M,E,t):
    evaluate(M,t.record,[{point:t.point,arm:t.arm}],file(dir,t.j,t.arm),false))
}
function inputs(){
  const {key,rows}=controls('test'),prior=packed(join(source,'proposals.json.gz'))
  const original=json(source,'plan'),seal=json(source,'seal')
  assert.deepEqual(original,{revision:basename(home),key,group:'test',tasks:rows.map(r=>[r.id,r.base.hash])})
  assert.equal(rows.length,108)
  assert.equal(prior.length,rows.length)
  assert.deepEqual(seal,{plan:digest(original),proposals:digest(prior)})
  return {rows,prior,plan:{revision,group:'test',source:seal,tasks:original.tasks}}
}
function frozen(input){
  assert.deepEqual(json(dir,'plan'),input.plan)
  const list=packed(join(dir,'proposals.json.gz'))
  assert.equal(list.length,input.rows.length)
  assert.deepEqual(json(dir,'seal'),{plan:digest(input.plan),proposals:digest(list)})
  return list
}
function schedule(input){
  const list=frozen(input),old=readTrials('test')
  assert.equal(digest(old.rows.map(t=>t.proposal)),input.plan.source.proposals)
  const jobs=[],rows=[],changes={}
  for(const arm of Object.keys(levels))changes[arm]={selected:[],best:[],score:[],contact:[]}
  let reused=0
  for(const [j,record] of input.rows.entries()){
    const r=old.rows[j],proposal=list[j],{id}=record
    assert.equal(r.id,id)
    assert.equal(r.j,j)
    assert.equal(r.seat,record.proof.row.seat)
    assert.equal(r.terrain,record.base.terrain)
    assert.deepEqual(r.original,terminal(record.base,r.seat))
    const row={...r,proposal,results:{},links:{},sources:{}}
    rows.push(row)
    if(!proposal){assert.equal(r.proposal,null);continue}
    const {point}=proposal,prev=r.proposal.point
    assert.deepEqual({...point,options:prev.options},prev)
    assert.deepEqual(point.options.reset,prev.options.reset)
    assert.deepEqual(r.aliases,aliases(prev))
    for(const k of Object.keys(levels)){
      const a=r.proposal.trees[k],b=proposal.trees[k],c=changes[k]
      assert.deepEqual(menu(a),menu(b))
      assert.deepEqual(point.options[k],[b.ranks.find(t=>!t.original).action])
      if(digest(prev.options[k])!==digest(point.options[k]))c.selected.push(id)
      if(digest(a.ranks[0].action)!==digest(b.ranks[0].action))c.best.push(id)
      for(const field of ['value','contact']){
        const changed=a.ranks.some(x=>x[field]!==b.ranks.find(y=>digest(y.action)===digest(x.action))[field])
        if(changed)c[field==='value'?'score':'contact'].push(id)
      }
    }
    row.aliases=aliases(point)
    for(const arm of new Set(Object.values(row.aliases))){
      const prior=Object.keys(prev.options).find(k=>digest(prev.options[k])===digest(point.options[arm]))
      if(!prior){
        jobs.push({record,point,arm,j})
        row.sources[arm]={source:'panel',arm}
      }else{
        assert.deepEqual(prev.options[prior],point.options[arm])
        row.sources[arm]={source:'original',arm:r.aliases[prior]}
        reused++
      }
    }
  }
  return {input,old,rows,changes,reused,jobs}
}
function complete({input,old,rows,changes,reused,jobs}){
  for(const r of rows)if(r.proposal){
    const {j,proposal:{point}}=r,record=input.rows[j],prior=old.rows[j]
    for(const [arm,alias] of Object.entries(r.aliases)){
      const ref=r.sources[arm]=r.sources[alias]
      if(arm!==alias){
        assert.deepEqual(point.options[arm],point.options[alias])
        r.links[arm]=r.links[alias]
        r.results[arm]=r.results[alias]
        continue
      }
      const cached=ref.source==='original',origin=cached?prior.proposal.point:point
      const path=file(cached?source:dir,j,ref.arm)
      const saved=evaluate(null,record,[{point:origin,arm:ref.arm}],path,true)
      if(cached){
        assert.equal(saved.link,prior.links[ref.arm])
        assert.deepEqual(saved.result,prior.results[ref.arm])
        assert.deepEqual(validate(record.base,r.seat,point,arm,packed(path).data),saved.result)
      }
      r.results[arm]=saved.result
      r.links[arm]=saved.link
    }
  }
  const fresh=jobs.map(({j,arm})=>({id:rows[j].id,j,arm,link:rows[j].links[arm],...rows[j].results[arm]}))
  const union=k=>[...new Set(Object.values(changes).flatMap(c=>c[k]))]
  const summary={plan:digest(input.plan),seal:digest(json(dir,'seal')),previous:digest(old.summary),
    hash:digest(rows),...summarize(rows),reused,fresh,changes,selectedChanged:union('selected'),
    scoreChanged:union('score'),bestChanged:union('best'),contactChanged:union('contact')}
  return {dir,rows,summary,plan:input.plan}
}
function check(db){
  assert.equal(digest(packed(join(dir,'rows.json.gz'))),db.summary.hash)
  assert.deepEqual(json(dir,'summary'),db.summary)
  return db
}
export function readPanel(){return check(complete(schedule(inputs())))}
export async function run({threads=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=4)
  const input=inputs(),locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',input.plan,locked)
    const path=join(dir,'proposals.json.gz')
    if(!locked||verify){
      const tasks=input.rows.map((record,j)=>({record,prior:input.prior[j]}))
      const list=await batch(new URL(import.meta.url),tag,tasks,null,threads)
      if(!locked&&!existsSync(path))compress(path,list)
      assert.equal(digest(packed(path)),digest(list))
      write(dir,'seal',{plan:digest(input.plan),proposals:digest(list)},locked)
    }
    const state=schedule(input)
    const pending=state.jobs.filter(t=>!existsSync(file(dir,t.j,t.arm)))
    if(locked)assert.equal(pending.length,0)
    console.log(JSON.stringify({dir,pending:pending.length,reused:state.reused}))
    await batch(new URL(import.meta.url),tag,pending,null,threads)
    const db=complete(state),out=join(dir,'rows.json.gz')
    if(!locked&&!existsSync(out))compress(out,db.rows)
    assert.equal(digest(packed(out)),db.summary.hash)
    write(dir,'summary',db.summary,locked)
    return check(db)
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  const {summary}=await run({...values,threads:Number(values.threads??4)})
  console.log(JSON.stringify(summary))
}
