import { useSyncExternalStore } from 'react'
import type { Locale } from '../shared/types'
import { challengeSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from './challengeSound'
import { tr } from './text'
import './challenge-sound.css'

export function ChallengeSoundControl({ locale, warehouse = false }: { locale: Locale; warehouse?: boolean }) {
  const enabled = useSyncExternalStore(subscribeChallengeSound, challengeSoundEnabled)
  const label = warehouse ? tr(locale, '推箱音效', 'Warehouse sound') : tr(locale, '挑战音效', 'Challenge sound')
  return <button type="button" className="subtle-button challenge-sound" aria-pressed={enabled} aria-label={label} title={label} onClick={toggleChallengeSound}>
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 8h3l4-4v12l-4-4H2z" />
      {enabled ? <path d="M12 7q3 3 0 6m2-9q6 6 0 12" /> : <path d="m12 8 5 5m0-5-5 5" />}
    </svg><span>{tr(locale, '音效', 'Sound')}</span>
  </button>
}
