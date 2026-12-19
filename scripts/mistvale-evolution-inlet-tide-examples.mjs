// Extract paired continuations on SEARCH maps only. A first differing
// command identifies a fork, not a label for the command in isolation.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {root as status} from './mistvale-evolution-inlet-tide-status.mjs'
import {root as contrast} from './mistvale-evolution-inlet-tide-contrast.mjs'
import {root as scout} from './mistvale-evolution-inlet-tide-scout.mjs'
import {root as hold} from './mistvale-evolution-inlet-tide-hold.mjs'
import {root as finish} from './mistvale-evolution-inlet-tide-finish.mjs'
import {root as strike} from './mistvale-evolution-inlet-tide-strike.mjs'
import {root as reach} from './mistvale-evolution-inlet-tide-reach.mjs'
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'
import {forecast} from './mistvale-evolution-inlet-tide-sense.mjs'
import {loadModel} from './mistvale-evolution-inlet-tide-weights.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-examples.mjs')])
export const root=join(home,'tide-examples',revision)
const snapshot='cd50651a1811d7f7537b1b7b3e82da885b29ea60ec50301275e318450c84723f'
export function forks(cases){
  const rows=[]
  for(const a of cases.filter(t=>t.y.win))for(const b of cases.filter(t=>!t.y.win)){
    let j=0
    while(a.trace[j]&&b.trace[j]&&JSON.stringify(a.trace[j])===JSON.stringify(b.trace[j]))j++
    assert.ok(a.trace[j]&&b.trace[j])
    eq(a.trace[j].slice(0,2),b.trace[j].slice(0,2))
    const [seat,round,first]=a.trace[j]
    rows.push({seat,round,offset:j,prefix:digest(a.trace.slice(0,j)),won:a.link,lost:b.link,first,other:b.trace[j][2]})
  }
  return rows
}
function state(M,mask,model,map,trace,offset){
  const g=open(map.config)
  try{
    for(let j=0;j<offset;j++)assert.ok(g.act(trace[j][2]))
    eq([g.side,g.s.round],trace[offset].slice(0,2))
    const view=g.view()
    view.config.seed=0
    return mask.wrap(()=>({next(v){
      const board=inspect(M,v)
      return {board,gold:v.gold[0],materials:M.ecoStock(v,0),bag:v.bag,used:v.commands[0].used,
        ready:v.units.filter(u=>!u.side&&u.hp>0&&!u.z&&!u.transport&&!u.guard)
          .map(u=>[u.type,u.x,u.y,u.mp,+u.acted,u.order??null]),
        threats:forecast(model,board).sides}
    }}))(view).next(view)
  }finally{g.dispose()}
}
export function run(verify){
  const archive=get(status,snapshot),trial=get(finish,'summary'),db=readLedger(),model=loadModel()
  eq([digest(archive),archive.split,archive.solved,digest(get(finish,'plan'))],[snapshot,'search',96,trial.key])
  const plan={revision,split:'search',snapshot,trial:digest(trial),model:digest(model),use:'selected paired continuations only'}
  save(root,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const pages=[]
    for(const [name,kept] of Object.entries(archive.wins)){
      const [i,seat]=name.split('/').map(Number)
      const {map}=db.seat(i,seat)
      const sources=[]
      function add(d,arm,k=arm){
        const page=get(d,k)
        sources.push({dir:relative(home,d).replaceAll('\\','/'),arm,y:page.y,link:page.link,key:digest(get(d,'plan'))})
      }
      for(const winner of kept)sources.push(winner)
      if(i===432948)add(strike,'pair')
      if(i===433032)for(const arm of ['order','gear'])add(reach,arm)
      if(i===432993)add(join(contrast,'432993-1-1','flat'),'flat','done')
      if(i===432936||i===432969)add(join(scout,'pass-1',i+'-'+seat),'scout','done')
      if(i===433011){
        add(join(hold,'pass-2'),'wing','done')
        for(const r of trial.rows.slice(2))add(finish,r.label==='none'?'depart':'march-'+r.label.replaceAll('+','-'))
      }
      const seen=new Set(),cases=[]
      for(const r of sources){
        const d=join(home,r.dir),t=verified(d,r.key,map,seat,r.arm)
        eq([t.link,t.receipt.repairs,t.one.data.repairs,terminal(t.one.data,seat)],[r.link,0,[],r.y])
        const trace=t.one.data.trace,hash=digest(trace)
        if(!seen.has(hash))cases.push({...r,trace,combat:t.one.data.combat})
        seen.add(hash)
      }
      eq(new Set(cases.map(t=>t.combat)).size,1)
      const rows=forks(cases),views={}
      assert.ok(rows.length)
      for(const r of rows){
        eq(r.seat,seat)
        if(!views[r.prefix])views[r.prefix]=state(M,mask,model,map,cases.find(t=>t.link===r.won).trace,r.offset)
      }
      const page={i,seat,terrain:map.terrain,views,rows,receipts:cases.map(({trace,combat,...r})=>r)}
      save(root,String(i),page,verify)
      pages.push({i,seat,key:digest(page),games:cases.length,wins:cases.filter(t=>t.y.win).length,
        states:Object.keys(views).length,pairs:rows.length})
    }
    const sum=k=>pages.reduce((n,p)=>n+p[k],0)
    const end={plan:digest(plan),pages,games:sum('games'),wins:sum('wins'),states:sum('states'),pairs:sum('pairs')}
    save(root,'summary',end,verify)
    console.log(root,JSON.stringify(end))
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
