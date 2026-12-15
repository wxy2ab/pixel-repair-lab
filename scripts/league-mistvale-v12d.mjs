// Direct games with one challenger and full V11 opponents. Run the duel
// and multiplayer adapters in different processes. All boards are held
// constant across the matched policies, including physical turn order.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {dir,schedule} from './mistvale-v12d-maps.mjs'
import {batch,output,src,sha,rows} from './mistvale-parallel.mjs'
import {M} from './mistvale-v12c-runtime.mjs'

const file=new URL(import.meta.url)
const [stage,pool]=(workerData??process.argv.slice(2,4).join('/')).split('/')
const replay=stage==='replay'
const tag=replay?process.argv[4]:stage
const solo=pool==='duel'
assert.ok(['core','learn','baseline','test'].includes(tag))
assert.ok(['duel','sea','dusk','multi'].includes(pool))
const train=['core','learn'].includes(tag)
const files=['units','economy','engine','v11-command','v11-weights','v11-policy','v12-budget',
  'v12-fronts','v12b-policy','v12-balance','v12-marshal','v12-marshal-weights','v12c-policy','v12-triad']
if(tag==='learn'||tag==='test'){
  const add=tag==='test'?['v12-shoal','v12-dusk','v12d-weights','v12d-policy']:
    [pool==='sea'?'v12-shoal':'v12-dusk']
  for(const n of add){
    await import('../games/mistvale/'+n+'.js')
    files.push(n)
  }
}
const adapter=solo?'mistvale-league.mjs':'mistvale-free-for-all.mjs'
const arena=await import('./'+adapter),play=arena.playLeague??arena.playFFA
const digest=sha([file,'mistvale-v12d-maps.mjs',adapter,...files.map(n=>'../games/mistvale/'+n+'.js')]
  .map(f=>sha(src(new URL(f,file)))).join('-'))
const arms=pool==='sea'?['shoal','harbor']:['vigil','night']
const jobs=schedule(train?'train':'test').filter(j=>{
  if(solo)return j.group==='duel'
  if(pool==='multi')return j.group!=='duel'&&(tag!=='baseline'||j.group!=='unchanged')
  return pool==='sea'?j.group.startsWith('tide'):j.group==='dusk4'
}).flatMap(j=>{
  const plans=tag==='core'?['prior','hold']:tag==='learn'?arms:
    tag==='test'?['release']:solo?['v12b','prior']:['prior']
  return plans.map(plan=>({...j,plan}))
})
function turn(s,group,plan){
  switch(plan){
    case 'prior':return M.v12cTurn(s)
    case 'v12b':return M.v12bTurn(s)
    case 'hold':return group==='tide3'?M.v12cOption(s,'rampart'):M.v12Triad(s,1)
    case 'shoal':case 'harbor':return M.v12Shoal(s,+(plan==='harbor'))
    case 'vigil':case 'night':return M.v12Dusk(s,+(plan==='night'))
    case 'release':return M.v12dTurn(s)
  }
}
function run(job){
  const {seat,config,group,plan}=job,n=config.sides??2
  const turns=Array(n).fill(0),trace=createHash('sha256')
  let openingHash,terrainHash,x,selected
  const players=turns.map((_,i)=>s=>{
    turns[i]++
    if(i!==seat)return M.v11Turn(s)
    x??=M.v12MarshalInputs(s)
    assert.deepEqual(x,M.v12MarshalInputs(s))
    const t=turn(s,group,plan)
    const name=tag==='test'?M.v12dPick(s):plan
    selected??=name
    assert.equal(selected,name)
    return t
  })
  const stats={hires:0,builds:0,trade:0,ward:0,wind:0,attacks:0,water:0,
    bond:0,firstContact:null,closeTurns:0,firstThreat:null}
  const result=play(config,players,(s,i)=>{
    if(!openingHash){
      const map=M.mapOf(s)
      openingHash=sha(JSON.stringify([map,s.units,s.gold,s.eco]))
      terrainHash=sha(JSON.stringify(map.tiles))
    }
    if(i===seat){
      const lord=s.units.find(u=>!u.side&&u.type==='leader')
      const foes=s.units.filter(u=>u.side)
      if(foes.length)stats.firstContact??=s.round
      if(lord&&foes.some(u=>M.distance(u,lord)<=M.stats(u).mp+M.stats(u).reach)){
        stats.firstThreat??=s.round
        stats.closeTurns++
      }
    }
  },(s,i,a)=>{
    trace.update(JSON.stringify([i,s.round,a])+'\n')
    if(replay&&process.argv.includes('--trace'))console.log(JSON.stringify({seat:i+1,round:s.round,a}))
    const used=M.townCounts(s),cap=config.townLimits
    if(cap)assert.ok(used.actions<=cap.actions&&used.trade<=cap.trade)
    if(i!==seat)return
    stats.hires+=+(a.kind==='recruit')
    stats.builds+=+['build','upgrade','capital'].includes(a.op)
    stats.trade+=+['buy','sell'].includes(a.op)
    stats.ward+=+(a.order==='ward')
    stats.wind+=+(a.item==='tailwind')
    stats.bond+=+(a.kind==='bond')
    if(a.kind==='attack'){
      stats.attacks++
      const u=s.units.find(t=>t.id===a.id)
      stats.water+=+(M.mapOf(s).tiles[u.y][u.x]==='w')
    }
  })
  assert.ok(turns.every(t=>t>0)&&x.length===21&&x.every(Number.isFinite))
  return {...job,x,selected,openingHash,terrainHash,turns,stats,result,actionsSHA256:trace.digest('hex')}
}
const key=tag+'-'+pool,target=new URL(key+'.jsonl',dir)
if(replay){
  const seed=+process.argv[5],seat=Number(process.argv[6])-1,plan=process.argv[7]
  const index=jobs.findIndex(j=>j.config.seed===seed&&j.seat===seat&&j.plan===plan)
  assert.ok(index>=0,'Use replay pool stage seed one-based-seat plan [--trace]')
  const record=run(jobs[index])
  assert.deepEqual(record,rows(target)[index])
  console.log('Verified',key,seed,seat+1,plan,record.actionsSHA256)
}else{
  const ranked=jobs.map((job,i)=>({job,i}))
  function cost({job:{config:c}}){
    return (c.fog==='off'?8:c.fog==='partial'?3:1)*(c.townLimits?1:2)*(c.size-2)*(c.sides??2)
  }
  ranked.sort((a,b)=>cost(b)-cost(a)||a.i-b.i)
  const data=await batch(file,tag+'/'+pool+'/'+digest,ranked,
    ({job,i})=>({i,row:run(job)}),process.argv[4])
  if(data){
    const records=data.sort((a,b)=>a.i-b.i).map(t=>t.row)
    const text=records.map(r=>JSON.stringify(r)).join('\n')+'\n'
    output(target,text)
    output(new URL(key+'.json',dir),JSON.stringify({digest,sha256:sha(text),count:records.length},null,2)+'\n')
    console.log('Verified',records.length,key)
  }
}
