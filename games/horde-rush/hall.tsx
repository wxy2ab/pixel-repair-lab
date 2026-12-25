import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { playGameSound } from '../../src/web/challengeSound'
import { GRADES } from '../../src/web/minigames/horde-rush/grades'
import { StarSign } from '../../src/web/minigames/horde-rush/stars'
import { ACHIEVEMENTS, marksIn, type Achievement, type Category, type AchievementBook } from './achievements'
import { missions, mission, type EndlessOptions } from './campaign'
import { difficulties } from './siege'
import { Medal, Banner } from './seals'
import { REWARDS, changeWardrobe, grantById, readWardrobe, rewardById, slots, type Action, type Reward } from './rewards'
import { Insignia, RewardPreview, paintVars } from './rewardPreview'
import './hall.css'

const groups: Record<Category, string[]> = {
  story:['战役','Story'], explore:['探索','Discovery'], build:['建造与研究','Engineering'],
  army:['军团与英雄','Army & hero'], boss:['首领','Bosses'], endless:['无尽','Endless'],
}
const types = [['全部状态','All statuses'],['已解锁','Unlocked'],['未解锁','Locked'],['手动挑战','Manual challenges'],['普通成就','Ordinary awards']]
const tabs = [['成就','Medals'],['战旗','Banners'],['战绩','Records'],['奖励库','Rewards'],['解锁历程','Timeline']]
const labels = [['可领取','Claim'],['已装备','Equipped'],['已领取','Owned'],['未解锁','Locked']]
const matches = (text:string, query:string) => text.toLowerCase().includes(query.trim().toLowerCase())
// Show attainable goals from all six categories on the first screen.
const shelves = Object.keys(groups).map(key=>ACHIEVEMENTS.filter(a=>a.category===key))
const gallery = Array.from({length: Math.max(...shelves.map(list=>list.length))},(_,i)=>shelves.flatMap(list=>list[i] ? [list[i]] : [])).flat()
interface HallProps {
  lang: Locale
  book: AchievementBook
  flag: number
  equip(id: number): void
  replay(options: EndlessOptions): void
}
export function Hall({ lang, book, flag, equip, replay }: HallProps) {
  const [tab, show] = useState(0)
  const [group, filter] = useState('')
  const [status, sort] = useState(0)
  const [search, find] = useState('')
  const [slot, choose] = useState('')
  const [state, select] = useState(-1)
  const [query, type] = useState('')
  const [wardrobe, set] = useState(() => readWardrobe(book))
  const [item, inspect] = useState<Reward>()
  const [saved, setSaved] = useState(true)
  const {claimed,equipped} = wardrobe
  const zh = lang === 'zh', i = zh ? 0 : 1, history = tab === 4
  const { unlocked, progress, stars, records } = book
  const stamp = (a:Achievement) => unlocked[a.id]
  const title = (a:Achievement) => a.hidden && !stamp(a) ? zh ? '隐藏成就' : 'Secret medal' : a.title[lang]
  const description = (a:Achievement) => a.hint && !stamp(a) ? a.hint[lang] : a.description[lang]
  const medals = gallery.filter(a => (!group || a.category === group) &&
    (history ? stamp(a) : [true,!!stamp(a),!stamp(a),a.manual,!a.manual][status]) &&
    matches([title(a),description(a),groups[a.category][i],rewardById.get(a.id)!.title[lang]].join(' '),search))
  const days = new Map<string, Achievement[]>()
  const locale = zh ? 'zh-CN' : 'en-GB'
  if (history) for (const a of medals.sort((a,b)=>stamp(b)-stamp(a))) {
    const day = new Date(stamp(a)).toLocaleDateString(locale,{year:'numeric',month:'long',day:'numeric'})
    if (!days.has(day)) days.set(day,[])
    days.get(day)!.push(a)
  }

  function change(action:Action, id?:string) {
    const result = changeWardrobe(book, action, id)
    set(result.state); setSaved(result.saved)
    playGameSound(action==='equip' ? 'prism' : action==='unequip' ? 'pick' : 'upgrade')
  }
  const rank = (r:Reward) => equipped.includes(r.id) ? 1 : claimed.includes(r.id) ? 2 : unlocked[r.id] ? 0 : 3
  const pending = REWARDS.filter(r=>rank(r)===0).length
  const rewards = tab === 3 ? REWARDS.filter(r=>{
    const a = grantById.get(r.id)!
    return (!slot || slot===r.slot) && (state===-1 || (state===2 ? claimed.includes(r.id) : rank(r)===state)) &&
      matches([r.title[lang],slots[r.slot][lang],title(a),description(a)].join(' '),query)
  }).sort((a,b)=>rank(a)-rank(b)) : []
  const warning = !saved && <small role="alert">{zh?'无法写入浏览器，换装仅在本次游戏中生效。':'Storage unavailable. Changes last for this visit only.'}</small>

  function medal(a:Achievement) {
    const at = stamp(a), rankLabel = groups[a.category][i] + ' · ' + types[a.manual ? 3 : 4][i]
    const value = at ? a.target : Math.min(a.target, progress[a.id] || 0)
    const r = rewardById.get(a.id)!, state = rank(r)
    return <article key={a.id} data-medal={a.id}>
      <Medal category={a.category} earned={!!at}/>
      <div><small>{rankLabel}</small>
        <h3>{title(a)}</h3>
        <p>{description(a)}</p>
        {!!at ? <time dateTime={new Date(at).toISOString()}>{history ? new Date(at).toLocaleTimeString(locale) : new Date(at).toLocaleString(locale)}</time> :
          !a.hidden && <div className="bar"><progress aria-label={title(a)} max={a.target} value={value}/>{value} / {a.target}</div>}
        <button className="reward-link" onClick={()=>inspect(r)} style={paintVars(r)} data-ready={state===0}>
          <Insignia item={r}/><span>{r.title[lang]}</span><b>{state===3 ? zh?'预览':'Preview' : labels[state][i]} ›</b>
        </button>
      </div>
    </article>
  }

  return <section className="hall panel">
    <div className="segments">{tabs.map((t,j) => <button key={j} data-hall={j} onClick={() => show(j)} aria-pressed={tab===j}>
      {t[i]} {j===0 ? <small>{Object.keys(unlocked).length}/100</small> : j===1 ? <small>{missions.filter(m=>m.side && stars[m.id]).length}/20</small> :
      j===3 && pending>0 && <b>{pending}</b>}</button>)}</div>
    {(tab===0 || history) && <><div className="filters">
      <select aria-label={zh ? '类别' : 'Category'} value={group} onChange={e => filter(e.target.value)}>
        <option value="">{zh ? '全部类别' : 'All categories'}</option>
        {Object.entries(groups).map(([k,v]) => {
          const list = ACHIEVEMENTS.filter(a=>a.category===k)
          return <option key={k} value={k}>{v[i]} · {list.filter(stamp).length}/{list.length}</option>
        })}
      </select>
      {!history && <select aria-label={zh ? '状态' : 'Status'} value={status} onChange={e => sort(Number(e.target.value))}>
        {types.map((v,j) => <option key={j} value={j}>{v[i]}</option>)}
      </select>}
      <input type="search" value={search} onChange={e=>find(e.target.value)} placeholder={zh?'搜索成就、奖励或线索':'Find a medal, reward or clue'} aria-label={zh?'搜索成就':'Search medals'}/>
    </div>
    <div className="hall-stat"><small>{history ? zh ? '按首次解锁时间排列' : 'Newest unlocks first' :
      zh ? '托管可获得普通成就。手动挑战须全程手动。' : 'Auto earns ordinary medals. Manual challenges require manual play throughout.'}</small>
      <b role="status">{zh ? medals.length + ' 项' : medals.length + (medals.length===1?' result':' results')}</b></div>
    <div key={tab + group + status + search} className="roll" tabIndex={0}>
      {!medals.length && <div className="hall-empty"><p>{history&&!search ? zh?'尚无解锁记录。':'No unlocks yet.' : zh ? '暂无符合条件的成就。' : 'No matching medals yet.'}</p>
        <button className="plain" onClick={()=>{filter('');sort(0);find('');show(0)}}>{zh?'查看全部成就':'View all medals'}</button></div>}
      {history ? Array.from(days, ([day,list])=><section className="unlock-day" key={day}>
        <h3>{day} <small>· {list.length}</small></h3><div className="medals">{list.map(medal)}</div>
      </section>) : <div className="medals">{medals.map(medal)}</div>}
    </div></>}
    {tab===3 && <>
      <div className="filters">
        <select aria-label={zh?'装备位置':'Slot'} value={slot} onChange={e=>choose(e.target.value)}>
          <option value="">{zh?'全部位置':'All slots'}</option>
          {Object.entries(slots).map(([key,name])=><option key={key} value={key}>{name[lang]}</option>)}
        </select>
        <select aria-label={zh?'领取状态':'Reward status'} value={state} onChange={e=>select(+e.target.value)}>
          <option value="-1">{types[0][i]}</option>
          {labels.map((v,j)=><option key={j} value={j}>{v[i]}</option>)}
        </select>
        <input type="search" value={query} onChange={e=>type(e.target.value)} placeholder={zh?'搜索奖励或成就':'Find a reward'} aria-label={zh?'搜索奖励':'Search rewards'}/>
        <button className="gold" disabled={!pending} onClick={()=>change('claim-all')} data-act="claim-all">{zh?'一键领取':'Claim all'}{pending>0 && ' · '+pending}</button>
      </div>
      <div className="hall-stat"><small role="status">{zh?'已领取 ':'Owned '}{claimed.length}/100　{zh?'已装备 ':'Equipped '}{equipped.length}/10</small>
        {warning || <small>{zh?'仅改变外观，不影响战斗数值。':'Cosmetic only. Battle stats stay the same.'}</small>}</div>
      <div key={slot+query+state} className="vault roll">
        {rewards.map(r=><button key={r.id} style={paintVars(r)} data-reward={r.id} data-state={rank(r)} onClick={()=>inspect(r)}>
          <b>{labels[rank(r)][i]}</b><Insignia item={r}/>
          <strong>{r.title[lang]}</strong><small>{slots[r.slot][lang]}</small>
        </button>)}
        {!rewards.length && <div className="hall-empty"><p>{zh?'没有符合条件的奖励。':'No matching rewards.'}</p>
          <button className="plain" onClick={()=>{choose('');select(-1);type('')}}>{zh?'查看全部奖励':'View all rewards'}</button></div>}
      </div>
    </>}
    {item && <RewardDetail item={item} lang={lang} a={grantById.get(item.id)!} status={rank(item)} current={equipped.map(id=>rewardById.get(id)!).find(r=>r.slot===item.slot)}
      title={title(grantById.get(item.id)!)} description={description(grantById.get(item.id)!)} saved={saved} change={change} close={()=>inspect(undefined)}/>}
    {tab === 1 && <><p>{zh ? '支线赠予的战旗，随车队出征。只改变外观。' : 'Banners from optional quests fly with your convoy. They are purely cosmetic.'}</p>
      <div className="wardrobe roll">
        {[0,...missions.filter(m=>m.side).map(m=>m.id)].map(id => {
          const m = id ? mission(id) : null, owned = !id || !!stars[id]
          return <button key={id} aria-pressed={flag===id} disabled={!owned} onClick={() => equip(id)}>
            <Banner id={id}/><b>{m?.reward?.[lang] ?? (zh ? '守核人之旗' : 'Keeper’s banner')}</b>
            <small>{owned ? flag === id ? zh ? '已装备' : 'Equipped' : zh ? '装备' : 'Equip' : m?.title[lang]}</small>
          </button>
        })}
      </div></>}
    {tab === 2 && <div className="roll">
      <p>{zh ? '战绩按实际指挥方式分开记录。使用金币彩蛋后，无尽纪录停止更新。' :
        'Records are split by actual commands. Bonus gold freezes the endless record.'}</p>
      <div className="records">{([records.manual, records.auto]).map((r,k) => <article key={k}>
        <h2>{k ? zh ? '托管' : 'Auto' : zh ? '手动' : 'Manual'}</h2>
        <dl>
          <dt>{zh ? '战役星级' : 'Campaign stars'}</dt><dd>★ {Object.values(r.stars).reduce((a,b)=>a+b,0)}/150</dd>
          {([0,1,2] as const).map(g => <div key={g}><dt>{GRADES[g].name[lang]}</dt><dd><StarSign grade={g}/> {missions.reduce((n,m) => n + marksIn(r, m.id)[g], 0)}</dd></div>)}
          <dt>{zh ? '击败敌军' : 'Defeated'}</dt><dd>{r.kills.toLocaleString()}</dd>
          <dt>{zh ? '击败首领' : 'Bosses slain'}</dt><dd>{r.bosses}</dd>
          <dt>{zh ? '无尽 · 最高守住' : 'Endless · best'}</dt><dd>{r.endless}{zh ? ' 波' : ' waves'}</dd>
          {(Object.keys(difficulties) as (keyof typeof difficulties)[]).map(d => <div key={d}><dt>{difficulties[d][i]}</dt><dd>{r.best[d]}</dd></div>)}
        </dl>
        {r.options && <button className="plain" onClick={() => replay(r.options!)}>{zh ? '重玩地图' : 'Play map'} #{r.options.seed}</button>}
      </article>)}</div>
    </div>}
  </section>
}

interface DetailProps {
  item: Reward
  current?: Reward
  lang: Locale
  status: number
  a: Achievement
  title: string
  description: string
  saved: boolean
  close():void
  change(action:Action,id:string):void
}
function RewardDetail({ item,lang,status,current,a,title,description,saved,change,close }:DetailProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog = ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  const zh = lang === 'zh'
  const action = (['claim','unequip','equip'] as const)[status]
  return <dialog className="gift-detail panel" ref={ref} style={paintVars(item)} aria-labelledby="gift-title"
    onKeyDown={e=>{if(e.key==='Escape')e.stopPropagation()}} onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div>
      <button autoFocus className="coin dismiss" aria-label={zh?'关闭':'Close'} onClick={close}>×</button>
      <RewardPreview item={item}/>
      <section>
        <small>{slots[item.slot][lang]} · {labels[status][zh?0:1]}</small>
        <h2 id="gift-title">{item.title[lang]}</h2>
        <p>{zh?'仅改变外观。装备后进入或继续战斗即可生效。':'Cosmetic only. Visible when you enter or resume a battle.'}</p>
        <h3>{title}</h3>
        <p>{a.manual && (zh?'手动挑战 · ':'Manual · ')}{description}</p>
        {current && current.id!==item.id && <small>{zh?'当前装备 · ':'Currently wearing · '}{current.title[lang]}</small>}
        {action && <button data-act={action} className={action==='unequip'?'plain':'gold'} onClick={()=>change(action,item.id)}>
          {action==='claim'?zh?'领取奖励':'Claim reward':action==='equip'?zh?'装备':'Equip':zh?'卸下':'Unequip'}</button>}
        {!saved && <small role="alert">{zh?'存储受限，换装仅在本次游戏中生效。':'Storage unavailable. Changes last for this visit only.'}</small>}
      </section>
    </div>
  </dialog>
}
