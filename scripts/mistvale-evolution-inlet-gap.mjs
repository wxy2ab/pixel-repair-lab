// Transfer the four execution rules, never an oracle's chosen turn. Play
// both maps per scenario with the same menu and rotate every starting seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as old} from './mistvale-evolution-inlet-polish.mjs'
import {revised,methods} from './mistvale-evolution-inlet-polish-play.mjs'
import {queue} from './mistvale-evolution-inlet-gap-bank.mjs'
import {context,learn,compare} from './mistvale-evolution-inlet-variety-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-gap.mjs')])
export const root=join(home,'gap',revision)
export function contact(method){
  assert.ok(methods.includes(method))
  return (M,ctx,base,record)=>{
    let used=false
    const observe={...ctx,notify:e=>{
      if(!used)record({round:e.round,method,stage:'contact'})
      used=true
      ctx.notify(e)
    }}
    return live=>{
      if(used||live.round<5)return base(live)
      const plan=[{round:live.round,method}]
      return revised(()=>base,plan)(M,observe,base,record)(live)
    }
  }
}
function play(M,mask,map,dir,key,model,verify){
  const original=runOne(M,mask,map,null,'base',dir,key,null,verify,verify)
  const data=original.one.data
  const rows=map.seats.map(seat=>({seat,results:{base:terminal(data,seat)},links:{base:original.link},turns:{}}))
  for(const a of model.order){
    if(a==='base')continue
    for(const row of rows){
      const {seat}=row
      const {one,link}=runOne(M,mask,map,seat,a,dir,key,contact(a),verify,verify)
      assert.equal(one.data.combat,data.combat)
      const marks=one.observations
      if(!marks.length)assert.deepEqual(one.data.trace,data.trace)
      else{
        assert.equal(marks.length,1)
        const {offset,value}=marks[0]
        assert.deepEqual(one.data.trace.slice(0,offset),data.trace.slice(0,offset))
        assert.deepEqual([seat,value.round],data.trace[offset].slice(0,2))
        assert.equal(value.method,a)
        for(const t of one.orders[seat]){
          assert.equal(t.round,value.round)
          assert.deepEqual(one.data.trace[t.offset],[seat,t.round,t.action])
        }
      }
      row.turns[a]=marks[0]?.value.round??null
      row.results[a]=terminal(one.data,seat)
      row.links[a]=link
    }
    console.log(JSON.stringify({i:map.i,a,rounds:rows.map(t=>t.turns[a]),win:rows.map(t=>t.results[a].win)}))
  }
  return rows
}
function rank(past,map,warm){
  const sample=past.filter(t=>t.victory===map.config.victory)
  const model=learn(sample,context(map.config),['base',...methods])
  // Only offline trial order is warm-started from selected old victories.
  // Player promotion always requires positive results on new whole maps.
  if(sample.length<3){
    const score=k=>((warm[k]?.hits??0)-.65*(warm[k]?.lost??0)+1)/((warm[k]?.n??0)+4)
    model.order=[model.player,...model.order.filter(a=>a!==model.player).sort((a,b)=>score(b)-score(a))]
    model.warm=true
  }
  return model
}
export function run(limit,verify){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=80)
  const offering=queue(),{maps}=offering
  validate(maps,'search')
  const seed=get(old,'visit-5')
  const spec={revision,bank:offering.key,seed:digest(seed),engine:environment(),opponent,split:'search'}
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    write(root,'plan',spec,verify)
    console.log(JSON.stringify({revision,limit,verify}))
    let chain=digest(spec)
    const past=[],totals=[{},{}]
    for(const [j,map] of maps.slice(0,limit).entries()){
      // Freeze on the first 40 when comparing the second set of layouts.
      const model=rank(past.slice(0,40),map,seed.model)
      const plan={chain,model,map,split:'search'},key=digest(plan),dir=join(root,String(map.i))
      const name='map-'+(j+1),closed=existsSync(join(root,name+'.json'))
      write(dir,'plan',plan,verify||closed)
      const rows=closed&&!verify?get(dir,'rows'):play(M,mask,map,dir,key,model,verify)
      assert.deepEqual(rows.map(t=>t.seat),map.seats)
      const results=rows.map(t=>t.results),stats=compare(model,results)
      const total=totals[Number(j>=40)]
      for(const [k,n] of Object.entries(stats))total[k]=(total[k]??0)+n
      const report={chain,key,i:map.i,j,hash:digest(rows),stats,totals}
      write(dir,'rows',rows,verify||closed)
      write(root,name,report,verify||closed)
      chain=digest(report)
      past.push({i:map.i,x:model.x,results,victory:map.config.victory})
      console.log(JSON.stringify({j,i:map.i,stats,totals}))
    }
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??80),process.argv[3]==='--verify')
