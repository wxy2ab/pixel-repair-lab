// Real engine commands for each synthetic tactical exercise. A worker owns
// its own map registry, presents the same board to every policy and never
// changes public campaigns or shares state between paired continuations.
import {parentPort} from 'node:worker_threads'
for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine','super-duel'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const round=n=>+n.toFixed(6)
const dice=seed=>n=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return Math.floor((seed/4294967296)*n)
}
const troops=M.unitTypes.filter(t=>t!=='leader'&&!M.creatures[t])
const basics=['infantry','archer','rider','mage']
const wood=[...basics,'groveblade','ironwall','runist','thornbow']
const gear=['prism','cloak','lamellar','keenlens','moonquartz','emberseal','unityseal','bell','phoenix']
const mix=['.....fhr','..fffhhh','...brccf','...rvbfh']
function arena(seed,lesson){
  const rand=dice(Math.imul(seed,2654435761)),{id}=lesson
  const advanced=lesson.mobile,w=advanced?9:7,h=advanced?7:6
  const palette=id==='plain'?'........':mix[rand(4)]
  const units=id==='plain'?basics:id==='cover'?wood:troops
  const board=Array.from({length:h},()=>Array.from({length:w},()=>palette[rand(palette.length)]))
  if(id==='atlas'){
    // Transfer test only. Sample contiguous terrain windows from the real
    // atlas, with randomized rosters and no story scripts or authored plans.
    const source=M.chapters[rand(6)],x=rand(source.w-w+1),y=rand(source.h-h+1)
    for(let i=0;i<h;i++)for(let j=0;j<w;j++)board[i][j]=source.tiles[y+i][x+j]
  }else if(id==='crossing'){
    for(let y=0;y<h;y++)board[y][4]=y===1||y===5?'b':'w'
  }else if(id==='relief'){
    for(let x=2;x<w-2;x++)board[3][x]=x===4?'v':'r'
    board[2][4]='h'
    board[4][4]='h'
  }
  const spawns=[]
  for(const side of [0,1]){
    const x=side?w-2:1,dir=side?-1:1
    const size=lesson.size??(advanced?3+rand(2):2+rand(2))
    const spawn=(type,x,y,branch=0)=>{
      if('mw'.includes(board[y][x]))board[y][x]='.'
      spawns.push({side,type,x,y,z:0,branch})
    }
    spawn('leader',x,2+rand(2),advanced&&!rand(3)?1+rand(2):0)
    for(let i=0;i<size-1;i++){
      const y=advanced?[1,5,3][i]:[1,4][i]
      const offset=advanced?1+rand(2):1
      spawn(units[rand(units.length)],x+dir*offset,y,lesson.promote&&!rand(4)?1+rand(2):0)
    }
  }
  const tiles=board.map(row=>row.join(''))
  const map={w,h,tiles,layers:[{w,h,z:0,tiles}],spawns,gold:[0,0],recruits:[],loot:[],portals:[],veterans:[],
    limit:6,mission:'commander',treasure:{x:0,y:0,z:0,item:'crown'}}
  const s=M.newGame(M.chapters.push(map)-1,Math.imul(seed,2246822519)>>>0)
  for(const u of s.units){
    if(advanced&&!u.side&&u.type==='leader'&&rand(2)){
      u.hero={id:'regent',level:3+rand(24),xp:0,talents:{strength:1}}
      if(rand(2))u.hero.bond={type:troops[rand(troops.length)],branch:rand(3)}
    }
    if(lesson.gear&&!u.side&&!rand(3))u.gear=gear[rand(gear.length)]
    u.hp=Math.ceil(M.stats(u).hp*(50+rand(51))/100)
  }
  s.round=1+rand(4)
  if(rand(2))step(s,{kind:'end'})
  return s
}

// In later lessons pressure includes a mobile enemy's legal approach.
// Cache origins for this decision only. Reference the current board for
// occupancy, then price the shortest available shot for each weapon.
function exposure(s,foes,mobile){
  const origins=new Map()
  return ({a,v,risk})=>{
    const attacks=[]
    for(const f of foes){
      const r=M.stats(f)
      if(M.distance(f,a)>r.reach+(mobile?r.mp:0))continue
      if(!origins.has(f.id)){
        const fresh={...f,acted:false,mp:r.mp}
        const next={...s,side:f.side,units:s.units.map(w=>w===f?fresh:w)}
        const places=mobile&&f.type!=='leader'?M.moves(next,f.id,true):[]
        origins.set(f.id,[f,...places.map(p=>({...f,x:p.x,y:p.y}))])
      }
      let near=Infinity,origin
      for(const p of origins.get(f.id)){
        const d=M.distance(p,a)
        if(d>0&&d<=r.reach&&d<near&&M.sight(s,p,a)){near=d;origin=p}
        if(near===1)break
      }
      if(!origin)continue
      let hit=0
      for(const k of r.attacks)if(k.reach>=near)
        hit=Math.max(hit,M.expected(M.forecast(s,origin,a,k).attacker))
      hit*=f===v?1-risk.kill:1
      if(hit>.5)attacks.push(hit)
    }
    attacks.sort((a,b)=>b-a)
    return {harm:attacks.reduce((n,x,i)=>n+x*(i===0?1:i===1?.6:.25),0),count:attacks.length}
  }
}
// A compact skirmish policy shared by training and paired evaluation.
// Keep up to three legal firing positions per pair before costly forecasts.
function choices(s,mobile){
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
  const riskAt=exposure(s,foes,mobile)
  const top=rows.sort((a,b)=>b.score-a.score).slice(0,12)
  for(const pick of top){
    const {u,a,v,risk}=pick
    const {harm,count}=riskAt(pick)
    let follow=0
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
    if(!s.side)pick.x=M.duelFeatures(pick,{harm,follow,count},s,2)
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

function rollout(s,lesson,model,sample,log=false){
  const history=[]
  let swing=0
  while(s.phase==='playing'){
    const moves=choices(s,lesson.mobile)
    if(!moves.length){step(s,{kind:'end'});continue}
    for(const m of moves)m.rank=m.value+(s.side?0:M.duelValue(m.x,model))
    moves.sort((a,b)=>b.rank-a.rank)
    const best=moves[0],row={}
    if(!s.side&&sample&&moves.length>1){
      // Favor alternatives near the decision boundary. The other half
      // are unconstrained to keep learning examples of dangerous blunders.
      const n=sample(2)?Math.min(3,moves.length-1):moves.length-1
      const other=moves[1+sample(n)],copy=structuredClone(s)
      const immediate=play(copy,other)
      const alt=rollout(copy,lesson,model)
      row.counter=[other.x.map(round),round(immediate/100+.93*alt.value),alt.won,round(other.value)]
    }
    if(!s.side&&(log||row.counter))row.pick=[best.x.map(round),0,0,round(best.value)]
    row.reward=play(s,best)
    swing+=row.reward
    history.push(row)
  }
  const won=Number(s.phase==='won')
  let value=won?1:-1
  const steps=[]
  for(const row of history.reverse()){
    value=row.reward/100+.93*value
    if(row.pick){
      row.pick[1]=round(value)
      row.pick[2]=won
      steps.push(row.counter?[row.pick,row.counter]:row.pick)
    }
  }
  return {won,swing,value,steps:steps.reverse()}
}
function run(seed,lesson,models,train){
  const s=arena(seed,lesson)
  const results=models.map(model=>{
    const r=rollout(structuredClone(s),lesson,model,train?dice(seed+12345):null,!train)
    return [r.won,r.swing,round(r.value),r.steps]
  })
  M.chapters.pop()
  return [seed,lesson.id,...results]
}
parentPort.on('message',({start,count,lesson,models,train})=>{
  const rows=[]
  for(let i=0;i<count;i++)rows.push(run(start+i,lesson,models,train))
  parentPort.postMessage(rows)
})

