// Post-hoc matched continuation audit only. Controllers never import this.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-free-for-all.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {setup} from './mistvale-evolution-tideline-hit-late.mjs'
const count=(xs,f)=>xs.filter(f).length
export function contact(v){
  const target=v.units.filter(t=>t.hp>0&&t.side&&t.type==='leader')
  const shooters=v.units.filter(u=>u.hp>0&&!u.acted&&!u.side&&u.type!=='leader'&&!u.z&&!u.guard&&!u.transport&&M.stats(u).reach>=2)
  const direct=shooters.some(u=>target.some(t=>M.distance(t,u)<=u.mp+M.stats(u).reach))
  return {funds:M.v11Orders.funds(v),shooters:shooters.length,visible:target.length,direct,
    horn:!!v.bag.skyhorn,craft:!!M.v11Orders.craft(v,'skyhorn',0)}
}
function picture(map,seat,trace){
  const g=open(map.config)
  try{
    for(const [k,r,a] of trace){
      assert.deepEqual([g.side,g.s.round],[k,r])
      g.act(a)
    }
    assert.equal(g.side,seat)
    return contact(M.v4Visible(g.view()))
  }finally{g.dispose()}
}
function tail(a,first){
  const more=a.report.own.filter(e=>e.offset>first.offset)
  return {arm:a.arm,won:a.result.win,lived:a.report.alive-first.round,more:more.length,
    next:more.length?more[0].round-first.round:null,kills:a.report.kills-1,hash:a.result.hash}
}
export function inspect(verify=false){
  const {dir,key,plan}=setup(),d=join(dir,'budget-8'),source=get(d,'rows'),s=get(d,'summary')
  assert.deepEqual([s.key,s.hash,source.length],[key,digest(source),70])
  const p={key,hash:s.hash,revision:version([import.meta.url])},id=digest(p),out=join(dir,'audit',id)
  const closed=verify||existsSync(join(out,'summary.json'))
  const rows=[],csv=[['map','seat','players','parent','round','funds','horn','canCraft','readyRanged','visibleLords','inRange',
    'originalShots','redirectShots','wingsShots','originalKills','redirectKills','wingsKills','wingsWin']]
  for(const task of plan.tasks){
    const {map,seat,idx}=task
    if(task.options[0].arm!=='wings')continue
    const {paid}=source[idx],w=paid.at(-1),r=paid.at(-2),a=paid.find(t=>t.arm===w.parent)
    assert.deepEqual([w.arm,r.arm,a.arm],['wings','redirect',r.parent])
    const first=a.report.own.find(e=>e.removed)
    let trace
    for(const [t,k] of [[a,a.n<=4?plan.initial:plan.source],[r,plan.source],[w,key]]){
      const {one,link}=verified(join(dir,'..',k),k,map,seat,t.arm)
      const prefix=one.data.trace.slice(0,first.offset+1)
      trace??=prefix
      assert.deepEqual([link,prefix],[t.link,trace])
    }
    const x=picture(map,seat,trace),[original,redirect,wings]=[a,r,w].map(t=>tail(t,first))
    rows.push({i:map.i,seat,players:map.players,first,prefix:digest(trace),...x,original,redirect,wings})
    csv.push([map.i,seat,map.players,a.arm,first.round,x.funds,+x.horn,+x.craft,x.shooters,x.visible,+x.direct,
      original.more,redirect.more,wings.more,original.kills,redirect.kills,wings.kills,+wings.won])
  }
  assert.equal(rows.length,20)
  const cash=rows.map(t=>t.funds).sort((a,b)=>a-b)
  const summary={id,hash:digest(rows),n:rows.length,medianFunds:(cash[9]+cash[10])/2,shooters:count(rows,t=>t.shooters),
    visible:count(rows,t=>t.visible),direct:count(rows,t=>t.direct),horn:count(rows,t=>t.horn),craft:count(rows,t=>t.craft)}
  for(const k of ['original','redirect','wings']){
    summary[k]={nextTarget:count(rows,t=>t[k].more),sameRound:count(rows,t=>t[k].next===0),
      furtherKills:count(rows,t=>t[k].kills),improvedKills:count(rows,t=>t[k].kills>t.original.kills),
      longer:count(rows,t=>t[k].lived>t.original.lived),shorter:count(rows,t=>t[k].lived<t.original.lived),
      wins:count(rows,t=>t[k].won)}
  }
  write(out,'plan',p,closed);write(out,'rows',rows,closed)
  summary.csv=table(out,'post',csv,closed)
  write(out,'summary',summary,closed)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)inspect(process.argv.includes('--verify'))
