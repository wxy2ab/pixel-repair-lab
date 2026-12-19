// Outcomes and diagnostic features are collected only in completed games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {M} from './mistvale-free-for-all.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,setup} from './mistvale-evolution-tideline-base.mjs'
import {training} from './mistvale-evolution-tideline-bench.mjs'
import {boards} from './mistvale-evolution-inlet-sweep.mjs'
import {raid} from './mistvale-evolution-inlet-sweep-raid.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const key='ba1628eba42f6380903e5cf00bdb579d4303e0a3c6a96b5828fa0abf86c2c24b'
const count=(ts,f)=>ts.filter(f).length
const avg=(ts,f)=>ts.length?Number((ts.reduce((n,t)=>n+f(t),0)/ts.length).toFixed(2)):null
const groups=(ts,f,fn)=>Object.fromEntries([...Map.groupBy(ts,f)].map(([k,v])=>[k,fn(v)]))
const limits=ts=>ts.length?[Math.min(...ts),Math.max(...ts)]:null
export function readout(map,one,arm,seat){
  const g=open(map.config),d=one.data,tr=d.trace
  try{
    assert.deepEqual([traceHash(tr),d.combat,d.repairs],[d.hash,g.s.rng=g.s.rng>>>0,[]])
    const leader=new Map(g.s.units.filter(t=>t.type==='leader').map(t=>[t.id,(t.side+g.side)%map.players]))
    const selected=seat===null?map.seats:[seat]
    const observations=map.seats.map(k=>({index:map.index,i:map.i,players:map.players,seat:k,arm,fog:map.config.fog,
      ...terminal(d,k),remnant:d.result.remnantTurns[k],died:0,armyAtDeath:0,moves:0,attacks:0,
      recruit:0,first:0,firstLord:0,elixir:0,tailwind:0,skyhorn:0,hawkbrew:0,uses:0,hits:[],stock:[]}))
    // play() normally counts the hand-off to the remnant controller.
    // A direct replay of game.act() must account for it here.
    let newTurn=true,orphan=false
    for(const [offset,[k,r,a]] of tr.entries()){
      assert.ok(g.side===k&&g.s.round===r&&g.s.phase==='playing')
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        orphan=true
        g.remnantTurns[k]++
      }
      const t=observations[k]
      if(newTurn&&r>=4&&r<=8&&selected.includes(k)){
        const s=M.v4Visible(g.view()),E=M.economy
        t.stock.push({round:r,funds:M.v11Orders.funds(s),army:s.units.filter(z=>!z.side&&z.hp>0).length,
          bow:s.units.filter(z=>!z.side&&z.hp>0&&z.type!=='leader'&&M.stats(z).reach>=2).length,
          wind:E.has(s,0,'sanctum',1,3),horn:E.has(s,0,'sanctum',1,4)})
      }
      if(a.kind==='use'){
        t.uses++
        if(['skyhorn','tailwind','elixir','hawkbrew'].includes(a.item))t[a.item]++
      }
      if(a.kind==='move'&&leader.get(a.id)===k)t.moves++
      if(a.kind==='recruit'&&r<=6)t.recruit++
      let shot
      if(a.kind==='attack'){
        t.attacks++
        t.first||=r
        if(leader.has(a.target)){
          t.firstLord||=r
          shot={round:r,offset,id:a.id,target:a.target,hp:g.s.units.find(v=>v.id===a.target).hp}
        }
      }
      g.act(a)
      if(shot){
        const target=g.s.units.find(u=>u.id===shot.target)
        t.hits.push({...shot,left:target?.hp??0})
      }
      newTurn=a.kind==='end'||k!==g.side
      if(newTurn)orphan=false
      if(a.kind==='attack'||a.kind==='skill'||newTurn||g.s.phase!=='playing'){
        for(const [id,side] of leader){
          const slot=observations[side]
          if(slot.died||g.s.units.some(u=>u.id===id&&u.hp>0))continue
          slot.died=r
          slot.armyAtDeath=g.s.units.filter(u=>u.hp>0&&(u.side+g.side)%map.players===side).length
        }
      }
    }
    assert.deepEqual(g.result(),d.result)
    return selected.map(k=>observations[k])
  }finally{g.dispose()}
}
export function summary(rows){
  return {n:rows.length,wins:count(rows,t=>t.win),remnant:count(rows,t=>t.remnant),
    remnantTurns:limits(rows.filter(t=>t.remnant).map(t=>t.remnant)),
    dead:count(rows,t=>t.died),survivorsOnDeath:avg(rows.filter(t=>t.died),t=>t.armyAtDeath),
    meanEarlyRecruit:avg(rows,t=>t.recruit),lordMoves:rows.reduce((s,t)=>s+t.moves,0),
    first:limits(rows.filter(t=>t.first).map(t=>t.first)),lead:limits(rows.filter(t=>t.firstLord).map(t=>t.firstLord)),
    firedBySeven:count(rows,t=>t.firstLord&&t.firstLord<=7),lordShot:count(rows,t=>t.firstLord),
    killed:count(rows,t=>t.hits.some(h=>!h.left)),killAndLose:count(rows,t=>!t.win&&t.hits.some(h=>!h.left)),
    repeated:count(rows,t=>t.hits.some((h,j)=>t.hits.slice(0,j).some(x=>x.round===h.round&&x.target===h.target))),
    horn:count(rows,t=>t.skyhorn),wind:count(rows,t=>t.tailwind),meanRounds:avg(rows,t=>t.rounds),
    meanLosses:avg(rows,t=>t.losses)}
}
export function inspect(raidKey,verify=false){
  assert.match(raidKey,/^[a-f0-9]{64}$/)
  const dir=join(home,'compare',key),old=join(home,'base',training),p=get(dir,'plan'),m=boards(),controls=get(old,'plan')
  const paired=get(dir,'rows'),s=get(dir,'summary'),records=get(dir,'games')
  assert.deepEqual([digest(p),p.maps,p.ref,p.split,setup(controls.maps).key,s.hash,s.links],
    [key,m,training,'search',training,digest(paired),digest(records)])
  const second=join(home,'compare',raidKey),plan=get(second,'plan'),other=get(second,'rows')
  const extra=get(second,'summary'),games=get(second,'games')
  assert.deepEqual([digest(plan),plan.maps,plan.ref,plan.split,plan.options,extra.hash,extra.links],
    [raidKey,m,training,'search',{raid},digest(other),digest(games)])
  assert.deepEqual(raid,{...p.options.needle,stop:6})
  const audit={revision:version([import.meta.url]),key,raidKey,ref:p.ref,source:digest([s,extra])},id=digest(audit)
  const dest=join(home,'../inlet-sweep',id),closed=verify||existsSync(join(dest,'summary.json'))
  const rows=[],combined=[],undo=installKnownForts(M)
  let commands=0
  try{
    for(const map of m){
      const a=verified(old,training,map,null,'base')
      const base=readout(map,a.one,'base',null)
      commands+=a.receipt.n
      rows.push(...base)
      for(const seat of map.seats){
        const same=t=>t.i===map.i&&t.seat===seat
        const first=paired.find(same),last=other.find(same)
        const pair={...first,results:{...first.results,raid:last.results.raid},links:{...first.links,raid:last.links.raid}}
        assert.deepEqual([first.links.base,last.links.base,pair.results.base,last.results.base],
          [a.link,a.link,terminal(a.one.data,seat),first.results.base])
        combined.push(pair)
        let prefix
        for(const arm of [...Object.keys(p.options),'raid']){
          const [where,id,archive]=arm==='raid'?[second,raidKey,games]:[dir,key,records]
          const b=verified(where,id,map,seat,arm),g=archive.find(t=>same(t)&&t.arm===arm)
          assert.deepEqual([b.link,b.one.data.combat,g.link,pair.results[arm]],[pair.links[arm],a.one.data.combat,b.link,terminal(b.one.data,seat)])
          const opening=b.one.data.trace.filter(([,r])=>r<=6)
          if(arm==='needle')prefix=opening
          if(arm==='raid')assert.deepEqual(opening,prefix)
          const [t]=readout(map,b.one,arm,seat)
          const split=b.one.data.trace.findIndex((u,j)=>JSON.stringify(a.one.data.trace[j])!==JSON.stringify(u))
          if(split>=0)assert.equal(b.one.data.trace[split][0],seat)
          t.change=split>=0?b.one.data.trace[split][1]:null
          t.interventions=g.interventions
          t.opening=digest(opening)
          rows.push(t)
          commands+=b.receipt.n
        }
      }
      console.log('checked',map.i)
    }
  }finally{undo()}
  const control=rows.filter(t=>t.arm==='base')
  const first=groups(control,t=>t.i,x=>({first:Math.min(...x.filter(t=>t.first).map(t=>t.first)),
    lord:Math.min(...x.filter(t=>t.firstLord).map(t=>t.firstLord))}))
  const stock=groups(control.flatMap(t=>t.stock),t=>t.round,x=>({n:x.length,
    funds:avg(x,t=>t.funds),army:avg(x,t=>t.army),bow:avg(x,t=>t.bow),
    wind:count(x,t=>t.wind),horn:count(x,t=>t.horn)}))
  const csv=[['batch','map','players','fog','seat','arm','won','lost_units','turns','change','first_attack','first_lord',
    'lord_shots','lord_kills','lord_death','army_at_death','remnant_turns','early_recruits','tailwind','elixir','skyhorn','hash']]
  for(const t of rows)csv.push([t.index,t.i,t.players,t.fog,t.seat,t.arm,+t.win,t.losses,t.rounds,t.change??'',t.first||'',
    t.firstLord||'',t.hits.length,count(t.hits,e=>!e.left),t.died||'',t.armyAtDeath,t.remnant,t.recruit,t.tailwind,t.elixir,t.skyhorn,t.hash])
  write(dest,'plan',audit,closed);write(dest,'rows',rows,closed)
  assert.equal(combined.length,54)
  assert.equal(rows.length,216)
  const result={id,key,raidKey,commands,hash:digest(rows),stock,paired:report(combined,['base','needle','torrent','raid']),
    baseline:{first:limits(Object.values(first).map(t=>t.first)),
    lord:limits(Object.values(first).map(t=>t.lord)),won:summary(control.filter(t=>t.win)),lost:summary(control.filter(t=>!t.win))},
    arms:groups(rows,t=>t.arm,summary),players:groups(rows,t=>t.players,x=>groups(x,t=>t.arm,summary)),
    fog:groups(rows,t=>t.fog,x=>groups(x,t=>t.arm,summary)),csv:table(dest,'attempts',csv,closed)}
  write(dest,'summary',result,closed)
  console.log(JSON.stringify({id,key,commands,baseline:result.baseline,stock,arms:result.arms}))
}
if(import.meta.main)inspect(process.argv[2],process.argv.includes('--verify'))
