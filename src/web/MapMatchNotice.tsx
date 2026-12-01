import type { Locale } from '../shared/types'
import type { MapMatch } from './creationStore'
import { tr } from './text'

export function MapMatchNotice({ match, locale, creating }: { match: MapMatch; locale: Locale; creating?: boolean }) {
  return <p className="creator-error" role="status">{match.source === 'catalog'
    ? tr(locale, `地图和规则与内置关卡《${match.title.zh}》相同。`, `This map and its rules match the built-in level “${match.title.en}”.`)
    : tr(locale, `地图和规则与我的作品《${match.title.zh}》相同。`, `This map and its rules match your saved creation “${match.title.en}”.`)}
    {creating && <> {tr(locale, '调整地图或规则后可以另存为新关卡。', 'Change the map or rules to save a new level.')}</>}
  </p>
}
