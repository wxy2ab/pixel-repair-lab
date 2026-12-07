import { useState } from 'react'
import {
  applySurvivalUpgrade, buySurvivalItem, buySurvivalWeapon, canLearnSurvivalSkill, equipSurvivalWeapon, unequipSurvivalWeapon,
  survivalFortune, survivalGrowth, survivalGearStats, survivalItemCost, survivalSkillLimits, survivalWeaponOffer, survivalWeapons, survivalWeaponStats,
  SURVIVAL_TURRET_SECONDS, SURVIVAL_WEAPON_SLOTS, type SurvivalItem, type SurvivalState, type SurvivalUpgrade,
  type SurvivalWeapon, type SurvivalWeaponBranch,
} from '../shared/survival'
import type { Locale } from '../shared/types'
import { Icon } from './icons'
import { SupplyShelf, supplyNames } from './SurvivalSupplies'
import { tr } from './text'
import './survival-loadout.css'

const skillInfo = {
  pulse: { name: { zh: '脉冲聚焦', en: 'Pulse focus' }, effect: { zh: '加强火力，延长射程。', en: 'Boost firepower and extend weapon range.' } },
  coil: { name: { zh: '连锁线圈', en: 'Arc coil' }, effect: { zh: '缩短射击间隔，让脉冲电弧跳向更多敌机。', en: 'Fire faster and chain pulse arcs to more drones.' } },
  magnet: { name: { zh: '磁力靴', en: 'Magnetic boots' }, effect: { zh: '提高移速，从更远处吸取金币和零件。', en: 'Move faster and pull in coins and parts from farther away.' } },
  hull: { name: { zh: '装甲加固', en: 'Hull refit' }, effect: { zh: '修复机体，提高耐久上限并减轻碰撞伤害。', en: 'Repair the hull, raise maximum integrity and reduce contact damage.' } },
  nova: { name: { zh: '震荡护环', en: 'Shock ring' }, effect: { zh: '定期释放环形震荡波，攻击身边的敌机。', en: 'Release a shockwave at regular intervals to hit nearby drones.' } },
} satisfies Record<SurvivalUpgrade, { name: Record<Locale, string>; effect: Record<Locale, string> }>

const weaponInfo = {
  pulse: { name: { zh: '脉冲炮', en: 'Pulse cannon' }, short: { zh: '脉冲', en: 'Pulse' },
    effect: { zh: '瞄准最近的敌机，射出一道脉冲。', en: 'Send a focused pulse at the nearest drone.' } },
  scatter: { name: { zh: '散射炮', en: 'Scattergun' }, short: { zh: '散射', en: 'Scatter' },
    effect: { zh: '向前方展开扇形火力，同时打击多个目标。', en: 'Fire a fan of shots at several targets ahead.' } },
  mortar: { name: { zh: '迫击炮', en: 'Mortar' }, short: { zh: '迫击', en: 'Mortar' },
    effect: { zh: '发射远程炮弹，爆炸波及落点周围的敌机。', en: 'Lob a long-range shell that blasts drones around its impact point.' } },
  rail: { name: { zh: '贯穿光轨', en: 'Piercing rail' }, short: { zh: '光轨', en: 'Rail' },
    effect: { zh: '对准最近敌机，贯穿同一直线上的多个目标。', en: 'Aim through the nearest drone and pierce targets lined up behind it.' } },
  blade: { name: { zh: '旋翼双刃', en: 'Twin rotor' }, short: { zh: '双刃', en: 'Rotor' },
    effect: { zh: '一枚刀翼扫向最近敌机，另一枚同时扫向身后。', en: 'Sweep one blade toward the nearest drone and the other in the opposite direction.' } },
  seeker: { name: { zh: '追踪标枪', en: 'Seeker lance' }, short: { zh: '标枪', en: 'Seeker' },
    effect: { zh: '锁定射程内剩余耐久最高的敌机，穿透其全部装甲。', en: 'Lock onto the drone with the most remaining health in range and bypass its armor.' } },
} satisfies Record<SurvivalWeapon, { name: Record<Locale, string>; short: Record<Locale, string>; effect: Record<Locale, string> }>

const itemInfo = {
  armor: { zh: ['防撞护板', '受到的每次攻击伤害减少 2，最低为 1。'], en: ['Guard plate', 'Reduce damage from each hit by 2, down to 1.'] },
  hull: { zh: ['防护舱', '当前耐久和耐久上限各增加 12。'], en: ['Hull pod', 'Add 12 to current and maximum hull integrity.'] },
  treads: { zh: ['疾行履带', '移动速度增加 10 px/s。'], en: ['Sprint treads', 'Increase movement speed by 10 px/s.'] },
  repair: { zh: ['再生扳手', '每秒自动恢复 1 点耐久。'], en: ['Repair wrench', 'Automatically recover 1 hull integrity per second.'] },
  luck: { zh: ['幸运芯片', '提高双倍金币和稀有宝箱概率。击破超级哨兵必掉宝箱，稀有宝箱更容易开出永久道具。'], en: ['Lucky chip', 'Improve double-coin and rare-chest odds. Sentinels always drop a chest. Rare chests are more likely to contain permanent gear.'] },
  magnet: { zh: ['回收磁盘', '金币和零件的吸取半径增加 26 px。'], en: ['Salvage magnet', 'Extend the pull radius for coins and parts by 26 px.'] },
  accelerator: { zh: ['超频发条', '所有出战武器的基础射速加成增加 12%。'], en: ['Overclock spring', 'Add 12% of the base firing speed to equipped weapons.'] },
  scope: { zh: ['远距目镜', '所有出战武器的射程增加 16 px。'], en: ['Rangefinder', 'Extend every equipped weapon’s range by 16 px.'] },
  turret: { zh: ['哨戒炮塔套件', `获得一座可部署的炮塔，在放置点自动攻击 ${SURVIVAL_TURRET_SECONDS} 秒。`],
    en: ['Sentry turret kit', `Gain one turret to place on the field. It fires automatically for ${SURVIVAL_TURRET_SECONDS} seconds.`] },
} satisfies Record<SurvivalItem, Record<Locale, string[]>>

const branchNames = { power: { zh: '强击', en: 'Power' }, rapid: { zh: '速射', en: 'Rapid fire' } }
const itemIds = Object.keys(itemInfo) as SurvivalItem[]
const skillIds = Object.keys(skillInfo) as SurvivalUpgrade[]
const branches = Object.keys(branchNames) as SurvivalWeaponBranch[]
type Mode = 'skills' | 'shop' | 'supplies'
type PanelProps = { state: SurvivalState; locale: Locale; onChange: () => void }

export function supplyReceipt(state: SurvivalState, locale: Locale) {
  const receipt = state.lastSupply
  if (!receipt) return ''
  const name = receipt.reward.kind === 'item' ? itemInfo[receipt.reward.id][locale][0] : supplyNames[receipt.reward.id][locale]
  if (receipt.source === 'field') return tr(locale, `拾取增益 · ${name}`, `Field boost · ${name}`)
  const source = receipt.quality === 'rare' ? tr(locale, '稀有宝箱', 'Rare chest') : tr(locale, '宝箱', 'Chest')
  return `${source} · ${name} ×${receipt.amount}`
}

function SkillTraining({ state, locale, onChange }: PanelProps) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { moveSpeed, pickupRange, armor } = survivalGearStats(state)
  const growth = survivalGrowth(state.level)
  return <>
    <p className="survival-loadout-hint">{t('击退敌机获得经验。升级可获得 1 个技能点，并自动小幅强化机体。', 'Defeat drones for XP. Leveling up grants a skill point and small automatic hull and combat bonuses.')}</p>
    <dl className="survival-skill-gear">
      <div><dt>{t('耐久上限', 'Max hull')}</dt><dd>{state.player.maxHp}</dd></div>
      <div><dt>{t('护甲', 'Armor')}</dt><dd>{Number(armor.toFixed(2))}</dd></div>
      <div><dt>{t('等级攻击加成', 'Level damage bonus')}</dt><dd>+{Number(growth.damagePercent.toFixed(2))}%</dd></div>
      <div><dt>{t('等级攻速加成', 'Level fire-rate bonus')}</dt><dd>+{Number(growth.hastePercent.toFixed(2))}%</dd></div>
      <div><dt>{t('移动速度', 'Move speed')}</dt><dd>{Math.round(moveSpeed)} px/s</dd></div>
      <div><dt>{t('拾取半径', 'Pickup radius')}</dt><dd>{pickupRange} px</dd></div>
    </dl>
    <div className="survival-skill-list">{skillIds.map(id => {
      const skill = skillInfo[id], rank = state.upgrades[id], limit = survivalSkillLimits[id], automatic = id === 'nova'
      return <button type="button" className="survival-skill-choice" key={id} data-upgrade={id}
        disabled={!canLearnSurvivalSkill(state, id)}
        onClick={() => { if (applySurvivalUpgrade(state, id)) onChange() }}>
        <span className="survival-skill-line"><strong>{skill.name[locale]}</strong>
          <b>{rank >= limit ? t(`Lv.${rank} 已满级`, `Lv.${rank} Max`) : `Lv.${rank} → ${rank + 1}`}</b></span>
        <span className="survival-skill-effect"><em>{automatic ? t('自动', 'Auto') : t('被动', 'Passive')}</em> {skill.effect[locale]}</span>
      </button>
    })}</div>
  </>
}

function WeaponShop({ state, locale, onChange }: PanelProps) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [weapon, setWeapon] = useState<SurvivalWeapon>('pulse')
  const [branch, setBranch] = useState<SurvivalWeaponBranch>()
  const mounted = state.weapons[weapon]
  const equipped = state.equipped.includes(weapon)
  const full = state.equipped.length >= SURVIVAL_WEAPON_SLOTS
  const info = weaponInfo[weapon]
  const baseOffer = survivalWeaponOffer(state, weapon)
  const choosingBranch = Boolean(baseOffer?.needsBranch)
  const offer = choosingBranch && branch ? survivalWeaponOffer(state, weapon, branch) : baseOffer
  const next = offer && !offer.needsBranch ? survivalWeaponStats(state, weapon, offer) : undefined
  const stats = mounted.level ? survivalWeaponStats(state, weapon) : next ?? survivalWeaponStats(state, weapon)
  const showChange = Boolean(mounted.level && next)
  const statsRow = (label: string, value: number, after?: number, unit = '', precision = 2) =>
    <div><dt>{label}</dt><dd>
      <span>{Number(value.toFixed(precision))}{unit}</span>
      {showChange && after !== undefined && after !== value && <strong> → {Number(after.toFixed(precision))}{unit}</strong>}
    </dd></div>
  const enough = !!offer && (state.coins >= offer.cost || state.coinsLocked)
  const action = !mounted.level ? (full ? t('购买并入库', 'Buy for storage') : t('购买并装备', 'Buy and equip'))
    : choosingBranch ? t('确认专精', 'Confirm path') : t('升级武器', 'Upgrade weapon')
  function purchase() {
    if (!offer || !enough || offer.needsBranch) return
    if (buySurvivalWeapon(state, weapon, choosingBranch ? branch : undefined)) {
      setBranch(undefined)
      onChange()
    }
  }
  return <>
    <div className="survival-rack"><strong>{t('出战武器', 'Equipped weapons')}</strong>
      <span>{state.equipped.length} / {SURVIVAL_WEAPON_SLOTS}</span>
      <small>{state.equipped.map(id => weaponInfo[id].short[locale]).join(' · ') || t('暂无武器', 'No weapons equipped')}</small>
    </div>
    <div className="survival-weapon-picker" role="group" aria-label={t('选择武器', 'Select weapon')}>
      {survivalWeapons.map(id => <button type="button" key={id} data-weapon={id} aria-pressed={id === weapon}
        onClick={() => { setWeapon(id); setBranch(undefined) }}>
        <strong>{weaponInfo[id].short[locale]}</strong>
        <small>{state.weapons[id].level ? t(state.equipped.includes(id) ? '出战' : '仓库', state.equipped.includes(id) ? 'Active' : 'Stored') + ' · Lv.' + state.weapons[id].level : t('未购入', 'Unowned')}</small>
      </button>)}
    </div>
    <div className="survival-weapon-detail">
      <div className="survival-weapon-title"><h3>{info.name[locale]}</h3>
        <b>{mounted.level ? (equipped ? t('已装备', 'Equipped') : t('在仓库', 'In storage')) + ' · Lv.' + mounted.level : t('可购买', 'Available')}</b></div>
      <p className="survival-loadout-hint">{info.effect[locale]}</p>
      {Boolean(mounted.level) && <div className="survival-rack-actions">
        {equipped ? <button type="button" onClick={() => { if (unequipSurvivalWeapon(state, weapon)) onChange() }}>
          {t('卸下到仓库', 'Move to storage')}</button>
          : full ? <><small>{t('替换一把出战武器', 'Replace an equipped weapon')}</small>
            {state.equipped.map(id => <button type="button" key={id} data-replace={id}
              onClick={() => { if (equipSurvivalWeapon(state, weapon, id)) onChange() }}>
              {weaponInfo[id].short[locale]}</button>)}</>
            : <button type="button" onClick={() => { if (equipSurvivalWeapon(state, weapon)) onChange() }}>{t('装备到空槽', 'Equip in free slot')}</button>}
      </div>}
      {choosingBranch ? <fieldset className="survival-weapon-branches"><legend>{t('选择 3 级专精', 'Choose a level 3 path')}</legend>
        <div>{branches.map(id => <button key={id} type="button" data-branch={id} aria-pressed={branch === id}
          onClick={() => setBranch(id)}>{branchNames[id][locale]}</button>)}</div>
        <small>{t('强击侧重单发威力，速射缩短间隔。确认后沿所选路线升级。', 'Power favors heavier hits. Rapid fire favors shorter intervals. Confirm to lock in your path.')}</small>
      </fieldset> : mounted.branch ? <p className="survival-weapon-path">{t('当前专精', 'Current path')} · {branchNames[mounted.branch][locale]}</p>
        : <p className="survival-loadout-hint">{t('武器达到 3 级时可选强击或速射路线。', 'Choose Power or Rapid Fire when upgrading to level 3.')}</p>}
      <dl className="survival-weapon-stats">
        {statsRow(t('单发伤害', 'Shot damage'), stats.damage, next?.damage)}
        {statsRow(t('射程', 'Range'), stats.range, next?.range, ' px')}
        {statsRow(t('射击间隔', 'Shot interval'), stats.interval, next?.interval, ' s', 3)}
        {weapon === 'mortar' ? statsRow(t('爆炸半径', 'Blast radius'), stats.radius, next?.radius, ' px')
          : statsRow(t('最多目标', 'Target limit'), stats.targets, next?.targets)}
      </dl>
      {offer ? <>
        <button type="button" className="survival-weapon-buy" data-buy={weapon} disabled={!enough || offer.needsBranch}
          onClick={purchase}><strong>{action} · Lv.{offer.level}</strong><span>{t(`${offer.cost} 金币`, `${offer.cost} coins`)}</span></button>
        {!enough && <small className="survival-loadout-hint">{t(`还差 ${offer.cost - state.coins} 枚金币，靠近敌机掉落的金币即可拾取。`, `Collect ${offer.cost - state.coins} more coins from fallen drones.`)}</small>}
      </> : <p className="survival-shop-max">{t('已升至最高等级', 'Maximum weapon level')}</p>}
    </div>
  </>
}

function ItemShop({ state, locale, onChange }: PanelProps) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const odds = survivalFortune(state), next = survivalFortune(state, state.items.luck + 1)
  return <div className="survival-item-shop">
    <p className="survival-loadout-hint">{t('道具可以同时生效，重复购买可叠加。炮塔套件在巡防地图上部署。', 'Items work together and stack with repeat purchases. Deploy turret kits on the patrol map.')}</p>
    {itemIds.map(item => {
      const [name, effect] = itemInfo[item][locale]
      const count = item === 'turret' ? state.turretKits : state.items[item]
      const cost = survivalItemCost(state, item)
      return <div key={item} className="survival-shop-item">
        <div><h3>{name}</h3><small>{item === 'turret' ? t('库存', 'In stock') : t('持有', 'Owned')} ×{count}</small></div>
        <p>{effect}</p>
        {item === 'luck' && <dl className="survival-luck-odds" aria-label={t('当前概率与购买后的概率', 'Odds before and after purchase')}>
          {([['coinBonus', t('双倍金币', 'Double coins')], ['chestChance', t('重装机 / 投弹机掉箱', 'Brute / bomber chest drop')], ['rareChance', t('宝箱稀有率', 'Rare chest')]] as const)
            .map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{Math.round(odds[key] * 100)}% → {Math.round(next[key] * 100)}%</dd></div>)}
        </dl>}
        <button type="button" data-buy-item={item} disabled={!state.coinsLocked && state.coins < cost}
          aria-label={t(`购买${name}，${cost} 金币`, `Buy ${name} for ${cost} coins`)}
          onClick={() => { if (buySurvivalItem(state, item)) onChange() }}>{t('购买', 'Buy')} · {cost}</button>
      </div>
    })}
  </div>
}

export function SurvivalLoadout({ mode, state, locale, onChange, onClose, onShopTap }: PanelProps & {
  mode: Mode; onClose: () => void; onShopTap?: () => void
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const shop = mode === 'shop'
  const bag = mode === 'supplies'
  const [section, setSection] = useState<'weapons' | 'items' | 'supplies'>('weapons')
  return <section className="survival-loadout" data-testid={'survival-' + mode} data-mode={mode}>
    <header className="survival-loadout-header">
      <h2>{shop ? <button type="button" className="survival-shop-title" onClick={onShopTap}>{t('装备商店', 'Equipment shop')}</button>
        : bag ? t('补给背包', 'Supply pack') : t('技能升级', 'Skill training')}</h2>
      <button type="button" className="survival-loadout-back" onClick={onClose}><Icon name="previous" size={14} />{t('返回', 'Back')}</button>
    </header>
    {!bag && <div className="survival-loadout-balance" role="status" aria-live="polite" aria-atomic="true">
      <span>{shop ? (state.coinsLocked ? t('金币已锁定', 'Coins locked') : t('可用金币', 'Available coins')) : t('可用技能点', 'Skill points')}</span>
      <strong>{shop ? state.coins : state.upgradePoints}</strong>
    </div>}
    {shop ? <>
      <div className="survival-shop-sections" role="group" aria-label={t('货架', 'Shop shelves')}>
        <button type="button" aria-pressed={section === 'weapons'} onClick={() => setSection('weapons')}>{t('武器', 'Weapons')}</button>
        <button type="button" aria-pressed={section === 'items'} onClick={() => setSection('items')}>{t('道具', 'Items')}</button>
        <button type="button" aria-pressed={section === 'supplies'} onClick={() => setSection('supplies')}>{t('消耗品', 'Supplies')}</button>
      </div>
      {section === 'weapons' ? <WeaponShop state={state} locale={locale} onChange={onChange} />
        : section === 'items' ? <ItemShop state={state} locale={locale} onChange={onChange} />
          : <SupplyShelf state={state} locale={locale} shopping onChange={onChange} />}
    </> : bag ? <><SupplyShelf state={state} locale={locale} shopping={false} onChange={onChange} />
      {state.lastSupply && <p className="survival-pack-receipt">{t('最近拾取', 'Last pickup')} · {supplyReceipt(state, locale)}</p>}</>
      : <SkillTraining state={state} locale={locale} onChange={onChange} />}
  </section>
}
