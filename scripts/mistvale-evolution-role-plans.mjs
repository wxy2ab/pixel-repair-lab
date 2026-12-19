// Rank a first placement and one optional support action by ANY ally.
// All choices see the same frozen visibility. Special landings must go
// through the engine first and are intentionally kept out of this ranking.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {roleMoves,moveVector} from './mistvale-evolution-role-moves.mjs'
import {effectMenu} from './mistvale-evolution-role-effects.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {dir} from './mistvale-evolution-role-study.mjs'

export const home=join(dir,'plans',version([import.meta.url,'mistvale-evolution-role-effects.mjs']))
export function plans(M,v,a){
  const states=[]
  const rows=roleMoves(M,v,a,(engine,state)=>{
    states.push(state)
    return matrix(engine,state)
  })
  const menus=rows.map((r,j)=>{
    const {action,cost,special,score,delta}=r
    const choices=special?[]:effectMenu(M,states[j])
    const t=choices.find(c=>!c.action)
    if(!special&&t?.score!==score)throw Error('Inconsistent no-cast estimate')
    return {action,cost,special,score,delta,vector:moveVector(r),choices}
  })
  const ref=menus[0]?.choices[0]?.score
  for(const r of menus)if(r.choices.length&&ref!=null)r.planDelta=r.choices[0].score-ref
  return menus
}

export function run(verify=false){
  const db=source('7',{worker:true}),M=runtime(),restore=installKnownForts(M)
  try{
    const book=read(join(dir,'plan.json'))
    assert.equal(book.source,db.key)
    const summaries=[]
    for(const {i,link} of book.cases){
      const t=packed(join(dir,'tables',i+'.json.gz'))
      assert.equal(link,digest([book.revision,book.source,t.data]))
      const {round,offset,original,menu}=t.data.summary
      const filepath=join(home,i+'.json')
      const rows=!verify&&existsSync(filepath)?read(filepath):
        atPoints(M,db.load(db.tasks[i]),[{offset,round}],v=>plans(M,v,original))[0]
      assert.equal(rows.length,menu.length)
      for(const [k,r] of rows.entries()){
        assert.deepEqual(r.vector,menu[k].vector)
        assert.deepEqual(r.action,menu[k].action)
        assert.equal(r.score,menu[k].score)
      }
      write(home,String(i),rows,verify)
      const eligible=rows.filter(r=>!r.special)
      const best=eligible.toSorted((a,b)=>b.planDelta-a.planDelta||a.cost-b.cost)[0]
      const summary={i,hash:digest(rows),total:rows.length,evaluated:eligible.length,
        casts:eligible.reduce((n,r)=>n+r.choices.length-1,0),
        improved:eligible.filter(r=>r.choices[0].delta>1e-8).length,
        best:best.action,follow:best.choices[0].action,delta:best.planDelta}
      console.log(summary)
      summaries.push(summary)
    }
    write(home,'summary',summaries,verify)
  }finally{restore()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(home)
  run(values.verify)
}
