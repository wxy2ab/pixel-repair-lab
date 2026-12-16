// Training-only ablation. Mask one action in the additional company
// planner, never in V13.5 itself or the live engine resolving an order.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {M} from './mistvale-v136-runtime.mjs'
import {digest} from './learn-mistvale-v137.mjs'
import {batch,src,sha} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {panel,read,save,schedule,summary,timeout,won} from './mistvale-v137-panels.mjs'
const file=new URL(import.meta.url)
const worker=workerData?.startsWith('dissect137/')
function play(job,field){
  const actions={},track=k=>actions[k]=(actions[k]??0)+1
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v135Turn(s),v13Turn(s){
    const base=M.v135Turn(s),age=s.round-16
    if(age<0||age>=M.v137Duration('reserveCorps'))return base
    const company=M.v137Execute(s,{...base,next:()=>null},'reserveCorps',age,track)
    return {...base,next(live){
      const original=M[field]
      let command
      try{
        M[field]=()=>[]
        command=company.next(live)
      }finally{M[field]=original}
      return command??base.next(live)
    }}
  }})
  const {openingHash,actionsSHA256,result}=match(job,{M:api,playFFA})
  return {openingHash,actionsSHA256,result,actions}
}
async function main(){
  const [arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const [field,blocked]={noBond:['heroBonds','bond'],noHire:['heroOffers','hireHero']}[arm]
  const hash=sha(digest('reserveCorps')+src(file))
  const id='dissect/'+arm,base=panel('school/base'),jobs=schedule('school')
  const full=base.slice()
  for(const t of panel('school/reserveCorps'))full[t.index]={...base[t.index],...t}
  const indices=full.flatMap((t,i)=>Object.keys(t.actions).some(k=>k.endsWith('/'+blocked))?[i]:[])
  // Until the first removed action the two deterministic policies coincide.
  // A game that never used it is already the required counterfactual.
  const data=process.argv.includes('--summary')?read(id):await batch(file,
    ['dissect137',arm,n,hash].join('/'),indices,index=>({index,...play(jobs[index],field)}),n)
  if(!data)return
  assert.equal(data.length,indices.length)
  const cut=full.slice()
  for(const [j,t] of data.entries()){
    assert.equal(t.index,indices[j])
    assert.equal(t.openingHash,base[t.index].openingHash)
    assert.ok(!Object.keys(t.actions).some(k=>k.endsWith('/'+blocked)))
    if(!Object.keys(t.actions).length)assert.equal(t.actionsSHA256,base[t.index].actionsSHA256)
    cut[t.index]={...base[t.index],...t}
  }
  console.log(save(id,data,{id,digest:hash,simulations:indices.length,...summary(cut),
    rescued:cut.filter((t,i)=>timeout(base[i])&&won(t)).length,restoring:paired(full,cut).all}))
}
if(worker||import.meta.main)await main()
