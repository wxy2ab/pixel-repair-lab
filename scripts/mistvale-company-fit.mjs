import {M,round} from './mistvale-company-runtime.mjs'
import {mix} from './mistvale-q-runtime.mjs'
await import('../games/mistvale/q-company-model.js')

const gamma=.99,lambda=.75
const n=M.companyNames.length
// The terminal payoff includes time to finish, with a small amount of
// progress credit on losses. Intermediate targets mix Monte Carlo evidence
// with masked-free Double Q (every company has a legal fallback).
export function continuation(realized,online,frozen){
  const best=online.indexOf(Math.max(...online))
  return gamma*(lambda*realized+(1-lambda)*frozen[best])
}
export function prepare(rows){
  const dim=rows[0].trials[0].path[0].x.length
  const groups=[]
  for(const r of rows){
    const seen=new Set(),episodes=[]
    if(r.trials.length<2||r.trials.length>n+1+32)throw Error('Incomplete retries')
    for(const t of r.trials){
      if(!t.path.length||t.path.length!==t.moves.length||t.won!==(t.score>0)||Math.abs(t.score)>1)
        throw Error('Invalid outcome')
      const sequence=t.moves.join(',')
      if(seen.has(sequence))throw Error('Duplicate plan')
      seen.add(sequence)
      if(JSON.stringify(t.path[0].x)!==JSON.stringify(r.trials[0].path[0].x))throw Error('Different start')
      for(const [i,v] of t.path.entries()){
        if(v.x.length!==dim||!v.x.every(Number.isFinite)||t.moves[i]!==v.a||!M.companyNames[v.a])
          throw Error('Invalid decision')
      }
      episodes.push(t)
    }
    const preferences=[]
    if(r.best!==undefined){
      const winner=episodes[r.best]
      if(!winner||episodes.some(t=>t.score>winner.score))throw Error('Invalid incumbent')
      for(const other of episodes){
        const gap=winner.score-other.score
        if(gap<.02)continue
        // Compare the first decision where these two histories disagree.
        // The same prefix guarantees identical public observations even
        // when the actual number of strikes in the two suffixes differs.
        const j=winner.moves.findIndex((a,k)=>a!==other.moves[k])
        const positive=winner.path[j],negative=other.path[j]
        if(!positive||!negative||JSON.stringify(positive.x)!==JSON.stringify(negative.x))throw Error('Not a shared state')
        preferences.push({x:positive.x,good:positive.a,bad:negative.a,gap})
      }
    }
    groups.push({index:r.index,episodes,preferences})
  }
  return {groups,dim}
}
export function diagnostics(rows){
  const games=rows.flatMap(r=>r.trials)
  const count=f=>rows.filter(f).length
  const options=M.companyNames.map((name,i)=>{
    const sample=games.filter(g=>g.path[0].a===i)
    return {name,attempts:sample.length,wins:sample.filter(g=>g.won).length}
  })
  return {maps:rows.length,attempts:games.length,turns:games.reduce((n,t)=>n+t.path.length,0),
    commands:games.reduce((n,t)=>n+t.commands,0),firstWin:count(r=>r.trials[0].won),
    solved:count(r=>r.trials.some(t=>t.won)),improved:count(r=>r.trials.some(t=>t.score>r.trials[0].score)),
    unsolved:rows.filter(r=>!r.trials.some(t=>t.won)).map(r=>r.index),options}
}

function validate(net,data){
  let total=0,count=0,good=0,compared=0
  const cache=[]
  for(const {episodes} of data.groups){
    const picks=[]
    for(const {score,path} of episodes){
      let ret=score
      for(let i=path.length-1;i>=0;i--){
        const {x,a}=path[i]
        const q=M.companyForward(x,net,cache)[a]
        total+=(q-ret)**2
        count++
        if(i===0)picks.push({q,ret,a})
        ret*=gamma
      }
    }
    for(let i=0;i<picks.length;i++)for(const other of picks.slice(i+1)){
      const diff=picks[i].ret-other.ret
      if(picks[i].a===other.a||Math.abs(diff)<.04)continue
      compared++
      if(diff*(picks[i].q-other.q)>0)good++
    }
  }
  return {rmse:round(Math.sqrt(total/count)),comparisons:compared,accuracy:round(good/Math.max(1,compared))}
}

function member(train,dev,seed,initial){
  const dims=[train.dim,64,32,n]
  let seq=seed
  const random=()=>mix(++seq)/4294967296
  const starts=[0],w=[]
  for(let l=1;l<dims.length;l++){
    starts.push(w.length)
    for(let j=0;j<dims[l];j++){
      for(let i=0;i<dims[l-1];i++)w.push((random()*2-1)*Math.sqrt(3/dims[l-1])*(l===3 ? .32:1))
      w.push(l===3 ? .32:0)
    }
  }
  if(initial){
    if(initial.w.length!==w.length)throw Error('Dimensions changed')
    for(let i=0;i<w.length;i++)w[i]=initial.w[i]
  }
  const net={dims,w},grad=new Float64Array(w.length),m=grad.slice(),v=m.slice()
  const cache=[],evalCache=[],targetCache=[],err=dims.map(d=>new Float64Array(d))
  const forward=M.companyForward
  const epochs=initial?12:18,history=[]
  let step=0,best=Infinity,checkpoint,epoch
  function back(x,a,y,weight,compare=-1){
    cache[0]=x
    const pred=forward(x,net,cache)
    err[3].fill(0)
    // Cross-entropy on (1+return)/2 gives a stable gradient through tanh.
    if(compare<0)err[3][a]=weight*(pred[a]-y)
    else {
      // Logistic pairwise loss supplements the bootstrapped value target.
      // A tie or negligible difference never produces a preference.
      const gain=weight/(1+Math.exp(5*(pred[a]-pred[compare])))
      err[3][a]=-gain*(1-pred[a]**2)
      err[3][compare]=gain*(1-pred[compare]**2)
    }
    for(let l=3;l>=1;l--){
      const prev=cache[l-1],delta=err[l],lower=err[l-1]
      if(l>1)lower.fill(0)
      let k=starts[l]
      for(let j=0;j<delta.length;j++){
        const d=delta[j]
        if(!d){k+=prev.length+1;continue}
        for(let i=0;i<prev.length;i++){
          if(l>1)lower[i]+=w[k]*d
          grad[k++]+=prev[i]*d
        }
        grad[k++]+=d
      }
      if(l>1)for(let i=0;i<prev.length;i++)lower[i]*=1-prev[i]**2
    }
  }
  function update(rate,mass){
    step++
    const corr1=1-.9**step,corr2=1-.999**step
    for(let i=0;i<w.length;i++){
      const d=grad[i]/mass
      m[i]=.9*m[i]+.1*d
      v[i]=.999*v[i]+.001*d*d
      w[i]-=rate*(m[i]/corr1/(Math.sqrt(v[i]/corr2)+1e-8)+.001*w[i])
      grad[i]=0
    }
  }
  // Perturb map weights as a group. Different attempts on one map cannot
  // end up in different data splits or dominate by virtue of retry count.
  const groups=train.groups.map(g=>({...g,weight:.5+random()}))
  for(let ep=1;ep<=epochs;ep++){
    const frozen={dims,w:w.slice()}
    for(let i=groups.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1)),g=groups[i]
      groups[i]=groups[j];groups[j]=g
    }
    let mass=0
    for(const [i,{episodes,weight,preferences}] of groups.entries()){
      for(const {score,path} of episodes){
        let y=score
        const scale=weight/episodes.length
        for(let j=path.length-1;j>=0;j--){
          const {x,a}=path[j]
          // Half of a trajectory's TD mass belongs to its paired opening,
          // the rest to its sequence. Long timeouts cannot swamp wins.
          back(x,a,y,scale*(.5/path.length+(j===0 ? .5:0)))
          if(!j)break
          if(!initial&&ep<=2)y*=gamma
          else y=continuation(y,forward(x,net,evalCache),forward(x,frozen,targetCache))
        }
      }
      for(const {x,good,bad,gap} of preferences)
        back(x,good,0,.35*weight*Math.min(1,gap*3)/preferences.length,bad)
      mass+=weight
      if(i%8===7||i===groups.length-1){
        update((initial ? .00065:.0014)*(1-.75*(ep-1)/epochs),mass)
        mass=0
      }
    }
    const report=validate(net,dev)
    history.push(report)
    const criterion=report.rmse-.14*report.accuracy
    if(ep>=4&&criterion<best){
      best=criterion
      checkpoint={dims,w:w.map(round)}
      epoch=ep
    }
  }
  if(!checkpoint?.w.every(Number.isFinite))throw Error('Invalid weights')
  console.log('Member',seed,'epoch',epoch,history[epoch-1])
  return {net:checkpoint,report:{seed,epoch,history}}
}
export function fit(train,dev,initial){
  const results=[831,1099,2467].map((seed,i)=>member(train,dev,seed+(initial?8000:0),initial?.nets[i]))
  return {model:{nets:results.map(r=>r.net)},report:{gamma,lambda,members:results.map(r=>r.report)}}
}
