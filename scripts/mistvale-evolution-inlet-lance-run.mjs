// Separate from the first two pilots so their exact controls stay frozen.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as teacher} from './mistvale-evolution-inlet-rung-loop.mjs'
import {runtime,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,eligible,control,trial,setup} from './mistvale-evolution-inlet-lance-panel.mjs'
import {plans,surge} from './mistvale-evolution-inlet-lance-bank.mjs'
export const revision=version([...sources('mistvale-evolution-inlet-lance-run.mjs')].sort())
export const root=(name,rule)=>join(home,'lance-run',revision,name,rule)
export async function run(mode,name,rule,n=360){
  assert.ok(Object.hasOwn(plans,name)&&['run','verify','replay','follow'].includes(mode))
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=360)
  const verify=['verify','replay'].includes(mode)
  const base=setup('convoy',rule).plan
  const dir=root(name,rule),plan={...base,revision,name,settings:plans[name],control:digest(base)}
  const unlock=verify?()=>{}:lock(dir)
  let rt
  try{
    save(dir,'plan',plan,verify)
    rt=runtime()
    const stop=()=>!verify&&existsSync(join(dir,'STOP'))
    let chain=digest(plan),count=0
    console.log(dir)
    for(let i=0;i<n;i++){
      const j=plan.order[i],tag='closed-'+i,closed=existsSync(join(dir,tag+'.json'))
      while(!existsSync(join(teacher,'closed-'+j+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Missing source '+j)
        await wait(25000)
      }
      if(stop())return
      const src=source(j),{m,stamp}=src,d=join(dir,'map-'+j)
      let key=null,rows=[]
      if(eligible(m,rule)){
        const ticket={j,i,m,stamp,chain,name}
        save(d,'ticket',ticket,closed||verify)
        key=digest(ticket)
        const ref=control(src)
        assert.equal(audit(rt,m,ref).repairs,0)
        for(const seat of m.seats){
          if(stop())return
          const r=trial(rt,d,key,m,ref,seat,name,surge,plans[name],closed&&!verify?'verify':mode)
          rows.push(r)
          if(!closed)console.log('seat',j,seat,+r.b.win,+r.y.win,r.y.rounds,r.y.losses,r.first,r.actions,r.fires)
        }
        count+=rows.length
        console.log('closed',j,count)
      }
      const s={j,i,stamp,chain,key,rows,count}
      save(dir,tag,s,closed||verify)
      chain=digest(s)
    }
    if(n===360)save(dir,'summary',{chain,count},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode,name,rule,count]=process.argv.slice(2)
  await run(mode?.slice(2),name,rule,count?Number(count):undefined)
}
