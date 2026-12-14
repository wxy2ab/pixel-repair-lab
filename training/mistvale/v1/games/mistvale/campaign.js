// Flat-top hexes, odd columns half a cell lower. Coordinates are zero-based.
// . meadow, f woods, h hills, m peaks, w ford, r road, b bridge,
// v village, k keep, c recruitment cell.
;(() => {
  'use strict'
  const MV = globalThis.MV ||= {}
  const ally = (type, x, y) => ({ side: 0, type, x, y })
  const foe = (type, x, y) => ({ side: 1, type, x, y })
  const grove = ['groveblade', 'thornbow', 'dryad', 'stag']
  const forge = ['ironwall', 'runist', 'miner', 'smith']
  const tide = ['tidelance', 'coral', 'siren', 'turtle']
  const cloud = ['falcon', 'tempest', 'sunwing', 'gryphon']
  const point = ([x, y], z = 0) => ({ x, y, z })

  function adjacent([x, y]) {
    const row = y + x % 2
    return [[x, y - 1], [x + 1, row - 1], [x + 1, row], [x, y + 1], [x - 1, row], [x - 1, row - 1]]
  }
  function track(a, b) {
    if (a[1] === b[1]) {
      const dx = b[0] - a[0]
      return Array.from({ length: Math.abs(dx) + 1 }, (_, i) => [a[0] + Math.sign(dx) * i, a[1]])
    }
    const line = [a]
    const distance = ([x, y]) => 3 * (x - b[0]) ** 2 + (2 * (y - b[1]) + x % 2 - b[0] % 2) ** 2
    while (distance(line.at(-1)) > 0) {
      const next = adjacent(line.at(-1)).sort((a, b) => distance(a) - distance(b))[0]
      line.push(next)
    }
    return line
  }
  const text=(zh,en)=>({zh,en})
  const opening={
      title: { zh: '晨雾渡口', en: 'Mistwake Crossing' },
      goal: {
        zh: '12 回合内占领两座村庄，并守到敌方回合结束。',
        en: 'Hold both villages through an enemy turn by round 12.',
      },
      speaker: 'archer',
      story: {
        zh: '昨夜，渡口两盏引航灯都灭了。北村的船夫还在等我们的信号。领主大人，我去北村，您带人过南桥吧！',
        en: 'Both lanterns went dark last night. The ferrymen are waiting for our signal. I’ll take the northern village, my liege. Lead the others over the south bridge!',
      },
      tip: {
        zh: '南桥只容一队。领主鼓舞射手，射手上西岸山丘。先让冲锋队撞上桥头的卫队，再过河。',
        en: 'Only one unit fits on the south bridge. Rally an archer on the western hill. Let the charge hit your line before you cross.',
      },
      outro: {
        zh: '两盏灯隔河相望。最后一艘渡船带来一张桦树皮信，信上只有四个字——月林告急。',
        en: 'Two lights shine across the river. The last ferry carries a plea inked on birch bark. “Moonshade is under siege.”',
      },
      w: 14, h: 10, limit: 12, gold: [14, 0],
      mission: 'villages', required: 2,
      recruits: ['infantry', 'archer', 'groveblade', 'thornbow'],
      enemies: ['infantry', 'archer'],
      tiles: [
        'mhhff..ww..hmh',
        'hhf.ff.ww..fhf',
        'ff..vrrbrrrcc.',
        '.f.rrf.w..rck.',
        '...r...wf.rfhh',
        'h.ccf..ww.rf.h',
        'hckcrrhrbrvf.h',
        'f...f..ww..fff',
        'ffff..wwf.hhfh',
        'hhhf.ww.hhmhhf',
      ],
      spawns: [
        ally('leader', 2, 6), ally('infantry', 4, 6),
        ally('archer', 3, 4), ally('priest', 3, 6),
        foe('leader', 12, 3), foe('infantry', 9, 6), foe('archer', 10, 2),foe('rider',11,5),
      ],
      veterans: [],
    }
  // The old three-realm crossing remains a separate practice map.
  MV.realms=map=>map.realms??(map.layers??[map]).map((l,i)=>l.z??i)
  opening.realms=[0]
  opening.layers=[{w:14,h:10,z:0,tiles:opening.tiles,spawns:opening.spawns,theme:'dawn'}]
  opening.portals=[]
  opening.loot=[['fragment',5,5],['potion',2,7],['boots',6,2],['purse',9,7],
    ['fragment',4,3],['cloak',5,3],['fragment',6,7],['prism',6,6]].map(([item,x,y])=>({x,y,z:0,item}))
  opening.treasure={x:6,y:4,z:0,item:'crown'}
  opening.theme='dawn'
  opening.motif=text('双桥教学','Twin bridges')
  opening.routes=text('上路借树林掩护去北村，取靴子转线。下路的山丘能压住桥头，等敌骑冲过来再还手。',
    'Use woods en route to the northern village. Take the boots to switch fronts. Cover the southern bridge from the hill and let cavalry come to you.')
  opening.landmarks=[]
  opening.wards=[]
  MV.chapters=[opening]

  // Paint continuous hex strokes. A road through open water becomes a bridge.
  // Caves and floating isles start as solid rock or void, then get carved
  // according to the chapter's own passage network, independent of the seed.
  const hex=([x,y],[a,b])=>{
    const q=x-a,r=y-(x>>1)-b+(a>>1)
    return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
  }
  function canvas(w,h,z,plan){
    const grid=Array.from({length:h},()=>Array(w).fill(z?'m':'.'))
    function put(x,y,t){
      if(!grid[y]?.[x])return
      grid[y][x]=t==='r'&&'wb'.includes(grid[y][x])?'b':t
    }
    function disk(t,r,x,y){
      for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
        if(hex([i,j],[x,y])<=r)put(i,j,t)
      }
    }
    function patch(t,r,...places){for(const p of places)disk(t,r,...p)}
    function line(t,r,...places){
      for(let i=1;i<places.length;i++)for(const p of track(places[i-1],places[i]))disk(t,r,...p)
    }
    const road=(...places)=>line('r',0,...places)
    const fill=t=>grid.forEach(row=>row.fill(t))
    function strait(r,...places){
      line('.',r,...places)
      patch('.',r+1,...places)
    }
    plan({patch,line,road,fill,strait})
    return grid
  }
  const coord=([x,y,z=0])=>({x,y,z})
  // Optional neutral encounters. A pact can require both tribute and proof
  // of strength. The tutorial and the beacon villages stay open.
  const ward=(kind,point,type,terms)=>({kind,...coord(point),type,terms})
  const unit=(side,[type,...p])=>({type,side,...coord(p)})
  const item=([type,...p])=>({item:type,...coord(p)})
  const gate=([kind,start,end])=>({kind,a:point(start,kind==='rift'?1:0),b:point(end,kind==='cave'?1:2)})
  function draw({home,keep,allies,enemy,posts=[],guards,vets,villages,plan,gates,fragments,goods,vault,ambush=[],...m},book=MV.chapters){
    const {w,h}=m
    const realms=m.realms??plan.map((_,i)=>i)
    // Keep realm IDs stable for all coordinates (sky is always 2). The
    // inactive slot between surface and sky is rock and has no sites or spawns.
    const fields=Array.from({length:Math.max(...realms)+1},(_,z)=>canvas(w,h,z,realms.includes(z)?plan[z]:()=>{}))
    const land=p=>fields[p.z][p.y][p.x]
    const put=(p,t)=>{fields[p.z][p.y][p.x]=t}
    m.portals=gates.map(gate)
    m.loot=[...fragments.map((p,i)=>({...point(p,p[2]??realms[i%realms.length]),item:'fragment'})),...goods.map(item)]
    m.treasure=item(vault)
    m.landmarks=posts.map(([x,y,z,zh,en])=>({x,y,z,name:text(zh,en)}))
    if(m.mission==='beacons')m.beacons=m.landmarks.map(({x,y,z})=>({x,y,z}))
    m.veterans=vets.map(coord)
    m.waves=ambush.map(([round,group,requires,cut])=>({
      round,spawns:group.map(p=>unit(requires==null?1:0,p)),...(requires==null?{}:{requires}),...(cut==null?{}:{cut})
    }))
    const stages=[unit(0,['leader',...home]),...allies.map(p=>unit(0,p)),unit(1,['leader',...keep]),...enemy.map(p=>unit(1,p)),
      ...guards.map(p=>({...unit(1,p),guard:true}))]
    // The commander is the objective. Give the court time to answer a
    // veteran rune caster's opening volley before the keep can fall.
    if(m.mission==='commander'||m.mission==='eclipse'||m.court){
      stages.find(u=>u.side&&u.type==='leader').branch=1
    }
    for(const p of [...m.loot,m.treasure,...m.portals.flatMap(g=>[g.a,g.b]),...m.landmarks,...m.veterans,...stages,...m.waves.flatMap(w=>w.spawns)]){
      if(!realms.includes(p.z)||!land(p))throw Error(m.theme+' outside map '+JSON.stringify(p))
      if('mwb'.includes(land(p)))put(p,'r')
    }
    for(const p of villages.map(coord))put(p,'v')
    for(const q of [home,keep]){
      const p=coord(q)
      put(p,'k')
      for(const cell of adjacent(q))put(point(cell,p.z),'c')
    }
    m.layers=fields.map((grid,z)=>({w,h,z,theme:m.theme,tiles:grid.map(row=>row.join('')),spawns:stages.filter(u=>u.z===z)}))
    m.tiles=m.layers[0].tiles
    m.spawns=m.layers.flatMap(l=>l.spawns)
    if(m.mission==='tide')m.spawns.find(u=>!u.side&&u.type==='leader').tideLord=true
    book.push(m)
  }
  MV.tideChapters=[]
  // Maps, progress and saves are addressed by an immutable book id, never
  // by the order in which the player opened the campaigns.
  const book=(id,race,art,theme,title,name,role,feature,rule,intro)=>({
    id,race,art,theme,chapters:[],title:text(...title),name:text(...name),role:text(...role),
    feature:text(...feature),rule:text(...rule),intro:text(...intro)
  })
  MV.books=Object.assign(Object.create(null),{
    grove:book('grove',2,'thornbow','moonwood',['无声的年轮','The Silent Rings'],['青翎','Aelin'],
      ['苔林守望者','Warden of the Grove'],['林间协击','Canopy ambush'],
      ['精灵在森林中有相邻友军时，普攻伤害 +15%。','Elves in woods gain +15% strike damage with an adjacent ally.'],
      ['桦树唱到母亲的名字时忽然停住。带青翎追查失窃的名字，拆掉抽走人声的机器。','The birch fell silent at her mother’s name. Lead Aelin in search of the stolen names and dismantle the machines that drain voices.']),
    forge:book('forge',3,'smith','ember',['炉心失窃案','The Stolen Heartfire'],['铜砧','Torin'],
      ['熔炉执印官','Keeper of the Forge'],['并肩铁壁','Shield lock'],
      ['矮人在山丘、城墙或主堡与另一名矮人相邻时，受到的普攻伤害 −15%。','Dwarves on hills, ramparts or keeps take 15% less strike damage beside a fellow dwarf.'],
      ['炉火熄灭，线索通向矿井深处。护住运输线，在下一座炉城陷落前追回炉心。','The fire is out. Follow the trail into the mines, protect the supply lines and recover the Heartfire.']),
    sky:book('sky',5,'tempest','zephyr',['风暴以北','North of the Storm'],['曦弦','Lyren'],
      ['云翼领航者','Sky Navigator'],['顺风突袭','Tailwind'],
      ['云翼族顺风普攻伤害 +20%。奇数回合向右，偶数回合向左，正上和正下不受益。','Skywings gain +20% strike damage to the right on odd rounds and left on even rounds. Vertical attacks gain nothing.'],
      ['风向每回合逆转一次。带领云翼族穿越风暴，寻找失联的航路。','The wind reverses every round. Guide the Skywings through the storm and reopen the lost routes.']),
    dusk:book('dusk',1,'leader','dusk',['借来的黎明','Borrowed Dawn'],['烬灯','Cinder'],
      ['引魂人','Soul Guide'],['归影','Recall'],
      ['全军每轮可让一队亡灵回到本轮起点，攻击后也可用。原格须空，归影后结束行动。亡灵夜战、敌方昼战基础伤害 +25%。','Once per round, return one Duskborn to its starting hex, even after attacking. The hex must be empty. Recall ends that unit’s action. Your side gains 25% base damage by night, the enemy by day.'],
      ['每天黎明，阵亡者又回到昨天的战场。烬灯想让他们睡个好觉。线索是一枚刻着明天日期的钱币。','At dawn the fallen wake on yesterday’s battlefield. Cinder wants to let them rest. His only clue is a coin dated tomorrow.'])
  })
  MV.bookOf=s=>typeof s.campaign==='string'?MV.books[s.campaign]:undefined
  function drawBook(id,spec){
    const chapters=MV.books[id].chapters
    draw({...spec,mission:'chronicle',bookId:id},chapters)
    const map=chapters.at(-1)
    map.spawns.find(u=>!u.side&&u.type==='leader').bookLord=id
    if(id==='dusk')for(const u of [...map.spawns,...map.waves.flatMap(w=>w.spawns)]){
      if(MV.twilightType(u.type))u.twilight=true
    }
    for(const layer of map.layers)layer.bookId=id
  }
  // The two native Duskborn companies also qualify for Recall when recruited.
  MV.twilightType=type=>['leader','infantry','archer','priest','rider','mage','wispwing','gravepike'].includes(type)
  MV.tideKit={draw:spec=>draw(spec,MV.tideChapters),drawBook,text,ward,tide,grove,forge,cloud}

  // II. Two exposed bridges feed the same courtyard. A forest draw allows an
  // enemy skirmisher to bypass the eastern bridge, and an archer to cover it.
  draw({
    theme:'moonwood',title:text('月影森林','Moonshade Forest'),speaker:'priest',
    w:18,h:13,realms:[0],mission:'hold',limit:8,enemyLimit:9,fieldCap:7,gold:[18,5],
    motif:text('两桥夹攻','Between two bridges'),
    goal:text('守住月林主堡 8 回合。敌军一旦入堡，村民就会被截断。','Keep enemies out of Moonshade Keep for eight rounds.'),
    story:text('夜里有人砍断了林道上的缆绳。车队困在河心岛上，西桥也亮起了敌人的灯！拖到第八声钟响，船夫就能把人全接走。',
      'Someone cut the towrope. The wagons are stranded on the island, and enemy lanterns are crossing the western bridge! Hold until the eighth bell so the ferrymen can get everyone out.'),
    tip:text('卫队在桥头能先击骑兵。东桥北岸有一道林间缺口，提防敌人从那里绕到弓手背后。',
      'Line troops strike first against cavalry on bridges. Watch the opening in the woods north of the east bridge. A flanker can slip behind your archers.'),
    routes:text('西桥有影叶披风，东桥有回春铃。提灯卫士堵东桥扛法术，弓手留在后坡迎击鹿骑。第 4 回合西岸来袭，第 6 回合东岸再攻。',
      'Find the cloak west and the bell east. Hold the east bridge with the magic-resistant Lamplighter. Shoot at the stag from the ridge behind. Expect attacks west on turn 4 and east on turn 6.'),
    outro:text('最后一辆车没有载人。树皮下藏着一封没寄出的信，封蜡里嵌着赤砂。','The last wagon carried no passengers. Beneath a sheet of bark lay an unsent letter with red sand in its seal.'),
    recruits:['infantry','archer','priest','rider',...grove,'ironwall','runist'],enemies:['infantry','archer','groveblade'],
    home:[7,6],keep:[15,6],vets:[[7,4],[7,8]],
    allies:[['infantry',6,6],['lamplancer',8,6],['archer',6,5],['priest',7,7],['archer',8,5]],
    enemy:[['rider',2,7],['groveblade',0,11],['archer',1,4],['stag',12,7],['infantry',16,8],['thornbow',13,4],['groveblade',14,2]],
    ambush:[[4,[['infantry',1,7],['archer',2,4],['groveblade',1,9]]],
      [6,[['stag',13,7],['mage',13,5],['infantry',12,8]]]],
    gates:[],fragments:[[5,4],[8,3],[8,8]],goods:[['cloak',5,6],['bell',9,6],['potion',7,9]],
    vault:['aurora',7,3],guards:[],
    villages:[[2,6],[7,2],[12,6]],
    wards:[ward('village',[7,2],'capwarden',{wood:8,gold:16,hp:100})],
    posts:[[1,7,0,'西岸援军','West bank wave'],[13,7,0,'东岸援军','East bank wave']],
    plan:[({fill,line,patch,road})=>{
      fill('f')
      patch('m',1,[0,1],[2,11],[15,1],[16,11]);patch('m',0,[3,12],[17,12])
      line('w',0,[4,0],[4,12]);line('w',0,[10,0],[10,12])
      line('m',0,[4,2],[4,10]);line('m',0,[10,2],[10,10])
      patch('w',0,[4,6],[10,6])
      line('f',0,[9,1],[11,1])
      patch('f',0,[14,2])
      patch('.',1,[7,6],[1,6],[13,6],[15,6])
      patch('h',0,[5,5],[5,7],[9,5],[9,7],[12,4],[8,3])
      patch('.',0,[2,7],[12,7])
      road([1,6],[7,6],[15,6]);road([7,6],[7,2])
    }]
  })

  // III. A firing gallery overlooks the direct road. The shoulders on
  // either side let the player trade reinforcements for a flanking position.
  draw({
    theme:'ochre',title:text('赤砂断崖','Redglass Canyon'),speaker:'runist',
    terrainEvents:[
      {enter:{x:4,y:5,z:0},by:'lord',name:text('矿师小屋 · 北崖地震','Miner’s hut · North ridge quake'),
        message:text('矿师敲碎地脉，北崖裂开两道山口。抢上新高地可以俯射中路。','The ridge split. Take the new heights to cover the central road.'),
        changes:[{x:6,y:6,z:0,tile:'h'},{x:7,y:6,z:0,tile:'r'},{x:11,y:4,z:0,tile:'r'}]},
      {round:5,name:text('赤砂堡 · 外墙坍塌','Redglass · Outer wall collapse'),
        message:text('东堡西墙坍塌，守军失去两处招募位。山口已能通行。','Two western ramparts fell. The eastern keep loses two muster hexes.'),
        changes:[{x:17,y:6,z:0,tile:'r'},{x:17,y:7,z:0,tile:'r'},{x:15,y:6,z:0,tile:'h'}]},
    ],
    w:22,h:15,realms:[0],mission:'commander',limit:14,enemyLimit:8,fieldCap:8,gold:[23,13],
    motif:text('高地破阵','Siege from the rim'),
    goal:text('14 回合内击败东部城台的暗影统领。','Defeat the commander on the eastern plateau by round 14.'),
    story:text('那封信是我弟弟写的。取水令锁在赤砂堡。守军把护盾架在谷底，崖顶的箭却够不着废矿轨。顺着轨道往北，能看见他们的后背。',
      'My brother wrote that letter. The water order is locked in Redglass Fort. Shields choke the canyon road, but the old rails are beyond bowshot. Follow them north to look down behind the guards.'),
    tip:text('重甲挡箭，符文学徒在山丘上用法术克制重甲。中路一旦走进两侧弓弩的射程，就很难全身而退。',
      'Armor stops arrows. Cast from hills with your rune apprentice to break it. The central road is caught between a bow and a crossbow.'),
    routes:text('守军砦弩卫能掩护两格内的铁卫防空。让领主进矿师小屋震开北崖，携火晶石从侧面破甲。南村有药水。第 5 回合外墙坍塌，第 7 回合援军出城。',
      'The Rampart Arbalist protects armor within two hexes from fliers. Open the north slope at the miner’s hut with your lord and flank with the prism. Find a tonic south. The walls fall on turn 5. Relief arrives on turn 7.'),
    outro:text('水令背面写着三个驿站的名字。红印还没干，运河的闸门就要落下。','Three posthouses were listed on the back of the order. The ink was still wet. The locks would close soon.'),
    recruits:['infantry','archer','mage','priest','rider',...forge,'stag'],enemies:['infantry','archer','miner','mage'],
    home:[2,7],keep:[18,7],vets:[[3,5],[3,9]],
    allies:[['ironwall',4,7],['archer',4,6],['miner',4,8],['priest',2,5],['runist',5,5]],
    enemy:[['ironwall',10,7],['miner',11,5],['infantry',13,11],['stag',15,9]],
    guards:[['boltguard',10,5],['thornbow',10,9],['ironwall',16,7],['archer',17,5],['mage',18,9]],
    ambush:[[7,[['infantry',16,6],['miner',16,8],['archer',19,9]]]],
    gates:[],fragments:[[7,3],[11,10],[14,5]],goods:[['prism',6,4],['potion',8,11],['medal',13,3]],
    vault:['hourglass',14,8],
    villages:[[7,11],[13,4],[15,11]],
    wards:[ward('fragment',[11,10],'emberlizard',{equipped:1,metal:4,gold:20,hp:95})],
    posts:[[6,4,0,'矿轨北坡','North rails'],[7,11,0,'南麓水站','South well'],[18,7,0,'赤砂堡','Redglass Fort']],
    plan:[({fill,line,patch,road})=>{
      fill('h')
      line('m',1,[0,0],[5,1],[11,0],[19,1],[21,0])
      line('m',1,[0,14],[10,13],[17,14],[21,13]);line('m',0,[0,14],[21,14])
      line('.',1,[2,7],[10,7],[18,7])
      line('m',0,[6,6],[9,6]);line('m',0,[6,8],[9,8])
      line('m',0,[11,3],[11,5]);line('m',0,[11,9],[13,9])
      line('m',0,[14,6],[15,6]);line('m',0,[14,8],[15,8])
      patch('f',1,[6,10],[15,10],[19,4]);patch('.',1,[7,11],[16,11],[18,7])
      road([2,7],[18,7]);road([2,7],[7,11],[15,11],[18,7])
      road([2,7],[6,3],[10,2],[12,2],[13,4],[16,4],[18,7])
      patch('h',0,[6,4],[7,5],[8,5],[9,5],[10,5],[10,9],[11,5],[13,5],[14,5],[16,5],[17,5],[18,9])
    }]
  })

  // IV. A switchback between two heavily watched posthouses. The escort
  // can break east at the fork while the courier climbs to the stamp.
  draw({
    theme:'autumn',title:text('枫叶急递','The Amber Dispatch'),speaker:'stag',
    w:21,h:14,realms:[0],mission:'courier',limit:11,enemyLimit:6,fieldCap:7,gold:[18,8],
    motif:text('分队护送','Split escort'),
    goal:text('11 回合内由同一队依次到达 1、2、3 号驿站。取信和盖印都会结束信使本回合的行动。','Visit posts 1, 2 and 3 with one courier by round 11. Collecting and stamping each end the courier’s action.'),
    story:text('东岸只认盖齐三枚邮戳的开闸令。第二枚印藏在北崖，第三枚却在东南闸口。驿丞认得每匹鹿的步子，半路换人瞒不过他。',
      'The lock will only open for three postmarks. The second seal is on the northern bluff, the third by the southeast sluice. The postmaster knows every stag by its stride. He will know if we change couriers.'),
    tip:text('信使阵亡须回 1 号重领。先派护卫压住 2 号驿旁的弓手，再让信使停下盖印。敌人也会封锁终点。',
      'A fallen courier costs all stamps. Send an escort against the archer near post 2 before the courier stops there. Watch for a blockade at the lock.'),
    routes:text('鹿背弓手取披风交给信使，再绕南堤争村，或抢北村掩护盖印。留在林缘向外射，别让第 5 回合的根语师在林中近身。北坡有疾风露。',
      'Fetch the cloak with the Stag Archer for the courier. Contest the south village or screen the stamp from the north village. Shoot out of the woods. Stay clear of the Rootspeaker arriving on turn 5. Find wind dew north.'),
    outro:text('第三枚邮戳刚落下，运河准时开闸。一艘冰封的小艇逆水而来，舱中放着三盏灯。','The third stamp released the lock. A skiff crusted with ice drifted upstream carrying three lanterns.'),
    recruits:['infantry','archer','rider',...grove,'sunwing'],enemies:['groveblade','archer','infantry'],
    home:[2,10],keep:[18,3],vets:[[2,8],[4,11]],
    allies:[['stag',4,9],['groveblade',5,8],['briarbow',4,8],['dryad',4,10]],
    enemy:[['infantry',9,4],['miner',12,8],['rider',14,9],['archer',15,8]],
    ambush:[[5,[['rootcaller',13,10],['archer',15,11]]]],
    gates:[],fragments:[[6,6],[12,4],[9,10]],goods:[['cloak',6,8],['elixir',13,4],['potion',10,10]],
    vault:['phoenix',14,7],guards:[['archer',11,2],['groveblade',12,3],['tidelance',17,9],['thornbow',17,11]],
    posts:[[6,9,0,'枫林驿 · 取信','Maple Post · Collect'],[10,3,0,'高坡驿 · 盖印','Hill Post · Stamp'],[18,10,0,'东闸 · 送达','East lock · Deliver']],
    villages:[[7,5],[11,10],[15,6]],
    wards:[ward('fragment',[9,10],'mistlynx',{attack:24,villages:1,hp:100})],
    plan:[({fill,line,patch,road})=>{
      fill('f');line('h',1,[7,1],[11,2],[14,5],[17,9])
      line('m',1,[9,7],[13,6]);line('m',0,[11,1],[16,2])
      line('w',0,[0,5],[5,4],[9,6],[10,9],[14,12],[14,13])
      line('w',0,[15,0],[14,4],[16,8],[16,13])
      line('w',0,[16,12],[20,12]);line('w',0,[16,13],[20,13])
      patch('.',1,[2,10],[6,9],[10,3],[17,10],[18,3])
      road([2,10],[6,9],[7,5],[10,3],[13,4],[15,6],[18,3])
      road([2,10],[11,10],[18,10],[15,6])
      patch('h',0,[11,2],[8,4],[17,11],[15,8])
      patch('f',0,[10,4],[12,3],[13,11])
    }]
  })

  // V. A lake whose three beacons can be approached from either end of the rift.
  draw({
    theme:'frost',title:text('冻湖三灯','The Glass Lake'),speaker:'coral',
    w:21,h:17,realms:[0,1,2],mission:'beacons',beaconTurns:2,limit:15,enemyLimit:7,fieldCap:10,gold:[29,12],
    fieldwork:'ice',motif:text('冰裂引航','Breaking ice'),
    goal:text('15 回合内连续两轮守住三界灯村。轮末，地下、天空每空一层就裂一道冰，累计五道即败。该层有友军或我方灯旗便算安全。','Hold all three lamps for two full rounds by round 15. Each round, an abandoned lower or upper realm cracks the ice. Five cracks sink the boat. A friendly unit or lamp flag secures its realm.'),
    story:text('冰下的矿灯和云上的风灯必须同时映在湖心。守灯人还要两夜，才能把巡航船引过冰隙。','The mine lamp and the wind lantern must shine together on the lake. The pilots need two nights to clear the ice.'),
    tip:text('轮末，地表水面上有佩戴火晶石的友军，能抵消本轮一道新裂纹。井下重甲带回春铃护住后排，天上的射手从高坡克制飞兵。第 5 回合两翼来敌。','A prism bearer on surface water prevents one new crack per round. Take a bell below with heavy armor and fire on fliers from the sky ridge. Both flanks face reinforcements in round 5.'),
    routes:text('珊瑚弩手留在湖心向岸上射击。把火晶石交给法师，分队经矿道和风梯登台，利用裂隙互援。灯旗易手会中断引航。',
      'Shoot ashore from midlake with the Reef Archer. Give the prism to a caster and split between the mine and lift. Reinforce either flank through the rift. A lost flag resets the signal.'),
    outro:text('三盏灯映出水下的黑烟。那不是乌云，是沉在湖底的旧铸炉还在喘息。','The lights revealed black smoke beneath the water. The drowned foundry was still breathing.'),
    recruits:['archer','mage','rider','ironwall',...tide,...cloud],enemies:['tidelance','infantry','falcon','archer'],
    home:[10,14],keep:[17,3],vets:[[8,14],[12,14]],
    allies:[['reefbow',10,11],['coral',9,12],['gryphon',15,13],['ironwall',5,13],['sunwing',12,11],['archer',7,12],['turtle',13,13]],
    enemy:[['turtle',11,5],['siren',13,5],['falcon',14,7],['archer',16,6],['infantry',6,6,1],['gryphon',14,5,2]],
    gates:[['cave',[5,12],[5,13]],['wind',[15,12],[16,13]],['rift',[10,5],[10,5]]],
    ambush:[[5,[['miner',4,4,1],['falcon',17,4,2]]],[8,[['siren',8,4],['tidelance',13,4]]]],
    fragments:[[8,10],[8,8,1],[13,8,2]],goods:[['prism',8,12],['elixir',15,11,2],['bell',6,11,1],['potion',12,6]],
    vault:['aurora',9,8],guards:[['smith',6,5,1],['tempest',14,4,2]],
    posts:[[10,4,0,'湖心灯','Ice lantern'],[6,4,1,'石英灯','Quartz lantern'],[14,4,2,'星帆灯','Sail lantern']],
    villages:[[10,4],[6,4,1],[14,4,2],[5,9],[15,9]],
    wards:[ward('village',[15,9],'tidewyrm',{villages:2,capital:2,hp:90})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('h');patch('w',6,[10,8]);line('.',1,[5,12],[5,6],[10,4],[17,3],[15,12])
        patch('.',3,[10,14]);patch('.',1,[9,8],[10,4]);patch('h',1,[5,7],[15,8])
        patch('f',1,[3,10],[13,5],[17,11]);patch('m',1,[2,5],[6,1],[18,8])
        road([5,12],[5,9],[6,5],[10,4],[17,3],[15,9],[15,12],[10,14],[5,12])
        road([8,12],[9,8]);line('w',0,[10,6],[10,10])
      },
      ({strait,patch,road,line})=>{
        strait(1,[5,13],[4,9],[6,4],[10,5],[8,8],[5,13])
        line('w',0,[5,8],[6,9]);road([5,13],[8,8],[10,5],[6,4])
        patch('h',1,[6,7],[8,5]);patch('f',1,[4,10]);patch('m',0,[7,6])
      },
      ({strait,patch,road})=>{
        strait(1,[16,13],[13,8],[10,5],[14,4],[17,7],[16,13])
        road([16,13],[13,8],[14,4],[10,5]);patch('h',1,[13,7],[16,6])
        patch('f',1,[16,9],[11,5]);patch('m',0,[14,9],[15,7])
      }
    ]
  })

  // VI. Two productive rims around a broken caldera. The direct cut from
  // the smelter to the enemy's fortified pit is blocked by a relic guardian.
  draw({
    theme:'ember',title:text('余烬铸城','Emberworks'),speaker:'smith',realms:[0],
    w:24,h:17,mission:'foundry',front:'foundry',foundryGoal:{capital:4,buildings:5},limit:18,enemyLimit:9,gold:[39,11],
    motif:text('双矿供炉','Twin furnaces'),
    goal:text('18 回合内主城升至四级，控制至少五座建筑和两座矿村。连续三轮守住并每轮供给 2 金属、3 石料。','By round 18, hold a tier IV capital, five buildings and two mines for three consecutive rounds. Supply 2 metal and 3 stone per round.'),
    story:text('一座炉烧不透灰渣。北矿有铁，南矿有煤，东边旧坑的矿车还能装下两样。两座矿村须同时给主城的工坊供料，断火一次，泵轴就得回炉。','Iron from the north and coal from the south can cast a new pump shaft. The eastern pit has stockpiles of both. Feed our workshops from any two mines without a break or the casting starts over.'),
    tip:text('每座矿村每回合多产 1 金属、1 金币。南矿西坡有石料，紧邻矿村的宝石能帮要塞升至四级。敌方回合结束时先扣料再结算产出，失守或断供都会让铸造从头开始。','Each mine adds 1 metal and 1 gold per turn. West of the southern mine lie stone and the gems needed for a tier IV Citadel. Materials are due before income at the end of the enemy turn. Lost ground or a missed shipment can reset the casting.'),
    routes:text('探路者抢北矿，锻工取石，飞骑走南。砦弩卫靠近友军防空。敌军第 5、9 回合从北、南增援。若改夺东坑，提防敌方弩阵，别让残血的炉心祭师反击。',
      'Send a miner north, smith to stone and rider south. Keep the Arbalist near allies against fliers. Reinforcements arrive north on turn 5 and south on 9. The east pit has anti-air cover. Beware the wounded Kiln Cantor’s counter.'),
    outro:text('第一股水冲开了灰渣。泵轴上缠着一束芦苇，泥里藏着五枚铜舌。','The first surge washed out the ash. Tangled around the pump shaft were reeds and five bronze bell tongues.'),
    recruits:['infantry','archer','mage','priest',...forge,'gryphon'],enemies:['miner','ironwall','runist','archer','smith'],
    home:[4,8],keep:[20,8],vets:[[2,7],[2,9]],siege:[17,8,'forge'],
    allies:[['miner',6,6],['smith',5,10],['boltguard',7,8],['runist',6,5],['rider',5,11]],
    enemy:[['ironwall',15,4],['miner',16,13],['archer',18,13],['smith',16,4],['rider',20,10]],
    ambush:[[5,[['runist',12,1],['ironwall',13,1]]],
      [9,[['miner',12,15],['archer',13,15],['rider',15,14]]],
      [12,[['mage',16,6],['ironwall',16,9]]]],
    gates:[],fragments:[[9,2],[8,14],[10,8]],
    goods:[['purse',7,6],['cloak',8,11],['bell',8,4],['potion',13,12],['elixir',14,5]],
    vault:['crown',12,8],guards:[['cinderseer',17,8],['boltguard',15,8]],
    posts:[[10,3,0,'北矿村','Iron mine'],[10,13,0,'南矿村','Coal mine'],[17,8,0,'旧坑村','Old Pit']],
    villages:[[10,3],[10,13],[17,8]],
    deposits:[['wood',4,4],['stone',8,13],['wood',20,12],['stone',19,5],
      ['metal',10,2],['metal',15,13],['gem',9,13],['crystal',15,7]],
    wards:[ward('node',[15,7],'slagboar',{capital:2,buildings:3,hp:90}),
      ward('fragment',[10,8],'glowmoth',{metal:5,gem:3,hp:95})],
    plan:[({fill,patch,line,road})=>{
      fill('h')
      line('m',1,[0,1],[6,0],[9,0])
      line('m',1,[15,0],[22,1],[23,4])
      line('m',1,[0,16],[0,14],[5,16],[8,16])
      line('m',1,[16,16],[23,15])
      patch('m',4,[12,8])
      line('.',1,[4,8],[7,5],[10,3],[14,3],[17,5],[20,8],[17,12],[13,13],[10,13],[6,11],[4,8])
      patch('f',1,[4,4],[6,12],[20,12],[18,5])
      line('f',0,[8,11],[9,12],[10,12],[12,12],[14,12])
      road([4,8],[7,5],[10,3],[14,3],[17,5],[20,8],[17,12],[13,13],[10,13],[6,11],[4,8])
      road([4,8],[17,8],[20,8])
      patch('c',0,[11,3],[11,13],[14,8])
      patch('h',0,[10,4],[10,14],[9,9])
      patch('h',0,[8,4],[9,4],[10,2],[7,10],[8,13],[12,14],[15,7],[15,8],[16,6])
    }]
  })


  // VII. The two minimum solutions share the guarded Clay bell. A shallow
  // channel splits the safe land route from the exposed amphibious shortcut.
  draw({
    theme:'marsh',title:text('五铃苇泽','Five Bells Fen'),speaker:'dryad',
    w:20,h:15,realms:[0],mission:'cipher',limit:10,enemyLimit:7,fieldCap:7,gold:[20,8],
    motif:text('水上连锁','Reedbed circuit'),
    goal:text('10 回合内让五盏铃灯全部亮起。停在铃台上会翻转本灯及相邻编号的灯。','Light all five bells by round 10. Stop at a bell to flip it and its immediate neighbors by number.'),
    story:text('第二盏和第四盏还亮着。苇泽的钟匠说，水能传声，哪一盏响了，前后两盏都会变调。敌军听罢，便把最厚的盾立在泥铃上。',
      'The second and fourth lamps still shine. The bell maker said a note travels through water to either neighbor. When the enemy heard this, they set their heaviest shield on the Clay bell.'),
    tip:text('只在停下时响铃，途经不触发。响铃后耗尽移动点，仍可攻击。再次踏入可反转。先推算哪盏铃无论如何都要敲。',
      'Stopping at a bell spends your remaining movement but still lets you attack. Passing through is safe. Return to undo a change. Which bell does every solution need?'),
    routes:text('海族可从水面突袭桥头。北堤连着苇铃和鹤铃，南堤连着雨铃和舟铃。中央守军有三名弓手，第 4 回合猎隼从两翼切入。',
      'Tidekin can strike bridges from the water. The north dike connects Reed and Crane, the south connects Rain and Ferry. Three archers cover the center. Falcons attack on both flanks on turn 4.'),
    outro:text('最后一盏亮了。水面忽然静下来，一架失踪百年的风梯从苇丛中升起。','The last light steadied the water. A wind lift missing for a century rose from the reeds.'),
    recruits:['archer','priest','stag','falcon',...tide],enemies:['infantry','groveblade','archer'],
    home:[2,7],keep:[17,7],vets:[[2,5],[2,9]],
    allies:[['tidelance',5,7],['turtle',4,6],['siren',4,8],['coral',4,7]],
    enemy:[['infantry',10,4],['groveblade',10,11],['tidelance',11,7]],
    ambush:[[4,[['falcon',6,1],['falcon',6,13]]]],
    gates:[],fragments:[[8,3],[8,11],[10,7]],goods:[['prism',6,7],['medal',7,4],['potion',7,10]],
    vault:['phoenix',11,9],guards:[['ironwall',13,7],['archer',13,5],['archer',13,9],['thornbow',12,8]],
    posts:[[6,2,0,'苇铃','Reed'],[11,3,0,'鹤铃','Crane'],[13,7,0,'泥铃','Clay'],[11,11,0,'舟铃','Ferry'],[6,12,0,'雨铃','Rain']],
    villages:[[5,4],[5,10],[15,4],[15,10]],
    wards:[ward('fragment',[10,7],'duneserpent',{equipped:1,attack:26,fragments:1})],
    plan:[({fill,line,patch,road})=>{
      fill('w')
      line('f',1,[0,2],[2,7],[0,12]);line('f',1,[19,1],[17,7],[19,13])
      patch('.',2,[2,7],[17,7],[6,2],[6,12])
      line('f',1,[5,4],[8,3],[11,3]);line('f',1,[5,10],[8,11],[11,11])
      patch('.',1,[5,7],[10,7],[13,7],[15,4],[15,10])
      patch('h',1,[13,5],[13,9])
      road([2,7],[5,4],[6,2],[11,3],[15,4],[17,7])
      road([2,7],[5,10],[6,12],[11,11],[15,10],[17,7])
      road([2,7],[17,7])
      patch('h',0,[13,5],[13,9]);patch('f',0,[11,9],[11,5])
      line('f',0,[10,10],[11,9],[12,9]);line('f',0,[10,4],[11,5],[12,5])
    }]
  })

  // VIII. A bass and two independent answers. A counter-class strike
  // from a ridge lets the second instrument answer without being occupied.
  draw({
    theme:'zephyr',title:text('悬空琴庭','Skyharp Court'),speaker:'sunwing',
    w:18,h:18,realms:[0,2],mission:'chord',fieldwork:'duet',limit:13,enemyLimit:7,fieldCap:10,gold:[26,12],motif:text('隔空对奏','Call and response'),
    goal:text('13 回合内用①分别回应②和③。轮末守住①与任一未奏天空座，且该天空座两格内无敌军，永久记下一音。每轮限一音。①无友军驻守且一格内有敌军，记一次杂音，累计三次即败。','Pair ① with ② and ③ by round 13. Hold ① and an unplayed sky seat with no enemies within two of that seat through the round. Bank one note per round. Foes on or beside an unguarded ① add discord. Three marks lose.'),
    story:text('拨弦的人在天上，低音却从脚下传来。只有岸上的共鸣箱也有人按住，风里才会浮现群岛的航线。','The harp is overhead, but its bass shakes the shore. Hold the sound box below and both strings above to hear the island course.'),
    tip:text('也可诱敌先攻。守住①时，在未奏天空座两格内从山丘用克制兵种反击，伤害 +25%，命中且存活立即得音。英雄和晋升兵不限地形。可用勇气勋章帮新兵晋升。两座同驻先记②。','Bait a foe into attacking. With ① manned, favorable counters from hills within two hexes of a sky seat deal +25%. Hit and survive to bank it. Heroes and promoted units can respond on any terrain. Use a medal to promote. Ties favor ②.'),
    routes:text('把勋章给风障近卫，贴着乐手挡箭。另一队下西梯取火晶石，留守低音座或绕北梯夹击主音座。逆流沙漏能让已行动的部队再出手。',
      'Promote the Wind Guard with the medal and shield an adjacent musician from arrows. Take the prism via the west lift. Hold the bass or flank the melody via the north lift. The hourglass refreshes a spent unit.'),
    outro:text('琴声震落一层白盐。海面亮起航线，每一道波纹都指向破碎的群岛。','A chord shook loose white salt. The sea lit up with sailing routes, each pointing towards the broken islands.'),
    recruits:['archer','priest',...cloud,'ironwall'],enemies:['falcon','archer','infantry'],
    home:[8,15,2],keep:[14,3,2],vets:[[6,15,2],[10,15,2]],
    allies:[['falcon',6,13,2],['gryphon',10,13,2],['sunwing',9,12,2],['infantry',7,13,2],['windward',9,10,2],['archer',7,11,2],['groveblade',5,11]],
    enemy:[['archer',10,6,2],['falcon',12,9,2],['infantry',7,7,2],['gryphon',13,7,2],['infantry',10,7]],
    ambush:[[3,[['falcon',4,7,2],['skybow',13,8,2]]],[5,[['archer',7,6]]],[7,[['archer',10,4,2]]]],
    gates:[['wind',[4,11],[5,12]],['wind',[10,6],[6,4]]],
    fragments:[[6,9],[10,9,2],[8,7,2]],goods:[['prism',5,9],['medal',7,9,2],['potion',9,13,2],['elixir',11,10,2]],
    vault:['hourglass',9,6,2],guards:[['thornbow',4,7],['tempest',9,4,2]],
    posts:[[4,8,0,'地表低音座','Shore bass'],[8,4,2,'主音座','Melody'],[14,10,2,'高音座','Treble']],
    villages:[[5,10],[10,8],[5,11,2],[12,8,2]],
    wards:[],
    plan:[
      ({fill,patch,line,road})=>{
        fill('w');line('.',1,[4,11],[4,7],[10,6],[10,8],[4,11]);patch('f',1,[4,8],[10,8])
        road([4,11],[5,10],[7,7],[10,6],[10,8],[6,9]);patch('h',0,[5,7],[6,8],[8,7])
      },
      null,
      ({strait,patch,road})=>{
        strait(0,[3,9],[8,9],[14,10]);strait(0,[8,15],[8,4],[14,3],[14,10],[8,15],[3,9],[8,4])
        patch('.',2,[8,15],[3,9],[8,9],[14,10],[8,4],[14,3])
        patch('h',1,[3,9],[8,4],[14,10]);patch('f',1,[9,9],[12,3])
        road([8,15],[8,9],[8,4],[14,3]);road([3,9],[8,9],[14,10])
        patch('h',0,[7,5],[13,11])
      }
    ]
  })

  // IX. Each port has a dry pier. Only amphibious troops can screen the
  // open-water shortcuts between the central anchorage and either coast.
  draw({
    theme:'tide',title:text('珊瑚群港','The Coral Ports'),speaker:'tidelance',realms:[0],
    docks:[{x:28,y:2,z:0,kind:'ship'},{x:31,y:6,z:0,kind:'air'},{x:8,y:18,z:0,kind:'ship'}],
    sanctums:[{x:23,y:6,z:0,kind:'harvest'},{x:18,y:10,z:0,kind:'bastion'},{x:10,y:13,z:0,kind:'spring'}],
    w:35,h:23,mission:'villages',front:'trade',required:5,tradeGoal:[48,60],limit:23,enemyLimit:10,gold:[44,15],
    motif:text('七港商战','Race for the sea lanes'),
    goal:text('23 回合内控制七港中的五座，累计 48 点贸易额。若敌军先达 60 点，航路即被封锁。','Hold five of seven ports and earn 48 trade by round 23. If the enemy reaches 60 first, the blockade closes.'),
    story:text('暮影商船已占海心港和潮汐港，连集市都开张了。港主们要看货单才肯交出海图。运够四十八船，再请五位港主同时盖印。','Duskborn merchants already hold Heartwater and Tidemouth, and their market is open. The harbor masters will release the chart after forty-eight shipments and five seals on a single manifest.'),
    tip:text('每轮敌军行动后，每港送出一船，有港再有集市可多送一船。抢占敌港能同时打击对方收入。让海族从水上袭击栈桥，弓手上岸防空。','After each enemy turn, each port ships one cargo. A market ships one more if you hold a port. Take enemy ports to cut their income. Attack bridges from water and use archers to cover the sky.'),
      routes:text('浪尖巡骑从水上抢滩，避开敌方珊瑚弩手的射线。北线从①争②③，西援第 6 回合抵达。南线经⑦⑥包抄④。⑤有驻防，第 10 回合敌巡骑从白沙港背后登陆，留卫队守坡。',
      'Strike ashore with the Surf Rider outside enemy Reef Archer range. Contest ①②③ before western relief on turn 6. Sail via ⑦⑥ to flank ④. Port ⑤ is fortified. Leave a line unit on the hill against enemy Surf Riders landing behind Whitesand on turn 10.'),
    outro:text('五位港主交出海图。海图底部有一座倒画的山，山顶的入口在水下。','Five seals bought us a chart. It showed an upside-down mountain whose peak lay under the sea.'),
    recruits:['archer','priest','rider',...tide,...cloud],enemies:['tidelance','siren','archer','rider','coral','turtle'],
    home:[30,4],keep:[4,18],vets:[[32,5],[30,6]],siege:[9,15,'market'],
    allies:[['tidelance',27,4],['coral',28,5],['siren',28,3],['turtle',29,7],['falcon',28,4],['archer',31,7],['foamrider',27,6]],
    enemy:[['turtle',9,15],['siren',15,10],['rider',9,4],['tidelance',15,13],['infantry',11,5],['coral',12,16],['miner',11,14]],
    ambush:[[6,[['tidelance',7,5],['falcon',10,4],['archer',9,7]]],
      [10,[['siren',28,17],['foamrider',29,17],['rider',27,17]]],
      [14,[['turtle',14,12],['siren',15,12]]]],
    gates:[],fragments:[[21,5],[25,14],[18,8]],
    goods:[['cloak',22,5],['potion',28,14],['medal',16,5],['boots',29,9],['prism',20,14]],
    vault:['aurora',19,11],guards:[['tidelance',17,11],['reefbow',10,14]],
    villages:[[24,5],[17,4],[9,5],[17,11],[9,15],[23,16],[29,13]],
    deposits:[['wood',28,6],['stone',26,4],['wood',6,16],['stone',8,17],
      ['metal',17,5],['gem',23,15],['crystal',16,11],['gem',9,6],['metal',28,13]],
    wards:[ward('node',[9,6],'tidewyrm',{villages:3,capital:2,hp:95}),
      ward('fragment',[18,8],'stormrook',{promoted:1,attack:27,hp:95})],
    posts:[[24,5,0,'东帆港','Eastsail'],[17,4,0,'北灯港','Northlight'],[9,5,0,'盐船港','Saltfleet'],
      [17,11,0,'海心港','Heartwater'],[9,15,0,'潮汐港','Tidemouth'],[23,16,0,'珊瑚港','Coral Bay'],[29,13,0,'白沙港','Whitesand']],
    plan:[({fill,patch,line,road})=>{
      fill('w')
      patch('.',4,[30,4],[4,18])
      patch('.',3,[17,11],[9,15],[23,16],[29,13],[9,5])
      patch('.',2,[24,5],[17,4],[28,17])
      patch('.',1,[21,5],[14,4],[29,9],[19,15],[12,16],[18,8])
      patch('h',1,[8,6],[28,14],[18,11],[16,5],[10,14],[22,15],[26,4])
      patch('f',1,[22,5],[23,17],[29,6],[6,16],[16,10],[24,14])
      line('f',0,[27,17],[28,16],[29,15])
      road([30,4],[24,5],[17,4],[9,5])
      road([30,4],[29,13],[23,16],[17,11],[9,15],[4,18])
      road([17,11],[17,4])
      road([9,5],[9,15])
      road([29,13],[29,17],[23,16])
      patch('h',0,[19,11],[17,5],[16,5],[20,14],[21,5],[8,17],[26,4])
      patch('f',0,[12,4],[28,6],[25,14],[7,5])
    }]
  })


  // X. Start beneath the sea. The two ascending shafts are a genuine surface bypass.
  draw({
    theme:'violet',title:text('倒悬晶城','The Inverted City'),speaker:'miner',
    w:24,h:17,realms:[0,1],mission:'commander',limit:18,enemyLimit:9,gold:[33,15],motif:text('断供攻城','Break the supply line'),
    goal:text('18 回合内击败地下晶城统领。地表两座绞盘村为他输送护甲和援军。','Defeat the underground lord by round 18. Two surface winches supply his armor and reserves.'),
    story:text('我们脚下的矿道通往晶城，头顶却传来铁链声。地面的绞盘正把铁卫连同整箱铠甲送进城。','The rails run straight to the city. Overhead, chains rattle as surface crews lower armored guards by the dozen.'),
    tip:text('每座未夺取的绞盘村为敌方统领提供 20% 普攻减伤。占东村截断第 5、9 回合援军，占西村截断第 7、11 回合援军。','Each uncaptured winch reduces strikes against the enemy lord by 20%. Take east to stop waves on turns 5 and 9, west to stop turns 7 and 11.'),
    routes:text('翼狮骑兵抢东村，旷野弓骑隔两格策应接敌的友军。地下探路者捡勋章交给铭文师。先拆散西村戟卫的阵形，再攻绞盘。失守时绞盘会重新运转。',
      'Fly the rider east. Fire from two hexes back with the Range Rider at foes engaged by allies. Below, fetch the medal for the Runecaster. Isolate the western Crypt Sentinel before engaging. A lost winch restarts.'),
    outro:text('城主的石桌上摊着日蚀历。下一次黑日就在明晚，暮影要趁那一刻越过长墙。','An eclipse calendar lay open on the stone desk. Tomorrow evening, under a black sun, the Duskborn would cross the wall.'),
    recruits:['archer','mage','priest','rider',...forge,'tempest','sunwing'],enemies:['ironwall','runist','infantry','mage'],
    home:[20,13,1],keep:[4,4,1],vets:[[18,14,1],[21,11,1]],winches:true,
    allies:[['ironwall',16,12,1],['miner',18,11,1],['runist',17,12,1],['smith',19,10,1],['rider',18,12],['archer',17,11],['outrider',16,13]],
    enemy:[['miner',12,12,1],['runist',11,11,1],['mage',8,5,1],['ironwall',12,5,1],['archer',8,9,1],
      ['ironwall',7,4,1],['archer',8,6],['rider',13,5],['thornbow',9,8]],
    gates:[['cave',[19,11],[17,10]],['cave',[6,7],[11,6]]],
    fragments:[[12,9],[13,11,1],[10,7,1]],goods:[['cloak',15,11],['medal',16,11,1],['potion',12,6,1],['prism',8,8],['bell',16,7,1]],
    vault:['hourglass',9,9,1],guards:[['gravepike',9,7],['turtle',6,4,1],['runist',6,5,1],['ironwall',5,6,1]],
    posts:[[14,10,0,'东绞盘','East winch'],[8,7,0,'西绞盘','West winch'],[4,4,1,'晶城王座','Crystal throne']],
    villages:[[14,10],[8,7],[15,5,1],[10,12,1],[16,9,1]],
    ambush:[[5,[['ironwall',12,10,1],['archer',11,10,1]],null,0],[7,[['runist',8,4,1],['ironwall',8,3,1]],null,1],
      [9,[['miner',12,10,1],['runist',11,10,1]],null,0],[11,[['ironwall',8,4,1],['mage',8,3,1]],null,1]],
    deposits:[['wood',16,14,1],['stone',18,10,1],['wood',3,6,1],['stone',6,6,1],
      ['metal',13,12,1],['gem',11,7],['crystal',15,9],['metal',10,4,1]],
    wards:[ward('fragment',[10,7,1],'prismguard',{capital:2,buildings:3,hp:90})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('m');line('h',3,[6,7],[11,6],[17,11],[18,13]);line('.',2,[6,7],[10,10],[17,12],[19,11])
        patch('f',1,[15,11],[8,8],[13,5]);line('w',0,[12,3],[11,8],[10,12]);patch('m',0,[13,8],[12,7])
        road([6,7],[8,7],[11,7],[14,10],[19,11]);road([9,7],[10,10],[14,10])
      },
      ({strait,patch,line,road})=>{
        strait(1,[20,13],[17,10],[17,6],[12,5],[4,4]);strait(1,[20,13],[16,12],[10,12],[7,7],[4,4])
        strait(1,[7,7],[10,7],[12,5]);strait(1,[12,5],[12,12]);strait(1,[7,7],[9,9],[10,12])
        line('w',0,[14,3],[14,14]);line('w',0,[8,8],[13,8])
        road([20,13],[17,10],[15,5],[12,5],[4,4]);road([20,13],[16,12],[10,12],[7,7],[4,4])
        patch('h',0,[16,11],[15,11],[10,4],[8,9],[6,6],[12,6]);patch('f',1,[17,7],[10,10])
        patch('.',0,[3,6],[16,14],[18,10],[8,3]);road([12,5],[12,10])
      }
    ]
  })

  // XI. Three passes compete for the same reinforcements, income and
  // fortification stone. Muster checks happen before the new troops can act.
  draw({
    theme:'dusk',title:text('日落长墙','The Sunset Wall'),speaker:'ironwall',realms:[0],
    w:38,h:18,mission:'hold',front:'watch',limit:12,enemyLimit:13,gold:[42,21],
    fieldwork:'pyre',motif:text('烽火备薪','Fuel the watch'),
    goal:text('守住南门主堡 12 回合。第 4、7、10 回合开始时分别检查西、东、中哨，至少两哨须在各自期限持旗且备满 3 捆柴。','Defend Southgate for 12 rounds. West, east and center signal at the start of rounds 4, 7 and 10. Have your flag and 3 bundles ready at two of the three deadlines.'),
    story:text('日落前只有三次点火的机会。山后的援军认得烽烟，守军却认不得我们的脸。若少了两道信号，末班驳船就会在南门下游掉头。','There are three chances to light the beacons. Our reserves across the ridge can only see the smoke. If two signals fail, the last barges will turn back downstream of Southgate.'),
    tip:text('轮末每座己方哨村备柴 1 捆。有防御工事再加 1，英雄或回春铃持有者驻村再加 1。丢村清零。点火期限前，在该哨两格内从树林、山丘、桥或城墙打出克制普攻，伤害再加 25%。','Each friendly post stacks one bundle per round. Add one for fortifications and one for a hero or bell bearer on site. Capture clears the pile. Before its deadline, counter-class strikes from woods, hills, bridges or walls within two of a post deal +25% for your army.'),
    routes:text('西哨引来提灯卫士，东哨引来鹿背弓手。错过西哨就取南侧石料和木材加固东、中两哨。弓手守中门山脊，留法师打第 10 回合的风障近卫。敌军入堡即败。',
      'Signal west for a Lamplighter and east for a Stag Archer. If the west falls, use the quarry and mill to fortify east and center. Cover the pass with archers. Save a caster for the Wind Guard on turn 10. Lose Southgate and the wall falls.'),
    outro:text('长墙撑过了最后一线夕阳。日蚀开始时，黑曜王庭的两道影子同时指向了地下和天空。','The wall held until the last red sliver of sun. As the eclipse began, two shadows pointed from the Obsidian Court into the earth and sky.'),
    recruits:['infantry','archer','priest','mage','rider',...forge,...grove,'sunwing'],enemies:['rider','archer','ironwall','infantry','mage','stag'],
    home:[19,14],keep:[19,2],vets:[[17,15],[21,15]],siege:[30,3,'mill'],
    allies:[['rider',11,11],['stag',27,11],['archer',17,11],['ironwall',19,10],['runist',21,10],['priest',19,12],['groveblade',29,12]],
    enemy:[['infantry',11,2],['rider',8,3],['mage',17,4],['ironwall',20,5],['archer',25,4],['archer',28,4],['thornbow',11,3]],
    ambush:[[4,[['lamplancer',15,13],['archer',16,13]],0],[4,[['infantry',6,6],['mage',7,6],['rider',9,6]]],
      [7,[['briarbow',23,13],['groveblade',22,13]],1],[7,[['rider',32,6],['mage',30,6],['rider',28,6]]],
      [10,[['ironwall',17,12],['sunwing',21,12]],2],[10,[['ironwall',18,6],['mage',19,6],['archer',20,6],['windward',21,6]]]],
    gates:[],fragments:[[11,12],[19,11],[27,12]],
    goods:[['medal',10,10],['elixir',26,11],['potion',16,11],['prism',21,8],['bell',25,12]],
    vault:['aurora',19,9],guards:[['miner',30,3],['archer',31,3]],
    posts:[[8,9,0,'西哨 · 第4回合','West · R4'],[29,9,0,'东哨 · 第7回合','East · R7'],[19,8,0,'中哨 · 第10回合','Center · R10']],
    villages:[[8,9],[29,9],[19,8],[3,12],[34,13],[30,3]],
    deposits:[['wood',13,12],['stone',9,11],['wood',25,3],['stone',15,4],['wood',31,12],
      ['metal',18,10],['gem',27,10],['crystal',20,10],['stone',23,11],['metal',29,4]],
    wards:[ward('village',[3,12],'briarhart',{gold:30,wood:10,stone:10,hp:100}),
      ward('village',[34,13],'mistlynx',{promoted:1,villages:2,attack:26}),
      ward('fragment',[19,11],'sunscarab',{equipped:1,crystal:5,hp:100})],
    plan:[({patch,line,road})=>{
      line('h',2,[0,9],[37,8])
      line('m',0,[0,8],[37,8])
      line('w',0,[24,8],[37,8])
      line('m',0,[23,7],[27,7]);line('m',0,[31,7],[37,7])
      patch('.',1,[8,8],[19,8])
      patch('f',2,[5,12],[12,3],[26,3],[31,13],[15,15],[23,15])
      line('f',0,[8,10],[10,10],[11,11],[13,12])
      line('c',0,[4,10],[34,10])
      line('w',0,[0,15],[11,16],[26,16],[37,14])
      road([3,12],[8,9],[8,6],[19,2],[29,6],[29,9],[34,13])
      road([8,9],[11,11],[19,14],[27,11],[29,9])
      road([19,14],[19,8],[19,2]);road([29,6],[30,3])
      road([3,12],[3,17]);road([34,13],[34,17])
      patch('f',0,[7,9],[8,10],[9,10],[10,10],[11,10],[12,11],[13,12],[31,12],[25,3])
      patch('h',0,[18,10],[20,10],[17,9],[21,9],[27,10],[9,11],[23,11])
      patch('c',0,[8,8],[19,7],[18,9],[20,9])
    }]
  })

  // XII. Opposite seals, two return routes and the final keep inside a broken ring.
  draw({
    theme:'eclipse',title:text('黑日之心','Heart of the Eclipse'),speaker:'leader',
    w:40,h:26,realms:[0,1,2],mission:'eclipse',limit:27,enemyLimit:13,gold:[42,22],motif:text('双印策反','Turn the royal guard'),
    goal:text('27 回合内开启地底与天空双印，击败黑曜统领。保住主堡，失守即败。','Open both seals and defeat the Obsidian lord by round 27. Do not lose your keep.'),
    story:text('王庭的两枚倒印抽走了雾河，也把矿工和驯鹰人征去打仗。一个逃兵交来半面军旗。「他们认得旧军号。只要自己人站上印台，我们就把旗翻过来。」','The seals drained the Mist and pressed miners and falconers into service. A deserter brought us half a standard. “They know our old call. Put one of ours on the seal and we turn our colors.”'),
    tip:text('踏上印台即断援，解除统领 20% 普攻减伤。增援到达时若重甲或火晶石持有者驻守①，射手或影叶披风持有者驻守②，对应援军会在地表为我方作战。英雄能代守任一印。','Open a seal to cut its reinforcements and strip 20% strike resistance. To convert the wave instead, hold ① with armor or a prism bearer, ② with a bow or a cloak bearer. A hero works on either seal.'),
    routes:text('给探路者穿靴。①在第 5、11、17 回合召来铁卫，②在第 7、13、19 回合召来飞兵。留空蓝格。先拆王庭砦弩卫的防空阵，再让倒戈飞兵夹击。统领倒下后停援。',
      'Give the miner boots. ① calls armor on turns 5, 11 and 17. ② calls fliers on 7, 13 and 19. Keep blue hexes clear. Break the court Arbalist’s formation before flanking with defecting fliers. Waves stop when the lord falls.'),
    outro:text('雾河回到了自己的河床。翌日天亮，两盏引航灯隔河相望。渡口的船夫解开缆绳，说今天谁都不用再出示通行令了。','The Mist returned to its bed. At dawn the two ferry lamps faced one another once more. The ferryman untied the rope. No one would need a pass today.'),
    recruits:['infantry','archer','mage','priest','rider',...grove,...forge,...tide,...cloud],enemies:['mage','ironwall','rider','archer','tempest'],
    home:[4,14],keep:[34,12],vets:[[3,12],[3,16]],
    allies:[['rider',8,15],['tempest',7,17],['miner',6,11],['ironwall',7,10],['archer',8,13],['priest',5,12],['tidelance',9,14],['stag',7,13]],
    enemy:[['ironwall',18,12],['mage',21,12],['archer',23,14],['rider',25,8],['infantry',27,16],['sunwing',31,12],['miner',20,8,1],['falcon',20,17,2]],
    defendKeep:true,sealSupply:true,
    ambush:[[5,[['ironwall',14,11],['runist',15,12]],null,0],[7,[['gryphon',13,17],['falcon',14,17]],null,1],
      [9,[['rider',30,15],['tempest',29,9],['archer',30,16]]],
      [11,[['ironwall',14,11],['runist',15,12]],null,0],[13,[['gryphon',13,17],['tempest',14,17]],null,1],
      [17,[['ironwall',14,11],['mage',15,12]],null,0],[19,[['gryphon',13,17],['tempest',14,17]],null,1]],
    gates:[['cave',[8,8],[7,15]],['wind',[9,19],[7,9]],['cave',[29,7],[31,9]],['wind',[30,18],[30,15]],['rift',[23,12],[23,12]]],
    fragments:[[10,13],[13,9],[14,16]],goods:[['boots',7,9],['potion',13,11],['prism',14,9,1],['cloak',14,15,2],['purse',11,17],['bell',13,12]],
    vault:['crown',21,17,2],guards:[['runist',18,7,1],['ironwall',19,7,1],['gryphon',19,18,2],['tempest',21,18,2],['ironwall',32,12],['boltguard',33,10]],
    posts:[[19,7,1,'地心印','Deep seal'],[19,18,2,'天穹印','Sky seal'],[34,12,0,'黑曜王庭','Obsidian Court']],
    villages:[[11,8],[12,18],[23,13],[28,6],[29,20],[16,11,1],[16,14,2]],
    wards:[ward('village',[28,6],'mistlynx',{capital:3,villages:3,buildings:4,hp:90}),
      ward('fragment',[14,16,2],'lanternbee',{fragments:1,gem:6,crystal:5,hp:90})],
    plan:[
      ({line,patch,road})=>{
        patch('h',9,[23,12]);patch('m',7,[23,12]);patch('w',6,[23,12]);patch('.',3,[23,12])
        line('w',1,[17,0],[15,8],[16,18],[22,25])
        line('m',1,[32,3],[37,7],[39,16],[33,22])
        patch('f',3,[8,7],[8,19],[34,8],[33,18]);patch('h',1,[21,12],[6,13],[29,18])
        road([4,14],[11,8],[15,4],[24,3],[28,6],[34,12])
        road([4,14],[12,18],[18,22],[29,20],[34,12]);road([4,14],[13,11],[18,12],[23,13],[34,12])
        road([23,13],[25,8],[28,6]);road([23,13],[27,16],[29,20]);road([29,9],[31,11])
      },
      ({strait,patch,line,road})=>{
        strait(2,[7,15],[13,9],[19,7],[24,8],[31,9]);strait(1,[7,15],[16,17],[23,12],[31,9])
        strait(1,[16,17],[16,11],[19,7]);line('w',0,[12,13],[18,14],[21,10]);patch('h',2,[19,7],[31,9])
        road([7,15],[16,11],[19,7],[24,8],[31,9]);road([19,7],[23,12],[31,9])
      },
      ({strait,patch,road})=>{
        strait(1,[7,9],[14,16],[19,18],[24,17],[30,15]);strait(0,[7,9],[15,5],[21,6],[23,12],[30,15])
        strait(1,[16,14],[23,12],[19,18]);patch('f',2,[14,16],[24,17]);patch('h',2,[21,6],[19,18])
        road([7,9],[16,14],[19,18],[30,15]);road([21,6],[23,12],[19,18])
      }
    ]
  })

  // Difficulty never edits the authored map. Its terrain, scripted muster
  // turns, story flags and all coordinates are shared by all three versions.
  const variants=new WeakMap()
  // In-progress games made before the three new fronts finish with their
  // original objectives. No past enemy turns are retroactively scored.
  const priorFronts=new WeakMap()
  MV.priorFront=map=>{
    if(!priorFronts.has(map)){
      const copy={...map}
      delete copy.fieldwork
      if(map.fieldwork==='ice'){
        copy.goal=text(map.limit+' 回合内夺取三界灯村，连续守住两轮。','Hold all three lamps for two rounds by round '+map.limit+'.')
        copy.motif=text('三路夺灯','Three lamps')
      }else if(map.fieldwork==='duet'){
        copy.goal=text(map.limit+' 回合内同时驻守三座琴座，连续守住两轮。','Hold all three pedestals for two rounds by round '+map.limit+'.')
        copy.motif=text('风梯换防','Lift relief')
      }else{
        copy.goal=text('守住主堡 12 轮，第 4、7、10 轮开始分别检查西、东、中哨旗色，至少成功两次。','Defend the keep for 12 rounds. Hold two flags at their deadlines, west at 4, east at 7 and center at 10.')
        copy.motif=text('烽哨接力','Signal chain')
      }
      copy.tip=copy.routes
      priorFronts.set(map,copy)
    }
    return priorFronts.get(map)
  }
  MV.initFieldwork=(s,kind)=>{
    s.fieldwork=kind==='ice'?{kind,cracks:0}:kind==='duet'?{kind,discord:0,notes:0,last:0}:{kind,fuel:[0,0,0]}
  }
  const hardDeadlines=[9,8,11,9,12,15,8,10,19,15,12,22]
  const vanguard=[[],['infantry'],['ironwall'],['archer'],['siren'],['miner'],
    ['thornbow'],['falcon'],['tidelance','archer'],['runist','ironwall'],['infantry'],['ironwall','miner']]
  MV.difficultyOf=s=>s.config?MV.stageConfig(s.config,s.chapter).difficulty:s.difficulty??1
  MV.difficultyNames=T=>T(['轻松','标准','困难'],['Easy','Standard','Hard'])
  MV.classicMap=(base,i,difficulty=1)=>{
    if(difficulty===1)return base
    const sea=base?.mission==='tide'||base?.mission==='chronicle'
    const chapters=base?.bookId?MV.books[base.bookId].chapters:sea?MV.tideChapters:MV.chapters
    if(![0,2].includes(difficulty)||base!==chapters[i])throw Error('Invalid difficulty')
    if(!variants.has(base))variants.set(base,[])
    const rows=variants.get(base)
    if(rows[difficulty]&&rows[difficulty].economy===base.economy)return rows[difficulty]
    const easy=difficulty===0
    const limit=base.mission==='hold'?base.limit:easy?base.limit+Math.ceil(base.limit/4):sea?base.hardLimit:hardDeadlines[i]
    const goal=limit===base.limit?base.goal:text(base.goal.zh.replace(base.limit+' 回合',limit+' 回合'),
      base.goal.en.replace('round '+base.limit,'round '+limit))
    const [player,enemy]=base.gold
    const gold=easy?[player+(i<3?14:18),Math.max(0,enemy-7)]:
      [Math.max(14,player-(i<4||i===11?3:6)),enemy+(i===0||i===11?6:10)]
    const enemyLimit=Math.max(3,(base.enemyLimit??4)+(easy?-1:1))
    const elite=new Set(easy?[]:sea?base.elites??base.spawns.filter(u=>u.side&&!u.guard&&u.type!=='leader')
      .slice(0,i<1?0:i<8?1:2).map(u=>u.type):vanguard[i])
    const spawns=base.spawns.map(u=>{
      if(easy&&u.side&&u.type==='leader'&&u.branch){
        const {branch,...novice}=u
        return novice
      }
      if(!u.side||u.guard||!elite.delete(u.type))return u
      return {...u,branch:1}
    })
    return rows[difficulty]={...base,limit,gold,goal,enemyLimit,spawns}
  }
})()
