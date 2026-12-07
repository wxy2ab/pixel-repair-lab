import {
  buySurvivalConsumable, canUseSurvivalConsumable, survivalConsumableCost, survivalConsumableDefinitions,
  survivalBuffs, survivalConsumables, SURVIVAL_STEP_MS, useSurvivalConsumable,
  type SurvivalConsumable, type SurvivalState,
} from '../shared/survival'
import type { Locale } from '../shared/types'
import { supplyColors } from './survivalFieldArt'
import { tr } from './text'

export const supplyNames = {
  medkit: { zh: '急救包', en: 'Medkit', glyph: '✚' },
  haste: { zh: '疾行推进剂', en: 'Sprint cell', glyph: '»' },
  plating: { zh: '应急装甲', en: 'Armor plate', glyph: '⌄' },
  barrier: { zh: '护盾电池', en: 'Shield cell', glyph: '◇' },
  rapid: { zh: '速射芯片', en: 'Rapid-fire chip', glyph: 'ϟ' },
  mending: { zh: '修复纳米剂', en: 'Repair nanites', glyph: '+' },
} satisfies Record<SurvivalConsumable, { zh: string; en: string; glyph: string }>

function supplyEffect(id: SurvivalConsumable, locale: Locale) {
  const { durationSeconds: sec, strength: n } = survivalConsumableDefinitions[id]
  switch (id) {
    case 'medkit': return tr(locale, `立即恢复 ${n} 点耐久。`, `Restore ${n} hull immediately.`)
    case 'haste': return tr(locale, `移动速度提高 ${n}%，持续 ${sec} 秒。`, `Move ${n}% faster for ${sec}s.`)
    case 'plating': return tr(locale, `护甲增加 ${n}，持续 ${sec} 秒。`, `Gain ${n} armor for ${sec}s.`)
    case 'barrier': return tr(locale, `生成可吸收 ${n} 点伤害的护盾，最多持续 ${sec} 秒。`, `Absorb up to ${n} damage with a shield lasting ${sec}s.`)
    case 'rapid': return tr(locale, `武器攻速提高 ${n}%，持续 ${sec} 秒。`, `Fire ${n}% faster for ${sec}s.`)
    case 'mending': return tr(locale, `连续 ${sec} 秒，每秒恢复 ${n} 点耐久。`, `Restore ${n} hull per second for ${sec}s.`)
  }
}

export function SurvivalBuffStrip({ state, locale }: { state: SurvivalState; locale: Locale }) {
  const active = survivalBuffs.filter(id => state.buffs[id] > state.tick && (id !== 'barrier' || state.shield > 0))
  if (!active.length) return null
  return <div className="survival-buff-strip" aria-label={tr(locale, '生效中的增益', 'Active boosts')} role="group">
    {active.map(id => {
      const seconds = Math.ceil((state.buffs[id] - state.tick) * SURVIVAL_STEP_MS / 1000)
      return <span key={id} data-buff={id} title={supplyEffect(id, locale)}>
        <i aria-hidden="true" style={{ color: supplyColors[id] }}>{supplyNames[id].glyph}</i>{supplyNames[id][locale]}
        {id === 'barrier' && <b>{Math.ceil(state.shield)} HP</b>}
        <small>{seconds}s</small>
      </span>
    })}
  </div>
}

export function SupplyShelf({ state, locale, shopping, onChange }: {
  state: SurvivalState; locale: Locale; shopping: boolean; onChange: () => void
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const visible = shopping ? survivalConsumables : survivalConsumables.filter(id => state.consumables[id] > 0)
  return <div className="survival-item-shop">
    <p className="survival-loadout-hint">{shopping
      ? t('补给存入背包，在巡防中打开背包即可使用。', 'Supplies go into your pack. Open it during a patrol to use one.')
      : visible.length
        ? t('选择一份补给使用。返回战场后继续计时。地图上的彩色补给拾起即生效。', 'Use a supply here. Timers resume on the field. Colored field pickups activate on contact.')
        : t('背包是空的。可以在装备商店购买补给，或靠近宝箱领取物资。地图上的彩色补给拾起即生效。', 'Your pack is empty. Buy supplies at the armory or approach a chest for loot. Colored field pickups activate on contact.')}</p>
    {visible.map(id => {
      const name = supplyNames[id][locale], count = state.consumables[id], cost = survivalConsumableCost(id)
      const ready = canUseSurvivalConsumable(state, id)
      return <div className="survival-shop-item survival-supply-item" key={id}>
        <div><i className="survival-supply-glyph" style={{ color: id === 'medkit' ? '#ffaaa1' : supplyColors[id] }} aria-hidden="true">{supplyNames[id].glyph}</i>
          <h3>{name}</h3><small>{t('持有', 'In pack')} ×{count}</small></div>
        <p>{supplyEffect(id, locale)}</p>
        {shopping ? <button type="button" data-buy-supply={id} disabled={!state.coinsLocked && state.coins < cost}
          aria-label={t(`购买${name}，${cost} 金币`, `Buy ${name} for ${cost} coins`)}
          onClick={() => { if (buySurvivalConsumable(state, id)) onChange() }}>{t('购买', 'Buy')} · {cost}</button>
          : <button type="button" data-use-supply={id} disabled={!ready}
            aria-label={t(`使用${name}`, `Use ${name}`)}
            onClick={() => { if (useSurvivalConsumable(state, id)) onChange() }}>
            {ready ? t('使用', 'Use') : id === 'medkit' ? t('耐久已满', 'Hull full') : t('生效中', 'Active')}</button>}
      </div>
    })}
  </div>
}
