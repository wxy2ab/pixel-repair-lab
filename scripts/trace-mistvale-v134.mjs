// Two illustrative historical games. Observe commands after the driver
// chooses them. Never feed the observer's cross-seat data to any driver.
import {M,dir} from './mistvale-v134-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {rows,src,output} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const url=new URL('diagnosis/examples.json',dir)
const previous=rows(new URL('../q-v133/head/final.jsonl',dir))
const first=rows(new URL('replay/final.jsonl',dir))
const current=rows(new URL('ember/replay.jsonl',dir))
const original=M.v134Turn
await import('./mistvale-v134-release.mjs')
const cases=[[1057529048,2],[1059793179,1],[1056295353,2]]
function trace(t,turn){
  const {i,config,seat}=t,n=config.sides
  const api=Object.assign(Object.create(M),{v13Turn:turn,v12dTurn:s=>M.v131Turn(s)})
  const frames=[]
  function observe(...args){
    const [config,players,onTurn,onAction]=args
    let frame
    return playFFA(config,players,(s,j,driver)=>{
      onTurn(s,j)
      if(j===seat){
        const us=s.units.filter(u=>!u.side)
        frame={round:s.round,plan:driver.plan?.name??'remnant',units:us.length,hp:us.reduce((z,u)=>z+u.hp,0),
          seen:s.units.filter(u=>u.side&&u.type==='leader').map(v=>[(v.side+j)%n,v.hp]),shots:[],other:0,operations:[],orders:[]}
        frames.push(frame)
      }
    },(s,j,a)=>{
      onAction(s,j,a)
      if(j!==seat)return
      if(a.kind==='economy')frame.operations.push(a.op+'/'+a.type)
      if(a.kind==='order'||a.kind==='use')frame.orders.push(a.order??a.item)
      if(a.kind!=='attack')return
      const u=s.units.find(x=>x.id===a.id),v=s.units.find(x=>x.id===a.target)
      if(v.type!=='leader'){frame.other++;return}
      frame.shots.push({seat:(j+v.side)%n,hp:v.hp,type:u.type,branch:u.branch,gear:u.gear??null,
        gap:M.distance(u,v),expected:Math.round(M.expected(M.preview(s,u.id,v.id,a.attack).attacker)*100)/100})
    })
  }
  const replay=match({i,config,seat},{M:api,playFFA:observe})
  for(const k of ['result','actionsSHA256','terrainHash','openingHash'])assert.deepEqual(replay[k],t[k])
  return {digest:replay.actionsSHA256,result:t.result,frames}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const data=summary?JSON.parse(src(url)):[]
for(const [j,[seed,seat]] of cases.entries()){
  const pick=t=>t.config.seed===seed&&t.seat===seat
  const a=previous.find(pick),b=current.find(pick)
  assert.deepEqual(a.config,b.config)
  const c=first.find(pick)
  if(!summary)data.push({seed,seat,prior:trace(a,s=>M.v133Turn(s)),core:trace(c,s=>original(s)),now:trace(b,s=>M.v134Turn(s))})
  const row=data[j]
  assert.equal(row.seed,seed)
  assert.equal(row.seat,seat)
  for(const [probe,record] of [[row.prior,a],[row.core,c],[row.now,b]]){
    assert.equal(probe.digest,record.actionsSHA256)
    assert.deepEqual(probe.result,record.result)
    assert.equal(probe.frames.length,record.turns[seat])
    console.log(seed,probe.frames.length,probe.frames.reduce((s,f)=>s+f.shots.length,0))
  }
}
output(url,JSON.stringify(data,null,2)+'\n')
