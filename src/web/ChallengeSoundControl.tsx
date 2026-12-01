import { useSyncExternalStore } from 'react'
import type { Locale } from '../shared/types'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from './challengeSound'
import { Icon } from './icons'
import { tr } from './text'
import './challenge-sound.css'

export function ChallengeSoundControl({ locale, warehouse = false, label, className = '' }: {
  locale: Locale; warehouse?: boolean; label?: string; className?: string
}) {
  const enabled = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled)
  const name = label ?? (warehouse ? tr(locale, '推箱音效', 'Warehouse sound') : tr(locale, '挑战音效', 'Challenge sound'))
  return <button type="button" className={'subtle-button challenge-sound ' + className}
    aria-pressed={enabled} aria-label={name} title={enabled ? tr(locale, '关闭音效', 'Mute sounds') : tr(locale, '开启音效', 'Enable sounds')}
    onClick={toggleChallengeSound}>
    <Icon name={enabled ? 'sound' : 'mute'}/><span>{tr(locale, '音效', 'Sound')}</span>
  </button>
}
