import {createHash} from 'node:crypto'
import {dir,read,save,M,companyJobs} from './mistvale-company-runtime.mjs'
import {save as writeText} from './mistvale-ehp-runtime.mjs'
import {prepare,fit,diagnostics} from './mistvale-company-fit.mjs'
const initial=process.argv.includes('--initial')
if(!initial)await import(new URL('initial.js',dir))
const manifest=initial?'initial':'refine',name=initial?'initial':'refined'
const jobs=companyJobs(manifest)
const train=[],dev=[],seen=new Set(),digest=createHash('sha256')
for(const {file,part,index} of jobs){
  const r=read(file)
  if(r.index!==index||seen.has(index)||index>=55000)throw Error('Unexpected split '+index)
  seen.add(index)
  digest.update(JSON.stringify(r)+'\n')
  if(part==='dev'||part==='check')dev.push(r)
  else train.push(r)
}
const {model,report}=fit(prepare(train),prepare(dev),initial?null:M.companyInitial)
const result={sha256:digest.digest('hex'),actions:M.companyNames,train:diagnostics(train),dev:diagnostics(dev),...report}
writeText(new URL(name+'.js',dir),';globalThis.MV.'+(initial?'companyInitial':'companyRefined')+'='+JSON.stringify(model)+'\n')
save(name+'-fit.json',result)
console.log(name,result.train)
