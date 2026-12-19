// SEARCH-only counterfactual. Reuse frozen R1/R5 proposals and the
// budget for each group. Compare independent stage credit and extra
// exploration for the opening on the same proposals.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as relay,schedule,step} from './mistvale-evolution-inlet-lance-kestrel-relay.mjs'
import {root as wave} from './mistvale-evolution-inlet-lance-kestrel-wave.mjs'
import {reader} from './mistvale-evolution-inlet-lance-kestrel-schedule.mjs'
import {pages} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'
import {pool,stats} from './mistvale-evolution-inlet-lance-kestrel-pool.mjs'
import {keyed} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {empty,allow,decay,decide,priority,teach} from './mistvale-evolution-inlet-lance-kestrel-credit.mjs'

export const revision=version([...sources('mistvale-evolution-inlet-lance-kestrel-counter.mjs')].sort())
export const root=join(home,'lance-kestrel-counter',revision)
const eq=assert.deepEqual,methods=['standard','targeted']
function add(t,fields){
  for(const [k,v] of Object.entries(fields))t[k]=(t[k]??0)+v
  return t
}
function summary(rows){
  return keyed(methods,m=>rows.reduce((s,t)=>add(s,t.totals[m]),{}))
}
function proposal(p,v,banks){
  const {c,incumbent:b}=v,a=p.starts[p.active],last=p.moves.auto
  eq([p.moves.keep,p.moves[p.active]],[b,last])
  return {b,a,last,boost:priority(banks.targeted,c,b,a),
    players:keyed(methods,m=>decide(banks[m],c,b,a,last)),
    early:keyed(methods,m=>allow(banks[m],c,'early',b,a)?a:b)}
}
function observe(out,bank,view,decision,arm,trial,ys){
  const {b,a,last}=decision,orig=ys[b],chosen=ys[arm],raw=ys[last],first=ys[a]
  const paid={...trial.results,[b]:trial.b}
  eq(orig,trial.b)
  for(const [k,t] of Object.entries(paid))eq(ys[k],t)
  const early=teach(bank,view.c,'early',b,a,paid),late=teach(bank,view.c,'late',a,last,paid)
  const lost=orig.win&&!raw.win
  add(out,{seats:1,keep:+orig.win,raw:+raw.win,selected:+chosen.win,gain:+(!orig.win&&chosen.win),
    lost:+(orig.win&&!chosen.win),saved:+(chosen.win&&!raw.win),missed:+(!chosen.win&&raw.win),
    possible:+(!orig.win&&Object.values(ys).some(y=>y.win)),timeout:+chosen.timeout,
    rawGain:+(!orig.win&&raw.win),rawLost:+lost,rawLostPaid:+(lost&&!!paid[last]),
    earlyLoss:+(lost&&a!==b&&!first.win),lateLoss:+(lost&&first.win),
    onlyOriginal:+(lost&&Object.values(ys).filter(y=>y.win).length===1),
    earlyChanges:+(a!==b),earlyLearned:+early,lateChanges:+(last!==a),lateLearned:+late})
}
export function run(n,verify=false){
  const write=(k,v)=>save(root,k,v,verify),input=pages(n),p=get(relay,'plan'),base=get(wave,'plan')
  eq([p.split,base.split,p.upstream],['search','search',digest(base)])
  const plan={revision,split:'search',relay:digest(p),wave:p.upstream,fresh:12,
    rule:'No fitting on map network warm-up. Start stage credit on calibration. Replay identical quotes or boost proposed first move. Both keep the original group scheduling and budget. Pages up to 11 are retrospective.'}
  write('plan',plan)
  console.log(root)
  let chain=digest(plan),up=plan.relay,quotes=plan.wave
  const banks=keyed(methods,empty),rates={},history=[],later=[],future=[]
  for(const page of input){
    const {tag,group,views,maps}=page
    const primary=get(relay,'commit-'+tag),source=get(wave,'commit-'+tag)
    eq([primary.chain,primary.input,source.chain,source.stamp],[up,page.stamp,quotes,page.stamp])
    const choices=views.map(({view:v},k)=>proposal(primary.picks[k],v,banks))
    const ticket={chain,tag,up,quotes,before:digest(banks),choices}
    write('commit-'+tag,ticket)
    const labels=page.reveal(),blocks=[]
    for(const bank of Object.values(banks))decay(bank)
    for(const [key,list] of Map.groupBy(maps,m=>m.length+'/'+m[0].view.c.goal)){
      const id=tag+'-'+blocks.length,offer=get(wave,'offer-'+id),w=get(wave,'closed-'+id)
      const r=get(relay,'closed-'+id),mode=schedule(list[0].length,rates[key])
      eq([offer.chain,w.chain,w.ticket,r.chain,r.up,offer.key,r.row.mode,offer.offers.map(b=>b.id)],
        [quotes,quotes,digest(offer),up,digest(w),key,mode,list.map(m=>m[0].i)])
      const totals=keyed(methods,()=>({})),runs={}
      for(const m of methods){
        const orders=offer.offers.map((board,i)=>{
          const rows=list[i]
          const offers=board.offers.map((o,seat)=>{
            const {k,view}=rows[seat],p=choices[k]
            eq([o.c,o.incumbent,o.b],[view.c,p.b,labels[k][p.b]])
            if(m==='standard')return o
            return {...o,quotes:o.quotes.map(q=>q.arm===p.a?{...q,priority:q.priority*p.boost}:q)}
          })
          return {...board,offers,read:reader(rows.map(t=>labels[t.k]))}
        })
        const run=pool(orders,mode,offer.explore)
        if(m==='standard'){
          eq([digest(run),run.timeline],[r.evidence,w.proof[mode]])
          rates[key]=step(rates[key],run.boards)
          eq(rates[key],r.state)
        }
        runs[m]={timeline:run.timeline,proof:digest(run)}
        for(const [i,rows] of list.entries()){
          const board=run.boards[i]
          add(totals[m],stats(board))
          if(group==='train')continue
          for(const {k,seat,view} of rows)
            observe(totals[m],banks[m],view,choices[k],choices[k].players[m],board.rows[seat],labels[k])
        }
        eq(totals[m].cap,r.row.auto.cap)
        assert.ok(totals[m].spent<=totals[m].cap)
      }
      quotes=digest(w);up=digest(r)
      const row={id,key,mode,runs,totals}
      blocks.push(row)
      if(group==='grid'||group==='series')history.push(row)
      if(group==='later')(Number(tag.slice(7))<=11?later:future).push(row)
    }
    const a=get(relay,tag),q=get(wave,tag)
    eq([a.chain,a.pre,q.chain,q.pre,a.up],[up,digest(primary),quotes,digest(source),digest(q)])
    up=digest(a);quotes=digest(q)
    const closed={tag,chain,up,quotes,ticket:digest(ticket),blocks,model:digest(banks)}
    write(tag,closed)
    chain=digest(closed)
    if(group!=='later')continue
    const j=Number(tag.slice(7)),t=get(relay,'through-'+j)
    eq([t.chain,t.up],[up,quotes])
    const h=summary(history),recent=summary(later),newer=summary(future)
    eq([h.standard.seats,h.standard.raw,h.standard.rescued],[1080,t.history.all.live.wins,t.history.all.auto.rescued])
    if(j>11)eq(newer.standard.seats,72*(j-11))
    write('policy-'+j,banks)
    const result={chain,j,model:digest(banks),up,history:h,recent,future:newer,page:summary(blocks)}
    write('through-'+j,result)
    console.log(j,chain,JSON.stringify(result.page))
  }
}
if(import.meta.main){
  const mode=process.argv[2],n=Number(process.argv[3]??11),verify=mode==='--verify'
  assert.ok(['--run','--verify','--follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=30)
  const unlock=verify?()=>{}:lock(root)
  try{
    if(mode!=='--follow')run(n,verify)
    else{
      let last=9
      while(last<n&&!existsSync(join(root,'STOP'))){
        let next=last
        while(next<n&&existsSync(join(relay,'through-'+(next+1)+'.json')))next++
        if(next>last){run(next);last=next}
        if(last<n)await sleep(60000)
      }
    }
  }finally{unlock()}
}
