// Diagnose the original V13.10 -> V13.11 comparison. Every changed seat is
// counted once. Post-hoc full-board measurements are never sent to a player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1311-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {panel,json} from './mistvale-v1311-data.mjs'
import {opponent} from './mistvale-v1311-league.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'
const target=new URL('../training/mistvale/q-v1312/timeout.json',import.meta.url)
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const sourceHash=v=>sha(JSON.stringify(v))
const timeout=t=>t.result.reason==='timeout'
const round=x=>Math.round(x*1000)/1000
const roundSeat=(s,u)=>(s.seat+u.side)%s.gold.length
function status(t){
  const {seat,result:r}=t
  if(!timeout(t))return r.winner===seat?'win':'loss'
  if(r.outAt[seat]!==null)return 'out'
  return 2*r.hp[seat]>sum(r.hp)?'majority':'alive'
}
function finish(seat,result,actionsSHA256){
  const {winner,reason,rounds,survivors,hp,lordHP,outAt,city}=result
  return {status:status({seat,result}),winner,reason,rounds,survivors,hp,lordHP,outAt,
    cityMet:city.map(k=>k.complete),actionsSHA256}
}
function archive(){
  const rows=[],checksums={}
  for(const league of ['head','transfer']){
    const read=arm=>{
      const id=league+'/'+arm
      checksums[id]=json(id).sha
      return panel(id)
    }
    const base=read('base'),final=read('final')
    assert.equal(base.length,final.length)
    for(const [i,a] of base.entries()){
      const b=final[i]
      for(const key of ['i','config','seat','terrainHash','openingHash'])assert.deepEqual(a[key],b[key])
      const {config,seat}=a
      rows.push({league,i,config,seat,old:finish(seat,a.result,a.actionsSHA256),
        newer:finish(seat,b.result,b.actionsSHA256)})
    }
  }
  return {checksums,rows}
}
const changed=t=>t.old.reason!=='timeout'&&t.newer.reason==='timeout'
function transitions(rows){
  const matrix={}
  for(const r of rows){
    const k=r.old.status+'->'+r.newer.status
    matrix[k]=(matrix[k]??0)+1
  }
  return matrix
}
function battle(row,arm,firstRound){
  const {league,config,seat}=row
  const game=open(config),s=game.s
  const commands=createHash('sha256')
  const squads=config.races.map(()=>({}))
  const stages=[],casts=[]
  const witnessed=new Set()
  let stage,serial=0,selected,altered,first
  function assist(plans){
    const options=arm==='noBuff'?plans.filter(p=>p.kind!=='buff'):plans
    const p=options[M.v1311Pick(options)]
    if(!p||arm==='onlyFirst'&&casts.length||arm==='skipRound'&&s.round===firstRound)return -1
    const {cast,attack,x}=p
    const u=id=>s.units.find(b=>b.id===id)
    selected={round:s.round,order:serial,cast,attack,attacker:u(attack.id).type,caster:u(cast.id).type,
      defender:u(attack.target).type,against:roundSeat(s,u(attack.target)),net:x.net,
      margin:round(M.v1311Q(x)),other:x.other,same:x.same,ready:x.ready}
    casts.push(selected)
    return plans.indexOf(p)
  }
  const players=squads.map((memory,k)=>v=>{
    const name=k===seat?(arm==='base'?'v1310':'v1311'):opponent(league)
    return M[name+'Turn'](v,{...M[name+'Model'],memory,...(k===seat&&arm!=='base'?{assist}:{})})
  })
  // Observe the engine, including strikes by opponents at the end of a round.
  // Commands, dice and observations are otherwise unchanged.
  const realAct=game.act
  let action
  game.act=a=>{
    const events=realAct(a)
    if(action){
      const {isFirst,ours,side,target,leader}=action
      let damage=0,counter=0
      for(const e of events)if(e.kind==='strike'||e.kind==='skill'){
        if(e.id===a.id)damage+=e.damage??0
        else counter+=e.damage??0
      }
      if(isFirst)Object.assign(first,{damage,counter})
      if(ours){
        stage.hits+=damage
        stage.back+=counter
        if(leader)stage.lordDamage[side]+=damage
        if(leader)stage.lordLeft[side]=target.hp
      }
      action=null
    }
    return events
  }
  function begin(v,k){
    if(k!==seat)return
    const own=v.units.filter(u=>!u.side)
    const state=game.result()
    const lords=s.units.filter(u=>u.side&&u.type==='leader').map(u=>{
      const side=roundSeat(s,u)
      return {side,range:Math.min(...own.map(b=>M.distance(u,b))),hp:u.hp}
    })
    stage={round:s.round,ownHP:state.hp[seat],ownN:own.length,hp:state.hp,units:state.survivors,
      lords,visible:[],attacks:0,hits:0,back:0,heals:0,recruits:0,moves:0,
      aimed:config.races.map(()=>0),lordAttacks:config.races.map(()=>0),
      lordDamage:config.races.map(()=>0),lordLeft:config.races.map(()=>null)}
    stages.push(stage)
    witnessed.clear()
  }
  function observe(v,k,a){
    const isFirst=arm==='base'?serial===firstRound?.order:!!selected&&altered
    if(selected&&!altered){
      assert.deepEqual(a,selected.cast)
      selected.prefix=commands.copy().digest('hex')
      altered=true
    }else if(isFirst){
      if(!first){
        first={round:v.round,order:serial,prefix:commands.copy().digest('hex'),attack:a}
        assert.ok(M.v1311Strike(a))
      }
      if(arm!=='base'){
        assert.deepEqual(a,selected.attack)
        selected=null;altered=false
      }
    }
    commands.update(JSON.stringify([k,v.round,a])+'\n')
    if(k===seat){
      for(const u of v.units)if(u.side&&u.type==='leader'){
        const side=roundSeat(s,u)
        if(!witnessed.has(side)){witnessed.add(side);stage.visible.push(side)}
      }
      if(a.kind==='move')stage.moves++
      if(a.kind==='recruit')stage.recruits++
      if(a.kind==='skill'&&M.skills[a.skill]?.kind==='heal')stage.heals++
      if(M.v1311Strike(a)){
        const target=s.units.find(u=>u.id===a.target)
        const side=roundSeat(s,target),leader=target.type==='leader'
        stage.aimed[side]++
        stage.attacks++
        if(leader)stage.lordAttacks[side]++
        action={isFirst:isFirst&&first.order===serial,ours:true,side,target,leader}
      }
    }
    serial++
  }
  try{
    const result=play(game,players,begin,observe)
    const end=finish(seat,result,commands.digest('hex'))
    if(arm==='all'||arm==='base')assert.deepEqual(end,arm==='all'?row.newer:row.old)
    const firstTurn=stages.find(t=>t.round===first?.round)
    const after=stages.find(t=>t.round===first?.round+1)
    const last=stages.slice(-6)
    const out={end,casts,first,firstTurn,next:after,last,
      firstLordShot:stages.find(t=>sum(t.lordAttacks))?.round??null}
    return out
  }finally{game.dispose()}
}
function diagnose(row){
  const all=battle(row,'all')
  assert.ok(all.casts.length)
  const opening=all.casts[0],base=battle(row,'base',opening)
  assert.deepEqual(base.first.attack,opening.attack)
  assert.equal(base.first.prefix,opening.prefix)
  const modes={}
  const control=(key,result)=>modes[key]={end:result.end,casts:result.casts}
  if(all.casts.length>1)control('onlyFirst',battle(row,'onlyFirst'))
  else control('onlyFirst',all)
  control('skipRound',battle(row,'skipRound',opening.round))
  if(all.casts.some(t=>M.skills[t.cast.skill].kind==='buff'))control('noBuff',battle(row,'noBuff'))
  else control('noBuff',all)
  return {league:row.league,i:row.i,seed:row.config.seed,seat:row.seat,all,base,modes}
}
export function report(){
  const {rows,checksums}=archive()
  const focus=rows.filter(changed)
  const summary=process.argv.includes('--summary')
  assert.ok(!summary||process.argv.at(-1)==='--verify')
  const games=summary?JSON.parse(src(target)).games:focus.map(row=>{
    console.log('Replay',row.league,row.i,row.config.seed,row.seat)
    return diagnose(row)
  })
  assert.equal(focus.length,games.length)
  for(const [index,game] of games.entries()){
    const row=focus[index]
    assert.equal(game.i,row.i)
    assert.equal(game.league,row.league)
    assert.equal(game.seed,row.config.seed)
    assert.equal(game.seat,row.seat)
    assert.deepEqual(game.all.end,row.newer)
    assert.deepEqual(game.base.end,row.old)
    assert.deepEqual(game.all.casts[0].attack,game.base.first.attack)
    assert.equal(game.all.casts[0].prefix,game.base.first.prefix)
    assert.equal(game.modes.onlyFirst.casts.length,1)
    assert.ok(!game.modes.noBuff.casts.some(t=>M.skills[t.cast.skill].kind==='buff'))
  }
  return {checksums,matrix:transitions(rows),groups:Object.fromEntries(['head','transfer'].map(k=>[k,transitions(rows.filter(t=>t.league===k))])),
    changes:rows.filter(t=>t.old.reason==='timeout'||t.newer.reason==='timeout'||t.old.status!==t.newer.status),
    digest:sourceHash(games),games}
}
if(import.meta.main){
  const result=report()
  output(target,JSON.stringify(result,null,2)+'\n')
  console.log(result.matrix)
}
