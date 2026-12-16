// Fitted semi-Markov values. The baseline and intervention share both the
// prefix and the opponent. Estimate continuation value at the first frame
// after the entire program, using models that never trained on that map.
import assert from 'node:assert/strict'
import {M} from './mistvale-v136-runtime.mjs'
import {interventions,digest} from './learn-mistvale-v137.mjs'
import {panel,json,write,hash,won,timeout} from './mistvale-v137-panels.mjs'
import {sha} from './mistvale-parallel.mjs'
await import('../games/mistvale/v137-policy.js')
const sum=(a,f)=>a.reduce((n,t)=>n+Number(f(t)),0)
const avg=(a,f)=>sum(a,f)/Math.max(1,a.length)
const r=x=>Math.round(x*1e7)/1e7
const group=t=>parseInt(sha('mv137/'+t.config.seed).slice(-6),16)%5
const rule=t=>({...t.config,race:t.config.races[t.seat]})
const features=(t,a,i)=>M.v137Features(a[i],a.slice(Math.max(0,i-7),i),rule(t))
export function fit(data,y,lambda){
  const n=data[0].x.length
  const g=Array.from({length:n},(_,i)=>{
    const row=new Float64Array(n+1)
    row[i]=i===0?.0001:lambda
    return row
  })
  for(const t of data){
    const a=t.x
    assert.equal(a.length,n)
    for(let i=0;i<n;i++){
      const w=t.weight*a[i]
      if(!w)continue
      const row=g[i]
      for(let j=0;j<n;j++)row[j]+=w*a[j]
      row[n]+=w*t[y]
    }
  }
  for(let i=0;i<n;i++){
    const v=g[i][i]
    assert.ok(v>0)
    for(let k=i;k<=n;k++)g[i][k]/=v
    for(let j=0;j<n;j++)if(i!==j){
      const w=g[j][i]
      for(let k=i;k<=n;k++)g[j][k]-=w*g[i][k]
    }
  }
  const coefficients=g.map(row=>r(row[n]))
  assert.ok(coefficients.every(Number.isFinite))
  return coefficients
}
function critic(data){
  return {win:fit(data,'win',24),timeout:fit(data,'stall',24)}
}
export function endpoint(t){
  const {result:g,seat}=t
  if(g.winner===seat)return 1+.06*Math.min(1,g.hp[seat]/650)+.04*Math.max(0,1-g.rounds/60)
  if(g.reason!=='timeout'||g.outAt[seat]!==null)return 0
  const share=g.hp[seat]/Math.max(1,sum(g.hp,x=>x))
  return .025+.07*share
}
function bootstrap(t,a,end,v){
  if(a.length<=end)return endpoint(t)
  const [win,stall]=M.v137Value(features(t,a,end),v)
  return win*1.05+stall*.045
}
const choice=(from,to,adapt,floor,cutoff,penalty,uncertainty,protect,urgency)=>
  ({from,to,adapt,floor,cutoff,penalty,uncertainty,protect,urgency})
export const profiles={
  measured:choice(1,41,.53,.042,-.035,.16,.4,.65,.047),
  adaptive:choice(1,41,.85,.032,-.065,.12,.23,.72,.046),
  sustained:choice(16,41,.45,.006,-.025,.12,.19,.68,.023),
  reserve:choice(29,41,.55,.008,-.035,.1,.12,.66,.02),
  patient:{...choice(7,41,.52,.018,.002,.08,.15,.85,.025),wait:true}
}
export function train(){
  const sources={},data=[],base={}
  const get=id=>{
    const a=panel(id)
    sources[id]=json(id).sha
    return a
  }
  for(const set of ['school','extra']){
    const b=base[set]=get(set+'/base')
    assert.equal(json(set+'/base').digest,hash([]))
    for(const t of b){
      const fold=group(t)
      for(const [i] of t.frames.entries())data.push({x:features(t,t.frames,i),
        weight:18/Math.max(14,t.frames.length),fold,win:+won(t),stall:+timeout(t)})
    }
  }
  const held=Array.from({length:5},(_,i)=>critic(data.filter(t=>t.fold!==i)))
  const risk={}
  for(const [i,k] of ['win','stall'].entries()){
    const mean=avg(data,t=>t[k])
    risk[k]={constant:r(mean*(1-mean)),brier:r(avg(data,t=>(t[k]-M.v137Value(t.x,held[t.fold])[i])**2))}
  }
  const windows={},heads={},reports={}
  for(const {start,options} of Object.values(interventions)){
    windows[start]=options
    for(const name of options){
      const samples=[]
      const duration=M.v137Duration(name.replace(/^last-/,''))
      for(const set of start>=29?['school','extra']:['school']){
        const id=set+'/'+name
        const trials=get(id)
        assert.equal(json(id).digest,digest(name))
        for(const t of trials){
          const b=base[set][t.index],v=held[group(b)]
          assert.equal(b.openingHash,t.openingHash)
          assert.deepEqual(t.frames[0],b.frames[start-1])
          const x=features(b,b.frames,start-1),a=[...b.frames.slice(0,start-1),...t.frames]
          const after={seat:b.seat,config:b.config,result:t.result}
          const gain=endpoint(after)-endpoint(b)
          const at=start-1+duration
          const next=bootstrap(after,a,at,v)-bootstrap(b,b.frames,at,v)
          const same=t.actionsSHA256===b.actionsSHA256
          // A no-op has exactly zero advantage, including in the presence
          // of a truncated prefix. Disallow reward for turning draws to losses.
          const lost=won(b)&&!won(after),rescue=timeout(b)&&won(after)
          const value=same?0:.78*gain+.22*next+.08*rescue-.04*lost
          samples.push({x:[...x,...M.v137Value(x,v)],weight:1,fold:group(b),seed:b.config.seed,
            value,loss:+lost,won:+won(after)-won(b),time:+timeout(after)-timeout(b),rescue,same})
        }
      }
      const mean=avg(samples,t=>t.value)
      const maps=Object.values(Object.groupBy(samples,t=>t.seed))
      const error=Math.sqrt(sum(maps,a=>sum(a,t=>t.value-mean)**2))/samples.length
      heads[name]={mean:r(mean),error:r(error),return:fit(samples,'value',80),loss:fit(samples,'loss',110)}
      reports[name]={start,duration,examples:samples.length,maps:maps.length,changed:sum(samples,t=>!t.same),
        wins:sum(samples,t=>t.won),timeouts:sum(samples,t=>t.time),rescues:sum(samples,t=>t.rescue),
        lost:sum(samples,t=>t.loss),mean:r(mean),error:r(error)}
    }
  }
  // At round seven the real alternative to starting the 25-turn company
  // is often to keep mobilizing until round 16. Estimate that difference
  // on the shared round-seven position, including games ending before 16.
  const delayed=new Map(get('school/reserveCorps').map(t=>[t.index,t]))
  const pairs=get('school/council').map(t=>{
    const b=base.school[t.index],v=held[group(b)]
    const early={...b,result:t.result},later={...b,result:delayed.get(t.index)?.result??b.result}
    const x=features(b,b.frames,6)
    return {x:[...x,...M.v137Value(x,v)],weight:1,seed:b.config.seed,
      value:endpoint(early)-endpoint(later)+.08*(timeout(later)&&won(early)),loss:+(won(later)&&!won(early))}
  })
  const mean=avg(pairs,t=>t.value)
  const error=Math.sqrt(sum(Object.values(Object.groupBy(pairs,t=>t.seed)),a=>sum(a,t=>t.value-mean)**2))/pairs.length
  heads.advance={mean:r(mean),error:r(error),return:fit(pairs,'value',100),loss:fit(pairs,'loss',110)}
  const weights={windows,heads,critic:critic(data)}
  write('fit/model',{sources,digest:hash(['operations','sequence','company','policy']),states:data.length,
    examples:sum(Object.values(reports),t=>t.examples),risk,reports,profiles,weights})
  console.table(reports)
  console.log(risk)
}
if(import.meta.main)train()
