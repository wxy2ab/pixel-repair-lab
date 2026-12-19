import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import * as ledger from './mistvale-evolution-inlet-lance-osprey-ledger.mjs'
import * as timing from './mistvale-evolution-inlet-lance-osprey-timing-run.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-school.mjs'
import {root as hazard} from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import {driver as original} from './mistvale-evolution-inlet-lance-osprey-match.mjs'
import {arms} from './mistvale-evolution-inlet-lance-osprey-timing.mjs'
import {select} from './mistvale-evolution-inlet-lance-osprey-pool.mjs'
import {driver,explore} from './mistvale-evolution-inlet-lance-osprey-admit.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-admit-run.mjs')].sort())
export const root=join(home,'lance-osprey-admit',revision)
function fresh(){return {seats:0,base:0,wins:0,gain:0,lost:0,changes:0,available:0,flips:[]}}
export function run(mode,name,n){
  const timed=name==='timing',parent=timed?timing:ledger,verify=mode!=='run'
  assert.ok(['timing','combined'].includes(name)&&['run','verify','replay'].includes(mode))
  assert.ok(Number.isInteger(n)&&n>parent.plan.from&&n<=parent.plan.limit)
  const plan=get(parent.root,'plan')
  eq(timed?plan.plan:plan,parent.plan)
  const total={strict:fresh(),explore:fresh()},out=[]
  let up=digest(plan),table={},rt
  try{
    for(let j=parent.plan.from;j<n;j++){
      const tag='closed-'+j
      assert.ok(existsSync(join(parent.root,tag+'.json')))
      const t=get(parent.root,tag)
      eq([t.j,t.chain],[j,up])
      if(timed){
        const request=get(join(parent.root,'map-'+j),'ticket')
        eq([request.j,request.chain,digest(request)],[j,up,t.key])
      }
      up=digest(t)
      const choices=timed?t.log.choices:t.logs.adaptive.choices
      const maps={strict:table,explore:explore(table,timed?arms:undefined)}
      const decisions={}
      for(const [key,policy] of Object.entries(maps)){
        const stats=total[key],arr=t.rows.map(row=>select(policy,row.offers))
        if(key==='strict')eq(arr,choices)
        decisions[key]=arr
        for(const {seat,ys,b} of t.rows){
          const k=arr[seat],y=ys[k]
          stats.seats++;stats.base+=+b.win;stats.wins+=+y.win;stats.changes+=+(y.hash!==b.hash)
          stats.available+=+(!b.win&&Object.values(ys).some(v=>v.win))
          stats.gain+=+(!b.win&&y.win);stats.lost+=+(b.win&&!y.win)
          if(y.win!==b.win)stats.flips.push({j,seat,k,win:y.win})
        }
      }
      out.push({j,up,table:digest(table),decisions})
      if(mode==='replay'&&j===n-1){
        const {m}=source(j)
        rt=runtime()
        const model=timed?{net:get(timing.root,'net'),table:maps.explore}:
          {net:school.read(school.checkpoint(j)).full,burst:get(hazard,'model').net,table:maps.explore}
        if(timed)eq(digest(model.net),plan.net)
        for(const {seat,ys} of t.rows){
          const k=decisions.explore[seat]
          const one=game(rt,m,seat,timed?driver:original,model)
          eq([one.data.hash,audit(rt,m,one,seat).repairs],[ys[k].hash,0])
          console.log('live',j,seat,k,one.data.hash)
        }
      }
      table=timed?t.state.table:t.state.adaptive.table
    }
  }finally{rt?.close()}
  const result={revision,split:'search',name,n,up,rule:'Diagnostic after the observed misses. Past paid outcomes only. Compare abstention to acting until an action family has at least one flip.',total,out}
  const file=name+'-'+n
  if(mode!=='replay'||existsSync(join(root,file+'.json')))save(root,file,result,verify)
  console.log(root,name,n,JSON.stringify(total))
  return result
}
if(import.meta.main)run(process.argv[2]?.slice(2),process.argv[3],Number(process.argv[4]))
