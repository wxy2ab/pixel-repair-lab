// Preserve the full pair opening, changing only the turn of regrouping.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {basename,join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as current} from './mistvale-evolution-inlet-refuge-all.mjs'
import {root as factor} from './mistvale-evolution-inlet-rival-factor.mjs'
import {root as panel,plan as upstream} from './mistvale-evolution-inlet-rival-panel.mjs'
import {policy,arms} from './mistvale-evolution-inlet-rival-arms.mjs'
import {hunt,options} from './mistvale-evolution-inlet-scout-hunt.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-rival-column.mjs')].sort())
export const root=join(home,'rival-column',revision)
const specs={r6:{...options[0],lead:null},r7:{...options[0],lead:null,start:7}}
function switched(spec){
  return (M,ctx,base,record)=>{
    const before=policy('column',4)(M,ctx,base,record)
    const after=hunt(spec)(M,ctx,base,record)
    return v=>v.round<spec.start?before(v):after(v)
  }
}
function inputs(){
  const parent=get(factor,'plan')
  eq(get(panel,'plan'),upstream)
  eq([basename(factor),parent.revision,parent.split,parent.source],
    ['8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e',basename(factor),'search',digest(upstream)])
  let chain=digest(parent),prev=parent.source
  const maps=[]
  for(let j=0;j<=90;j++){
    const s=get(factor,'closed-'+j),p=get(panel,'closed-'+j)
    eq([s.j,s.chain,p.j,p.chain,s.parent],[j,chain,j,prev,digest(p)])
    chain=digest(s);prev=s.parent
    if(p.page?.n!==4)continue
    const t=get(join(factor,'map-'+j),'ticket'),{m}=t
    eq([digest(t),t.j,t.chain,t.source,t.decision,m.i,m.terrain,m.players,m.seats,s.result.n],
      [s.key,j,s.chain,p.source,s.decision,468000+j,p.page.terrain,4,[0,1,2,3],4])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&m.config.victory==='leaders'&&!m.config.townLimits?.actions)
    const rows=s.result.rows
    eq(rows.map(t=>[t.seat,t.links.column,t.column]),p.page.rows.map(t=>[t.seat,t.links[0],t.ys[0]]))
    eq(rows.map(t=>t.seat),m.seats)
    maps.push({j,m,proof:chain,rows})
  }
  eq(maps.map(t=>t.j),[11,29,53,62,80,83])
  eq(new Set(maps.map(t=>t.m.terrain)).size,6)
  return {maps,chain}
}
function cut(data,seat,start){
  const i=data.trace.findIndex(([s,r])=>s===seat&&r>=start)
  return i<0?data.trace.length:i
}
function check(q,ref,m,seat,start){
  const {data,orders}=q.one,original=ref.one.data,events=orders[seat]
  eq([q.receipt.repairs,data.repairs,data.terrain,data.combat,q.receipt.hash],
    [0,[],m.terrain,original.combat,data.hash])
  const k=cut(original,seat,start)
  eq(cut(data,seat,start),k)
  eq(data.trace.slice(0,k),original.trace.slice(0,k))
  eq(events.filter(t=>t.offset<k),ref.one.orders[seat].filter(t=>t.offset<k))
  for(const e of events){
    eq(data.trace[e.offset],[seat,e.round,e.action])
    if(e.round<start)eq([e.stage,e.style],['command/column','pair'])
    else assert.ok(e.stage==='command/hunt'&&e.round<=13)
  }
  const later=events.filter(t=>t.round>=start)
  const y=terminal(data,seat)
  return {y,link:q.link,prefix:k,hash:digest(data.trace.slice(0,k)),arrived:k<original.trace.length,
    intervened:later.length,first:later[0]??null,shots:later.filter(e=>e.why==='strike')}
}
function stats(rows){
  const count=f=>rows.filter(f).length
  const total=k=>rows.reduce((s,t)=>s+t[k].y.actions,0)
  const stat=k=>({wins:count(t=>t[k].y.win),timeouts:count(t=>t[k].y.timeout),actions:total(k),
    saved:count(t=>t[k].y.win&&!t.column.y.win),lost:count(t=>!t[k].y.win&&t.column.y.win),
    improved:count(t=>t[k].y.win&&t.column.y.win&&t[k].y.rounds<=t.column.y.rounds&&
      t[k].y.losses<=t.column.y.losses&&(t[k].y.rounds<t.column.y.rounds||t[k].y.losses<t.column.y.losses)),
    reached:count(t=>t[k].arrived),active:count(t=>t[k].intervened>0),
    changed:count(t=>t[k].y.hash!==t.column.y.hash),new:count(t=>!t.previous&&t[k].y.win)})
  return {seats:rows.length,column:{wins:count(t=>t.column.y.win),actions:total('column'),
    timeouts:count(t=>t.column.y.timeout)},r6:stat('r6'),r7:stat('r7'),
    prior:count(t=>t.previous),solved:count(t=>t.previous||t.r6.y.win||t.r7.y.win)}
}
export function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run')
  console.log(new Date().toISOString(),mode,root)
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const input=inputs(),plan={revision,opponent,source:input.chain,split:'search',retrospective:true,
      maps:input.maps.map(t=>t.j),seats:24,through:90,specs,
      rule:'Pair until first controlled command in the specified round. Fresh hunt without a flank opening. Full V13.12 rotation.'}
    save(root,'plan',plan,verify)
    const M=native(),all=[],pages=[]
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan)
    for(const {j,m,proof,rows:past} of input.maps){
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json')),dir=join(root,'map-'+j)
      if(verify)assert.ok(closed)
      const d=join(current,'map-'+j),s=get(current,tag),parent=get(d,'ticket')
      eq([s.j,s.link,parent.m],[j,digest(parent),m])
      const ticket={chain,j,m,proof,column:s.link},key=digest(ticket),rows=[]
      save(dir,'ticket',ticket,verify||closed)
      for(const seat of m.seats){
        const old=past[seat],ref=verified(d,s.link,m,seat,'pair')
        eq([ref.receipt.repairs,ref.one.data.repairs,ref.link,terminal(ref.one.data,seat)],
          [0,[],old.links.column,old.column])
        const row={i:m.i,seat,column:{y:old.column,link:ref.link},previous:arms.some(a=>old[a].win)}
        for(const [name,spec] of Object.entries(specs)){
          if(!verify&&existsSync(join(root,'STOP')))return false
          if(!verify){
            const fs=statfsSync(root)
            assert.ok(fs.bavail*fs.bsize>=5*1024**3)
          }
          const q=runOne(M,mask,m,seat,name,dir,key,switched(spec),verify||closed,false)
          row[name]=check(q,ref,m,seat,spec.start)
        }
        save(dir,'seat-'+seat,row,verify||closed)
        rows.push(row)
        if(!verify)console.log(new Date().toISOString(),'seat',all.length+rows.length,m.i,seat,
          +old.column.win,+row.r6.y.win,+row.r7.y.win,row.r6.prefix,row.r7.prefix)
      }
      save(dir,'rows',rows,verify||closed)
      const seal={chain,key,j,rows:digest(rows),stats:stats(rows)}
      save(root,tag,seal,verify||closed)
      chain=digest(seal);all.push(...rows);pages.push({j,...seal.stats})
      console.log(new Date().toISOString(),'closed',mode,j,all.length)
    }
    const report={chain,pages,all:stats(all)}
    save(root,'summary',report,verify)
    console.log(new Date().toISOString(),mode,JSON.stringify(report.all))
    return true
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]?.slice(2)
  if(run(mode)&&mode==='run')run('verify')
}
