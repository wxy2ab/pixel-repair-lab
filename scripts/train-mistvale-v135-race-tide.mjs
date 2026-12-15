import {M,dir} from './mistvale-v134-release.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {batch,output,rows,src,sha} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url),dest=k=>new URL('../q-v135/races/'+k,dir)
const front=new URL('../games/mistvale/v135-front.js',file)
await import(front)
const [group,labels]=workerData?workerData.split('/').slice(1,3):process.argv.slice(2)
assert.ok(['train','confirm'].includes(group))
const modes=labels.split(',')
const base=rows(dest(group+'-base.jsonl')).filter(t=>t.config.sides===4)
const tasks=base.flatMap(({i,config,seat,rival})=>modes.map(mode=>({i,config,seat,rival,mode})))
assert.equal(base.length,48)
const digest=sha(src(front)+src(file))
function recruit(s,driver,mode,track){
  if(!driver||mode==='front'||s.gold.length!==4||M.stageConfig(s.config,s.chapter).race!==4)return driver
  return {...driver,next(live=s){
    const a=driver.next(live)
    if(a?.kind!=='recruit')return a
    const own=live.units.filter(u=>u.side===0&&u.hp>0)
    const ratio=mode==='magic'?.6:.25
    const type=own.filter(u=>u.type==='siren').length<own.length*ratio&&live.gold[0]>=18?'siren':'reefbow'
    if(type===a.type||!M.recruitTypes(live).includes(type))return a
    if(M.stats(M.twilightUnit(live,{type,side:0})).cost>live.gold[0])return a
    track(type)
    return {...a,type}
  }}
}
function play({i,config,seat,rival,mode}){
  const changed={}
  const api=Object.assign(Object.create(M),{
    v12dTurn:s=>rival==='v131'?M.v131Turn(s):M.v12dTurn(s),
    v13Turn:s=>{
      const driver=recruit(s,M.v134Turn(s),mode,k=>changed[k]=(changed[k]??0)+1)
      if(!driver)return null
      let first=M.v135Front(s,M.townLimits(s).actions===1?'raid':'both')
      return {...driver,next(live=s){
        const a=first?.(live)
        if(a)return a
        first=null
        return driver.next(live)
      }}
    }
  })
  return {...match({i,config,seat},{M:api,playFFA}),mode,rival,changed}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const result=summary?[]:await batch(file,'tide135/'+group+'/'+labels+'/'+digest,tasks,play,process.argv[4])
if(result){
  for(const [k,mode] of modes.entries()){
    const key='tide-'+group+'-'+mode
    const path=dest(key+'.jsonl')
    const games=summary?rows(path):result.filter((t,i)=>i%modes.length===k)
    assert.equal(games.length,48)
    for(const [j,t] of games.entries()){
      for(const key of ['i','config','seat','rival','terrainHash','openingHash'])assert.deepEqual(t[key],base[j][key])
      assert.equal(t.mode,mode)
      assert.equal(t.result.winner===null,t.result.reason==='timeout')
    }
    const lines=games.map(t=>JSON.stringify(t)+'\n').join('')
    const compare=mode==='front'?games:rows(dest('tide-'+group+'-front.jsonl'))
    const out={digest,sha:sha(lines),changed:games.filter(g=>Object.keys(g.changed).length).length}
    for(const rival of ['v124','v131']){
      const f=t=>t.rival===rival
      const ts=games.filter(f)
      out[rival]={...paired(ts,compare.filter(f)).all,timeouts:ts.filter(t=>t.result.reason==='timeout').length}
    }
    console.log(group,mode,out.changed,...[out.v124,out.v131].map(t=>[t.wins,t.timeouts,t.gapCI]))
    output(path,lines)
    output(dest(key+'.json'),JSON.stringify(out,null,2)+'\n')
  }
}
