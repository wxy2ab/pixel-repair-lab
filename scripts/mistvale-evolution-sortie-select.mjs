// Exact policy search over a finite language. The rule picks at most one
// multi-turn option. All inputs to the rule exist when the game is played.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {fairGrid,fairDir} from './mistvale-evolution-sortie-fair.mjs'
import {project} from './mistvale-evolution-sortie-table.mjs'
import {splits,triggers,validateSortie} from './mistvale-evolution-sortie-rules.mjs'

export function language(){
  const all=[]
  for(const split of splits){
    for(const yes of [...triggers,null])for(const no of [...triggers,null]){
      if(yes===no||split==='all'&&no!==null)continue
      all.push(validateSortie({split,yes,no}))
    }
  }
  return all
}
export function outcomePairs(tables,params){
  return tables.map(t=>({seat:t.seat,seed:t.seed,base:t.baseline,candidate:project(t,params)}))
}
function rank(tables,p){
  const uses={yes:0,no:0}
  let gains=0,losses=0,timeouts=0,changed=0,points=0
  for(const t of tables){
    const current=project(t,p),base=t.baseline
    if(current===base)continue
    uses[t.flags[p.split]?'yes':'no']++
    if(base.hash===current.hash)continue
    changed++
    gains+=Number(current.win&&!base.win)
    losses+=Number(!current.win&&base.win)
    timeouts+=Number(current.timeout)-Number(base.timeout)
    points+=current.score-base.score
  }
  // A sparse exception must not win by changing a single lucky match.
  // The objective is used for ranking, never for promoting a player.
  const support=Math.min(...['yes','no'].filter(k=>p[k]).map(k=>uses[k]))
  const net=gains-losses
  const complexity=Number(p.split!=='all')+.5*Number(!!p.yes&&!!p.no)
  const merit=net-.2*losses-.25*Math.max(0,timeouts)-.5*Math.sqrt(gains+losses)-complexity
  return {params:p,uses,support,changed,gains,losses,net,timeouts,points,merit}
}
export function fit(tables){
  const candidates=language().map(p=>rank(tables,p))
  const supported=candidates.filter(t=>t.support>=12)
  assert.ok(supported.length,'Insufficient examples to compare policies')
  supported.sort((a,b)=>b.merit-a.merit||b.net-a.net||b.points-a.points||b.support-a.support)
  return {tried:candidates.length,supported:supported.length,best:supported[0],
    global:candidates.filter(t=>t.params.split==='all'),top:supported.slice(0,10)}
}
export function searchRules(tables){
  const seeds=new Set(tables.map(r=>r.seed))
  assert.equal(seeds.size,tables.length)
  const result=fit(tables)
  const model={...empty(),sortie:result.best.params}
  const picked=outcomePairs(tables,model.sortie)
  const tests=[],folds=[]
  // Fold membership uses job index only. It is never available to a rule.
  for(let k=0;k<5;k++){
    const train=tables.filter(t=>t.i%5!==k),test=tables.filter(t=>t.i%5===k)
    const {best}=fit(train),pairs=outcomePairs(test,best.params)
    folds.push({k,n:test.length,params:best.params,net:pairs.reduce((s,t)=>
      s+Number(t.candidate.win)-Number(t.base.win),0)})
    tests.push(...pairs)
  }
  const oracle=tables.filter(t=>t.baseline.win||t.attempts.some(a=>a.outcome.win)).length
  return {model,result,oracle,folds,inSample:evaluate(picked),heldOut:evaluate(tests)}
}
export async function select({verify=false}={}){
  const {book,tables}=await fairGrid({stage:1,verify:true})
  const source=version([import.meta.url,'mistvale-v13-auto-gate.mjs'])
  const summary={source,grid:digest(book),...searchRules(tables)}
  const dir=fairDir(1)
  for(const [name,data] of [['selection',summary],['candidate',summary.model]]){
    const file=join(dir,name+'.json')
    if(verify||existsSync(file))assert.equal(digest(read(file)),digest(data))
    else save(file,data)
  }
  return summary
}
if(import.meta.main){
  const s=await select({verify:process.argv.includes('--verify')})
  console.log({model:s.model,oracle:s.oracle,best:s.result.best,
    train:s.inSample.candidate.wins,heldOut:s.heldOut.candidate.wins,
    base:s.heldOut.base.wins,folds:s.folds})
}
