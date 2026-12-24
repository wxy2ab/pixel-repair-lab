// Shared presentation helpers. All interface symbols are local vector paths.
;(() => {
  'use strict'
  const M = globalThis.MV
  // The mobile shells handle downloads on the hosting document.
  M.downloadJSON = (name, text) => {
    const owner = window.frameElement?.hasAttribute('data-mistvale') ? parent.document : document
    const link = owner.createElement('a')
    link.href = URL.createObjectURL(new Blob([text], {type:'application/json'}))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const paths = {
    quill:'M3 21l12-12M7 17l.5-5C8 5 16 2 22 2c0 4-1 7-3 10l-5 1 3 1c-3 3-6 3-10 3zM3 3v5M.5 5.5h5M20 16v6m-3-3h6',
    dice:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7 7h1m8 0h1m-6 5h2m3 5h1M7 17h1',
    puzzle:'M5 5h5a3 3 0 1 1 5 0h5v5a3 3 0 1 0 0 5v5h-5a3 3 0 1 0-5 0H5v-5a3 3 0 1 1 0-5z',
    town:'M3 21V5h3v3h3V5h2v7h2V5h3v3h2V5h3v16H3ZM9 21v-3a3 3 0 0 1 6 0v3M12 2v3',
    pilot:'M2 8h20v9l-4 4H6l-4-4ZM12 8V4M10 2h4v2h-4zM7 12v2m10-2v2m-8 3h6',
    stop:'M6 4h4v16H6zM14 4h4v16h-4z',
    sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
    menu: 'M4 5h16M4 12h16M4 19h16',
    help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9c0-5 7-5 7-1 0 3-4 3-4 6M12 17v.5',
    plus: 'M5 12h14M12 5v14', minus:'M5 12h14', close:'M5 5l14 14M5 19 19 5',
    frame:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M9 12h6m-3-3v6',
    map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
    grid:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
    next:'M4 5l10 7-10 7zM18 5v14', play:'M6 5l12 7-12 7z',
    flag:'M5 22V3q3-3 7 0t8 0v11q-3 3-8 0t-7 0',
    book:'M12 6Q7 3 2 4v15q6-1 10 2 4-3 10-2V4q-5-1-10 2v15',
    recruit:'M6 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M3 20v-2q0-5 7-5 3 0 4 1M18 13v8m-4-4h8',
    end:'M3 6l6 6-6 6M11 6l6 6-6 6M21 5v14', check:'M3 12l6 6L21 5',
    undo:'M9 4l-6 6 6 6M3 10h10q8 0 8 10',
    blade:'M4 20l6-6M4 12l8 8M8 12 17 3l5-1-1 5-9 9zM4 18l2 2-2 2-2-2z',
    bow:'M3 3l18 18Q25 0 3 3ZM3 21 20 4m-5 0h5v5M8 16H4m4 0v4',
    heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    shield:'M12 2q4 3 9 3-1 13-9 17Q4 18 3 5q5 0 9-3ZM12 7v10',
    move:'M6 3h9l-1 7q0 3 6 5 3 1 2 5H3l1-8 2-2zM4 17h17M6 7h8m-6 4h4',
    target:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 1v6m0 10v6M1 12h6m10 0h6',
    turn:'M3 10a9 9 0 0 1 16-3l2 3M21 4v6h-6M21 14a9 9 0 0 1-16 3l-2-3M3 20v-6h6',
    gold:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 5l5 7-5 7-5-7z',
    home:'M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7M16 5V3h3v5',
    sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    dawn:'M2 16h20M5 20h14M6 16a6 6 0 1 1 12 0M12 2v4M2 6l3 3m14 0 3-3',
    moon:'M21 14A10 10 0 0 1 10 2a10 10 0 1 0 11 12ZM18 2v6m-3-3h6',
    star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
    crown:'M3 6l5 4 4-7 4 7 5-4-2 11H5zM6 21h12',
    fast:'M2 5l9 7-9 7zM12 5l9 7-9 7z',
    save:'M3 4h15l3 4v13H3zM7 4v6h9V4M7 21v-6h10v6',
    load:'M12 15V2m-5 8 5 5 5-5M3 15v6h18v-6',
    info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v6M12 7v.5',
    bag:'M5 10V8a7 5 0 0 1 14 0v2l2 2v8q0 2-2 2H5q-2 0-2-2v-8l2-2zM5 10h14m-9 0v3h4v-3M7 16h10v6H7z',
    surface:'M1 19 9 5l4 7 3-5 7 12zM6 11l3 2 3-2m1 1 3 5',
    cave:'M1 20 3 10l7-7 8 3 5 14h-7v-6l-4-4-4 4v6z',
    sky:'M6 19a5 5 0 0 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9zM12 15V6m-3 3 3-3 3 3',
    portal:'M3 20h18M5 20V9a7 7 0 0 1 14 0v11M12 17V8m-3 3 3-3 3 3',
    scroll:'M5 5q0-3 3-3h11q2 0 2 3v2h-4M5 5v12m12 2V5q0-3 2-3M2 17h12v2q0 3 3 3H5q-3 0-3-3zM9 8l4 4m0-4-4 4',
  }
  M.icon = k => '<svg class="ic ' + k + '" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>'
  M.index = u => ['leader','infantry','archer','priest','rider','mage'].indexOf(u.type) + 6*M.armyIndex(u)
  const clans = new Image()
  clans.src = 'art/clans.png'
  M.frameFor = u => {
    if(M.specialistUnits?.includes(u.type))return {image:M.specialistArt(u,false),rect:[0,0,80,80]}
    if(M.creatures?.[u.type])return {image:M.beastSprite(u),rect:[0,0,80,80]}
    const i=M.clanUnits.indexOf(u.tideLord?'siren':M.books[u.bookLord]?.art??u.type)
    if(i<0||!clans.naturalWidth)return null
    const w=clans.naturalWidth/4,h=clans.naturalHeight/4
    return {image:clans,rect:[i%4*w,Math.floor(i/4)*h,w,h]}
  }
  // Personal heraldry stays the same across qualities, promotions and bonds.
  const crests={
    amber:{regent:'crown',odan:'surface',feye:'bow',mira:'shield',sol:'sky',lark:'blade',ves:'scroll',
      bran:'flag',ryn:'target',alen:'heal',lyra:'star',syl:'moon',ilia:'sun',cael:'move',durn:'cave',
      briga:'dawn',naro:'portal',neva:'sound',toru:'town',kiri:'frame',aela:'fast',orik:'pilot'},
    violet:{sethi:'star',enno:'sun',nalia:'heal',loven:'moon',fiora:'fast',tamu:'scroll',herro:'shield',
      reesha:'dawn',kolan:'sky',corven:'bow'},
    azure:{redon:'shield',saven:'move',ivny:'blade',velan:'target',tavi:'heal',korm:'flag',berko:'surface',
      heisa:'moon',lotu:'town',yalna:'sky'},
    jade:{sira:'map',garr:'town',maeli:'dawn',vein:'book',haro:'portal',nemi:'move',vora:'cave',yuno:'bag',tess:'flag'},
  }
  const insignia = new Map()
  for(const [color,group] of Object.entries(crests))for(const [hero,symbol] of Object.entries(group)){
    insignia.set(hero,`<span class="personal-seal ${color}" aria-hidden="true">${M.icon(symbol)}</span>`)
  }
  M.portrait = (u,template=u.hero?.id) => {
    if(M.specialistUnits?.includes(u.type))return M.specialistArt(u,true)
    if(M.creatures?.[u.type])return M.beastPortrait(u)
    const extra=M.clanUnits.indexOf(u.tideLord?'siren':M.books[u.bookLord]?.art??u.type)
    // Every lord wears the crown, whatever its unit is called. Many goals speak of lords.
    const seal=insignia.get(u.type==='leader'||u.tideLord||u.bookLord?'regent':template)??''
    if(extra>=0)return '<i class="portrait clan" style="background-position:'+(extra%4*100/3)+'% '+(Math.floor(extra/4)*100/3)+'%">'+seal+'</i>'
    const i = M.index(u)
    return '<i class="portrait" style="background-position:' + (i%4 * 100/3) + '% ' + (Math.floor(i/4)*50) + '%">'+seal+'</i>'
  }
  let ctx, gain, ambience
  function tone(freq, duration, vol, type='sine', delay=0, end=freq) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), start = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(freq,start)
    osc.frequency.exponentialRampToValueAtTime(end,start + duration)
    g.gain.setValueAtTime(.0001,start)
    g.gain.exponentialRampToValueAtTime(vol,start + Math.min(.03,duration/6))
    g.gain.exponentialRampToValueAtTime(.0001,start + duration)
    osc.connect(g).connect(gain)
    osc.start(start); osc.stop(start+duration)
  }
  function birds() {
    if (!ctx || ctx.state !== 'running' || document.hidden || !M.soundOn) return
    const f = Math.random() * 250 + 980
    tone(f, .28,.014,'sine',0,f*1.6)
    tone(f*1.4,.4,.012,'sine',.18,f)
    for (const hz of [146.83,220,293.66]) tone(hz,6,.012,'sine',.3,hz*.997)
  }
  M.enableSound = () => {
    if (!M.soundOn || !window.AudioContext) return
    if (!ctx) {
      ctx = new AudioContext()
      gain = ctx.createGain()
      gain.connect(ctx.destination)
      ambience = setInterval(birds,12000)
      birds()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(()=>{})
  }
  M.toggleSound = on => {
    M.soundOn = on
    M.enableSound()
    if (gain) gain.gain.value = on ? 1 : 0
    if (!on) clearInterval(ambience)
    else if (ctx) { clearInterval(ambience); ambience=setInterval(birds,12000) }
  }
  const melodies = {
    won:[293,370,440,587,740,880], lost:[293,261,220,164],
    turn:[330,494,660], recruit:[440,554,660], capture:[392,523,784],
    promote:[494,622,740,988], heal:[587,880], select:[520],
    restore:[523,784,1046], buff:[440,554,659], debuff:[415,329,246],
    treasure:[659,988,1319], bond:[392,494,587,784], fragment:[523,659],
    assembled:[523,659,784,1046,1319], outpost:[330,494,659], city:[262,392,523,659,784],
    contested:[392,330,262],
  }
  M.sound = k => {
    if (!ctx || !M.soundOn || document.hidden) return
    if (k==='move') tone(120,.11,.06,'triangle',0,45)
    if (k==='strike') {tone(160,.2,.15,'triangle',0,38);tone(1400,.18,.038,'sawtooth',0,370)}
    if (k==='crit'||k==='precision') {
      tone(205,.27,.19,'triangle',0,38)
      tone(1720,.18,.042,'sawtooth',0,290)
      if(k==='precision'){tone(880,.33,.063,'sine',.035);tone(1320,.46,.042,'sine',.11)}
    }
    if (k==='fire'||k==='stone'||k==='shot')tone(305,.31,.095,'triangle',0,54)
    if (k==='storm')tone(1230,.32,.031,'sawtooth',0,130)
    if (k==='eclipse')tone(98,.38,.091,'triangle',0,395)
    if (k==='miss') tone(390,.2,.04,'triangle',0,125)
    if (melodies[k]) melodies[k].forEach((f,i)=>tone(f,k==='select'?.14:.65,.062,'sine',i*.095))
  }
})()
