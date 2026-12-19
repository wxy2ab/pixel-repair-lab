// Read the two fixed training comparisons and their common native control.
// Reconstruct only the original public turn starts, without sampling new play.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
const key='1d6909d325f7e239ad8388ac909bdbfeb5cb0ee862389115cb34abca705e3aed'
const earlier='7f7e5efaaeff953693bd0fa1aef4c514d36afefe8aa958cd83a733869444084f'
const ref='8c3cb11a1c822c54cf141f36936b34decc29a3fb45cf6eedb85731d9d971d076'
const main=join(home,'compare',key),old=join(home,'compare',earlier),base=join(home,'base',ref)
const folder=join(home,'../tideline-fifth')
const arms=['base','guild','line']
const label={base:'原版',guild:'英雄优先',line:'兵团优先'}
const operations={buy:'买',sell:'卖',build:'建',upgrade:'升级',craft:'制造',train:'训练',capital:'主城',project:'工程'}
const types={gem:'宝石',stone:'石料',metal:'金属',crystal:'水晶',wood:'木材',hall:'英雄会馆',market:'市场',
  forge:'铁匠铺',sanctum:'圣所',mill:'伐木场',quarry:'采石场',academy:'学院'}
function load(dir,key){
  const plan=get(dir,'plan'),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([digest(plan),s.key,plan.split,s.hash],[key,key,'search',digest(rows)])
  if(dir!==base){
    assert.deepEqual([plan.ref,plan.maps.length,rows.length,s.links],[ref,18,54,digest(get(dir,'games'))])
    assert.deepEqual(plan.maps.flatMap(m=>m.seats.map(k=>[m.i,k])),rows.map(r=>[r.i,r.seat]))
  }
  return {plan,rows}
}
function compare(t,a){
  const {one,link,receipt}=verified(a==='base'?base:main,a==='base'?ref:key,t.map,a==='base'?null:t.seat,a)
  const {data:d}=one,r=t.results[a]
  assert.deepEqual([link,d.hash,receipt.hash,traceHash(d.trace),receipt.n,d.repairs],
    [t.links[a],r.hash,r.hash,r.hash,r.actions,[]])
  assert.deepEqual([d.result.winner,d.result.rounds,d.result.losses[t.seat],d.result.winner===t.seat],
    [r.winner,r.rounds,r.losses,r.win])
  return one
}
const tally=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,a])=>[k,a.length]))
const count=(xs,f)=>xs.filter(f).length
const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0)
const prefix=(x,y)=>{
  let n=0
  while(n<x.length&&n<y.length&&JSON.stringify(x[n])===JSON.stringify(y[n]))n++
  if(n===Math.min(x.length,y.length))assert.equal(x.length,y.length)
  return n
}
function entry(M,v){
  const b=situation(M,v)
  const cells=M.recruitCells(v)
  const map=M.mapOf(v),home=map.spawns.find(t=>t.type==='leader'&&!t.side)
  const slots=M.neighbors(home.x,home.y,home.z??0).filter(p=>map.tiles[p.y]?.[p.x]==='c')
  const blocking=slots.map(p=>v.units.find(u=>M.distance(u,p)===0))
  const allies=blocking.filter(u=>u&&!u.side),aside=b&&M.distance(home,b.lord)>0,full=M.atCapacity(v)
  const reason=!b?'无可动主将':b.direct?'敌军直接威胁':b.friends.length>=19?'友军已达19':
    cells.length?'可尝试':full?'兵力上限':aside?'主将离堡':'无招募空格'
  return {reason,cells:cells.length,cash:v.gold[0],friends:b?.friends.length,
    slots:slots.length,aside,full,home:[home.x,home.y].join(','),occupied:allies.length,
    movable:count(allies,u=>M.moves(v,u.id,false).length>0),
    nearby:count(allies,u=>M.moves(v,u.id,true).some(p=>M.distance(home,p)===2&&
      (!v.fog||M.explored(v,p)&&p.path.every(q=>M.explored(v,q))))),
    blockers:allies.map(u=>u.id+' '+M.stats(u).name.zh).join('；'),
    hall:M.economy.has(v,0,'hall'),lord:b&&[b.lord.x,b.lord.y].join(',')}
}
function examine(M,mask,map,one){
  const g=open(map.config),turns=map.seats.map(()=>[]),seen=new Set()
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,one.data.combat)
    assert.equal(digest(M.mapOf(g.s).tiles),map.terrain)
    for(const [i,[k,r,a]] of one.data.trace.entries()){
      if(r>12)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(r>=5&&!seen.has(k+'/'+r)){
        seen.add(k+'/'+r)
        const v=g.view()
        v.config.seed=0
        const value=mask.wrap(s=>({next:()=>entry(M,s)}))(v).next(v)
        turns[k].push({i,r,...value})
      }
      assert.ok(g.act(a))
      const prior=turns[k].at(-1)
      if(r>=5&&prior?.r===r&&!prior.cells&&!prior.reopened&&g.side===k&&g.s.phase==='playing'&&a.kind!=='end'){
        const v=g.view()
        v.config.seed=0
        const free=mask.wrap(s=>({next:()=>M.recruitCells(s).length}))(v).next(v)
        if(free)prior.reopened=i-prior.i+1
      }
    }
    return turns
  }finally{g.dispose()}
}
function describe(a){
  if(!a)return ''
  const u=a.id===undefined?'':'#'+a.id
  if(a.kind==='recruit')return '招兵 '+a.type+' ('+a.x+','+a.y+')'
  if(a.kind==='hireHero')return '雇佣 '+a.hero
  if(a.kind==='economy')return (operations[a.op]??a.op)+' '+(types[a.type]??a.type)+(a.amount?'×'+a.amount:'')+u
  if(a.kind==='move')return '移动'+u+'('+a.x+','+a.y+')'
  if(a.kind==='end')return '结束'
  return [a.kind+u,a.item,a.hero,a.order,a.type,a.skill,a.target===undefined?'':'→'+a.target].filter(Boolean).join(' ')
}
function commandType(a){
  return a.kind==='hireHero'?'雇佣':a.kind==='recruit'?'招兵':a.kind==='economy'?'经济':'其他'
}
const categories=xs=>['雇佣','招兵','经济'].map(t=>count(xs,a=>commandType(a)===t))
function record(t,a,o,base){
  const k=t.seat,d=o.data,x=d.trace,y=base.data.trace,n=prefix(x,y)
  const entered=y.findIndex(([j,r])=>j===k&&r===5)
  assert.ok(n>=(entered<0?y.length:entered))
  const equal=n===y.length
  if(!equal)assert.equal(x[n][0],k)
  const round=equal?null:x[n][1]
  const step=equal?null:count(y.slice(0,n),([s,r])=>s===k&&r===round)+1
  const orders=o.orders[k],fifth=orders.filter(e=>e.round===5)
  for(const e of orders){
    assert.ok(e.round>=5&&e.round<=12&&e.stage==='command/conversion')
    assert.deepEqual(x[e.offset],[k,e.round,e.action])
  }
  if(!orders.length)assert.ok(equal)
  const actions=x.filter(([s,r])=>s===k&&r===5).map(t=>t[2])
  const inputs=orders.map(t=>t.action)
  const target=a==='guild'?'hireHero':'recruit'
  const status=t.results[a].win?t.results.base.win?'保胜':'翻胜':t.results.base.win?'掉胜':'未胜'
  return {a,k,n,equal,round,step,entered,commands:orders.length,issued:fifth.length,first:orders[0]?.round,
    fifth:fifth.map(e=>describe(e.action)).join('；'),actions,used:inputs.map(describe).join('；'),
    target:count(inputs,t=>t.kind===target),target5:count(fifth,e=>e.action.kind===target),
    counts:categories(actions),counts5:categories(fifth.map(e=>e.action)),countsAll:categories(inputs),
    status,winner:d.result.winner,rounds:d.result.rounds,out:d.result.outAt[k],loss:d.result.losses[k],
    from:equal?'':describe(y[n][2]),to:equal?'':describe(x[n][2]),hash:d.hash}
}
function stats(rows,a){
  const all=rows.map(t=>t[a])
  return {n:rows.length,wins:count(rows,t=>t.results[a].win),flip:count(all,t=>t.status==='翻胜'),drop:count(all,t=>t.status==='掉胜'),
    triggered:count(all,t=>t.commands),events:sum(all,t=>t.commands),events5:sum(all,t=>t.issued),
    triggered5:count(all,t=>t.issued),changed:count(all,t=>!t.equal),changed5:count(all,t=>t.round===5),
    target:count(all,t=>t.target),target5:count(all,t=>t.target5),totalTarget:sum(all,t=>t.target),
    first:tally(all,t=>t.first??'none'),fifthActions:[0,1,2].map(j=>sum(all,t=>t.counts[j])),
    fifthSpecial:[0,1,2].map(j=>sum(all,t=>t.counts5[j])),special:[0,1,2].map(j=>sum(all,t=>t.countsAll[j])),
    untriggered:tally(rows.filter(t=>!t[a].commands),t=>t.turns[0]?.reason??'未进入'),
    untriggeredTurns:tally(rows.filter(t=>!t[a].commands).flatMap(t=>t.turns),t=>t.reason)}
}
function pair(rows){
  const win=(t,a)=>t.results[a].win
  const rescued=a=>rows.filter(t=>!win(t,'base')&&win(t,a)&&!win(t,a==='guild'?'line':'guild')).map(t=>[t.i,t.seat])
  return {n:rows.length,original:count(rows,t=>win(t,'base')),guild:stats(rows,'guild'),line:stats(rows,'line'),
    union:count(rows,t=>arms.some(a=>win(t,a))),guildOnly:rescued('guild'),lineOnly:rescued('line'),
    both:count(rows,t=>!win(t,'base')&&win(t,'guild')&&win(t,'line')),
    same:count(rows,t=>t.guild.hash===t.line.hash),allSame:count(rows,t=>t.guild.equal&&t.line.equal)}
}
const span=xs=>[Math.min(...xs),Math.max(...xs)]
const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
function csv(header,rows){
  assert.ok(rows.every(t=>t.length===header.length))
  return '\ufeff'+[header,...rows].map(t=>t.map(quote).join(',')).join('\r\n')+'\r\n'
}
function output(name,s){
  const path=join(folder,name)
  if(process.argv.includes('--write')&&!existsSync(path)){
    mkdirSync(folder,{recursive:true})
    writeFileSync(path,s,{flag:'wx'})
  }
  if(process.argv.includes('--write')||process.argv.includes('--verify'))assert.equal(readFileSync(path,'utf8'),s)
}
function run(){
  const b=load(base,ref),p=load(main,key),q=load(old,earlier)
  assert.deepEqual(p.plan.options,plans)
  assert.deepEqual(p.plan.maps,q.plan.maps)
  const M=native(),restore=installKnownForts(M),mask=observer(M)
  const rows=[]
  try{
    for(const map of p.plan.maps){
      assert.deepEqual(map,b.plan.maps.find(m=>m.i===map.i))
      assert.ok(map.index>=136&&map.index<=138&&map.config.townLimits?.actions)
      const block=p.rows.filter(t=>t.i===map.i),control=compare({...block[0],map},'base')
      const turns=examine(M,mask,map,control)
      for(const r of block){
        const t={...r,map,turns:turns[r.seat]},f=control.data.trace
        const prior=q.rows.find(v=>v.i===r.i&&v.seat===r.seat)
        assert.deepEqual(prior.results.base,r.results.base)
        assert.equal(r.links.base,block[0].links.base)
        const x=compare(t,'guild'),y=compare(t,'line')
        assert.deepEqual([x.data.combat,y.data.combat],[control.data.combat,control.data.combat])
        for(const [j,o] of [control,x,y].entries())t[arms[j]]=record(t,arms[j],o,control)
        t.shared=Math.min(t.guild.n,t.line.n)
        t.cross=prefix(x.data.trace,y.data.trace)
        t.before5=count(f,([,r])=>r<5)
        assert.ok(t.shared>=t.before5)
        rows.push(t)
      }
    }
  }finally{mask.close();restore()}
  const result={source:key,reference:ref,initial:earlier,all:pair(rows),
    byMode:Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.mode)).map(([k,g])=>[k,pair(g)])),
    byBatch:Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.index)).map(([k,g])=>[k,pair(g)])),
    entered:count(rows,t=>t.base.entered>=0),throughFour:span(rows.map(t=>t.before5)),
    beforeSeatFive:span(rows.map(t=>t.base.entered)),shared:span(rows.map(t=>t.shared)),
    differing:span(rows.filter(t=>t.shared<t.base.n).map(t=>t.shared)),
    differentAtFive:count(rows,t=>t.guild.round===5||t.line.round===5),
    reasons:tally(rows,t=>t.turns[0]?.reason??'未进入'),
    noCell:tally(rows.map(t=>t.turns[0]).filter(t=>!t.cells),
      t=>t.full?'满编':t.aside?'主将离堡':t.slots>0&&t.slots===t.occupied?'友军占满城格':'其他'),
    slots:tally(rows.map(t=>t.turns[0]).filter(t=>!t.cells),t=>t.occupied+'/'+t.slots),
    movable:tally(rows.map(t=>t.turns[0]).filter(t=>!t.cells),t=>t.movable),
    nearby:tally(rows.map(t=>t.turns[0]).filter(t=>!t.cells),t=>t.nearby),
    reopened5:count(rows,t=>t.turns[0].reopened),
    reopenedLater:count(rows,t=>!t.turns[0].cells&&t.turns.some(r=>r.reopened)),
    originalFifth:[0,1,2].map(j=>sum(rows,t=>t.base.counts[j])),
    changedRounds:Object.fromEntries(arms.slice(1).map(a=>[a,tally(rows,t=>t[a].round??'none')])),
    early:Object.fromEntries(['caravan','foundry'].map(a=>[a,{wins:count(q.rows,t=>t.results[a].win),
      flip:count(q.rows,t=>!t.results.base.win&&t.results[a].win),drop:count(q.rows,t=>t.results.base.win&&!t.results[a].win)}]))}
  const common=['批次','图号','席位','人数','规则','雾','每回合城镇上限']
  const identity=t=>[t.index,t.i,t.seat,t.players,t.mode,t.fog,t.map.config.townLimits.actions]
  const pairs=csv([...common,'前四回合全场令数','本席第5回合前全场令数','三路共同前缀','英雄与兵团共同前缀',
    '本席第5回合检查','第5回合初金币','友军数','合法招募格','已有会馆','主将坐标','本方主堡','满编','主堡旁城格数','友军占用城格数','其中可动友军数','可在已探索格移到主堡距离2的友军','占位友军','当轮第几步后首次出现招募空位','第5到12回合原版检查',
    ...arms.flatMap(a=>['第5回合首令','接管令数','首异回合','首异步','首异行动','与原版同前缀','胜者','本席结果','终局回合','本席出局回合','损兵'].map(t=>label[a]+t))],
    rows.map(t=>{
      const g=t.turns[0]
      return [...identity(t),t.before5,t.base.entered,t.shared,t.cross,g?.reason,g?.cash,g?.friends,g?.cells,g?.hall,g?.lord,
        g?.home,g?.full,g?.slots,g?.occupied,g?.movable,g?.nearby,g?.blockers,g?.reopened,
        t.turns.map(v=>v.r+' '+v.reason).join('；'),...arms.flatMap(a=>{
          const h=t[a]
          return [describe(h.actions[0]),h.commands,h.round,h.step,h.to,h.n,h.winner??'超时',a==='base'?t.results.base.win?'胜':'未胜':h.status,h.rounds,h.out,h.loss]
        })]
    }))
  const turns=csv([...common,'方案','第5回合雇英雄数','第5回合招兵数','第5回合经济令数','第5回合完整动作',
    '第5回合接管雇英雄数','第5回合接管招兵数','第5回合接管经济令数','第5回合接管动作','全部接管雇英雄数','全部接管招兵数','全部接管经济令数',
    '首次接管回合','全部接管动作','与原版同前缀','首异回合','首异步','原令','新令','胜者','胜负变化','终局回合','出局回合','损兵','完整动作哈希','档案摘要'],
    rows.flatMap(t=>arms.map(a=>{
      const h=t[a]
      return [...identity(t),label[a],...h.counts,h.actions.map((x,j)=>(j+1)+' '+describe(x)).join('；'),...h.counts5,h.fifth,
        ...h.countsAll,h.first,h.used,h.n,h.round,h.step,h.from,h.to,h.winner??'超时',a==='base'?t.results.base.win?'胜':'未胜':h.status,h.rounds,h.out,h.loss,h.hash,t.links[a]]
    })))
  result.tables={pairs:digest(pairs),turns:digest(turns)}
  console.log(JSON.stringify(result))
  output('pairs.csv',pairs)
  output('turns.csv',turns)
  output('summary.json',JSON.stringify(result,null,2)+'\n')
}
if(import.meta.main)run()
