// Borrowed Dawn, IX–XII. Court evidence, moving light, the watch that
// rewinds and a final choice between the two hands of the clock.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {text,ward}=M.tideKit
  const map=s=>M.mapOf(s)
  const posts=s=>map(s).landmarks
  const troops=['infantry','archer','priest','rider','mage']
  const army=s=>s.units.filter(u=>!u.side)
  const at=(s,p)=>s.units.find(u=>!M.distance(u,p))
  const lord=s=>s.units.find(u=>!u.side&&u.type==='leader')
  const regent=s=>s.units.find(u=>u.side&&u.type==='leader')
  const ready=u=>!!u&&!u.side&&!u.acted&&u.mp>0
  const move=(u,{x,y,z})=>({kind:'move',id:u.id,x,y,z})
  const ok=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
  const shape=(q,...keys)=>Object.keys(q).length===keys.length&&keys.every(k=>Object.hasOwn(q,k))
  const report=(...args)=>M.bookReport(...args)
  const lose=s=>{s.phase='lost';s.reason='quest'}
  const badge=i=>'①②③④⑤⑥'[i]

  // The ticket changes the order of the desks, but never the number of
  // solutions. Shift both the desk and the reference in its statement.
  const testimony=[[-1,3,-2,3],[-3,3,1,-2]]
  const clerks=[0,1,2,3]
  // Only the four statements visible in the current objective panel travel
  // to a planning copy. Never store a seed, a solution or the next page.
  const displayed=new WeakMap()
  function statement(s,i){
    const page=displayed.get(s)
    if(page&&page.number===s.quest.copies.length)return page.claims[i]
    const n=Math.min(1,s.quest.copies.length),offset=(s.seed+n)%4
    const k=testimony[n][(i+4-offset)%4]
    return {seat:(Math.abs(k)-1+offset)%4,denies:k<0}
  }
  const truth=s=>2-s.quest.copies.length
  const evidence=s=>clerks.find(a=>clerks.filter(i=>{
    const claim=statement(s,i)
    return (a===claim.seat)!==claim.denies
  }).length===truth(s))
  M.duskChapter({
    duskIndex:9,theme:'zephyr',title:text('死者也能作证','A Dead Witness'),speaker:'leader',
    motif:text('交叉问证','Cross examination'),w:21,h:15,limit:10,hardLimit:8,enemyLimit:6,fieldCap:8,gold:[22,7],
    goal:text('10 回合内找出两卷原件。看任务栏四席的当页口供，第一卷恰有两句真话，第二卷仅一句。派亡灵从原件所在的席位归影取证。第三轮结束仍没取到第一卷或累计两次取错即败。',
      'Recover two originals by round 10. Read the four statements in Objectives. Exactly two are true for the first roll and one for the second. Recall a Duskborn from the correct desk. Lose on two errors or if empty-handed after round 3.'),
    fail:text('书记把真卷扔进了火炉。试着假定原件在某一席，再数四句话里有几句成立。','The clerks burned the originals. Try each possible desk and count the statements it makes true.'),
    story:text('烬灯把废票递给法官。法官指了指门槛上那行字。「死者不得带走原件。至于影子，律法里没写。」四名书记同时开了口。',
      'Cinder handed the void ticket to the judge. “The dead may take no record past this door,” she read. “The law says nothing about shadows.” Four clerks began to talk at once.'),
    tip:text('点任务栏看四句口供。停在席上不会提交答案，按归影时才算。取到第一卷后口供会变。每轮只有一次归影，别让人堵住来路。',
      'Open Objectives for the four statements. Only Recall submits an answer. After a correct copy the testimony changes. Keep the return hex clear.'),
    routes:text('夜翼兽可以越过庭中的水沟。先让射手伏在卷宗后面的树林，取证队可以先出手再归影。第三轮法警将从南侧入庭。',
      'Nightwings can fly over the canal. Cover the desks from the woods. A witness may strike before recalling. Bailiffs enter from the south in round 3.'),
    outro:text('两卷的签名相同。第一卷上，执政官求法庭多借给他女儿一天。第二卷上，出借人一栏密密麻麻写满了别人的孩子。',
      'The signatures matched. In one roll the Regent begged for one more day for his daughter. On the other, the lenders were listed by name. They were all somebody else’s children.'),
    home:[10,12],keep:[10,2],vets:[[8,12],[12,12]],recruits:troops,enemies:['infantry','archer','mage'],
    allies:[['rider',7,9],['rider',13,9],['infantry',10,10],['archer',6,10],['mage',14,10],['priest',9,10]],
    enemy:[['rider',8,4],['infantry',12,4],['archer',15,6],['groveblade',5,5]],
    guards:[['mage',8,3],['thornbow',12,3]],
    posts:[[5,7,0,'柏木席','Cypress'],[8,6,0,'盐席','Salt'],[12,6,0,'蜡席','Wax'],[15,7,0,'铁席','Iron']],
    villages:[[3,9],[17,9],[6,3],[14,3]],ambush:[[3,[['rider',8,10],['mage',12,10]]],[5,[['archer',2,8],['rider',19,7]]]],
    fragments:[[4,10],[16,10],[10,6]],goods:[['prism',12,8],['cloak',8,8],['elixir',5,9],['boots',15,9]],
    vault:['hourglass',10,5],
    plan:[({line,patch,road})=>{
      patch('m',3,[0,1],[20,1],[0,14],[20,14]);patch('f',2,[5,7],[15,7]);patch('h',2,[10,6],[4,4],[16,4])
      line('w',0,[1,7],[7,8],[10,8],[13,8],[19,7]);line('w',0,[10,5],[10,9])
      road([3,9],[5,7],[8,6],[10,4],[12,6],[15,7],[17,9]);road([10,12],[10,2])
      road([5,7],[7,9],[10,12],[13,9],[15,7]);patch('f',1,[6,9],[14,9])
      patch('h',0,[5,7],[8,6],[12,6],[15,7])
    }]
  },{
    init(s){s.quest={copies:[],errors:0}},
    copyHints(s,view){
      displayed.set(view,{number:s.quest.copies.length,claims:clerks.map(i=>statement(s,i))})
      return true
    },
    done(s,i){return s.quest.copies.includes(i)},
    progress(s){return {current:s.quest.copies.length,required:2}},
    valid(s){
      const q=s.quest
      if(!shape(q,'copies','errors')||!Array.isArray(q.copies)||q.copies.length>2||!ok(q.errors,2)||
        q.copies.length+q.errors>s.round)return false
      const check={seed:s.seed,quest:{copies:[]}}
      for(const entry of q.copies){
        if(evidence(check)!==entry)return false
        check.quest.copies.push(entry)
      }
      const burned=q.errors===2||(!q.copies.length&&(s.round>3||s.round===3&&s.side===1&&s.reason==='quest'))
      return burned===(s.reason==='quest')
    },
    summary(s,T){
      const q=s.quest
      return q.copies.length===2?T('原卷齐备','Both copies'):T('真话 ','True ')+truth(s)+'/4 · '+T('错 ','Errors ')+q.errors+'/2'
    },
    hint(s,i,T){
      const {seat,denies}=statement(s,i)
      return (denies?T('不在','Not '):T('就在','At '))+badge(seat)
    },
    after(s,a,events){
      if(a.kind!=='recall'||s.phase!=='playing')return
      const from=events.find(e=>e.kind==='travel'&&e.portal==='recall')?.from
      const i=from?posts(s).findIndex(p=>!M.distance(p,from)):-1
      if(i<0)return
      if(i===evidence(s)){
        s.quest.copies.push(i)
        report(events,badge(i)+' 证词成立。已取 '+s.quest.copies.length+'/2 卷。',badge(i)+' Verified. Copied '+s.quest.copies.length+'/2.')
      }else{
        report(events,'取到了伪卷。','A forgery.')
        if(++s.quest.errors===2)lose(s)
      }
    },
    turn(s){if(s.round>=3&&!s.quest.copies.length)return ['lost','quest']},
    ai(s){
      if(s.echo.spent)return
      const p=posts(s)[evidence(s)],holder=at(s,p)
      if(holder&&!holder.side){
        const back=M.duskRecall(s,holder)
        if(back)return back
        if(ready(holder)){
          const out=M.moves(s,holder.id,true).filter(q=>!posts(s).some(t=>!M.distance(q,t))).sort((a,b)=>a.cost-b.cost)[0]
          if(out)return move(holder,out)
        }
        return
      }
      const scouts=army(s).filter(u=>ready(u)&&M.duskAnchor(s,u)&&u.type!=='leader')
        .sort((a,b)=>M.distance(a,p)-M.distance(b,p))
      if(scouts.length===0&&army(s).length===1)scouts.push(lord(s))
      if(!holder)for(const u of scouts)if(M.moves(s,u.id,true).some(q=>!M.distance(q,p)))return move(u,p)
      if(scouts.length&&scouts[0].mp===M.stats(scouts[0]).mp)return M.pursue(s,scouts[0],p)
    }
  })

  // The four wells are in even columns, so the three possible beams
  // point exactly northeast, north and northwest along the hex axes.
  const bearings=['东北','正北','西北','无光']
  const rayCells=s=>{
    const t=M.time(s)
    return t===3?[]:posts(s).flatMap((p,well)=>[1,2,3].map(d=>({
      x:p.x+(1-t)*d,y:p.y-(t===1?d:Math.ceil(d/2)),z:0,well
    })))
  }
  const beam=(s,i)=>rayCells(s).filter(p=>p.well===i)
  const covered=(s,i)=>beam(s,i).some(p=>at(s,p))
  const sealed=(s,i)=>s.quest.shade[i]===2
  const useful=(s,u)=>rayCells(s).some(p=>!sealed(s,p.well)&&!M.distance(p,u))
  const watching=s=>s.pact&&s.wild[s.pact.den].phase==='waiting'&&M.pactGuard(s)
  // The third hex of one central ray meets the opposite ray's path at
  // another time of day. The prism can cast both shadows from that ridge.
  function mirror(s){
    const boar=watching(s),t=M.time(s)
    if(!boar||s.pact.used||t%2)return -1
    const p=beam(s,t===0?1:2)[2],u=at(s,p)
    const opposite=t===0?2:1
    return u&&!u.side&&u.gear==='prism'&&M.distance(p,boar)===1&&!sealed(s,opposite)&&!covered(s,opposite)?opposite:-1
  }
  M.duskChapter({
    duskIndex:10,theme:'violet',title:text('太阳底下的盲文','Braille in the Sun'),speaker:'priest',
    motif:text('移动日影','Moving shadows'),w:27,h:17,limit:12,hardLimit:8,enemyLimit:7,fieldCap:12,gold:[32,13],
    goal:text('12 回合内护住四口井。每井遮光两轮后封存，全部封存再守到夜末即胜。轮末光线上任一格有友军或敌军就能遮光，井口无效。未封井每次曝晒裂一纹，全场七纹即败。夜间不计。',
      'By round 12 shade each well twice, then survive until night ends. At round end any unit on a ray, even an enemy, casts shade. The well itself does not. Each exposed unsealed well adds a crack. Seven cracks lose. No rays at night.'),
    fail:text('七道裂纹连成了一条缝。别追杀挡在光线上的敌人，先补另一口井。','Seven cracks split the glass. Spare anyone already shading a well and plug a different gap.'),
    story:text('废票在镜谷里晒得发脆。烬灯用手挡住阳光，纸上鼓起了四行小点。一个蒙眼的孩子摸了摸，说，下面那些玻璃井里也有字。',
      'The ticket curled in the Valley of Mirrors. When Cinder shaded it, four lines of raised dots appeared. A blindfolded child read them by touch. “There’s writing in the glass wells too.”'),
    tip:text('金线每轮转向，黎明指向东北，正午正北，黄昏西北。沿线三格任选一格，不必紧挨井口。两次遮光可以间断。敌军行动后再结算。',
      'The gold rays point northeast at dawn, north at noon and northwest at dusk. Use any of three marked cells. Shade need not be consecutive. Check after the enemy acts.'),
    routes:text('让巫师站在井北村庄，在戟卫两格内挡住白昼攻势。根语师擅长在林边缠斗，若它正在遮光，先别动它。等井封好，再让夜翼兽补别处的缺口。',
      'Keep the mage in a village north of a well within two hexes of a Sentinel. A Rootspeaker can pin you at the forest edge, but spare it if it is casting shade. Send a Nightwing to the next gap once a well seals.'),
    outro:text('孩子摸出最后一行字。「白昼钟并不走动，走的是守钟人的脚。」远处，两名守钟人踏上各自的刻度。第三处，指针空着。',
      'The child read the last line. “The Daybell never moves. Its watchmen do.” In the distance two watchmen stepped onto the dial. The third mark was vacant.'),
    home:[13,14],keep:[13,2],vets:[[10,13],[16,13]],recruits:[...troops,'ironwall'],enemies:['infantry','archer','rider'],
    allies:[['rider',6,11],['rider',20,11],['gravepike',12,11],['infantry',17,11],['archer',11,10],
      ['archer',21,10],['mage',8,10],['priest',16,10],['ironwall',7,9]],
    enemy:[['rider',5,4],['mage',10,4],['rootcaller',15,4],['archer',19,4],['rider',22,4]],
    guards:[['mage',11,3],['ironwall',15,3]],
    posts:[[4,9,0,'柳井','Willow'],[10,9,0,'铜井','Copper'],[16,9,0,'瓷井','China'],[22,9,0,'霜井','Frost']],
    ambush:[[3,[['mage',3,5],['rider',7,5]],null,0],[4,[['archer',23,6],['mage',18,6]],null,3],
      [6,[['rider',12,4],['rider',17,5]],null,2]],
    villages:[[4,7],[10,7],[16,7],[22,7],[13,12],[13,4]],
    fragments:[[8,9],[18,9],[13,6]],goods:[['boots',6,9],['potion',11,8],['cloak',17,8],['bell',22,10],['prism',10,10]],
    vault:['aurora',13,8],
    plan:[({line,patch,road})=>{
      patch('m',2,[0,0],[0,15],[26,0],[26,15])
      line('w',1,[0,12],[7,12],[13,11],[18,12],[26,12])
      patch('h',3,[13,7],[5,6],[21,6])
      road([13,14],[4,9],[4,4],[13,2],[22,4],[22,9],[13,14])
      road([10,13],[10,6],[13,2],[16,6],[16,13]);road([1,9],[25,9])
      for(const x of [4,10,16,22]){
        patch('f',1,[x+1,8],[x-1,8]);patch('h',0,[x,9],[x-2,8],[x+2,8],[x,6])
      }
    }]
  },{
    rayCells,
    init(s){s.quest={shade:[0,0,0,0],cracks:0,read:false}},
    done:sealed,
    progress(s){return {current:s.quest.shade.reduce((a,b)=>a+b,0)+Number(s.quest.read),required:9}},
    valid(s){
      const q=s.quest
      return shape(q,'shade','cracks','read')&&Array.isArray(q.shade)&&q.shade.length===4&&
        [...q.shade].every(n=>ok(n,Math.min(2,s.round)))&&ok(q.cracks,7)&&(q.cracks===7)===(s.reason==='quest')&&
        typeof q.read==='boolean'&&(!q.read||s.side===1&&M.time(s)===3&&q.shade.every(n=>n===2))
    },
    summary(s,T){
      return T(bearings[M.time(s)],['NE','N','NW','Dark'][M.time(s)])+' · '+s.quest.shade.join('/')+T(' · 裂 ',' · Cracks ')+s.quest.cracks+'/7'
    },
    hint(s,i,T){
      const n=s.quest.shade[i]
      return n===2?T('封存','Sealed'):n+'/2 · '+(M.time(s)===3?T('待黎明','Await dawn'):covered(s,i)?T('已挡光','Shaded'):
        mirror(s)===i?T('折影','Reflected'):T('暴露','Exposed'))
    },
    turn(s,events){
      const q=s.quest
      if(M.time(s)===3){
        q.read=q.shade.every(n=>n===2)
        return
      }
      const reflected=mirror(s)
      for(const i of clerks)if(!sealed(s,i)){
        if(i===reflected){
          q.shade[i]++
          s.pact.used=1
          s.pact.progress=i+1
          const name=posts(s)[i].name
          M.pactReport(events,'熔甲折影，'+name.zh+'也得到了遮蔽。','The shell reflects a second shadow over '+name.en+'.')
        }else if(covered(s,i))q.shade[i]++
        else if(++q.cracks===7)return ['lost','quest']
      }
      report(events,'遮光 '+q.shade.join(' / ')+' · 裂纹 '+q.cracks+'/7','Shade '+q.shade.join(' / ')+' · Cracks '+q.cracks+'/7')
      if(q.shade.every(n=>n===2))report(events,'井口已封，守到夜末。','All wells sealed. Survive until night ends.')
    },
    reserved:useful,
    ai(s){
      if(M.time(s)===3)return
      const free=army(s).filter(u=>ready(u)&&u.type!=='leader'&&!useful(s,u))
      const reach=new Map()
      for(const i of [0,3,1,2].sort((a,b)=>s.quest.shade[a]-s.quest.shade[b])){
        if(sealed(s,i)||covered(s,i))continue
        const cells=beam(s,i)
        const picks=[]
        for(const u of free){
          if(!reach.has(u.id))reach.set(u.id,M.moves(s,u.id,true))
          for(const [j,p] of cells.entries()){
            const dest=reach.get(u.id).find(q=>!M.distance(p,q))
            if(dest)picks.push({u,p,score:u.hp-3*dest.cost-6*j})
          }
        }
        if(picks.length){
          const {u,p}=picks.sort((a,b)=>b.score-a.score)[0]
          return move(u,p)
        }
      }
    }
  })


  // Each Hand is a real combatant. Distinguish a guard by its return
  // address, not by its unit type or by the cell it happens to occupy.
  const hands=[0,1,2]
  const watch=(s,i)=>s.units.find(u=>u.side&&u.guard&&!M.distance(u.guard,posts(s)[i]))
  const engraved=(s,i)=>{
    const u=at(s,posts(s)[i])
    return !!u&&!u.side&&u.gear==='cloak'
  }
  const sleeping=(s,i)=>i===1&&!s.quest.awake
  const down=s=>hands.filter(i=>!sleeping(s,i)&&!watch(s,i))
  const timeLeft=s=>4-M.time(s)
  function mothBell(s){
    const moth=watching(s),u=at(s,posts(s)[1])
    return moth&&!s.pact.used&&u&&!u.side&&u.gear==='bell'&&M.distance(u,moth)===1
  }
  function clockStrike(s,events){
    if(M.time(s)!==3)return
    const q=s.quest
    if(down(s).length===3)return
    for(const i of [...down(s),...(q.awake?[]:[1])]){
      const base=posts(s)[i],name=base.name
      if(!sleeping(s,i)&&engraved(s,i)){
        report(events,name.zh+' 被披风蒙住了。',name.en+' hidden by a cloak.')
        continue
      }
      if(i!==1&&mothBell(s)){
        s.pact.used=1
        s.pact.progress=i+1
        M.pactReport(events,'琉光蛾跟着铃声飞走了，'+name.zh+'今夜不复活。','The moth follows the bell. '+name.en+' stays down tonight.')
        continue
      }
      const original=i===1?{type:'mage',side:1,branch:1,guard:true,z:0}:map(s).spawns.find(u=>u.guard&&!M.distance(u,base))
      const cells=[base]
      for(const p of M.neighbors(base.x,base.y,0))cells.push(p)
      for(const p of cells.slice(1))cells.push(...M.neighbors(p.x,p.y,0))
      const spot=cells.find(p=>!at(s,p)&&!M.wildAt(s,p)&&'.rfhc'.includes(map(s).tiles[p.y]?.[p.x]))
      if(!spot)continue
      const u=M.spawn(s,{...original,x:spot.x,y:spot.y},true,events)
      u.guard={x:base.x,y:base.y,z:0}
      events.push({kind:'recruit',id:u.id})
      if(sleeping(s,i)){
        q.awake=true
        report(events,'分针苏醒。','The Minute Hand wakes.')
      }else{
        report(events,name.zh+' 回到了表盘上。',name.en+' returned to the dial.')
        q.rewinds++
      }
    }
  }
  // Evaluate legal attack hexes before spending a company's movement.
  // Prefer terrain and match-ups to throwing everyone at the closest foe.
  function assault(s,enemies){
    let choice,best=-Infinity
    const candidates=army(s).filter(u=>!u.acted&&u.type!=='leader')
    for(const u of candidates){
      const rank=M.stats(u)
      const near=enemies.filter(v=>M.distance(v,u)<=u.mp+rank.reach)
      if(!near.length)continue
      const route=[u,...M.moves(s,u.id,true)]
      for(const dest of route){
        const a=dest===u?u:{...u,x:dest.x,y:dest.y,z:dest.z}
        for(const v of near){
          const d=M.distance(a,v)
          if(d>rank.reach||!M.sight(s,a,v))continue
          for(const [index,ability] of rank.attacks.entries()){
            if(ability.reach<d)continue
            const preview=M.forecast(s,a,v,ability)
            const chance=M.exchangeOdds(a,v,preview)
            const score=chance.dealt+chance.kill*36-chance.taken*.65-chance.loss*14-(dest.cost??0)*.5
            if(score<=best)continue
            best=score
            choice=dest===u?{kind:'attack',id:u.id,target:v.id,attack:index}:move(u,dest)
          }
        }
      }
    }
    return choice
  }
  const dial=M.duskChapter({
    duskIndex:11,theme:'eclipse',title:text('守钟人死过几次','The Watch That Never Ends'),speaker:'mage',
    motif:text('午夜回拨','Midnight rewind'),w:25,h:21,limit:16,hardLimit:12,enemyLimit:4,fieldCap:13,gold:[40,0],
    goal:text('16 回合内守住主堡，同时击倒三名守钟人。②分针要等第四轮夜末才苏醒。每夜结束时，倒下的守钟人都会在刻度旁满血归来。让我方穿影叶披风站在空刻度上，可阻止该人当夜复活。',
      'Defend the keep and defeat all three Hands together by round 16. The Minute Hand wakes at the end of round 4. Every night’s end restores fallen Hands beside their marks. An ally wearing a Veil cloak on a vacant mark prevents its revival for that night.'),
    story:text('两个守钟人向烬灯敬礼。他们的第三个伙伴还睡在钟楼里。烬灯亲手在同一场大雪里埋葬了这三名老兵。「将军，我们还要走几圈？」',
      'Two Hands saluted Cinder. Their third companion still slept in the belfry. He had buried all three in a single snowstorm. “General, how many laps are left?”'),
    tip:text('守钟人离开原位仍须击倒。遮住①③能让第五轮只剩②。没有披风也可以先留残血的守钟人活到分针苏醒，再集火。',
      'Follow a Hand if it leaves its mark. Veil 1 and 3 so only 2 stands in round 5. Without cloaks leave both wounded until the Minute Hand wakes, then strike together.'),
    routes:text('北刻铁卫怕巫师，南刻狮鹫怕双弓。留一名戟卫守中桥西岸，别让提灯卫士摸到主堡。首夜用披风遮住一处刻度。分针苏醒时让夜翼兽咬住它。',
      'Break the north armor with mages and the south gryphon with two bows. Hold the west end of the center bridge with a Sentinel to stop the Lamplighter. Veil a mark on the first night. Pounce on the waking caster with a Nightwing.'),
    outro:text('三只手终于落了下来。钟壳里没有齿轮，只有一枚银色的乳牙。烬灯记得那个女孩。她曾央求父亲，别再让她过第九个生日。',
      'Three hands fell still. Inside the bell lay a silver milk tooth. Cinder remembered the girl. She had begged her father not to make her turn nine again.'),
    home:[4,10],keep:[21,10],vets:[[3,8],[3,12]],recruits:[...troops,'dryad'],enemies:['infantry','rider','archer'],
    allies:[['mage',8,5],['mage',7,4],['priest',6,6],['gravepike',7,9],['rider',7,11],['rider',9,10],
      ['archer',7,15],['archer',8,16],['infantry',7,17]],
    enemy:[['archer',17,6],['lamplancer',18,10]],
    guards:[['ironwall',12,4],['gryphon',12,16],['archer',20,8]],
    posts:[[12,4,0,'时针','Hour'],[15,10,0,'分针','Minute'],[12,16,0,'秒针','Second']],
    villages:[[6,4],[6,16],[9,8],[10,12],[17,6],[17,14]],
    ambush:[[3,[['rider',6,3],['archer',10,3]],null,0],[3,[['mage',7,18],['rider',10,17]],null,2],
      [8,[['archer',6,8]],null,1],[7,[['rider',5,13],['mage',8,12]],null,2],
      [9,[['mage',8,4],['infantry',9,6]],null,0],[11,[['mage',9,9],['rider',7,11]],null,1]],
    fragments:[[8,7],[9,13],[14,10]],goods:[['cloak',9,4],['cloak',9,16],['prism',9,5],['bell',8,14],['boots',9,11],['elixir',11,10]],
    vault:['phoenix',15,9],
    plan:[({patch,line,road})=>{
      patch('m',3,[1,1],[1,19],[23,1],[23,19]);patch('h',4,[12,4],[12,16])
      patch('f',2,[8,9],[8,13],[18,10])
      line('w',1,[12,0],[12,4],[10,8],[11,10],[10,12],[12,16],[12,20])
      line('m',0,[13,7],[17,7],[19,5]);line('m',0,[13,13],[17,13],[19,15])
      road([4,10],[6,4],[12,4],[17,4],[21,10],[17,16],[12,16],[6,16],[4,10]);road([4,10],[21,10])
      road([9,4],[9,8],[9,12],[9,16]);road([13,4],[13,10],[13,16])
      patch('h',0,[12,4],[12,16],[9,5],[9,15],[13,10],[10,4],[10,16]);patch('f',1,[8,15],[8,6]);patch('f',0,[8,10])
    }]
  },{
    init(s){s.quest={rewinds:0,awake:false}},
    done(s,i){return !sleeping(s,i)&&!watch(s,i)},
    progress(s){return {current:down(s).length,required:3}},
    valid(s){return shape(s.quest,'rewinds','awake')&&typeof s.quest.awake==='boolean'&&(!s.quest.awake||s.round>4)&&ok(s.quest.rewinds,2*Math.floor(s.round/4))},
    summary(s,T){return T('距回拨 ','Rewind in ')+timeLeft(s)+(s.quest.awake?T(' 轮 · 复活 ',' · Revived ')+s.quest.rewinds:T(' 轮 · ②沉睡',' · ② sleeps'))},
    hint(s,i,T){
      const u=watch(s,i)
      if(sleeping(s,i))return T('首夜后苏醒','Wakes after first night')
      if(u&&M.explored?.(s,u)===false)return T('尚未探明','Unexplored')
      if(u)return M.stats(u).name[T('zh','en')]+' '+u.hp+' HP'
      return engraved(s,i)?T('遮蔽中','Covered'):T('倒下 · 夜末复活','Fallen · returns at night’s end')
    },
    turn:clockStrike,
    reserved(s,u){return !s.quest.awake||M.time(s)===3&&u.gear==='cloak'&&down(s).some(i=>!M.distance(u,posts(s)[i]))},
    ai(s){
      const targets=hands.map(i=>watch(s,i)).filter(Boolean)
      // While the minute hand sleeps the two wings may already be clear.
      // Guard the approach instead of spending three turns under fire.
      if(!targets.length&&!s.quest.awake){
        const raiders=s.units.filter(v=>v.side&&!v.guard&&v.type!=='leader'&&
          v.x<=posts(s)[0].x&&(!s.fog||M.explored(s,v)))
        if(raiders.length)return assault(s,raiders)
      }
      if(!targets.length)return
      const hit=assault(s,targets)
      if(hit)return hit
      if(M.time(s)===3)for(const i of down(s)){
        const p=posts(s)[i]
        if(at(s,p))continue
        const u=army(s).find(a=>ready(a)&&a.gear==='cloak'&&M.moves(s,a.id,true).some(q=>!M.distance(q,p)))
        if(u)return move(u,p)
      }
      for(const u of army(s)){
        if(!ready(u)||u.type==='leader'||u.mp!==M.stats(u).mp)continue
        const nearest=targets.sort((a,b)=>M.distance(u,a)-M.distance(u,b))[0]
        const march=M.pursue(s,u,nearest)
        if(march)return march
      }
    }
  })
  for(const u of dial.spawns)if(u.guard&&u.type==='archer')u.branch=1


  // The fork is chosen by Cinder in person. Both alternatives use the same
  // terrain and stop the same raids but change what a unit does on that land.
  const runes=['f','h','b']
  const gift=(s,i)=>army(s).filter(u=>u.twilight&&u.hp>8&&M.distance(u,posts(s)[i+2])<=1)
    .sort((a,b)=>b.hp-a.hp||a.id-b.id)[0]
  const total=s=>s.quest.runes.reduce((a,b)=>a+b,0)
  const keeper=(s,u)=>hands.some(i=>s.quest.runes[i]<3&&gift(s,i)===u)
  const mark=(s,i,events)=>{
    if(i<0||s.quest.runes[i])return
    s.quest.runes[i]=1
    report(events,badge(i+2)+' 已裂开。执政官失去一层防护。',badge(i+2)+' cracked. The Regent lost a layer of armor.')
  }
  const endings=[
    text('钟楼上的孩子伸手接住了一粒雪。','A child on the belfry caught a single flake of snow.'),
    text('钟裂成两半。清晨，城里的人在门口捡到了自己的日子，烬灯和老兵们终于睡着了。女孩一个人吹灭了九根蜡烛。次年，镇上第一次有人卖十根一包的蜡烛。',
      'The bell broke in two. At dawn people found their days on their doorsteps. Cinder and his veterans finally slept. The girl blew out nine candles alone. Next year the town sold candles in packs of ten for the first time.'),
    text('第九天归还时，执政官摘下了冠冕，陪女儿走下钟楼。他们决定用往后的日子一家家还债。烬灯接过空白的值夜簿，在第一栏写下两个字。「自愿。」',
      'On the ninth day the Regent laid down his crown and walked down the stairs with his daughter. They would spend their remaining years repaying the townsfolk door to door. Cinder took the blank night watch roster. He wrote “Volunteers” at the top.')
  ]
  M.duskChapter({
    duskIndex:12,theme:'dawn',title:text('第十根蜡烛','The Tenth Candle'),speaker:'leader',
    motif:text('两种明天','Two tomorrows'),w:31,h:21,limit:22,hardLimit:17,enemyLimit:10,fieldCap:15,gold:[48,18],defendKeep:true,court:true,
    goal:text('22 回合内守住主堡。前两轮让烬灯踏上①或②定下结局，不可改选。①碎钟，分别从森林、山丘、桥上主动普攻，刻齐三印并击败执政官。②还日，保住执政官性命，向③④⑤各归还三天。',
      'By round 22 defend home and finish one ending. Cinder must enter 1 or 2 by round 2 to commit. At 1 shatter the bell. Launch a normal attack from woods, hills and a bridge and defeat the Regent. At 2 spare him and return three days each to 3, 4 and 5.'),
    fail:text('第二轮结束前必须由烬灯选路。选择还日后，执政官不能死，包括死于反击。','Cinder must decide by the end of round 2. If returning days, keep the Regent alive even during counterattacks.'),
    story:text('女孩抱着一盒没用完的蜡烛，坐在通往钟楼的岔路口。「砸了钟，父亲和你们都能休息。可要是有人愿意把九天光阴还回去，父亲就能亲口跟他们道歉。」',
      'The girl sat at the fork with a box of unused candles. “Break the bell and Father can rest, like you. Or give back nine days so he can apologize to everyone himself.”'),
    tip:text('碎钟时，亡灵也能从③④⑤归影补刻对应的印记。还日时，每次我方收兵，③④⑤各从一格内生命最高且超过 8 点的我方亡灵收 8 生命，换回一天。守到敌方行动结束结算。',
      'When shattering, recalling from 3, 4 or 5 also marks that terrain. When returning days, each of 3, 4 and 5 takes 8 HP from the healthiest friendly Duskborn within one hex at player turn end, earning a day if above 8 HP. Survive the enemy reply.'),
    routes:text('碎钟每印削去执政官 25% 普攻减伤，南桥让夜枭隔水破甲后归影。还日用戟卫护住山上的献日者，术士带铃补血。两路都能靠完成各处任务截断援军。',
      'Each mark strips 25% strike resistance. Cast across the south bridge with the owl, then Recall. To return days, protect donors on the hill with a Sentinel and bring a bell for healing. Both paths can cut off reinforcements at each homestead.'),
    outro:endings[0],
    home:[5,10],keep:[25,10],vets:[[3,8],[3,12]],recruits:[...troops,'dryad','ironwall'],enemies:['archer','infantry','mage','rider'],
    allies:[['mage',9,5],['infantry',8,7],['archer',10,6],['priest',8,5],['rider',9,9],['gravepike',10,11],
      ['wispwing',8,13],['archer',9,15],['mage',10,14],['priest',8,16]],

    enemy:[['infantry',16,6],['outrider',15,8],['archer',17,11],['mage',16,14],['ironwall',18,15],['cinderseer',20,8],['infantry',20,12]],
    guards:[['archer',21,6],['rider',21,14],['smith',23,9],['priest',23,11]],
    posts:[[7,8,0,'碎钟誓','Shatter'],[7,12,0,'还日誓','Return'],[13,5,0,'林中旧宅','Woods'],[13,10,0,'山上旧宅','Hill'],[13,15,0,'桥上旧宅','Bridge']],
    villages:[[6,5],[6,15],[11,8],[11,12],[19,5],[19,15],[22,10]],
    ambush:[[3,[['rider',7,4],['mage',6,7]],null,2],[4,[['archer',7,9],['rider',8,10]],null,3],
      [5,[['infantry',7,14],['mage',6,13]],null,4],[8,[['mage',8,4],['rider',7,7]],null,2],
      [10,[['archer',8,12],['ironwall',6,11]],null,3],[12,[['rider',7,15],['infantry',6,12]],null,4]],
    fragments:[[10,4],[11,16],[15,10]],goods:[['bell',11,5],['prism',12,10],['cloak',11,14],['elixir',14,9],['potion',11,6],['boots',12,15],['potion',11,15]],
    vault:['aurora',16,10],wards:[ward('fragment',[15,10],'lanternbee',{fragments:2,hp:85,attack:22})],
    plan:[({line,patch,road})=>{
      patch('m',4,[0,0],[0,20],[30,0],[30,20]);patch('m',2,[18,8],[18,12])
      patch('f',3,[13,5],[23,13],[8,15]);patch('h',2,[13,10],[22,7])
      line('w',1,[13,20],[13,15],[16,13],[16,7],[18,0])
      road([5,10],[7,8],[10,5],[13,5],[19,5],[25,10],[19,15],[13,15],[10,15],[7,12],[5,10])
      road([5,10],[25,10]);road([11,5],[11,15]);road([20,5],[20,15])
      patch('f',1,[13,5]);patch('h',1,[13,10]);patch('b',0,[12,15],[13,15],[14,15])
      patch('f',1,[7,8],[7,12]);patch('h',1,[8,6],[8,14]);patch('f',0,[12,14],[11,15])
    }]
  },{
    init(s){s.quest={path:0,runes:[0,0,0],safe:false}},
    done(s,i){
      const q=s.quest
      return i<2?q.path===i+1:q.runes[i-2]===(q.path===1?1:3)
    },
    progress(s){
      if(s.quest.path===1)return {current:total(s)+Number(!regent(s)),required:4}
      return {current:total(s)+Number(s.quest.safe),required:10}
    },
    armor(s){return s.quest.path===1?25*(3-total(s)):75},
    outro(s){return endings[s.quest.path]},
    valid(s){
      const q=s.quest
      if(!shape(q,'path','runes','safe')||!ok(q.path,2)||!Array.isArray(q.runes)||q.runes.length!==3||
        ![...q.runes].every(n=>ok(n,[0,1,Math.min(s.round,3)][q.path]))||typeof q.safe!=='boolean')return false
      if(q.safe&&!(q.path===2&&total(s)===9&&regent(s)&&s.side===1&&s.phase==='won'))return false
      if(!q.path&&s.round>2)return false
      const expired=!q.path&&s.round===2&&s.side===1&&s.phase==='lost'
      const broken=q.path===2&&!regent(s)
      return (s.reason==='quest')===((expired||broken)&&s.reason!=='leader'&&s.reason!=='fort')
    },
    summary(s,T){
      const q=s.quest
      if(!q.path)return T('烬灯选路 · 两轮内','Choose by round 2')
      if(q.path===1)return T('碎钟 · 林山桥 ','Shatter · F/H/B ')+q.runes.map(n=>n?'✓':'○').join('')+(regent(s)?'':' · ✓')
      return T('还日 · 林山桥 ','Return · F/H/B ')+q.runes.join('/')
    },
    hint(s,i,T){
      const q=s.quest
      if(i<2)return !q.path?T('烬灯停格选定','Cinder commits here'):q.path===i+1?T('已立誓','Chosen'):T('已关闭','Closed')
      if(!q.path)return T('在此刻印或还日','Mark or repay here')
      if(q.path===1)return q.runes[i-2]?T('已刻印','Marked'):T('普攻或归影','Strike or recall')
      return q.runes[i-2]+'/3 · '+(q.runes[i-2]===3?T('已还清','Paid'):gift(s,i-2)?T('可还日','Ready'):T('需亡灵 9 生命','Duskborn 9 HP'))
    },
    after(s,a,events){
      if(s.phase!=='playing')return
      const q=s.quest
      if(q.path===2&&!regent(s))return lose(s)
      if(s.side)return
      if(a.kind==='move'&&!q.path&&a.id===lord(s)?.id){
        const i=posts(s).findIndex(p=>!M.distance(lord(s),p))
        if(i===0||i===1){
          q.path=i+1
          const oath=posts(s)[i].name
          report(events,'烬灯立下'+oath.zh+'。','Cinder swore the oath of '+oath.en+'.')
        }
      }
      if(q.path!==1)return
      if(a.kind==='attack'){
        const u=s.units.find(v=>v.id===a.id)??events.find(e=>e.kind==='death'&&e.id===a.id)
        if(u)mark(s,runes.indexOf(map(s).tiles[u.y][u.x]),events)
      }
      if(a.kind==='recall'){
        const from=events.find(e=>e.kind==='travel'&&e.portal==='recall').from
        mark(s,posts(s).findIndex(p=>!M.distance(p,from))-2,events)
      }
    },
    shock(s,events){
      const q=s.quest
      if(q.path!==2)return
      for(const i of hands){
        const u=gift(s,i)
        if(!u||q.runes[i]===3)continue
        u.hp-=8
        q.runes[i]++
        report(events,badge(i+2)+' 归还一天 · −8 生命',badge(i+2)+' One day returned · −8 HP')
      }
    },
    turn(s){
      if(!s.quest.path&&s.round>=2)return ['lost','quest']
      if(s.quest.path===2&&total(s)===9)s.quest.safe=true
    },
    reserved(s,u){return s.quest.path===2&&keeper(s,u)},
    ai(s){
      const q=s.quest,p=posts(s),king=lord(s)
      if(!q.path)return M.pursue(s,king,p[0])
      if(M.duskRecall(s,king)&&!M.distance(M.duskAnchor(s,king),map(s).spawns[0]))return M.duskRecall(s,king)
      const free=army(s).filter(u=>ready(u)&&u.twilight&&(u.type!=='leader'||!regent(s)))
      if(q.path===2){
        for(const i of hands){
          if(q.runes[i]===3||gift(s,i))continue
          const goal=p[i+2]
          const units=free.filter(u=>!keeper(s,u)&&u.hp>8).sort((a,b)=>M.distance(a,goal)-M.distance(b,goal))
          for(const u of units){
            const space=M.moves(s,u.id,true).filter(t=>M.distance(t,goal)<=1)
              .sort((a,b)=>a.cost-b.cost)[0]
            if(space)return move(u,space)
          }
          const first=units.find(u=>u.mp===M.stats(u).mp)
          if(first)return M.pursue(s,first,goal)
        }
        return
      }
      if(!s.echo.spent)for(const i of hands){
        if(q.runes[i])continue
        const spot=p[i+2],u=at(s,spot)
        if(u&&M.duskRecall(s,u))return M.duskRecall(s,u)
        if(!u){
          const scout=free.filter(u=>M.duskAnchor(s,u)&&M.moves(s,u.id,true).some(t=>!M.distance(t,spot)))
            .sort((a,b)=>M.distance(a,spot)-M.distance(b,spot))[0]
          if(scout)return move(scout,spot)
        }
      }
      if(total(s)===3&&regent(s))return assault(s,[regent(s)])
      // When the Regent fell early there may be no one left to fight.
      // Step away from an occupied seal, or stage for next round’s recall.
      if(!regent(s)&&!s.echo.spent&&total(s)<3){
        const actors=free.length?free:[king].filter(ready)
        for(const i of hands){
          if(q.runes[i])continue
          const target=p[i+2],onPost=at(s,target)
          if(ready(onPost)){
            const step=M.moves(s,onPost.id,true).filter(v=>M.distance(v,target)===1)
              .sort((a,b)=>a.cost-b.cost)[0]
            if(step)return move(onPost,step)
          }
          const nearest=actors.filter(u=>u.mp===M.stats(u).mp).sort((a,b)=>M.distance(a,target)-M.distance(b,target))[0]
          if(nearest)return M.pursue(s,nearest,target)
        }
      }
    }
  })

  Object.assign(M.pactPlans??={}, {
    dusk10:{
      type:'slagboar',stationary:true,title:text('一束光，两道影','Two shadows'),
      valid:(s,p)=>p.used===0?p.progress===0:p.used===1&&[2,3].includes(p.progress)&&s.quest?.shade?.[p.progress-1]>0,
      task:text('仅限熔甲豚平静驻守时。黎明或黄昏，带火晶石守住它正北相邻的山丘，直到敌军行动结束。',
        'Only while the boar guards peacefully. At dawn or dusk, hold the hill immediately north of it with a Fire prism through the enemy turn.'),
      reward:text('这道光影还能替另一口中井遮光一次。黎明补③，黄昏补②。已有遮蔽或已封存时保留机会。','Also shade the other central well once, 3 at dawn or 2 at dusk. Save the effect if it is shaded or sealed.'),
      status:(s,p)=>p.used?text('已替第 '+p.progress+' 井遮光。','Second shadow cast on well '+p.progress+'.'):
        !watching(s)?text('熔甲不再反光。','The shell no longer reflects.'):mirror(s)>=0?text('已对准，守到轮末。','Aligned. Hold until round end.'):
        M.time(s)%2?text('等待黎明或黄昏。','Wait for dawn or dusk.'):text('检查火晶石和中井。','Check the prism and central wells.')
    },
    dusk11:{
      type:'glowmoth',stationary:true,title:text('借一声晚钟','A borrowed chime'),
      valid:(s,p)=>p.used===0?p.progress===0:p.used===1&&[1,3].includes(p.progress)&&s.round>=4,
      task:text('仅限琉光蛾平静驻守时。夜末让携回春铃的友军守住②分针刻度，并击倒①或③守钟人。',
        'Only while the moth guards peacefully. At night’s end hold Minute mark 2 with a Verdant bell wearer and defeat Hand 1 or 3.'),
      reward:text('拦下一次外圈复活，优先①，跳过已被披风遮住的刻度。②仍会醒来或复活。','Prevent a single outer revival. Try 1 before 3 and skip cloaked marks. Hand 2 still wakes or revives.'),
      status:(s,p)=>p.used?text('已阻止第 '+p.progress+' 针复活一次。','Prevented one revival of Hand '+p.progress+'.'):
        !watching(s)?text('琉光蛾已离开钟楼。','The moth has left the clock.'):mothBell(s)?text('铃已就位，守到夜末。','Bell ready. Hold until night ends.'):
        text('带回春铃到②。','Take the bell to 2.')
    }
  })
})()
