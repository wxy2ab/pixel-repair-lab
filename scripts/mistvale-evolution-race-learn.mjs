// Search knows a completed defeat. Its opponent, random stream, seat,
// map identifier and hidden state never enter an estimator. Pending
// branches expose only a turn that the scheduler has already paid for.
import assert from 'node:assert/strict'

export const names=['once/duo','once/trio','once/hero','once/formation',
  'line','hire','hold','support','growth','reserve','escort']
const clamp=(x,b=1)=>Math.max(-b,Math.min(b,x))
const logistic=x=>1/(1+Math.exp(-clamp(x,15)))
const dot=(a,b)=>a.reduce((s,t,i)=>s+t*b[i],0)
const ratio=(a,b)=>(a-b)/(1+Math.abs(a)+Math.abs(b))

function board(x){
  return [x.score,x.powerLead,ratio(x.power,250),ratio(x.hp,250),x.lordHealth,
    +(x.lordHp===0),x.lordLethal,x.lordDamage/Math.max(15,x.lordHp),x.lordReachRisk/3,
    x.lordKill,x.lordAttack,x.visibleLords?1-x.weakestLordHealth:0,
    x.lordGuards/3,x.lordExits/4,x.lordHealers/2,x.exploredShare,
    x.landContact,x.passLead,x.ridgeLead,x.bridgeLead,x.passGuards/3,(x.ownCover-16)/10,
    x.ownGround/10,x.highFire/3,x.shielded/4,x.trios/3,x.isolated/6,x.heroes/5,
    ratio(x.readyDamage,x.hostileDamage),ratio(x.killTargets,x.atRisk),x.freeShots/5,
    x.gold/60,x.income/24,x.buildings/6,x.project/3,
    x.troopOptions/5,x.potion,x.potionReady,x.remaining/40].map(t=>clamp(t))
}

function terms(arm,f){
  const h=f.direction==='hireHero',u=f.triosBefore!=null,p=!!f.after&&f.style
  return [+(f.reason==='balance'),+(f.reason==='supply'),+(f.reason==='vacancy'),
    +(f.reason==='secure-upgrade'),u?f.incoming/4:0,u?f.screen/4:0,u?(f.gold-f.cost)/40:0,
    +!!f.guard,h?f.screens/4:0,h?f.shooters/5:0,h?f.reserve/40:0,h?f.saving/10:0,
    (f.payback??0)/6,p?(f.after.block-f.before.block)/12:0,p?f.gain/12:0,
    p?(f.after.attack-f.before.attack)/20:0,p?(f.before.exposure-f.after.exposure)/20:0,
    p?(f.after.cooperation-f.before.cooperation)/8:0,
    ...names.map(k=>+(k===arm))].map(t=>clamp(t))
}

// Feature differences are matched by the *same own turn*. After the
// original defeat its final observation is carried forward, with a flag.
export function inputs(q,arm,point=null){
  const {original:o,control:c}=q
  const opt=q.options[arm]
  const initial=c.find(t=>t.round===opt.round)
  assert.ok(initial&&initial.offset<=opt.offset&&opt.offset<o.actions)
  const x=initial.x,last=c.at(-1),relative=opt.offset/o.actions
  const sooner=c.find(t=>t.round>=opt.round+4)??last
  const a=board(x),b=board(sooner.x)
  const opening=[1,(q.players-3),x.city,x.fog,+o.timeout,relative,opt.round/30,
    (last.round-opt.round)/30,Math.log(o.actions/(q.players*500)),o.losses/40,
    last.x.lordHealth,last.x.score,last.x.powerLead,sooner.x.lordLethal,
    ...a.map(t=>t*.5),...b.map((v,i)=>.55*(v-a[i])),...terms(arm,opt.features??{})]
  if(!point)return opening.map(v=>clamp(v,2))
  assert.ok(point.offset>opt.offset&&point.round>opt.round)
  const peer=c.find(t=>t.round===point.round)??last
  const y=board(point.x),z=board(peer.x)
  return [1,q.players-3,x.city,x.fog,+o.timeout,
    (point.round-opt.round)/15,point.offset/o.actions,
    +(point.round>last.round),ratio(point.offset,peer.offset),
    ...y,...y.map((v,i)=>2*(v-z[i])),...y.map((v,i)=>.35*(v-a[i])),
    ...terms(arm,opt.features??{}).map(t=>t*.5)].map(v=>clamp(v,2))
}

// Penalized logistic likelihood for eventual victory, and ridge fit of
// log remaining commands. Coordinate updates retain the linear prediction
// cache. Each trajectory contributes equal total mass at its sampled turns.
function regression(samples,kind,penalty,passes){
  const n=samples.length,d=samples[0].x.length,logit=kind==='win'
  const weights=new Float64Array(d),out=new Float64Array(n)
  const target=Float64Array.from(samples,t=>t[kind])
  const mass=Float64Array.from(samples,t=>t.weight)
  const columns=Array.from({length:d},(_,i)=>Float64Array.from(samples,t=>t.x[i]))
  for(const col of columns)assert.ok(col.every(Number.isFinite))
  for(let pass=0;pass<passes;pass++){
    let change=0
    for(let j=0;j<d;j++){
      const col=columns[j],l2=j?penalty:.01
      let g=-weights[j]*l2,h=l2
      for(let i=0;i<n;i++){
        if(!col[i])continue
        const v=logit?logistic(out[i]):out[i]
        g+=mass[i]*col[i]*(target[i]-v)
        h+=mass[i]*col[i]*col[i]*(logit?v*(1-v):1)
      }
      const step=clamp(g/h,1.5)
      if(Math.abs(step)<1e-7)continue
      change=Math.max(change,Math.abs(step))
      weights[j]+=step
      for(let i=0;i<n;i++)out[i]+=col[i]*step
    }
    if(change<1e-5)break
  }
  assert.ok(weights.every(Number.isFinite))
  return [...weights]
}
function estimate(rows,penalty){
  return {win:regression(rows,'win',penalty,18),cost:regression(rows,'cost',4*penalty,14)}
}
export const probes=[1,3,6,10,15,21,28]
export function fitModel(rows){
  const open=[],roll=[]
  for(const {q,trials} of rows){
    if(q.original.win)continue
    for(const [arm,t] of Object.entries(trials)){
      const mass=3/q.players
      const example=(p,w)=>{
        const remaining=t.result.actions-(p?.offset??0)
        assert.ok(remaining>0)
        return {x:inputs(q,arm,p),weight:w,win:+t.result.win,
          cost:clamp(Math.log(remaining/q.original.actions),3)}
      }
      open.push(example(null,mass))
      const points=t.turns.filter(p=>probes.includes(p.round-q.options[arm].round))
      for(const p of points)roll.push(example(p,mass/points.length))
    }
  }
  assert.ok(open.length&&roll.length)
  return {version:1,open:estimate(open,10),roll:estimate(roll,5),
    stats:{open:open.length,observations:roll.length}}
}
export function predict(model,q,arm,point){
  assert.equal(model.version,1)
  const w=point?model.roll:model.open,x=inputs(q,arm,point)
  assert.ok(w.win.length===x.length&&w.cost.length===x.length)
  const p=logistic(dot(x,w.win))
  const cost=Math.max(point?1:q.options[arm].offset+1,Math.exp(clamp(dot(x,w.cost),3))*q.original.actions)
  return {p,cost}
}
