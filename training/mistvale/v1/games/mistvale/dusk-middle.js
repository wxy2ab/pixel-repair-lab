// The old mint district of Borrowed Dawn. Each chapter is a self-contained
// ruleset so the campaign can also be tested without loading the other acts.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {text}=M.tideKit
  const host=['infantry','archer','rider','priest','mage']
  const marks=s=>M.mapOf(s).landmarks
  const tile=(s,p)=>M.mapOf(s).tiles[p.y][p.x]
  const cell=(s,p)=>s.units.find(u=>!M.distance(u,p))
  const owner=(s,i)=>s.villages[M.villageKey(marks(s)[i])]
  const held=(s,i)=>owner(s,i)===0
  const count=s=>marks(s).filter((_,i)=>held(s,i)).length
  const army=s=>s.units.filter(u=>!u.side)
  const active=u=>u&&!u.side&&!u.acted&&u.mp>0
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  const report=(...args)=>M.bookReport(...args)
  const n=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
  const flags=['①','②','③']
  const freePorts=s=>marks(s).filter((_,i)=>!held(s,i))
  const settled=s=>s.round-Number(!['quest','timeout','chronicle'].includes(s.reason))
  const guardPort=(s,u)=>marks(s).some(p=>!M.distance(p,u))
  // The outer bank has less cover. Give preference to units which can take
  // a toll house this turn over a faster scout stranded behind a river.
  function occupy(s){
    const free=army(s).filter(u=>active(u)&&!guardPort(s,u)&&u.type!=='leader')
    for(const p of freePorts(s)){
      if(cell(s,p))continue
      for(const u of free.sort((a,b)=>M.distance(p,a)-M.distance(p,b))){
        if(M.distance(p,u)<=u.mp&&M.moves(s,u.id,true).some(q=>!M.distance(p,q)))return move(u,p)
      }
    }
    const pool=army(s).filter(u=>!guardPort(s,u)&&u.type!=='leader')
    for(const p of freePorts(s)){
      const u=pool.sort((a,b)=>M.distance(p,a)-M.distance(p,b)).shift()
      if(!active(u)||cell(s,p)?.side&&M.targets(s,u.id).includes(cell(s,p).id))continue
      const a=M.pursue(s,u,p)
      if(a)return a
    }
  }

  // V. Sale proceeds go into escrow at the actual price of each trade.
  // A second-tier market improves liquidation, but costs the very materials
  // that could have serviced the debt or fortified a house.
  const interest=s=>5*(3-count(s))
  // The wood and stone are also the firing positions for the two ports.
  // Secure them before the column breaks ranks to storm the east bank.
  function staffBanks(s){
    if(s.round===1){
      const archers=army(s).filter(u=>active(u)&&u.type==='archer'&&u.mp===M.stats(u).mp)
      for(const p of M.mapOf(s).economy.sources){
        if(!['wood','stone'].includes(p.type)||cell(s,p)||
          !marks(s).slice(0,2).some(port=>M.distance(port,p)===1))continue
        const u=archers.find(a=>M.moves(s,a.id,true).some(dest=>!M.distance(dest,p)))
        if(u)return move(u,p)
      }
    }
    return occupy(s)
  }
  const debtAI=(s,quote)=>{
    const stock=M.ecoStock(s,0),has=t=>M.economy.has(s,0,t)
    if(!has('market')){
      const market=quote('build','market')||(!stock.gem&&quote('buy','gem'))
      if(market)return market
    }
    if(has('market')&&!M.economy.has(s,0,'market',2)){
      const index=M.economy.plotIndex(s,'market')
      const market=s.eco.sites[index]
      if(market&&!market.branch){
        const level=quote('upgrade','market',{index,branch:2})
        if(level)return level
        if(stock.gem<2&&s.gold[0]>=6)return quote('buy','gem')
      }
    }
    for(const t of ['mill','quarry'])if(!has(t)){
      const build=quote('build',t)
      if(build)return build
    }
    const left=Math.min(14,s.quest.debt+interest(s))-s.quest.escrow
    if(left<=0)return
    const available=type=>Math.max(0,stock[type]-
      (type==='wood'||type==='stone'?(!has('mill')||!has('quarry')?3:0):0))
    const types=['wood','stone','crystal','metal','gem'].filter(t=>available(t)>0)
    const price=t=>M.economy.prices(s,t).sell
    const most=types.sort((a,b)=>available(b)*price(b)-available(a)*price(a))[0]
    if(most){
      const amount=[5,3,1].find(k=>k<=available(most)&&k*price(most)<=left)??1
      return quote('sell',most,{amount})
    }
  }
  M.duskChapter({
    duskIndex:5,theme:'marsh',title:text('吃掉明天的利息','Interest Due Tomorrow'),speaker:'priest',
    motif:text('渡口清债','River bonds'),w:30,h:20,limit:20,hardLimit:16,
    fieldCap:14,enemyLimit:11,gold:[42,12],works:true,defendKeep:true,
    story:text('渡口的账房只有九岁。他昨晚还是个老人。三个税吏拿着同一张借据，每晚各收五年寿数。烬灯在背页找到了小字，债主必须接受货款抵债。',
      'The ferryman’s clerk was nine. Last night he was an old man. Three collectors charged five years each night on a single bond. Cinder read the small print. The creditors had to accept proceeds from the sale of goods.'),
    goal:text('20 回合内守住主堡并清偿 48 金债务。每轮卖出物资的前 14 金自动抵债，轮末结账。①②③每处未归我方的渡口先加 5 金利息。结账后债务达到 65 金即败。',
      'Keep the castle and clear 48 gold of debt by round 20. The first 14 gold earned by selling resources each round is set aside. After the enemy turn add 5 interest per port outside your control, then pay. Owing 65 or more ends the game.'),
    tip:text('城建里卖出物资才能还款。二级集市让木石卖价翻倍。留一笔钱应付招募，先守两岸，强攻第三处会拉长战线。',
      'Sell supplies in Town to repay the bond. A level-two market doubles timber and stone prices. Save cash for recruits. A third port cuts interest but stretches your lines.'),
    routes:text('让幽影射手先占北林木场和南丘石场。戟卫守南村，紧邻石场射手可加强反击。别让弓骑隔桥策应，等它过桥再两边夹击。',
      'Take the lumber camp and the quarry with archers first. A Sentinel beside the quarry archer can counter harder from the south village. Let the Range Rider cross and surround it before it can support the enemy line.'),
    fail:text('债主收走了整条河的明天。抢渡口可以停息，卖出物资才能还本。','The creditors took tomorrow from every household. Take ports to stop interest and sell goods to clear principal.'),
    outro:text('账房又长回了白胡子。原来他把孩子们的欠款全签在自己名下。他拿出一枚没有字的日钱，请烬灯听听里面的脚步。',
      'The clerk’s beard turned white again. He had signed for every child on the river. He handed Cinder a blank daymark and asked him to listen to the footsteps inside.'),
    home:[4,10],keep:[25,9],vets:[[3,7],[3,14]],recruits:[...host,'miner','dryad'],enemies:['archer','rider','mage','infantry'],
    allies:[['rider',7,8],['archer',7,6],['mage',6,13],['rider',7,12],['priest',6,10],['gravepike',8,13],['ironwall',8,6],['archer',8,10]],
    enemy:[['rider',17,5],['infantry',16,12],['mage',18,14],['outrider',17,7],['infantry',18,9],['groveblade',17,13]],
    guards:[['archer',22,9],['smith',19,8]],
    posts:[[11,4,0,'北堰','North weir'],[11,15,0,'南堤','South levee'],[20,9,0,'东滩','East bank']],
    villages:[[11,4],[11,15],[20,9],[8,9],[16,9],[22,15],[23,5]],
    fragments:[[8,4],[8,15],[14,10]],vault:['crown',16,8],
    goods:[['boots',10,9],['purse',10,14],['cloak',9,5],['prism',12,13],['bell',10,10]],
    ambush:[[2,[['archer',9,2],['infantry',7,5]],null,0],[2,[['rider',7,16],['infantry',10,17]],null,1],
      [6,[['mage',14,10],['ironwall',15,10]],null,2],[8,[['infantry',9,7],['rider',8,12]]],[11,[['archer',13,4],['archer',13,15]]]],
    deposits:[['wood',10,4],['stone',10,15],['gem',12,7],['metal',17,8],['crystal',17,12],['wood',21,6],['stone',23,13]],
    plan:[({patch,line,road})=>{
      patch('m',3,[1,0],[0,19],[29,19],[29,1]);patch('f',3,[10,4],[7,7],[21,15])
      line('h',2,[6,14],[12,16],[18,14]);patch('h',3,[21,7]);patch('f',2,[16,10])
      line('w',1,[14,0],[14,4],[11,10],[15,15],[15,19])
      line('w',1,[14,4],[19,7],[19,12],[15,15])
      road([4,10],[8,6],[11,4],[17,5],[23,5],[25,9])
      road([4,10],[8,13],[11,15],[18,14],[22,15],[25,9])
      road([8,9],[12,9],[16,9],[20,9],[25,9])
      patch('f',0,[10,4],[21,6],[10,9]);patch('h',0,[10,15],[12,7],[17,8],[17,12],[23,13],[11,14])
    }]
  },{
    init(s){s.quest={debt:48,escrow:0}},
    done:held,front:marks,reserved:guardPort,ai:staffBanks,economy:debtAI,
    funded:s=>M.economy.has(s,0,'market')&&M.economy.has(s,0,'mill'),
    progress:s=>({current:Math.max(0,48-s.quest.debt),required:48}),
    summary(s,T){
      const q=s.quest
      return T('欠 ','Due ')+q.debt+T(' · 利息 +',' · Interest +')+interest(s)+T(' · 已卖 ',' · Sales ')+q.escrow+'/14'
    },
    hint:(s,i,T)=>held(s,i)?T('已停息','No interest'):T('利息 +5','+5 interest'),
    valid(s){
      const q=s.quest,turns=settled(s)
      return n(q.debt,79)&&n(q.escrow,14)&&q.debt>=48-14*turns&&q.debt<=48+15*turns&&
        (q.debt>=65)===(s.reason==='quest')
    },
    after(s,a,events){
      if(s.side||a.kind!=='economy'||a.op!=='sell')return
      const q=s.quest,pay=Math.min(14-q.escrow,(a.amount??1)*M.economy.prices(s,a.type).sell)
      if(!pay)return
      s.gold[0]-=pay
      q.escrow+=pay
      report(events,'货款抵债 '+q.escrow+'/14','Bond payment '+q.escrow+'/14')
    },
    turn(s,events){
      const q=s.quest,cost=interest(s)
      q.debt=Math.max(0,q.debt+cost-q.escrow)
      report(events,'利息 +'+cost+'，抵债 '+q.escrow+'，尚欠 '+q.debt,'Interest +'+cost+', paid '+q.escrow+', balance '+q.debt)
      q.escrow=0
      if(q.debt>=65)return ['lost','quest']
    }
  })


  // VI. The dies respond to the ground under the attacker. A counterstrike
  // or a pass through the terrain is not a rubbing. Any hex of that kind works.
  const lands=['f','h','b']
  const prints=['林','丘','桥'],printsEn=['Woods','Hill','Bridge']
  const etched=(s,i)=>!!(s.quest.mask&(1<<i))
  const imprints=s=>lands.filter((_,i)=>etched(s,i)).length
  function rub(s){
    if(s.quest.bearer){
      const u=s.units.find(u=>u.id===s.quest.bearer)
      return M.duskRecall(s,u)
    }
    const troops=army(s).filter(u=>!u.acted)
    const foes=s.units.filter(u=>u.side&&(!s.fog||M.explored(s,u)))
    // Pick an actual hit opportunity before advancing. Avoid sending a rider
    // to a spot only a ranged unit can use, or losing the sole bridge hex.
    const fresh=p=>{const i=lands.indexOf(tile(s,p));return i>=0&&!etched(s,i)}
    for(const u of troops)if(fresh(u)){
      const targets=M.targets(s,u.id)
      if(!targets.length)continue
      const target=targets.sort((a,b)=>M.preview(s,u.id,b).attacker.chance-M.preview(s,u.id,a).attacker.chance)[0]
      return {kind:'attack',id:u.id,target}
    }
    let best=-Infinity,pick
    for(const u of troops){
      if(!active(u)||u.type==='leader'&&troops.length>1)continue
      const {attacks,reach}=M.stats(u)
      for(const p of M.moves(s,u.id,true)){
        if(!fresh(p))continue
        for(const v of foes){
          if(!M.inReach(s,p,v,reach))continue
          const dist=M.distance(p,v)
          // Take the exposed print first. If two candidates can reach
          // the same bridge, save the bow for fliers and cast at armor.
          const advantage=Math.max(...attacks.filter(a=>a.reach>=dist).map(a=>M.matchup(a,v)))
          const score=8*lands.indexOf(tile(s,p))+2*dist-p.cost+advantage/10
          if(score>best){
            pick=move(u,p)
            best=score
          }
        }
      }
    }
    if(pick)return pick
    // A surviving archer can bait the next pursuer from the south span.
    for(const i of [2,0,1])if(!etched(s,i)){
      const p=marks(s)[i]
      const landing=i===2?M.neighbors(p.x,p.y,0).find(v=>tile(s,v)==='b'):p
      if(!landing||cell(s,landing))continue
      const u=troops.filter(u=>u.type!=='leader').sort((a,b)=>M.distance(a,landing)-M.distance(b,landing))[0]
      if(active(u)&&u.mp===M.stats(u).mp){
        const step=M.pursue(s,u,landing)
        if(step)return step
      }
    }
  }
  M.duskChapter({
    duskIndex:6,theme:'autumn',title:text('钱背的三道纹','Three Marks on the Reverse'),speaker:'archer',
    motif:text('实地拓印','Battle rubbings'),w:21,h:16,limit:11,hardLimit:9,
    fieldCap:9,enemyLimit:8,gold:[20,6],
    story:text('钱里的人在落叶上跑，爬过石坡，最后踏上了拱桥。那是铸工进城的路。要看清背面的纹路，得让三处地面再次响起来。',
      'Footsteps rattled through dry leaves, climbed a rocky slope and crossed a bridge. The mint workers had taken this road into the city. The coin needed to hear those three sounds again.'),
    goal:text('11 回合内从森林、山丘和桥面各普攻命中一次。每轮只有首支从新地形命中敌人的队伍能上墨，活到轮末即得拓印。第三轮结束时少于两种即败。',
      'By round 11 land a normal attack from woods, a hill and a bridge. Only the first hit from new ground each round inks a die. Keep that attacker alive through the enemy turn. Secure two different rubbings by the end of round 3.'),
    tip:text('看攻击者脚下，任一同类格都算。比如①②和③旁的桥。反击不算。每轮仅能取一种，出手后归影回到安全处也能留住拓印。',
      'Any matching hex counts. Try 1, 2 and the bridge beside 3. Counters do not count. Only one rubbing can dry each round. Recall the attacker to keep it safe.'),
    routes:text('夜枭先飞到南桥西端，隔一格对铸铁盾卫施法，命中即归影留墨。射手留给翼狮。若黄昏才上桥，先看敌人是否落单，夜枭逐孤能多打 16% 伤害。',
      'Fly the owl to the west end of the south bridge. Cast at the armored guard two hexes away and Recall to save the ink. Save the archers for the flying rider. At dusk an isolated foe takes 16% more damage from the owl.'),
    fail:text('钱背又磨平了。先在两种地形上命中，留一支远程部队守桥。','The reverse wore smooth. Score hits on two kinds of ground early and keep a ranged unit near the bridge.'),
    outro:text('三道纹拼出一张脸。账房指着那张脸说，这是我孙女，昨夜她进厂时刚好九岁。烬灯翻开钱袋。每一枚都有脸。',
      'The marks formed a face. “My granddaughter,” the clerk whispered. “She was nine when she went to the mint last night.” Cinder emptied his purse. Every coin bore a face.'),
    home:[4,8],keep:[17,7],vets:[[2,6],[3,11]],recruits:host,enemies:['infantry','archer','rider','mage'],
    allies:[['archer',7,10],['mage',6,6],['infantry',6,5],['wispwing',6,11],['archer',7,7],['priest',5,10],['archer',5,7]],
    enemy:[['lamplancer',10,4],['archer',11,6],['ironwall',11,11],['rider',13,9],['infantry',14,11]],
    guards:[['runist',14,10]],
    posts:[[8,4,0,'落叶林','Leafwood'],[9,7,0,'石坡','Stone ridge'],[8,11,0,'南桥西岸','West approach']],
    villages:[[5,5],[7,13],[14,3],[15,12]],
    fragments:[[7,5],[10,9],[13,11]],vault:['phoenix',12,8],
    goods:[['prism',8,7],['cloak',7,4],['boots',7,11],['bell',8,9]],
    ambush:[[2,[['rider',9,2]],null,0],[3,[['infantry',11,8]],null,1],[4,[['ironwall',11,12]],null,2],
      [6,[['archer',9,13]],null,2],[7,[['infantry',10,3]],null,0],[8,[['mage',10,7]],null,1],[9,[['archer',11,10]],null,2]],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,15],[19,0],[20,15],[0,0])
      patch('f',3,[8,4],[15,11],[4,12])
      line('h',1,[6,8],[10,7],[13,6],[16,6])
      line('w',0,[12,0],[12,4],[12,6],[9,9],[9,15])
      line('w',0,[10,9],[10,15])
      road([4,8],[8,4],[12,4],[17,7])
      road([4,8],[9,7],[13,7],[17,7])
      road([4,8],[7,11],[13,11],[17,7])
      patch('f',1,[8,4]);patch('h',1,[9,7]);patch('b',0,[9,11],[10,11]);patch('h',0,[8,10])
    }]
  },{
    init(s){s.quest={mask:0,bearer:0,ink:0}},
    done:etched,ai:rub,
    carriers:s=>s.quest.bearer?[s.quest.bearer]:[],
    progress:s=>({current:imprints(s),required:3}),
    summary(s,T){return T(prints,printsEn).map((v,i)=>v+(etched(s,i)?'✓':s.quest.ink===i+1?T('待干',' wet'):'○')).join(' ')},
    hint(s,i,T){return T('从'+['森林','山丘','桥面'][i]+'命中','Hit from '+printsEn[i])},
    valid(s){
      const q=s.quest
      return n(q.mask,7)&&imprints(s)<=settled(s)&&n(q.ink,3)&&n(q.bearer,s.nextId-1)&&!!q.ink===!!q.bearer&&
        (!q.ink||!etched(s,q.ink-1)&&s.units.some(u=>u.id===q.bearer&&!u.side))&&(s.reason==='quest'?s.round===3&&imprints(s)<2:s.round<=3||imprints(s)>=2)
    },
    after(s,a,events){
      const q=s.quest
      if(q.bearer&&!s.units.some(u=>u.id===q.bearer)){
        q.bearer=q.ink=0
        report(events,'拓印失落。','The rubbing was lost.')
      }
      if(q.bearer||s.side||s.phase!=='playing'||a.kind!=='attack')return
      const u=s.units.find(u=>u.id===a.id)
      if(!u||!events.some(e=>e.kind==='strike'&&e.id===a.id&&e.damage>0))return
      const i=lands.indexOf(tile(s,u))
      if(i<0||etched(s,i))return
      q.bearer=u.id
      q.ink=i+1
      report(events,'护住拓印 · '+prints[i],'Protect the rubbing · '+printsEn[i])
    },
    turn(s,events){
      const q=s.quest
      if(q.bearer){
        q.mask|=1<<(q.ink-1)
        report(events,'拓印晾干 · '+prints[q.ink-1],'Rubbing dried · '+printsEn[q.ink-1])
        q.bearer=q.ink=0
      }
      if(s.round===3&&imprints(s)<2)return ['lost','quest']
      if(s.round===2&&imprints(s)<2)report(events,'再过一轮须取得两种拓印。','One round left to collect two kinds of mark.')
    }
  })


  // VII. Each die lives on exactly one spindle. Search the 27 arrangements
  // from the current position so the AI can resume any human solution.
  const top=p=>p.at(-1)
  const fits=(a,b)=>a.length&&(!b.length||top(a)<top(b))
  const progress=stacks=>{
    const last=stacks[2]
    const i=last.findIndex((d,i)=>d!==3-i)
    return i<0?last.length:i
  }
  const label=stack=>stack.length?stack.join('·'):'–'
  const post=(s,p)=>marks(s).findIndex(a=>!M.distance(p,a))
  function nextDie(stacks){
    const seen=new Set(),queue=[{stacks}]
    for(const {stacks,first} of queue){
      if(stacks[2].length===3)return first
      const key=stacks.map(label).join('/')
      if(seen.has(key))continue
      seen.add(key)
      for(const [i,a] of stacks.entries())for(const [j,b] of stacks.entries()){
        if(i===j||!fits(a,b))continue
        const next=stacks.map(v=>v.slice())
        next[j].push(next[i].pop())
        queue.push({stacks:next,first:first??[i,j]})
      }
    }
  }
  function diesAI(s){
    const [from,to]=nextDie(s.quest.stacks)
    const p=marks(s),goal=p[from],target=p[to],there=cell(s,target),here=cell(s,goal)
    if(there?.side||here?.side)return
    if(there){
      const recall=M.duskRecall(s,there)
      if(recall)return recall
      if(active(there)){
        const q=M.moves(s,there.id,true).filter(a=>post(s,a)<0).sort((a,b)=>a.cost-b.cost||M.distance(a,goal)-M.distance(b,goal))[0]
        if(q)return move(there,q)
      }
      return
    }
    if(here){
      if(active(here)&&M.moves(s,here.id,true).some(v=>!M.distance(v,target)))return move(here,target)
      return
    }
    const troops=army(s).filter(u=>active(u)&&post(s,u)<0&&(u.type!=='leader'||army(s).length<=3))
    for(const u of troops.sort((a,b)=>(b.mp-M.distance(b,goal))-(a.mp-M.distance(a,goal)))){
      if(M.distance(u,goal)<=u.mp&&M.moves(s,u.id,true).some(v=>!M.distance(v,goal)))return move(u,goal)
    }
    if(troops.length)return M.pursue(s,troops[0],goal)
  }
  M.duskChapter({
    duskIndex:7,theme:'frost',title:text('三副字模','Cold Type'),speaker:'infantry',
    motif:text('换柱脱模','Transfer the dies'),w:22,h:16,limit:13,hardLimit:10,fieldCap:11,enemyLimit:8,gold:[26,0],defendKeep:true,
    story:text('停工的铸币所里，字模还在叠印孩子们的脸。老匠人说，换到冷柱才能揭下模芯。最小的一副只有拇指大，大模一压它就会碎。',
      'Inside the silent mint, the dies still pressed children’s faces onto gold. Only the cold spindle could release the core. The smallest die was the size of a thumb and would crack under a heavier one.'),
    goal:text('13 回合内守住主堡，把①的三副字模移到③。让友军从一根柱子一步指令走到另一根，搬走顶层，耗尽移动。只能放空柱或大模上。②可暂存。数字从底到顶，3 最大。',
      'Keep the castle and transfer all three dies from 1 to 3 by round 13. Move a unit directly between spindles in one order to carry the top die. This ends movement. Place it on an empty spindle or a larger die. Use 2 as a buffer. Read bottom to top, 3 largest.'),
    tip:text('先想大模能出发时，另外两副该叠在哪。普通移动才能搬运。需要腾柱就走到旁边，或让刚搬完的队伍归影，不会把字模带走。',
      'Where do the other two dies need to be when the largest can move? Only a normal move transfers a die. Step aside to clear a spindle, or Recall the carrier to leave its die in place.'),
    routes:text('北方冰缝旁是巡逻队。铁匠守住窄口，给夜翼兽装上旅风靴，方便接连补位。第 4 轮前清空①能封住第一条密道。',
      'Patrols approach the northern ice fissure. Let the smith guard the gap. Boots help a Nightwing reposition. Empty spindle 1 before round 4 to close the first tunnel.'),
    outro:text('模芯剥开，一张纸落了出来。请替我们停发工钱。下面有两百个指印。账房把耳朵贴上模芯，里面传来孙女的呼吸。',
      'A scrap of paper fell from the core. “Please stop our wages.” Two hundred fingerprints filled the back. The clerk held the core to his ear and heard his granddaughter breathing.'),
    home:[4,11],keep:[18,4],vets:[[2,9],[3,13]],recruits:[...host,'smith'],enemies:['infantry','archer','mage'],
    allies:[['rider',6,8],['rider',5,8],['archer',6,9],['infantry',5,7],['mage',7,10],['priest',5,10],['smith',10,5]],
    enemy:[['rider',14,10],['infantry',13,5],['archer',14,4],['groveblade',12,4]],guards:[['archer',16,7]],
    posts:[[6,8,0,'旧柱','Hot'],[9,6,0,'副柱','Buffer'],[9,10,0,'冷柱','Cold']],
    ambush:[[4,[['rider',5,5],['mage',6,5]],null,0],[5,[['archer',7,13],['infantry',8,12]],null,1],
      [7,[['rider',3,6],['rider',5,6]]],[9,[['mage',11,10],['archer',11,8]]]],
    villages:[[4,6],[10,4],[12,10],[16,9]],
    fragments:[[6,7],[8,9],[11,6]],vault:['hourglass',9,8],
    goods:[['boots',5,9],['bell',8,8],['cloak',10,6],['prism',10,10]],
    plan:[({patch,line,road})=>{
      patch('m',3,[0,0],[21,15],[20,0]);line('m',1,[12,6],[14,7],[17,7]);patch('.',1,[16,7])
      line('w',1,[1,1],[6,3],[10,2],[13,4],[20,11]);line('w',0,[12,15],[11,12],[13,9])
      patch('h',2,[10,5],[12,11],[6,8]);patch('f',2,[4,5],[4,13],[15,10])
      road([4,11],[6,8],[9,6],[9,10],[6,8]);road([4,11],[9,10],[12,10],[16,9],[18,4])
      road([6,0],[6,4]);road([4,6],[9,6],[10,4],[13,4],[18,4]);road([9,10],[9,6])
      patch('h',0,[6,8],[9,6],[9,10],[10,5])
    }]
  },{
    init(s){s.quest={stacks:[[3,2,1],[],[]]}},
    done:(s,i)=>s.quest.stacks[i].length===(i===2?3:0),
    front:marks,ai:diesAI,
    reserved:(s,u)=>marks(s).some(p=>M.distance(p,u)<=1),
    progress:s=>({current:progress(s.quest.stacks),required:3}),
    summary:s=>s.quest.stacks.map((a,i)=>flags[i]+label(a)).join(' '),
    hint:(s,i,T)=>T('底→顶 ','Base to top ')+label(s.quest.stacks[i]),
    valid(s){
      const a=s.quest.stacks
      return Array.isArray(a)&&a.length===3&&a.every(v=>Array.isArray(v)&&v.length<=3&&
        v.every((d,i)=>n(d,3)&&d>0&&(!i||d<v[i-1])))&&a.flat().sort().join('')==='123'
    },
    after(s,a,events){
      if(s.side||a.kind!=='move'||s.phase!=='playing')return
      const u=s.units.find(u=>u.id===a.id)
      if(!u)return
      const from=post(s,events.find(e=>e.kind==='move').from),to=post(s,u)
      if(from<0||to<0||from===to)return
      const stacks=s.quest.stacks
      if(!stacks[from].length)return
      if(!fits(stacks[from],stacks[to])){
        report(events,'大模不能压在小模上。','A heavier die cannot rest on a lighter one.')
        return
      }
      const d=stacks[from].pop()
      stacks[to].push(d)
      u.mp=0
      report(events,d+' 号字模 '+flags[from]+' → '+flags[to],'Die '+d+' '+flags[from]+' → '+flags[to])
    }
  })


  // VIII. Wind down the rival's real treasury, including money left over
  // after recruitment. Insolvency alone cannot free a single worker. A
  // forged pay packet has to reach the floor on each walkout.
  const subsidy=s=>15*(3-count(s))
  const mint=s=>M.economy.has(s,0,'forge')&&M.ecoStock(s,0).metal>=2
  function mintAI(s,quote){
    const stock=M.ecoStock(s,0),forge=M.economy.has(s,0,'forge')
    if(!forge){
      const order=quote('build','forge')
      if(order)return order
    }
    const index=M.economy.plotIndex(s,'forge')
    if(forge&&!s.eco.sites[index]?.branch){
      const order=stock.metal>=3&&quote('upgrade','forge',{index,branch:1})
      if(order)return order
    }
    if(stock.metal<2&&s.gold[0]>=5)return quote('buy','metal')
    if(forge&&s.eco.sites[index]?.branch!==1&&stock.metal<5&&s.gold[0]>=13)return quote('buy','metal')
    for(const i of [0,1,2])if(held(s,i)&&!M.fortLevel(s,marks(s)[i])){
      const order=quote('fortify','village',marks(s)[i])
      if(order)return order
    }
    for(const t of ['quarry','mill']){
      const order=quote('build',t)
      if(order)return order
    }
  }
  M.duskChapter({
    duskIndex:8,theme:'ember',title:text('最后一次发薪','The Last Payday'),speaker:'mage',
    motif:text('炉城罢工','Mint walkout'),w:34,h:22,limit:19,hardLimit:15,
    enemyLimit:11,fieldCap:16,gold:[46,16],works:true,reserve:12,defendKeep:true,
    story:text('发薪铃每响一次，工人们就忘记一天，只记得明天要进厂。烬灯把没有人脸的废铁压进字模。只要账房付不起真钱，拿到假币的人就有机会清醒。',
      'Each payday bell erased a day of memory. All the workers remembered was that they must return tomorrow. Cinder pressed plain iron into the dies. Anyone given a blank would wake if the treasury could not replace it.'),
    goal:text('19 回合内守住主堡，引发五次罢工。轮末，①②③每座未归我方的税库给敌军 15 金。我方有锻坊时自动花 2 金属造假币，扣敌至多 24 金。此时敌方不足 20 金且本轮有假币才罢工。敌方足额发薪五次即败。',
      'Defend the keep and cause five walkouts by round 19. Each tax office outside your control gives the rival 15 gold at round end. Your forge spends 2 metal to drain up to 24 rival gold. Cause a walkout if the rival now lacks 20 gold and you forged blanks this round. Five full paydays defeat you.'),
    tip:text('每次发薪会从敌方实际金库扣除至多 20 金。先建锻坊，留够 2 金属，再考虑扩建。敌人招募会花钱，贸然杀死领主反而可能让金库有结余。',
      'Payday removes up to 20 gold from the actual treasury. Build a forge and set aside 2 metal before expanding. Recruiting costs the rival gold. Killing the commander too soon may actually leave more in the treasury.'),
    routes:text('东西两税库先断援。西边戟卫守住铁矿，巫师坐镇东库。中央弓手上高地压制翼狮，让夜枭借桥头突袭内关铁卫，再归影撤回，别让弓手包围。',
      'Cut the two outer levies first. Guard the western iron with a Sentinel and cast from the east office. Shoot at the flying rider from the ridge. Have the owl strike the armored customs guard from the bridge and Recall before archers close in.'),
    fail:text('第五响。最后一名铸工也忘了逃离的计划。先断两路税款，再让锻坊每轮都能送出一批假币。','The fifth bell erased the last worker’s escape plan. Cut two sources of tax and keep the forge supplying blanks each round.'),
    outro:text('厂门开了。一个小女孩跑到爷爷身边，把一张废票塞给烬灯。背面写着明日议程。白昼执政官将在日冕法庭投下永昼。进场凭票。',
      'The gates opened. A girl ran to her grandfather and slipped Cinder a cancelled ticket. Tomorrow’s agenda was printed on the back. The Day Regent would cast perpetual daylight at the Solar Court. Admission by ticket only.'),
    home:[16,17],keep:[17,3],vets:[[13,19],[19,19]],
    allies:[['rider',12,15],['rider',20,15],['gravepike',11,15],['infantry',21,15],['archer',12,14],['mage',20,14],
      ['priest',16,14],['ironwall',15,13],['archer',17,13],['wispwing',16,12]],
    recruits:[...host,'smith','thornbow'],enemies:['archer','rider','infantry','mage','smith'],
    enemy:[['lamplancer',13,7],['archer',12,6],['rider',21,7],['mage',22,7],['ironwall',16,8],['archer',18,8],['priest',17,6]],
    guards:[['ironwall',15,6],['runist',19,6]],
    posts:[[8,12,0,'西税库','West levy'],[24,12,0,'东税库','East levy'],[16,8,0,'内关','Customs']],
    villages:[[8,12],[24,12],[16,8],[12,17],[20,17],[6,8],[26,8]],
    fragments:[[9,13],[22,13],[16,10]],vault:['aurora',17,10],
    goods:[['cloak',10,13],['boots',22,14],['prism',19,12],['bell',13,13],['purse',17,14]],
    deposits:[['metal',10,14],['gem',21,13],['metal',15,12],['stone',13,16],['wood',19,16],['crystal',17,8],['metal',10,7],['stone',24,7]],
    ambush:[[2,[['rider',7,15],['mage',10,16]],null,0],[2,[['infantry',22,15],['archer',25,14]],null,1],
      [5,[['archer',13,10],['rider',19,10]],null,2],[7,[['infantry',12,12],['rider',21,12]]],[10,[['ironwall',13,6],['archer',12,7]]]],
    plan:[({patch,line,road})=>{
      patch('m',4,[0,0],[0,21],[33,0],[33,21]);patch('f',3,[9,13],[22,15],[20,6]);patch('h',3,[16,11],[21,11],[9,6])
      line('w',1,[0,10],[6,10],[12,9],[16,10],[22,9],[28,10],[33,9])
      line('m',1,[11,10],[12,13],[13,14]);line('m',1,[21,10],[20,13],[19,14])
      road([16,17],[12,17],[8,12],[6,8],[13,7],[17,3])
      road([16,17],[20,17],[24,12],[26,8],[21,7],[17,3])
      road([13,10],[16,10]);road([16,17],[16,8],[17,3]);road([8,12],[16,12],[24,12])
      patch('h',0,[10,14],[21,13],[15,12],[13,16],[17,8],[10,7],[24,7],[17,10]);patch('f',0,[19,16])
    }]
  },{
    init(s){s.quest={strikes:0,paid:0}},
    done:held,front:marks,reserved:guardPort,economy:mintAI,
    ai(s){
      // Sneak a spell across the river, but leave a tax office staffed.
      const raid=army(s).find(u=>u.type==='wispwing'&&u.acted&&
        !guardPort(s,u)&&M.distance(u,marks(s)[2])<=2&&M.duskRecall(s,u))
      return raid?M.duskRecall(s,raid):occupy(s)
    },
    funded:s=>M.economy.has(s,0,'forge',1)&&mint(s),
    progress:s=>({current:s.quest.strikes,required:5}),
    summary(s,T){
      return T('敌金 ','Gold ')+s.gold[1]+' +'+subsidy(s)+(mint(s)?' −24':'')+T(' · 足薪 ',' · Paid ')+s.quest.paid+'/5'
    },
    hint:(s,i,T)=>held(s,i)?T('税款已断','Tax cut'):T('敌军 +15 金','Rival +15 gold'),
    valid(s){
      const q=s.quest,turns=settled(s)
      return n(q.paid,5)&&n(q.strikes,5)&&q.paid+q.strikes<=turns&&(q.paid===5)===(s.reason==='quest')
    },
    turn(s,events){
      const q=s.quest,forged=mint(s)
      s.gold[1]+=subsidy(s)
      if(forged){
        M.ecoStock(s,0).metal-=2
        s.gold[1]=Math.max(0,s.gold[1]-24)
      }
      const wage=Math.min(20,s.gold[1])
      s.gold[1]-=wage
      if(wage===20){
        q.paid++
        report(events,'足额发薪 '+q.paid+'/5','Full payroll '+q.paid+'/5')
        if(q.paid===5)return ['lost','quest']
      }else if(forged){
        q.strikes++
        report(events,'假币流入，工人罢工 '+q.strikes+'/5','Blanks in circulation. Walkouts '+q.strikes+'/5')
      }else report(events,'金库不足，但没有假币。需要锻坊和 2 金属。','Short of wages but no blanks. You need a forge and 2 metal.')
    }
  })

})()
