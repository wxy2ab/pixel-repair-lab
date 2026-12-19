import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,root as previous} from './mistvale-evolution-inlet-supply-fit.mjs'
import {train} from './mistvale-evolution-inlet-portfolio-train.mjs'
import {limit} from './mistvale-evolution-inlet-portfolio-budget.mjs'
import {predict,evaluate,paired,chooseMethods} from './mistvale-evolution-inlet-portfolio-evaluate.mjs'

const revision=version([...sources('mistvale-evolution-inlet-portfolio-fit.mjs')])
export const root=join(home,'portfolio-fit',revision)
export function distinct(train,other){
  const ids=new Set(train.map(t=>t.i)),terrain=new Set(train.map(t=>t.terrain))
  for(const t of other)assert.ok(!ids.has(t.i)&&!terrain.has(t.terrain),'Repeated map across splits')
}
export function reference(){
  const key=get(previous,'ticket'),heads=get(previous,'heads')
  assert.equal(digest(heads),key.heads)
  return {quote:heads.players.quote,old:heads.old}
}
export function saveBlock(dir,rows,models,selection,verify){
  const choices=predict(rows,models)
  save(dir,'choices',choices,verify)
  const {results,traces}=evaluate(choices,rows)
  const summary={choices:digest(choices),traces:digest(traces),results,
    ...paired(choices,rows,selection)}
  save(dir,'traces',traces,verify)
  save(dir,'report',summary,verify)
  return summary
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const original=read(),baseline=reference()
    const plan={revision,split:'search',usage:'retrospective',input:original.seal,baseline:digest(baseline),
      train:[184,200],calibration:[201,204],replay:[205,210],limit}
    console.log(root)
    save(root,'plan',plan,verify)
    const rows=original.block(184,200),heads={...train(rows),...baseline}
    save(root,'heads',heads,verify)
    const cal=original.block(201,204)
    distinct(rows,cal)
    const fit=saveBlock(join(root,'calibration'),cal,heads,chooseMethods([]),verify)
    const selection=chooseMethods([fit.results])
    const ticket={plan:digest(plan),heads:digest(heads),calibration:digest(fit),selection}
    save(root,'ticket',ticket,verify)
    const test=original.block(205,210)
    distinct([...rows,...cal],test)
    const report=saveBlock(join(root,'replay'),test,heads,selection,verify)
    save(root,'summary',{ticket:digest(ticket),replay:digest(report)},verify)
    console.log(JSON.stringify({selection,byPlayers:report.byPlayers,live:report.results.live}))
    for(const task of ['rescue','polish'])for(const [k,r] of Object.entries(report.results[task])){
      const {full:a,equal:b}=r
      console.log(task,k,a.one,a.two,b.attempted,b.one,b.two,b.spent)
    }
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
