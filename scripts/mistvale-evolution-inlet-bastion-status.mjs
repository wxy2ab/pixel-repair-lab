// Read only published pages. Keep diagnostics and prospective SEARCH
// samples distinct. The independent match contributes file counts only.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {home,get,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {status as prior} from './mistvale-evolution-inlet-advance-status.mjs'
import {status as index} from './mistvale-evolution-inlet-bastion-index.mjs'
import {counts} from './mistvale-evolution-inlet-bastion-retry.mjs'
const dir=(k,hash='')=>join(home,'bastion-'+k,hash)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
function pages(d,prefix='block-',start=1){
  let n=start-1
  while(exists(d,prefix+(n+1)))n++
  return Array.from({length:n-start+1},(_,j)=>get(d,prefix+(j+start)))
}
function rolling(d){
  const blocks=pages(d,'closed-'),b=blocks.length,last=blocks.at(-1)
  const next=join(d,'block-'+(b+1)),t=exists(next,'plan')?get(next,'plan'):null
  return {b,active:alive(d),complete:exists(d,'summary'),next:t?.tag??t?.panel,totals:last?.totals,alerts:last?.alerts}
}
function gate(diagnostic){
  const stats={}
  for(const t of pages(dir('gate')).filter(p=>p.diagnostic===diagnostic)){
    for(const [k,n] of Object.entries(t.stats))stats[k]=(stats[k]??0)+n
  }
  return stats
}
export function status(){
  const {polish,defense,repeat,dev,multiplayer}=prior()
  const post=dir('post','f48aab686d0450180813febf838d4b4c9e4b4383a07955e778a6b14e6529b9fa')
  let n=0
  while(exists(join(post,'seat-'+(n+1)),'done'))n++
  const stats=n>2?get(join(post,'seat-'+n),'done').summary:null
  const lord=dir('lord-follow','27fd86890adec12e1e8c19469565b8001a88510a1d43f3bd46c646184dc6580f')
  const trials=pages(lord,'block-',3)
  const challenges=pages(dir('retry')).filter(p=>!p.diagnostic)
  return {polish:polish.totals,repeat,defense,multiplayer:multiplayer.maps,dev,index:index().stats,
    gate:{diagnostic:gate(true),prospective:gate(false)},
    retry:counts(challenges.flatMap(t=>t.traces)),
    lord:{active:alive(lord),prospective:trials.at(-1)?.totals},
    post:{active:alive(post),completed:n,prospective:stats},
    scheduler:rolling(dir('stream','6c94d8aa5e056991b9ed798b64925d12b439e6a44aa602abaf0c1815dded859e')),
    models:rolling(dir('forward','6b1f80af24739f8284de99b68e2e49bca94767982abf3ea801614d93ba066749'))}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
