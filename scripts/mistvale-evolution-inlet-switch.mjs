import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {alive} from './mistvale-evolution-inlet-grid.mjs'
import {root as trainer,pair} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {root as films} from './mistvale-evolution-inlet-film.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {load} from './mistvale-evolution-inlet-rescue.mjs'
import {fit,alternatives} from './mistvale-evolution-inlet-switch-model.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-switch.mjs')])
export const root=join(home,'switch',revision)
const methods=['trained','fixed','learned','wide']
const count=(ts,f)=>ts.filter(f).length
export function score(t,model,search){
  const {group,index,active,gate,city,rich,i,seat,x,outcomes:y}=t
  // The gate is drawn from the common, already played reference game.
  const paid=[]
  const [first,second]=pair(search,{group,active,gate,x},a=>{
    assert.ok(paid.length===0?a===active:paid.length===1&&t.arms.includes(a))
    paid.push(a)
    return y[a]
  })
  assert.deepEqual([first,second],t.trained)
  assert.deepEqual(paid,[active,first])
  const q={group,active,gate,index,first,second,city,rich}
  const {notes,...others}=alternatives(model,q,y[active],y[first])
  const choices={trained:second,...others}
  const result={}
  const won=y[active].win,firstWin=y[first].win,free=y.base.win||y.prior?.win||won
  for(const k of methods){
    const next=choices[k]
    assert.ok(t.arms.includes(next)&&![first,active].includes(next))
    const win=firstWin||y[next].win
    result[k]={rescue:!won&&win,coverage:win||free,duplicate:new Set([active,first,next].map(a=>y[a].hash)).size<3}
  }
  return {i,seat,...q,won,firstWin,free,choices,result,notes}
}
export function summary(ts){
  const stats={}
  for(const k of methods){
    const more=count(ts,t=>t.result[k].rescue&&!t.result.trained.rescue)
    const less=count(ts,t=>!t.result[k].rescue&&t.result.trained.rescue)
    stats[k]={rescued:count(ts,t=>t.result[k].rescue),more,less,net:more-less,
      changed:count(ts,t=>t.choices[k]!==t.choices.trained),duplicate:count(ts,t=>t.result[k].duplicate),
      coverage:count(ts,t=>t.result[k].coverage)}
  }
  return {seats:ts.length,failures:count(ts,t=>!t.won),kept:count(ts,t=>t.free),stats}
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    const history=[],all=[]
    let chain=revision
    for(let index=184;index<=through;index++){
      const name='batch-'+index
      for(const parent of [trainer,films]){
        const ready=()=>existsSync(join(parent,name+'.json'))
        while(mode==='follow'&&!ready()&&alive(parent))await wait(20000)
        if(!ready()&&mode==='follow')return
      }
      const model=fit(history,index)
      const {rows,source:stamp}=load(index),dir=join(trainer,String(index),stamp.seal.key)
      const v=get(dir,'positions'),state=get(dir,'models'),spec=get(dir,'plan')
      assert.equal(digest(state),spec.heads)
      assert.equal(digest(v),get(dir,'summary').positions)
      const records=rows.map((t,j)=>{
        const x=v[j].windows[windowFor(t.group)[0]]?.x
        return {...t,x,city:x?.city??-1,rich:x?.rich??-1}
      })
      const tests=records.map(t=>score(t,model,state.search))
      history.push(...records)
      all.push(...tests)
      const stats=summary(tests),cumulative=summary(all),forward=summary(all.filter(t=>t.index>=193))
      const r={revision,index,chain,stamp,model:digest(model),tests,stats,cumulative,forward}
      write(root,name,r,verify)
      chain=digest(r)
      console.log(JSON.stringify({index,chain,totals:methods.map(k=>cumulative.stats[k].rescued),
        net:methods.map(k=>stats.stats[k].net)}))
    }
  }finally{done()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
