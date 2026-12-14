// Campaign journals are derived from the validated book and chapter decisions.
;(() => {
  'use strict'
  const M=globalThis.MV
  const realms=T=>T(['地表','地下','天空'],['Surface','Depths','Sky'])
  function memories({s,L,T,icon}){
    if(!s.chapter)return ''
    const log=M.decisions(s)
    const count=M.legacy(s)
    return `<details class="memories"><summary>${icon('book')} ${T('往章手记','Earlier chapters')} · ${s.chapter}</summary>
      ${log.map((decision,i)=>{
        const ch=s.config.book.chapters[i]
        return `<h4>${i+1}　${L(ch.title)}</h4>
          <p>${L(ch.ending)}</p><b>${L(decision.name)}</b><p>${L(decision.next)}</p>`
      }).join('')}</details>
      <div class="legacy-effects">${Object.entries(count).map(([id,n])=>`<span>${icon('star')} ${L(M.storyPerks[id])} × ${n}</span>`).join('')}</div>`
  }
  function posts({s,L,T,btn,icon}){
    const map=M.mapOf(s)
    const u=s.units.find(unit=>unit.id===s.mission.carrier)
    return `<h3>${icon('flag')} ${L(M.missionKind[map.quest.kind])} · ${M.missionProgress(s).current}/2</h3>
      <p>${L(M.missionHelp[map.quest.kind])}</p>
      <div class="posts">${map.sites.map((p,i)=>{
        if(s.fog&&!M.explored(s,p))return btn('layer:'+p.z,`<em>${i+1}</em><div>${L(p.name)}<small>${realms(T)[p.z]} · ${M.surveyDirection(map,p,T)} · ${T('待探索','Unexplored')}</small></div>${icon('map')}`)
        const checked=M.siteDone(s,i)
        return btn('post:'+i,`<em>${checked?'✓':i+1}</em><div>${L(p.name)}<small>${realms(T)[p.z]} · ${p.x+1}, ${p.y+1}</small></div>${icon('target')}`,checked?'reached':'')
      }).join('')}</div>
      ${u?btn('carrier',icon('target')+T('护送队 · ','Escort · ')+L(M.stats(u).name)+' · '+realms(T)[u.z]):''}
      <h3>${icon('turn')} ${T('胜利条件','Victory conditions')}</h3><p>${L(map.goal)}</p>`
  }
  function showJournal(ui,turning){
    const {s,L,T,btn,icon,box}=ui
    const book=s.config.book, i=s.chapter, ch=book.chapters[i]
    const last=M.decisions(s).at(-1), reward=i&&M.items[M.previousReward(s)]
    const intro=turning?'':`<div class="story-cover landscape realm${['wood','ridge','tide','moor'].indexOf(ch.biome)}">
      <small>${L(book.title)}　·　${i+1} / ${book.chapters.length}</small><b>${L(ch.title)}</b></div>
      ${last?`<div class="carry-note"><b>${L(last.name)}</b><p>${L(last.next)}</p>
      <small>${T('上章任务奖励','Last quest reward')} · ${L(reward.name)} × 1${last.route?'　·　'+L(M.bridges[last.route.crossing])+' / '+L(M.missionKind[last.route.kind]):''}</small></div>`:''}
      <p>${L(ch.opening)}</p>`
    box('journal',turning?T('新的线索','A new clue'):T('任务手记','Quest journal'),`
      ${intro}
      ${s.mission.seen?`<div class="clue">${icon('quill')} ${L(ch.turning)}</div>`:''}
      ${posts(ui)}
      ${!turning&&s.phase==='won'?`<h3>${T('尾声','Epilogue')}</h3><p>${L(ch.ending)}</p>`:''}
      ${!turning?memories(ui):''}
      ${s.phase==='playing'?btn('close',T('返回战场','To the field')+icon('end'),'gold'):btn('result',T('查看结算','Chapter result'),'gold')}`)
  }
  function storyResult(ui,choice){
    const {s,L,T,btn,icon}=ui
    const ch=s.config.book.chapters[s.chapter]
    if(!ch.choices.length)return memories(ui)+btn('author',icon('quill')+T('创作新故事','Write another story'))
    const active=M.legacy(s)
    const prize=M.items[M.missionRewards[M.mapOf(s).quest.kind]]
    return `<h3>${icon('quill')} ${T('决定下一章','A choice for the road')}</h3>
      <p>${T('任务奖励','Quest reward')} · ${L(prize.name)} × 1<br>${T('选择一项传承，从下一章起生效，同类最多叠加三次。领主和随行老兵的训练也会保留。','Choose a lasting perk from the next chapter onward. Each stacks up to three times. Your lord and returning veterans keep their training.')}</p>
      <div class="legacies">${ch.choices.map((v,i)=>btn('legacy:'+i,
        icon(choice===i?'check':'star')+`<div>${L(v.name)}<small>${L(M.storyPerks[v.perk])}${active[v.perk]===3?T(' · 已满',' · Max'):''}</small>
        ${v.route?`<small>${T('下章','Next')} · ${L(M.bridges[v.route.crossing])} / ${L(M.missionKind[v.route.kind])}</small>`:''}</div>`,choice===i?'chosen':'')).join('')}</div>`
  }
  Object.assign(M,{showJournal,storyResult})
})()
