// 对手模式: one match of the player at the screen against the rivals of rival.js.
// This file keeps the match, its background threads and its record. It draws
// nothing. game.js shows the board and rival-ui.js the dialogs.
//
// The page holds the match and carries out every command, its own and those of
// the rivals. A rival gets a copy of the board when it is to move, sees of it
// what its army may see, and sends back the commands of its turn.
;(() => {
  'use strict'
  const M=globalThis.MV
  // The setups on which the rivals were tried. On other maps nobody knows how strong they are.
  const options=M.rivalOptions={
    rivals:[1,2,3],level:['plain','archived','wide'],order:['first','last','random'],size:[3,4],mode:['war','city'],
    victory:['leaders','eliminate'],fog:['off','partial','all'],richness:[1,2,3],buildings:[2,3,4,5,6],
    project:['off','either','trade','beacon'],pace:['free','some','one']
  }
  const paces={free:null,some:{actions:3,trade:2,build:2,train:1},one:{actions:1,trade:1,build:1,train:1,craft:1,project:1}}
  const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff
  const valid=ok=>{if(!ok)throw Error('Invalid match')}
  const words=n=>[...crypto.getRandomValues(new Uint32Array(n))]
  const races=[0,1,2,3,4,5],STREAMS=8

  // `draft` is what the dialog edits. `peoples` lists the races by side, the player first. -1 is drawn at the start.
  M.rivalDraft=(old={})=>{
    const draft={rivals:1,level:'archived',order:'first',size:3,mode:'war',victory:'leaders',fog:'partial',richness:2,
      buildings:3,project:'off',pace:'some',peoples:[-1,-1,-1,-1],seed:words(1)[0]}
    for(const [k,list] of Object.entries(options))if(list.includes(old?.[k]))draft[k]=old[k]
    if(Array.isArray(old?.peoples)&&old.peoples.length===4&&old.peoples.every(r=>r===-1||races.includes(r)))draft.peoples=[...old.peoples]
    if(word(old?.seed))draft.seed=old.seed
    return draft
  }
  // The random parts of a draft, drawn from its seed. So the preview shows the map that will be played.
  function settle(draft){
    const sides=draft.rivals+1,mix=k=>{let x=draft.seed^Math.imul(k,0x9e3779b1);x=Math.imul(x^x>>>15,0x85ebca6b);return (x^x>>>13)>>>0}
    const human=draft.order==='first'?0:draft.order==='last'?sides-1:mix(7)%sides
    const wish=draft.peoples.slice(0,sides),rest=races.filter(r=>!wish.includes(r)).sort((a,b)=>mix(11+a)-mix(11+b)||a-b)
    const own=wish.map(r=>r<0?rest.shift():r)
    return {human,races:Array.from({length:sides},(_,seat)=>own[(seat-human+sides)%sides])}
  }
  M.rivalConfig=draft=>{
    const {human,races}=settle(draft),{size,mode,victory,fog,richness}=draft
    return {human,config:{seed:draft.seed,sides:races.length,races,mode,size,victory,fog,richness,
      ...(mode==='city'?{project:draft.project,buildings:draft.buildings}:{}),...(paces[draft.pace]?{townLimits:{...paces[draft.pace]}}:{}),
      even:true,supply:true}}
  }
  // The draft for the match after `setup`. Before the rules of supply-rules.js the dialog began with unlimited town
  // actions, so that a player who has them there has hardly asked for them.
  M.rivalNext=setup=>{
    const {pace,...draft}=setup?.draft??{}
    return {...draft,...(pace==='free'&&!setup.config?.supply?{}:{pace})}
  }
  let shown={}
  M.rivalMap=draft=>{
    const setup=M.rivalConfig(draft),key=JSON.stringify(setup)
    if(shown.key!==key){
      const g=M.rivalBrain().match({...setup,salt:0})
      try{shown={key,map:M.mapOf(g.state())}}finally{g.close()}
    }
    return shown.map
  }
  // Everything that decides a match besides the commands. The dice of the match are not those of the map, and the
  // rivals do not know them: they think with streams of their own.
  M.rivalSetup=draft=>{
    const {human,config}=M.rivalConfig(draft)
    return {draft:{...draft,peoples:[...draft.peoples]},config,human,level:draft.level,salt:words(1)[0],
      streams:config.races.map((_,seat)=>seat===human?null:words(STREAMS))}
  }
  function readSetup(raw){
    const draft=M.rivalDraft(raw?.draft),{human,config}=M.rivalConfig(draft),{salt,streams}=raw
    // Until 26 December 2026 Dusk had weaker troops here too, and refills, drill and gear knew no limits. A match from
    // before that goes on as it began.
    for(const rule of ['even','supply'])if(raw.config?.[rule]===undefined)delete config[rule]
    valid(JSON.stringify(draft)===JSON.stringify(raw.draft)&&JSON.stringify(config)===JSON.stringify(raw.config)&&
      raw.human===human&&raw.level===draft.level&&word(salt)&&Array.isArray(streams)&&streams.length===config.sides&&
      streams.every((s,seat)=>seat===human?s===null:Array.isArray(s)&&s.length===STREAMS&&s.every(word)))
    return {draft,config,human,level:draft.level,salt,streams:streams.map(s=>s&&[...s])}
  }

  // The text of the engine for the threads. In the single-file edition every script begins with the name of its file,
  // elsewhere the files are loaded once more from where the page has them. A page that was opened from a folder on a
  // disk may do neither.
  const home=typeof document==='object'&&document.currentScript?.src||''
  let parts=null,bundle=null
  const inlined=()=>parts??=new Map([...document.scripts].filter(e=>!e.src).flatMap(e=>{
    const name=e.text.slice(0,99).match(/^\n\/\/ file: ([\w-]+\.js)\n/)?.[1]
    return name?[[name,e]]:[]
  }))
  M.rivalThreads=()=>typeof Worker==='function'&&(inlined().has('rival.js')||/^https?:/.test(home))
  const source=()=>bundle??=(async()=>{
    const names=[...M.rivalScripts,'rival.js'],page=inlined()
    const list=page.has('rival.js')?names.map(k=>page.get(k).text):await Promise.all(names.map(async k=>{
      const r=await fetch(new URL(k,home))
      if(!r.ok)throw Error(k+' '+r.status)
      return r.text()
    }))
    return URL.createObjectURL(new Blob([list.join('\n;\n'),'\n;MV.rivalBrain().serve(self)'],{type:'text/javascript'}))
  })().catch(e=>{bundle=null;throw e})

  // A thread that answers one question after the other.
  function thread(url,match){
    const w=new Worker(url),open=new Map()
    let id=0,dead=null
    const fail=e=>{dead??=e;for(const {no} of open.values())no(dead);open.clear()}
    w.onmessage=({data})=>{
      const job=open.get(data.id)
      open.delete(data.id)
      if(data.ok)job?.yes(data.value)
      else job?.no(Error(data.error))
    }
    w.onerror=e=>{e.preventDefault?.();fail(Error(e.message||'The thread has stopped'))}
    w.onmessageerror=()=>fail(Error('Unreadable message'))
    const ask=(op,q={})=>dead?Promise.reject(dead):new Promise((yes,no)=>{
      open.set(++id,{yes,no})
      w.postMessage({id,op,...q})
    })
    ask('open',match).catch(fail)
    return {ask,get dead(){return dead},fire(){w.terminate();fail(Error('Dismissed'))}}
  }
  // The same on the page itself. The board stands still while a rival moves, so nobody can think ahead here.
  function inline(match){
    let host=null
    return {dead:null,fire(){host?.close();host=null},async ask(op,q){
      await new Promise(resolve=>setTimeout(resolve,20))
      host??=M.rivalBrain().host(match)
      return host[op](q)
    }}
  }
  function crewSize(){
    const small=(navigator.deviceMemory??8)<=4||globalThis.matchMedia?.('(pointer:coarse)').matches
    return Math.max(1,Math.min(small?2:6,Math.floor((navigator.hardwareConcurrency||4)/2)))
  }

  // `raw` is a stored match, or {setup} for a new one. All of its commands are carried out once more, so an altered or
  // outdated record is refused here. `watch` is called whenever the thinking has got further.
  M.rivalMatch=(raw,watch=()=>{})=>{
    valid(raw&&[undefined,1].includes(raw.rival))
    const brain=M.rivalBrain(),setup=readSetup(raw.setup),{config,human,level,salt,streams}=setup,sides=config.sides
    const match={config,human,salt},game=brain.match(match),others=config.races.map((_,i)=>i).filter(k=>k!==human)
    const started=Number.isSafeInteger(raw.started)?raw.started:Date.now()
    const trace=[],openings={},played=new Set(),key=(o,d)=>o+'|'+d
    let closed=false,spare=false,before=null,resigned=false,counted=raw.counted===true,state=game.state()
    const initial=structuredClone(state)
    const giveIn=()=>{
      resigned=true
      before=null
      return state={...state,phase:'lost',reason:'resigned'}
    }

    // What goes on in the heads of the rivals before their first turn, in the order in which they move. `missing` lists
    // the playouts that the current step of the choice needs, `done` holds the finished ones.
    const minds=level==='plain'?[]:others.map(seat=>{
      const plan=brain.plan(config,seat,level),mind={seat,plan,done:new Map(),asked:new Set(),missing:[],failed:0}
      mind.decided=new Promise(resolve=>{mind.resolve=resolve})
      return mind
    })
    const undecided=()=>minds.filter(m=>openings[m.seat]===undefined)
    function decide(mind,arm){
      if(openings[mind.seat]!==undefined)return
      openings[mind.seat]=arm
      mind.missing=[]
      mind.resolve()
    }
    function weigh(mind){
      if(openings[mind.seat]!==undefined)return
      const {pick,missing}=brain.next(mind.plan,(o,d)=>mind.done.get(key(o,d)))
      if(pick===undefined)mind.missing=missing
      else decide(mind,pick)
    }
    const settleNow=()=>{for(const m of undecided())decide(m,brain.hasty(m.plan,(o,d)=>m.done.get(key(o,d))))}

    function restore({openings:known={},thoughts={},trace:commands=[]}){
      valid(Array.isArray(commands)&&commands.length<=30000)
      for(const mind of minds){
        const {seat,plan}=mind,arm=known[seat]
        for(const [o,d,how,chance,at,hash] of thoughts[seat]??[]){
          valid(plan.options.includes(o)&&Number.isInteger(d)&&d>=0&&d<STREAMS&&['end','out','look'].includes(how)&&
            chance>=0&&chance<=1&&Number.isInteger(at)&&/^[0-9a-f]{16}$/.test(hash))
          mind.done.set(key(o,d),{how,chance,at,hash})
        }
        if(arm!==undefined){
          valid(plan.options.includes(arm))
          decide(mind,arm)
        }
        weigh(mind)
      }
      for(const a of commands){
        const seat=game.turn
        valid(a&&typeof a==='object'&&game.act(a))
        if(seat!==human)played.add(seat)
        trace.push(a)
      }
      valid([...played].every(seat=>level==='plain'||openings[seat]!==undefined))
      state=game.state()
      if(raw.resigned===true&&state.phase==='playing')giveIn()
    }
    try{restore(raw)}
    catch(e){
      game.close()
      throw e
    }
    if(level==='plain')for(const seat of others)openings[seat]='base'

    // All threads think. One of them also plays, and keeps the plans of the rivals from turn to turn.
    const crew=new Set()
    let player=null,url=null,spent=0,finished=0
    function hire(){
      let t
      try{t=url?thread(url,match):inline(match)}
      catch(e){
        console.error(e)
        url=null
        t=inline(match)
      }
      crew.add(t)
      return t
    }
    function dismiss(t){
      crew.delete(t)
      if(player===t)player=null
      t.fire()
    }
    // Without threads the rivals take what looks best so far, or the opening that needs no thought.
    function giveUp(){
      url=null
      spare=undecided().length>0||spare
      settleNow()
      for(const t of [...crew])dismiss(t)
      watch()
    }
    function job(){
      for(const mind of minds)for(const [option,d] of mind.missing)
        if(!mind.asked.has(key(option,d)))return {mind,option,d}
    }
    async function think(t){
      t.idle=false
      for(let j;!closed&&crew.has(t)&&(t!==player||crew.size===1)&&(j=job());){
        const {mind,option,d}=j,name=key(option,d),began=performance.now()
        mind.asked.add(name)
        try{
          mind.done.set(name,await t.ask('think',{seat:mind.seat,option,stream:streams[mind.seat][d]}))
          spent+=performance.now()-began
          finished++
        }catch(e){
          mind.asked.delete(name)
          if(closed||!crew.has(t))return
          console.error(e)
          dismiss(t)
          if(++mind.failed>2)giveUp()
          else think(hire())
          return
        }
        if(closed)return
        weigh(mind)
        watch()
        // The next step of the choice may have work for threads that had none.
        for(const x of [...crew])if(x.idle)think(x)
      }
      t.idle=true
      if(!undecided().length)for(const x of [...crew])if(x!==(player??t))dismiss(x)
    }
    const ready=(async()=>{
      if(M.rivalThreads())try{url=await source()}catch(e){console.error(e)}
      if(closed)return
      if(!url)giveUp()
      else if(undecided().length)for(let i=crewSize();i&&url;i--)think(hire())
    })()

    // The thread that plays. After a reload, or when one has failed, the new one goes through the match so far. A rival
    // that cannot recall its plans makes new ones.
    async function seated(){
      await ready
      if(closed)throw Error('The match is over')
      if(!player){
        const t=player=[...crew].find(x=>x.idle)??[...crew][0]??hire()
        const arms=Object.fromEntries([...played].map(k=>[k,openings[k]]))
        t.up=played.size?t.ask('resume',{trace:[...trace],arms}).catch(e=>{
          if(t.dead)throw e
          console.error(e)
        }):null
      }
      const t=player
      await t.up
      return t
    }
    async function turn(seat){
      for(let i=0;;i++){
        try{return await (await seated()).ask('turn',{seat,arm:openings[seat],point:game.point()})}
        catch(e){
          if(closed)return []
          console.error(e)
          if(i>1)throw e
          if(player)dismiss(player)
          if(i)giveUp()
        }
      }
    }
    let queue=[],owner='',refused=0
    return {
      setup,sides,human,level,started,initial,openings,
      get state(){return state},
      get commands(){return trace.length},
      // True when the rivals had to do without threads, and so without thinking to the end.
      get spare(){return spare},
      get canUndo(){return !!before},
      // The rival who is to move has not made up its mind yet.
      get waiting(){return state.phase==='playing'&&game.turn!==human&&openings[game.turn]===undefined},
      // Whether the result is in the score sheet. A match counts once, however often it is loaded.
      get counted(){return counted},
      count(){counted=true},
      sideOf:seat=>(seat-human+sides)%sides,
      result:()=>game.result(),
      // How far the rivals are, or null when all of them have made up their minds. `seconds` is a guess.
      progress(){
        const list=undecided()
        if(!list.length)return null
        const sum=f=>list.reduce((n,m)=>n+f(m),0),total=sum(m=>m.plan.most),done=sum(m=>m.done.size)
        return {part:done/total,seats:list.map(m=>m.seat),
          seconds:finished>2?Math.ceil((total-done)*spent/finished/1000/Math.max(1,crew.size)):null}
      },
      // What a rival has chosen and what it thought of its chances, for the time after the match.
      choice(seat){
        const mind=minds.find(m=>m.seat===seat),arm=openings[seat]
        const seen=mind?[...mind.done].filter(([k])=>k.startsWith(arm+'|')).map(([,r])=>r.chance):[]
        return {arm,chance:seen.length?seen.reduce((a,x)=>a+x,0)/seen.length:null,playouts:mind?.done.size??0}
      },
      resign:()=>giveIn(),
      // The rivals stop thinking and take what looks best so far. A new thread is ready sooner than one that still
      // has to finish its playout.
      hurry(){
        settleNow()
        for(const t of [...crew])if(t!==player)dismiss(t)
        watch()
      },
      // The next command of the rival who is to move, or null when no rival is.
      async next(){
        const seat=game.turn,now=seat+'/'+state.round
        if(closed||state.phase!=='playing'||seat===human)return null
        if(owner!==now){
          owner=now
          queue=[]
          refused=0
        }
        // A rival has tried its commands out on the same board. If the match ever refuses one, the rival thinks again,
        // and at last it leaves the turn.
        if(refused>1)return {kind:'end'}
        if(!queue.length){
          await minds.find(m=>m.seat===seat)?.decided
          if(!closed)queue=await turn(seat)
          if(closed)return null
        }
        return queue.shift()??{kind:'end'}
      },
      // Carries out a command of the army that is to move. Returns {state,events}, or null if the rules forbid it.
      act(a){
        const seat=game.turn,point=seat===human&&['move','travel'].includes(a?.kind)?game.point():null
        const fog=JSON.stringify(state.fog),events=game.act(a)
        if(!events){
          if(seat!==human){
            queue=[]
            refused++
          }
          return null
        }
        trace.push(structuredClone(a))
        if(seat!==human)played.add(seat)
        state=game.state()
        // A step may be taken back as long as it has shown nothing new.
        before=point&&!state.side&&JSON.stringify(state.fog)===fog&&state.rng===point.s.rng?point:null
        return {state,events}
      },
      undo(){
        if(!before)return null
        game.back(before)
        trace.pop()
        before=null
        return state=game.state()
      },
      // Lets the rivals recall their plans while the player is still looking at a loaded board.
      warm(){if(played.size&&state.phase==='playing')seated().catch(e=>{if(!closed)console.error(e)})},
      store:()=>({rival:1,started,over:state.phase!=='playing',setup,openings:{...openings},...(resigned?{resigned}:{}),
        ...(counted?{counted}:{}),trace,
        thoughts:Object.fromEntries(minds.map(m=>[m.seat,[...m.done].map(([k,{how,chance,at,hash}])=>{
          const [o,d]=k.split('|')
          return [o,+d,how,chance,at,hash]
        })]))}),
      close(){
        closed=true
        for(const t of [...crew])dismiss(t)
        for(const m of minds)m.resolve()
        game.close()
      }
    }
  }

  // Finished matches per level: won, lost, and those that nobody won.
  const sheet='mistvale:rival:record'
  M.rivalScores=()=>{
    const scores=Object.fromEntries(options.level.map(k=>[k,[0,0,0]]))
    try{
      const raw=JSON.parse(localStorage.getItem(sheet)??'{}')
      for(const k of options.level)if(Array.isArray(raw[k])&&raw[k].length===3&&raw[k].every(n=>Number.isSafeInteger(n)&&n>=0))scores[k]=raw[k]
    }catch{ /* Without storage there is nothing to show. */ }
    return scores
  }
  M.countRival=match=>{
    const scores=M.rivalScores(),{phase,reason}=match.state
    if(phase==='playing'||match.counted)return
    match.count()
    scores[match.level][phase==='won'?0:reason==='timeout'||reason==='draw'?2:1]++
    try{localStorage.setItem(sheet,JSON.stringify(scores))}catch{ /* The match itself is not affected. */ }
  }

  // The last hundred matches stay in the browser's own database, so that a player can hand in a whole evening at once.
  // The saves of the campaigns need the smaller local storage for themselves. Without a database nothing is kept.
  const KEPT=100
  const shelf=(mode,use)=>new Promise((yes,no)=>{
    const open=indexedDB.open('mistvale:rival',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('matches')
    open.onerror=()=>no(open.error)
    open.onsuccess=()=>{
      const db=open.result
      try{
        const tx=db.transaction('matches',mode),request=use(tx.objectStore('matches'))
        tx.oncomplete=()=>yes(request.result)
        tx.onabort=()=>no(tx.error)
      }catch(e){no(e)}finally{db.close()}
    }
  })
  M.keptRivals=()=>shelf('readonly',list=>list.getAll())
  M.countKeptRivals=()=>shelf('readonly',list=>list.count()).catch(()=>0)
  // Keeps a record of store(). One that the player has given up counts from the third round on.
  M.keepRival=async raw=>{
    try{
      if(!raw.over&&raw.trace.filter(a=>a.kind==='end').length<2*raw.setup.config.sides)return
      const key=raw.started+'-'+raw.setup.salt
      await shelf('readwrite',list=>{
        const old=list.get(key)
        old.onsuccess=()=>{
          // A match ends once, however often its result is opened.
          if(old.result?.over)return
          list.put({...raw,kept:Date.now()},key)
          const keys=list.getAllKeys()
          keys.onsuccess=()=>{for(const k of keys.result.slice(0,-KEPT))list.delete(k)}
        }
        return old
      })
    }catch(e){console.warn('The match was not kept',e)}
  }
})()
