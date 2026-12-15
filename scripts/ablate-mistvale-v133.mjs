// Replace only the response head and re-fit coefficients with a constant
// pursuit rate. Keep the exact same strategic choice, towns and shot budget.
import {M,dir} from './mistvale-v133-runtime.mjs'
import {schedule} from './arena-mistvale-v133.mjs'
import {batch,output,src,rows,sha} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import {paired} from './mistvale-v131-paired.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import assert from 'node:assert/strict'
const test=workerData==='fixed133test'||process.argv.includes('--test-panel')
const path=k=>new URL((test?'test/':'dev/')+k,dir)
const fit=JSON.parse(src(new URL('train/fit.json',dir)))
const {mean,control}=fit
const intercept=Math.log(mean/(1-mean))
const model={...M.v133Model,weights:{value:control},response:M.v133ResponseWeights.map((_,i)=>i?0:intercept)}
const simulate=job=>match(job,{M:Object.assign(Object.create(M),{v13Turn:s=>M.v133Turn(s,model)}),playFFA})
const file=path('fixed.jsonl')
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const data=summary?rows(file):await batch(new URL(import.meta.url),test?'fixed133test':'constant133',
  test?schedule('test',72):schedule('dev',24),simulate,test?12:3)
if(data){
  const text=data.map(g=>JSON.stringify(g)+'\n').join('')
  const reference=rows(path(test?'final.jsonl':'surge.jsonl'))
  assert.ok(Object.values(M.v133Selection).every(k=>k==='surge'))
  const report={sha:sha(text),mean,adaptiveAgainstConstant:paired(reference,data).all,
    changed:data.filter((r,i)=>r.actionsSHA256!==reference[i].actionsSHA256).length}
  output(file,text)
  output(path('ablation.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report)
}
