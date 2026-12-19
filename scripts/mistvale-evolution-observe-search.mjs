// Train on the River fork book. Test and only then learn each new block
// of complete rotations. Independent from the shared-policy routing gate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup} from './mistvale-evolution-fork-panel.mjs'
import {validate,terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {code,home,atPoints,disjoint} from './mistvale-evolution-observe-data.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {fitOrder,compare,failures} from './mistvale-evolution-observe-order.mjs'

const revision=digest([code,version([import.meta.url,...['observe-order','observe-learn','fork-learn',
  'fork-panel','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])])
export const dir=join(home,'search',revision)

function features(M,live){
  const x={}
  for(const [name,fn] of [['budget',budget],['space',space]])
    for(const [k,v] of Object.entries(fn(M,live))){
      assert.ok(Number.isFinite(v))
      x[name+'/'+k]=v
    }
  return x
}

function readBlock(env,block,verify){
  const M=runtime(),{db,key,dir:archive,config}=env
  const book=read(join(archive,'block-'+block+'.json'))
  assert.equal(book.key,key)
  assert.equal(book.block,block)
  assert.equal(book.hash,digest(book.rows))
  const width=db.tasks.length/4
  const tasks=db.tasks.slice(width*block,width*(block+1))
  assert.equal(book.rows.length,width)
  const restore=installKnownForts(M)
  try{
    const rows=book.rows.map((row,i)=>{
      const {seat,players}=row,task=tasks[i]
      assert.deepEqual({i:row.i,seat,players},task)
      const record=db.load(task),{base}=record
      assert.deepEqual(row.original,terminal(base,seat))
      const cases=atPoints(M,record,row.cases.map(c=>c.point),(v,point)=>{
        assert.equal(v.gold[0],point.context.gold)
        const {results}=row.cases.find(c=>c.point===point)
        assert.deepEqual(results.original,row.original)
        const x=features(M,v)
        for(const arm of Object.keys(point.options)){
          const {input,link,...result}=results[arm]
          assert.equal(input,digest([key,task,base.hash,point,arm]))
          const file=packed(join(archive,'games',input+'.json.gz'))
          assert.equal(link,file.link)
          assert.equal(link,digest([input,file.data]))
          assert.deepEqual(result,validate(base,seat,point,arm,file.data))
        }
        return {point,results,x}
      })
      return {...task,id:config.group+'-'+task.i,terrain:base.terrain,original:row.original,cases}
    })
    disjoint(rows)
    if(config.group!=='7')for(const group of Map.groupBy(rows,t=>t.id).values())
      assert.equal(group.length,group[0].players,'Incomplete rotation')
    const data={group:config.group,block,key,hash:book.hash,rows}
    write(join(dir,'input'),config.group+'-'+block,data,verify)
    return data
  }finally{restore()}
}

export async function study({count=4,follow=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=8)
  const river=setup('7',true),train=[],scores=[],lineage=[]
  function append(data){
    const {rows,...id}=data
    disjoint(train,rows)
    train.push(...rows)
    lineage.push({...id,features:digest(rows)})
  }
  for(let i=0;i<4;i++)append(readBlock(river,i,verify))
  let env
  for(let j=0;j<=count;j++){
    const {model,metrics}=fitOrder(train)
    const entry={revision,training:[...lineage],maps:disjoint(train),seats:train.length,
      metrics,model,hash:digest(model)}
    write(dir,'before-'+j,entry,verify)
    console.log(JSON.stringify({j,hash:entry.hash,maps:entry.maps,seats:entry.seats}))
    if(j===count)break
    const block=j%4
    if(!block)env=setup('search-'+Math.floor(j/4),true)
    const file=join(env.dir,'block-'+block+'.json')
    if(follow&&!verify)while(!existsSync(file))await wait(20000)
    assert.ok(existsSync(file),'Incomplete fork block '+j)
    const data=readBlock(env,block,verify)
    disjoint(train,data.rows)
    const trials=compare(model,data.rows)
    scores.push(...trials)
    const summary={revision,model:entry.hash,input:digest(data),trials,block:failures(trials),total:failures(scores)}
    write(dir,'through-'+j,summary,verify)
    console.log(JSON.stringify({j,failed:summary.total.failed,top:summary.total.byBudget.slice(0,2)}))
    append(data)
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await study({...v,count:Number(v.count??4)})
}
