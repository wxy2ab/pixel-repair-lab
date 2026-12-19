// All seats on the newly allocated second layouts. Pick one controller
// and order the remaining search arms before playing any seat on the map.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {methods} from './mistvale-evolution-inlet-polish-play.mjs'
import {contact} from './mistvale-evolution-inlet-gap.mjs'
import {controller as focus} from './mistvale-evolution-inlet-contact-policy.mjs'
import {arms,controller} from './mistvale-evolution-inlet-volley-policy.mjs'
import {context,learn,compare} from './mistvale-evolution-inlet-variety-learn.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {queue} from './mistvale-evolution-inlet-prospect-bank.mjs'

const revision=version([...sources('mistvale-evolution-inlet-prospect-replica.mjs')])
export const root=join(home,'prospect-replica',revision)
export function menu(c){
  const extra=c.victory==='leaders'&&c.townLimits?.actions?['focus',...arms]:[]
  return ['base',...methods,...extra]
}
function driver(a){
  if(methods.includes(a))return contact(a)
  if(a==='focus')return focus(a)
  return controller(a)
}
export function index(map,row,page){
  const {i,seat,results,links}=row
  assert.deepEqual([map.i,map.seats[seat]],[i,seat])
  const entries=menu(map.config).map(label=>{
    const y=results[label]
    assert.equal(y.win,y.winner===seat)
    return {stream:'prospect-replica',label,link:links[label],page,y}
  })
  const record=indexSeat(entries),original=results.base.win
  return {i,seat,...record,original,rescued:!original&&record.frontier.length>0,
    improved:original&&record.traces.some(y=>strict(results.base,y))}
}
function play(M,mask,dir,map,model,key,verify){
  const {one,link}=runOne(M,mask,map,null,'base',dir,key,null,verify,verify)
  const rows=[]
  for(const seat of map.seats){
    const row={i:map.i,seat,links:{base:link},results:{base:terminal(one.data,seat)},first:{}}
    for(const a of model.order){
      if(a==='base')continue
      const item=runOne(M,mask,map,seat,a,dir,key,driver(a),verify,verify)
      const {data,orders}=item.one
      assert.deepEqual([data.combat,data.repairs],[one.data.combat,[]])
      for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
      row.links[a]=item.link
      row.results[a]=terminal(data,seat)
      const cut=orders[seat][0]?.offset
      if(cut==null)assert.deepEqual(data.trace,one.data.trace)
      else assert.deepEqual(data.trace.slice(0,cut),one.data.trace.slice(0,cut))
      row.first[a]=cut??null
    }
    save(dir,'seat-'+seat,row,verify)
    rows.push(row)
    console.log(JSON.stringify({i:map.i,seat,player:model.player,won:model.order.filter(a=>row.results[a].win)}))
  }
  return rows
}
export function run(limit,verify){
  const {maps,key:bank}=queue()
  validate(maps,'search')
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=maps.length)
  const spec={revision,engine:environment(),opponent,bank,split:'search',jobs:maps.map(m=>[m.i,m.from,menu(m.config)])}
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',spec,verify)
    console.log(root)
    const past=[],records=[],totals={}
    let chain=digest(spec)
    for(const [j,map] of maps.slice(0,limit).entries()){
      const {i,config:c}=map,arms=menu(c),dir=join(root,String(i))
      const name='map-'+(j+1),closed=existsSync(join(root,name+'.json'))
      const group=[c.victory,...arms].join('/')
      const model=learn(past.filter(r=>r.group===group),[map.players,...context(c)],arms)
      const plan={chain,map,model,group,split:'search'},key=digest(plan)
      save(dir,'plan',plan,closed||verify)
      const rows=closed&&!verify?get(dir,'rows'):play(M,mask,dir,map,model,key,verify)
      assert.deepEqual(rows.map(t=>t.seat),map.seats)
      const indexed=rows.map(t=>index(map,t,name)),results=rows.map(t=>t.results)
      records.push(...indexed)
      const stats=compare(model,results)
      for(const [k,n] of Object.entries(stats))totals[k]=(totals[k]??0)+n
      const page={key,chain,i,j,hash:digest(rows),index:digest(indexed),stats,totals,coverage:summarize(records)}
      save(dir,'rows',rows,closed||verify)
      save(dir,'records',indexed,closed||verify)
      save(root,name,page,closed||verify)
      chain=digest(page)
      past.push({group,i,x:model.x,results})
      console.log(JSON.stringify({maps:j+1,player:model.player,stalled:model.stalled,stats,coverage:page.coverage}))
    }
    if(limit===maps.length)save(root,'summary',{chain,totals,records:digest(records),coverage:summarize(records)},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??95),process.argv[3]==='--verify')
