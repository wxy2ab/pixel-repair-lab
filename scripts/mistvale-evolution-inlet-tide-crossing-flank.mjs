import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as parent} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {root as scout,loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
import {driver} from './mistvale-evolution-inlet-tide-crossing-wing.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-crossing-flank.mjs')])
export const root=join(home,'..','inlet-tide-crossing',revision)
const first=join(home,'..','inlet-tide-crossing','7d3cc0ad2877549adc4c338d9776e2e56c09f346aac4bdfd3957262d75de52ce')
const prior={i:432969,seat:0}
export const arms=[
  ['south',{}],
  ['shore',{wide:6,turn:3,short:1,avoid:1.8,crew:2}],
  ['outer',{wide:7,turn:3,short:0,stock:false}],
  ['gather',{wide:4,short:5,turn:5,march:2,cluster:.7}],
  ['north',{north:true,wide:5,short:5,turn:3}],
  ['ridge',{north:true,wide:7,short:2,turn:4,march:4,cluster:.55}],
  ['quick',{wide:1,turn:7,short:6,avoid:.4,march:2}],
  ['sweep',{wide:4,short:0,turn:3,cluster:.55,avoid:2.2,march:3,dew:0}],
  ['cut',{wide:0,short:5,turn:5,stock:false,hold:0}],
  ['border',{wide:7,short:-2,turn:4,cluster:.4,avoid:2,march:5}]
].map(([arm,q])=>({arm,q:{north:false,wide:4,short:2,turn:5,finish:12,avoid:1.1,cluster:.33,
  march:3,keep:7,stock:true,dew:1,burst:12,crew:3,last:8,hold:5,until:11,recruit:11,urgent:false,...q}}))

export function inputs(){
  const {i,seat}=prior,p=get(parent,'plan'),last=get(scout,'summary'),model=loadZone()
  eq([p.split,p.engine,p.opponent,last.chain],['search',environment(),opponent,
    '7856400277ca4001f147ce1452a967381c48f52eaf1a2dcc3dd385c096ff43fd'])
  assert.ok(last.remaining.some(([a,b])=>a===i&&b===seat))
  const {map}=p.queue.find(t=>t.i===i&&t.seat===seat)
  validate([map],'search')
  const refs=Array.from({length:6},(_,k)=>{
    const dir=join(scout,'pass-'+(k+1),i+'-'+seat),page=get(dir,'done'),ticket=get(dir,'plan')
    const ref=verified(dir,digest(ticket),map,seat,page.arm)
    eq([ref.link,ref.one.data.hash,ref.receipt.repairs,page.hits,page.y.win],[page.link,page.y.hash,0,0,false])
    return ref
  })
  const previous=get(first,"summary")
  eq(previous.key,digest(get(first,"plan")))
  for(const r of previous.rows){
    const trial=verified(first,previous.key,map,seat,r.arm)
    eq([trial.link,r.cross],[r.link,0])
    refs.push(trial)
  }
  const plan={first:digest(previous),revision,split:'search',map,seat,source:digest(last),parents:refs.map(t=>t.link),model:digest(model),
    engine:environment(),opponent,arms,usage:'offline rescue on a known SEARCH loss'}
  return {plan,refs,model}
}
const physical=one=>digest(one.data.trace.filter(([s,r,a])=>a.kind!=='order'))
export function run(limit,verify=false){
  assert.ok(limit>0&&limit<=arms.length&&Number.isInteger(limit))
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {plan,refs,model}=inputs(),{map,seat}=plan,key=digest(plan)
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const rows=[],seen=new Set(refs.map(t=>physical(t.one)))
    for(const {arm,q} of arms.slice(0,limit)){
      const closed=existsSync(join(root,arm+'.json'))
      if(verify)assert.ok(closed)
      if(!verify&&!closed&&existsSync(join(root,'STOP')))return
      const raw=rollout(M,mask,map,seat,arm,root,key,driver(model,q),refs[0],null,verify,closed)
      const {one,receipt,link}=verified(root,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const id=physical(one)
      const count=k=>one.orders[seat].filter(t=>t.step===k).length
      const row={...raw,id,duplicate:seen.has(id),confirmed:raw.y.win,foe:one.data.result.lordHP[1-seat],
        hits:count('hit'),wind:count('tailwind'),dew:count('elixir'),march:count('march'),
        cross:count('cross'),approach:count('approach')}
      save(root,arm,row,verify||closed)
      rows.push(row);seen.add(id)
      console.log(arm,row.y.win,row.y.rounds,row.y.losses,row.foe,row.hits,row.wind,row.dew,row.march,row.cross,row.approach)
      if(rows.length>=2&&rows.some(t=>t.y.win))break
    }
    if(rows.some(t=>t.y.win)&&rows.length>=2||rows.length===arms.length){
      const report={key,rows,wins:rows.filter(t=>t.y.win).map(t=>t.arm),distinct:rows.filter(t=>!t.duplicate).length}
      save(root,'summary',report,verify)
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(Number(process.argv[3]??arms.length),process.argv[2]==='--verify')
}


