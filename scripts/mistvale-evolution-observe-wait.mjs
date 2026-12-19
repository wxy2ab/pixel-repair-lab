// Learn the opportunity cost of spending a game's one edit now. A later
// offer is used only as a label on training maps, never as a live input.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {disjoint} from './mistvale-evolution-observe-data.mjs'
import {actionFit,apply,frozenAction} from './mistvale-evolution-observe-action-fit.mjs'
import {dir as source} from './mistvale-evolution-observe-search.mjs'
import {dir as feedback} from './mistvale-evolution-observe-feedback.mjs'
import {portable} from './mistvale-evolution-observe-action-portable.mjs'

const revision=version([import.meta.url,...['observe-feedback','observe-action-fit','observe-learn',
  'observe-action','observe-live','observe-order','fork-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(source,'wait',revision)
const load=(folder,name)=>read(join(folder,name+'.json'))
const result=(row,pick)=>pick?row.cases.find(c=>c.point.offset===pick.offset&&
  Object.hasOwn(c.point.options,pick.arm)).results[pick.arm]:row.original

export function label(row,other){
  const {cases}=row
  assert.ok(cases.length<=2)
  if(cases.length!==2)return {sample:row,pick:null}
  const [first,last]=cases
  assert.ok(first.point.offset<=last.point.offset&&first.point.kind!==last.point.kind)
  const pick=apply(other,[last])
  const fallback=result(row,pick)
  return {sample:{...row,cases:[{...first,results:{...first.results,original:fallback}},last]},pick}
}

export function optionFit(rows){
  const boards=[...Map.groupBy(rows,r=>r.id).values()]
  const labels=new Map(),proof=[]
  for(let k=0;k<5;k++){
    const train=boards.filter((_,i)=>i%5!==k).flat()
    const test=boards.filter((_,i)=>i%5===k).flat()
    assert.equal(disjoint(train,test),boards.length)
    const {gate}=actionFit(train)
    const choices=[]
    for(const row of test){
      const {sample,pick}=label(row,gate)
      labels.set(row,sample)
      if(pick)choices.push({id:row.id,seat:row.seat,pick})
    }
    proof.push({fold:k,heldOut:[...new Set(test.map(t=>t.id))],gate:digest(gate),choices})
  }
  const {gate,metrics}=actionFit(rows.map(r=>labels.get(r)))
  return {gate,metrics,proof}
}

export function score(gate,rows){
  const selections=rows.map(row=>{
    const pick=apply(gate,row.cases)
    const a=result(row,pick)
    return {id:row.id,seat:row.seat,pick,win:a.win,timeout:a.timeout,base:row.original.win,hash:a.hash}
  })
  const count=f=>selections.filter(f).length
  return {seats:rows.length,base:count(t=>t.base),wins:count(t=>t.win),timeouts:count(t=>t.timeout),
    gained:count(t=>!t.base&&t.win),lost:count(t=>t.base&&!t.win),selected:count(t=>t.pick),
    purchases:count(t=>['hero','formation'].includes(t.pick?.arm)),selections}
}

export async function study({start=4,count=8,follow=false,verify=false,pack=false}={}){
  assert.ok(Number.isInteger(start)&&Number.isInteger(count)&&start>=0&&count>=start&&count<=8)
  const wait=async name=>{
    if(follow&&!verify)while(!existsSync(join(feedback,name+'.json')))await delay(15000)
    return load(feedback,name)
  }
  for(let n=start;n<=count;n++){
    const pair=await wait('before-'+n)
    const current=frozenAction(n)
    const input=load(source,'before-'+n)
    assert.equal(pair.policy,current.summary.model)
    assert.equal(pair.source,digest(input.training))
    const train=input.training.flatMap(({group,block,features})=>{
      const batch=load(join(source,'input'),group+'-'+block)
      assert.equal(features,digest(batch.rows))
      return batch.rows
    })
    assert.equal(disjoint(train),input.maps)
    const {gate,metrics,proof}=optionFit(train)
    const model={shared:current.model.shared,gate}
    const folder=join(dir,'before-'+n)
    const summary={revision,n,maps:input.maps,seats:train.length,pair:digest(pair),model:digest(model),metrics,proof}
    write(folder,'model',model,verify)
    write(folder,'summary',summary,verify)
    if(pack&&n===start)portable(folder,verify)
    console.log(JSON.stringify({n,folder,model:summary.model,opportunities:proof.flatMap(t=>t.choices).length}))
    if(n===count)break
    const previous=await wait('through-'+n)
    assert.equal(previous.pair,digest(pair))
    const book=load(source,'through-'+n)
    assert.equal(previous.audit,digest(book))
    const test=load(join(source,'input'),'search-'+Math.floor(n/4)+'-'+n%4)
    assert.equal(digest(test),book.input)
    assert.equal(disjoint(train,test.rows),input.maps+9)
    const direct=score(current.model.gate,test.rows),option=score(gate,test.rows)
    assert.equal(direct.wins,previous.block.wins)
    assert.deepEqual(direct.selections.map(t=>t.pick),previous.trials.map(t=>t.picked))
    const result={summary:digest(summary),input:book.input,direct,option}
    write(folder,'next',result,verify)
    const brief=({selections,...metrics})=>metrics
    console.log(JSON.stringify({n,direct:brief(direct),option:brief(option)}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{start:{type:'string'},count:{type:'string'},
    follow:{type:'boolean'},verify:{type:'boolean'},pack:{type:'boolean'}}})
  await study({...v,start:Number(v.start??4),count:Number(v.count??8)})
}
