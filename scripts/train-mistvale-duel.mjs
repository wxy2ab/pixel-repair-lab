// Node only. Persist paired traces separately from the untouched evaluation.
// Browser clients load only super-duel.js and the published weights.
import {readFile,rename,writeFile} from 'node:fs/promises'
import {createReadStream,createWriteStream} from 'node:fs'
import {Worker} from 'node:worker_threads'
import {createGzip,createGunzip} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {Fit,Calibration} from './mistvale-duel-model.mjs'
const option=key=>process.argv.includes('--'+key)
const num=(key,n)=>Number(process.argv.find(a=>a.startsWith('--'+key+'='))?.split('=')[1]??n)
const jobs=num('jobs',4),scale=num('scale',1),dev=option('dev'),write=option('write')
const verify=option('verify'),refit=option('refit')||verify,reuse=refit||option('evaluate')
if(['sample','evaluate','verify','refit'].filter(option).length>1||verify&&write||dev&&reuse)
  throw Error('Choose one execution mode. Verification is read-only and development uses fresh seeds.')
if(!Number.isInteger(jobs)||jobs<1||jobs>4)throw Error('Use one to four workers')
if(!(scale>=.001&&scale<=1)||scale!==1&&!dev||write&&dev)throw Error('Scaled development must not overwrite released data')
const root=new URL('../training/mistvale/duel-v2/',import.meta.url)
const file=name=>new URL(name,root)
const read=async name=>JSON.parse(await readFile(file(name),'utf8'))
const save=(name,value)=>writeFile(file(name),JSON.stringify(value,null,2)+'\n')
const legacy=await read('legacy.json')
const batch=1000
const start=dev?6000001:3000001
const testStart=dev?7000001:5000001
const curriculum=[
  {id:'plain',games:4000,size:2},
  {id:'cover',games:6500,size:2},
  {id:'crossfire',games:9500,size:3,promote:true},
  {id:'uneven',games:10000,promote:true,gear:true},
  {id:'crossing',games:6500,promote:true,gear:true,mobile:true},
  {id:'relief',games:5500,promote:true,gear:true,mobile:true},
]
const workers=[]
async function sample(seed,n,lesson,models,train){
  if(!workers.length)for(let i=0;i<jobs;i++)workers.push(new Worker(new URL('./mistvale-duel-arena.mjs',import.meta.url)))
  const data=[]
  let offset=0
  const chunk=Math.min(40,Math.ceil(n/jobs))
  await Promise.all(workers.map(async worker=>{
    while(offset<n){
      const count=Math.min(chunk,n-offset),start=seed+offset
      offset+=count
      worker.postMessage({start,count,lesson,models,train})
      const [rows]=await once(worker,'message')
      data.push(...rows)
    }
  }))
  return data.sort((a,b)=>a[0]-b[0])
}

async function withLog(name,body){
  if(!write)return body(()=>{})
  const gzip=createGzip({level:5})
  const temp=file(name+'.'+process.pid+'.tmp')
  const finished=pipeline(gzip,createWriteStream(temp))
  // Do not replace the existing corpus if a worker fails mid-stage.
  let result
  try{
    result=await body(async rows=>{
      for(const row of rows)if(!gzip.write(JSON.stringify(row)+'\n'))await once(gzip,'drain')
    })
  }finally{
    gzip.end()
    await finished
  }
  await rename(temp,file(name))
  return result
}
async function* traces(name){
  const stream=createReadStream(file(name)).pipe(createGunzip())
  for await(const line of createInterface({input:stream,crlfDelay:Infinity}))yield JSON.parse(line)
}
const fit=new Fit(),calibration=new Calibration()
const lessons=[]
let seed=start
async function train(log){
  const saved=reuse?traces('train.jsonl.gz'):null
  for(const lesson of curriculum){
    const games=Math.round(lesson.games*scale),first=seed,previous=fit.count
    let wins=0
    for(let j=0;j<games;j+=batch){
      const n=Math.min(batch,games-j)
      const rows=[]
      if(saved){
        for(let i=0;i<n;i++)rows.push((await saved.next()).value)
      }else{
        rows.push(...await sample(seed,n,lesson,[fit.model()??legacy],true))
        await log(rows)
      }
      for(const [id,stage,[won,,,pairs]] of rows){
        if(id!==seed++||stage!==lesson.id)throw Error('Training seed or stage mismatch')
        for(const pair of pairs){
          fit.add(pair)
          calibration.add(id,pair)
        }
        wins+=won
      }
      if(!saved&&games>batch)console.log(lesson.id,seed-first,'/',games,'episodes',fit.count,'paired decisions')
    }
    const summary={id:lesson.id,start:first,games,wins,pairs:fit.count-previous}
    lessons.push(summary)
    console.log('Training',JSON.stringify(summary))
  }
  if(saved&&!(await saved.next()).done)throw Error('Unexpected training data')
}

const hash=model=>createHash('sha256').update(JSON.stringify(model)).digest('hex')
async function evaluate(model,log,replay=false){
  const saved=replay?traces('holdout.jsonl.gz'):null
  const totals=Array.from({length:3},()=>({wins:0,swing:0,value:0}))
  const gains=[0,0],losses=[0,0]
  const stages=[]
  let cursor=testStart
  const perStage=Math.max(1,Math.round(800*scale))
  const unseen={id:'atlas',promote:true,gear:true,mobile:true}
  for(const lesson of [...curriculum,unseen]){
    const rows=[]
    if(saved){
      for(let j=0;j<perStage;j++){
        const next=(await saved.next()).value
        if(next?.[0]!==cursor+j||next[1]!==lesson.id)throw Error('Evaluation seed or stage mismatch')
        rows.push(next)
      }
    }else{
      rows.push(...await sample(cursor,perStage,lesson,[null,legacy,model],false))
      await log(rows)
    }
    const wins=[0,0,0]
    for(const [,,...runs] of rows){
      runs.forEach(([won,swing,value],k)=>{
        wins[k]+=won
        totals[k].wins+=won
        totals[k].swing+=swing
        totals[k].value+=value
        if(k===2)return
        gains[k]+=Number(runs[2][0]>won)
        losses[k]+=Number(runs[2][0]<won)
      })
    }
    const summary={id:lesson.id,start:cursor,games:perStage,baseline:wins[0],legacy:wins[1],learned:wins[2]}
    stages.push(summary)
    console.log('Evaluation',JSON.stringify(summary))
    cursor+=perStage
  }
  const test=cursor-testStart
  const [baseline,previous,learned]=totals.map(t=>({wins:t.wins,meanSwing:+(t.swing/test).toFixed(6),meanReturn:+(t.value/test).toFixed(6)}))
  if(saved&&!(await saved.next()).done)throw Error('Unexpected evaluation data')
  const publish=learned.wins>Math.max(previous.wins,baseline.wins)&&
    learned.meanReturn>Math.max(previous.meanReturn,baseline.meanReturn)
  return {testStart,test,stages,baseline,legacy:previous,learned,gains,losses,publish,
    legacyHash:hash(legacy),candidateHash:hash(model)}
}
try{
  if(reuse)await train()
  else await withLog('train.jsonl.gz',train)
  const selection=calibration.select(),model=fit.model(selection)
  if(!model)throw Error('No paired choices')
  const summary={train:seed-start,start,batch,pairs:fit.count,lessons}
  if(write){
    await save('candidate.json',model)
    await save('training.json',summary)
    await save('calibration.json',selection)
  }
  if(verify||refit&&!write){
    if(hash(await read('candidate.json'))!==hash(model)||hash(await read('training.json'))!==hash(summary)||
      hash(await read('calibration.json'))!==hash(selection))throw Error('Stored transitions produced different weights')
  }
  if(refit&&!verify)console.log(JSON.stringify({...model,...summary,refit:true}))
  else if(!option('sample')){
    const report=verify?await evaluate(model,null,true):
      await withLog('holdout.jsonl.gz',log=>evaluate(model,log))
    if(verify&&hash(await read('evaluation.json'))!==hash(report))throw Error('Evaluation summaries differ')
    if(write)await save('evaluation.json',report)
    const release={...model,...summary,...report}
    const shipped=new URL('../games/mistvale/duel-weights.js',import.meta.url)
    if(write&&report.publish)await writeFile(shipped,'// Generated by node scripts/train-mistvale-duel.mjs --write\n;(globalThis.MV??={}).duelModel='+JSON.stringify(release,null,2)+'\n')
    if(verify){
      await import(shipped)
      if(hash(globalThis.MV.duelModel)!==hash(report.publish?release:legacy))throw Error('Published weights differ')
    }
    console.log(JSON.stringify(release))
  }
}finally{
  await Promise.all(workers.map(w=>w.terminate()))
}

