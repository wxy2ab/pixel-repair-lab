// Frozen chapter layouts for saved games from the second atlas and the optional portal tutorial.
// Flat-top hexes, odd columns half a cell lower. Coordinates are zero-based.
// . meadow, f woods, h hills, m peaks, w ford, r road, b bridge,
// v village, k keep, c recruitment cell.
;(() => {
  'use strict'
  const MV = {}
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
        zh: '让游侠进北村升旗，步兵沿路上桥。村里即使无人驻守，旗帜也会保留，直到敌军进入。',
        en: 'Send the ranger north to raise a flag and move the infantry onto the bridge. The flag stays until an enemy enters.',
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
        'hckcrrrrbrvf.h',
        'f...f..ww..fff',
        'ffff..wwf.hhfh',
        'hhhf.ww.hhmhhf',
      ],
      spawns: [
        ally('leader', 2, 6), ally('infantry', 4, 6),
        ally('archer', 3, 4), ally('priest', 3, 6),
        foe('leader', 12, 3), foe('infantry', 9, 6), foe('archer', 10, 2),
      ],
      veterans: [],
    }
  opening.layers=[
    {w:14,h:10,z:0,tiles:opening.tiles,spawns:opening.spawns},
    { w:14,h:10,z:1, tiles:[
      'mmmmmmmf..mmmm',
      'mmmmmmf...hmmm',
      'mmmmm..rrrhwmm',
      'm..f.w.rrhr.hm',
      '...rrrr.r.r.hm',
      '..rrh...r.rwhm',
      '.w.rwhw.m.rr.f',
      'mm.wr.frrrrrh.',
      'mmmhrrr.f.hwh.',
      'mmm.fh.wmm.wfm'
    ], spawns:[{"side":1,"type":"miner","x":8,"y":5,"z":1,"guard":true}] },
    { w:14,h:10,z:2, tiles:[
      'm.h.mhhhmmmmmm',
      'f.hw.rrrm.mmmm',
      '.frrrm.rh...mm',
      '.fr..wh.rrf.mm',
      'mmr..h.w.rw.mm',
      'm.rr.rrr.r..mm',
      'm..rrffwrr..mm',
      'm.wf.wff.wf.mm',
      'mm..wmmm..wmmm',
      'mmmmmmmmmmmmmm'
    ], spawns:[{"side":1,"type":"falcon","x":8,"y":6,"z":2,"guard":true}] },
  ]
  opening.spawns=opening.layers.flatMap(l=>l.spawns)
  opening.portals=[{"kind":"cave","a":{"x":2,"y":4,"z":0},"b":{"x":2,"y":5,"z":1}},{"kind":"wind","a":{"x":5,"y":7,"z":0},"b":{"x":3,"y":6,"z":2}},{"kind":"rift","a":{"x":10,"y":4,"z":1},"b":{"x":9,"y":3,"z":2}}]
  opening.loot=[{"x":5,"y":5,"z":0,"item":"fragment"},{"x":2,"y":7,"z":0,"item":"potion"},{"x":6,"y":2,"z":0,"item":"boots"},{"x":9,"y":7,"z":0,"item":"purse"},{"x":5,"y":4,"z":1,"item":"fragment"},{"x":8,"y":2,"z":1,"item":"cloak"},{"x":6,"y":5,"z":2,"item":"fragment"},{"x":9,"y":6,"z":2,"item":"prism"}]
  opening.treasure={"x":6,"y":4,"z":0,"item":"crown"}

  // The first crossing is also the tutorial. Keep its camera, opening moves
  // and site indices intact across editions.
  opening.theme='dawn'
  opening.motif=text('双桥教学','Twin bridges')
  opening.routes=text('北村适合游侠先行。南桥只能并排一队，用领主振奋后方射手，隔河掩护步兵。',
    'Send the ranger north. Rally a second archer to cover the infantry on the narrow southern bridge.')
  opening.landmarks=[]
  opening.wards=[]
  for(const l of opening.layers)l.theme=opening.theme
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
  function draw({home,keep,allies,enemy,posts=[],guards,vets,villages,plan,gates,fragments,goods,vault,ambush=[],...m}){
    const {w,h}=m
    const fields=plan.map((paint,z)=>canvas(w,h,z,paint))
    const land=p=>fields[p.z][p.y][p.x]
    const put=(p,t)=>{fields[p.z][p.y][p.x]=t}
    m.portals=gates.map(gate)
    m.loot=[...fragments.map((p,z)=>({...point(p,z),item:'fragment'})),...goods.map(item)]
    m.treasure=item(vault)
    m.landmarks=posts.map(([x,y,z,zh,en])=>({x,y,z,name:text(zh,en)}))
    if(m.mission==='beacons')m.beacons=m.landmarks.map(({x,y,z})=>({x,y,z}))
    m.veterans=vets.map(coord)
    m.waves=ambush.map(([round,group,requires])=>({
      round,spawns:group.map(p=>unit(requires===undefined?1:0,p)),...(requires===undefined?{}:{requires})
    }))
    const stages=[unit(0,['leader',...home]),...allies.map(p=>unit(0,p)),unit(1,['leader',...keep]),...enemy.map(p=>unit(1,p)),
      ...guards.map(p=>({...unit(1,p),guard:true}))]
    for(const p of [...m.loot,m.treasure,...m.portals.flatMap(g=>[g.a,g.b]),...m.landmarks,...m.veterans,...stages,...m.waves.flatMap(w=>w.spawns)]){
      if(!land(p))throw Error(m.theme+' outside map '+JSON.stringify(p))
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
    MV.chapters.push(m)
  }

  // II. A defensive crescent with two ways around the old hollow tree.
  draw({
    theme:'moonwood',title:text('月影森林','Moonshade Forest'),speaker:'priest',
    w:20,h:14,mission:'hold',limit:8,enemyLimit:8,gold:[27,14],
    motif:text('林间伏击','Forest ambush'),
    goal:text('守住月林主堡 8 回合。敌军一旦入堡，村民就会被截断。','Keep enemies out of Moonshade Keep for eight rounds.'),
    story:text('月光照不透树冠。我们把村民的马车拴成一列，从西侧树洞送出去。第八声钟响，最后一辆车才能过桥。',
      'We tied the wagons together in the dark and sent them through the hollow tree. The last wagon will reach the bridge at the eighth bell.'),
    tip:text('第 6 回合北林和南溪会出现援敌。提前占住叹号格可封锁对应来路。','Reinforcements enter by the northern trees and southern stream on round 6. Block their marked hexes beforehand.'),
    routes:text('守西侧双岔口，在林中架起弓线。也可派翼狮飞过溪谷，提前堵住伏兵。','Hold the two western forks with archers in cover. A griffin can cross the ravine and stop an ambush.'),
    outro:text('最后一辆车没有载人。树皮下藏着一封没寄出的信，封蜡里嵌着赤砂。','The last wagon carried no passengers. Beneath a sheet of bark lay an unsent letter with red sand in its seal.'),
    recruits:['infantry','archer','priest','rider',...grove,'ironwall','runist'],enemies:['infantry','archer','priest','rider'],
    home:[3,7],keep:[17,7],vets:[[5,6],[2,8]],
    allies:[['infantry',6,8],['archer',5,7],['priest',4,6],['rider',6,4]],
    enemy:[['infantry',11,8],['thornbow',12,8],['rider',12,2],['infantry',14,3],['priest',14,8]],
    ambush:[[6,[['archer',8,1],['infantry',8,11],['groveblade',9,10]]]],
    gates:[['cave',[4,5],[3,9]],['wind',[5,9],[4,8]],['rift',[13,3],[14,4]]],
    fragments:[[4,4],[6,7],[10,10]],goods:[['boots',7,4],['potion',3,9],['bell',10,3,1],['prism',16,6,2]],
    vault:['phoenix',12,5,1],guards:[['groveblade',11,4,1],['falcon',15,5,2]],
    villages:[[6,3],[11,2],[10,9]],
    wards:[ward('village',[11,2],'briarhart',{villages:1,wood:8,gold:16,hp:100})],
    posts:[[8,1,0,'北林伏兵','Northern ambush'],[8,11,0,'南溪伏兵','Stream ambush']],
    plan:[
      ({fill,line,patch,road})=>{
        fill('f')
        line('h',1,[8,6],[11,4],[15,6]);patch('m',1,[10,5],[1,1],[18,1])
        patch('m',0,[0,0])
        line('w',0,[0,10],[5,11],[8,10],[12,11],[15,13])
        patch('.',1,[3,7],[6,4],[14,3],[12,9],[17,7],[8,11])
        road([3,7],[6,3],[11,2],[14,3],[17,7],[10,9],[6,8],[3,7])
      },
      ({strait,road,patch})=>{
        strait(1,[3,9],[6,7],[6,3],[13,3],[12,5]);strait(1,[6,7],[11,9],[15,8],[13,3])
        patch('f',1,[5,5],[12,4]);road([3,9],[6,7],[6,3],[13,3])
      },
      ({strait,patch,road})=>{
        strait(1,[4,8],[8,4],[14,4],[16,6],[10,10],[4,8])
        patch('h',1,[8,4],[15,6]);patch('f',1,[11,10]);road([4,8],[8,4],[14,4])
      }
    ]
  })

  // III. Two narrow ledges overlook the canyon. The mine bypasses its north wall.
  draw({
    theme:'ochre',title:text('赤砂断崖','Redglass Canyon'),speaker:'runist',
    w:30,h:18,mission:'commander',limit:22,enemyLimit:7,gold:[42,18],
    motif:text('峡谷围城','Canyon siege'),
    goal:text('22 回合内击败东部城台的暗影统领。','Defeat the commander on the eastern plateau by round 22.'),
    story:text('那封信是我弟弟写的。他说河水被人引走了，取水令锁在赤砂堡。看对面崖壁上露出的旧矿轨，矿车当年能直通堡后。',
      'My brother wrote that letter. Someone diverted the river, and the water orders lie in Redglass Fort. Those mine rails used to run behind its walls.'),
    tip:text('险峰遮挡远射。争夺崖顶高地，或从西井进入地下，走东井绕过正面守军。','Peaks break sight lines. Take the high ledge or travel from the west mine to the east shaft behind the line.'),
    routes:text('北线沿高坡迂回，南线有两座村庄补给。两条矿道在地下相通。','The northern ridge has cover. The southern road has two villages. The two mine shafts connect underground.'),
    outro:text('水令背面写着三个驿站的名字。红印还没干，运河的闸门就要落下。','Three posthouses were listed on the back of the order. The ink was still wet. The locks would close soon.'),
    recruits:['infantry','archer','mage','priest','rider',...forge,'stag'],enemies:['infantry','archer','miner','mage'],
    home:[3,9],keep:[26,6],vets:[[2,7],[5,10]],
    allies:[['ironwall',6,9],['archer',5,8],['miner',4,11],['priest',3,7],['runist',6,11]],
    enemy:[['ironwall',16,5],['archer',17,4],['infantry',19,13],['mage',21,12],['miner',23,6]],
    gates:[['cave',[5,6],[4,10]],['cave',[22,3],[23,4]],['wind',[11,14],[7,12]],['rift',[17,13],[19,4]]],
    fragments:[[13,5],[12,8],[15,9]],goods:[['medal',9,5],['boots',10,13],['potion',21,11],['cloak',17,5,1],['bell',22,7,2]],
    vault:['hourglass',23,12],guards:[['miner',18,6,1],['tempest',21,7,2]],
    villages:[[9,12],[19,14],[12,4],[23,7]],
    wards:[ward('node',[15,7,1],'slagboar',{stone:9,metal:4,gold:20,hp:95}),
      ward('fragment',[15,9,2],'stormrook',{promoted:1,attack:25,hp:90})],
    posts:[[5,6,0,'西井','West shaft'],[22,3,0,'东井','East shaft'],[26,6,0,'赤砂堡','Redglass Fort']],
    plan:[
      ({fill,patch,line,road})=>{
        fill('h');line('.',2,[1,9],[7,10],[9,13],[21,14],[28,9])
        line('m',1,[9,8],[14,6],[18,8],[19,10]);line('m',1,[9,0],[15,2],[21,0])
        line('m',0,[12,0],[16,0]);line('m',0,[15,17],[17,17])
        line('m',1,[11,17],[18,16]);line('w',0,[14,0],[15,4],[11,9],[15,13],[16,17])
        patch('f',1,[7,12],[19,13],[22,6]);patch('.',1,[24,5],[13,4])
        road([3,9],[7,6],[12,4],[17,4],[23,7],[26,6])
        road([3,9],[9,12],[13,14],[19,14],[23,12],[26,6])
      },
      ({strait,patch,road,line})=>{
        strait(1,[4,10],[12,8],[17,5],[23,4]);strait(1,[12,8],[17,13],[21,10],[17,5])
        line('w',0,[11,10],[16,12],[19,11]);patch('h',1,[10,7],[19,5])
        road([4,10],[12,8],[17,5],[23,4])
      },
      ({strait,patch,road})=>{
        strait(0,[7,12],[15,9],[19,4],[22,7],[15,9])
        patch('.',2,[7,12],[15,9],[22,7]);patch('h',1,[15,8],[22,8]);patch('f',1,[7,11])
        road([7,12],[15,9],[19,4])
      }
    ]
  })

  // IV. A winding relay through the orchards. A travelling seal belongs to a unit.
  draw({
    theme:'autumn',title:text('枫叶急递','The Amber Dispatch'),speaker:'stag',
    w:31,h:17,mission:'courier',limit:16,enemyLimit:6,gold:[30,8],
    motif:text('单骑护送','Courier run'),
    goal:text('16 回合内由同一队依次到达 1、2、3 号驿站。','Visit posts 1, 2 and 3 in order with one courier by round 16.'),
    story:text('东岸只认盖齐三枚邮戳的开闸令。驿丞还记得每一匹鹿的步子，半路换人，追兵一眼就能认出来。','The east lock needs three postmarks. The postmasters know each stag by its stride. Change couriers and the patrols will see through us.'),
    tip:text('首位停在 1 号驿站的友军接信。信使阵亡须回 1 号重领。用其他部队提前清空终点。','The first ally to stop at post 1 takes the letter. If lost, collect another at post 1. Clear the destination with an escort.'),
    routes:text('枫林马道绕过山脊。南侧风梯在空中相距很近，可跨过两处断桥。','Use the woodland track over the ridge. Two southern lifts are close together in the sky and bypass the broken bridges.'),
    outro:text('第三枚邮戳刚落下，运河准时开闸。一艘冰封的小艇逆水而来，舱中放着三盏灯。','The third stamp released the lock. A skiff crusted with ice drifted upstream carrying three lanterns.'),
    recruits:['infantry','archer','rider',...grove,'sunwing'],enemies:['groveblade','archer','infantry'],
    home:[3,12],keep:[26,3],vets:[[4,10],[2,10]],
    allies:[['stag',6,11],['groveblade',6,12],['thornbow',5,10],['dryad',5,13]],
    enemy:[['miner',14,6],['infantry',22,10],['archer',24,10],['rider',22,5]],
    ambush:[[6,[['groveblade',20,13],['archer',21,14]]]],
    gates:[['wind',[15,7],[10,8]],['wind',[25,13],[16,10]],['cave',[9,10],[5,9]],['rift',[22,10],[21,6]]],
    fragments:[[11,5],[14,5],[21,8]],goods:[['medal',8,12],['potion',17,6],['prism',21,9,1],['cloak',12,11,2]],
    vault:['phoenix',9,5,2],guards:[['runist',20,8,1],['falcon',10,6,2]],
    posts:[[8,9,0,'枫林驿 · 取信','Maple Post · Collect'],[15,4,0,'高坡驿 · 盖印','Hill Post · Stamp'],[28,12,0,'东闸 · 送达','East lock · Deliver']],
    villages:[[7,7],[16,9],[25,8],[11,13]],
    wards:[ward('village',[11,13],'mistlynx',{attack:24,villages:1,hp:100}),
      ward('node',[17,8],'slagboar',{capital:2,buildings:2,stone:8})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('f');line('h',1,[9,0],[12,8],[17,10],[20,16]);line('m',1,[12,8],[15,11],[18,14])
        line('.',1,[3,12],[7,7],[15,4],[22,7],[28,12])
        line('w',0,[1,4],[9,4],[11,8],[16,7],[20,11],[30,8])
        line('w',0,[19,0],[20,5],[20,12],[24,16])
        patch('h',1,[6,2],[25,15]);patch('.',1,[26,3],[11,13],[23,10])
        road([3,12],[8,9],[7,7],[11,5],[15,4],[20,6],[25,8],[28,12])
        road([7,7],[11,13],[16,9],[20,6],[26,3])
      },
      ({strait,patch,road})=>{
        strait(1,[5,9],[9,5],[14,5],[20,8],[22,10]);strait(0,[9,5],[9,12],[18,12],[20,8])
        patch('f',2,[14,5],[21,9]);patch('h',1,[9,11]);road([5,9],[9,5],[14,5],[20,8],[22,10])
      },
      ({strait,patch,road})=>{
        strait(1,[9,5],[10,8],[12,11],[16,10],[21,8],[21,6]);strait(0,[9,5],[15,3],[21,6])
        patch('f',1,[12,10],[15,3]);road([10,8],[16,10],[21,8])
      }
    ]
  })

  // V. A lake whose three beacons can be approached from either end of the rift.
  draw({
    theme:'frost',title:text('冻湖三灯','The Glass Lake'),speaker:'coral',
    w:26,h:23,mission:'beacons',limit:21,enemyLimit:6,gold:[44,10],
    motif:text('三界分兵','Three fronts'),
    goal:text('21 回合内夺取三界各一座灯村，守到敌方回合结束。','Hold the three beacon villages through an enemy turn by round 21.'),
    story:text('三盏灯是同一束火的倒影。湖底冰裂后，守灯人躲进了不同的世界。只要有一面灯旗易手，冰层就会重新合拢。',
      'Three lanterns reflect one flame. When the lake split, the keepers fled to separate worlds. Lose even one flag and the ice will close again.'),
    tip:text('灯村有金星标识。夺村后可以离开，但敌军踏入就会夺回。','Stars mark the beacons. Leave a captured village if needed, but an enemy can reclaim it.'),
    routes:text('海族渡湖争北灯。西侧矿道通往地底，东南风梯直上天空。中间的裂隙可互援。','Send Tidekin over the lake. Use the western tunnel and southeastern lift for the other lights. Reinforce through the rift.'),
    outro:text('三盏灯映出水下的黑烟。那不是乌云，是沉在湖底的旧铸炉还在喘息。','The lights revealed black smoke beneath the water. The drowned foundry was still breathing.'),
    recruits:['archer','mage','rider','ironwall',...tide,...cloud],enemies:['tidelance','infantry','falcon','archer'],
    home:[12,19],keep:[19,3],vets:[[10,20],[14,19]],
    allies:[['tidelance',12,16],['coral',11,17],['gryphon',15,17],['ironwall',9,18],['sunwing',14,16],['archer',10,17],['turtle',15,18],['falcon',18,17]],
    enemy:[['turtle',15,6],['siren',16,5],['infantry',7,5],['archer',21,6]],
    gates:[['cave',[7,17],[6,17]],['wind',[17,17],[20,16]],['rift',[13,7],[12,7]]],
    fragments:[[5,10],[13,13],[17,10]],goods:[['prism',16,18],['elixir',19,12],['bell',15,7,1],['boots',8,9,2]],
    vault:['aurora',12,11],guards:[['smith',14,8,1],['tempest',9,8,2]],
    posts:[[12,5,0,'湖心灯','Ice lantern'],[9,9,1,'石英灯','Quartz lantern'],[16,6,2,'星帆灯','Sail lantern']],
    villages:[[12,5],[9,9,1],[16,6,2],[6,14],[21,11]],
    wards:[ward('village',[21,11],'tidewyrm',{villages:2,capital:2,hp:90}),
      ward('fragment',[13,13,1],'glowmoth',{fragments:1,gem:4,crystal:3,hp:100})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('h');patch('w',8,[12,11]);patch('w',5,[16,11]);patch('.',2,[12,11],[12,5])
        line('.',1,[12,19],[6,14],[5,9],[8,5],[12,5],[19,3],[21,11],[17,17],[12,19])
        patch('f',2,[4,7],[4,17],[20,16],[22,4]);patch('m',1,[1,4],[7,1],[24,14],[2,20])
        patch('.',2,[13,17])
        road([12,19],[6,14],[5,9],[8,5],[12,5],[19,3],[21,11],[17,17],[12,19])
        road([12,5],[12,11])
      },
      ({strait,patch,road})=>{
        strait(1,[6,17],[6,10],[9,9],[13,7],[15,7],[18,13],[13,13],[6,17])
        strait(0,[9,9],[13,13]);patch('h',2,[13,7],[13,13]);patch('w',1,[6,13])
        road([6,17],[13,13],[9,9],[13,7])
      },
      ({strait,patch,line,road})=>{
        strait(1,[20,16],[17,10],[16,6],[12,7],[8,9],[12,14],[20,16])
        patch('f',2,[8,9],[15,6]);line('h',1,[17,10],[20,16]);road([20,16],[17,10],[16,6],[12,7])
      }
    ]
  })

  // VI. A compact economy race in the caldera. Ladders lead to the ore shelf.
  draw({
    theme:'ember',title:text('余烬铸城','Emberworks'),speaker:'smith',
    w:24,h:17,mission:'foundry',limit:18,enemyLimit:7,gold:[48,11],
    motif:text('战时重建','Wartime industry'),
    goal:text('18 回合内主城升到三级，控制至少三座建筑和两座矿村。','Reach capital level III and hold at least three buildings and two mining villages by round 18.'),
    story:text('铸炉的风箱还好好的，断的是输水管。要让整片河谷的水泵一起转，我们得在火山口建起一座能供养三个工坊的城。','The bellows still work. The pipes are broken. To run all the valley pumps at once we need a town that can supply three workshops.'),
    tip:text('资源够就能连续施工。先建伐木工坊和采石场，再升级主城，三条路线均可。矿村须同时掌握两座。','Build a sawmill and quarry, then upgrade the capital on any path. You can build repeatedly as funds allow. Hold two mines at once.'),
    routes:text('主堡在火山口西缘，沿北道和南道分取矿村。缺金属时进矿道，或在城建中交易。','Split along the north and south rims to claim the villages. Use the mine tunnel or trade for metal.'),
    outro:text('第一股水冲开了灰渣。泵轴上缠着一束芦苇，泥里藏着五枚铜舌。','The first surge washed out the ash. Tangled around the pump shaft were reeds and five bronze bell tongues.'),
    recruits:['infantry','archer','mage','priest',...forge,'gryphon'],enemies:['miner','ironwall','runist','archer'],
    home:[4,8],keep:[20,8],vets:[[2,7],[2,9]],
    allies:[['miner',6,6],['smith',5,10],['ironwall',7,8],['runist',6,10],['rider',4,5]],
    enemy:[['ironwall',16,6],['miner',15,11],['archer',18,10],['rider',17,4]],
    ambush:[[7,[['runist',11,2],['infantry',11,14]]]],
    gates:[['cave',[7,9],[7,12]],['wind',[6,4],[5,10]],['rift',[18,5],[18,6]],['cave',[16,10],[17,11]]],
    fragments:[[9,12],[9,5],[12,5]],goods:[['purse',8,7],['potion',12,3],['prism',16,5,1],['elixir',15,11,2]],
    vault:['crown',12,9,1],guards:[['runist',13,9,1],['gryphon',14,10,2]],
    posts:[[9,4,0,'北矿村','North mine'],[9,13,0,'南矿村','South mine'],[17,8,0,'旧坑村','Old pit']],
    villages:[[9,4],[9,13],[17,8]],
    wards:[ward('node',[15,9],'slagboar',{capital:2,buildings:3,hp:90}),
      ward('node',[10,8,2],'stormrook',{wood:10,metal:5,gold:22}),
      ward('fragment',[9,5,1],'glowmoth',{capital:3,gem:4,hp:95})],
    plan:[
      ({fill,patch,line,road})=>{
        fill('h');patch('m',4,[12,8]);patch('m',2,[1,1],[22,15])
        line('.',1,[4,8],[9,4],[14,3],[20,8],[14,13],[9,13],[4,8])
        patch('f',1,[4,4],[5,12],[19,5]);patch('.',1,[17,8])
        road([4,8],[9,4],[14,3],[20,8],[14,13],[9,13],[4,8]);road([17,8],[20,8])
      },
      ({strait,patch,line,road})=>{
        strait(2,[7,12],[9,5],[17,5],[17,11],[7,12]);patch('w',3,[12,8]);patch('.',1,[12,9])
        line('h',0,[11,10],[7,12]);road([7,12],[9,5],[18,5],[17,11],[12,9])
      },
      ({strait,patch,road})=>{
        strait(0,[5,10],[12,5],[18,6],[15,11],[5,10]);patch('.',2,[5,10],[15,11],[12,5]);patch('h',1,[14,11])
        road([5,10],[12,5],[18,6])
      }
    ]
  })


  // VII. Bell states are shared across the five islands. There are two short solutions.
  draw({
    theme:'marsh',title:text('五铃苇泽','Five Bells Fen'),speaker:'dryad',
    w:32,h:20,mission:'cipher',limit:17,enemyLimit:6,gold:[35,8],motif:text('连锁解谜','Linked bells'),
    goal:text('17 回合内让五盏铃灯全部亮起。停在铃台上会翻转本灯及相邻编号的灯。','Light all five bells by round 17. Stop at a bell to flip it and its immediate neighbors by number.'),
    story:text('我们把五枚铜舌装回汊河里的钟。第二座和第四座已经发亮。水面传声，敲响一座，前后一座也会跟着变调。',
      'We returned the tongues to the five bells. The second and fourth are already alight. A note carries across water to the bells just before and after it.'),
    tip:text('只在停下时响铃，途经不触发。再次踏入可以反转。点战局查看灯色和编号。','Passing through is safe. Leave and return to reverse a change. Open the field report to inspect all five lights.'),
    routes:text('第一、三、四铃在沼泽。第二铃沉入地底，第五铃挂在云上。地底和天空之间有裂隙。','Bells 1, 3 and 4 stand in the fen. Bell 2 sank underground. Bell 5 hangs in the sky. A rift connects the two.'),
    outro:text('最后一盏亮了。水面忽然静下来，一架失踪百年的风梯从苇丛中升起。','The last light steadied the water. A wind lift missing for a century rose from the reeds.'),
    recruits:['archer','priest','stag','falcon',...tide],enemies:['infantry','groveblade','archer'],
    home:[3,10],keep:[28,9],vets:[[2,8],[4,12]],
    allies:[['tidelance',6,10],['turtle',5,9],['siren',5,12],['stag',7,8],['falcon',6,7]],
    enemy:[['infantry',23,10],['thornbow',22,8],['groveblade',25,14]],
    gates:[['cave',[10,14],[7,13]],['cave',[24,12],[24,10]],['wind',[6,5],[8,7]],['rift',[17,5],[21,12]]],
    fragments:[[13,9],[12,6],[16,14]],goods:[['boots',5,6],['elixir',17,12],['purse',24,14],['bell',20,10,1],['medal',15,5,2]],
    vault:['phoenix',18,4],guards:[['miner',19,10,1],['sunwing',16,5,2]],
    posts:[[9,4,0,'苇铃','Reed'],[12,6,1,'鹤铃','Crane'],[16,16,0,'泥铃','Clay'],[19,8,0,'舟铃','Ferry'],[20,11,2,'雨铃','Rain']],
    villages:[[6,13],[12,6],[20,13],[25,6]],
    wards:[ward('village',[25,6],'briarhart',{villages:2,wood:10,gem:4}),
      ward('fragment',[16,14,2],'tidewyrm',{equipped:1,attack:26,fragments:1})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('w')
        line('f',2,[0,6],[3,10],[6,13],[3,18]);line('f',2,[27,0],[28,9],[25,15],[30,18])
        line('.',1,[6,5],[12,6],[13,9],[12,12]);line('f',1,[14,17],[20,13],[19,8],[23,4])
        patch('.',2,[3,10],[9,4],[12,12],[16,16],[19,8],[23,4],[28,9],[24,13])
        patch('h',1,[14,4],[25,9],[15,13])
        road([3,10],[6,13],[12,12],[16,16],[20,13],[24,12],[28,9])
        road([3,10],[9,4],[12,6],[13,9],[19,8],[23,4],[25,6],[28,9]);road([19,8],[18,4])
      },
      ({strait,line,patch,road})=>{
        strait(1,[7,13],[11,10],[12,6],[17,5],[19,10],[24,10])
        strait(1,[11,10],[15,14],[19,10]);line('f',1,[11,10],[12,6],[17,5]);patch('w',1,[19,8])
        road([7,13],[11,10],[15,14],[19,10],[24,10])
      },
      ({strait,patch,road})=>{
        strait(0,[8,7],[15,5],[21,12],[16,14],[8,7]);strait(0,[15,5],[16,14])
        patch('.',2,[8,7],[15,5],[16,14],[21,12]);patch('f',1,[15,4],[8,7],[16,14]);road([8,7],[15,5],[21,12])
      }
    ]
  })

  // VIII. A compact three-arm sky instrument, designed for simultaneous occupation.
  draw({
    theme:'zephyr',title:text('悬空琴庭','Skyharp Court'),speaker:'sunwing',
    w:18,h:18,mission:'chord',limit:13,enemyLimit:5,gold:[33,8],motif:text('三人合奏','Three-part chord'),
    goal:text('13 回合内同时驻守天空三座琴座，连续守过两个敌方回合。','Hold all three sky pedestals through two successive enemy turns by round 13.'),
    story:text('风梯把整座营地托到了云上。古琴少了三根弦，只有撑住三处支柱，才听得见琴庭下面那片海。',
      'The lift carried our camp into the clouds. Three strings were missing from the court harp. Hold its pillars together to hear the sea below.'),
    tip:text('必须有部队站在格内，离开会松弦。空隙无法飞越。保住至少三队，或让领主回堡招募。','An empty pad loses tension. No unit crosses the void. Protect three troops or recruit more at the keep.'),
    routes:text('中岛连接所有琴座。左右两翼先就位，最后从中岛向北突进。地表风梯也可绕至北端。','The center links all three pedestals. Set the flanks, then push north. Surface lifts offer a detour to the upper rim.'),
    outro:text('琴声震落一层白盐。海面亮起航线，每一道波纹都指向破碎的群岛。','A chord shook loose white salt. The sea lit up with sailing routes, each pointing towards the broken islands.'),
    recruits:['archer','priest',...cloud,'ironwall'],enemies:['falcon','archer','infantry'],
    home:[8,15,2],keep:[14,3,2],vets:[[6,15,2],[10,15,2]],
    allies:[['falcon',6,13,2],['gryphon',10,13,2],['sunwing',9,12,2],['tempest',8,11,2],['infantry',7,13,2],['ironwall',9,10,2],['archer',7,11,2]],
    enemy:[['archer',10,6,2],['falcon',12,9,2],['infantry',7,7,2]],
    ambush:[[3,[['falcon',4,7,2],['tempest',13,8,2]]],[6,[['archer',10,4,2]]]],
    gates:[['wind',[4,11],[5,12]],['wind',[10,6],[6,4]],['cave',[12,12],[11,12]],['rift',[6,6],[12,12]]],
    fragments:[[9,8],[10,5],[8,9]],goods:[['prism',5,6],['medal',11,10,1],['potion',9,13,2],['elixir',5,8,2]],
    vault:['hourglass',3,11,1],guards:[['runist',11,9,1],['sunwing',4,8,2]],
    posts:[[3,9,2,'低音座','Bass'],[8,4,2,'主音座','Melody'],[14,10,2,'高音座','Treble']],
    villages:[[5,10],[13,8],[5,11,2],[12,8,2]],
    wards:[ward('village',[13,8],'briarhart',{villages:1,promoted:1,hp:95}),
      ward('fragment',[10,5,1],'mistlynx',{equipped:1,hp:100,gold:25})],
    plan:[
      ({fill,patch,line,road})=>{
        fill('w');line('.',2,[4,11],[5,6],[10,6],[13,8],[12,12],[4,11]);patch('f',1,[6,7],[12,11])
        road([4,11],[5,10],[5,6],[10,6],[13,8],[12,12],[4,11])
      },
      ({strait,patch,road})=>{
        strait(1,[3,11],[6,6],[10,5],[11,12],[3,11]);patch('w',1,[7,9]);patch('h',1,[10,5],[11,10]);road([6,6],[10,5],[11,12])
      },
      ({strait,patch,road})=>{
        strait(0,[3,9],[8,9],[14,10]);strait(0,[8,15],[8,4],[14,3],[14,10],[8,15],[3,9],[8,4])
        patch('.',2,[8,15],[3,9],[8,9],[14,10],[8,4],[14,3])
        patch('h',1,[3,9],[8,4],[14,10]);patch('f',1,[9,9],[12,3])
        road([8,15],[8,9],[8,4],[14,3]);road([3,9],[8,9],[14,10])
      }
    ]
  })

  // IX. An archipelago, with the player starting in the northeast.
  draw({
    theme:'tide',title:text('珊瑚群港','The Coral Ports'),speaker:'tidelance',
    w:35,h:23,mission:'villages',required:5,limit:23,enemyLimit:9,gold:[46,19],motif:text('群岛争夺','Island race'),
    goal:text('23 回合内控制七港中的五座，守到敌方回合结束。','Hold five of seven ports through an enemy turn by round 23.'),
    story:text('港主们互不信任。五家肯在潮契上签字，剩下两家才会放行。我们的船从东北靠岸，西南的暮影船队已经先到了。',
      'Five harbor seals will bind all seven ports to a truce. We land in the northeast. The Duskborn fleet has already entered from the southwest.'),
    tip:text('深水中海族能停留作战。只会飞渡的兵种必须留足落地的移动点，重甲部队沿栈桥推进。','Tidekin can hold deep water. Fliers that cannot hover need landing points. Send armored troops along the piers.'),
    routes:text('沿北链争夺①②③，分海族守⑦。⑤潮汐港紧邻敌堡，也可改从④海心港南下。','Contest ①②③ in the north and defend ⑦. Tidemouth ⑤ lies close to the enemy keep. You can also head south from Heartwater ④.'),
    outro:text('五位港主交出海图。海图底部有一座倒画的山，山顶的入口在水下。','Five seals bought us a chart. It showed an upside-down mountain whose peak lay under the sea.'),
    recruits:['archer','priest','rider',...tide,...cloud],enemies:['tidelance','siren','archer','rider'],
    home:[30,4],keep:[4,18],vets:[[32,5],[30,6]],
    allies:[['tidelance',27,4],['coral',28,5],['siren',28,3],['turtle',29,7],['falcon',26,5],['archer',31,7],['tidelance',27,6]],
    enemy:[['turtle',12,16],['tidelance',14,13],['siren',10,9],['rider',17,15],['infantry',8,18],['archer',17,4],['turtle',17,11]],
    ambush:[[8,[['tidelance',7,5],['falcon',11,4]]]],
    gates:[['wind',[26,3],[24,6]],['wind',[8,4],[10,8]],['cave',[23,12],[17,15]],['rift',[9,7],[8,14]],['cave',[11,16],[11,11]]],
    fragments:[[19,8],[20,10],[16,7]],goods:[['cloak',22,5],['potion',28,14],['medal',11,15],['boots',14,8,1],['prism',10,12,2]],
    vault:['aurora',16,11],guards:[['turtle',13,8,1],['gryphon',9,11,2]],
    villages:[[24,5],[17,4],[9,5],[17,11],[9,15],[23,16],[29,13]],
    wards:[ward('village',[9,15],'tidewyrm',{villages:3,capital:2,hp:95}),
      ward('node',[17,14,1],'glowmoth',{crystal:4,metal:5,gold:25}),
      ward('fragment',[16,7,2],'stormrook',{promoted:1,attack:27,hp:95})],
    posts:[[24,5,0,'东帆港','Eastsail'],[17,4,0,'北灯港','Northlight'],[9,5,0,'盐船港','Saltfleet'],
      [17,11,0,'海心港','Heartwater'],[9,15,0,'潮汐港','Tidemouth'],[23,16,0,'珊瑚港','Coral Bay'],[29,13,0,'白沙港','Whitesand']],
    plan:[
      ({fill,patch,line,road})=>{
        fill('w');patch('.',4,[30,4],[4,18],[17,11]);patch('.',3,[24,5],[17,4],[9,5],[9,15],[23,16],[29,13])
        patch('.',1,[23,12],[19,8],[12,16]);patch('h',2,[8,6],[28,14],[18,11]);patch('f',1,[22,5],[23,17],[30,6],[7,17],[15,4])
        line('f',0,[21,16],[22,14],[23,12])
        road([30,4],[24,5],[17,4],[9,5]);road([30,4],[29,13],[23,16],[17,11],[9,15],[4,18])
        road([17,11],[17,4])
      },
      ({strait,patch,road})=>{
        strait(1,[9,7],[14,8],[20,10],[24,14],[17,15],[11,11],[9,7])
        patch('w',2,[17,11]);patch('h',1,[13,8],[17,15]);road([9,7],[11,11],[17,15],[24,14])
      },
      ({strait,patch,road})=>{
        strait(1,[24,6],[16,7],[10,8],[8,14]);strait(0,[24,6],[23,13],[15,15],[8,14])
        patch('h',2,[16,7]);patch('f',1,[10,12],[23,13]);road([24,6],[16,7],[10,8],[8,14])
      }
    ]
  })


  // X. Start beneath the sea. The two ascending shafts are a genuine surface bypass.
  draw({
    theme:'violet',title:text('倒悬晶城','The Inverted City'),speaker:'miner',
    w:32,h:24,mission:'commander',limit:25,enemyLimit:8,gold:[48,17],motif:text('地底突围','Underdeep assault'),
    goal:text('25 回合内攻克地下西北角的倒悬晶城，击败统领。','Defeat the commander in the northwestern undercity by round 25.'),
    story:text('城是从洞顶往下长的。我们沿水井下到东南工棚，正门却在熔岩对面。工头把一把生锈的地表钥匙塞到我手里。','The city hangs from the ceiling. We descended to the southeastern workshops, across lava from the gate. A foreman slipped me a rusted key to the surface.'),
    tip:text('熔岩只可飞越。通往西北的矿轨有两条，中部岩壁会挡住远攻。','Only fliers can cross lava. Two rail lines lead northwest. The central rock wall blocks ranged attacks.'),
    routes:text('从地下出发，北道易守，南道绕远但有村落。上地表沿驿路走，可从第二口井回到敌侧。','Start underground. The north rail is narrow. The south has villages. Cross the surface and descend behind the line.'),
    outro:text('城主的石桌上摊着日蚀历。下一次黑日就在明晚，暮影要趁那一刻越过长墙。','An eclipse calendar lay open on the stone desk. Tomorrow evening, under a black sun, the Duskborn would cross the wall.'),
    recruits:['archer','mage','priest','rider',...forge,'tempest','sunwing'],enemies:['ironwall','runist','infantry','mage'],
    home:[27,19,1],keep:[5,4,1],vets:[[25,20,1],[29,18,1]],
    allies:[['ironwall',24,18,1],['miner',26,16,1],['runist',27,16,1],['rider',24,16,1],['smith',29,16,1],['archer',26,18,1]],
    enemy:[['miner',18,17,1],['runist',17,16,1],['mage',12,8,1],['ironwall',16,6,1],['archer',10,10,1]],
    gates:[['cave',[22,15],[25,15]],['cave',[11,9],[9,7]],['wind',[16,13],[12,14]],['rift',[21,6],[17,7]]],
    fragments:[[18,8],[16,12],[20,11]],goods:[['cloak',13,15],['medal',21,15,1],['potion',24,10,1],['bell',14,8,2]],
    vault:['hourglass',11,17,1],guards:[['ironwall',11,16,1],['tempest',15,8,2]],
    villages:[[13,10],[19,14],[20,7,1],[12,17,1],[22,16,1]],
    wards:[ward('village',[13,10],'mistlynx',{promoted:1,equipped:1,attack:28}),
      ward('node',[14,12,1],'slagboar',{capital:3,buildings:3,hp:90}),
      ward('fragment',[18,8],'briarhart',{wood:12,gem:5,crystal:4,hp:95})],
    posts:[[25,15,1,'工棚升井','Workshop shaft'],[9,7,1,'旧城井','Old city shaft'],[5,4,1,'晶城王座','Crystal throne']],
    plan:[
      ({fill,line,patch,road})=>{
        fill('h');line('w',2,[1,1],[11,4],[18,8],[31,13]);line('.',2,[11,9],[13,15],[22,15])
        patch('f',2,[15,13],[22,17],[8,9]);patch('m',2,[10,19],[26,6],[6,12])
        road([11,9],[13,10],[16,13],[19,14],[22,15]);road([13,10],[18,8],[22,5])
      },
      ({strait,patch,line,road})=>{
        strait(2,[27,19],[25,15],[25,9],[20,7],[14,5],[5,4]);strait(2,[27,19],[22,16],[12,17],[8,12],[5,4])
        strait(1,[8,12],[16,12],[22,16]);strait(1,[16,12],[14,5])
        line('w',1,[16,8],[19,11],[17,14],[17,18]);line('w',0,[24,12],[27,13])
        patch('h',2,[5,4],[20,7],[12,17],[25,18]);patch('f',1,[15,11],[9,13],[25,10])
        road([27,19],[25,15],[25,9],[20,7],[14,5],[5,4]);road([27,19],[22,16],[12,17],[8,12],[5,4])
      },
      ({strait,patch,road})=>{
        strait(1,[12,14],[12,8],[17,7],[20,11],[17,16],[12,14]);patch('h',2,[17,7],[17,16])
        patch('f',1,[14,8]);road([12,14],[12,8],[17,7])
      }
    ]
  })

  // XI. Allied sorties use the same reinforcement rule as enemy incursions.
  draw({
    theme:'dusk',title:text('日落长墙','The Sunset Wall'),speaker:'ironwall',
    w:38,h:18,mission:'hold',limit:12,enemyLimit:12,gold:[52,26],motif:text('长墙驰援','Relief columns'),
    goal:text('守住南门主堡 12 回合。第 4、7、10 回合依次检查西、东、中三哨。','Defend Southgate for 12 rounds. West, east and center posts muster on rounds 4, 7 and 10.'),
    story:text('城墙太长，没有足够的人把它站满。三座烽哨各藏了一支援队，只有看见我们的旗帜才肯出城。','The wall is longer than our line. Each watchtower shelters a relief column. They will march only if our flag is flying.'),
    tip:text('在指定回合开始前控制对应哨村，援军从南门两侧出现。不要堵住蓝军出发格。','Claim each watch village before its muster. Keep the blue arrival hexes beside Southgate clear.'),
    routes:text('骑兵向西，精灵向东。三处山口会遭到轮番冲击，敌军入堡即败。','Send riders west and elves east. Raids rotate between the three passes. One enemy in Southgate ends the defense.'),
    outro:text('长墙撑过了最后一线夕阳。日蚀开始时，黑曜王庭的两道影子同时指向了地下和天空。','The wall held until the last red sliver of sun. As the eclipse began, two shadows pointed from the Obsidian Court into the earth and sky.'),
    recruits:['infantry','archer','priest','mage','rider',...forge,...grove,'sunwing'],enemies:['rider','archer','ironwall','infantry','mage'],
    home:[19,14],keep:[19,2],vets:[[17,15],[21,15]],
    allies:[['rider',11,11],['stag',27,11],['archer',17,11],['ironwall',19,10],['runist',21,10],['priest',19,12],['groveblade',29,12]],
    enemy:[['infantry',11,4],['rider',8,3],['mage',17,4],['ironwall',20,5],['archer',25,4],['rider',28,4],['miner',30,3]],
    ambush:[[4,[['infantry',15,13],['archer',16,13]],0],[4,[['rider',4,7],['infantry',5,7],['mage',7,6]]],
      [7,[['thornbow',23,13],['groveblade',22,13]],1],[7,[['rider',32,7],['mage',30,6],['rider',33,6]]],
      [10,[['ironwall',17,12],['sunwing',21,12]],2],[10,[['ironwall',18,7],['mage',19,6],['archer',20,7]]]],
    gates:[['cave',[9,13],[12,9]],['cave',[27,13],[25,10]],['wind',[20,12],[19,11]],['rift',[18,5],[14,6]]],
    fragments:[[12,9],[20,10],[25,6]],goods:[['medal',24,11],['elixir',10,11],['potion',16,12],['prism',22,6,1],['bell',12,9,2]],
    vault:['aurora',18,11],guards:[['miner',22,7,1],['falcon',13,9,2]],
    posts:[[8,9,0,'西哨 · 第4回合','West · R4'],[29,9,0,'东哨 · 第7回合','East · R7'],[19,8,0,'中哨 · 第10回合','Center · R10']],
    villages:[[8,9],[29,9],[19,8],[3,12],[34,13]],
    wards:[ward('village',[3,12],'briarhart',{gold:30,wood:10,stone:10,hp:100}),
      ward('village',[34,13],'mistlynx',{promoted:1,villages:2,attack:26}),
      ward('fragment',[25,6,2],'stormrook',{equipped:1,crystal:5,hp:100})],
    plan:[
      ({patch,line,road})=>{
        line('h',2,[0,9],[37,8]);line('m',0,[0,8],[37,8])
        patch('.',1,[8,8],[19,8],[29,8]);patch('f',2,[5,12],[12,3],[26,3],[31,13],[15,15],[23,15])
        line('c',0,[3,10],[34,10]);line('w',0,[0,15],[11,16],[26,16],[37,14])
        road([3,12],[8,9],[8,6],[19,2],[29,6],[29,9],[34,13])
        road([8,9],[11,11],[19,14],[27,11],[29,9]);road([19,14],[19,8],[19,2])
        road([3,12],[3,17]);road([34,13],[34,17])
      },
      ({strait,patch,road})=>{
        strait(1,[12,9],[18,5],[22,6],[25,10],[20,10],[12,9]);patch('w',1,[18,9]);patch('h',1,[23,8])
        road([12,9],[18,5],[22,6],[25,10])
      },
      ({strait,patch,road})=>{
        strait(1,[12,9],[14,6],[25,6],[19,11],[12,9]);patch('f',1,[12,9],[25,6]);road([14,6],[19,11],[25,6])
      }
    ]
  })

  // XII. Opposite seals, two return routes and the final keep inside a broken ring.
  draw({
    theme:'eclipse',title:text('黑日之心','Heart of the Eclipse'),speaker:'leader',
    w:40,h:26,mission:'eclipse',limit:32,enemyLimit:9,gold:[62,20],motif:text('三界决战','Three-realm finale'),
    goal:text('32 回合内踏入地底与天空的两座印台，并击败黑曜王庭的统领。顺序不限。','Visit both seals in the depths and sky and defeat the lord of the Obsidian Court by round 32, in any order.'),
    story:text('我们一路追查的水令终于有了落款。王庭用两枚倒印抽走雾河，一半灌进了地心，一半冻在云上。今天得让河水自己选路。','At last we know who signed the order. Two reversed seals send half the Mist underground and freeze the rest above the clouds. Today the river takes its own course.'),
    tip:text('踩过的印台永久开启。两界深处都有返回东岸的通道。先打倒统领可阻止后续招兵，仍需开启双印。','Seals stay open. Both realms have exits on the eastern bank. Killing the commander stops recruitment, but both seals are required.'),
    routes:text('西南主营分兵向北井和南梯。不必原路折返，穿过裂隙可换线，东部出口直抵王庭两翼。','Split at the western camp for the northern mine and southern lift. Switch fronts at the rift or emerge on either flank of the court.'),
    outro:text('雾河回到了自己的河床。翌日天亮，两盏引航灯隔河相望。渡口的船夫解开缆绳，说今天谁都不用再出示通行令了。','The Mist returned to its bed. At dawn the two ferry lamps faced one another once more. The ferryman untied the rope. No one would need a pass today.'),
    recruits:['infantry','archer','mage','priest','rider',...grove,...forge,...tide,...cloud],enemies:['mage','ironwall','rider','archer','tempest'],
    home:[4,14],keep:[34,12],vets:[[3,12],[3,16]],
    allies:[['rider',8,15],['tempest',7,17],['miner',6,11],['ironwall',7,10],['archer',8,13],['priest',5,12],['tidelance',9,14],['stag',7,13]],
    enemy:[['ironwall',18,12],['mage',21,12],['archer',23,14],['rider',25,8],['infantry',27,16],['sunwing',31,12],['miner',20,8,1],['falcon',20,17,2]],
    ambush:[[9,[['rider',30,15],['tempest',29,9]]]],
    gates:[['cave',[8,8],[7,15]],['wind',[9,19],[7,9]],['cave',[29,7],[31,9]],['wind',[30,18],[30,15]],['rift',[23,12],[23,12]]],
    fragments:[[15,19],[13,9],[14,16]],goods:[['boots',10,12],['potion',13,11],['prism',23,8,1],['cloak',24,17,2],['purse',27,20]],
    vault:['crown',21,6,2],guards:[['runist',21,8,1],['gryphon',22,6,2]],
    posts:[[19,7,1,'地心印','Deep seal'],[19,18,2,'天穹印','Sky seal'],[34,12,0,'黑曜王庭','Obsidian Court']],
    villages:[[11,8],[12,18],[23,13],[28,6],[29,20],[16,11,1],[16,14,2]],
    wards:[ward('village',[28,6],'mistlynx',{capital:3,villages:3,buildings:4,hp:90}),
      ward('node',[22,13,1],'slagboar',{metal:8,stone:12,gold:30}),
      ward('fragment',[15,19],'tidewyrm',{promoted:1,equipped:1,attack:28,hp:90}),
      ward('fragment',[14,16,2],'glowmoth',{fragments:1,gem:6,crystal:5,hp:100})],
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
  const hardDeadlines=[9,8,16,12,16,13,12,10,17,18,12,26]
  const vanguard=[[],['infantry'],['ironwall'],['archer'],['siren'],['miner'],
    ['thornbow'],['falcon'],['tidelance','archer'],['runist','ironwall'],['infantry'],['ironwall','miner']]
  MV.difficultyOf=s=>s.config?MV.stageConfig(s.config,s.chapter).difficulty:s.difficulty??1
  MV.difficultyNames=T=>T(['轻松','标准','困难'],['Easy','Standard','Hard'])
  MV.classicMap=(base,i,difficulty=1)=>{
    if(difficulty===1)return base
    if(![0,2].includes(difficulty)||base!==MV.chapters[i])throw Error('Invalid difficulty')
    if(!variants.has(base))variants.set(base,[])
    const rows=variants.get(base)
    if(rows[difficulty]&&rows[difficulty].economy===base.economy)return rows[difficulty]
    const easy=difficulty===0
    const limit=base.mission==='hold'?base.limit:easy?base.limit+Math.ceil(base.limit/4):hardDeadlines[i]
    const goal=limit===base.limit?base.goal:text(base.goal.zh.replace(base.limit+' 回合',limit+' 回合'),
      base.goal.en.replace('round '+base.limit,'round '+limit))
    const [player,enemy]=base.gold
    const gold=easy?[player+(i<3?14:18),Math.max(0,enemy-7)]:
      [Math.max(14,player-(i<4||i===11?3:6)),enemy+(i===0||i===11?6:10)]
    const enemyLimit=Math.max(3,(base.enemyLimit??4)+(easy?-1:1))
    const elite=new Set(easy?[]:vanguard[i])
    const spawns=base.spawns.map(u=>{
      if(!u.side||u.guard||!elite.delete(u.type))return u
      return {...u,branch:1}
    })
    return rows[difficulty]={...base,limit,gold,goal,enemyLimit,spawns}
  }
  globalThis.MV??={}
  globalThis.MV.previousChapters=MV.chapters
  globalThis.MV.previousClassic=MV.classicMap
})()
