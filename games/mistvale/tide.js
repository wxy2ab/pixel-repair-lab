// Twelve Nights Against the Tide. Orders resolve immediately. Occupation,
// construction and coastal projects settle only after the rival's reply.
;(() => {
  'use strict'
  const M=globalThis.MV
  const text=(zh,en)=>({zh,en})
  const friendlyPost=s=>s.wild[s.pact.den].phase==='waiting'&&M.pactGuard(s)
  Object.assign(M.pactPlans??={},{
    tide2:{
      valid:(s,p)=>p.used<=1&&(!p.progress||!p.used&&p.progress===s.round+s.round%2),
      type:'sporeling',stationary:true,title:text('孢衣替哨','Spore sentry'),
      task:text('奇数回合结束行动时，派一人紧邻友善驻守的青孢精。收服或激怒会中断联络。','End your moves on an odd turn beside the friendly sporeling. Recruiting or angering it cuts contact.'),
      reward:text('下一次涨潮若仍守住双闸，孢衣可替守空岗一次。敌军占岗则失效。','At the next high tide, spores can cover an empty watch post if you hold both sluices. Once only. Keep enemies off the post.'),
      status:(s,p)=>p.used?text('替哨已用','Relief used'):p.progress?text('孢衣备妥','Sentry ready'):text('等待退潮联络','Meet at low tide'),
      onEnd(s,p,events){
        const post=friendlyPost(s)
        if(!high(s)&&!p.used&&post&&s.units.some(u=>!u.side&&M.distance(u,post)===1)){
          p.progress=s.round+1
          M.pactReport(events,'孢衣已备，下次涨潮可腾出岗亭的守军。','Sentry ready. You may redeploy the watch at the next high tide.')
        }
      }
    },
    tide4:{
      valid:(s,p)=>!p.progress&&p.used<=3,
      type:'slagboar',stationary:true,title:text('烧穿铆钉','Burn the rivets'),
      task:text('探明熔甲豚的位置，留它友善驻守。敌舰下水后，在它两格内用主动普攻击败一名敌军。','Find the slag boar and leave it at its post. Once enemy ships launch, finish an enemy within two hexes of it with a basic attack on your turn.'),
      reward:text('熔化战场废铁，破坏最多三艘已造敌舰。仅一次，不计入己方拆船数。','Once, molten scrap scuttles up to three enemy ships. You still need twelve dismantled hulls.'),
      status:(s,p)=>p.used?text('已破坏 '+p.used+' 艘','Scuttled '+p.used):
        text('可破坏 '+Math.min(3,s.tide.ships[1])+' 艘','Can scuttle '+Math.min(3,s.tide.ships[1])),
      after(s,p,a,events){
        if(s.side||a.kind!=='attack'||p.used||!s.tide.ships[1])return
        const post=friendlyPost(s)
        if(!post||s.fog&&!M.explored(s,post)||!events.some(e=>e.kind==='death'&&e.id===a.target&&M.distance(e,post)<=2))return
        p.used=Math.min(s.tide.ships[1],3)
        s.tide.ships[1]-=p.used
        M.pactReport(events,'熔流烧穿铆钉，敌方损失 '+p.used+' 艘冲船。','Molten rivets. Enemy ships lost: '+p.used+'.')
      }
    },
    tide8:{
      valid:(s,p)=>!p.progress&&p.used<=1,
      type:'galeowl',stationary:true,title:text('披风作帆','Cloak sail'),
      task:text('友善风鸮旁的林中有披风。让一人穿上披风紧邻风鸮留守，另一队控制锚村后去天空②取钟。','Find the cloak in the woods beside the friendly owl. Keep the wearer next to it while another unit collects the bell at sky 2 with the anchor held.'),
      reward:text('取钟立刻借风恢复全部移动力，可在敌军围上前撤离。仅一次，收服风鸮则无法借风。','Once, refill the carrier’s movement on pickup and retreat before the enemy closes in. Leave the owl at its post.'),
      status:(s,p)=>p.used?text('已借风','Wind used'):sailReady(s)?text('风帆已张','Sail rigged'):text('等待披风手','Rig the cloak'),
      after(s,p,a,events){
        if(s.side||p.used||s.tide.carrier||!held(s,0)||!['move','travel'].includes(a.kind))return
        const u=on(s,marks(s)[1])
        if(u?.id!==a.id||u.acted||!sailReady(s))return
        u.mp=M.stats(u).mp
        p.used=1
        M.pactReport(events,'风鸮鼓起披风，取钟队恢复全部移动力。','The owl fills the sail. Carrier movement restored.')
      }
    },
    tide9:{
      valid:(s,p)=>!p.progress&&p.used<=1&&(!p.used||!!p.ally),
      type:'shellback',title:text('龟背浮桥','A living pontoon'),
      task:text('收服青礁巨龟，让它停在桥上。退潮结束时同时控制②石驳港和③锚链港。','Recruit the reef turtle and keep it on a bridge. Hold both stone port 2 and chain port 3 at the end of low tide.'),
      reward:text('额外开启一次③的退潮航线，仍消耗 3 金属。可提前交货，再把驻军撤回主堡。','Unlock one extra low-tide shipment at port 3. It costs the usual 3 metal. Finish early and withdraw your garrison.'),
      status:(s,p)=>p.used?text('已抢运一批','Extra shipment sent'):!M.pactUnit(s)?text('巨龟已阵亡','Turtle lost'):
        !p.ally?text('需先收服','Recruit first'):pontoon(s)?text('浮桥就绪','Pontoon ready'):text('等待架桥与双港','Needs bridge and ports')
    },
    tide12:{
      valid:(s,p)=>!p.used&&(!p.progress||!!p.ally&&p.progress%2===0&&p.progress<=s.round+1),
      type:'stormrook',title:text('引雷作盾','Lightning rod'),
      task:text('收服雷羽鸦，退潮前让它登上地表高地。把过河队伍收拢到它三格内。','Recruit the storm rook. Place it on a surface hill before low tide and keep the crossing party within three hexes.'),
      reward:text('范围内水面和桥上友军免受钟震。每次吸收钟震后，雷羽鸦下一回合的魔法普攻伤害 +45%。','Shield water and bridge allies in range from bell shock. Absorbing a shock powers the rook’s magic basic attack by 45% next turn.'),
      status:(s,p)=>!M.pactUnit(s)?text('雷羽鸦已阵亡','Rook lost'):!p.ally?text('需先收服','Recruit first'):
        p.progress===s.round?text('雷羽充能 +45%','Charged +45%'):groundedRook(s)?text('引雷范围 3 格','Shield radius 3'):text('等待高地引雷','Occupy a hill'),
      onEnd(s,p,events){
        if(!bellDamage(s))return
        const shielded=s.units.filter(u=>!u.side&&!u.z&&'wb'.includes(ground(s,u))&&!bellDamage(s,u))
        if(!shielded.length)return
        p.progress=s.round+1
        M.pactReport(events,'雷羽鸦吸收钟震，掩护 '+shielded.length+' 队渡河。','The rook absorbed the shock for '+shielded.length+' teams.')
      },
      tactics({s,unit,attack},add,p){
        if(unit.id===p.ally&&p.progress===s.round&&attack.magic)add(text('钟震蓄雷','Stored thunder'),45)
      }
    }
  })
  const ground=(s,u)=>M.atLayer(s,u.z).tiles[u.y][u.x]
  function sailReady(s){
    const post=friendlyPost(s)
    return post&&s.units.some(u=>!u.side&&u.gear==='cloak'&&M.distance(u,post)===1)
  }
  function pontoon(s){
    const u=s.pact?.ally&&M.pactUnit(s)
    return u&&!s.pact.used&&ground(s,u)==='b'&&held(s,1)&&held(s,2)
  }
  function groundedRook(s){
    const u=s.pact?.ally&&M.pactUnit(s)
    return u&&!u.z&&ground(s,u)==='h'&&u
  }
  function sporeWatch(s){
    return s.pact?.progress===s.round&&!s.pact.used&&friendlyPost(s)&&
      !s.units.some(u=>!M.distance(u,marks(s)[2]))
  }
  const marks=s=>M.mapOf(s).landmarks
  const crew=(s,id)=>s.units.find(u=>!u.side&&u.id===id)
  const on=(s,p)=>s.units.find(u=>!u.side&&!M.distance(u,p))
  const owner=(s,i)=>s.villages[M.villageKey(marks(s)[i])]
  const held=(s,i)=>owner(s,i)===0
  const bit=(mask,i)=>!!(mask&(1<<i))
  const count=mask=>[0,1,2,3].filter(i=>bit(mask,i)).length
  const king=s=>s.units.find(u=>u.side&&u.type==='leader')
  const high=s=>s.round%2===0
  const report=(events,zh,en)=>events.push({kind:'objective',op:'tide',side:0,message:{zh,en}})
  const recipes=[['wood',4],['stone',4],['metal',3]]
  const cover=u=>u.tideLord||u.gear==='bell'||['mend','line','armor'].includes(M.formation(u))
  const flame=u=>u.tideLord||u.gear==='prism'||['spell','mend'].includes(M.formation(u))
  // The two rays cross the estuary. A missing lens sends light into our
  // line at the opposite receiver. The road at y=8 is exposed to both.
  function glare(s,u,p=u){
    if(s.chapter!==9||high(s)||u.side||p.x<8||u.gear==='cloak')return 0
    const land=M.atLayer(s,0).tiles[p.y][p.x]
    if('fcv'.includes(land))return 0
    // A move can cover one lens while uncovering the other.
    const open=i=>{
      const lens=marks(s)[i],watch=on(s,lens)
      return (!watch||watch.id===u.id)&&!!M.distance(p,lens)&&!bit(s.tide.mirrors,i)
    }
    return 20*(Number(p.y>=8&&open(0))+Number(p.y<=8&&open(1)))
  }
  function tideTactics({s,unit,target,adj,from,to,distance,attack},add){
    const bonus=(zh,en,n)=>add({zh,en},n)
    if(s.chapter===0&&unit.side&&distance>=2&&from==='h'){
      if(target.gear==='cloak'||adj.protectors.some(cover))bonus('潜泳掩护','Covered swim',-20)
      else bonus('双礁交叉火力','Reef crossfire',45)
    }
    if(s.chapter===2&&target.id===s.tide.carrier){
      if(adj.protectors.some(cover)||to==='f'||target.gear==='cloak')bonus('贴身护信','Escorted courier',-35)
      else bonus('盐滩追踪','Trail in the salt',30)
    }
    if(s.chapter===4&&!unit.side&&unit.z===1&&from==='h'&&held(s,unit.x>11?2:3))
      bonus('开闸冲盐','Flush the salt',35)
    if(s.chapter===6&&!unit.side&&from==='f'&&attack.range==='ranged'&&
      marks(s).slice(0,4).some((p,i)=>bit(s.tide.lights,i)&&M.distance(unit,p)<=2))bonus('灯下伏击','Reed watch',25)
    if(s.chapter===10&&!unit.side&&['wing','rider'].includes(M.formation(target))&&M.matchup(attack,target)>0&&
      ('whbf'.includes(from)||adj.allies.some(u=>u.hero)))bonus('伏击追兵','Ambush the pursuit',30)
  }
  const initial=chapter=>[
    {boats:[0,0]}, {locks:0}, {letter:0,carrier:0}, {ships:[0,0]},
    {proof:0,charts:0}, {wall:0}, {lights:5,answer:0}, {carrier:0,bell:0},
    {cargo:[0,0,0]}, {rays:0,mirrors:0}, {saved:0,missed:0}, {tuned:0}
  ][chapter]
  function initTide(s){s.tide=initial(s.chapter)}
  function tideDone(s,i){
    const t=s.tide
    switch(s.chapter){
      case 0:return i<2?t.boats[i]===-1:t.boats.every(n=>n===-1)
      case 1:return i<2?held(s,i):!!(on(s,marks(s)[2])||sporeWatch(s))
      case 2:return t.letter>i
      case 3:return held(s,i)
      case 4:return i<2?bit(t.proof,i):bit(t.charts,i-2)
      case 5:return held(s,i)&&M.fortLevel(s,marks(s)[i])>=2
      case 6:return i===4?!!t.answer:bit(t.lights,i)
      case 7:return i===0?held(s,0):i===1?!!(t.carrier||t.bell):!!t.bell
      case 8:return t.cargo[i]===3
      case 9:return bit(t.mirrors,i%2)||i<2&&bit(t.rays,i)
      case 10:return held(s,i)&&!!(on(s,marks(s)[i])||M.fortLevel(s,marks(s)[i]))
      case 11:return i===2?!king(s):bit(t.tuned,i)
    }
  }
  const tideArmor=s=>s.chapter===11?25*(2-count(s.tide.tuned)):0
  function bellDamage(s,p){
    if(s.campaign!=='tide'||s.chapter!==11||high(s)||s.side)return 0
    if(p&&(p.z||!'wb'.includes(M.atLayer(s,0).tiles[p.y][p.x])))return 0
    const rook=p&&groundedRook(s)
    if(rook&&M.distance(p,rook)<=3)return 0
    return 7*(2-count(s.tide.tuned))
  }
  function bellShock(s,events){
    if(s.chapter===9&&!high(s)){
      let n=0
      for(const u of s.units){
        const damage=glare(s,u)
        if(damage&&u.hp>1){u.hp=Math.max(1,u.hp-damage);n++}
      }
      if(n)report(events,'镜光倒灌，'+n+' 队被灼伤。','Reflected light scorched '+n+' teams.')
      return
    }
    if(s.chapter!==11||high(s)||s.tide.tuned===3)return
    let hits=0
    for(const u of s.units){
      if(u.side)continue
      const damage=bellDamage(s,u)
      if(!damage||u.hp===1)continue
      u.hp=Math.max(1,u.hp-damage)
      hits++
    }
    if(hits)report(events,'钟震波及水面与桥梁，'+hits+' 支队伍受伤。','The bells injured '+hits+' teams on water or bridges.')
  }
  function tideProgress(s){
    const t=s.tide
    const [current,required]=[
      ()=>[t.boats.filter(n=>n===-1).length,2],()=>[t.locks,2],()=>[t.letter,3],
      ()=>[t.ships[0],12],()=>[count(t.charts),2],()=>[t.wall,2],
      ()=>[count(t.lights)+t.answer,5],()=>[t.bell?3:Number(held(s,0))+Number(!!t.carrier),3],
      ()=>[t.cargo.reduce((sum,n)=>sum+n,0),9],()=>[count(t.mirrors),2],
      ()=>[t.saved,8],()=>[count(t.tuned)+Number(!king(s)),3]
    ][s.chapter]()
    return {current:Math.min(current,required),required}
  }
  function complete(s){
    const p=tideProgress(s)
    return p.current===p.required
  }
  // The boarding signal alternates between the outer harbors. The middle
  // port is always needed. A palisade frees the garrison to move east.
  const docks=round=>[1,Math.floor(round/2)%2?2:0]
  function tideTurn(s,events){
    const t=s.tide
    switch(s.chapter){
      case 1:
        if(high(s)&&marks(s).every((p,i)=>tideDone(s,i))){
          if(sporeWatch(s)){
            s.pact.used=1
            M.pactReport(events,'孢衣替守空岗，双闸照常计潮。','The spore sentry held the empty watch.')
          }
          t.locks++
          report(events,'守闸成功 '+t.locks+'/2','Gate watches '+t.locks+'/2')
        }
        if(high(s)&&s.pact)s.pact.progress=0
        break
      case 3:
        for(const i of [0,1,2])if(owner(s,i)!=null)t.ships[owner(s,i)]++
        report(events,'拆船 '+t.ships[0]+'/12 · 敌方造船 '+t.ships[1]+'/15','Dismantled '+t.ships[0]+'/12 · Rival fleet '+t.ships[1]+'/15')
        if(t.ships[1]>=15&&t.ships[0]<12)return ['lost','fleet']
        break
      case 4:
        for(const i of [0,1])if(bit(t.proof,i)&&!bit(t.charts,i)&&held(s,i+2)){
          t.charts|=1<<i
          report(events,'第 '+(i+1)+' 份海图已勘正','Chart '+(i+1)+' verified')
        }
        break
      case 5:
        if(high(s)){
          const ready=M.capitalLevel(s,0)>=3&&marks(s).filter((p,i)=>tideDone(s,i)).length>=2
          if(ready||t.wall)report(events,ready?'堤坝守潮 '+(t.wall+1)+'/2':'堤防不足，连续守潮中断',
            ready?'Dike held '+(t.wall+1)+'/2':'Defenses failed. Hold streak reset.')
          t.wall=ready?t.wall+1:0
        }
        break
      case 8:{
        const stock=M.ecoStock(s,0)
        for(const [i,[type,n]] of recipes.entries()){
          const extra=i===2&&!high(s)&&pontoon(s)
          if(t.cargo[i]===3||!held(s,i)||!extra&&high(s)!==(i===2))continue
          const name=marks(s)[i].name
          if(stock[type]<n){
            report(events,name.zh+' 缺料，暂停装船',name.en+' needs more supplies')
            continue
          }
          stock[type]-=n
          t.cargo[i]++
          if(extra){
            s.pact.used=1
            M.pactReport(events,'巨龟架桥，锚链港提前装船。','The pontoon opened an early chain shipment.')
          }
          report(events,name.zh+' 交货 '+t.cargo[i]+'/3',name.en+' shipments '+t.cargo[i]+'/3')
        }
        break
      }
      case 9:
        if(!high(s)){
          t.rays=Number(!!on(s,marks(s)[0]))+2*Number(!!on(s,marks(s)[1]))
          if(t.rays)report(events,'镜面蓄光。下轮守住同色接收台。','Light stored. Hold the matching receivers next turn.')
        }else{
          for(const i of [0,1])if(bit(t.rays,i)&&on(s,marks(s)[i+2]))t.mirrors|=1<<i
          t.rays=0
          report(events,'折光完成 '+count(t.mirrors)+'/2','Beams redirected '+count(t.mirrors)+'/2')
        }
        break
      case 10:
        if(high(s)&&s.round>=4){
          for(const i of docks(s.round))tideDone(s,i)?t.saved++:t.missed++
          report(events,'接走 '+t.saved+' 船 · 遇险 '+t.missed+' 船','Evacuated '+t.saved+' · Stranded '+t.missed)
          if(t.missed>=3)return ['lost','drowned']
        }
        break
      case 11:{
        const i=high(s)?1:0,stock=M.ecoStock(s,0)
        if(!bit(t.tuned,i)&&held(s,i)&&M.fortLevel(s,marks(s)[i])>=1&&stock.crystal>=2){
          stock.crystal-=2
          t.tuned|=1<<i
          report(events,marks(s)[i].name.zh+' 已校准，敌援中断',marks(s)[i].name.en+' tuned. Reinforcements cut off.')
        }
        break
      }
    }
    if(complete(s))return ['won','tide']
  }
  function tideAfter(s,action,events){
    const t=s.tide,points=marks(s)
    if(t.boats)for(const [i,id] of t.boats.entries())if(id>0&&!crew(s,id)){
      t.boats[i]=0
      report(events,'救援队失散，回原处接人。','A rescue party fell. Return to the wreck.')
    }
    if(t.carrier&&!crew(s,t.carrier)){
      t.carrier=0
      if(s.chapter===2)t.letter=0
      report(events,'运送队失散，回原处重新领取。','The carrier fell. Collect the cargo again.')
    }
    if(s.phase!=='playing')return
    if(!s.side&&['move','travel'].includes(action.kind)){
      const u=crew(s,action.id)
      if(!u)return
      const i=points.findIndex(p=>!M.distance(u,p))
      if(s.chapter===0){
        const passenger=t.boats.indexOf(u.id)
        if(i>=0&&i<2&&!t.boats[i]&&passenger<0){
          t.boats[i]=u.id
          report(events,'幸存者上船，返回③避难所。','Survivors aboard. Return to shelter 3.')
        }else if(i===2&&passenger>=0){
          t.boats[passenger]=-1
          report(events,'幸存者安全上岸。','Survivors landed safely.')
        }
      }
      if(s.chapter===2){
        if(i===0&&!t.letter){
          t.letter=1;t.carrier=u.id;u.mp=0
          report(events,'密信到手，去②与友军接头。','Letter collected. Meet an ally at 2.')
        }
        const runner=crew(s,t.carrier)
        if(t.letter===1&&!M.distance(runner,points[1])){
          runner.mp=0
          const next=s.units.filter(v=>!v.side&&M.distance(v,runner)===1).sort((a,b)=>b.mp-a.mp||a.id-b.id)[0]
          if(next){
            t.letter=2;t.carrier=next.id
            const name=M.stats(next).name
            report(events,name.zh+' 已接信，前往③。',name.en+' took the letter. Continue to 3.')
          }else if(i===1)report(events,'等待友军走到信使身旁。','Move another ally next to the courier.')
        }
        if(t.letter===2&&t.carrier===u.id&&i===2)t.letter=3
      }
      if(s.chapter===4&&i>=0&&i<2&&!bit(t.proof,i)){
        t.proof|=1<<i
        report(events,'盐证到手，守住对应地表盐闸。','Evidence recovered. Hold its gate on the surface.')
      }
      if(s.chapter===6&&i>=0){
        if(i<4){
          if(!bit(t.lights,i)&&!flame(u)&&!s.units.some(v=>!v.side&&M.distance(v,u)===1))
            report(events,'需要邻军搭手、火晶石或优势攻击。','Bring an ally, equip a prism or strike with a favorable matchup.')
        }else if(t.lights===15)t.answer=1
        else report(events,'先点亮四盏灯，再进船台。','Light all four lamps before entering the slipway.')
      }
      if(s.chapter===7&&i>0){
        if(!held(s,0))report(events,'锚地失守，先夺回①。','Take anchorage 1 first.')
        else if(i===1&&!t.carrier){
          t.carrier=u.id
          report(events,'真钟到手，护送此队前往③。','Bell secured. Escort this unit to 3.')
        }else if(i===2&&t.carrier===u.id)t.bell=1
      }
    }
    if(s.chapter===0){
      const shelter=on(s,points[2])
      if(shelter&&cover(shelter))for(const [i,id] of t.boats.entries()){
        if(id>0&&M.distance(crew(s,id),shelter)===1){
          t.boats[i]=-1
          report(events,'避难村的接应队把幸存者拉上岸。','The village watch pulled a survivor ashore.')
        }
      }
    }
    if(s.chapter===6&&!s.side){
      const hit=action.kind==='attack'&&events.some(e=>e.kind==='strike'&&e.id===action.id&&e.damage>0)
      const shooter=hit&&crew(s,action.id)
      const foe=hit&&s.units.find(v=>v.id===action.target)
      const attack=shooter&&foe&&(action.attack===undefined?
        M.stats(shooter).attacks.find(a=>M.distance(shooter,foe)<=a.reach):M.stats(shooter).attacks[action.attack])
      for(let i=0;i<4;i++){
        if(bit(t.lights,i))continue
        const u=on(s,points[i])
        const lit=u&&(flame(u)||s.units.some(v=>!v.side&&M.distance(u,v)===1))
        const spark=shooter&&M.distance(shooter,points[i])<=2&&(!foe||M.matchup(attack,foe)>0)
        if(!lit&&!spark)continue
        // Older saves could have toggled the two sentry lamps off.
        // The first new spark also restores their original flame.
        t.lights|=5|(1<<i)
        report(events,'第 '+(i+1)+' 盏灯已点亮。','Lantern '+(i+1)+' lit.')
      }
    }
    if(complete(s)){s.phase='won';s.reason='tide'}
  }
  function validTide(s){
    const t=s.tide
    const number=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
    const shape=initial(s.chapter)
    if(!t||!s.eco||!shape||Object.keys(t).length!==Object.keys(shape).length||
       Object.keys(shape).some(k=>!Object.hasOwn(t,k)))return false
    const end=s.side===1&&s.phase!=='playing'&&['tide','timeout','drowned','fleet'].includes(s.reason)
    const completed=s.round-1+Number(end)
    if((s.phase==='won')!==complete(s)||s.reason==='fleet'&&s.chapter!==3||s.reason==='drowned'&&s.chapter!==10)return false
    if(t.carrier!==undefined&&t.carrier!==0&&!crew(s,t.carrier))return false
    // These missions settle only after the enemy has answered.
    if(s.phase==='won'&&[1,3,4,5,8,9,10].includes(s.chapter)&&!end)return false
    switch(s.chapter){
      case 0:return Array.isArray(t.boats)&&t.boats.length===2&&t.boats.every(n=>n===0||n===-1||crew(s,n))&&!(t.boats[0]>0&&t.boats[0]===t.boats[1])
      case 1:return number(t.locks,Math.min(2,Math.floor(completed/2)))
      case 2:return number(t.letter,3)&&!!t.letter===!!t.carrier&&
        (t.letter!==3||on(s,marks(s)[2])?.id===t.carrier)
      case 3:return Array.isArray(t.ships)&&t.ships.length===2&&number(t.ships[0],14)&&number(t.ships[1],17)&&
        t.ships[0]+t.ships[1]<=3*completed&&(s.reason==='fleet')===(t.ships[1]>=15&&t.ships[0]<12)
      case 4:return number(t.proof,3)&&number(t.charts,completed?3:0)&&(t.charts&t.proof)===t.charts
      case 5:return number(t.wall,Math.min(2,Math.floor(completed/2)))&&(t.wall<2||end&&high(s)&&
        M.capitalLevel(s,0)>=3&&marks(s).filter((p,i)=>tideDone(s,i)).length>=2)
      case 6:return number(t.lights,15)&&(count(t.lights)%2===0||(t.lights&5)===5)&&number(t.answer,1)&&(!t.answer||t.lights===15&&!!on(s,marks(s)[4]))
      case 7:return number(t.bell,1)&&(!t.bell||!!t.carrier&&held(s,0)&&on(s,marks(s)[2])?.id===t.carrier)
      case 8:return Array.isArray(t.cargo)&&t.cargo.length===3&&t.cargo.every((n,i)=>
        number(n,Math.min(3,Math.floor((completed+(i===2?0:1))/2)+Number(i===2&&s.pact?.used===1))))
      case 9:return number(t.mirrors,completed>=2?3:0)&&number(t.rays,3)&&(!t.rays||completed%2===1)
      case 10:return number(t.saved,9)&&number(t.missed,4)&&t.saved+t.missed===2*Math.max(0,Math.floor(completed/2)-1)&&
        (s.reason==='drowned')===(t.missed>=3)
      case 11:return number(t.tuned,3)&&(!bit(t.tuned,0)||completed>=1)&&(!bit(t.tuned,1)||completed>=2)
    }
  }
  Object.assign(M,{initTide,tideDone,tideArmor,bellDamage,bellShock,tideProgress,tideTurn,tideAfter,validTide,tideDocks:docks,tideCargo:recipes,
    tideTactics,tideCover:cover,tideFlame:flame,tideGlare:glare})
})()
