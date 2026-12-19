// Read-only per-trial binding, plus a separate offline diagnostic archive.
// No archived label, proposed order or outcome enters the live driver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources,native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,save,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {arms,boundary,windowOpen} from './mistvale-evolution-inlet-crown-delay-policy.mjs'
import {schedule,root,summarize,locate} from './mistvale-evolution-inlet-crown-delay.mjs'
const revision=version([...sources('mistvale-evolution-inlet-crown-delay-audit.mjs')])
export const output=join(root,'audit-'+revision)
const eq=assert.deepEqual
export function load(partial=false){
  const setup=schedule(),{plan,key,jobs}=setup,completed=[]
  eq(get(root,'plan'),plan)
  let chain=key
  for(const {map} of jobs)for(const seat of map.seats){
    const dir=join(root,String(map.i)),name='seat-'+seat
    if(partial&&!existsSync(join(dir,name+'.json')))return {setup,completed}
    const row=get(dir,name)
    eq([row.i,row.seat,row.chain,row.proof],[map.i,seat,chain,digest(get(dir,'proof')[seat])])
    chain=digest(row);completed.push(row)
  }
  if(!partial||existsSync(join(root,'summary.json'))){
    eq(get(root,'rows'),completed)
    eq(get(root,'summary'),{key,chain,hash:digest(completed),stats:summarize(completed)})
  }
  return {setup,completed}
}
export function readTrial(key,map,row,arm,ref,proof){
  const t=row[arm],seat=row.seat,d=ref.one.data
  const item=t.reused?ref:verified(join(root,String(map.i)),key,map,seat,arm)
  const {one,receipt,link}=item
  eq([link,receipt.hash,receipt.repairs,one.data.repairs,one.data.combat,terminal(one.data,seat)],
    [t.link,t.y.hash,0,[],d.combat,t.y])
  eq(difference(one.data.trace,d.trace),t.diff)
  for(const {offset,start,mark} of proof.marks){
    const [k,r,a]=d.trace[offset]
    eq([k,r,a,mark.arm],[seat,mark.round,mark.proposal,arm])
    eq([windowOpen(r),boundary(a),start.offset<=offset],[true,true,true])
    eq(d.trace.slice(start.offset,offset).every(([k,n,a])=>k===seat&&n===r&&!boundary(a)),true)
    eq([start.offset===0||d.trace[start.offset-1][0]!==seat||d.trace[start.offset-1][1]!==r,
      mark.reason==='redirect'],[true,!!mark.choice])
  }
  if(!proof.cut){
    eq([one.data.trace,t.orders,t.diff],[d.trace,0,null])
  }else{
    const {offset,mark,prefix}=proof.cut
    eq([t.reused,t.diff.offset,digest(one.data.trace.slice(0,offset)),one.observations],
      [false,offset,prefix,[{offset,value:mark}]])
    const {id,target,x,y,attack}=mark.choice
    eq(one.data.trace[offset],[seat,mark.round,{kind:'move',id,x,y,z:0}])
    if(t.orders===2)eq(one.data.trace[offset+1],[seat,mark.round,{kind:'attack',id,target,attack}])
    eq(one.orders[seat].length,t.orders)
    for(const e of one.orders[seat])eq(one.data.trace[e.offset],[seat,e.round,e.action])
  }
  return item
}
function category(b,t){
  if(!b.win)return t.win?'saved':'notRecovered'
  if(!t.win)return 'lost'
  return improves(b,t)?'polish':improves(t,b)?'worse':
    t.rounds===b.rounds&&t.losses===b.losses?'equal':'tradeoff'
}
export function describe(list){
  const count=f=>list.filter(f).length
  const all=list.flatMap(t=>t.marks),hits=list.filter(t=>t.launch)
  const focused=all.filter(t=>t.reason==='lord')
  const uncertain=list.filter(t=>t.entry==='unseen'),visible=list.filter(t=>t.entry==='visible')
  const same=hits.filter(t=>t.samePair)
  const compare=rows=>({n:rows.length,base:rows.filter(t=>t.base.win).length,
    early:rows.filter(t=>t.early.win).length,late:rows.filter(t=>t.y.win).length,
    restored:rows.filter(t=>t.base.win&&!t.early.win&&t.y.win).length,
    forgone:rows.filter(t=>!t.base.win&&t.early.win&&!t.y.win).length})
  const freq=(rows,k)=>Object.fromEntries([...Map.groupBy(rows,t=>t[k])].map(([id,g])=>[id,g.length]))
  return {n:list.length,opportunities:all.length,reason:freq(all,'reason'),lordAtFirstShot:focused.length,
    revealed:focused.filter(t=>!t.initial).length,launched:hits.length,
    atAttack:hits.filter(t=>t.launch.proposal.kind==='attack').length,
    afterPrep:hits.filter(t=>t.launch.deferred>0).length,
    atEnd:hits.filter(t=>t.launch.proposal.kind==='end').length,
    protectedLord:count(t=>t.marks.some(m=>m.reason==='lord')),
    time:freq(list,'entry'),unseen:compare(uncertain),visible:compare(visible),samePair:compare(same),
    all:compare(list),classes:freq(list,'outcome'),
    distinctFromEarly:count(t=>t.y.hash!==t.early.hash),
    newActions:count(t=>t.newPath),newWins:count(t=>t.newPath&&t.y.win),
    beyond:count(t=>t.dominates),neverWon:count(t=>!t.priorWin&&t.y.win)}
}
export function audit(verify=false){
  const {setup:{jobs,key,rows:old},completed}=load(),records=[]
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const pages=new Map()
    for(const [j,{map,group,j:task}] of jobs.entries()){
      const ref=artifact(group,task,'base'),dir=join(root,String(map.i))
      eq(check(M,map,ref.one,null),ref.receipt)
      const proof=get(dir,'proof')
      eq(digest(locate(M,mask,map,ref)),digest(proof))
      if(!pages.has(group.grid)){
        const prior=get(group.dir,'rows'),stamp=get(grid,'batch-'+group.plan.index)
        eq([stamp.grid,stamp.hash],[group.grid,digest(prior)])
        pages.set(group.grid,prior)
      }
      for(const seat of map.seats){
        const row=completed[2*j+seat],before=old.find(t=>t.i===row.i&&t.seat===seat)
        const archive=pages.get(group.grid).find(t=>t.i===row.i&&t.seat===seat)
        eq([row.base,row.source,archive.results.base,archive.links.base],
          [terminal(ref.one.data,seat),ref.link,row.base,ref.link])
        const prior=[...Object.values(archive.results),...Object.values(row.early)]
        const wins=prior.filter(t=>t.win)
        for(const arm of arms){
          const branch=proof[seat][arm],t=row[arm],early=row.early[arm],y=t.y
          eq(early,before[arm].y)
          const item=readTrial(key,map,row,arm,ref,branch)
          if(!t.reused)eq(check(M,map,item.one,seat),item.receipt)
          const marks=branch.marks.map(({offset,start,mark})=>({offset,r:mark.round,initial:start.visible,
            visible:mark.visible,reason:mark.reason,proposal:mark.proposal,deferred:offset-start.offset}))
          const priorLaunch=before[arm].launch
          const opening=marks.find(t=>t.r===priorLaunch?.round)
          const entry=!priorLaunch?'noEarlyAttack':!opening?'alreadyChanged':opening.initial?'visible':'unseen'
          const launch=branch.cut?marks.at(-1):null
          if(branch.cut)eq(launch.reason,'redirect')
          const newPath=!prior.some(q=>q.hash===y.hash)
          const choice=branch.cut?.mark.choice
          const samePair=!!choice&&launch.proposal.id===choice.id&&launch.proposal.target===choice.target
          records.push({i:row.i,seat,arm,limited:before.limited,base:row.base,early,y,link:t.link,reused:t.reused,
            outcome:category(row.base,y),old:category(row.base,early),entry,marks,launch,newPath,samePair,
            priorWin:wins.length>0,dominates:!!(newPath&&wins.length&&wins.every(b=>improves(b,y)))})
        }
      }
    }
    const ids=rs=>new Set(rs.map(t=>t.i+'/'+t.seat)).size
    const distinct=[...new Map(records.filter(t=>t.newPath).map(t=>[t.i+'/'+t.seat+'/'+t.y.hash,t])).values()]
    const stats={...Object.fromEntries(arms.map(a=>[a,describe(records.filter(t=>t.arm===a))])),
      unique:distinct.length,uniqueWins:distinct.filter(t=>t.y.win).length,
      solved:ids(distinct.filter(t=>!t.priorWin&&t.y.win)),dominates:ids(distinct.filter(t=>t.dominates))}
    const summary={revision,key,source:digest(get(root,'summary')),records:digest(records),stats}
    save(output,'records',records,verify);save(output,'summary',summary,verify)
    console.log(output,digest(summary),JSON.stringify(stats))
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const cmd=process.argv[2]
  assert.ok(['--run','--verify','--status'].includes(cmd))
  if(cmd==='--status')console.log(JSON.stringify(summarize(load(true).completed)))
  else audit(cmd==='--verify')
}
