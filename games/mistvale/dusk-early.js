// Borrowed Dawn, I–IV. Two graves, a listening post, a pair of borrowed
// lives and a mint whose two dies travel in opposite directions.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {text}=M.tideKit
  const legion=['infantry','archer','rider','priest','mage']
  const map=s=>M.mapOf(s),posts=s=>map(s).landmarks
  const pos=(s,p)=>s.units.find(u=>!M.distance(u,p))
  const free=s=>s.units.filter(u=>!u.side&&u.mp&&!u.acted)
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z})
  const can=(s,u,p)=>M.moves(s,u.id,true).some(q=>!M.distance(q,p))
  const n=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max
  const lit=(s,i)=>!!(s.quest.mask&(1<<i))
  const count=x=>x.toString(2).split('1').length-1
  const report=(...args)=>M.bookReport(...args)
  const marks=(s,N)=>['①','②','③'].slice(0,N).map((v,i)=>v+(lit(s,i)?'✓':'·')).join(' ')
  const numbers=['①','②','③']

  // I. The player must leave the landing hex open, including after an attack.
  M.duskChapter({
    duskIndex:1,theme:'moonwood',title:text('迟到一天的葬礼','A Funeral One Day Late'),
    motif:text('空棺回声','Empty coffins'),speaker:'leader',
    w:17,h:13,limit:9,hardLimit:7,fieldCap:7,enemyLimit:5,gold:[15,0],defendKeep:true,
    story:text('烬灯每晚埋葬同一班哨兵，每天早上又得给他们发一次口粮。今天他留了两口空棺。只要有人带回棺里的回声，就能听清是谁在叫醒死者。',
      'Each night Cinder buried the same sentries. Each morning he issued their rations again. Today he left two coffins empty. Their echoes might reveal who kept calling the dead to roll.'),
    goal:text('9 回合内守住主堡，分别从①和②使用「归影」。亡灵停上棺位，点归影回到本轮起点。全军每轮只能归影一次。',
      'Defend the keep and Recall from both 1 and 2 by round 9. Land a Duskborn on a coffin and press Recall to return to its starting hex. Only one Recall per round.'),
    tip:text('紫色双圈是所选队伍的起点。离开棺位再归影无效。可以先从棺位出手，再点归影。起点被占时，先移开挡路的队伍。',
      'The double violet ring marks your starting hex. Recall while still on the coffin. You can attack first. If a friend blocks the return, move them away.'),
    routes:text('山丘把北棺藏在旱沟背后，南棺隔着河汊。夜翼兽能直接飞渡。先取一侧回声可截断那边的援军，另一侧留人防守。',
      'The north coffin lies beyond a dry gully. Nightwings can fly over the southern inlet. Recovering an echo stops reinforcements on that flank. Hold the other approach.'),
    outro:text('空棺里传来一声叹息，接着是钱币滚落的响声。烬灯捡起那枚钱。背面刻着明天的日期，正面是三只朝向不同的耳朵。',
      'A sigh rose from the coffins, then the clink of a coin. It bore tomorrow’s date. On its face were three ears, each listening in a different direction.'),
    home:[3,6],keep:[14,6],vets:[[2,4],[2,8]],recruits:legion,enemies:['archer','infantry'],
    allies:[['rider',4,8],['archer',5,4],['priest',4,5],['infantry',5,7]],
    enemy:[['infantry',10,4],['rider',12,8],['archer',11,7],['mage',11,3]],
    guards:[['infantry',12,4],['archer',13,9]],
    posts:[[8,3,0,'白桦棺','Birch coffin'],[9,9,0,'沉水棺','Drowned coffin']],
    ambush:[[3,[['rider',6,1],['mage',8,2]],null,0],[4,[['archer',6,10],['infantry',5,11]],null,1]],
    villages:[[5,3],[6,8],[12,10]],fragments:[[5,5],[7,8],[10,6]],vault:['phoenix',9,5],
    goods:[['boots',6,4],['bell',5,8],['prism',7,4],['cloak',6,7]],
    plan:[({line,road,patch})=>{
      patch('m',2,[0,0],[0,12],[16,0],[16,12]);patch('f',3,[5,3],[12,9])
      line('h',1,[8,0],[9,4],[8,6]);line('w',1,[4,12],[8,9],[10,8],[10,12])
      patch('w',0,[7,12],[8,12]);patch('.',0,[5,10],[5,11])
      road([3,6],[6,4],[8,3],[11,3],[14,6]);road([3,6],[10,6],[14,6])
      road([3,6],[6,8],[9,9],[12,10],[14,6]);patch('h',0,[8,3],[7,4],[9,5]);patch('f',0,[9,9],[5,7])
    }]
  },{
    init(s){s.quest={mask:0}},
    valid:s=>n(s.quest.mask,3)&&count(s.quest.mask)<=s.round,
    done:lit,progress:s=>({current:count(s.quest.mask),required:2}),
    hint:(s,i,T)=>lit(s,i)?T('已收回','Returned'):T('从此归影','Recall from here'),
    summary:(s,T)=>marks(s,2)+(s.echo.spent?T(' · 下轮再归影',' · Spent'):T(' · 可归影',' · Recall ready')),
    after(s,a,events){
      if(a.kind!=='recall')return
      const from=events.find(e=>e.portal==='recall').from
      const i=posts(s).findIndex(p=>!M.distance(p,from))
      if(i>=0&&!lit(s,i)){
        s.quest.mask|=1<<i
        report(events,'收回棺中回声 '+numbers[i],'Coffin echo recovered '+numbers[i])
      }
    },
    reserved:(s,u)=>u.twilight&&posts(s).some((p,i)=>!lit(s,i)&&!M.distance(u,p)),
    ai(s){
      if(s.echo.spent)return
      const open=posts(s).filter((p,i)=>!lit(s,i))
      for(const p of open){
        const action=M.duskRecall(s,pos(s,p))
        if(action)return action
      }
      const army=free(s).filter(u=>{
        const p=M.duskAnchor(s,u)
        return p&&(!M.distance(p,u)||!pos(s,p))
      })
      for(const p of open){
        const u=army.filter(u=>u.type!=='leader'||army.length===1).sort((a,b)=>M.distance(a,p)-M.distance(b,p)).find(u=>can(s,u,p))
        if(u)return move(u,p)
      }
      const runner=army.find(u=>u.type!=='leader'&&u.mp===M.stats(u).mp)
      if(runner&&open.length&&!pos(s,open[0]))return M.pursue(s,runner,open[0])
    }
  })

  // II. A listener in the intersection of two outer rings hears both.
  // Alarms are checked once, at the end of the player's turn.
  const zones=new WeakMap()
  function circles(s){
    const m=map(s)
    if(zones.has(m))return zones.get(m)
    const cells=[]
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      if(m.tiles[y][x]==='m')continue
      const p={x,y,z:0},dist=posts(s).map(q=>M.distance(p,q))
      const danger=Math.min(...dist)<2
      const bits=dist.reduce((mask,d,i)=>d===2?mask|1<<i:mask,0)
      if(bits||danger)cells.push({...p,danger,bits})
    }
    zones.set(m,cells)
    return cells
  }
  const zone=(s,u)=>circles(s).find(p=>!M.distance(p,u))
  // Guest heroes can hover on water. Keep those cells in the acoustic
  // model, but show them only to armies that can actually use them.
  const visibleCircle=(s,p)=>map(s).tiles[p.y][p.x]!=='w'||s.units.some(u=>!u.side&&M.canStand(s,p,u))
  function overhear(s){
    return s.units.reduce((bits,u)=>{
      if(u.side)return bits
      const cell=zone(s,u)
      return cell&&!cell.danger?bits|cell.bits:bits
    },0)
  }
  const exposed=s=>s.units.filter(u=>!u.side&&zone(s,u)?.danger)
  M.duskChapter({
    duskIndex:2,theme:'tide',title:text('隔墙有耳','The Listening Wall'),speaker:'archer',motif:text('声圈窃听','Listening rings'),
    w:21,h:15,limit:10,hardLimit:8,enemyLimit:7,fieldCap:8,gold:[22,9],defendKeep:true,
    story:text('三座听税亭排在河口。过路人要把明天说的第一句话预交给王廷。射手伏在两亭之间，听见同一句早安一左一右，整整收了两遍。',
      'Three booths taxed the first words a traveler would speak tomorrow. From between two booths the archer heard the same good morning collected twice, once in each ear.'),
    goal:text('10 回合内守住主堡，听全三亭。收兵时每轮只录一队，自动选听到新词最多的队伍。距亭恰好两格可窃听，青圈交叠可听两亭。任一友军落在红圈内则全军本轮失听，累计两轮报警即败。',
      'Hear all three booths and defend home by round 10. End your turn exactly two hexes from a booth. Each round only the unit hearing the most new booths records. Overlap can give two. Any ally in red cancels all listening. Two alarm rounds lose the map.'),
    tip:text('红圈包括亭本身和邻格，已听过的亭也会报警。经过安全。若误入，收兵前可以用归影撤走。只记录你结束回合时的站位。',
      'Red covers each booth and its neighbors even after listening. Passing through is safe. Recall an exposed scout before ending your turn. Only your final positions count.'),
    routes:text('让幽影射手在北亭与桥亭之间取影叶披风。南亭西南的孤树也在青圈里，磷火夜枭可以飞渡去听，别落进砦弩卫的射界。',
      'Let a Gloom Archer take the cloak between the north and bridge booths. Fly the Wisp Owl to the lone tree southwest of the south booth. Watch the arbalist’s reach.'),
    fail:text('守亭人听见了两次脚步声，封死了传声管。收兵前让所有人离开红圈。','Two alarms sealed the tubes. Leave every red hex before ending your turn.'),
    outro:text('三段话拼在一起，竟是一张两个人共用的死亡证明。纸尾的签名还没干。两位签字人都在白砾峡服役。',
      'The three voices read one death certificate made out to two people. Both signers still served at Chalk Pass. The ink was wet.'),
    home:[3,7],keep:[17,7],vets:[[2,5],[2,9]],recruits:legion,enemies:['infantry','rider','mage'],
    allies:[['archer',5,4],['infantry',6,6],['priest',5,8],['wispwing',4,10],['mage',4,6]],
    enemy:[['rider',14,3],['infantry',13,8],['archer',13,11],['mage',16,9],['rider',15,6]],
    guards:[['infantry',15,3],['boltguard',15,12]],
    posts:[[9,3,0,'北亭','North booth'],[10,7,0,'桥亭','Bridge booth'],[13,10,0,'南亭','South booth']],
    villages:[[6,4],[6,11],[16,4],[16,11]],fragments:[[6,7],[9,10],[12,5]],vault:['aurora',11,9],
    goods:[['boots',6,9],['bell',7,6],['cloak',8,5],['prism',11,11],['elixir',8,11]],
    ambush:[[3,[['archer',7,2],['rider',6,3]],null,0],[4,[['rider',6,12],['mage',7,11]],null,2]],
    plan:[({patch,line,road})=>{
      patch('m',2,[20,0],[20,14],[0,0]);patch('f',3,[7,4],[15,11]);patch('h',2,[4,11],[14,4])
      line('w',1,[11,0],[10,5],[9,9],[9,14]);line('w',0,[11,8],[14,7],[20,9])
      road([3,7],[6,4],[9,3],[14,4],[17,7]);road([3,7],[10,7],[17,7])
      road([3,7],[6,11],[11,11],[13,10],[16,11],[17,7]);road([8,5],[12,5],[12,7])
      patch('f',0,[9,5],[11,9],[12,12],[11,11]);patch('h',0,[9,3],[13,10])
    }]
  },{
    init(s){s.quest={mask:0,alarms:0}},
    valid:s=>n(s.quest.mask,7)&&n(s.quest.alarms,2)&&((s.reason==='quest')===(s.quest.alarms===2)),
    done:lit,progress:s=>({current:count(s.quest.mask),required:3}),
    listening:s=>circles(s).filter(p=>(p.danger||p.bits&~s.quest.mask)&&visibleCircle(s,p)),
    hint:(s,i,T)=>lit(s,i)?T('已听清','Heard'):T('距亭两格','Stay two away'),
    summary:(s,T)=>marks(s,3)+T(' · 报警 ',' · Alarms ')+s.quest.alarms+'/2'+(exposed(s).length?T(' · 离开红圈！',' · Leave red!'):''),
    shock(s,events){
      if(exposed(s).length){
        s.quest.alarms++
        report(events,'脚步触发警铃，窃听中断。','Footsteps set off the bells. No voices this round.')
      }else{
        const add=s.units.filter(u=>!u.side).map(u=>zone(s,u)?.bits&~s.quest.mask).sort((a,b)=>count(b)-count(a)||a-b)[0]||0
        if(add)report(events,'听清了 '+count(add)+' 段话。','Overheard '+count(add)+' conversations.')
        s.quest.mask|=add
      }
    },
    after(s){if(s.quest.alarms===2){s.phase='lost';s.reason='quest'}},
    reserved(s,u){return !!(zone(s,u)?.bits&~s.quest.mask)},
    ai(s){
      for(const u of exposed(s)){
        const recall=M.duskRecall(s,u)
        if(recall&&!zone(s,M.duskAnchor(s,u))?.danger)return recall
        const safe=M.moves(s,u.id,true).filter(p=>!zone(s,p)?.danger)
        safe.sort((a,b)=>count(zone(s,b)?.bits&~s.quest.mask)-count(zone(s,a)?.bits&~s.quest.mask)||a.cost-b.cost)
        if(safe.length)return move(u,safe[0])
      }
      const need=7&~(s.quest.mask|overhear(s))
      if((overhear(s)&~s.quest.mask)&&!exposed(s).length)return {kind:'end'}
      const open=circles(s).filter(p=>!p.danger&&(p.bits&need)&&!pos(s,p))
      const options=free(s).filter(u=>u.type!=='leader'&&!(zone(s,u)?.bits&~s.quest.mask))
      let best
      for(const u of options)for(const p of M.moves(s,u.id,true)){
        const site=open.find(c=>!M.distance(p,c))
        if(!site)continue
        const score=count(site.bits&need)*30-p.cost+(map(s).tiles[p.y][p.x]==='f'?2:0)
        if(!best||score>best.score)best={score,action:move(u,p)}
      }
      if(best)return best.action
      for(const u of options)if(u.mp===M.stats(u).mp&&open.length){
        const dest=open.filter(p=>M.canStand(s,p,u)).sort((p,q)=>M.distance(u,p)-M.distance(u,q))[0]
        if(!dest)continue
        const step=M.moves(s,u.id,true).filter(p=>!zone(s,p)?.danger&&M.distance(p,dest)<M.distance(u,dest))
          .sort((p,q)=>M.distance(p,dest)-M.distance(q,dest))[0]
        if(step)return move(u,step)
      }
    }
  })

  // III. Seals travel with people, never with the tile. Any source of
  // healing counts, including a promotion, a village or the chalice.
  const bearer=(s,i)=>s.units.find(u=>u.id===s.quest.debt[i])
  const debtors=s=>s.quest.debt.filter(id=>id>0)
  const unbound=(s,i)=>!s.quest.debt[i]
  const want=(s,u)=>debtors(s).includes(u.id)
  M.duskChapter({
    duskIndex:3,theme:'ochre',title:text('代签人','The Cosigners'),speaker:'priest',
    motif:text('偿命契','Life debts'),w:23,h:16,limit:13,hardLimit:10,enemyLimit:8,fieldCap:11,gold:[22,10],defendKeep:true,
    story:text('一个守桥人替兄长签了字。白砾峡的三块契碑却各抄了一份，天天收命。烬灯提议让已经死过的人暂时代签。术士取出一只药瓶，摇了摇。只够一个人喝。',
      'A bridge keeper signed for his brother. Three contracts at Chalk Pass collected on that single debt every day. Cinder offered the signatures of the dead instead. The mystic shook one bottle. Enough for one.'),
    goal:text('13 回合内守住主堡，清除三份契约。友军停在契碑上会失去 16 生命并代签，须至少有 17 生命。代签者恢复满血即清账。每队同时只能代签一份，阵亡后该契重新开放。',
      'Defend home and cancel three debts by round 13. Stop on a tablet with at least 17 HP to pay 16 HP and sign. Heal the signer to full to cancel its debt. One debt per unit at a time. A dead signer frees its contract.'),
    tip:text('归影能把伤员撤回祭司身旁，不能抹掉伤口。晋升、药水、村庄和治疗都有效。点任务栏可定位欠债者。',
      'Recall a signer to your healer. The wound travels too. Promotions, tonics, villages and healing all count. Track signers in the objective panel.'),
    routes:text('西岸用药水清账。东岸弓骑守契碑，先让戟卫在村边护住术士，再派人代签后归影。中央山脊有回春铃，取圣油或圣杯可一次救回多名伤员。',
      'Clear a western debt with the potion. A Range Rider covers the east stone. Guard your healer by the village with a Sentinel before sending a signer to Recall. A bell lies on the ridge. Oil or the Chalice heals several signers at once.'),
    outro:text('伤口愈合时，三块碑背面浮出同一道铸痕。守桥人用拇指在上头一抹，指尖沾满了金粉。峡谷尽头，停工十年的铸坊又在冒烟。',
      'As the wounds closed, a mint mark rose on each tablet. The keeper rubbed one and his thumb came away gold. A mint abandoned ten years ago was smoking again.'),
    home:[11,13],keep:[11,2],vets:[[9,14],[13,14]],recruits:[...legion,'ironwall'],enemies:['rider','infantry','archer','mage'],
    allies:[['rider',7,11],['priest',8,11],['infantry',10,10],['mage',12,10],['archer',13,11],['gravepike',15,10],['priest',15,11],['rider',8,12]],
    enemy:[['archer',5,5],['mage',8,3],['archer',15,5],['outrider',18,6],['infantry',11,5]],
    guards:[['infantry',6,4],['archer',16,4]],
    posts:[[4,7,0,'兄长之契','Brother'],[11,6,0,'代笔之契','Witness'],[18,7,0,'渡资之契','Toll']],
    villages:[[7,10],[16,10],[9,4],[15,4]],fragments:[[9,10],[11,9],[14,10]],vault:['aurora',13,9],
    goods:[['potion',6,11],['bell',13,10],['cloak',8,9],['boots',14,11],['daybreak',10,4]],
    ambush:[[3,[['rider',4,10],['archer',5,9]],null,0],[4,[['infantry',18,10],['rider',19,11]],null,2],[6,[['rider',10,6],['mage',9,7]],null,1]],
    plan:[({line,road,patch})=>{
      patch('m',3,[0,0],[0,15],[22,0],[22,15]);patch('h',3,[5,7],[17,7]);patch('f',2,[7,11],[15,11],[11,6])
      line('w',0,[7,0],[8,5],[7,8],[9,12],[6,15]);line('w',0,[15,0],[14,5],[15,8],[14,13],[17,15])
      road([11,13],[7,10],[5,8],[5,5],[11,2]);road([11,13],[16,10],[17,8],[17,5],[11,2])
      road([5,8],[11,8],[17,8]);road([11,13],[11,8],[11,2]);road([6,11],[10,10],[14,10],[16,10])
      patch('f',0,[4,7],[18,7],[10,10],[17,9],[16,11]);patch('h',0,[11,8],[13,10],[12,7])
    }]
  },{
    init(s){s.quest={debt:[0,0,0]}},
    valid(s){
      const d=s.quest.debt
      return Array.isArray(d)&&d.length===3&&d.every((v,i)=>v===-1||v===0||n(v,s.nextId-1)&&bearer(s,i)?.side===0&&d.indexOf(v)===i)
    },
    done:(s,i)=>s.quest.debt[i]===-1,progress:s=>({current:s.quest.debt.filter(v=>v===-1).length,required:3}),
    summary:(s,T)=>s.quest.debt.map((id,i)=>numbers[i]+(id<0?'✓':id?T('缺','−')+(M.stats(bearer(s,i)).hp-bearer(s,i).hp):'·')).join(' '),
    hint:(s,i,T,L)=>unbound(s,i)?T('需 17 生命','17 HP needed'):bearer(s,i)?L(M.stats(bearer(s,i)).name):T('已清','Settled'),
    carriers:debtors,
    after(s,a,events){
      const d=s.quest.debt
      for(let i=0;i<3;i++)if(d[i]>0){
        const u=bearer(s,i)
        if(!u){
          d[i]=0
          report(events,numbers[i]+'代签人阵亡，须重新签约。',numbers[i]+' Signer lost. Sign again.')
        }else if(u.hp===M.stats(u).hp){
          d[i]=-1
          report(events,numbers[i]+'伤口愈合，契约作废。',numbers[i]+' Healed. Debt canceled.')
        }
      }
      if(a.kind!=='move'||s.side)return
      const u=s.units.find(v=>v.id===a.id)
      if(!u||want(s,u))return
      const i=posts(s).findIndex(p=>!M.distance(p,u))
      if(i<0||d[i])return
      if(u.hp<17)return report(events,'生命不足，未签字。','Insufficient health to sign.')
      u.hp-=16
      d[i]=u.id
      report(events,numbers[i]+'代签，生命 −16。请治疗至满血。',numbers[i]+' Signed, −16 HP. Heal to full.')
    },
    reserved:want,
    ai(s){
      const troops=s.units.filter(u=>!u.side)
      const patients=troops.filter(u=>want(s,u)).sort((a,b)=>a.hp-b.hp)
      for(const u of patients){
        const recall=M.duskRecall(s,u)
        if(recall&&posts(s).some(p=>!M.distance(p,u)))return recall
        if(s.bag.potion&&M.stats(u).hp-u.hp<=18)return {kind:'use',id:u.id,item:'potion'}
        if(!u.acted&&u.mp&&map(s).tiles[u.y][u.x]!=='v'){
          const home=M.moves(s,u.id,true).find(p=>map(s).tiles[p.y][p.x]==='v'&&p.y>=9)
          if(home)return move(u,home)
        }
      }
      const fresh=free(s).filter(u=>u.hp>=17&&!want(s,u)&&u.type!=='leader')
      const pickups=M.mapOf(s).loot.filter(l=>['daybreak','potion'].includes(l.item)&&M.lootAt(s,l))
      if(s.bag.daybreak&&patients.length>=2)return {kind:'use',id:patients[0].id,item:'daybreak'}
      const box=map(s).treasure
      if(M.lootAt(s,box))pickups.unshift(box)
      for(const p of pickups){
        const u=fresh.find(u=>can(s,u,p))
        if(u)return move(u,p)
      }
      if(s.bag.aurora&&patients.length>=2)return {kind:'use',id:patients[0].id,item:'aurora'}
      for(const [i,p] of posts(s).entries())if(unbound(s,i)){
        const u=fresh.filter(u=>can(s,u,p)).sort((a,b)=>b.hp-a.hp)[0]
        if(u)return move(u,p)
      }
      if(s.bag.daybreak&&patients.length)return {kind:'use',id:patients[0].id,item:'daybreak'}
      if(s.bag.aurora&&patients.length)return {kind:'use',id:patients[0].id,item:'aurora'}
      const p=posts(s).find((v,i)=>unbound(s,i)&&!pos(s,v))
      if(p){
        const u=fresh.find(u=>u.mp===M.stats(u).mp)
        if(u)return M.pursue(s,u,p)
      }
    }
  })
  // IV. Each stroke pushes both dies. A die against a wall rests while
  // the other moves. Search the product graph, including the free reset.
  const plate=['...#...','.#...#.','..#....','....#..','.#.....']
  const start=[0,34],target=[11,15]
  function slide(i,dir){
    const x=i%7+[0,1,0,-1][dir],y=Math.floor(i/7)+[-1,0,1,0][dir]
    return plate[y]?.[x]==='.'?y*7+x:i
  }
  const shift=([a,b],dir)=>dir===4?start.slice():[slide(a,dir),slide(b,(dir+2)%4)]
  const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1]
  function nextStroke(pair,count=false){
    const queue=[{pair,steps:0}],seen=new Set()
    for(const {pair,first,steps} of queue){
      if(equal(pair,target))return count?steps:first
      const k=pair[0]*35+pair[1]
      if(seen.has(k))continue
      seen.add(k)
      for(let d=0;d<=4;d++)queue.push({pair:shift(pair,d),first:first??d,steps:steps+1})
    }
  }
  function canDial(s,d){
    return map(s).duskIndex===4&&n(d,4)&&s.phase==='playing'&&!s.side&&
      (d===4||s.quest.steam>0)&&!equal(s.quest.pair,shift(s.quest.pair,d))
  }
  M.duskMold={plate,target,canDial,distance:pair=>nextStroke(pair,true)}
  const staff=(s,i)=>pos(s,posts(s)[i])?.side===0
  M.duskChapter({
    duskIndex:4,theme:'dusk',title:text('一枚钱的两面','Two Sides of a Coin'),
    motif:text('双面压印','Paired dies'),speaker:'mage',
    w:25,h:17,limit:15,hardLimit:12,fieldCap:13,enemyLimit:8,gold:[29,5],defendKeep:true,
    story:text('铸坊里还剩一个活人，十四岁的学徒。她写下自己的名字，又把纸藏到身后。师傅说，若有人来查，就把空白的那一面给他看。',
      'A fourteen-year-old apprentice was the last living worker in the mint. She wrote her name and hid the slip behind her back. The master said to show visitors the blank side.'),
    goal:text('15 回合内守住主堡，点任务栏操作压印机，让日、月同时进入各自的框。每轮敌军行动后，三个炉台上每有一支友军便存一格蒸汽。每步耗一格。',
      'Keep home safe and align both dies with their matching sockets by round 15. Each occupied furnace gives one steam after the enemy turn. Open the objective panel to move the dies for one steam per stroke.'),
    tip:text('方向键移动金色日模，紫色月模反向走。撞墙的那一枚停在原地。让一枚靠住模壁，就可以单独调另一枚。复位免费，已用的蒸汽不会返还。',
      'Arrows move the gold sun. The violet moon goes the opposite way. A wall stops only the die that hits it. Pin one against an edge to adjust the other. Reset is free but spent steam is gone.'),
    routes:text('西炉藏在林下。中炉放戟卫拒冲，巫师从后村施法，守住可断河口增援。东炉要与鹿背弓手争，先压住林缘，别让它从林中向外射。',
      'Hold the west furnace under cover. Brace a Sentinel at the middle furnace to cut the estuary raid and cast from the village behind. Deny the Stag Archer a shot out of the eastern wood.'),
    outro:text('铜片印出了日钱的背文。每铸一枚，便从活人的明天扣去一日，送入王廷的白昼钟。学徒翻过纸，名字下面还有一行小字。欠期三十一年。烬灯带她沿河去找账房。',
      'The blank coin bore a receipt. Each daymark took one day of a living future to feed the royal Day Bell. Below the apprentice’s name was her balance. Thirty-one years overdue. Cinder set out downriver with her to find the clerk.'),
    home:[12,14],keep:[12,2],vets:[[9,14],[15,14]],recruits:[...legion,'ironwall'],enemies:['mage','infantry','archer','rider'],
    allies:[['infantry',7,11],['archer',8,11],['priest',11,11],['gravepike',13,11],['rider',16,12],['mage',15,11],['archer',17,10],['ironwall',18,11],['mage',9,11]],
    enemy:[['infantry',6,5],['archer',10,3],['infantry',12,5],['mage',14,4],['briarbow',19,4]],
    guards:[['ironwall',8,4],['archer',16,3]],
    posts:[[5,10,0,'西炉','West furnace'],[12,8,0,'中炉','Middle furnace'],[19,8,0,'东炉','East furnace']],
    ambush:[[3,[['archer',10,9],['rider',11,7]],null,1],[4,[['archer',5,9],['rider',4,11]],null,0],
      [5,[['mage',18,7],['rider',21,10]],null,2],[8,[['rider',9,12],['mage',14,12]]]],
    villages:[[7,9],[11,10],[16,9],[6,4],[17,5]],fragments:[[8,10],[11,8],[16,10]],vault:['hourglass',14,7],
    goods:[['bell',10,11],['prism',14,10],['cloak',18,10],['potion',6,10],['purse',12,9]],
    plan:[({patch,line,road})=>{
      patch('m',3,[0,0],[24,16],[0,16],[24,0]);patch('h',3,[12,6],[19,8]);patch('f',3,[5,10],[17,12])
      line('w',1,[0,6],[7,6],[10,7],[14,9],[18,10],[24,12]);line('w',0,[19,0],[16,5],[16,11])
      road([12,14],[5,10],[6,4],[12,2]);road([12,14],[12,8],[12,2])
      road([12,14],[19,8],[17,5],[12,2]);road([5,10],[7,9],[12,8],[19,8])
      road([7,11],[11,10],[16,9],[18,10]);patch('h',0,[12,8],[19,8],[14,10]);patch('f',0,[5,10],[11,8],[11,9],[19,6],[20,6],[20,7])
    }]
  },{
    init(s){s.quest={steam:0,pair:start.slice()}},
    done:staff,
    progress:s=>({current:target.filter((v,i)=>s.quest.pair[i]===v).length,required:2}),
    valid(s){
      const {pair,steam}=s.quest
      return n(steam,3*s.round)&&Array.isArray(pair)&&pair.length===2&&pair.every(v=>n(v,34)&&plate[Math.floor(v/7)][v%7]==='.')
    },
    turn(s,events){
      const gain=posts(s).filter((_,i)=>staff(s,i)).length
      s.quest.steam+=gain
      report(events,'炉台供汽 +'+gain,'Steam +'+gain)
    },
    dial(s,{dir},events){
      if(!canDial(s,dir))return false
      s.quest.pair=shift(s.quest.pair,dir)
      if(dir!==4)s.quest.steam--
      report(events,dir===4?'字模复位':'日模 '+'↑→↓←'[dir],dir===4?'Dies reset':'Sun '+'↑→↓←'[dir])
      return true
    },
    summary:(s,T)=>T('蒸汽 ','Steam ')+s.quest.steam+T(' · 点此压印',' · Operate press'),
    hint:(s,i,T)=>staff(s,i)?T('正在供汽','Pressurized'):T('驻军供汽','Staff for steam'),
    reserved:(s,u)=>posts(s).some(p=>!M.distance(u,p))||
      u.type==='mage'&&map(s).tiles[u.y][u.x]==='v'&&M.distance(u,posts(s)[1])<=4,
    ai(s){
      if(s.quest.steam)return {kind:'dial',dir:nextStroke(s.quest.pair)}
      const army=free(s).filter(u=>u.type!=='leader'&&!posts(s).some(p=>!M.distance(p,u)))
      for(const i of [1,0,2]){
        const p=posts(s)[i]
        if(pos(s,p))continue
        // Holding the crossing keeps the two support hexes under its aura.
        // A fast veteran is more useful on the wing than pinned in the pass.
        const rating=u=>u.hp+(i===1&&u.type==='gravepike'?12:0)
        const u=army.filter(u=>can(s,u,p)).sort((a,b)=>rating(b)-rating(a))[0]
        if(u)return move(u,p)
      }
      // Cover the nearest village first with the closest mage. Sending
      // the eastern mage across the pass would leave its wing unguarded.
      if(staff(s,1)){
        const middle=posts(s)[1]
        const watch=army.filter(u=>u.type==='mage'&&u.mp===M.stats(u).mp)
          .flatMap(u=>M.moves(s,u.id,true)
            .filter(p=>M.distance(p,middle)<=4&&map(s).tiles[p.y][p.x]==='v')
            .map(p=>({u,p})))
          .sort((a,b)=>M.distance(a.p,middle)-M.distance(b.p,middle)||M.distance(a.u,a.p)-M.distance(b.u,b.p))[0]
        if(watch)return move(watch.u,watch.p)
      }
      const goal=posts(s).find(p=>!pos(s,p))
      if(goal){
        const u=army.filter(u=>u.mp===M.stats(u).mp).sort((a,b)=>M.distance(a,goal)-M.distance(b,goal))[0]
        if(u)return M.pursue(s,u,goal)
      }
    }
  })

  // Recall moves first. The lynx hears the departure, while the Tide Wyrm
  // answers at the return hex, before debts are checked for full health.
  const silent=s=>s.wild[s.pact.den].phase==='waiting'&&M.pactGuard(s)
  const tide=s=>s.wild[s.pact.den].phase!=='angry'&&M.pactUnit(s)
  const bellKeepers=(s,wyrm)=>s.units.filter(u=>!u.side&&u.id!==wyrm.id&&u.gear==='bell'&&M.distance(u,wyrm)===1)
  Object.assign(M.pactPlans??={}, {
    dusk2:{
      type:'mistlynx',stationary:true,title:text('披风里的耳语','Whispers in the veil'),
      valid:(s,p)=>p.progress===0&&(p.used===0||p.used===1&&[5,6,7].includes(s.quest?.mask)),
      task:text('仅限猞猁平静驻守时。已听过北亭或桥亭后，穿影叶披风进入猞猁邻格、南亭红圈内的森林，从那里归影。',
        'Only while the lynx guards peacefully. Hear the north or bridge booth first. Wear a Veil cloak in the woods adjacent to the lynx inside the south alarm ring, then Recall.'),
      reward:text('归影时直接带回南亭密语。收兵仍可录一队，别让同伴留在红圈。','Bring back the southern phrase on Recall. You can still listen at turn end. Keep everyone out of the red rings.'),
      status:(s,p)=>p.used?text('南亭密语已带回。','Southern phrase delivered.'):lit(s,2)?text('南亭已听清。','South already heard.'):
        !silent(s)?text('猞猁不在原地听风。','The lynx has stopped listening.'):s.quest.mask&3?text('披风潜入，再归影。','Enter cloaked, then Recall.'):text('先听①或②。','Hear 1 or 2 first.'),
      after(s,p,a,events){
        if(a.kind!=='recall'||p.used||!(s.quest.mask&3)||lit(s,2))return
        const lynx=silent(s),from=events.find(e=>e.portal==='recall')?.from
        if(!lynx||!from||M.distance(lynx,from)!==1||M.distance(from,posts(s)[2])>1||
           map(s).tiles[from.y][from.x]!=='f'||!s.units.some(u=>u.id===a.id&&u.gear==='cloak'))return
        s.quest.mask|=4
        p.used=1
        M.pactReport(events,'猞猁替归影藏住脚步，听清③南亭。','The lynx masks the retreat. South booth 3 heard.')
      }
    },
    dusk3:{
      type:'tidewyrm',title:text('回潮的铃声','The returning tide'),
      valid:(s,p)=>p.used===0?p.progress===0:p.used===1&&p.progress>=1&&p.progress<=10,
      task:text('澜鳞蛟平静驻守或已入队。让代签者归影。另一支携回春铃的友军须同时紧邻蛟和代签者的归影落点。',
        'With the wyrm calm or recruited, Recall a signer. A separate ally wearing the Verdant bell must stand next to both the wyrm and the return hex.'),
      reward:text('归影后立刻回复至多 10 生命，全章一次。补满生命才算清账。','Restore up to 10 HP on return, once per chapter. The debt still needs a full heal.'),
      status:(s,p)=>p.used?text('回潮已治疗 '+p.progress+' 生命。','The tide restored '+p.progress+' HP.'):
        !tide(s)?text('蛟已离去或被激怒。','The wyrm is gone or angry.'):
        bellKeepers(s,tide(s)).length?text('铃已就位，检查归影落点。','Bell ready. Check the return hex.'):text('把铃带到蛟身边。','Bring the bell next to the wyrm.'),
      after(s,p,a,events){
        if(a.kind!=='recall'||p.used||!debtors(s).includes(a.id))return
        const wyrm=tide(s),u=s.units.find(u=>u.id===a.id)
        if(!wyrm||!u||!bellKeepers(s,wyrm).some(v=>M.distance(u,v)===1))return
        const amount=Math.min(10,M.stats(u).hp-u.hp)
        if(amount<=0)return
        u.hp+=amount
        p.used=1
        p.progress=amount
        events.push({kind:'heal',id:u.id,hp:u.hp,amount})
        M.pactReport(events,'回春铃引来潮水，代签者恢复 '+amount+' 生命。','The bell calls the tide. The signer regains '+amount+' HP.')
      }
    }
  })
})()
