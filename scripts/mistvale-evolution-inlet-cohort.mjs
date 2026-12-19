import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {roles} from './mistvale-evolution-inlet-column.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
const input='02fa2e7a8ae4b5eb701ba61b87681b3e626232ad39785e023b392977bcc1c06c'
const count=(xs,f)=>xs.filter(f).length
export function describe(trials){
  return {n:trials.length,win:count(trials,t=>t.win),companion:count(trials,t=>t.move>0),
    refill:count(trials,t=>t.shared>0),more:count(trials,t=>t.delta>0),less:count(trials,t=>t.delta<0),
    longer:count(trials,t=>t.alive>0),shorter:count(trials,t=>t.alive<0),changed:count(trials,t=>t.changed)}
}
export function report(verify=false){
  const folder=join(home,'../inlet-march',input)
  const p=get(folder,'plan'),rows=get(folder,'rows'),s=get(folder,'summary')
  assert.deepEqual([digest(p),digest(rows),p.engine,p.split],[input,s.hash,environment(),'search'])
  const plan={input,hash:s.hash,roles,revision:version([import.meta.url,'mistvale-evolution-inlet-column.mjs'])}
  const key=digest(plan),dir=join(folder,'report',key),data=[]
  for(const [j,t] of rows.entries()){
    const {map,seat,menu}=p.tasks[j]
    assert.deepEqual([map.i,seat,t.paid.length],[t.i,t.seat,menu.length])
    for(let k=0;k<menu.length;k+=roles.length){
      const {old,cut,prefix}=menu[k]
      for(const [slot,role] of roles.entries()){
        const a=t.paid[k+slot],g=a.interventions
        assert.deepEqual([a.prior,a.prefix,a.cut,a.q.mode],[old.link,prefix,cut,role])
        assert.ok(g.every(e=>e.offset>=cut&&e.role===role))
        data.push({i:t.i,seat:t.seat,cut,prefix,role,arm:a.arm,hash:a.result.hash,changed:a.changed,
          move:count(g,e=>e.action.kind==='move'&&e.action.id!==e.lead),
          shared:count(g,e=>e.action.kind==='use'&&e.action.item==='tailwind'),
          single:count(g,e=>e.action.kind==='use'&&e.action.item==='elixir'),
          delta:a.report.kills-old.report.kills,alive:a.report.alive-old.report.alive,win:a.result.win})
      }
    }
  }
  const header=Object.keys(data[0])
  const csv=[header,...data.map(t=>header.map(k=>t[k]))]
  write(dir,'plan',plan,verify)
  const summary={key,hash:digest(data),roles:Object.fromEntries(roles.map(role=>[role,describe(data.filter(t=>t.role===role))])),
    csv:table(dir,'compare',csv,verify)}
  write(dir,'rows',data,verify)
  write(dir,'summary',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(report(process.argv.includes('--verify'))))
