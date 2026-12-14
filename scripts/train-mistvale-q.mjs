import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M,read,dir,save,splits,gamma,full} from './mistvale-q-runtime.mjs'
import {save as writeText} from './mistvale-ehp-runtime.mjs'
import {replay,fit} from './mistvale-q-fit.mjs'
const first=process.argv.includes('--initial')
const label=first?'initial':'refined',hashes={}
function load(part){
  const hash=createHash('sha256'),[start,count]=splits[part]
  const name=part==='refine'?'refine':'initial'
  const meta=JSON.parse(readFileSync(new URL(name+'.json',dir)))
  if(meta.gamma!==gamma||meta.actions.join()!==M.qPlanNames.join())throw Error('Wrong replay version')
  const rows=meta.jobs.filter(j=>j.part===part).flatMap(j=>read(j.file))
  if(rows.length!==count||rows.some((r,i)=>r.index!==start+i))throw Error('Wrong split '+part)
  for(const row of rows)hash.update(JSON.stringify(row)+'\n')
  hashes[part]=hash.digest('hex')
  return rows
}
if(!first)await import(new URL('initial.js',dir))
const train=replay([...load('train'),...(first?[]:load('refine'))]),dev=replay(load('dev'))
const {model,report}=fit(train,dev,first?null:M.qInitial)
writeText(new URL(label+'.js',dir),';globalThis.MV.'+(first?'qInitial':'qRefined')+'='+JSON.stringify(model)+'\n')
save(label+'-fit.json',{hashes,...report})
console.log(label,report.train,'checkpoint',report.epoch,report.selected)
