// Exploratory rule suggested by the hard set and dev-15. Accept only the
// first sufficiently early opportunity. A veto restores the entire shared
// policy. Do not retry after seeing a different outcome.
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
export function early(x){return x.step>=4}
export function earlyDuty(M,ctx,model){return firstDuty(M,ctx,model,'first',early)}
