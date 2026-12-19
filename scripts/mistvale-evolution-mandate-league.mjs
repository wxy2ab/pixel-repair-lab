// Time-ordered paired shadow league. Search and live each retain a
// separate incumbent. No development/trial outcome enters this file.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {dir as home,panel} from './mistvale-evolution-mandate-data.mjs'
import {sequence} from './mistvale-evolution-mandate-policy.mjs'
import {learn,grades,chooseRetry} from './mistvale-evolution-mandate-learn.mjs'

const revision=version([import.meta.url,...['mandate','mandate-data','mandate-policy','mandate-learn',
  'entry-fit','rendezvous-learn','rendezvous-zones'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'league',revision)
export function initial(gate){
  const never=n=>({n,mean:[0,0,0],trees:[[0,0,0]]})
  const models={1:{...gate.models[0],n:67},2:{...gate.models[1],n:67},3:never(58),4:never(72)}
  return {gate:{models,margin:gate.margin,risk:gate.caution},search:null}
}
export function fixedRetry(row){
  if(row.games[0].win)return 0
  return [1,3,4].find(arm=>row.events.some(t=>t.arms.includes(arm)))??0
}
export function choices(rows,model){
  return rows.map(r=>({live:sequence(model.gate,r.events),
    search:model.search?chooseRetry(r,model.search):fixedRetry(r)}))
}
export function select(incumbent,trial,rows){
  const left=choices(rows,incumbent),right=choices(rows,trial)
  const a=grades(rows,left),b=grades(rows,right)
  const live=b.live>a.live&&b.timeouts<=a.timeouts
  // Exactly one attempt per eligible failure, identical menus for both.
  assert.equal(a.cost,b.cost)
  const search=b.solved>a.solved
  const selected={gate:live?trial.gate:incumbent.gate,search:search?trial.search:incumbent.search}
  const current=grades(rows,choices(rows,selected))
  assert.equal(current.live,live?b.live:a.live)
  assert.equal(current.solved,search?b.solved:a.solved)
  return {selected,details:{left,right},result:{a,b,live,search,current}}
}
export function advance(stale,result){
  return {live:result.live?0:stale.live+1,search:result.search?0:stale.search+1}
}
export function challenger(rows,stale){
  const options=['balanced','conservative','diversify']
  const live=options[stale.live%3],search=options[(3-stale.search%3)%3]
  const a=learn(rows,live),b=live===search?a:learn(rows,search)
  return {live,search,gate:a.gate,models:b.search}
}
export function league({through=4,prepare=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=3&&through<16384)
  const original=frozen()
  let incumbent=initial(original.gate),stale={live:0,search:0},parent=original.key
  const rows=[],maps=new Set(),sources=[]
  function add(index){
    const block=panel(index)
    const keys=new Set(block.rows.map(t=>t.key))
    for(const key of keys){assert.ok(!maps.has(key));maps.add(key)}
    sources.push(block.summary.hash)
    rows.push(...block.rows)
    return block
  }
  for(let k=0;k<3;k++)add(k)
  assert.deepEqual([...maps].sort(),original.plan.maps)
  for(let k=3;k<=through;k++){
    const folder=join(dir,'stage-'+k)
    const proposed=challenger(rows,stale)
    const trial={gate:proposed.gate,search:proposed.models}
    const locked=verify||existsSync(join(folder,'plan.json'))
    const plan={revision,k,parent,incumbent:digest(incumbent),candidate:digest(trial),
      training:sources.slice(),maps:maps.size,stale,style:[proposed.live,proposed.search]}
    write(folder,'candidate',trial,locked)
    write(folder,'plan',plan,locked)
    if(prepare&&k===through){console.log(JSON.stringify({prepared:k,plan:digest(plan)}));return}
    const data=add(k)
    const {selected,details,result}=select(incumbent,trial,data.rows)
    const next=advance(stale,result)
    const summary={plan:digest(plan),source:data.summary.hash,details:digest(details),
      result,selected:digest(selected),next}
    const sealed=verify||existsSync(join(folder,'summary.json'))
    write(folder,'details',details,sealed)
    write(folder,'selected',selected,sealed)
    write(folder,'summary',summary,sealed)
    stale=next;incumbent=selected;parent=digest(summary)
    console.log(JSON.stringify({stage:k,parent,result}))
  }
  return {parent,incumbent,maps:[...maps],rows,stale}
}
export function stage(index=4){
  const f=name=>read(join(dir,'stage-'+index,name+'.json'))
  const plan=f('plan'),candidate=f('candidate'),summary=f('summary'),selected=f('selected')
  assert.equal(plan.revision,revision)
  assert.equal(plan.k,index)
  assert.equal(digest(candidate),plan.candidate)
  assert.equal(digest(plan),summary.plan)
  assert.equal(digest(f('details')),summary.details)
  assert.equal(digest(selected),summary.selected)
  return {key:digest(summary),summary,selected,candidate,plan}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},prepare:{type:'boolean'},verify:{type:'boolean'}}})
  league({...v,through:Number(v.through??4)})
}
