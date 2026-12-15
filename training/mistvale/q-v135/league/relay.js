// Re-evaluate the reachable volley after each capture, reinforcement
// and shot. Only commit when we can outpace the next recovery.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,item,move,sum}=M.v11Orders
  const ready=u=>!u.acted&&!u.guard
  const order=(s,name)=>{
    const a=act('craft',name)
    if(E.quote(s,a))return a
  }
  function reinforce(c,chief,enemy,shots,fresh){
    const {s,line,range}=c
    const backup=line.filter(u=>ready(u)&&!fresh.has(u.id)&&!shots.actors.has(u.id)&&
      u.mp+2<=range.get(u).mp&&d(u,enemy)<=range.get(u).mp+range.get(u).reach)
    if(!backup.length)return
    const who=backup.sort((a,b)=>range.get(b).reach-range.get(a).reach||b.hp-a.hp)[0]
    if(backup.length>=2){
      if(M.usable(s,chief,'tailwind')){
        backup.forEach(u=>fresh.add(u.id))
        return item(chief,'tailwind')
      }
      const a=order(s,'tailwind')
      if(a)return a
    }
    if(!shots.hits.length&&enemy.hp>25)return
    if(M.usable(s,who,'elixir')){
      fresh.add(who.id)
      return item(who,'elixir')
    }
    return order(s,'elixir')
  }
  function attack(c,enemy,shots){
    const {s,own}=c,{u,p,i}=shots.hits[0],cmd=s.commands[0]
    if(!cmd.used&&cmd.points>=3){
      const value=u=>sum(own,v=>shots.actors.has(v.id)&&d(u,v)<=1)
      const pick=own.filter(v=>d(v,u)<=1).sort((a,b)=>value(b)-value(a))[0]
      return {kind:'order',id:pick.id,order:'charge'}
    }
    if(p!==u)return move(u,p)
    if(!u.gear||u.gear==='prism'){
      for(const gear of ['emberseal','prism'])if(!u.gear||gear==='emberseal'){
        if(M.usable(s,u,gear))return item(u,gear,'equip')
        const make=order(s,gear)
        if(make)return make
      }
    }
    if(!u.tonic){
      if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
      const make=order(s,'hawkbrew')
      if(make)return make
    }
    return {kind:'attack',id:u.id,target:enemy.id,attack:i}
  }
  M.v135Relay=(s,arm,track)=>{
    const plan=arm==='swift'?'net':'both'
    let setup=M.v135Front(s,plan,track)
    const fresh=new Set()
    let fixed,steps=0,rounds=0,spent=0
    return live=>{
      if(live.round<(arm==='swift'?12:17)||++steps>60)return
      if(setup){
        const a=setup(live)
        if(a)return a
        setup=null
      }
      const c=M.v7Context(M.v4Visible(live)),{s:v,line,chief,range,threats}=c
      if(!chief||!line.length)return
      let best=-Infinity,enemy,shots,depth
      for(const t of c.ranked){
        const lord=t.lord
        if(!lord||t.near>14||fixed&&fixed!==t.side)continue
        const volley=M.v134Salvo(c,live,lord)
        const reserves=sum(line,u=>ready(u)&&!volley.actors.has(u.id)&&
          d(u,lord)<=range.get(u).mp+range.get(u).reach+2)
        const score=volley.damage/Math.max(1,lord.hp)+reserves*.03
        if(score>best){best=score;shots=volley;enemy=lord;depth=reserves}
      }
      if(!enemy||threats.length>=2&&shots.damage<enemy.hp&&!rounds)return
      fixed=enemy.side
      const left=c.map.limit-v.round
      let a
      if(!rounds&&depth&&shots.damage<enemy.hp*1.05&&spent<5){
        a=reinforce(c,chief,enemy,shots,fresh)
        if(a)spent++
      }
      const threshold=left<=2?0:Math.min(enemy.hp*.82,depth>=2?32:44)
      if(!a&&shots.hits.length&&(rounds||shots.damage>=threshold)){
        a=attack(c,enemy,shots)
        if(a.kind==='attack')rounds++
      }
      if(!a&&rounds&&enemy.hp<=36&&spent<5){
        const who=line.find(u=>u.acted&&!u.guard&&M.inReach(v,u,enemy,range.get(u).reach))
        if(who){
          a=M.usable(v,who,'skyhorn')?item(who,'skyhorn'):order(v,'skyhorn')
          if(a)spent++
        }
      }
      if(a)track?.('relay/'+(a.item??a.type??a.order??a.kind))
      return a
    }
  }
})()
