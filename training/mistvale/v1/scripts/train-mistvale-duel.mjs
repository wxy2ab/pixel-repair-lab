// node scripts/train-mistvale-duel.mjs --write
// Single threaded, dependency-free. Evaluation seeds never enter the fit.
// --verify recomputes training and every evaluation game without writing.
// --dev --scale=0.01 runs a short regression on a separate development split.
import {writeFile,readFile} from 'node:fs/promises'
for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine','super-duel'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const arg=(key,n)=>Number(process.argv.find(a=>a.startsWith('--'+key+'='))?.split('=')[1]??n)
const batch=250,scale=arg('scale',1)
const output=new URL('../games/mistvale/duel-weights.js',import.meta.url)
const development=process.argv.includes('--dev')
const testStart=development?1000001:2000001
if(!Number.isFinite(scale)||scale<.01||scale>10)throw Error('Use --scale=0.01 to 10')
if((scale!==1||development)&&process.argv.includes('--write'))throw Error('Only the complete curriculum can replace shipped weights')
const round=n=>+n.toFixed(6)
const dice=seed=>n=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return Math.floor((seed/4294967296)*n)
}
const troops=M.unitTypes.filter(t=>t!=='leader'&&!M.creatures[t])
// Each stage adds an independent problem. Retain previously sampled
// transitions across stages instead of forgetting the simpler openings.
const basics=['infantry','archer','rider','mage']
const curriculum=[
  {id:'plain',games:750,units:basics,terrain:['........'],size:2},
  {id:'cover',games:1250,units:[...basics,'groveblade','ironwall','runist','thornbow'],
    terrain:['..fffhhh','...brccf','...rvbfh'],size:2},
  {id:'crossfire',games:1750,units:troops,terrain:['.....fhr','..fffhhh','...brccf','...rvbfh'],size:3,promote:true},
  {id:'uneven',games:2250,units:troops,terrain:['.....fhr','..fffhhh','...brccf','...rvbfh'],promote:true,gear:true},
]
function arena(seed,lesson){
  const rand=dice(Math.imul(seed,2654435761)),w=7,h=6
  const palette=lesson.terrain[rand(lesson.terrain.length)]
  const tiles=Array.from({length:h},()=>Array.from({length:w},()=>palette[rand(palette.length)]).join(''))
  const spawns=[]
  for(const side of [0,1]){
    const x=side?5:1
    spawns.push({side,type:'leader',x,y:2+rand(2),z:0})
    for(let i=0,n=lesson.size?lesson.size-1:1+rand(2);i<n;i++)
      spawns.push({side,type:lesson.units[rand(lesson.units.length)],x:x+(side?-1:1),y:i?4:1,z:0,branch:!lesson.promote||rand(4)?0:1+rand(2)})
  }
  const map={w,h,tiles,layers:[{w,h,z:0,tiles}],spawns,gold:[0,0],recruits:[],loot:[],portals:[],veterans:[],
    limit:6,mission:'commander',treasure:{x:0,y:0,z:0,item:'crown'}}
  const s=M.newGame(M.chapters.push(map)-1,Math.imul(seed,2246822519)>>>0)
  for(const u of s.units){
    u.hp=Math.ceil(u.hp*(50+rand(51))/100)
    if(lesson.gear&&!u.side&&!rand(3))u.gear=['prism','cloak','lamellar','keenlens','moonquartz'][rand(5)]
  }
  // Split initiative so the learner must also recover from a first blow.
  s.round=1+rand(4)
  if(rand(2))step(s,{kind:'end'})
  return s
}

// A compact skirmish policy shared by training and paired evaluation.
// Keep up to three legal firing positions per pair before costly forecasts.
function choices(s){
  const own=s.units.filter(u=>u.side===s.side&&!u.acted)
  const foes=s.units.filter(v=>v.side!==s.side)
  const home=s.units.find(w=>w.side===s.side&&w.type==='leader')
  const rows=[]
  for(const u of own){
    const r=M.stats(u),lord=u.type==='leader'
    const stays=lord&&s.units.some(v=>v.side===u.side&&v!==u)
    const places=stays?[u]:[u,...M.moves(s,u.id,true)]
    for(const v of foes){
      const points=places.filter(p=>M.inReach(s,p,v,r.reach)).map(p=>{
        const a=p===u?u:{...u,x:p.x,y:p.y,z:0,mp:u.mp-p.cost}
        const terrain=M.evasion(s,a)
        const quality=terrain-(p.cost??0)-M.distance(a,v)*2
        return {a,terrain,quality}
      }).sort((a,b)=>b.quality-a.quality).slice(0,3)
      for(const {a,terrain} of points)for(const [i,weapon] of r.attacks.entries()){
        if(M.distance(a,v)>weapon.reach)continue
        const odds=M.forecast(s,a,v,weapon),risk=M.exchangeOdds(a,v,odds)
        const alarm=M.distance(v,home)<=M.stats(v).reach+1?17:0
        const score=terrain*.14+alarm+(v.type==='leader'?24:0)+risk.dealt+22*risk.kill-
          (lord?1.2:.85)*risk.taken-(lord?74:26)*risk.loss+(a===u?2:0)
        rows.push({u,a,v,i,odds,risk,score,terrain})
      }
    }
  }
  const top=rows.sort((a,b)=>b.score-a.score).slice(0,12)
  for(const pick of top){
    const {u,a,v,risk}=pick
    let harm=0,follow=0,count=0
    for(const foe of foes){
      const hits=M.stats(foe).attacks.filter(k=>M.inReach(s,foe,a,k.reach))
      if(!hits.length)continue
      const hit=Math.max(...hits.map(k=>M.expected(M.forecast(s,foe,a,k).attacker)))*(foe===v?1-risk.kill:1)
      if(hit>.5)harm+=hit*(count++ ? .6 : 1)
    }
    for(const ally of own){
      if(ally===u||!M.inReach(s,ally,v))continue
      for(const k of M.stats(ally).attacks)if(M.distance(ally,v)<=k.reach){
        const hit=M.expected(M.forecast(s,ally,v,k).attacker)
        const left=v.hp-risk.dealt
        follow=Math.max(follow,((hit>=left?8:0)+.15*Math.min(hit,left))*(1-risk.kill))
      }
    }
    const danger=Math.min(harm,a.hp)*.42+Math.min(18,Math.max(0,harm-a.hp+risk.taken+4)*.85)
    pick.value=pick.score+follow-(v.type==='leader'&&risk.kill>.95?0:danger*(u.type==='leader'?1.7:1))
    if(!s.side)pick.x=M.duelFeatures(pick,{harm,follow,count},s)
  }
  return top
}

const balance=s=>s.units.reduce((n,u)=>n+(u.side?-1:1)*(u.hp+10),0)
function step(s,action){
  if(!M.act(s,action))throw Error('Invalid command '+JSON.stringify(action))
}
function play(s,pick){
  const {a,u,v,i}=pick,before=balance(s)
  if(a!==u)step(s,{kind:'move',id:u.id,x:a.x,y:a.y,z:0})
  step(s,{kind:'attack',id:u.id,target:v.id,attack:i})
  return balance(s)-before
}
function rollout(s,model,sample){
  const history=[]
  let swing=0
  while(s.phase==='playing'){
    const moves=choices(s)
    if(!moves.length){step(s,{kind:'end'});continue}
    for(const m of moves)m.rank=m.value+(s.side?0:M.duelValue(m.x,model))
    moves.sort((a,b)=>b.rank-a.rank)
    const best=moves[0]
    // Explore one competing action from the very same state. The two
    // continuations share combat randomness up to their first divergence.
    if(sample&&!s.side&&moves.length>1){
      const other=moves[1+sample.roll(moves.length-1)]
      const copy=structuredClone(s)
      const immediate=play(copy,other)
      const alt=immediate/100+.93*rollout(copy,model).value
      history.push({x:best.x.map((x,i)=>x-other.x[i]),mid:best.x.map((x,i)=>(x+other.x[i])/2),alt})
    }else history.push({})
    const reward=play(s,best)
    swing+=reward
    history.at(-1).reward=reward
  }
  const won=Number(s.phase==='won')
  let value=won?1:-1
  for(const e of history.reverse()){
    value=e.reward/100+.93*value
    if(e.x)sample.data.push({x:e.x,mid:e.mid,value:value-e.alt})
  }
  return {won,swing,value}
}
function episode(seed,lesson,model,data){
  const s=arena(seed,lesson)
  const result=rollout(s,model,data?{data,roll:dice(seed+12345)}:null)
  M.chapters.pop()
  return result
}

// Fitted Monte Carlo control. Ridge regression on real discounted returns,
// with a policy improvement step after each batch of complete episodes.
function fit(data){
  const n=data[0].x.length
  const A=Array.from({length:n},(_,i)=>Array.from({length:n+1},(_,j)=>i===j?8:0))
  for(const {x,value} of data)for(let i=0;i<n;i++){
    for(let j=0;j<n;j++)A[i][j]+=x[i]*x[j]
    A[i][n]+=x[i]*value
  }
  for(let i=0;i<n;i++){
    const d=A[i][i]
    for(let j=i;j<=n;j++)A[i][j]/=d
    for(let k=0;k<n;k++)if(k!==i){
      const f=A[k][i]
      for(let j=i;j<=n;j++)A[k][j]-=f*A[i][j]
    }
  }
  const weights=A.map(row=>round(row[n]*5))
  const bias=-data.reduce((sum,e)=>sum+e.mid.reduce((v,x,i)=>v+x*weights[i],0),0)/data.length
  return {bias:round(bias),weights}
}
function evaluate(model,lessons){
  const total=[0,0].map(()=>({wins:0,swing:0,value:0}))
  let gains=0,losses=0,seed=testStart
  const perStage=Math.round(500*scale)
  for(const [i,lesson] of curriculum.entries()){
    const split={start:seed,games:perStage,baseline:0,learned:0}
    for(let j=0;j<perStage;j++,seed++){
      const pair=[episode(seed,lesson,null),episode(seed,lesson,model)]
      gains+=Number(pair[1].won>pair[0].won)
      losses+=Number(pair[1].won<pair[0].won)
      split.baseline+=pair[0].won
      split.learned+=pair[1].won
      pair.forEach((p,k)=>{total[k].swing+=p.swing;total[k].value+=p.value;total[k].wins+=p.won})
    }
    lessons[i].holdout=split
    console.log('Evaluation',lesson.id,JSON.stringify(split))
  }
  const test=seed-testStart
  const [baseline,learned]=total.map(t=>({wins:t.wins,meanSwing:round(t.swing/test),meanReturn:round(t.value/test)}))
  return {testStart,test,baseline,learned,gains,losses}
}
const data=[],lessons=[]
let model,seed=1
for(const lesson of curriculum){
  const start=seed,games=Math.round(lesson.games*scale),before=data.length
  let wins=0
  for(let j=0;j<games;j++,seed++){
    wins+=episode(seed,lesson,model,data).won
    if(data.length&&(seed%batch===0||j===games-1))model=fit(data)
  }
  const summary={id:lesson.id,start,games,wins,pairs:data.length-before}
  console.log('Training',JSON.stringify(summary))
  lessons.push(summary)
}
const report={...model,train:seed-1,batch,pairs:data.length,lessons,...evaluate(model,lessons)}
console.log(JSON.stringify(report))
const file='// Generated by node scripts/train-mistvale-duel.mjs --write\n;(globalThis.MV??={}).duelModel='+JSON.stringify(report,null,2)+'\n'
if(process.argv.includes('--verify')&&(await readFile(output,'utf8')).replaceAll('\r\n','\n')!==file)
  throw Error('Duel weights or paired evaluation results differ')
if(process.argv.includes('--write'))await writeFile(output,file)

