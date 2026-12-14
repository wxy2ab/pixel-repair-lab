// Accept data only. A story is compiled into the same bounded scenario rules as
// the expedition designer. Never run scripts or render markup from a model.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const pair=(zh,en)=>({zh,en})
  const storyPerks={
    scout:pair('向导 · 全军移动 +1','Guide · +1 move'),
    smith:pair('铸师 · 全军每击伤害 +1','Smith · +1 damage per hit'),
    healer:pair('医师 · 每回合全军恢复 3 生命','Healer · restore 3 HP to all each turn'),
    steward:pair('管家 · 开局金币 +12，各材料 +2，疾风露 +1','Steward · start with +12 gold, +2 of each material, +1 Wind dew'),
    warden:pair('守望者 · 全军生命上限 +4','Warden · +4 max HP'),
  }
  const missionRewards={visit:'elixir',escort:'medal',hold:'potion'}
  const layouts={
    biome:['wood','ridge','tide','moor'],start:['nw','ne','sw','se'],
    crossing:['north','center','south','twins'],kind:Object.keys(missionRewards),
    zone:['nw','n','ne','w','center','e','sw','s','se'],z:[0,1,2],perk:Object.keys(storyPerks),
  }
  function fail(field,section=0){
    const prefix=section?pair('第 '+section+' 章 · ','Chapter '+section+' · '):pair('','')
    const e=Error('Invalid story field '+field)
    e.storyError=pair(prefix.zh+'请检查 '+field+' 的内容或取值。',prefix.en+'Check the value of '+field+'.')
    throw e
  }
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
  function storyConfig(raw){
    if(!object(raw)||!Array.isArray(raw.chapters)||!M.scenarioOptions.length.includes(raw.chapters.length))fail('chapters (1–8)')
    if(!Number.isInteger(raw.seed)||raw.seed!==(raw.seed>>>0))fail('seed (0–4294967295)')
    let section=0
    const words=(v,key,n=600)=>{
      const clean=value=>{
        if(typeof value!=='string'||!value.trim()||value.length>n||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))fail(key+' (1–'+n+')',section)
        return value.trim()
      }
      if(typeof v==='string')return pair(clean(v),clean(v))
      if(!object(v))fail(key,section)
      return pair(clean(v.zh),clean(v.en))
    }
    const read=(field,value,allowed=layouts[field])=>{
      if(!allowed.includes(value))fail(field+' ('+allowed.join(' / ')+')',section)
      return value
    }
    const book={seed:raw.seed,title:words(raw.title,'title',84),summary:words(raw.summary,'summary'),chapters:[]}
    const stages=[],defaults=M.scenario()
    for(const ch of raw.chapters){
      section++
      if(!object(ch))fail('chapter',section)
      const rules={}
      for(const [k,allowed] of Object.entries(M.scenarioOptions)){
        if(['guarding','frontier','fog','neutral','hunt'].includes(k)&&ch[k]===undefined)continue
        if(k==='fog'&&typeof ch[k]!=='string'){
          try{rules.fog=M.readFog(ch[k])}catch{fail('fog',section)}
          continue
        }
        if(k!=='length')rules[k]=read(k,ch[k]===undefined&&k!=='mode'?defaults[k]:ch[k],allowed)
      }
      if(ch.townLimits!==undefined){
        try{rules.townLimits=M.readTownLimits(ch.townLimits)}
        catch{fail('townLimits',section)}
      }
      if(ch.world!==undefined){
        try{rules.world=M.readWorld(ch.world)}
        catch{fail('world',section)}
      }
      stages.push(rules)
      if(!Array.isArray(ch.quest?.sites)||ch.quest.sites.length!==2)fail('quest.sites (2)',section)
      const quest={kind:read('kind',ch.quest.kind),sites:ch.quest.sites.map(p=>({
        z:read('z',p?.z),zone:read('zone',p?.zone),name:words(p?.name,'site.name',56),
      }))}
      const choices=[]
      if(section<raw.chapters.length){
        if(!Array.isArray(ch.choices)||ch.choices.length!==2)fail('choices (2)',section)
        for(const option of ch.choices){
          const entry={name:words(option?.name,'choice.name',88),perk:read('perk',option?.perk),next:words(option?.next,'choice.next')}
          if(option.route!==undefined)entry.route={
            crossing:read('crossing',option.route?.crossing),kind:read('kind',option.route?.kind),
          }
          choices.push(entry)
        }
        if(choices[0].perk===choices[1].perk)fail('choices.perk (2)',section)
      }
      book.chapters.push({
        title:words(ch.title,'title',84),opening:words(ch.opening,'opening'),turning:words(ch.turning,'turning'),
        ending:words(ch.ending,'ending'),...rules,biome:read('biome',ch.biome??'wood'),
        start:read('start',ch.start??'sw'),crossing:read('crossing',ch.crossing??'center'),quest,choices,
      })
    }
    if(JSON.stringify(book).length>90000)fail('JSON (≤ 90000)')
    return {...M.scenario({seed:raw.seed,length:stages.length,stages}),book}
  }
  function readStory(text,expected,settings){
    if(typeof text!=='string'||text.length>160000)fail('JSON (≤ 160000)')
    let raw
    try{raw=JSON.parse(text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'))}
    catch{fail('JSON')}
    // Player constraints are binding for generation, independent of a model
    // echoing them. Pasted or imported books use their own settings.
    if(settings&&Array.isArray(raw?.chapters)){
      raw.seed=settings.seed
      for(const ch of raw.chapters)if(object(ch)){
        if(settings.mode)ch.mode=settings.mode
        if(settings.difficulty!=='')ch.difficulty=Number(settings.difficulty)
      }
    }
    const config=storyConfig(raw)
    if(expected&&config.length!==expected)fail('chapters ('+expected+')')
    // Catch incompatible layouts before replacing any game or presenting a preview.
    for(let i=0;i<config.length;i++){
      for(const route of storyRoutes(config,i)){
        const history=Array(i).fill(0)
        if(i)history[i-1]=route
        if(!M.valid(M.createExpedition(config,i,[],undefined,history)))fail('map',i+1)
      }
    }
    return config
  }

  const storyPrompt=({theme,count,mode,difficulty,seed})=>{
    const schema={seed,title:'T',summary:'T',chapters:[{
      title:'T',opening:'T',turning:'T',ending:'T',mode:'war',size:1,difficulty:1,race:2,sides:2,
      victory:'leaders',buildings:3,project:'off',richness:2,puzzles:2,mixedCity:true,
      biome:'wood',start:'sw',crossing:'center',quest:{kind:'visit',sites:[{z:0,zone:'n',name:'T'},{z:2,zone:'se',name:'T'}]},
      choices:count===1?[]:[{name:'T',perk:'healer',next:'T',route:{kind:'escort',crossing:'north'}},{name:'T',perk:'scout',next:'T',route:{kind:'visit',crossing:'twins'}}],
    }]}
    const system=[
      'Design original playable Mistvale fantasy fiction. Output one JSON object only. Never output code, markup or URLs.',
      'Shape (repeat chapter object exactly '+count+' times): '+JSON.stringify(schema),
      'Replace each T with {"zh":"中文","en":"English"} plain text. Keep titles, names and sites short (≤10 Chinese characters and ≤40 English characters). Each prose field 30–100 Chinese characters and ≤420 English characters. Use natural dialogue, concrete clues, named characters and a satisfying payoff.',
      'Each map is a complete episode. Give opening stakes and a reason to reach a named site, turning as a discovery upon the first success, ending only after both sites AND mode goals are complete. Use the actual site names and their realms. Never claim unavailable gameplay, items, NPCs or scripted actions.',
      'For multiple chapters tell ONE continuing story with recurring characters, causal links, evolving stakes and different maps. Each non-final ending leads into two plausible choices with DISTINCT perks. Each next is a specific consequence read just before the following opening. The opening must work with either choice. Final chapter resolves all threads and has choices: [].',
      'Each choice.route changes the NEXT chapter only: crossing controls the bridge lane (twins = two bridges), kind replaces the next quest.kind. Use different routes with a story reason in next. Keep named sites and the next story compatible with both approaches. Use the same kind if required by the narrative.',
      'quest.kind visit: reach the sites in order with any allies. escort: the same unit carries something from first to second, restart from first if lost. hold: simultaneously occupy both with two allies in either order. Always provide exactly two distinct named sites. z 0 surface, 1 depths, 2 sky. zone '+layouts.zone.join('/')+'.',
      'Keep both sites on the surface unless the story gives a concrete reason to descend or fly. Required sites determine which realms exist. For puzzle or mixed maps, puzzles 1, 2 or 3 requires at least that many realms. Use puzzles 1 for surface-only maps. Tie travel between realms to the discovery or ending.',
      'Perks persist: scout +1 movement, smith +1 damage, healer regeneration, steward start supplies, warden +4 HP. Veterans retain XP and training. No other custom rules.',
      'mode war defeats opponents, city also requires buildings, puzzle has NO enemies or economy and requires shrines and an astral lock, mixed combines battle with puzzles and optional building goals (mixedCity). project only for city or mixedCity. sides includes player. race 0 human, 1 Duskborn (night bonus), 2 forest, 3 mountain, 4 tide, 5 sky. size 0 small, 1 medium, 2 large, 3 huge (33×25), 4 giant (41×31). difficulty 0 easy, 1 standard, 2 hard. Allowed fields:',
      'Optional guarding sets neutral pacts per chapter. treasure keeps only the original three treasure guards. varied, tribute (payment), valor (veterancy), civic (city progress) also protect a village, a fragment and both types of supply. In puzzle-only maps these additional pacts use gold and full health, with no supply sites.',
      'Optional neutral adds one independent camp. Clan IDs: antler (deer and rams), mist (lynx and foxes), reef (wyrms and turtles), cinder (boars and lizards), glow (moths and bees), thunder (rooks and owls), prism (crystal), spore (mushrooms), sand (snakes and scarabs). Each camp has one recruitable guardian. It only retaliates against attackers unless hunt sets a mission. It never strays over four hexes from home.',
      'Use hunt with neutral for a story reason: watch stays peaceful, lord targets the player lord within four hexes of camp, rival marks the first rival lord from turn 3, pieces marks the player lord while holding two or more map pieces, carrier hunts only the current escort between pickup and delivery (only when quest.kind is escort). Use watch for peaceful puzzles and as fallback if the target does not exist. Winning never requires slaying neutrals.',
      'Optional frontier presets: all adds docks, neutral evolving landmarks and terrain events. passages adds shipyards and flying mounts. sanctums adds only landmarks. events adds an earthquake house for the player lord and a timed rampart collapse. Puzzles have no economy or landmarks. Use frontier when it advances the plot. Omit raw coordinates and world.',
      'Optional fog per chapter: off for open terrain, partial for scouting the far shore and crossings, all for exploration. Allies reveal terrain permanently as they travel. Give directions and public goals in the story, never require guessing hidden coordinates. Use all sparingly.',
      'Unless requested, omit townLimits. The optional chapter object townLimits sets per-army limits per turn. Use integers 0–999 (0 or absent = unlimited) for actions (total town actions), build (construction and all building or capital upgrades), train, craft, trade (buy and sell combined), project (stages).',
      JSON.stringify({...M.scenarioOptions,...layouts}),
    ].join('\n')
    const prompt=JSON.stringify({creativeBrief:theme,seed,chaptersRequired:count,mode:mode||'choose per chapter',difficulty:difficulty===''?'choose per chapter':Number(difficulty)})
    return {system,prompt}
  }

  // Only decision indices cross the chapter boundary. Effects and previous
  // story text are derived afresh, including when a save is imported.
  function storyRoutes(config,index){
    return index&&config.book.chapters[index-1].choices.some(o=>o.route)?[0,1]:[0]
  }
  function storyChapter(config,index,choice=0){
    const chapter=config.book.chapters[index]
    const route=index&&config.book.chapters[index-1].choices[choice].route
    return route?{...chapter,crossing:route.crossing,quest:{...chapter.quest,kind:route.kind}}:chapter
  }
  function previousReward(s){
    const prior=storyChapter(s.config,s.chapter-1,s.lineage[s.chapter-2])
    return missionRewards[prior.quest.kind]
  }
  const decisions=s=>s.lineage.map((choice,i)=>s.config.book.chapters[i].choices[choice])
  function legacy(s){
    const perks={}
    for(const {perk} of decisions(s))perks[perk]=Math.min(3,(perks[perk]??0)+1)
    return perks
  }
  function storyStats(u,rank){
    const {warden=0,scout=0,smith=0}=u.perks
    return {...rank,hp:rank.hp+warden*4,mp:rank.mp+scout,
      attacks:smith?rank.attacks.map(a=>({...a,damage:a.damage+smith})):rank.attacks}
  }
  function endow(s){
    const {steward=0}=legacy(s)
    s.gold[0]+=steward*12
    if(s.eco)for(const key of Object.keys(s.eco.stocks[0]))s.eco.stocks[0][key]+=2*steward
    if(steward)s.bag.elixir=(s.bag.elixir??0)+steward
    if(s.chapter){
      const item=previousReward(s)
      s.bag[item]=(s.bag[item]??0)+1
    }
  }
  function validLegacy(s){
    if(!s.config?.book)return s.lineage===undefined&&s.mission===undefined&&s.units.every(u=>u.perks===undefined)
    if(!Array.isArray(s.lineage)||s.lineage.length!==s.chapter||!s.lineage.every(i=>i===0||i===1))return false
    const perks=JSON.stringify(legacy(s))
    return s.units.every(u=>u.side?u.perks===undefined:JSON.stringify(u.perks)===perks)&&M.validMission(s)
  }
  function nextChapter(s,ids,choice){
    if(s.phase!=='won'||!s.config||s.chapter+1>=s.config.length)throw Error('No next chapter')
    if(s.config.book&&choice!==0&&choice!==1)throw Error('Choose a legacy')
    return M.createExpedition(s.config,s.chapter+1,M.veterans(s,ids),M.carryItems(s),s.lineage?.concat(choice),s.generator??1)
  }
  const bridges={
    north:pair('北桥','North bridge'),center:pair('中桥','Central bridge'),
    south:pair('南桥','South bridge'),twins:pair('双桥','Twin bridges'),
  }
  Object.assign(M,{storyConfig,readStory,storyPrompt,storyPerks,missionRewards,previousReward,bridges,storyRoutes,storyChapter,
    decisions,legacy,storyStats,endow,validLegacy,nextChapter})
})()
