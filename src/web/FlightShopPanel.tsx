import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { FlightState } from '../shared/flight'
import { flightShopItems, flightShopOffer, flightShopStats, type FlightShopItemId } from '../shared/flightShop'
import type { Locale, Localized } from '../shared/types'
import { paintFlightShopIcon } from './flightArt'
import { tr } from './text'

const stockGroups = [
  { id: 'weapons', name: { zh: '火力', en: 'Guns' } },
  { id: 'missiles', name: { zh: '导弹', en: 'Missiles' } },
  { id: 'airframe', name: { zh: '机体', en: 'Airframe' } },
  { id: 'supplies', name: { zh: '补给', en: 'Supplies' } },
] as const

type Group = 'all' | typeof stockGroups[number]['id']

const details: Record<FlightShopItemId, { group: Exclude<Group, 'all'>; stat: Localized }> = {
  wingman: { group: 'weapons', stat: { zh: '护航数量', en: 'Escort count' } },
  cannonRate: { group: 'weapons', stat: { zh: '开火间隔', en: 'Fire interval' } },
  missiles: { group: 'missiles', stat: { zh: '每轮发射', en: 'Per volley' } },
  missilePower: { group: 'missiles', stat: { zh: '单发伤害', en: 'Damage per missile' } },
  missileRate: { group: 'missiles', stat: { zh: '发射间隔', en: 'Launch interval' } },
  speed: { group: 'airframe', stat: { zh: '飞行速度', en: 'Flight speed' } },
  magnet: { group: 'airframe', stat: { zh: '吸附半径', en: 'Pickup radius' } },
  shieldCapacity: { group: 'airframe', stat: { zh: '护盾上限', en: 'Shield capacity' } },
  shield: { group: 'supplies', stat: { zh: '现有护盾', en: 'Shield charges' } },
  repair: { group: 'supplies', stat: { zh: '机体耐久', en: 'Hull integrity' } },
  bomb: { group: 'supplies', stat: { zh: '携带数量', en: 'Bombs on board' } },
}

function statValue(value: number, unit: ReturnType<typeof flightShopStats>['unit'], locale: Locale) {
  const amount = unit === 'seconds' ? Number(value.toFixed(2)) : value
  switch (unit) {
    case 'seconds': return locale === 'zh' ? `${amount} 秒` : `${amount} s`
    case 'speed': return `${amount} px/s`
    case 'radius': return `${amount} px`
    default: return String(amount)
  }
}

function ItemIcon({ item }: { item: FlightShopItemId }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen) return
    pen.clearRect(0, 0, 48, 48)
    pen.save()
    paintFlightShopIcon(pen, item)
    pen.restore()
  }, [item])
  return <canvas ref={canvas} width={48} height={48} aria-hidden="true" />
}

export function FlightShopPanel({ state, locale, onShopTap, onBuy, onReturn }: {
  state: FlightState; locale: Locale; onShopTap: () => void; onBuy: (item: FlightShopItemId) => boolean; onReturn: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const shelf = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [receipt, setReceipt] = useState('')
  const [group, setGroup] = useState<Group>('all')
  const t = (zh: string, en: string) => tr(locale, zh, en)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  const { coins, coinsLocked } = state.loadout
  function selectGroup(next: Group) {
    setGroup(next)
    if (shelf.current) shelf.current.scrollTop = 0
  }
  function offerRow(item: typeof flightShopItems[number]) {
    const { id } = item
    const { price, owned, limit, requires } = flightShopOffer(state, id)
    if (!limit) return null
    const full = owned >= limit
    const cost = t(`${price} 金币`, `${price} coins`)
    const label = full ? t('已满', 'Full') : cost
    const stats = flightShopStats(state, id)
    const statId = `${titleId}-${id}`
    const hasTiers = details[id].group === 'airframe' || details[id].group === 'missiles' || id === 'cannonRate'
    const rank = hasTiers ? t(`${owned}/${limit} 级`, `Lv. ${owned}/${limit}`) : `${owned}/${limit}`
    return <li key={id} data-flight-item={id}>
      <ItemIcon item={id} />
      <div className="flight-item-info">
        <div className="flight-item-heading">
          <strong>{item.name[locale]}</strong>
          <span className="flight-item-count">{rank}</span>
        </div>
        <p>{item.description[locale]}</p>
        <div className="flight-item-effect" id={statId}>
          <span>{details[id].stat[locale]}</span>
          <b>{statValue(stats.current, stats.unit, locale)}</b>
          {stats.next !== undefined && <>
            <span aria-hidden="true">→</span><span className="sr-only">{t('升至', 'to')}</span>
            <b className="flight-next-stat">{statValue(stats.next, stats.unit, locale)}</b>
          </>}
          {requires && <span className="flight-needs-launcher">{t('需先装追踪导弹', 'Fit homing missiles first')}</span>}
        </div>
      </div>
      <button type="button" disabled={full || Boolean(requires) || (!coinsLocked && coins < price)}
        aria-label={item.name[locale] + ' · ' + label} aria-describedby={statId} onClick={() => {
          if (onBuy(id)) setReceipt(coinsLocked ? t(`已购买${item.name.zh}。`, `Purchased ${item.name.en}.`)
            : t(`已购买${item.name.zh}，花费 ${price} 金币。`, `Purchased ${item.name.en} for ${price} coins.`))
        }}>{label}</button>
    </li>
  }
  return <dialog className="flight-shop" ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onReturn() }}>
    <header className="flight-shop-header">
      <h2 id={titleId}><button type="button" className="flight-shop-title" onClick={onShopTap}>{t('金币商店', 'Coin shop')}</button></h2>
      <div className="flight-shop-balance" aria-live="polite" aria-atomic="true">
        <strong className="flight-wallet"><i aria-hidden="true" />{t(`${coins} 金币`, `${coins} coins`)}</strong>
        {coinsLocked && <small>{t('金币已锁定', 'Coins locked')}</small>}
      </div>
    </header>
    <div className="flight-shop-filter" role="group" aria-label={t('商品分类', 'Equipment categories')}>
      <button type="button" aria-pressed={group === 'all'} onClick={() => selectGroup('all')}>{t('全部', 'All')}</button>
      {stockGroups.map(category => <button type="button" key={category.id} aria-pressed={category.id === group}
        onClick={() => selectGroup(category.id)}>{category.name[locale]}</button>)}
    </div>
    <div className="flight-shop-shelf" ref={shelf} tabIndex={0} aria-label={t('商品清单', 'Equipment list')} role="region">
      {group === 'all' && <p className="flight-shop-help">{t('购物时战场暂停。击落敌机赚取金币，装备在本次飞行中生效。', 'Combat pauses while you shop. Defeat enemies to earn coins. Equipment lasts for this flight.')}</p>}
      {stockGroups.filter(category => group === 'all' || category.id === group).map(category =>
        <section key={category.id} className="flight-shop-section" aria-label={category.name[locale]}>
          {group === 'all' && <h3>{category.name[locale]}</h3>}
          <ul className="flight-stock">{flightShopItems.filter(item => details[item.id].group === category.id).map(offerRow)}</ul>
        </section>)}
    </div>
    <footer><span role="status">{receipt}</span>
      <button type="button" className="flight-primary" onClick={onReturn}>{t('返回战场', 'Return to field')}</button>
    </footer>
  </dialog>
}
