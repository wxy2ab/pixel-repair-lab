// Select mechanical edge cases from warm-up only, including repeated
// improvement, a partial replay, and crossing two different cut points.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as ext} from './mistvale-evolution-inlet-ferry-extension.mjs'
import {extra} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {root as source,warm} from './mistvale-evolution-inlet-ferry-transfer.mjs'
import {optimize} from './mistvale-evolution-inlet-ferry-native.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-proof.mjs')])
export const root=join(home,'ferry-proof',revision)
const eq=assert.deepEqual
export const cases=[[7425,1],[7041,0],[7443,0],[7572,1]]
export function run(mode){
  assert.ok(['run','verify','audit'].includes(mode))
  const verify=mode!=='run',plan={revision,transfer:digest(get(source,'plan')),cases,split:'search'}
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native(),stats=[]
    undo=installKnownForts(M)
    mask=protectedView(M)
    for(const [i,seat] of cases){
      const ctx=context(i,seat),ticket=get(join(source,String(i)),'proposal')
      const {j}=ticket,order=ticket.pred[seat].order,id=i+'-'+seat
      assert.ok(j<warm)
      const closed=existsSync(join(root,id+'.json'))
      if(mode==='verify'||!closed){
        assert.notEqual(mode,'audit')
        save(root,id,optimize(M,mask,ctx,seat,order),closed||verify)
      }
      const item=get(root,id),page=get(source,'done-'+j)
      eq([page.ticket,page.batch[seat].runs.shift],[digest(ticket),item.call])
      eq(digest(item.prefix),digest(ctx.base.trace.slice(0,item.prefix.length)))
      let spent=item.prefix.length
      for(const {name,trace,cut,room,result,y} of item.branches){
        const dir=extra.some(a=>a.name===name)?ext:panel
        const f=join(dir,String(i),cut?'forks':'games',[i,seat,name].join('-')+'.json.gz')
        const data=packed(f).one.data
        eq(digest(data.trace.slice(cut,cut+room)),digest(trace))
        eq(data.trace.length<=cut+room,!!result)
        if(result){eq(result,data.result);eq(terminal(data,seat),y)}
        else eq(y,undefined)
        spent+=trace.length
      }
      eq(spent,item.call.spent)
      const row={i,seat,spent,limit:2*ctx.base.trace.length,hash:digest(item),best:item.call.best}
      stats.push(row)
      console.log(JSON.stringify(row))
    }
    save(root,'summary',{plan:digest(plan),stats},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
