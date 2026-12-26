import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Locale } from '../../src/shared/types'
import { playGameSound } from '../../src/web/challengeSound'
import { ACHIEVEMENTS, progress, type Journal } from '../../src/web/minigames/hero-towers/achievements'
import { REWARDS, rewardSlot, REWARD_BY_ID, changeWardrobe, readWardrobe, isLegendary, SKIN_THEMES, skinTheme, type Reward, type RewardKind, type Wardrobe } from '../../src/web/minigames/hero-towers/rewards'
import { HERO_WEAPONS } from '../../src/web/minigames/hero-towers/heroWeapons'
import { TOWER_WEAPONS } from '../../src/web/minigames/hero-towers/towerArmory'
import { HEROES } from '../../src/web/minigames/hero-towers/hero'
import { TOWERS } from '../../src/web/minigames/hero-towers/towers'
import { towerUnlockLevel } from '../../src/web/minigames/hero-towers/levels'
import { readCleared } from '../../src/web/minigames/hero-towers/ratings'
import { GameIcon } from '../../src/web/minigames/hero-towers/icons'
import { useEdition } from './edition'
import './rewards.css'

const grants = new Map(ACHIEVEMENTS.map(a => [a.id,a]))
const category = {
  zh:{all:'全部',hero:'英雄皮肤',tower:'防御塔皮肤',castle:'城堡外观',kill:'击杀特效',aura:'英雄光环'},
  en:{all:'All',hero:'Hero skins',tower:'Tower skins',castle:'Castle looks',kill:'Kill effects',aura:'Auras'},
}
const who = (r: Reward, locale: Locale) => r.hero ? HEROES[r.hero].name[locale] :
  r.tower ? TOWERS[r.tower].name[locale] : category[locale][r.kind]
const palette = (r:Reward) => ({'--dye':r.colors[0],'--trim':r.colors[1],'--glint':r.colors[2]} as CSSProperties)
// The thumbnail sheet holds ten to a row, in the order of the reward table.
const rows = Math.ceil(REWARDS.length/10)
const isOpen = (j:Journal,id:string) => Object.hasOwn(j.unlocked,id)
const weaponName = (r:Reward) => r.hero ? HERO_WEAPONS[r.hero][r.variant] : r.tower ? TOWER_WEAPONS[r.tower]?.[r.variant] : undefined

export function useWardrobe(journal:Journal, locale:Locale) {
  const [state,set] = useState(() => readWardrobe(journal))
  const [item,show] = useState<Reward>()
  const [volatile,warn] = useState(false)
  const pending = REWARDS.filter(r => isOpen(journal,r.id) && !state.claimed.includes(r.id)).length
  function change(action: Parameters<typeof changeWardrobe>[0], id?:string) {
    const result = changeWardrobe(action,id)
    set(result.state)
    warn(!result.saved)
    playGameSound(action === 'equip' ? 'prism' : action === 'unequip' ? 'pick' : 'upgrade')
  }
  const warning = volatile && <small role="alert">{locale === 'zh' ? '浏览器未能保存，换装仅在本次游戏中生效。' : 'Storage unavailable. Changes last for this session only.'}</small>
  return {locale,journal,state,item,show,pending,change,warning}
}
type Closet = ReturnType<typeof useWardrobe>

function status(id:string, state:Wardrobe, journal:Journal, zh:boolean) {
  if (state.equipped.includes(id)) return zh ? '已装备' : 'Equipped'
  if (state.claimed.includes(id)) return zh ? '已领取' : 'Owned'
  if (isOpen(journal,id)) return zh ? '可领取' : 'Claim'
  return zh ? '预览' : 'Preview'
}

export function Chest() {
  return <svg className="reward-chest" width="30" height="28" viewBox="0 0 48 44" aria-hidden="true">
    <g stroke="#45221e" strokeWidth="2" strokeLinejoin="round">
      <path fill="#99412c" d="M4 20V12q0-7 7-7h26q7 0 7 7v8Z"/>
      <path fill="#ef8046" d="M4 20v18l20 3 20-3V20Z"/>
      <path fill="#ffcb58" d="M8 5h6v33H8zm26 0h6v33h-6z"/>
      <path fill="#fbd588" d="M2 16h44v7H2z"/>
      <path fill="#fff2a5" d="M18 16h12v12l-6 4-6-4z"/>
    </g><path fill="#723423" d="M24 19l3 3-3 6-3-6z"/>
    <path fill="#fff4bd" d="m36 0 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>
  </svg>
}

export function RewardLink({closet,id}:{closet:Closet;id:string}) {
  const {state,locale,journal,show} = closet
  const r = REWARD_BY_ID.get(id)!
  return <button type="button" className="hall-reward" style={palette(r)} data-claim={isOpen(journal,id) && !state.claimed.includes(id)}
    onClick={()=>show(r)}>
    <GameIcon name={r.hero ? HEROES[r.hero].icon : r.tower ?? ({castle:'castle',kill:'lightning',aura:'halo'} as Record<string,string>)[r.kind]} size={17}/>
    <span>{who(r,locale)} · {r.name[locale]}</span>
    <b>{status(id,state,journal,locale === 'zh')} ›</b>
  </button>
}

export function RewardVault({closet}:{closet:Closet}) {
  const {state,locale,journal,pending,show,change,warning} = closet
  const zh = locale === 'zh'
  const [kind, choose] = useState<'all' | RewardKind>('all')
  const [filter, select] = useState('all')
  const [query,search] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const results = useMemo(() => {
    const q = query.toLowerCase().trim()
    function rank(r:Reward) {
      if (state.equipped.includes(r.id)) return 1
      if (state.claimed.includes(r.id)) return 2
      return isOpen(journal,r.id) ? 0 : 3
    }
    return REWARDS.filter(r => {
      if (kind !== 'all' && r.kind !== kind) return false
      if (filter === 'legendary' && !isLegendary(r)) return false
      if (filter === 'claim' && rank(r) !== 0 || filter === 'equipped' && rank(r) !== 1 ||
          filter === 'owned' && !state.claimed.includes(r.id) || filter === 'locked' && rank(r) !== 3) return false
      const a = grants.get(r.id)!
      const weapon = weaponName(r)
      return [r.name[locale],who(r,locale),a.title[locale],category[locale][r.kind],
        weapon?.[locale],weapon && SKIN_THEMES[skinTheme(r)][locale]].join(' ').toLowerCase().includes(q)
    }).sort((a,b) => rank(a)-rank(b))
  }, [kind,filter,state,journal,locale,query])
  useEffect(() => { if (list.current) list.current.scrollTop = 0 },[kind,filter,query])
  return <div className="reward-vault">
    <div className="reward-tools">
      <div className="reward-kinds">
        {(['all','hero','tower','castle','kill','aura'] as const).map(k =>
          <button type="button" key={k} className="reward-kind" data-kind={k} aria-pressed={kind===k}
            onClick={()=>choose(k)}>{category[locale][k]}</button>)}
      </div>
      <div className="reward-find">
        <select aria-label={zh?'领取状态':'Reward status'} value={filter} onChange={e=>select(e.target.value)}>
          <option value="all">{zh?'全部状态':'Any status'}</option>
          <option value="legendary">{zh?'传奇皮肤':'Legendary'}</option>
          <option value="claim">{zh?'可领取':'Unclaimed'}</option>
          <option value="owned">{zh?'已领取':'Owned'}</option>
          <option value="equipped">{zh?'已装备':'Equipped'}</option>
          <option value="locked">{zh?'未解锁':'Locked'}</option>
        </select>
        <input type="search" placeholder={zh?'搜索奖励、英雄或成就':'Find a reward, hero or award'} aria-label={zh?'搜索奖励':'Search rewards'} value={query} onChange={e=>search(e.target.value)}/>
      </div>
      <button type="button" className="reward-all" disabled={!pending} onClick={()=>change('claim-all')}>
        {zh?'一键领取':'Claim all'}{pending>0 && ' · '+pending}
      </button>
    </div>
    <div className="reward-count">
      <span>{zh?'已领取 ':'Owned '}<b>{state.claimed.length} / {REWARDS.length}</b>　{zh?'已装备 ':'Equipped '}<b>{state.equipped.length}</b></span>
      {warning || <small>{zh?'仅改变外观，不增加属性':'Cosmetics only. Stats stay the same.'}</small>}
    </div>
    <div className="reward-cards" ref={list}>
      {results.map(r => {
        const index = REWARDS.indexOf(r)
        const owned = state.claimed.includes(r.id), worn = state.equipped.includes(r.id)
        const eligible = isOpen(journal,r.id)
        return <button type="button" key={r.id} style={palette(r)}
          className="reward-tile" data-id={r.id} data-legendary={isLegendary(r)} data-state={worn?'equipped':owned?'owned':eligible?'ready':'locked'}
          onClick={()=>show(r)}>
          <span className="tile-mark">{!eligible ? <GameIcon name="seal" size={13}/> : worn ? '✓ ' : ''}{status(r.id,state,journal,zh)}</span>
          {isLegendary(r) && <span className="tile-legend" aria-label={zh?'传奇':'Legendary'} title={zh?'传奇':'Legendary'}>
            <svg viewBox="0 0 26 24" width="22" height="21" aria-hidden="true"><path fill="#ffdd80" d="M2 6l6 5 5-9 5 9 6-5-3 12H5Zm3 14h16v2H5Z"/><path fill="#934127" d="m13 9 3 4-3 4-3-4Z"/></svg>
          </span>}
          <span className="tile-display"><i aria-hidden="true" style={{backgroundPosition:(index%10)*100/9+'% '+Math.floor(index/10)*100/(rows-1)+'%',backgroundSize:'1000% '+rows*100+'%'}}/></span>
          <b>{r.name[locale]}</b><small>{who(r,locale)}</small>
        </button>
      })}
      {!results.length && <div className="hall-empty">
        <Chest/><p>{zh?'这里暂时没有符合条件的奖励。':'No rewards match this selection.'}</p>
        <button onClick={()=>{choose('all');select('all');search('')}}>{zh?'查看全部奖励':'Show all rewards'}</button>
      </div>}
    </div>
  </div>
}

export function RewardDetail({closet,item}:{closet:Closet;item:Reward}) {
  const {state,locale,journal,change,show,warning} = closet
  const zh = locale === 'zh'
  const ref = useRef<HTMLDialogElement>(null)
  const { RewardPreview: Preview } = useEdition()
  const a = grants.get(item.id)!
  const unlocked = isOpen(journal,a.id)
  const active = state.equipped.map(id => REWARD_BY_ID.get(id)!).find(r=>rewardSlot(r)===rewardSlot(item))
  const equipped = active?.id === item.id
  const owned = state.claimed.includes(item.id)
  const [received,setReceived] = useState(false)
  useEffect(()=>{
    const dlg = ref.current!
    dlg.showModal()
    return () => dlg.close()
  },[])
  const close = () => show(undefined)
  const target = item.hero || item.tower ? ' · ' + who(item,locale) : ''
  const weapon = weaponName(item)
  const heroAt = item.hero && HEROES[item.hero].unlock
  const towerAt = item.tower && towerUnlockLevel(item.tower)
  const unlockHint = heroAt && !Object.hasOwn(readCleared(),heroAt)
    ? (zh ? `通关主线第 ${heroAt} 关后，${who(item,locale)}将加入队伍。` : `Clear story level ${heroAt} to recruit ${who(item,locale)}.`)
    : towerAt && towerAt > 1 ? (zh ? `主线第 ${towerAt} 关起可建造。` : `Available from story level ${towerAt}.`) : ''
  return <dialog className="reward-detail" data-legendary={isLegendary(item)} style={palette(item)} ref={ref} aria-labelledby="reward-title"
    onCancel={close} onKeyDown={e=>{if(e.key==='Escape') e.stopPropagation()}}
    onClick={e=>{if(e.target===e.currentTarget) close()}}>
    <div className="reward-inside">
      <button type="button" autoFocus className="reward-close" onClick={close} aria-label={zh?'关闭':'Close'}>×</button>
      <Preview item={item} zh={zh}/>
      <div className="reward-copy">
        <div className="reward-label">{isLegendary(item) && <b>{zh?'传奇':'Legendary'}</b>}{category[locale][item.kind]}{target}</div>
        <h2 id="reward-title">{item.name[locale]}</h2>
        {weapon && <div className="reward-weapon"><GameIcon name="sword" size={19}/>{weapon[locale]}
          <span>{SKIN_THEMES[skinTheme(item)][locale]}{zh?'法阵':' sigil'}</span>
        </div>}
        <div className="reward-origin">
          <b>{unlocked ? '✓ ' : ''}{a.title[locale]}</b>
          <p>{(!unlocked && a.hint ? a.hint : a.description)[locale]}</p>
          {!unlocked && <div className="hall-meter"><progress max={a.target} value={progress(journal,a)}/>{progress(journal,a)} / {a.target}</div>}
        </div>
        <div role="status" className="reward-current">
          {equipped ? (zh?'✓ 已装备':'✓ Equipped') : received ? (zh?'✓ 领取成功':'✓ Claimed') :
            active ? (zh?'当前装备 · ':'Equipped · ')+active.name[locale] : owned ? (zh?'已领取':'Owned') :
            !unlocked ? (zh?'完成上方成就后可领取':'Complete this achievement to claim') : (zh?'奖励待领取':'Ready to claim')}
        </div>
        {owned ? <button className="reward-equip" type="button" aria-pressed={equipped}
          onClick={()=>{change(equipped?'unequip':'equip',item.id);setReceived(false)}}>
          {equipped ? (zh?'卸下':'Unequip') : active ? (zh?'替换装备':'Replace') : (zh?'装备':'Equip')}</button> :
          <button type="button" className="reward-claim" disabled={!unlocked}
            onClick={()=>{change('claim',item.id);setReceived(true)}}>{unlocked ? (zh?'领取奖励':'Claim reward') : (zh?'未解锁':'Locked')}</button>}
        {warning || <small>{unlockHint} {zh?'仅改变外观，进入战场时生效。':'Cosmetic only. Applies when entering battle.'}</small>}
      </div>
    </div>
  </dialog>
}
