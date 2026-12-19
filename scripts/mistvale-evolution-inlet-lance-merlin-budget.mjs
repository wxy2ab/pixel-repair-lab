import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as arena,from,versionFor} from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {root as depth,sealed} from './mistvale-evolution-inlet-lance-merlin-depth.mjs'
import {driver,caps} from './mistvale-evolution-inlet-lance-merlin-student.mjs'
import {fresh,quote,pay,train,collect,totals} from './mistvale-evolution-inlet-lance-merlin-budget-learn.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-budget.mjs')].sort())
export const root=join(home,'lance-merlin-budget',revision)
export const done=j=>existsSync(join(root,'closed-'+j+'.json'))
async function testPlayer(j,y,seat,player){
  const {weights}=await import('./mistvale-evolution-inlet-lance-merlin-school.mjs')
  const {runtime,audit,game}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {source}=await import('./mistvale-evolution-inlet-lance-control.mjs')
  const rt=runtime()
  try{
    const {m}=source(j),net=weights(versionFor(j))
    const one=game(rt,m,seat,driver,{net,player})
    eq([one.data.hash,audit(rt,m,one,seat).repairs],[y.hash,0])
    console.log('replay',j,seat,y.hash)
  }finally{rt.close()}
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  const parent=get(depth,'plan'),base=get(arena,'plan'),limit=base.limit
  eq([parent.split,base.split,parent.parent,base.from],['search','search',digest(base),from])
  assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>from&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  try{
    const protocol={revision,split:'search',from,limit,parent:digest(parent),
      rule:'Historical SEARCH. Freeze policy before seeing any branch. Only complete paid games teach the player. Charge cutoffs. Stop at 2x control instructions. Replay the last requested board in native mode.'}
    save(root,'plan',protocol,verify);console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const state=fresh(),total=totals()
    let chain=digest(protocol),up=digest(parent),control=digest(base)
    for(let j=from;j<n;j++){
      if(stop())return
      const closed=done(j),readonly=closed||verify,tag='closed-'+j
      if(verify)assert.ok(closed)
      while(!sealed(j)){
        if(mode!=='follow'||readonly)throw Error('Unsealed prefix '+j)
        await wait(45000)
        if(stop())return
      }
      const panel=get(arena,tag),t=get(depth,tag)
      eq([panel.j,panel.chain,t.j,t.chain,t.up],[j,control,j,up,digest(panel)])
      control=digest(panel);up=digest(t)
      const {b,seat,view,trials}=panel.record,c=view?.ctx
      const p=quote(state,c,b)
      const d=join(root,'map-'+j),ticket={j,chain,up,seat,b,prior:digest(state),p}
      save(d,'ticket',ticket,readonly)
      const {ys}=t
      eq(ys[0],b)
      eq(ys.length,(trials.follow?.events.length??0)+1)
      eq(!!c,ys.length>1)
      if(c){
        eq([trials.follow.events[0].ctx,ys.at(-1)],[c,trials.follow.y])
        eq(ys[1],panel.record.results[panel.record.selections[trials.follow.events[0].branch]])
      }
      const execute=k=>{const count=Math.min(k,ys.length-1);return {count,y:ys[count]}}
      const y=execute(p.selected).y
      if(mode==='replay'&&j===n-1)await testPlayer(j,y,seat,state.player)
      const runs={fixed:pay(b,c?caps:[],execute),reverse:pay(b,c?caps.slice().reverse():[],execute),
        learned:pay(b,p.queue,execute)}
      train(state,c,b,p,runs.learned)
      collect(total,b,y,ys,runs)
      save(d,'policy',state,readonly)
      const item={j,chain,up,ticket:digest(ticket),p,played:y,runs,total,state:digest(state)}
      save(root,tag,item,readonly)
      chain=digest(item)
      if(!closed&&(j<51||(j+1)%8===0||j===n-1))console.log(j,JSON.stringify(total))
    }
    if(n===limit)save(root,'summary',{chain,total,state:digest(state)},verify)
    console.log('through',n,chain,JSON.stringify(total))
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??360))
