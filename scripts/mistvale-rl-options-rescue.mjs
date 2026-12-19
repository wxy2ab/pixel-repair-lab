// Targeted SEARCH extension. Keep the original menu and pooled bill intact.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {routes,grow} from './mistvale-evolution-tideline-growth.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
const eq=assert.deepEqual
const rl=join(home,'..','rl'),panel=join(rl,'options-pool-4574b7de55fc48057b61')
const raw=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
const revision=version([...sources('mistvale-rl-options-rescue.mjs')].sort())
export const root=join(rl,'options-rescue-'+revision)
export const scripts=[
  ['caravan','line',5,10,9],['foundry','guild',5,10,9],
  ['caravan','guild',6,12,12],['foundry','line',7,11,12],
  ['base','line',8,10,16],['base','guild',7,9,0],
  ['caravan','base',4,4,9],['foundry','base',6,6,9],
  ['base','line',5,6,0],['base','guild',5,5,16],
  ['foundry','guild',9,14,0],['caravan','line',7,14,0]]
export function schedule([growth,draft,start,end,keep]){
  return (M,ctx,base,record)=>{
    const invest=growth==='base'?base:grow(M,ctx,base,record,routes[growth])
    const recruit=draft==='base'?base:release(M,ctx,base,record,{...plans[draft],until:end,keep})
    return v=>v.round<start?invest(v):v.round<=end?recruit(v):base(v)
  }
}
function task(i,missing){
  const d=join(raw,String(i)),p=get(d,'plan'),m=p.map
  validate([m],'search')
  const seats=missing.filter(r=>r.i===i)
  eq([p.split,m.i,seats.map(r=>r.seat)],['search',i,m.seats])
  for(const t of seats)eq(t.terrain,m.terrain)
  return {d,m,key:digest(p)}
}
function run(mode){
  assert.ok(['--run','--verify','--replay'].includes(mode))
  const verify=mode!=='--run',again=mode==='--replay',unlock=lock(root)
  let rt
  try{
    const audit=get(panel,'review-12'),missing=get(panel,'review-12-unwon')
    const hash=createHash('sha256').update(readFileSync(join(panel,'review-12-unwon.json'))).digest('hex')
    eq([hash,audit.unwon],Array(2).fill('117ae8180e5f266241062f96d9ea791bd577d773de644d37ea4ca8820352942e'))
    eq([audit.split,audit.seal],['search','d64963260f781dd0501ebfd266c74384ebdbcaae338761f6fb6b542254706361'])
    const targets=[...Map.groupBy(missing,r=>r.i)].filter(([,rs])=>rs.length===rs[0].n).map(([i])=>i).sort()
    eq(targets,[7611,7844])
    const [{d,m,key},other]=targets.map(i=>task(i,missing))
    assert.ok(missing.filter(r=>r.i===m.i).every(r=>!r.wins.menuCeiling))
    rt=runtime()
    const old=verified(d,key,m,null,'base')
    eq(check(rt.M,m,old.one,null),old.receipt)
    const plan={revision,opponent,engine:environment(),split:'search',source:audit.seal,scripts,
      m,parent:old.link,protocol:'Both seats per schedule until the first winning pair. No promotion. Recall on 7844 separate.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const rows=[]
    for(const [j,q] of scripts.entries()){
      for(const seat of m.seats){
        if(!verify&&existsSync(join(root,'STOP')))return
        const {one,receipt,link}=runOne(rt.M,rt.mask,m,seat,'switch'+j,root,digest(plan),schedule(q),verify,again)
        eq(receipt.repairs,0)
        const offset=divergence(old.one.data,one.data,seat)
        const row={i:m.i,seat,j,link,offset,round:offset===null?null:one.data.trace[offset][1],
          result:terminal(one.data,seat),orders:one.orders[seat].length}
        rows.push(row)
        save(root,'case-'+j+'-'+seat,row,verify)
        console.log(JSON.stringify(row))
      }
      if(rows.some(t=>t.result.win))break
    }
    const a=verified(other.d,other.key,other.m,1,'caravan')
    eq(check(rt.M,other.m,a.one,1),a.receipt)
    const result=terminal(a.one.data,1)
    assert.ok(result.win&&a.receipt.repairs===0)
    const recall={i:other.m.i,seat:1,arm:'caravan',result,link:a.link}
    save(root,'summary',{plan:digest(plan),rows,commands:rows.reduce((n,t)=>n+t.result.actions,0),
        wins:rows.filter(t=>t.result.win),recall},verify)
    console.log(JSON.stringify(recall))
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main)run(process.argv[2])
