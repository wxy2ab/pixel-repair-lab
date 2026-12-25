;(() => {
  'use strict'
  const M=globalThis.MV

  M.showPack=function(ui,{tab='all',replace=false,report}={}){
    const {s,selected:u,T,L,icon,portrait,token,btn,box,dialog,where,active,drawTokens}=ui
    const troops=s.units.filter(v=>!v.side), find=id=>troops.find(v=>v.id===id)
    const name=v=>L(M.stats(v).name)
    const location=v=>where(v.z)+' · '+(v.x+1)+', '+(v.y+1)
    const itemName=id=>L(M.items[id].name)
    const tabs={all:T('全部','All'),use:T('物品','Items'),normal:T('普通装备','Standard'),hero:T('英雄装备','Hero gear')}
    const ids=Object.keys(M.items).filter(id=>s.bag[id])
    const groups={all:ids}
    for(const key of ['use','normal','hero'])groups[key]=ids.filter(id=>M.packCategory(id)===key)
    const gear=[...groups.normal,...groups.hero]
    const enabled=gear.some(id=>M.usable(s,u,id))&&active
    const locked=M.gearLocked(u),remote=s.supply&&M.supplyReason(s,{kind:'equip',id:u.id})
    const line=(id,worn=false)=>{
      const item=M.items[id], equip=item.kind==='equip',march=s.supply&&M.supplyNote(s,id)
      const label=worn?T('卸下','Remove'):equip?T('装备','Equip'):T('使用','Use')
      const suggest=equip&&!worn?btn('recommend:'+id,T('推荐','Suggest'),'suggest',!active):''
      return `<div class="entry ${item.rare?'rare':''} ${worn?'equipped':''}">
        ${token(id)}<b>${itemName(id)} <span class="stock">${worn?T('已装备','Equipped'):'×'+s.bag[id]}</span></b>
        <span class="pack-actions">${suggest}${btn((worn?'unequip':item.kind)+':'+id,label,'',!active||(worn?locked||remote:!M.usable(s,u,id)))}</span>
        <small>${L(item.desc)}${march?T('',' ')+L(march):''}</small></div>`
    }
    const change=(old,item)=>old?itemName(old)+' → '+itemName(item):itemName(item)
    function receipt(){
      if(!report)return ''
      const {scope,events}=report
      const changes=events.filter(e=>e.kind==='item')
      const result=changes.map(e=>{
        const v=find(e.id)
        return `<div>${token(e.item)}<span><b>${name(v)}</b> · ${change(e.previous,e.item)}
          <small>${location(v)} · ${L(e.reason)}</small></span></div>`
      }).join('')
      const hint=scope==='all'&&!replace&&troops.every(v=>v.gear)?
        T('全队都已穿戴。勾选「允许全队换装」可重新匹配。','All slots are filled. Allow team swaps to look for upgrades.'):
        T('没有更合适的装备。自动换装会保留当前生命和移动点。','No safe upgrades. Auto-equip preserves current HP and movement.')
      const summary=T('已装备 '+changes.length+' 名角色','Equipped '+changes.length+' units')
      return `<section class="pack-receipt" role="status">${changes.length>1?
        `<details><summary>${summary} · ${T('查看明细','Details')}</summary>${result}</details>`:result||hint}</section>`
    }
    const empty=ids.length?T('此分类暂无物品。','Nothing in this category yet.'):
      T('背包里还没有道具。停在物品上即可拾取。','Your pack is empty. Stop on an item to collect it.')
    box('bag',T('远征背包','Expedition pack'),`
      <div class="pack-roster-title">${T('点头像选择角色','Pick a wearer')}
        <span>${T('已装备','Equipped')} ${troops.filter(v=>v.gear).length}/${troops.length}</span></div>
      <div class="recipients">${troops.map(a=>{
        const label=[name(a),location(a),a.gear&&itemName(a.gear)].filter(Boolean).join(' · ')
        return `<button class="${a.gear?'has-gear':''}" title="${label}" aria-label="${label}" data-do="recipient:${a.id}" aria-pressed="${a===u}">${portrait(a)}</button>`
      }).join('')}</div>
      <h3 class="pack-owner"><span>${name(u)} · ${where(u.z)}</span>
        <span>HP ${u.hp}/${M.stats(u).hp}</span><span>SP ${M.skillPoints(u)}/${M.skillCap(u)}</span></h3>
      ${u.tonic?`<p class="pack-tonic">${token(u.tonic.item)} ${itemName(u.tonic.item)} · ${T('持续至第 '+u.tonic.until+' 轮结束，暂不能再用战斗药剂。','Active through round '+u.tonic.until+'. Wait for it to expire before using a new combat tonic.')}</p>`:''}
      ${u.gear?line(u.gear,true):''}
      ${locked?`<p>${T('已行动，恢复行动后才能换装或卸下。','Refresh this unit’s action before swapping or removing gear.')}</p>`:
        remote&&(u.gear||gear.length)?`<p>${T('不能换装：','No change of gear: ')}${L(remote)}${T('。','.')}</p>`:''}
      <div class="pack-auto">
        ${btn('autoGear:unit',icon('shield')+T('自动装备','Auto-equip'),'',!enabled)}
        ${btn('autoGear:all',icon('flag')+T('全队自动装备','Equip all'),'',
          !active||(!gear.length&&!(replace&&troops.some(v=>v.gear))))}
      </div>
      <div class="pack-mode">
        <button data-do="gearMode" role="checkbox" aria-checked="${replace}">${icon('check')}${T('允许全队换装','Allow team swaps')}</button>
        <span>${replace?T('仅换更合适的装备','Upgrades only'):T('全队只补空位','Fill empty slots only')}</span>
      </div>
      ${receipt()}
      <div class="pack-tabs" role="group" aria-label="${T('背包分类','Categories')}">
        ${Object.entries(tabs).map(([key,title])=>`<button data-do="bagTab:${key}" aria-pressed="${key===tab}">
          ${title} <span>${groups[key].length}</span></button>`).join('')}
      </div>
      ${groups[tab].map(id=>line(id)).join('')||`<p>${empty}</p>`}
      <div class="row">${btn('chart',icon('scroll')+T('藏宝图','Map'))}${btn('collection',T('道具图鉴','Item guide'))}</div>`)
    drawTokens()
    const receiptBox=dialog.querySelector('.pack-receipt')
    if(receiptBox)receiptBox.scrollIntoView({block:'nearest'})

    function refit(scope,id,item){
      if(!active)return
      ui.act({kind:'autoEquip',scope,id,item,replace},fresh=>{
        fresh.bag(fresh.selected,{tab,replace,report:{scope,events:fresh.events}})
      })
    }
    function recommend(item){
      const scroll=dialog.scrollTop
      const candidates=M.gearCandidates(s,item).slice(0,3)
      const card=({unit:v,reason},i)=>`<article class="pack-candidate">
        ${portrait(v)}<div><b>${i===0?`<em>${T('首选','Best fit')}</em>`:''}${name(v)}</b>
          <small>${L(M.roles[M.formation(v)])} · ${location(v)}</small></div>
        ${btn('acceptGear:'+v.id+':'+item,T('为其装备','Equip'),i?'':'gold')}
        <p>${L(reason)}<br><span>${v.gear?T('将换下','Replaces ')+itemName(v.gear):
          T('装备栏空闲','Empty slot')}${v.acted?T(' · 已行动，穿戴后暂时锁定',' · Spent, gear will lock'):''}</span></p>
      </article>`
      const none=item==='crown'&&troops.some(v=>v.gear===item)?
        T('已有角色佩戴王冠，全军加成不会叠加。','A crown is already active. The army bonus does not stack.'):
        T('暂无合适人选。'+(s.supply?'补给送不到的角色、':'')+'已锁定的装备、已有更优装备或换装会损失生命或移动点的角色不参与推荐。',
          'No suitable wearer. Suggestions skip '+(s.supply?'units out of supply, ':'')+'locked gear, equal or better gear and swaps that would cost current HP or movement.')
      box('gearPick',T('推荐人选','Suggested wearers'),`
        <div class="pack-focus">${token(item)}<b>${itemName(item)}</b></div>
        <p>${L(M.items[item].desc)}</p>
        ${candidates.map(card).join('')||`<p>${none}</p>`}
        ${btn('backToBag',T('返回背包','Back to pack'))}`)
      drawTokens()
      ui.bind(e=>{
        const [op,id,key]=e.target.closest('[data-do]')?.dataset.do.split(':')||[]
        if(op==='backToBag'){
          e.stopPropagation()
          ui.bag(u,{tab,replace})
          dialog.scrollTop=scroll
        }else if(op==='acceptGear'&&key===item&&candidates.some(c=>c.unit.id===+id)){
          e.stopPropagation()
          refit('unit',+id,item)
        }
      })
    }
    ui.bind(e=>{
      const [op,arg]=e.target.closest('[data-do]')?.dataset.do.split(':')||[]
      switch(op){
        case 'recipient':ui.bag(find(+arg),{tab,replace});break
        case 'bagTab':ui.bag(u,{tab:arg,replace});break
        case 'gearMode':ui.bag(u,{tab,replace:!replace});break
        case 'autoGear':refit(arg,u.id);break
        case 'recommend':recommend(arg);break
        default:return
      }
      e.stopPropagation()
    })
  }
})()
