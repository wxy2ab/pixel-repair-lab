// Small public opening model plus an offline scheduler. A rollout is
// interruptible at paid checkpoints. Its terminal cannot affect any
// priority until the rollout is complete and has been charged in full.
export function family(c){
  return c.slots?'town':c.goal==='eliminate'?'siege':c.n===2?'duel':'multi'
}
const bits=(x,count)=>Array.from({length:count},(_,j)=>+(x===j))
const clamp=(x,m=3)=>Math.min(m,Math.max(-m,x))
const dot=(x,w)=>{
  if(x.length!==w.length)throw Error('Feature width mismatch')
  let y=0
  for(let j=0;j<x.length;j++)y+=x[j]*w[j]
  if(!Number.isFinite(y))throw Error('Nonfinite score')
  return y
}
export function opening(c,kind){
  const n=bits(c.n-2,3),l=+(c.goal==='leaders'),s=+(c.slots===1)
  const main=[1,...n,l,s,l*s]
  if(kind==='coarse')return main
  const r=bits(c.race,6),flags=[c.city,c.first,+(c.fog==='all'),+(c.fog==='off'),c.rich-2,c.size-3]
  const basic=[...main,...bits(c.slots,5),...r,...flags,+(c.trade===1),+(c.craft===1),+(c.train===1)]
  if(kind==='local')return basic
  return [...basic,...[l,s,n[0],n[2]].flatMap(x=>flags.concat(r).map(y=>y*(2*x-1))),
    ...r.map(y=>y*(2*c.city-1))]
}
export function live(models,c,config){
  const entry=models[family(c)],{kind,margin,risk}=config
  const x=opening(c,kind),w=entry.live[kind]
  let best='base',score=margin
  for(const [j,k] of entry.arms.entries()){
    const y=dot(x,w[2*j])-risk*Math.max(0,dot(x,w[2*j+1]))
    if(y>score){score=y;best=k}
  }
  return best
}
export function situation(c,b){
  const round=b.rounds/25,cost=b.actions/1200,algebra=cost/round
  return [...opening(c,'local'),+(b.win),+b.timeout,clamp(round),clamp(cost),clamp(b.losses/32),
    clamp(algebra),clamp(cost/round/c.n*3),+(b.losses===0),+(b.losses<=2),+(b.rounds<13),
    +(b.rounds>36),+(b.rounds>50),+(b.rounds<=22),+(b.actions<300),+(b.actions>=1800)]
}
export function orders(entry,c,b){
  const x=situation(c,b),v=entry.first[+b.win].map(w=>dot(x,w))
  const arms=entry.arms,plans=arms.map((k,j)=>({k,p:Math.max(.01,v[j*2]),cost:Math.max(.25,v[j*2+1])}))
  const order=[],rest=plans.slice()
  let left=2
  while(rest.length){
    const value=a=>a.p/Math.pow(.25+a.cost,.45)-.055*Math.max(0,a.cost-left)
    rest.sort((a,b)=>value(b)-value(a))
    const y=rest.shift()
    order.push(y);left=Math.max(.35,left-y.cost)
  }
  return order
}
export function features(c,b,ref,point){
  const {x,age,round:r,spent}=point,other=ref.find(t=>t.round===r)
  const ratio=spent/b.actions,z=other?.x
  const out=[1,...bits(c.n-2,3),+(c.goal==='leaders'),+(c.slots===1),+(c.slots===0),c.city,
    +(c.fog==='all'),+b.timeout,b.rounds/30,b.actions/1500,b.losses/30,r/24,ratio,
    +(b.losses===0),r/b.rounds,(b.rounds-r)/20,+(r>=b.rounds),+(r>=b.rounds*.75),
    +(r>=b.rounds*.5),+(ratio>=1),+(ratio>=.7),+(ratio>=.4),+(!!other),
    other?(spent-other.spent)/(other.spent+50):0]
  const scales=[12,5,2,.8,.6,.4,.4,1,.8,.5,.3,.4,.4,.5,.5,.5,.5,.3]
  for(let j=0;j<40;j++){
    const size=j<18?r*scales[j]:j<36?age*scales[j-18]:j===39?3:8
    const q=x[j]/Math.max(1,size)
    const delta=z?(x[j]-z[j])/Math.max(1,Math.sqrt(size)):0
    out.push(q,delta)
    if(j>=18)out.push(q*Math.min(1.4,ratio))
  }
  const speed=x[36],power=x[20],army=x[19]
  out.push(+(speed<=1),+(speed<=3),+(army===0),+(power===0),+(x[2]===0),
    power/(1+army),x[3]/(1+x[2]),x[38]/(1+x[37]),x[0]/spent*c.n,
    speed/(x[4]+x[5]+5),x[18]/(age+1)/8,
    ...[.4,.7,1].map(a=>+(speed<=3&&ratio>=a)))
  return out.map(x=>clamp(x))
}
export function forecast(model,c,b,ref,p){
  const v=features(c,b,ref,p)
  const [raw,duration]=model.check[+b.win].map(w=>dot(v,w))
  return {rate:Math.max(.001,raw),cost:Math.max(.05,duration)}
}
export function improves(b,y){
  return !!y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&(y.rounds<b.rounds||y.losses<b.losses))
}
// run(name, available, stop) must return either a paid prefix or a
// completed terminal. Stop decisions never get access to a suffix.
export function search(model,c,base,ref,rule,run,custom=null){
  const cap=2*base.actions
  const queue=custom??orders(model.groups[family(c)],c,base)
  if(new Set(queue.map(t=>t.k)).size!==queue.length)throw Error('Repeated arm')
  const log=[]
  let spent=0,hit=null
  for(const [j,item] of queue.entries()){
    if(spent>=cap||hit||j>=rule.width)break
    const next=j+1<rule.width?queue[j+1]:null,available=cap-spent
    let reason='',offset=0
    const stop=p=>{
      if(reason||p.spent<=offset||p.spent>available)throw Error('Invalid checkpoint')
      offset=p.spent
      if(base.win&&rule.deadline&&p.round>base.rounds)reason='late'
      else if(next&&rule.cut&&p.round>=rule.from&&p.spent<available){
        const left=(available-p.spent)/base.actions
        const target=forecast(model,c,base,ref,p)
        const score=t=>t.rate/(.22+t.cost)*Math.min(1,(left+.08)/t.cost)
        const alt=score({rate:next.p,cost:next.cost})
        if(score(target)<rule.cut*alt)reason='switch'
      }
      return !!reason
    }
    const result=run(item.k,available,stop)
    if(!(Number.isInteger(result.paid)&&result.paid>0&&result.paid<=available&&result.paid>=offset))throw Error('Bad charge')
    spent+=result.paid
    if(reason){
      if(result.paid!==offset||result.y)throw Error('Leaked terminal')
    }else if(!result.y){
      if(result.paid!==available)throw Error('Aborted without a stop')
      reason='cap'
    }else{
      if(result.y.actions!==result.paid)throw Error('Unpaid terminal')
      if(improves(base,result.y))hit=item.k
      reason=hit?'hit':'miss'
    }
    log.push({k:item.k,paid:result.paid,reason})
  }
  return {spent,hit,log}
}
