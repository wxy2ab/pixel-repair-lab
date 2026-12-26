// All models that stand still, by their names.
import { CAMPS_ } from './camps'
import { FORTS } from './forts'
import type { Mason } from './mason'
import { NATURE } from './nature'
import { SPOILS } from './spoils'
import { TOWN } from './town'
import { WORKS } from './works'

export const BUILT: Record<string, (f: Mason) => void> = { ...NATURE, ...FORTS, ...CAMPS_, ...WORKS, ...TOWN, ...SPOILS }
