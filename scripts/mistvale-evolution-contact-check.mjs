// Compare the corrected player-only contact policy to the original agenda.
// The viewer shows matched positions only. All-seat totals here retain
// controls when there is no legal proposal or the original ranks first.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel} from './mistvale-evolution-contact-panel.mjs'
import {prepare,render} from './mistvale-evolution-contact-report.mjs'
import {compare} from './mistvale-evolution-contact-budget.mjs'
import {panels} from './mistvale-evolution-duel-budget.mjs'

export function selected(rows,key){
  let changed=0,wins=0,gained=0,lost=0
  for(const r of rows){
    const pick=r.proposal?.trees[key].ranks[0]
    const replace=!!pick&&!pick.original
    const out=replace?r.results[key]:r.original
    if(replace)assert.deepEqual(pick.action,r.proposal.point.options[key][0])
    changed+=replace
    wins+=out.win
    gained+=out.win&&!r.original.win
    lost+=!out.win&&r.original.win
  }
  return {changed,wins,gained,lost}
}
export function check(verify=false){
  const panel=readPanel(),{rows,summary}=panel,{test}=panels()
  const {data,stats}=compare(test,rows)
  const name='雾河 · 多步接敌（仅对手）'
  const html=render(prepare(panel,'test')).replaceAll('雾河 · 多步接敌',name)
  const file=join(root,'training/mistvale/evolution/duels/多步接敌-对手.html')
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html))
  const dir=join(panel.dir,'check',version([import.meta.url,'mistvale-evolution-contact-budget.mjs',
    'mistvale-evolution-contact-report.mjs','mistvale-evolution-duel-budget.mjs']))
  const best=Object.fromEntries(['one','three','five'].map(k=>[k,selected(rows,k)]))
  write(dir,'logs',data,verify)
  write(dir,'summary',{panel:digest(summary),html:digest(html),base:digest(test),logs:digest(data),best,stats},verify)
  console.log(JSON.stringify({dir,best,wins:Object.fromEntries(Object.entries(stats).map(([k,t])=>[k,t.map(v=>v.wins)]))}))
}
if(import.meta.main)check(process.argv.includes('--verify'))
