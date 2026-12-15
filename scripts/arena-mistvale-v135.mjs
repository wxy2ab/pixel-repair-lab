// All seats receive identical budgets. A single contestant takes a turn
// using only the same public observation passed to the legacy players.
import {batch,src,sha,rows,output} from './mistvale-parallel.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
export const dir=new URL('../training/mistvale/q-v135/',file)
export const path=k=>new URL(k,dir)
export const read=k=>rows(path(k+'.jsonl'))
const historic={replay:'replay',head:'head',war:'war'}
export const opponent=k=>['war','transfer','dev'].includes(k)?'v124':'v131'
export function schedule(split){
  if(Object.hasOwn(historic,split))return read('../q-v134/ember/'+historic[split]).map(({i,config,seat})=>({i,config,seat}))
  if(['dev','check'].includes(split))return read('../q-v134/league/extension').filter(t=>t.group===split&&t.mode==='ember').map(({i,config,seat})=>({i,config,seat}))
  const id={league:1390,school:1430,fresh:1470,transfer:1510,confirm:1550}[split]
  assert.ok(id)
  const jobs=[]
  for(const n of [2,3,4]){
    const count=split==='league'?[24,48,72][n-2]:split==='fresh'?48:split==='school'?24:36
    const draw=maps(['league','school'].includes(split)?'dev':'test',n,count,id*12)
    for(const [i,c] of draw.entries()){
      const config={...c,seed:id*1e6+(n-2)*1e7+(i*5732957+7112023)%1e7}
      if(config.townLimits?.actions===1&&Math.floor(i/6)%3===2)config.fog=i%6===0?'off':'partial'
      for(let seat=0;seat<n;seat++){
        if(split==='league'&&seat!==Math.floor(i/6)%n)continue
        jobs.push({i,config,seat})
      }
    }
  }
  return jobs
}
const wk=workerData?.startsWith('v135/')
export function policyDigest(arm,coastal=false){
  const extra=arm==='v134'?[]:arm==='final'?['135-races','135-front','135-reserve','135-weights','135-policy']:
    ['plate','screen','crystal'].includes(arm)?['135-front','135-reserve']:
    ['relay','swift'].includes(arm)?['135-front','135-relay']:['135-front']
  if(coastal)extra.push('135-observation',coastal==='reserve'?'135-candidate':'135-coast')
  return sha(['134-duel','134-siege','134-weights','134-policy','134-release',...extra]
    .map(k=>src(k==='135-relay'?path('league/relay.js'):k==='135-candidate'?path('coast/reserve.js'):k==='135-coast'?path('coast/air.js'):
      new URL('../games/mistvale/v'+k+'.js',file))).join('\n'))
}
async function run(){
  const [split,arm,n]=wk?workerData.split('/').slice(1):process.argv.slice(2)
  const base=arm==='v134',candidate=['reserve','air'].includes(arm)
  const final=arm==='final'||candidate,rival=opponent(split),jobs=schedule(split)
  const key=split+'/'+arm,summary=process.argv.includes('--summary')
  const {M}=await import(base?'./mistvale-v134-release.mjs':arm==='reserve'?'./mistvale-v135-candidate.mjs':
    arm==='air'?'./mistvale-v135-air.mjs':final?'./mistvale-v135-runtime.mjs':'./mistvale-v135-trials.mjs')
  const digest=policyDigest(final?'final':arm,candidate&&arm)
  const play=job=>{
    const actions={}
    const track=kind=>actions[kind]=(actions[kind]??0)+1
    const api=Object.assign(Object.create(M),{v12dTurn:s=>rival==='v124'?M.v12dTurn(s):M.v131Turn(s),
      v13Turn:s=>base?M.v134Turn(s):final?M.v135Turn(s,{...M.v135Model,track}):M.v135Trial(s,arm,track)})
    return {...match(job,{M:api,playFFA}),actions}
  }
  // Only the contestant is new. The other seats still use their pinned
  // opponent. Re-simulate every Tidekin seat on four-player maps including
  // those outside the targeted doctrines. The default always plays all.
  const incremental=candidate&&process.argv.includes('--reuse-core')
  const affected=j=>j.config.sides===4&&j.config.races[j.seat]===4
  const queue=incremental?jobs.filter(affected):jobs
  let data=summary?read(key):await batch(file,'v135/'+key+'/'+n+'/'+digest,queue,play,n)
  if(!data)return
  if(incremental&&!summary){
    const frozen=split+'/final',meta=JSON.parse(src(path(frozen+'.json')))
    assert.equal(meta.digest,policyDigest('final'))
    assert.equal(meta.sha,sha(src(path(frozen+'.jsonl'))))
    const prior=read(frozen)
    let index=0
    data=jobs.map((j,i)=>affected(j)?data[index++]:prior[i])
    assert.equal(index,queue.length)
  }
  assert.equal(jobs.length,data.length)
  if(summary)assert.equal(process.argv.at(-1),'--verify')
  const drawn=new Set()
  for(const [j,t] of data.entries()){
    const {config,seat,i,result:r}=t
    assert.deepEqual({config,seat,i},jobs[j])
    if(data[j-1]?.config.seed===config.seed){
      assert.equal(t.openingHash,data[j-1].openingHash)
      assert.equal(t.terrainHash,data[j-1].terrainHash)
    }else{
      assert.ok(!drawn.has(t.terrainHash))
      drawn.add(t.terrainHash)
    }
    assert.equal(r.winner===null,['timeout','draw'].includes(r.reason))
    if(r.winner!==null)assert.ok(r.reason==='expedition'&&r.city[r.winner].complete&&r.outAt.every((v,j)=>(v===null)===(j===r.winner)))
  }
  const text=data.map(t=>JSON.stringify(t)+'\n').join('')
  const meta={key,rival,digest,sha:sha(text),games:data.length,maps:drawn.size,
    wins:data.filter(t=>t.seat===t.result.winner).length,timeouts:data.filter(t=>t.result.reason==='timeout').length,
    changed:data.filter(t=>Object.keys(t.actions).length).length}
  output(path(key+'.jsonl'),text)
  output(path(key+'.json'),JSON.stringify(meta,null,2)+'\n')
  console.log(JSON.stringify(meta))
}
if(wk||import.meta.main)await run()
