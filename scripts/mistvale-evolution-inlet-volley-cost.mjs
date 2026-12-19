// Replay cost accounting for frozen Inlet volley attempts. Read-only:
// only archived commands advance the engine, including original attacks.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {partner,choice} from './mistvale-evolution-inlet-exchange.mjs'
import {root} from './mistvale-evolution-inlet-retry.mjs'

const home=join(root,'../inlet-volley-cost'),key='5a45003760d9bbb516e399d9a5fa08346aea93efaebb030ec630aab9e0062376'
const dir=join(root,'../inlet-volley',key)
const keys=['wood','stone','metal','gem','crystal']
const modes=['force','pair','aim','forge']
const count=(xs,f)=>xs.filter(f).length
const sum=(xs,f)=>xs.reduce((n,t)=>n+f(t),0)
const find=(s,id)=>s.units.find(u=>u.id===id)
const identity=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const tag=a=>[a.kind,a.op,a.type,a.item].filter(Boolean).join('/')
function money(M,s){
  const stock=identity(keys,k=>M.ecoStock(s,0)[k]),gold=s.gold[0],funds=M.v11Orders.funds(s)
  const price=identity(keys,k=>M.economy.prices(s,k).sell)
  assert.equal(gold+sum(keys,k=>stock[k]*price[k]),funds)
  return {gold,funds,stock,price,bag:{...s.bag}}
}
function isAlly(u,a){return u.id!==a.id&&!u.side&&u.type!=='leader'&&u.hp>0}
function checkPartner(P,s,a,score,usage){
  const shooter=find(s,a.id),target=find(s,a.target),field=publicField(P,s)
  const allies=[]
  for(const u of s.units.filter(u=>isAlly(u,a))){
    const near=Math.min(P.distance(shooter,u),P.distance(target,u))
    const reason=u.acted?'acted':u.guard?'guard':u.z?'layer':u.transport?'transport':!u.mp?'spent':near>u.mp+3?'far':'inspect'
    const row={id:u.id,type:u.type,mp:u.mp,toShooter:P.distance(shooter,u),toTarget:P.distance(target,u),acted:!!u.acted,guard:!!u.guard,near,reason,
      moves:count(usage,t=>t.kind==='move'&&t.id===u.id),refills:count(usage,t=>t.gains?.includes(u.id)),
      options:0,safe:0,reach:0,scored:0,best:null,gain:null}
    allies.push(row)
    if(reason!=='inspect')continue
    for(const p of P.moves(s,u.id,false)){
      row.options++
      if(!p.cost||p.z||p.cost>u.mp||!field.safe(p)||!p.path.every(field.safe)||P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
      row.safe++
      if(P.distance(p,shooter)>2&&P.distance(p,target)>1)continue
      row.reach++
      const board={...s,units:s.units.map(z=>z.id===u.id?{...u,x:p.x,y:p.y}:z)}
      const expected=choice(P,board,a)
      if(!Number.isFinite(expected))continue
      row.scored++
      const value=expected-.1*p.cost
      if(row.best===null||value>row.best){
        row.best=value
        row.gain=value-score
      }
    }
  }
  const selected=partner(P,s,a,score)
  assert.equal(!!selected,allies.some(t=>t.best!==null&&t.best>score+.25))
  const ready=allies.filter(t=>['far','inspect'].includes(t.reason))
  const near=ready.filter(t=>t.reason==='inspect')
  const landings=sum(near,t=>t.reach),scored=sum(near,t=>t.scored)
  const cause=selected?'chosen':!allies.length?'none':!ready.length?'unready':!near.length?'far':
    !landings?'noLanding':!scored?'noPreview':'score'
  return {allies,ready:ready.length,near:near.length,landings,scored,cause,score,selected:selected??null}
}
function snapshot(P,mask,g,a,inspect,usage){
  const v=g.view()
  v.config.seed=0
  const read=live=>{
    const s=P.v4Visible(live),target=find(s,a.target),shooter=find(s,a.id),score=choice(P,s,a)
    assert.ok(Number.isFinite(score)&&target.type==='leader'&&target.side)
    return {...money(P,s),hp:target.hp,kind:shooter.type,score,
      probe:inspect?checkPartner(P,s,a,score,usage):null}
  }
  return mask.wrap(()=>({next:read}))(v).next(v)
}
function replay(M,P,mask,task,d,cut,commands,pair){
  const {map,seat,combat}=task,g=open(map.config)
  const end=cut+commands.length,[actor,round,a]=d.trace[end]
  assert.deepEqual([actor,a.kind],[seat,'attack'])
  const usage=[],changes=[],probes=[]
  let before,after
  try{
    assert.deepEqual([g.s.rng=g.s.rng>>>0,d.combat,digest(M.mapOf(g.view()).tiles)],[combat,combat,map.terrain])
    for(let i=0;i<=end;i++){
      const [who,r,act]=d.trace[i]
      assert.deepEqual([g.side,g.s.round,g.s.phase],[who,r,'playing'])
      const thisTurn=who===seat&&r===round&&i<cut
      const refill=thisTurn&&act.kind==='use'&&['tailwind','elixir','hourglass','skyhorn'].includes(act.item)
      const saved=refill?g.s.units.filter(u=>u.side===0).map(u=>[u.id,u.mp]):[]
      if(i>=cut){
        const j=i-cut
        const current=snapshot(P,mask,g,a,pair&&j<20,usage)
        if(!j)before=current
        if(current.probe)probes.push(current.probe)
        if(i<end){
          const c=commands[j]
          assert.deepEqual([c.action,c.before,c.round,c.offset,who],[act,current.score,r,i,seat])
          assert.equal(current.probe?.selected?.id??null,act.kind==='move'?act.id:null)
          changes.push({step:j+1,offset:i,action:act,category:tag(act),before:current.funds,cash:current.gold})
        }else{
          after=current
          if(current.probe)assert.equal(current.probe.selected,null)
        }
      }
      assert.ok(g.act(act))
      if(thisTurn&&(refill||act.kind==='move')){
        usage.push({offset:i,id:act.id,kind:act.kind,item:act.item??null,
          gains:saved.filter(([id,mp])=>(find(g.s,id)?.mp??0)>mp).map(([id])=>id)})
      }
    }
    assert.equal(before.hp,after.hp)
    const left=find(g.s,a.target)?.hp??0
    return {before,after,left,removed:left<=0,changes,usage,probes,round,attack:a}
  }finally{g.dispose()}
}
function load(source,map,seat,k,arm,link,result){
  const {one,receipt,link:l}=verified(source,k,map,seat,arm)
  assert.deepEqual([l,terminal(one.data,seat),one.data.hash,one.data.repairs],[link,result,receipt.hash,[]])
  return one
}
function run(){
  const plan=get(dir,'plan'),rows=get(dir,'rows'),info=get(dir,'summary')
  assert.deepEqual([digest(plan),info.key,info.hash,plan.split,plan.engine],[key,key,digest(rows),'search',environment()])
  assert.deepEqual([rows.length,info.games],[11,132])
  assert.equal(plan.revision,version([...sources('mistvale-evolution-inlet-volley.mjs')]))
  const M=native(),undo=installKnownForts(M),mask=observer(M),P=masked(visible(M)),items=[],pairs=[]
  try{
    for(const [j,t] of rows.entries()){
      const task=plan.tasks[j],{map,seat,menu}=task
      assert.deepEqual([map.i,seat,menu.length],[t.i,t.seat,t.paid.length])
      let origin,previous,forceTrace
      for(const [n,a] of t.paid.entries()){
        const {old,cut,prefix,q}=menu[n],mode=modes[n%4]
        assert.deepEqual([a.q,mode,a.cut,a.prior,a.prefix,a.key],[q,q.mode,cut,old.link,prefix,key])
        if(n%4===0){
          const prev=load(join(root,old.key),map,seat,old.key,old.arm,old.link,old.result)
          previous=prev.data.trace
          assert.equal(digest(previous.slice(0,cut)),prefix)
          origin=replay(M,P,mask,task,prev.data,cut,[],false)
          const event=old.report.own[q.shots-1]
          assert.deepEqual([origin.left,origin.removed,origin.before.hp,cut],[event.left,event.removed,event.hp,event.offset])
        }
        const one=load(dir,map,seat,key,a.arm,a.link,a.result)
        const commands=one.orders[seat].filter(t=>t.stage==='command/exchange')
        assert.deepEqual(commands,a.interventions)
        const end=cut+commands.length
        assert.deepEqual(one.data.trace.slice(0,cut),previous.slice(0,cut))
        assert.deepEqual(one.data.trace[end],previous[cut])
        const recorded=replay(M,P,mask,task,one.data,cut,commands,mode==='pair')
        const {before,after,attack,round,left,removed,changes,probes,usage}=recorded
        const event=a.report.own[q.shots-1]
        assert.deepEqual([left,removed,before.hp,end],[event.left,event.removed,event.hp,event.offset])
        assert.deepEqual({...before,probe:null},origin.before)
        const row={index:t.index,i:t.i,seat,players:t.players,arm:a.arm,mode,group:pairs.length+(mode==='force'||mode==='pair'?1:0),
          round,cut,end,shots:q.shots,attack,prefix,prior:old.link,link:a.link,priorTrace:old.result.hash,
          hash:a.result.hash,changed:a.changed,duplicate:a.duplicate,win:a.result.win,
          before:{...before,probe:null},after:{...after,probe:null},cost:before.funds-after.funds,cash:before.gold-after.gold,
          changes,originalLeft:origin.left,left,extra:origin.left-left,newKill:removed&&!origin.removed,
          move:commands.some(t=>t.action.kind==='move'),usage,probes}
        if(mode==='force')forceTrace=one.data.trace
        if(mode==='pair'){
          const force=items.at(-1)
          assert.deepEqual([force.cut,force.prior,force.attack,force.prefix],[cut,old.link,attack,prefix])
          const same=force.hash===row.hash
          if(same)assert.deepEqual(forceTrace,one.data.trace)
          if(same)assert.deepEqual([force.changes,force.after,force.left],[changes,row.after,left])
          pairs.push({row,same,force:force.arm,forceHash:force.hash})
        }
        items.push(row)
      }
    }
  }finally{mask.close();undo()}
  assert.deepEqual([items.length,pairs.length,count(items,t=>t.changed),count(items,t=>t.changes.length),count(items,t=>!t.duplicate)],
    [132,33,info.changed,info.events,info.distinct])
  return {items,pairs,hash:info.hash}
}
const revision=version([...sources('mistvale-evolution-inlet-volley-cost.mjs'),'mistvale-evolution-inlet-volley.mjs'])
const histogram=(xs,f)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([k,v])=>[k,v.length]))
const combine=obj=>Object.entries(obj).map(([k,v])=>k+'×'+v).join(' ')
const mean=(xs,f)=>xs.length?Math.round(sum(xs,f)/xs.length*100)/100:null
const kind=t=>t.usage.filter(u=>u.item)
const use=(t,item)=>count(kind(t),u=>u.item===item)
const costInfo=rows=>{
  const act=rows.filter(t=>t.changes.length),changed=rows.filter(t=>t.changed),spent=rows.filter(t=>t.cost>0)
  return {trials:rows.length,active:act.length,changed:changed.length,newTraces:count(rows,t=>!t.duplicate),
    moves:count(rows,t=>t.move),actions:sum(rows,t=>t.changes.length),atLimit:count(rows,t=>t.changes.length===20),
    categories:histogram(rows.flatMap(t=>t.changes),c=>c.category),spent:spent.length,
    cash:sum(rows,t=>t.cash),cost:sum(rows,t=>t.cost),meanActiveCost:mean(act,t=>t.cost),
    resources:identity(keys,k=>sum(rows,t=>t.before.stock[k]-t.after.stock[k])),
    improved:count(rows,t=>t.extra>0),worse:count(rows,t=>t.extra<0),same:count(rows,t=>!t.extra),
    sameActive:count(act,t=>!t.extra),extra:sum(rows,t=>t.extra),newKills:count(rows,t=>t.newKill),wins:count(rows,t=>t.win)}
}
function summarize({pairs,items}){
  const initial=pairs.map(t=>t.row.probes[0]),all=pairs.flatMap(t=>t.row.probes)
  const options=pairs.map(t=>t.row)
  const causes=g=>({n:g.length,reason:histogram(g,v=>v.cause),allyCounts:histogram(g,x=>x.allies.length),
    allyReasons:histogram(g.flatMap(x=>x.allies),a=>a.reason),anyReady:count(g,x=>x.ready),near:count(g,x=>x.near),
    support:count(g,x=>x.landings),scored:count(g,x=>x.scored),refilled:count(g,x=>x.allies.some(a=>a.refills)),
    noMove:count(g,x=>!x.allies.some(a=>a.moves))})
  return {all:costInfo(items),byMode:identity(modes,k=>costInfo(items.filter(t=>t.mode===k))),
    distinct:costInfo(items.filter(t=>!t.duplicate)),matching:count(pairs,t=>t.same),initial:causes(initial),checks:causes(all),
    spentAtCut:histogram(options,t=>t.before.funds===0?'empty':t.before.funds<10?'underTen':'other'),
    refill:{usage:histogram(options.flatMap(kind),u=>u.item),tailwind:histogram(options,t=>use(t,'tailwind')),
      elixir:histogram(options,t=>use(t,'elixir')),otherGains:histogram(initial,x=>sum(x.allies,a=>a.refills)),
      shooterGains:histogram(options,t=>count(kind(t),u=>u.gains.includes(t.attack.id))),
      movementByOthers:histogram(initial,x=>sum(x.allies,a=>a.moves))}}
}
function tables({pairs,items}){
  const common=['批次','图号','席号','组号','尝试','策略','回合','原出手偏移','调整后偏移','出手序号','攻击者','兵类','目标','攻击编号']
  const resources=['木','石','金属','宝石','水晶']
  const cost=[['\uFEFF'+common[0],...common.slice(1),'指令数','类别与次数','调动搭档','真金前','真金后','真金净耗','可变现资金前','可变现资金后','资金净耗',
    ...resources.flatMap(k=>[k+'前',k+'后',k+'净耗']), '各资源卖价前','各资源卖价后','背包前','背包后','攻击评分前','攻击评分后',
    '敌将出手前HP','原残血','调整后残血','多削HP','新增击杀','终局胜','轨迹变更','此前已见','共同前缀哈希','原局轨迹哈希','本局轨迹哈希','归档链接哈希']]
  const commands=[['\uFEFF批次','图号','席号','组号','尝试','策略','步次','动作偏移','类别','数量','对象ID','真金前','真金后','资金前','资金后','资金净耗']]
  const duo=[['\uFEFF批次','图号','席号','组号','force','pair','回合','出手偏移','攻击者','目标','完整轨迹相同','调动搭档','起点未调动原因','检查次数','检查原因分布',
    '其他存活兵数','可移动数','距离预筛通过数','可支援落点数','有评分落点数','本回合风行香','疾风露','hourglass','云海号角','攻击者实际补移次数','其他兵实际补移次数','其他兵移动次数',
    '实际补移事件道具和受益单位','force轨迹哈希','pair轨迹哈希']]
  const helpers=[['\uFEFF批次','图号','席号','组号','尝试','攻击者','目标','其他兵','兵类','剩余移动','已行动','守卫','到攻击者距离','到敌将距离','最近距离','筛选','本回合已移动次数','本回合实际补移次数',
    '候选路径','安全路径','可支援落点','可评估落点','最高净增益','最小净增益门槛']]
  for(const t of items){
    const {before:b,after:a,attack:x}=t,line=[t.index,t.i,t.seat,t.group,t.arm,t.mode]
    cost.push([...line,t.round,t.cut,t.end,t.shots,x.id,b.kind,x.target,x.attack,t.changes.length,combine(histogram(t.changes,v=>v.category)),+t.move,
      b.gold,a.gold,t.cash,b.funds,a.funds,t.cost,...keys.flatMap(k=>[b.stock[k],a.stock[k],b.stock[k]-a.stock[k]]),combine(b.price),combine(a.price),combine(b.bag),combine(a.bag),
      b.score,a.score,b.hp,t.originalLeft,t.left,t.extra,+t.newKill,+t.win,+t.changed,+t.duplicate,t.prefix,t.priorTrace,t.hash,t.link])
    for(const [j,c] of t.changes.entries()){
      const next=t.changes[j+1],funds=next?.before??a.funds
      commands.push([...line,c.step,c.offset,c.category,c.action.amount??1,c.action.id,c.cash,next?.cash??a.gold,c.before,funds,c.before-funds])
    }
  }
  for(const {row:t,force,forceHash,same} of pairs){
    const start=t.probes[0],a=start.allies,top=[t.index,t.i,t.seat,t.group]
    duo.push([...top,force,t.arm,t.round,t.cut,t.attack.id,t.attack.target,+same,+t.move,start.cause,t.probes.length,
      combine(histogram(t.probes,x=>x.cause)),a.length,start.ready,start.near,start.landings,start.scored,
      ...['tailwind','elixir','hourglass','skyhorn'].map(k=>use(t,k)),count(kind(t),u=>u.gains.includes(t.attack.id)),sum(a,u=>u.refills),sum(a,u=>u.moves),
      kind(t).map(u=>u.item+'@'+u.offset+'['+u.gains.join('/')+']').join(' '),forceHash,t.hash])
    for(const r of a)helpers.push([...top,t.arm,t.attack.id,t.attack.target,r.id,r.type,r.mp,+r.acted,+r.guard,r.toShooter,r.toTarget,r.near,r.reason,r.moves,r.refills,r.options,r.safe,r.reach,r.scored,r.gain,.25])
  }
  return {cost,commands,duo,helpers}
}
export function audit(verify=false){
  const data=run(),plan={revision,source:key,raw:data.hash,hash:digest(data.items),pairs:digest(data.pairs.map(({row,...p})=>p))}
  const stamp=digest(plan),out=join(home,stamp),closed=verify||existsSync(join(out,'summary.json'))
  const files=tables(data)
  write(out,'plan',plan,closed)
  const csv=identity(Object.keys(files),k=>table(out,k,files[k],closed))
  const summary={stamp,csv,...summarize(data)}
  write(out,'rows',data.items,closed)
  write(out,'summary',summary,closed)
  console.log(out,JSON.stringify({all:summary.all,initial:summary.initial,refill:summary.refill}))
}
if(import.meta.main)audit(process.argv.includes('--verify'))
