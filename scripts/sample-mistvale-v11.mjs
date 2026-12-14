import {M} from './mistvale-v10-runtime.mjs'
import {sha,src,batch,output} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const dir=new URL('../training/mistvale/q-v11/',import.meta.url)
const groups=[
  {race:4,size:3,actions:3,trade:1,mode:'war',victory:'leaders',options:[1,3,5,6]},
  {race:4,size:4,actions:2,trade:2,mode:'city',victory:'leaders',options:[1,3,5,6]},
  {race:5,size:4,actions:2,trade:2,mode:'war',victory:'eliminate',options:[2,4,5,8]},
]
const jobs=groups.flatMap(({options,...cfg},group)=>Array.from({length:12},(_,i)=>options.map(k=>({
  group,k,config:{length:1,difficulty:2,seed:812110000+group*100+i,sides:4,neutral:'off',frontier:'off',
    race:cfg.race,size:cfg.size,mode:cfg.mode,victory:cfg.victory,fog:'all',richness:1+i%3,buildings:4+Math.floor(i/4),
    ...(cfg.mode==='city'?{project:['trade','beacon','either','off'][Math.floor(i/3)]}:{}),
    townLimits:{actions:cfg.actions,trade:cfg.trade}}
}))).flat())
function play({group,k,config}){
  const s=M.createExpedition(config),opening=sha(JSON.stringify(s)),limit=M.mapOf(s).limit
  const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  let lost=0
  const log=[]
  while(s.phase==='playing'){
    const {side,round}=s
    let n=0
    const next=side?null:M.v10Guide(s,k).next
    do{
      const a=side?M.ai(s):next(s)
      const events=a&&M.act(s,a)
      assert.ok(events&&++n<=6*s.units.length+150)
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))lost++
      for(const u of s.units)if(!u.side)alive.add(u.id)
    }while(s.phase==='playing'&&side===s.side&&round===s.round)
    assert.ok(M.valid(s))
    if(!side)log.push([n,lost])
  }
  const chief=s.units.find(u=>u.type==='leader'&&!u.side)
  return {group,k,config,opening,limit,won:s.phase==='won',reason:s.reason,rounds:s.round,lost,hp:chief?.hp??0,log}
}
const hash=sha(src(new URL(import.meta.url))+JSON.stringify(M.v10Model))
const rows=await batch(new URL(import.meta.url),hash,jobs,play,process.argv[2])
if(rows){
  output(new URL('openings.jsonl',dir),rows.map(r=>JSON.stringify(r)+'\n').join(''))
  for(const [group,{options}] of groups.entries())for(const k of options){
    const g=rows.filter(r=>r.group===group&&r.k===k)
    console.log(group,k,g.filter(r=>r.won).length,g.reduce((n,r)=>n+r.lost,0))
  }
}
