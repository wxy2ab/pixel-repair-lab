// Outcome audit of pre-registered paired training seats. No games are run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home as previous,setup} from './mistvale-evolution-tideline-base.mjs'
import {ref} from './mistvale-evolution-inlet-panel.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {plans as burst} from './mistvale-evolution-inlet-burst.mjs'
import {plans as contest} from './mistvale-evolution-inlet-duel.mjs'

export const home=join(previous,'../inlet-duel-review')
const phases=[
  {first:151,last:168,burst:'fdf4fa284db11aca398888587e01aeafa7a0b38ef6673306b4e23a66684ddec6',
    contest:'dd0181e1f9c0eda0ad424317640557424f31cf1cefd15ab4b5098f997a73f2f5'},
  {first:169,last:180,burst:'a7ab4c971a17e555d4cacdb9c20dc3b7f064402f08d7ecfd38c8159a17396e92',
    contest:'18e99d724b3ed8ef085216f3fcb3d34e20b965a3ed97e4fce7afc9c3c2d6cf1e'}
]
const revision=version([...sources('mistvale-evolution-inlet-duel-review.mjs')])
const policies={burst,contest}
const names=Object.keys({...burst,...contest}),arms=['base',...names],moves=names.slice(1)
const group=a=>a==='base'||a==='prior'?a:Object.hasOwn(burst,a)?'burst':'contest'
const id=r=>r.i+'/'+r.seat
const stage=t=>t.first+'–'+t.last
const count=(xs,f)=>xs.filter(f).length
const hashCount=rs=>new Set(rs.map(r=>r.hash)).size
const asObject=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))

function archive(dir,key,map,seat,arm,link,combat){
  const item=verified(dir,key,map,seat,arm)
  const d=item.one.data
  assert.deepEqual([item.link,d.combat,d.hash,d.repairs,d.trace[0][0]],[link,combat,item.receipt.hash,[],0])
  return item.one
}
function controls(){
  const dir=join(previous,'base',ref)
  const plan=get(dir,'plan'),all=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),setup(plan.maps,'search').key,summary.key,digest(all)],[ref,ref,ref,summary.hash])
  const maps=plan.maps.filter(m=>m.index>=151&&m.index<=180&&m.players===2&&
    m.config.victory==='leaders'&&!m.config.townLimits?.actions)
  assert.deepEqual([maps.length,new Set(maps.map(t=>t.i)).size,new Set(maps.map(t=>t.terrain)).size],[60,60,60])
  const byId=new Map(all.map(r=>[r.i,r]))
  for(let index=151;index<=180;index++)assert.equal(count(maps,m=>m.index===index),2)
  for(const m of maps){
    assert.deepEqual(m.seats,[0,1])
    const row=byId.get(m.i),g=archive(dir,ref,m,null,'base',row.link,row.combat)
    assert.deepEqual(m.seats.map(s=>terminal(g.data,s)),row.results)
  }
  return {maps,byId,hash:summary.hash}
}
function source(p,name,control){
  const key=p[name],dir=join(previous,'compare',key),plan=get(dir,'plan')
  const maps=control.maps.filter(m=>m.index>=p.first&&m.index<=p.last)
  const program='mistvale-evolution-inlet-'+name+'.mjs'
  const expected={revision:version([...sources(program)]),engine:environment(),opponent:setup(maps).plan.opponent,
    ref,split:'search',maps,options:policies[name],parameters:incumbent()}
  assert.deepEqual([digest(plan),digest(expected)],[key,key])
  const rows=get(dir,'rows'),games=get(dir,'games'),summary=get(dir,'summary')
  assert.deepEqual([summary.key,summary.hash,summary.links],[key,digest(rows),digest(games)])
  let j=0,k=0
  for(const m of maps)for(const seat of m.seats){
    const {i,index,config:{fog,richness}}=m,base=control.byId.get(i),links={base:base.link},results={base:base.results[seat]}
    for(const arm of Object.keys(plan.options)){
      const job=games[k++]
      const one=archive(dir,key,m,seat,arm,job.link,base.combat)
      const result=terminal(one.data,seat)
      assert.deepEqual(job,{i,seat,arm,link:job.link,combat:base.combat,result,interventions:one.orders[seat].length})
      assert.ok(job.interventions||result.hash===results.base.hash)
      results[arm]=result
      links[arm]=job.link
    }
    assert.deepEqual(rows[j++],{i,index,players:2,seat,fog,richness,mode:'leaders-open',links,results})
  }
  assert.deepEqual([j,k],[rows.length,games.length])
  return {rows,proof:{key,hash:summary.hash,links:summary.links,games:k}}
}

export function merge(left,right){
  assert.equal(left.length,right.length)
  const second=new Map(right.map(r=>[id(r),r]))
  assert.equal(second.size,right.length)
  return left.map(r=>{
    const peer=second.get(id(r))
    assert.ok(peer&&second.delete(id(r)))
    const baseline=({links,results,...meta})=>({...meta,baseLink:links.base,base:results.base,prior:results.prior})
    assert.deepEqual(baseline(r),baseline(peer),'Different paired baseline '+id(r))
    const results={...r.results,...peer.results}
    assert.deepEqual(Object.keys(results),arms)
    const traces=new Map()
    for(const x of Object.values(results)){
      if(traces.has(x.hash))assert.deepEqual(traces.get(x.hash),x)
      traces.set(x.hash,x)
    }
    return {...r,results,links:{...peer.links,...r.links,contestPrior:peer.links.prior}}
  })
}

export function tally(rows){
  const any=(r,keys)=>keys.some(a=>r.results[a].win)
  const wins=(r,a)=>r.results[a].win,others=a=>arms.filter(k=>k!==a)
  const allWin=r=>any(r,arms)
  const pct=n=>Math.round(n*10000/rows.length)/100
  const groups=asObject(arms,a=>{
    const n=count(rows,t=>wins(t,a))
    const lost=count(rows,t=>wins(t,'prior')&&!wins(t,a))
    const rescue=count(rows,t=>!wins(t,'prior')&&wins(t,a))
    assert.equal(n,count(rows,t=>wins(t,'prior'))+rescue-lost)
    return {wins:n,defeats:count(rows,t=>!wins(t,a)&&!t.results[a].timeout),
      timeout:count(rows,t=>t.results[a].timeout),rate:pct(n),rescue,lost,net:rescue-lost,
      sole:count(rows,t=>wins(t,a)&&!any(t,others(a))),
      soleWithoutBase:a==='base'?null:count(rows,t=>wins(t,a)&&!any(t,names.filter(k=>k!==a))),
      samePrior:count(rows,t=>t.results[a].hash===t.results.prior.hash)}
  })
  const notWon=r=>!r.results.prior.win
  const winsBy=(r,k)=>any(r,moves.filter(a=>group(a)===k))
  const missing=rows.filter(t=>!allWin(t))
  return {maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,arms:groups,
    solved:rows.length-missing.length,unresolved:missing.map(id),
    noBase:count(rows,t=>!any(t,names)),rescuedByMoves:count(rows,t=>notWon(t)&&any(t,moves)),
    onlyBurst:count(rows,t=>notWon(t)&&winsBy(t,'burst')&&!winsBy(t,'contest')),
    onlyContest:count(rows,t=>notWon(t)&&winsBy(t,'contest')&&!winsBy(t,'burst')),
    both:count(rows,t=>notWon(t)&&winsBy(t,'contest')&&winsBy(t,'burst')),
    onlyOneWinningTrace:count(rows,t=>hashCount(Object.values(t.results).filter(r=>r.win))===1),
    uniqueTraces:rows.reduce((n,t)=>n+hashCount(Object.values(t.results)),0)}
}

function tables(rows){
  const totals=[['\uFEFF训练批次','座次','策略组','走法','地图数','席数','胜','负','超时','胜率%','较prior救回','较prior丢失','净胜变化','十路独赢','不计base独赢','与prior相同轨迹']]
  const coverage=[['\uFEFF训练批次','座次','席数','十路至少一胜','十路未解','不计base未解','较prior八路救回','仅burst救回','仅contest救回','两组均救回','仅一条获胜轨迹','同席去重后轨迹','未解图号和席号']]
  const cases=[['\uFEFF训练批次','批次','图号','席号','座次','雾型','丰度','策略组','走法','胜','超时','胜者','结束回合','损兵','总动作','较prior救回','较prior丢失','十路独赢','不计base独赢','十路未解','同席去重后轨迹','轨迹哈希','prior轨迹哈希','base轨迹哈希','归档链接哈希','contest原策略归档链接哈希']]
  const result={}
  for(const label of [...phases.map(stage),'合计']){
    const part=label==='合计'?rows:rows.filter(t=>t.stage===label)
    for(const seat of [null,0,1]){
      const subset=seat===null?part:part.filter(r=>r.seat===seat)
      const g=tally(subset),pos=seat===null?'全部':seat?'后手':'先手'
      const prefix=[label,pos]
      for(const [a,b] of Object.entries(g.arms))totals.push([...prefix,group(a),a,g.maps,g.seats,b.wins,b.defeats,b.timeout,b.rate,b.rescue,b.lost,b.net,b.sole,b.soleWithoutBase,b.samePrior])
      coverage.push([...prefix,g.seats,g.solved,g.unresolved.length,g.noBase,g.rescuedByMoves,g.onlyBurst,g.onlyContest,g.both,g.onlyOneWinningTrace,g.uniqueTraces,g.unresolved.join(' ')])
      if(seat===null)result[label]=g
    }
  }
  for(const t of rows){
    const {results:r,links}=t,winners=arms.filter(a=>r[a].win),n=hashCount(Object.values(r))
    for(const a of arms){
      const q=r[a]
      cases.push([t.stage,t.index,t.i,t.seat,t.seat?'后手':'先手',t.fog,t.richness,group(a),a,+q.win,+q.timeout,q.winner,q.rounds,q.losses,q.actions,
        +(!r.prior.win&&q.win),+(r.prior.win&&!q.win),+(q.win&&winners.length===1),a==='base'?null:+(q.win&&winners.filter(k=>k!=='base').length===1),
        +!winners.length,n,q.hash,r.prior.hash,r.base.hash,links[a],a==='prior'?links.contestPrior:''])
    }
  }
  return {result,files:{totals,coverage,cases}}
}
export function review(verify=false){
  const base=controls(),all=[],inputs=[]
  for(const p of phases){
    const l=source(p,'burst',base),r=source(p,'contest',base)
    const rows=merge(l.rows,r.rows)
    inputs.push({first:p.first,last:p.last,burst:l.proof,contest:r.proof})
    all.push(...rows.map(row=>({...row,stage:stage(p)})))
  }
  assert.equal(new Set(all.map(id)).size,120)
  const {result,files}=tables(all)
  const plan={revision,split:'search',ref,base:base.hash,inputs,arms,paired:digest(all)}
  const key=digest(plan),dir=join(home,key),closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const csv=asObject(Object.keys(files),name=>table(dir,name,files[name],closed))
  const summary={key,csv,baseGames:base.maps.length,pairedSeats:all.length,comparisonGames:inputs.reduce((n,x)=>n+x.burst.games+x.contest.games,0),result}
  write(dir,'summary',summary,closed)
  console.log(dir,JSON.stringify(Object.values(result).map(g=>[g.seats,g.solved,g.unresolved.length])))
  return {dir,summary}
}
if(import.meta.main)review(process.argv.includes('--verify'))
