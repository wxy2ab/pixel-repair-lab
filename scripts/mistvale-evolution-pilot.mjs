// Pair the first long-horizon arms with archived V13.12 *training* games.
// No development or arena outcomes are used here.
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
import {empty} from './mistvale-v13-auto-search.mjs'
import {stagePath,read,save,digest,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {lock,runDir} from './train-mistvale-v13-auto.mjs'
import {batch,environment,packed,root,version} from './mistvale-evolution-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
export const arms=[
  {mentor:1,hires:14,hall:2,industry:0,speed:8,draft:0,sale:12,limit:24},
  {mentor:0,hires:16,hall:3,industry:2,speed:5,draft:0,sale:16,limit:26}
]
export const pilotDir=join(root,'training/mistvale/evolution/pilot')
export function history(k){
  const dir=stagePath(runDir('main'),k)
  const book=read(join(dir,'summary.json'))
  const rows=Array.from({length:book.maps},(_,i)=>{
    const t=packed(join(dir,'search',String(i).padStart(5,'0')+'.json.gz'))
    assert.equal(t.hash,digest(t.row))
    return t.row
  })
  assert.equal(book.hashes.search,digest(rows))
  return rows
}
export async function pilot(threads,verify=false){
  const dir=pilotDir,archived=existsSync(join(dir,'initial-jobs.txt'))
  // The pilot predates the wind program. Its original worker is archived
  // with the results. Never add new jobs under a historical fingerprint.
  if(archived)verify=true
  const source=archived?digest([fingerprint(),version(['mistvale-evolution-policy.mjs',
    '../training/mistvale/evolution/pilot/initial-jobs.txt'])]):environment()
  const settings={source,arms,origin:'main/stage-000001/search'}
  const file=join(dir,'config.json')
  if(verify||existsSync(file))assert.deepEqual(read(file),settings)
  else save(file,settings)
  const rows=history(1),pool={champion:empty(),previous:empty()}
  const tasks=rows.flatMap(({config,i,seat,rival})=>arms.map((program,n)=>({
    type:'play',job:{config,i,seat,rival},file:join(dir,'play',i+'-'+n+'.json.gz'),
    weights:{...empty(),stage:1,program}
  })))
  const trials=await batch({tasks,pool,threads,source,verify,progress:(done,total)=>{
    if(done%4===0&&!verify){
      console.log(new Date().toISOString(),done+'/'+total)
      save(join(dir,'status.json'),{done,total})
    }
  }})
  const groups=arms.map((program,n)=>{
    const pairs=rows.map(({config,i,seat,terrain,root:base})=>{
      const {terrain:t,context,outcome:candidate}=trials[i*arms.length+n]
      assert.equal(terrain,t)
      return {seed:config.seed,seat,base,candidate,context}
    })
    return {program,pairs,result:evaluate(pairs)}
  })
  const result=join(dir,'summary.json')
  if(verify)assert.deepEqual(read(result),groups)
  else save(result,groups)
  return groups
}
if(import.meta.main){
  const {values:{threads='4',verify}}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  assert.ok(Number.isSafeInteger(+threads)&&+threads>=1&&+threads<=16)
  const unlock=lock(pilotDir)
  try{
    const groups=await pilot(+threads,verify)
    for(const {program,result} of groups)console.log(program,result)
  }finally{unlock()}
}
