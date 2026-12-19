// Parity audit, deliberately selected examples (including a regression).
// Scheduling sees only the reference, the frozen model and live stream.
// Checks against held-out alternative tapes run after the scheduler exits.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {existsSync} from 'node:fs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {root as flow,setup} from './mistvale-evolution-inlet-lookout-flow.mjs'
import {read} from './mistvale-evolution-inlet-lookout-branches.mjs'
import {request} from './mistvale-evolution-inlet-lookout-learn.mjs'
import {online,search} from './mistvale-evolution-inlet-lookout-search.mjs'
import {stream} from './mistvale-evolution-inlet-lookout-native.mjs'

const revision=version([...sources('mistvale-evolution-inlet-lookout-audit.mjs')])
export const root=join(home,'lookout-audit',revision)
const eq=assert.deepEqual
const examples=[[8415,1],[8669,2],[7677,0],[7625,3]]
export function audit(mode){
  assert.ok(['run','verify','rerun'].includes(mode))
  const verify=mode!=='run',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    const {plan,old,models,p}=setup()
    eq(get(flow,'plan'),plan)
    const dir=join(home,'variety',p.variety),config=get(dir,'plan').config
    const spec={revision,split:'search',plan:digest(plan),examples,mode:'board'}
    save(root,'plan',spec,verify)
    const M=native(),list=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [i,seat] of examples){
      if(!verify&&existsSync(join(root,'STOP')))return
      const j=p.ids.findIndex(q=>q[0]===i),b=Math.floor(j/6)
      const folder=join(dir,String(i)),source=get(folder,'plan'),{group,map}=source,key=digest(source)
      eq([source.split,map.i,map.terrain,key],['search',i,p.ids[j][1],get(dir,'map-'+(j+1)).key])
      const ticket=get(flow,'ticket-'+b)
      const c=scene(map.config,seat),base=get(folder,'rows')[seat].results.base
      const params=request(old,models,{c,results:{base}},ticket.decision,'board')
      const name=i+'-'+seat,file=join(root,name+'.json.gz')
      if(!verify&&!existsSync(file)||mode==='rerun'){
        const traces={}
        const run=search(params,k=>{
          const events=traces[k]=[]
          const driver=actor(group,k,config)
          function* record(){
            for(const item of stream(M,mask,map,seat,driver)){
              events.push(item)
              yield item
            }
          }
          return online(record())
        })
        if(!verify)compress(file,{run,traces})
        eq(digest({run,traces}),digest(packed(file)))
      }
      const {run,traces}=packed(file),original=read(j)[seat],rows=get(flow,'rows-'+b)
      eq(digest(rows),get(flow,'closed-'+b).rows)
      const target=rows.find(t=>t.i===i&&t.seat===seat)
      eq([target.base,run],[base,target.calls.board])
      let commands=0,positions=0
      for(const [k,events] of Object.entries(traces)){
        const item=verified(folder,key,map,seat,k)
        eq(item.link,original.links[k])
        eq(events.map(t=>t.command),item.one.data.trace.slice(0,events.length))
        eq(events.filter(t=>t.point).map(({point})=>({...point,x:Object.values(point.x)})),
          original.paths[k].filter(a=>a.spent<=events.length))
        eq(events.filter(t=>t.y).map(t=>t.y),events.length===item.one.data.trace.length?[original.results[k]]:[])
        commands+=events.length;positions+=events.filter(t=>t.point).length
      }
      eq(commands,run.spent)
      const out={i,seat,commands,positions,fixed:target.calls.fixed.best,board:run.best,receipt:digest({run,traces})}
      save(root,name,out,verify);list.push(out);console.log(JSON.stringify(out))
    }
    save(root,'summary',{key:digest(spec),list},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)audit(process.argv[2]?.replace(/^--/,''))
