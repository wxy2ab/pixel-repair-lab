// Offline casualty audit, restricted to the 48 archived V8 games.
// node scripts/inspect-mistvale-v8-losses.mjs [workers=4] [--v9] [--verify]
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
const updated=process.argv.includes('--v9'),policy=updated?'v9':'v8'
const {M,dir}=await import(updated?'./mistvale-v9-runtime.mjs':'./mistvale-v8-runtime.mjs')
import {wide} from './mistvale-v7-drills.mjs'

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const {distance:d,stats,economy:E}=M
const team=s=>s.units.filter(u=>!u.side)
const pct=(n,total)=>total?Math.round(1000*n/total)/10:null
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0)
const hp=(s,u)=>({type:u.type,hp:u.hp,max:stats(u).hp,gear:u.gear??null,
  trained:!!Object.keys(u.training??{}).length,vigor:u.training?.attribute==='vigor',
  alone:!s.units.some(v=>!v.side&&u.id!==v.id&&d(u,v)<=2)})

// Independent alternatives, not simultaneous spending. Test a legal town
// quote after buying only the missing materials. The optional financing
// pass can also sell surplus stock, preserving the recipe and town caps.
function canFund(s,op,type,u,sell=false){
  const a={kind:'economy',op,type,id:u.id}
  if(E.quote(s,a))return true
  const stock={...M.ecoStock(s,0)},lim=M.townLimits(s),used=M.townCounts(s)
  const {cost}=(op==='train'?E.courses:E.recipes)[type]
  let buys=0,cash=s.gold[0]
  for(const [k,n] of Object.entries(cost)){
    if(k==='gold')continue
    const gap=n-stock[k]
    if(gap<=0)continue
    cash-=E.prices(s,k).buy*gap
    stock[k]+=gap
    buys+=Math.floor(gap/5)+Math.floor(gap%5/3)+(gap%5)%3
  }
  if(sell&&cash<(cost.gold??0)){
    const lots=[]
    for(const [k,n] of Object.entries(stock)){
      let spare=n-(cost[k]??0)
      while(spare>0){
        const size=spare>=5?5:spare>=3?3:1
        lots.push({k,size,gold:size*E.prices(s,k).sell})
        spare-=size
      }
    }
    for(const lot of lots.sort((a,b)=>b.gold-a.gold)){
      stock[lot.k]-=lot.size
      cash+=lot.gold
      buys++
      if(cash>=(cost.gold??0))break
    }
  }
  if(!buys||cash<0||lim.trade&&used.trade+buys>lim.trade||
     lim.actions&&used.actions+buys+1>lim.actions)return false
  const temp={...s,gold:[cash,...s.gold.slice(1)],eco:{...s.eco,stocks:[stock,...s.eco.stocks.slice(1)]}}
  return !!E.quote(temp,a)
}
function options(s,u,sell=false){
  const available=type=>M.usable(s,u,type)||canFund(s,'craft',type,u,sell)
  return {vigor:canFund(s,'train','vigor',u,sell),ironhide:canFund(s,'train','ironhide',u,sell),
    potion:u.hp<stats(u).hp&&available('potion'),
    prism:!u.gear&&available('prism'),plate:!u.gear&&available('drakeplate')}
}

// Freeze the known position just before blue ends. Give each visible
// opponent a fresh movement allowance. Respect actual paths, occupation,
// landing, line of sight and reach. Enemy lords hold the keep.
function handoff(s,attacked){
  const publicState=M.v4Visible(s)
  const enemies=publicState.units.filter(u=>u.side)
  const own=team(s).filter(u=>u.type!=='leader')
  const units=own.map(u=>({id:u.id,...hp(s,u),attacked:attacked.has(u.id),
    direct:0,reach:0,can:options(s,u),financed:options(s,u,true),dead:false}))
  for(const v of enemies){
    const rank=stats(v),limit=rank.reach+(v.type==='leader'?0:rank.mp)
    if(!own.some(u=>d(u,v)<=limit))continue
    const actor={...v,acted:false,mp:rank.mp}
    const view={...publicState,side:v.side,units:publicState.units.map(u=>u===v?actor:u)}
    const moves=v.type==='leader'?[]:M.moves(view,v.id,true)
    for(const [i,u] of own.entries()){
      if(d(v,u)>limit)continue
      if(M.inReach(view,v,u,rank.reach)){units[i].direct++;units[i].reach++}
      else if(moves.some(p=>M.inReach(view,p,u,rank.reach)))units[i].reach++
    }
  }
  const stock=M.ecoStock(s,0)
  return {round:s.round,gold:s.gold[0],stockSale:sum(Object.keys(stock),k=>stock[k]*E.prices(s,k).sell),
    visible:new Set(enemies.map(v=>v.id)),units}
}
function exposure(rows){
  const count=rows.length,deaths=rows.filter(x=>x.dead).length
  return {count,deaths,deathPct:pct(deaths,count)}
}
const bins={
  all:()=>true,full:x=>x.hp===x.max,hurt:x=>x.hp<x.max,alone:x=>x.alone,supported:x=>!x.alone,
  equipped:x=>!!x.gear,bare:x=>!x.gear,trained:x=>x.trained,untrained:x=>!x.trained,
  attacked:x=>x.attacked,held:x=>!x.attacked,zero:x=>!x.reach,one:x=>x.reach===1,
  two:x=>x.reach===2,threePlus:x=>x.reach>=3,immediate:x=>x.direct>0,
  moveOnly:x=>x.reach>0&&!x.direct,open:x=>!x.fog,fog:x=>x.fog,
  firstFive:x=>x.round<=5,nextFive:x=>x.round>5&&x.round<=10,later:x=>x.round>10,
  threatenedSolo:x=>x.reach>0&&x.alone,threatenedSupported:x=>x.reach>0&&!x.alone,
  threatenedEquipped:x=>x.reach>0&&x.gear,threatenedBare:x=>x.reach>0&&!x.gear,
  threatenedTrained:x=>x.reach>0&&x.trained,threatenedUntrained:x=>x.reach>0&&!x.trained,
  threatenedFull:x=>x.reach>0&&x.hp===x.max,threatenedHurt:x=>x.reach>0&&x.hp<x.max,
  multiSolo:x=>x.reach>=2&&x.alone,multiSupported:x=>x.reach>=2&&!x.alone
}
function replay(row){
  const {s,meta}=wide(row.index),ref=row[policy]
  assert.deepEqual(meta,row.meta)
  assert.equal(hash(s),row.openingSHA256)
  assert.equal(hash(M.mapOf(s)),row.mapSHA256)
  const alive=new Set(team(s).map(u=>u.id)),attacked=new Set()
  const deaths=[],turns=[],bySide=s.gold.map(()=>0)
  let end,driver,attacks=0,solo=0,steps=0
  while(s.phase==='playing'){
    const {round,side}=s
    if(!side){
      end=null
      attacked.clear()
      driver=M[policy+'Turn'](s)
      const {index,plan,samples,commands}=driver
      assert.deepEqual([round,index,plan.name,samples,commands],ref.decisions[round-1])
    }
    do{
      const a=side?M.ai(s):driver.next(s)
      assert.ok(a&&++steps<=ref.commands)
      if(!side&&a.kind==='end'){
        end=handoff(s,attacked)
        turns.push(end)
      }
      const attack=!side&&(a.kind==='attack'||a.kind==='skill'&&s.units.some(u=>u.id===a.target&&u.side))
      if(attack){
        attacks++
        attacked.add(a.id)
        if(hp(s,s.units.find(u=>u.id===a.id)).alone)solo++
      }
      // M.fallen removes equipment. Retain only the pre-command facts.
      const before=new Map(team(s).map(u=>[u.id,{...u}]))
      const events=M.act(s,a)
      assert.ok(events,JSON.stringify(a))
      bySide[side]++
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id)){
        const victim=before.get(e.id),post=end?.units.find(u=>u.id===e.id)
        const hit=events.findLast(h=>h.target===e.id&&h.damage>0)
        if(side){assert.ok(post);post.dead=true}
        deaths.push({round,side,id:e.id,cause:a.kind,attacked:attacked.has(e.id),
          ...hp({units:[...before.values()]},victim),
          ...(side?{postHP:post.hp,postMax:post.max,postAlone:post.alone,direct:post.direct,reach:post.reach,
            killerSeen:hit?end.visible.has(hit.id):null,can:post.can,financed:post.financed}:{})})
      }
      for(const u of team(s))alive.add(u.id)
    }while(s.phase==='playing'&&s.side===side&&s.round===round)
    assert.ok(M.valid(s))
  }
  assert.equal(s.phase,ref.won?'won':'lost')
  assert.equal(s.round,ref.rounds)
  assert.equal(s.reason,ref.reason)
  assert.equal(steps,ref.commands)
  assert.deepEqual(bySide,ref.bySide)
  assert.equal(deaths.length,ref.casualties)
  assert.equal(hash(M.mapOf(s)),row.mapSHA256)
  const posts=turns.flatMap(t=>t.units.map(u=>({...u,round:t.round,fog:!!s.fog})))
  const risk=Object.fromEntries(Object.entries(bins).map(([k,f])=>[k,exposure(posts.filter(f))]))
  return {index:row.index,mode:meta.mode,sides:meta.sides,fog:meta.fog,rounds:s.round,
    decisive:ref.decisive,attacks,solo,casualties:deaths.length,risk,deaths,
    turns:turns.map(t=>({round:t.round,gold:t.gold,stockSale:t.stockSale,
      army:t.units.length,exposed:t.units.filter(u=>u.reach).length,
      died:t.units.filter(u=>u.dead).length,visible:t.visible.size}))}
}
function summarize(rows){
  const losses=rows.flatMap(r=>r.deaths),enemy=losses.filter(e=>e.side),own=losses.filter(e=>!e.side)
  const turns=rows.flatMap(r=>r.turns)
  const risk=Object.fromEntries(Object.keys(bins).map(k=>{
    const count=sum(rows,r=>r.risk[k].count),deaths=sum(rows,r=>r.risk[k].deaths)
    return [k,{count,deaths,deathPct:pct(deaths,count)}]
  }))
  const attacks=sum(rows,r=>r.attacks),solo=sum(rows,r=>r.solo)
  const breakdown=(list,tests)=>Object.fromEntries(Object.entries(tests).map(([name,f])=>{
    const n=list.filter(f).length
    return [name,{n,pct:pct(n,list.length)}]
  }))
  const gear={equipped:e=>!!e.gear,trained:e=>e.trained,vigor:e=>e.vigor,
    neither:e=>!e.gear&&!e.trained,attacked:e=>e.attacked}
  return {maps:rows.length,attacks,solo,soloPct:pct(solo,attacks),casualties:losses.length,
    ownTurn:own.length,enemyTurn:enemy.length,allLosses:breakdown(losses,gear),
    ownLosses:breakdown(own,{...gear,full:e=>e.hp===e.max,alone:e=>e.alone,counter:e=>e.cause==='attack'}),
    enemyLosses:breakdown(enemy,{...gear,full:e=>e.postHP===e.postMax,alone:e=>e.postAlone,
      unseenKiller:e=>e.killerSeen===false,unthreatened:e=>!e.reach,moveOnly:e=>!e.direct&&e.reach,
      multiple:e=>e.reach>=2,anyUpgrade:e=>Object.values(e.can).some(Boolean),
      anyFinanced:e=>Object.values(e.financed).some(Boolean)}),
    can:breakdown(enemy,Object.fromEntries(['plate','vigor','ironhide','potion','prism'].map(k=>[k,e=>e.can[k]]))),
    financed:breakdown(enemy,Object.fromEntries(['plate','vigor','ironhide','potion','prism'].map(k=>[k,e=>e.financed[k]]))),
    handoffs:turns.length,meanGold:Math.round(sum(turns,t=>t.gold)/turns.length),
    meanStockSale:Math.round(sum(turns,t=>t.stockSale)/turns.length),risk}
}
if(!isMainThread){
  assert.equal(hash(M[policy+'Model']),workerData)
  parentPort.on('message',row=>row?parentPort.postMessage(replay(row)):parentPort.close())
}else{
  const args=process.argv.slice(2),workers=Number(args.find(a=>!a.startsWith('--'))??4)
  assert.ok(Number.isInteger(workers)&&workers>=1&&workers<=4)
  const archive=JSON.parse(readFileSync(new URL(updated?'regression.json':'benchmark.json',dir)))
  const scope=archive.rows.filter(r=>r.index>=7000&&r.index<7048)
  assert.deepEqual(scope.map(row=>row.index),Array.from({length:48},(_,i)=>7000+i))
  const queue=scope.slice().sort((a,b)=>b[policy].commands-a[policy].commands)
  const results=[],pool=[]
  function launch(){
    const worker=new Worker(new URL(import.meta.url),{workerData:archive.modelSHA256,argv:args})
    pool.push(worker)
    return new Promise((resolve,reject)=>{
      const send=()=>worker.postMessage(queue.shift()??null)
      worker.on('message',row=>{
        results.push(row)
        if(results.length%8===0){
          const t=summarize(results)
          console.log(results.length,'maps',t.casualties,'deaths',t.enemyTurn,'enemy turn',t.enemyLosses)
        }
        send()
      })
      worker.once('error',reject)
      worker.once('exit',code=>code?reject(Error('Worker failed '+code)):resolve())
      send()
    })
  }
  try{await Promise.all(Array.from({length:workers},launch))}
  catch(error){await Promise.all(pool.map(w=>w.terminate()));throw error}
  const rows=results.sort((a,b)=>a.index-b.index),summary=summarize(rows)
  assert.equal(rows.length,48)
  assert.equal(summary.casualties,updated?archive.groups.cohort.benchmark.scores.v9.casualties:archive.scores.v8.casualties)
  console.log(summary)
  const report={benchmarkSHA256:hash(archive),modelSHA256:archive.modelSHA256,
    definitions:{
      source:(updated?'V9 on the same V8 benchmark.':'Archived V8 benchmark only.')+' Every opening, map, turn decision, command count, outcome and casualty count matched.',
      risk:'Each non-lord unit at blue handoff counts once. Deaths are subsequent enemy-turn deaths before blue acts again.',
      alone:'No adjacent friendly or friendly within two hexes. Solo attack counts blue attack and hostile skill commands.',
      reach:'Visible enemies with basic attack reach from their present hex or a legal fresh move. Static blockers, no skill, item, order or terrain changes. Lords stay put.',
      full:'HP before fatal action for own-turn deaths, at blue handoff for enemy-turn deaths.',
      can:'Independent alternatives at handoff, never summed as simultaneous. Existing stock and gold only, including legal material buys within caps. No sales or building changes. Plate and prism require an empty gear slot. Does not imply survival.',
      financed:'As can, additionally allowing sales of surplus materials at current prices within the same town limits.',
      stockSale:'Gross current sell prices for stock only, before any trade limits.',
      held:'Did not issue an attack or hostile skill on this turn. May have moved.'
    },summary,rows}
  const out=new URL(updated?'preservation.json':'../q-v9/losses.json',dir),text=JSON.stringify(report,null,2)+'\n'
  if(args.includes('--verify'))assert.equal(readFileSync(out,'utf8').replaceAll('\r\n','\n'),text)
  else{mkdirSync(new URL('.',out),{recursive:true});writeFileSync(out,text)}
}
