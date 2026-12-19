// Implementation check only. These two sealed SEARCH cases were selected
// because the exported model and the native run agree on the first changed
// order. They use different model vintages. No strength or win-rate claim.
// Run with --run to seal or --verify to reproduce the exact receipt.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'

export const home=join(inlet,'../inlet-selfplay-web-replay')
const web='a9c3f9a84037116c8cf92146f68ddb2d1ebecae51d31fa0d1ab4487b44aa8d01'
const source='f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd'
const through='fd9b733f7fbff99e3ad0045a30f34328ac0aa5c43c660558c147cd7cb7bd4e2a'
const training=join(inlet,'selfplay-loop',source)
const revision=sha(readFileSync(new URL(import.meta.url)))
const eq=assert.deepEqual
const plain=x=>JSON.parse(JSON.stringify(x))
const fixtures=[
  {j:3,seat:1,ordinal:0,k:'protect',offset:897,commands:607,total:1135},
  {j:2,seat:1,ordinal:12,k:'trade',offset:1295,commands:720,total:1543}
]

// No rebuild. Execute only the exact JS bytes embedded in the signed HTML.
export function load(){
  const folder=join(inlet,'../inlet-selfplay-web',web)
  const m=get(folder,'manifest')
  eq([digest(m),m.file,m.j,m.base,m.promotion],[web,'Mistvale-Selfplay.html',0,'V13.12',false])
  const page=readFileSync(join(folder,m.file),'utf8')
  eq(sha(page),m.html)
  const tag='globalThis.MistvaleStudent=Object.freeze('
  eq(page.split(tag).length,2)
  const pos=page.indexOf(tag),start=page.lastIndexOf('<script>\n',pos),end=page.indexOf('})();\n',pos)
  assert.ok(start>=0&&end>pos)
  const js=page.slice(start+9,end+6)
  eq(sha(js),m.js)
  const plan=get(training,'plan')
  eq([plan.split,plan.revision],['search',source])
  const maps=[]
  let chain=digest(plan)
  for(let j=0;j<=3;j++){
    const seal=get(training,'closed-'+j)
    eq([seal.j,seal.chain],[j,chain])
    const dir=join(training,'map-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows')
    const model=get(dir,'model')
    eq([ticket.j,ticket.chain,digest(ticket),digest(rows),digest(model),digest(get(dir,'labels'))],
      [j,chain,seal.ticket,seal.rows,seal.model,seal.labels])
    const {m:map}=ticket
    eq(rows.map(t=>[t.i,t.terrain,t.seat]),map.seats.map(s=>[map.i,map.terrain,s]))
    if(j===m.j)eq([digest({margin:model.margin,live:model.live}),seal.model],[m.policy,m.source])
    maps.push({dir,ticket,rows})
    chain=digest(seal)
  }
  eq(chain,through)
  return {api:sandbox(js,'MistvaleStudent'),maps,m}
}
function match(M,api,{dir,ticket,rows},test,{verified,open,terminal}){
  const {j,seat,k,ordinal,offset}=test,map=ticket.m,row=rows[seat]
  const live=row.trials.filter(t=>t.route==='live')
  eq(live.length,1)
  const trial=live[0],arm='strike-'+ordinal+'-'+k
  eq([trial.ordinal,trial.k,trial.offset,trial.arm],[ordinal,k,offset,arm])
  const ref=verified(dir,digest(ticket),map,null,'base')
  const item=verified(dir,digest(ticket),map,seat,arm),d=item.one.data,base=ref.one.data
  eq([ref.link,item.link,base.combat,d.trace.length,d.hash,item.receipt.hash,item.receipt.repairs,d.repairs],
    [row.baseline,trial.link,d.combat,test.total,trial.y.hash,d.hash,0,[]])
  eq([terminal(base,seat),terminal(d,seat)],[row.b,trial.y])
  eq(d.trace.slice(0,offset),base.trace.slice(0,offset))
  eq(d.trace[offset],[seat,row.events[ordinal].round,trial.a])
  assert.notDeepEqual(d.trace[offset],base.trace[offset])
  const expected=item.one.orders[seat]
  eq(expected.map(t=>[t.stage,t.why,t.offset,t.action]),[['command/watchtower',k,offset,trial.a]])
  const g=open(map.config),log=[],events=[]
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[d.combat,map.terrain])
    let r0,turn,orphan=false,current
    const driver=api.driver(M,e=>events.push({...plain(e),stage:'command/'+e.stage,offset:current}))
    for(const [i,[owner,round,action]] of d.trace.entries()){
      eq([g.side,g.s.round],[owner,round])
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[owner]++
      }
      if(owner===seat&&!orphan){
        // Only the fresh acting view is given to the exported driver.
        const v=g.view()
        v.config.seed=0
        eq([v.side,v.seat,v.round],[0,seat,round])
        current=i
        if(round!==r0){r0=round;turn=driver(v)}
        const choice=plain(turn.next(v))
        eq(choice,action,'Offline order diverged at '+map.i+'/'+seat+'/'+i)
        log.push([i,choice])
      }
      // Other seats and engine-controlled remnants follow the native tape.
      assert.ok(g.act(action))
      if(owner!==g.side||action.kind==='end')orphan=false
    }
    eq(events,expected)
    eq(log.length,test.commands)
    eq(g.result(),d.result)
    return {...test,i:map.i,players:map.players,fog:map.config.fog,terrain:map.terrain,
      nativeModel:digest(ticket.model),baseline:ref.link,link:item.link,trace:d.hash,
      controlled:digest(log),before:log.filter(([i])=>i<offset).length,
      after:log.filter(([i])=>i>offset).length,notification:digest(events),repairs:item.receipt.repairs,
      terminal:digest(d.result)}
  }finally{g.dispose()}
}
export async function run(verify){
  const {api,m,maps}=load()
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const M=native(),matches=[]
  api.install(M)
  for(const t of fixtures){
    const row=match(M,api,maps[t.j],t,{verified,open,terminal})
    matches.push(row)
    console.log(row.i,row.seat,row.k,row.commands,row.offset)
  }
  const report={revision,split:'search',promotion:false,
    scope:'Selected for matching first intervention across model vintages. Embedded driver in Node VM, native FFA engine, other seats replayed. Implementation check only.',
    web,html:m.html,js:m.js,model:m.source,policy:m.policy,source,through,matches,
    commands:matches.reduce((a,t)=>a+t.commands,0),repairs:matches.reduce((a,t)=>a+t.repairs,0)}
  eq([report.commands,report.repairs],[1327,0])
  const key=digest(report),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  save(folder,'report.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder)
  return {key,folder,report}
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--run','--verify'].includes(process.argv[2]))
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]==='--verify')
}
