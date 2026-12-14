// Scouting plans for the current authored campaigns. Coordinates are zero-based.
// Visible rings mark known destinations. The roads between them may still be unsafe.
;(() => {
  'use strict'
  const M=globalThis.MV
  const ring=(x,y,radius,z=0)=>({x,y,z,radius})
  const plan=(areas,clear,zh,en)=>({mode:areas?'areas':'all',sight:3,...(areas?{areas}:{}),clear,hint:{zh,en}})
  const chapters=new Map([
    ['枫叶急递',plan([ring(14,9,3),ring(15,6,2)],[ring(13,4,1)],
      '让护卫先探东南堤道。信使在②盖印时，前队就能替他侦察通往③的路。',
      'Scout the southeast causeway while the courier stops for the stamp at ②. Check the approach to ③ before sending the courier on.')],
    ['珊瑚群港',plan([ring(12,10,5),ring(21,10,4),ring(13,15,3)],[ring(13,5,1),ring(22,5,1)],
      '港口、坞点和古迹都已标出。派水兵或飞行队探清④两侧的浅滩，再决定从哪一岸夺港。',
      'Ports, docks and sanctums are charted. Send swimmers or fliers over the shoals on either side of ④ before choosing a landing.')],
    ['倒悬晶城',plan([ring(6,7,2,1),ring(8,9,2,1)],[ring(4,4,2,1)],
      '晶城北路和两处援军入口已探明。地表留人夺绞盘，若想从南侧石桥绕袭，先派前哨探路。',
      'The northern road to the city and both reinforcement routes are charted. Keep troops above at the winches. Scout the southern bridge before trying a flank.')],
    ['最后十二根龙骨',plan([ring(16,8,4),ring(19,11,3)],[ring(19,10,1),ring(11,11,1)],
      '西厂和南厂之间的航路已探明。要抢东厂，先派水兵沿中岛侦察岸上火力。',
      'The route between the west and south yards is charted. Before attacking the east yard, scout the central island for ranged defenders.')],
    ['借风还钟',plan([ring(12,7,4,2)],[ring(9,8,1,2),ring(8,6,1,2)],
      '两座风梯出口都能看见，云岭藏着伏兵。先从空中探路，再让携钟者选梯返航。',
      'Both ladder exits are marked. Scout the cloudy ridge for ambushers before choosing a way down for the bell carrier.')],
    ['三家人的渡口',plan([ring(15,8,4)],[],
      '渡口与两村都在图上。护送队接人时，让前哨探清东岸岔路，给第三户留一条退路。',
      'The ferry and both villages are marked. Scout the fork on the east bank as escorts collect families. Leave a fallback route for the third.')],
    ['不眠的印官',plan(null,[ring(4,9,3),ring(8,5,1),ring(8,11,1),ring(7,10,1),ring(9,9,1)],
      '只知道营地、近处补给和三座印台的位置。先辨认两座西塔的守卫，分兵克制，再探林中通往东塔的路。',
      'Only the camp, nearby supplies and seal platforms are charted. Match your troops to the two western guards, then scout a path through the woods to the east tower.')],
    ['滚烫的钥匙',plan([ring(16,8,3,1)],[],
      '地下先遣队可以先探东段石道。看清路上守军，再决定带热钥匙直闯，还是绕道②淬冷。',
      'Scout the eastern gallery with your underground detachment. Check its defenders before choosing between a hot key rush and a detour to ② to cool it.')],
    ['最后一班升降机',plan([ring(21,12,4),ring(21,6,2)],[],
      '北坡弓手已暴露。守住②的同时，给井下①留一支夺旗预备队。想在③加开一班，先探东侧林场和来路。',
      'The archers on the northern ridge are in sight. Staff ② and keep a reserve below to retake ①. Scout the eastern timber stand and road before opening a second shift at ③.')],
    ['气球上的针脚',plan([ring(13,5,3),ring(16,9,3)],[ring(12,9,1)],
      '前两站可以看清。气球还在西岸时，就让飞行队探查③④之间的落脚点，别让接应中断。',
      'The first two stops are in sight. While the balloon is in the west, send fliers to find cover between ③ and ④ so the relay can continue.')],
    ['不能渡水的火',plan([ring(17,9,3),ring(17,5,2)],[],
      '让未携火的飞行队先探东岸。加炭前找好下一个干地落脚点，携火队停在桥上也会熄火。',
      'Scout the east bank with a flier carrying no flame. Find dry ground before adding coal. Even a bridge will snuff out the flame if the carrier stops there.')],
    ['代签人',plan([ring(6,4,3),ring(16,4,3)],[],
      '契碑以北的山坡有雾。先用轻骑探查射手，再让代签人上碑，留好回到祭司身边的路。',
      'Fog covers the slopes north of the contracts. Scout for archers with a rider before signing, and keep a route back to your priests.')],
    ['守钟人死过几次',plan([ring(18,10,3),ring(17,6,2)],[ring(15,10,2)],
      '三处刻度都能看清。分针苏醒前先探中桥东侧，别让敌方弓手逼走守刻度的披风队。',
      'All three clock marks are visible. Scout east of the middle bridge before the minute hand wakes. Keep enemy archers away from your cloaked sentries.')],
  ])

  const cache=new WeakMap()
  M.chapterFog=map=>{
    // The current atlas declares playable layers explicitly. Earlier editions
    // with the same titles inferred them from the layers array instead.
    if(map?.rules||!Array.isArray(map?.realms))return
    if(cache.has(map))return cache.get(map)
    const config=chapters.get(map?.title?.zh)
    if(!config)return
    const portals=map.portals??[]
    const known=[...map.landmarks??[],...portals.flatMap(p=>[p.a,p.b]),...map.docks??[],...map.sanctums??[]]
    const fog={...config,clear:[...config.clear,...known.map(p=>ring(p.x,p.y,1,p.z))]}
    cache.set(map,fog)
    return fog
  }
})()
