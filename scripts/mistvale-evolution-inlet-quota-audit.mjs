// Verify each changed seat of a closed SEARCH page against both original
// controller traces, then export a browser decision module for that page.
import assert from 'node:assert/strict'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {constants,setPriority} from 'node:os'
import {build} from 'esbuild'
import {mkdirSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {save as write} from './mistvale-evolution-inlet-purse-web.mjs'
import {root} from './mistvale-evolution-inlet-quota-study.mjs'
import {root as source} from './mistvale-evolution-inlet-shoal-series.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-quota-audit.mjs')].sort())

function details(t,arm,raw){
  const {i,seat,results}=t,dir=join(raw,String(i)),plan=get(dir,'plan')
  const record=get(dir,'rows').find(s=>s.seat===seat)
  eq([plan.split,plan.map.i,record.results],['search',i,results])
  const item=verified(dir,digest(plan),plan.map,arm==='base'?null:seat,arm)
  const {data}=item.one,goal=terminal(data,seat)
  eq([record.links[arm],data.repairs,goal],[item.link,[],results[arm]])
  const spending=data.trace.filter(([k,,a])=>k===seat&&['hireHero','recruit','economy'].includes(a.kind))
  const first=spending.filter(([,r])=>r<=4).map(([,r,a])=>[r,a.op??a.kind,a.type??null])
  const count=k=>spending.filter(([,r,a])=>a.kind===k&&r<=10).length
  return {arm,goal,trace:data.trace,combat:data.combat,link:item.link,first,hire:count('hireHero'),recruit:count('recruit')}
}
function compare(t,raw){
  const {i,seat,routes}=t
  const {trace:x,combat,...a}=details(t,routes.prior,raw)
  const {trace:y,combat:other,...b}=details(t,routes.live,raw)
  eq(combat,other)
  let j=0
  while(j<Math.min(x.length,y.length)&&JSON.stringify(x[j])===JSON.stringify(y[j]))j++
  const offset=j===x.length&&j===y.length?null:j
  if(offset!==null)eq([x[j][0],x[j][1],y[j][0]],[seat,y[j][1],seat])
  return {i,seat,combat,offset,change:offset===null?null:[x[j],y[j]],a,b}
}
async function bundle(live){
  eq(Object.keys(live),['margin'])
  const src="import {dispatch} from './mistvale-evolution-inlet-quota-dispatch.mjs'\n"+
    'const live='+JSON.stringify(live)+'\n'+
    'export const launch=(deps,weights,group)=>dispatch(deps,live,weights,group)'
  const output=await build({stdin:{contents:src,resolveDir:dirname(fileURLToPath(import.meta.url))},
    bundle:true,write:false,format:'iife',globalName:'MistvaleQuota',platform:'browser',target:'es2022',
    metafile:true,legalComments:'none',charset:'utf8'})
  eq(Object.values(output.metafile.outputs)[0].imports,[])
  const text=output.outputFiles[0].text
  assert.doesNotMatch(text,/node:|\b(?:seed|winner|trace|require|process|fetch|XMLHttpRequest|WebSocket|FileReader|Worker|localStorage|import|eval|Function)\b/)
  return text
}
export async function audit(b,verify){
  const current=get(root,'closed-'+b),ticket=get(root,'ticket-'+b),model=get(root,'model-'+b)
  const rows=get(root,'rows-'+b),plan=get(root,'plan'),series=get(source,'plan'),weights=parameters()
  eq([current.ticket,current.rows,ticket.model,plan.baseline,plan.source,current.source],
    [digest(ticket),digest(rows),digest(model),digest(weights),digest(series),digest(get(source,'closed-'+b))])
  eq([plan.split,series.split,ticket.b,current.b,rows.length],['search','search',b,b,108])
  const code=await bundle(model.live)
  const api=new Script(code+'\nMistvaleQuota').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  const raw=join(home,'variety',series.provenance.variety)
  const changed=[]
  for(const t of rows){
    const {c,seat}=t,group=[c.goal,c.slots?'limited':'open',c.n].join('/')
    const v={seat,side:0,round:1,config:{race:c.race,mode:c.city?'city':'field',victory:c.goal,
      richness:c.rich,size:c.size,fog:c.fog,sides:c.n,townLimits:{actions:c.slots,trade:c.trade,
        train:c.train,build:c.build,craft:c.craft}}}
    eq(observe(v),c)
    const calls=[]
    const actor=(g,k)=>{eq(g,group);return ()=>()=>k}
    const driver=api.launch({observe,pick,actor},weights,group)({}, {},()=> 'base',e=>calls.push(e))
    eq([driver(v),driver({...v,round:2}),calls.length,calls[0].prior,calls[0].arm],
       [t.routes.live,t.routes.live,1,t.routes.prior,t.routes.live])
    if(t.routes.live!==t.routes.prior)changed.push(compare(t,raw))
  }
  const receipt={revision,source:digest(current),ticket:digest(ticket),page:b,checked:rows.length,
    changed:digest(changed),browser:digest(code),student:model.live,prior:plan.baseline}
  const dir=join(home,'quota-audit',digest(receipt))
  if(!verify)mkdirSync(dir,{recursive:true})
  write(dir,'quota.js',code,verify)
  save(dir,'changed',changed,verify);save(dir,'receipt',receipt,verify)
  console.log(JSON.stringify({dir,checked:rows.length,changed:changed.length,diverged:changed.filter(t=>t.offset!==null).length}))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [mode,n]=process.argv.slice(2)
  assert.ok(['--run','--verify'].includes(mode)&&Number.isSafeInteger(+n)&&+n>0&&+n<=30)
  await audit(+n,mode==='--verify')
}
