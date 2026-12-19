import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {distinct,reference} from './mistvale-evolution-inlet-portfolio-fit.mjs'
import {load} from './mistvale-evolution-inlet-avenue-audit.mjs'
import {train,predict} from './mistvale-evolution-inlet-avenue-train.mjs'
import {contact,saveBlock,select,evaluate} from './mistvale-evolution-inlet-avenue-evaluate.mjs'

const revision=version([...sources('mistvale-evolution-inlet-avenue-fit.mjs')])
export const root=join(home,'avenue-fit',revision)
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const data=load(),plan={revision,split:'search',usage:'retrospective',source:data.seal,
      train:[184,200],calibration:[201,204],replay:[205,210]}
    console.log(root)
    save(root,'plan',plan,verify)
    const rows=data.block(...plan.train),heads=train(rows),control=reference()
    assert.deepEqual([heads.live.quote,heads.old],[control.quote,control.old])
    save(root,'heads',heads,verify)
    const past=[],cal=data.block(...plan.calibration)
    distinct(rows,cal)
    for(let i=201;i<=204;i++){
      const ts=cal.filter(t=>t.index===i)
      past.push(evaluate(ts,predict(heads,ts)).stats)
    }
    const selection=select(past)
    const ticket={plan:digest(plan),heads:digest(heads),past,selection}
    save(root,'ticket',ticket,verify)
    const test=data.block(...plan.replay)
    distinct([...rows,...cal],test)
    const report=saveBlock(join(root,'replay'),test,heads,selection,verify)
    const groups=[2,3,4].map(n=>{
      const ts=test.filter(t=>t.invest.players===n)
      return evaluate(ts,predict(heads,ts)).stats.live
    })
    // Only descriptive spatial accuracy is pooled across all development data.
    const all=[...rows,...cal,...test],observed=contact(all,all.map(()=>({chance:0}))).all
    const {n,contact:actual,candidates,hit,within3,first3}=observed
    const accuracy={n,actual,candidates,hit,within3,first3}
    const summary={ticket:digest(ticket),replay:digest(report),groups,accuracy,selection,metrics:report.summary}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    console.log(JSON.stringify(report.stats))
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
