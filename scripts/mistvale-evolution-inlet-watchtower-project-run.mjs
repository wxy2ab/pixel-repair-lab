// Purposefully selected stalled city games and archived winners. Full
// original AI from turn one, real legal actions to termination, no repairs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {closeProject} from './mistvale-evolution-inlet-watchtower-project.mjs'

const revision=version([...sources('mistvale-evolution-inlet-watchtower-project-run.mjs')])
export const root=join(home,'watchtower-project-search',revision)
const eq=assert.deepEqual
const cases=[
  [7040,2,'caravan'],[8076,0,'caravan'],[8548,0,'caravan'],[7369,1,'guild'],[7330,2,'foundry'],
  [8002,0,'line'],[6762,1,'caravan'],[7066,2,'guild'],[7459,2,'caravan'],
  [7369,1,'caravan'],[7437,1,'caravan'],[8002,0,'base'],[8002,0,'caravan']
]
function sourcesOfGames(){
  const older=stages(184,210),stream=census()
  return cases.map(([i,seat,k])=>{
    const stage=older.find(s=>s.rows.some(t=>t.i===i))
    let map,row,item
    if(stage){
      const j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat)
      row=stage.rows[j]
      map=stage.plan.maps.find(t=>t.i===i)
      item=artifact(stage,j,k)
    }else{
      const parent=stream.rows.find(t=>t.i===i&&t.seat===seat)
      const dir=join(home,'variety',stream.variety,String(i))
      map=stream.maps.find(t=>t.i===i)
      row=get(dir,'rows')[seat]
      eq(digest(row),parent.original)
      item=verified(dir,parent.folder,map,k==='base'?null:seat,k)
    }
    const {data}=item.one,before=terminal(data,seat)
    eq([item.link,item.receipt.repairs,data.repairs,data.hash,before],
      [row.links[k],0,[],before.hash,row.results[k]])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.config.mode==='city')
    const empty=Object.values(row.results).every(y=>!y.win)
    const task={i,seat,k,empty,source:item.link,terrain:map.terrain,before,controls:row.results}
    return {map,item,task}
  })
}
function compare(M,j,old,trial,mode){
  const {map,item,task:{seat,k,i,before,empty}}=old,origin=item.one.data
  const {data:d,orders}=trial.one
  eq([d.combat,d.terrain,d.repairs,trial.receipt.repairs],[origin.combat,map.terrain,[],0])
  const changes=orders[seat].filter(q=>q.stage==='command/watchtower-project')
  if(mode==='once')assert.ok(changes.length<=1)
  for(const t of changes)eq(d.trace[t.offset],[seat,t.round,t.action])
  const prefix=changes[0]?.offset??origin.trace.length
  eq(origin.trace.slice(0,prefix),d.trace.slice(0,prefix))
  if(!changes.length)eq([d.hash,d.result],[origin.hash,origin.result])
  else eq(origin.trace[prefix].slice(0,2),[seat,changes[0].round])
  const after=terminal(d,seat),prior=origin.result,now=d.result
  const first=changes[0]??null
  return {j,i,seat,k,empty,mode,origin:item.link,link:trial.link,prefix,
    prefixHash:digest(d.trace.slice(0,prefix)),replaced:origin.trace[prefix]?.[2]??null,
    changes,repairs:trial.receipt.repairs,before,after,previousCity:prior.city[seat],
    city:now.city[seat],priorEliminations:prior.outAt,eliminations:now.outAt,
    changed:before.hash!==after.hash,converted:after.win&&!before.win,
    firstActionChanged:first?digest(first.action)!==digest(origin.trace[prefix][2]):false}
}
export function run(verify){
  const input=sourcesOfGames()
  const plan={revision,split:'search',selection:'Stalled project diagnostics and controls, no promotion.',
    protocol:'Fresh native games with the original controller. One order first. If still stalled after an order, allow later repeats.',
    cases:input.map(t=>t.task)}
  save(root,'plan',plan,verify)
  const key=digest(plan),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const rows=[]
  console.log(root)
  try{
    for(const [j,t] of input.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {map,item,task:{i,seat,k}}=t
      eq(check(M,map,item.one,k==='base'?null:seat),item.receipt)
      const build=actor(domain(map.config),k,{})
      for(const mode of ['once','finish']){
        const name=k+'-'+mode
        const out=runOne(M,mask,map,seat,name,root,key,closeProject(build,mode),verify,verify)
        const row=compare(M,j,t,out,mode)
        if(mode==='finish'){
          const previous=rows.at(-1)
          eq([row.prefix,row.prefixHash,row.changes[0].action],
            [previous.prefix,previous.prefixHash,previous.changes[0].action])
        }
        save(root,'case-'+j+'-'+mode,row,verify)
        rows.push(row)
        console.log(i,seat,k,mode,row.before.rounds,'->',row.after.rounds,
          row.after.win?'win':row.after.timeout?'timeout':'loss',row.changes.map(t=>[t.round,t.action.op,t.action.type]))
        if(row.after.win||!row.changes.length)break
      }
    }
    const seats=rs=>new Set(rs.map(t=>t.i+'/'+t.seat)).size
    const empty=rows.filter(t=>t.empty)
    const summary={plan:key,rows:digest(rows),games:rows.length,empty:seats(empty),
      solved:seats(empty.filter(t=>t.converted)),single:seats(empty.filter(t=>t.converted&&t.mode==='once')),
      lost:rows.filter(t=>t.before.win&&!t.after.win).length,repairs:rows.reduce((s,t)=>s+t.repairs,0)}
    save(root,'rows',rows,verify)
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv.includes('--verify'))
}
