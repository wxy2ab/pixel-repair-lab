// One public position, one forced order per arm. Even the control discards
// the old queue so that all four continuations replan on the same terms.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {rollout,terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const dir=join(root,'training/mistvale/evolution/board')
const spending=new Set(['economy','recruit','hireHero','promote','levelHero','talent','bond','use','equip'])

// A static production estimate under current ownership, not a forecast of
// captures or losses. The actual next turn is observed separately below.
function budget(M,game){
  const v=game.view()
  v.config.seed=0
  const income=M.income(v,0)
  const {gold:townGold,...materials}=M.economy.production(v,0)
  return {gold:v.gold[0],stock:{...M.ecoStock(v,0)},bag:{...v.bag},
    used:v.eco.used,counts:{...v.eco.counts},income,townGold,materials}
}
function change(before,after){
  const delta={gold:after.gold-before.gold}
  for(const k of Object.keys(before.stock))delta[k]=after.stock[k]-before.stock[k]
  return Object.fromEntries(Object.entries(delta).filter(([,v])=>v))
}
function follow(M,game,trace,point,seat){
  const {offset,round}=point
  const commands=[],counts={}
  let endOfTurn=null,nextTurn=null,turnEnd=null
  for(let j=offset+1;j<trace.length;j++){
    const [actor,r,a]=trace[j]
    assert.equal(game.side,actor)
    assert.equal(game.s.round,r)
    if(actor===seat&&r>round){
      nextTurn={offset:j,round:r,...budget(M,game)}
      break
    }
    if(actor===seat){
      assert.equal(r,round)
      if(a.kind==='end'){
        turnEnd=j
        endOfTurn=budget(M,game)
      }else{
        counts[a.kind]=(counts[a.kind]??0)+1
        if(spending.has(a.kind))commands.push({offset:j,action:a})
      }
    }
    game.act(a)
  }
  return {counts,commands,turnEnd,endOfTurn,nextTurn}
}

export function contrast({verify=false}={}){
  const M=runtime(),db=source('7'),task=db.tasks[18],record=db.load(task)
  const {proof:{row},base}=record
  assert.equal(base.hash,'9aa4327241bc9f3bec552a53ca0386d3a66d980c9d9afd63c623bf0c31311b19')
  const offset=347,[seat,round,original]=base.trace[offset]
  assert.equal(seat,row.seat)
  assert.equal(round,7)
  assert.deepEqual(original,{kind:'recruit',type:'archer',x:28,y:22,z:0})
  const game=open(row.config),restore=installKnownForts(M)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    assert.equal(combat,base.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),base.terrain)
    const prefix=base.trace.slice(0,offset)
    for(const [actor,r,a] of prefix){
      assert.equal(game.side,actor)
      assert.equal(game.s.round,r)
      game.act(a)
    }
    assert.equal(game.side,seat)
    assert.equal(game.s.round,round)
    const snapshot=game.snapshot(),before=budget(M,game)
    const options={archer:[original],crystal:[{kind:'economy',op:'buy',type:'crystal',amount:1}],
      elixir:[{kind:'economy',op:'craft',type:'elixir'}],
      market:[{kind:'economy',op:'upgrade',type:'market',index:8,branch:2}]}
    const point={round,offset,original,options,context:{gold:before.gold}}
    const result={task,source:db.key,combat,prefix:traceHash(prefix),point,before,
      limits:M.townLimits(game.view()),base:terminal(base,seat),conflicts:[]}
    // Check immediate exclusivity both ways. These probes are independent
    // of the subsequent games and do not force a second action in any arm.
    for(const [first,second,resource] of [['archer','crystal','gold'],['crystal','archer','gold'],
      ['elixir','market','gem'],['market','elixir','gem']]){
      game.restore(snapshot)
      game.act(options[first][0])
      const balance=budget(M,game)
      const left=resource==='gold'?balance.gold:balance.stock[resource]
      assert.throws(()=>game.act(options[second][0]),/Illegal FFA command/)
      result.conflicts.push({first,second,resource,left,legal:false})
    }
    for(const [name,[action]] of Object.entries(options)){
      game.restore(snapshot)
      const v=game.view()
      v.config.seed=0
      if(action.kind==='economy'){
        const quote=M.economy.quote(v,action)
        assert.ok(quote)
        if(action.op==='upgrade')assert.ok(M.explored(v,quote.p)&&quote.site.level===4)
      }
      game.act(action)
      const after=budget(M,game)
      const data=rollout(M,record,point,name)
      assert.equal(data.issued,1)
      const path=join(dir,'budget-'+name+'.json.gz')
      if(!verify&&!existsSync(path))compress(path,data)
      assert.equal(digest(packed(path)),digest(data))
      const later=follow(M,game,data.trace,point,seat)
      result[name]={delta:change(before,after),after,later,...terminal(data,seat)}
    }
    write(dir,'budget',result,verify)
    return result
  }finally{game.dispose();restore()}
}
if(import.meta.main)console.log(JSON.stringify(contrast(parseArgs({options:{verify:{type:'boolean'}}}).values)))
