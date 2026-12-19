// Measure what was actually purchased by the end of turn 12. Tags for
// the controller identify intentional orders, not every purchase.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-pivot-fit.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-audit.mjs')])
export const root=join(home,'pivot-audit',revision)
export function purchases(one,seat){
  const {trace}=one.data,issued=new Set()
  for(const o of one.orders[seat]){
    assert.deepEqual(trace[o.offset],[seat,o.round,o.action])
    if(o.stage==='command/conversion')issued.add(o.offset)
  }
  const report={heroes:[],units:[],town:[],directHero:0,directUnit:0}
  for(const [offset,[s,r,a]] of trace.entries()){
    if(r>12)break
    if(s!==seat||r<5)continue
    if(a.kind==='hireHero'){
      report.heroes.push([r,a.hero])
      report.directHero+=Number(issued.has(offset))
    }
    if(a.kind==='recruit'){
      report.units.push([r,a.type])
      report.directUnit+=Number(issued.has(offset))
    }
    if(a.kind==='economy')report.town.push([r,a.op,a.type??null,a.amount??null])
  }
  return report
}
export function summarize(rows){
  const out={n:rows.length}
  for(const [k,field,tag] of [['guild','heroes','directHero'],['line','units','directUnit']]){
    const counts=xs=>({n:xs.length,base:xs.filter(t=>t.results.base.win).length,wins:xs.filter(t=>t.results[k].win).length,
      regained:xs.filter(t=>!t.results.base.win&&t.results[k].win).length,
      improved:xs.filter(t=>t.results.base.win&&improves(t.results.base,t.results[k])).length,
      timeout:xs.filter(t=>t.results[k].timeout).length})
    const compare=t=>t[k][field].length-t.base[field].length
    out[k]={all:counts(rows),issued:counts(rows.filter(t=>t[k][tag]>0)),more:counts(rows.filter(t=>compare(t)>0)),
      equal:counts(rows.filter(t=>!compare(t))),less:counts(rows.filter(t=>compare(t)<0))}
  }
  return out
}
export function run(verify){
  const {seal,rows}=read()
  const plan={revision,split:'search',source:digest(seal),rounds:[5,12],holdout:[205,210]}
  console.log(root)
  save(root,'plan',plan,verify)
  const pages=[],all=[]
  for(const [index,ts] of Map.groupBy(rows,t=>t.index)){
    const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
    const stage={plan:get(dir,'plan'),dir,grid:stamp.grid},raw=get(dir,'rows')
    assert.deepEqual([digest(stage.plan),digest(raw)],[stamp.grid,stamp.hash])
    const data=ts.map(t=>{
      const {i,seat}=t,j=raw.findIndex(r=>r.i===i&&r.seat===seat)
      const row={i,seat,index,results:{}}
      for(const k of ['base','guild','line']){
        const {one,link}=artifact(stage,j,k)
        const y=terminal(one.data,seat)
        assert.deepEqual([link,y,one.data.repairs],[raw[j].links[k],t.results[k],[]])
        row.results[k]=y
        row[k]=purchases(one,seat)
      }
      return row
    })
    const page={index,data,stats:summarize(data)}
    save(root,'batch-'+index,page,verify)
    pages.push(digest(page))
    all.push(...data)
    console.log(index)
  }
  const result={plan:digest(plan),pages,all:summarize(all),hold:summarize(all.filter(t=>t.index>204))}
  save(root,'summary',result,verify)
  console.log(JSON.stringify(result.hold))
}
if(import.meta.main)run(process.argv.includes('--verify'))
