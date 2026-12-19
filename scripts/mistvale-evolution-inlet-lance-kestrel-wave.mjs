// Combine only four maps per same-size same-goal block. The paid lane
// controls its own scheduling on the next block and policy on the next page.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {empty,rank,learn as update,player} from './mistvale-evolution-inlet-lance-starling-learn.mjs'
import {routes} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {contrast} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'
import {pins,weights,pages,strong,ready} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'
import {menu,keyed} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {prepare,propose} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {init,quote,learn,reader} from './mistvale-evolution-inlet-lance-kestrel-schedule.mjs'
import {build,exportPlayer,commit,feedback} from './mistvale-evolution-inlet-lance-kestrel-train.mjs'
import {modes,pool,stats} from './mistvale-evolution-inlet-lance-kestrel-pool.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-kestrel-wave.mjs')].sort())
export const root=join(home,'lance-kestrel-wave',revision)
const plan={revision,pins,split:'search',pilot:10,first:11,
  protocol:'Lock prior public R1 and R5 plans, price each block, then execute. Four maps, same objective and player count. All seven orderings for measurement. Only the advance pick trains the models, including its dry-spell recovery.'}
function aggregate(out,v){
  for(const [k,n] of Object.entries(v))out[k]=(out[k]??0)+n
  return out
}
const groups=[...modes,'auto']
const play=['keep','base','routed','together','guard','late','gated','neural','field','net','auto']
function series(records){
  const search=keyed(groups,()=>({})),matches=keyed(play,()=>({})),decisions={}
  for(const r of records){
    for(const m of groups)aggregate(search[m],r.search[m])
    for(const k of play)aggregate(matches[k],r.play[k])
    decisions[r.pick]=(decisions[r.pick]??0)+1
  }
  const interval=contrast(records.map(r=>r.search.auto.hits-r.search.local.hits))
  return {blocks:records.length,decisions,search,matches,interval}
}
function totals(rs){
  return {all:series(rs),duel:series(rs.filter(t=>t.n===2)),multi:series(rs.filter(t=>t.n>2))}
}
function measure(bucket,moves,ys){
  const b=ys[moves.keep]
  for(const k of play){
    const y=ys[moves[k]]
    aggregate(bucket[k],{n:1,wins:+y.win,won:+(!b.win&&y.win),lost:+(b.win&&!y.win),changed:+(b.hash!==y.hash),timeouts:+y.timeout})
  }
}
function transfer(model,map){
  const matches=keyed(play,()=>({})),tickets=[]
  for(const {view:v,results,stamp,idx,seat,j} of strong()){
    const {moves,starts}=propose(model,v,prepare(map,v))
    tickets.push({stamp,idx,seat,j,starts,moves})
    measure(matches,moves,results)
  }
  return {matches,tickets}
}
export function choose(n,h){
  if(n===2)return 'round'
  // A block with no new solution or few conversions shifts the next
  // allocation toward losses. Otherwise allow a second improvement.
  if(!h||h.dry||h.converted<.55)return 'rescue'
  return 'refine'
}
export function advance(h,boards){
  const rows=boards.flatMap(t=>t.rows).filter(t=>!t.b.win)
  const rescued=rows.filter(t=>t.hits).length
  const rate=rescued/Math.max(1,rows.length)
  return {dry:rescued===0?(h?.dry??0)+1:0,converted:h?.converted===undefined?rate:.5*h.converted+.5*rate}
}
function bid(jobs,cost,price,picks,labels){
  return jobs.map(m=>{
    const offers=m.map(({view:v,k,seat})=>{
      const {incumbent,c}=v,b=labels[k][incumbent],t={seat,c,incumbent,b},p=picks[k]
      const qs=c.n===2?menu.filter(a=>a!==incumbent).map(arm=>({arm,cost:b.actions,value:.22})):rank(price,v,b,seat)
      const quotes=qs.map(q=>quote(cost,t,q,p.ctx.pred.find(w=>w.arm===q.arm),p.starts[p.active]))
      return {...t,quotes}
    })
    return {id:m[0].i,terrain:m[0].terrain,offers}
  })
}
export function run(n,verify=false){
  const write=(key,value)=>save(root,key,value,verify)
  const input=pages(n),map=weights(),s=build(input.filter(t=>t.group==='train').flatMap(t=>t.views.map(r=>r.view)))
  const cost=init(),price=empty(),health={},history=[],pilot=[],future=[]
  write('plan',plan);console.log(root)
  let chain=digest(plan)
  for(const p of input){
    const {tag,group,views,stamp}=p,model=exportPlayer(s)
    const picks=views.map(({view:v})=>{
      const ctx=prepare(map,v)
      return {ctx,...commit(model,v,ctx)}
    })
    const pre={chain,tag,stamp,policy:digest(model),picks}
    write('commit-'+tag,pre)
    const labels=p.reveal(),blocks=[]
    for(const [key,jobs] of Map.groupBy(p.maps,m=>m.length+'/'+m[0].view.c.goal)){
      const n=jobs[0].length,pick=choose(n,health[key]),index=tag+'-'+blocks.length
      eq(jobs.length,4)
      const offers=bid(jobs,cost,price,picks,labels)
      const explore=cost.stale>=3?cost.probes:-1
      const ticket={chain,tag,key,pick,explore,offers}
      write('offer-'+index,ticket)
      const results=keyed(modes,mode=>pool(offers.map((t,i)=>({...t,
        read:reader(jobs[i].map(a=>labels[a.k]))})),mode,explore))
      const run=results[pick]
      const search=keyed(modes,m=>{
        eq(results[m].cap,run.cap)
        return results[m].boards.reduce((a,b)=>aggregate(a,stats(b)),{})
      })
      search.auto=search[pick]
      const matches=keyed(play,()=>({}))
      for(const [i,rows] of jobs.entries()){
        const board=run.boards[i]
        eq(board.id,rows[0].i)
        for(const {view:v,k,seat} of rows){
          const q=board.rows[seat],known={...q.results,[q.incumbent]:q.b}
          feedback(s,v,picks[k],known,group!=='train')
          measure(matches,picks[k].moves,labels[k])
        }
        learn(cost,offers[i].offers,{...board,exploring:explore>=0})
        if(n!==2){
          const vs=rows.map(t=>t.view),current=player(price)
          update(price,vs,vs.map(v=>routes(current,v)),board.rows)
        }
      }
      health[key]=advance(health[key],run.boards)
      const row={tag,key,n,pick,search,play:matches}
      const closed={chain,ticket:digest(ticket),row,proof:keyed(modes,m=>results[m].timeline),
        paid:run.boards,health:health[key],labels:s.observations}
      write('closed-'+index,closed)
      chain=digest(closed);blocks.push(row)
    }
    eq(blocks.length,6)
    if(['grid','series'].includes(group))history.push(...blocks)
    if(tag==='series-10')pilot.push(...blocks)
    if(group==='later'&&tag!=='series-10')future.push(...blocks)
    const policy=exportPlayer(s),page={tag,chain,pre:digest(pre),policy:digest(policy),labels:s.observations,boards:cost.boards}
    write(tag,page);chain=digest(page)
    if(group!=='later')continue
    const j=Number(tag.slice(7)),optimizer={cost,price,health}
    eq([history.length,pilot.length,future.length],[90,6,6*(j-10)])
    write('policy-'+j,policy);write('optimizer-'+j,optimizer)
    const probe=j===10?transfer(policy,map):null
    if(probe)write('transfer',probe)
    const report={j,chain,policy:digest(policy),optimizer:digest(optimizer),transfer:probe&&digest(probe),
      boards:cost.boards,labels:s.observations,active:policy.active,history:totals(history),pilot:totals(pilot),future:totals(future)}
    write('through-'+j,report)
    console.log(j,chain,report.labels,report.history.all.search.auto,report.active)
  }
}
if(import.meta.main){
  const mode=process.argv[2],n=Number(process.argv[3]??10),verify=mode==='--verify'
  assert.ok(['--run','--verify','--follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=30)
  const unlock=verify?()=>{}:lock(root)
  try{
    if(mode!=='--follow')run(n,verify)
    else{
      let last=9
      while(last<n&&!existsSync(join(root,'STOP'))){
        let next=last
        while(next<n&&ready(next+1))next++
        if(next>last){run(next);last=next}
        if(last<n)await wait(45000)
      }
    }
  }finally{unlock()}
}
