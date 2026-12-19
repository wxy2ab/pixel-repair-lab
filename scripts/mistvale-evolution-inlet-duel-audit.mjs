// Read-only implementation audit of 120 paired training seats. Full command
// streams include all actors. A logged wrapper is not by itself a divergence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {home as previous} from './mistvale-evolution-tideline-base.mjs'
import {review,merge} from './mistvale-evolution-inlet-duel-review.mjs'

const home=join(previous,'../inlet-duel-audit')
const revision=version([...sources('mistvale-evolution-inlet-duel-audit.mjs')])
const parent='5f3e2d3933d123e98a4b1b9e6c88ec1ceef9ab6082764c17792348ffd354fa53'
const special={
  rapid:['stock','rendezvous','charge'],rider:['stock','rendezvous','charge'],
  band:['stock','rendezvous','wings'],short:['stock','rendezvous','charge'],
  shelter:['duel'],detour:['duel','mobile'],surprise:['duel','tideline'],covered:['duel','mobile','tideline']
}
const moves=Object.keys(special),arms=['base','prior',...moves]
const count=(rows,f)=>rows.filter(f).length
const pos=n=>n===null?'全部':n?'后手':'先手'
const combinations=arms.flatMap((l,i)=>arms.slice(i+1).map(r=>[l,r]))
const bins=values=>[...Map.groupBy(values,t=>t)].sort(([a],[b])=>a-b).map(([k,v])=>k+'×'+v.length).join(' ')
const own=(trace,seat)=>trace.some(([k,r])=>k===seat&&r>6)
function order(o){return o.stage.slice('command/'.length)}
function describe(a){
  return [a.kind,...Object.keys(a).filter(k=>k!=='kind').sort().map(k=>k+'='+(typeof a[k]==='object'?encodeURIComponent(JSON.stringify(a[k])):a[k]))].join(' ')
}
function load(dir,key,map,seat,arm,link,result){
  const {one,link:recorded}=verified(dir,key,map,seat,arm)
  const {data:d}=one
  assert.deepEqual([link,result.hash],[recorded,d.hash])
  const orders=seat===null?[]:one.orders[seat]
  for(const o of orders){
    assert.match(o.stage,/^command\//)
    assert.deepEqual(d.trace[o.offset],[seat,o.round,o.action])
  }
  assert.equal(new Set(orders.map(t=>t.offset)).size,orders.length)
  const steps=d.trace.map(e=>JSON.stringify(e))
  return {trace:d.trace,steps,orders,hash:d.hash,win:result.win}
}
export function first(a,b,seat){
  const n=Math.min(a.steps.length,b.steps.length)
  let j=0
  while(j<n&&a.steps[j]===b.steps[j])j++
  if(j===n){
    assert.equal(a.steps.length,b.steps.length,'Unexpected strict prefix')
    assert.equal(a.hash,b.hash)
    assert.equal(a.win,b.win)
    return null
  }
  assert.notEqual(a.hash,b.hash)
  const [k,round,l]=a.trace[j],[h,r,t]=b.trace[j]
  assert.deepEqual([k,h,round],[seat,seat,r])
  const at=g=>g.orders.find(o=>o.offset===j)
  const tag=g=>at(g)?order(at(g)):'无记录'
  return {offset:j,round,left:describe(l),right:describe(t),lTag:tag(a),rTag:tag(b)}
}

export function compareSwitch(a,b,seat,prior){
  const early=g=>g.trace.filter(([,r])=>r<=6),left=early(a)
  assert.deepEqual(left,early(b))
  const later=own(a.trace,seat)
  assert.equal(later,own(b.trace,seat))
  const fork=first(a,b,seat)
  if(fork)assert.ok(later&&fork.round>6)
  const tags=g=>g.orders.filter(t=>t.round>6).map(order)
  const one=tags(a),two=tags(b)
  assert.ok(!two.some(k=>special.short.includes(k)),'short continued beyond six')
  return {prefix:traceHash(left),length:left.length,later,fork,rapid:a.win,short:b.win,prior,
    rapidOrders:one.length,shortOrders:two.length,charge:one.includes('charge')}
}
export function switchStats(rows){
  const forks=rows.filter(t=>t.fork),later=rows.filter(t=>t.later)
  const n=f=>count(forks,f)
  return {seats:rows.length,earlyIdentical:rows.length,fullIdentical:rows.length-forks.length,
    noTurn:rows.length-later.length,available:later.length,unchanged:later.length-forks.length,
    unchangedSilent:count(later,r=>!r.fork&&!r.rapidOrders&&!r.shortOrders),
    different:forks.length,rounds:bins(forks.map(t=>t.fork.round)),
    bothOrders:n(t=>t.rapidOrders&&t.shortOrders),onlyRapidOrders:n(t=>t.rapidOrders&&!t.shortOrders),
    onlyShortOrders:n(t=>!t.rapidOrders&&t.shortOrders),neitherOrders:n(t=>!t.rapidOrders&&!t.shortOrders),
    charge:n(t=>t.charge),priorWins:n(t=>t.prior),rapidWins:n(t=>t.rapid),shortWins:n(t=>t.short),
    onlyRapid:n(t=>t.rapid&&!t.short),onlyShort:n(t=>!t.rapid&&t.short),both:n(t=>t.rapid&&t.short),
    neither:n(t=>!t.rapid&&!t.short),rapidRescues:n(t=>!t.prior&&t.rapid),shortRescues:n(t=>!t.prior&&t.short),
    commonRescues:n(t=>!t.prior&&t.rapid&&t.short),rapidLost:n(t=>t.prior&&!t.rapid),shortLost:n(t=>t.prior&&!t.short)}
}
function intervention(g,arm,seat,fog){
  const tags=g.orders.filter(t=>special[arm].includes(order(t)))
  const n=k=>count(tags,t=>order(t)===k)
  const stages=Object.fromEntries(special[arm].map(k=>[k,n(k)]))
  const hire=g.trace.some(([k,,a])=>k===seat&&a.kind==='hireHero'&&a.hero==='kiri')
  const hireOrder=tags.some(t=>t.action.kind==='hireHero'&&t.action.hero==='kiri')
  const mobile=['detour','covered'].includes(arm)&&fog!=='off'
  assert.ok(!n('mobile')||mobile)
  return {stages,issued:tags.length,first:tags[0]?.round,hire,hireOrder,mobile}
}
function fold(plan){
  const paired=[],out=[]
  for(const phase of plan.inputs){
    const group=k=>join(previous,'compare',phase[k].key)
    const rows=merge(get(group('burst'),'rows'),get(group('contest'),'rows'))
    const maps=get(group('burst'),'plan').maps
    for(const row of rows){
      const {index,i,seat,fog,links,results}=row
      const stage=phase.first+'–'+phase.last
      paired.push({...row,stage})
      const map=maps.find(t=>t.i===i),games={}
      games.base=load(join(previous,'base',plan.ref),plan.ref,map,null,'base',links.base,results.base)
      for(const arm of arms.slice(1)){
        const key=arm==='prior'||special[arm].includes('stock')?'burst':'contest'
        games[arm]=load(group(key),phase[key].key,map,seat,arm,links[arm],results[arm])
      }
      const pairs={}
      for(const [l,r] of combinations)pairs[l+'/'+r]=first(games[l],games[r],seat)
      const sw=compareSwitch(games.rapid,games.short,seat,results.prior.win)
      const paths={}
      for(const arm of moves){
        const g=games[arm],details=intervention(g,arm,seat,fog),diff=pairs['prior/'+arm]
        paths[arm]={...details,diff,sameBase:g.hash===games.base.hash,win:g.win,
          duplicate:moves.filter(a=>a!==arm&&games[a].hash===g.hash),
          firstTagged:!!diff&&special[arm].includes(diff.rTag)}
      }
      const hashes=Object.fromEntries(arms.map(a=>[a,games[a].hash]))
      out.push({stage,index,i,seat,fog,pairs,paths,sw,hashes})
    }
  }
  assert.deepEqual([digest(paired),out.length],[plan.paired,120])
  return out
}

function output(rows){
  const switches=[['\uFEFF批段','座次','席数','前六回合完全相同','整局相同','第六回合后本方无行动','本方有行动','有行动仍未分叉','其中两路均无后续干预','分叉席','分叉回合×席数','后续均干预','后续仅rapid干预','后续仅short干预','后续均无干预','rapid有charge','原策略胜','rapid胜','short胜','仅rapid胜','仅short胜','两者均胜','两者均未胜','rapid救回','short救回','共同救回','rapid丢胜','short丢胜']]
  const pairs=[['\uFEFF批段','座次','左路','右路','席数','整局相同','首次分歧回合×席数']]
  const methods=[['\uFEFF批段','座次','走法','席数','无专属干预','与prior整局相同','与base整局相同','与另七路至少一条整局相同','首次偏离prior回合×席数','首处分歧有专属干预','记录过各专属阶段的席数','雾中可用机动席','记录机动席','专属指令雇佣kiri席','全程雇佣kiri席']]
  const events=[['\uFEFF批段','批次','图号','席号','座次','雾型','走法','专属干预次数','首次干预回合','阶段×指令数','全程雇佣kiri','专属雇佣kiri','与prior相同','与base相同','重复走法','与prior相同前缀指令数','首次偏离prior回合','prior原动作','改后动作','原动作记录阶段','改后记录阶段','本路轨迹哈希','prior轨迹哈希']]
  const detail=[['\uFEFF批段','批次','图号','席号','座次','雾型','前六回合指令数','前六回合轨迹哈希','本方六回合后有行动','后续rapid干预次数','后续short干预次数','后续rapid发动charge','两路是否分叉','分叉前相同指令数','首次分叉回合','rapid动作','short动作','rapid记录阶段','short记录阶段','原策略胜','rapid胜','short胜','rapid轨迹哈希','short轨迹哈希']]
  const result=[]
  for(const stage of [...new Set(rows.map(t=>t.stage)),'合计'])for(const seat of [null,0,1]){
    const set=rows.filter(t=>(stage==='合计'||t.stage===stage)&&(seat===null||seat===t.seat))
    const line=[stage,pos(seat)],sw=switchStats(set.map(t=>t.sw))
    switches.push([...line,...Object.values(sw)])
    result.push({stage,seat,...sw})
    for(const [l,r] of combinations){
      const different=set.map(t=>t.pairs[l+'/'+r]).filter(Boolean)
      pairs.push([...line,l,r,set.length,set.length-different.length,bins(different.map(t=>t.round))])
    }
    for(const a of moves){
      const data=set.map(t=>t.paths[a]),n=f=>count(data,f)
      methods.push([...line,a,set.length,n(t=>!t.issued),n(t=>!t.diff),n(t=>t.sameBase),n(t=>t.duplicate.length),
        bins(data.filter(t=>t.diff).map(t=>t.diff.round)),n(t=>t.firstTagged),
        special[a].map(k=>k+'×'+n(t=>t.stages[k])).join(' '),n(t=>t.mobile),n(t=>t.stages.mobile),n(t=>t.hireOrder),n(t=>t.hire)])
    }
  }
  for(const {stage,index,i,seat,fog,paths,sw,hashes} of rows){
    const line=[stage,index,i,seat,pos(seat),fog],f=sw.fork
    detail.push([...line,sw.length,sw.prefix,+sw.later,sw.rapidOrders,sw.shortOrders,+sw.charge,+!!f,
      f?.offset,f?.round,f?.left,f?.right,f?.lTag,f?.rTag,+sw.prior,+sw.rapid,+sw.short,hashes.rapid,hashes.short])
    for(const [a,t] of Object.entries(paths)){
      const d=t.diff
      events.push([...line,a,t.issued,t.first,Object.entries(t.stages).map(([k,v])=>k+'×'+v).join(' '),
        +t.hire,+t.hireOrder,+!d,+t.sameBase,t.duplicate.join(' '),d?.offset,d?.round,d?.left,d?.right,d?.lTag,d?.rTag,hashes[a],hashes.prior])
    }
  }
  return {files:{switches,methods,pairs,events,detail},result}
}
export function audit(verify=false){
  const prior=review(true)
  assert.equal(prior.summary.key,parent)
  const source=get(prior.dir,'plan'),rows=fold(source)
  const {files,result}=output(rows)
  const plan={revision,parent,split:source.split,special,hash:digest(rows)}
  const key=digest(plan),dir=join(home,key),closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const csv=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,table(dir,k,v,closed)]))
  const summary={key,csv,rapidVsShort:result}
  write(dir,'summary',summary,closed)
  console.log(dir,JSON.stringify(result.find(r=>r.stage==='合计'&&r.seat===null)))
  return {dir,summary}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
