// A short respite can be followed by a second wave. For both branches,
// count attacks until the seat's next K turns, the game ending or the seat
// being eliminated. Count the opportunity to issue another own order
// separately, including a partial last turn. No imputation after the game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-toll-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const revision=version([import.meta.url,'mistvale-evolution-fork-play.mjs','mistvale-evolution-toll-eval-trial.mjs'])
const source='47fa70b3a60f95386d77eaa76e5cd35eba91f0f0203140cda1b4650971faea8c'
export function nextTurns(data,seat,first,n){
  const chief=first.action.id,round=first.round
  let attacks=0,bought=0,orders=0,shots=0,marches=0
  const acted=new Set()
  let firstAttack=null
  for(const [k,r,a] of data.trace.slice(first.offset)){
    if(k===seat){
      if(r===round)continue
      if(r>round+n)break
      if(a.kind!=='end')acted.add(r)
      if(a.kind==='recruit'||a.kind==='hireHero')bought++
      if(a.kind==='attack')shots++
      if(a.kind==='move'&&a.id===chief)marches++
      orders++
    }else if(r-round-Number(k<seat)<n&&a.kind==='attack'&&a.target===chief){
      attacks++
      firstAttack??=r-round-Number(k<seat)+1
    }
  }
  return {attacks,firstAttack,acted:acted.size,bought,orders,shots,marches}
}
export function run(verify=false){
  const panel=join(home,'../toll-eval/panel-0'),db=join(panel,'trial',source)
  const input=get(db,'rows'),seal=get(db,'summary')
  assert.equal(source,digest(get(db,'plan')))
  assert.equal(source,seal.key)
  assert.equal(seal.hash,digest(input))
  const plan={revision,source,hash:seal.hash},key=digest(plan),dir=join(home,'follow',key)
  write(dir,'plan',plan,verify)
  const rows=input.filter(t=>t.first).map(t=>{
    const {i,seat,town,first,results}=t,follow={}
    for(const name of ['base','toll']){
      const base=name==='base'
      const b=packed(base?join(panel,'control/games',i+'.json.gz'):join(db,'games',i+'-'+seat+'.json.gz'))
      assert.equal(b.link,base?t.anchor:t.link)
      assert.equal(b.link,digest([b.request,b.game,b.receipt]))
      const d=b.game.data
      assert.deepEqual(terminal(d,seat),results[name])
      follow[name]=Object.fromEntries([1,3,5].map(n=>[n,nextTurns(d,seat,first,n)]))
    }
    const relieved=follow.base[1].attacks>0&&!follow.toll[1].attacks
    return {i,seat,town,first,results,relieved,...follow}
  })
  function stats(g,arm,n){
    const xs=g.map(t=>t[arm][n]),count=f=>xs.filter(f).length
    const sum=k=>xs.reduce((s,t)=>s+t[k],0)
    return {n:g.length,exposed:count(t=>t.attacks>0),total:sum('attacks'),next:count(t=>t.acted>0),
      turns:sum('acted'),recruit:sum('bought'),attacks:sum('shots'),moves:sum('marches'),
      wins:g.filter(t=>t.results[arm].win).length,timeouts:g.filter(t=>t.results[arm].timeout).length}
  }
  const group=g=>[1,3,5].map(n=>({n,base:stats(g,'base',n),toll:stats(g,'toll',n)}))
  const summary={key,hash:digest(rows),all:group(rows),relieved:group(rows.filter(t=>t.relieved))}
  assert.deepEqual([summary.all[0].base.total,summary.all[0].toll.total],[86,29])
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,relieved:summary.relieved}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
