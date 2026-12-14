// Reuse the original pairwise fitter unchanged. Only the number of
// training shards varies. No held-out examples or shipped weights are read.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {fit,measure} from './mistvale-search-fit.mjs'

const root=new URL('../training/mistvale/search-v1/',import.meta.url)
const out=new URL('../training/mistvale/front-v1/',import.meta.url)
const shardSize=250,validationCount=8
function load(split,index,hash,rows){
  const path=new URL(split+'-'+String(index).padStart(2,'0')+'.jsonl.gz',root)
  const bytes=gunzipSync(readFileSync(path))
  hash.update(bytes)
  const lines=bytes.toString().trimEnd().split('\n')
  if(lines.length!==shardSize)throw Error('Incomplete shard '+path)
  for(const [i,line] of lines.entries()){
    const data=JSON.parse(line)
    const expected=(split==='train'?14100000:25200000)+shardSize*index+i
    if(data.seed!==expected)throw Error('Unexpected seed in '+path)
    if(data.rows.length<2)continue
    rows.push({method:data.method,task:data.meta.task,
      rows:data.rows.map(([,score,simple,x])=>({score,simple,x}))})
  }
}
function metrics(scores){
  const {n}=scores
  const result={n}
  for(const method of ['greedy','student','combined']){
    const {correct,meanRegret}=scores[method]
    result[method]={correct,hitRate:+(correct/n).toFixed(6),meanRegret}
  }
  return result
}
const validation=[],train=[],curve=[]
const vhash=createHash('sha256'),thash=createHash('sha256')
for(let i=0;i<validationCount;i++)load('validation',i,vhash,validation)
const finish=validation.filter(d=>d.method==='exact-finish')
const response=validation.filter(d=>d.method==='beam-response')
const group=response.filter(d=>d.task!=='duel')
const duel=response.filter(d=>d.task==='duel')
if(finish.length+response.length!==validation.length)throw Error('Unknown search method')
for(let i=0;i<56;i++){
  load('train',i,thash,train)
  const shards=i+1
  if(![14,28,56].includes(shards))continue
  const {model,validation:check}=fit(train,validation)
  const row={shards,train:shards*shardSize,used:train.length,pairs:check.pairs,
    sha256:thash.copy().digest('hex'),width:model.width,hidden:model.hidden.length,
    epoch:check.epoch,scale:model.scale,overall:metrics(check),
    byMethod:{'exact-finish':metrics(measure(finish,model)),'beam-response':metrics(measure(response,model))},
    group:metrics(measure(group,model)),duel:metrics(measure(duel,model))}
  if(curve.length&&(row.width!==curve[0].width||row.hidden!==curve[0].hidden))throw Error('Model size changed')
  curve.push(row)
  console.log(JSON.stringify({train:row.train,overall:row.overall.student,finish:row.byMethod['exact-finish'].student,
    response:row.byMethod['beam-response'].student,group:row.group.student,combined:row.overall.combined}))
}
const result={version:1,source:'search-v1',fitter:'scripts/mistvale-search-fit.mjs',shardSize,
  trainStart:14100000,validationStart:25200000,validationCount,validation:validation.length,
  validationSha256:vhash.digest('hex'),groupDefinition:'beam-response excluding duel tasks',
  hitRateDefinition:'fraction matching the best teacher score including ties',curve}
mkdirSync(out,{recursive:true})
writeFileSync(new URL('small-curve.json',out),JSON.stringify(result,null,2)+'\n')

