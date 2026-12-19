import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as audit} from './mistvale-evolution-inlet-pivot-audit.mjs'
import {root as source} from './mistvale-evolution-inlet-pivot-data.mjs'
import {root as forecasts} from './mistvale-evolution-inlet-supply-data.mjs'
import {root as proof} from './mistvale-evolution-inlet-supply-check.mjs'
import {checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {searchModel} from './mistvale-evolution-inlet-pivot-train.mjs'
import {players,searchers,evaluate,select,predict,compare} from './mistvale-evolution-inlet-supply-train.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-fit.mjs')])
export const root=join(home,'supply-fit',revision)
export function read(){
  const dirs=[source,audit,forecasts,proof]
  const seals=dirs.map(dir=>get(dir,'summary'))
  for(const [j,dir] of dirs.entries()){
    const spec=get(dir,'plan')
    assert.deepEqual([spec.split,digest(spec),seals[j].pages.length],['search',seals[j].plan,27])
  }
  function block(first,last){
    assert.ok(first>=184&&last<=210&&first<=last)
    const rows=[]
    for(let index=first;index<=last;index++){
      const [data,paid,plans,marks]=dirs.map((dir,j)=>{
        const p=get(dir,'batch-'+index)
        assert.deepEqual([p.index,digest(p)],[index,seals[j].pages[index-184]])
        return p
      })
      assert.deepEqual([marks.forecast,plans.source],[digest(plans),digest(data)])
      for(const [j,t] of data.rows.entries()){
        const q=paid.data[j],m=marks.marks[j]
        assert.deepEqual([q.i,q.seat,m.i,m.seat,q.results.base],[t.i,t.seat,t.i,t.seat,t.results.base])
        rows.push({...t,paid:q.base,offers:plans.offers[j]})
      }
    }
    return checked(rows)
  }
  return {block,seal:digest(seals)}
}
export function train(rows){
  checked(rows)
  return {players:players(rows),search:searchers(rows),old:searchModel(rows)}
}
export function score(rows,model,selection){
  const choices=predict(rows,model,selection),result=evaluate(rows,model)
  const {live,offline}=result
  const selected=live[selection.player],challenger=live[selection.challenger]
  const report={maps:result.maps,seats:rows.length,base:live.base,selected,challenger,
    previous:Object.fromEntries(['rescue','polish'].map(k=>[k,offline[k].previous])),
    comparison:compare(choices)}
  return {choices,result,report}
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const {block,seal}=read()
    const spec={revision,split:'search',seal,training:[184,200],calibration:[201,204],replay:[205,210],
      adjustments:['public cache accounting corrected using 7574/3'],budget:'stop on first success or two extra games'}
    console.log(root)
    save(root,'plan',spec,verify)
    const heads=train(block(184,200)),cal=evaluate(block(201,204),heads)
    const selection=select([cal])
    save(root,'heads',heads,verify)
    const ticket={spec:digest(spec),heads:digest(heads),cal,selection}
    save(root,'ticket',ticket,verify)
    console.log(JSON.stringify(selection))
    const rows=block(205,210),{choices,result,report}=score(rows,heads,selection)
    save(root,'choices',choices,verify)
    save(root,'results',result,verify)
    const summary={ticket:digest(ticket),choices:digest(choices),result:digest(result),report,
      groups:[2,3,4].map(n=>score(rows.filter(t=>t.invest.players===n),heads,selection).report)}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(report))
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
