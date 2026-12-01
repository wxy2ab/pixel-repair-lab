import { checkGameReference } from '../server/challengeReference'
import { parseDraft } from '../shared/creatorDraft'
import { prerequisiteIssues } from '../shared/coursePrerequisites'
import { shortChallengeLinkIssues } from '../shared/shortChallenges'
import { inspectMap, findDuplicateMap, isMapChallenge } from '../shared/mapIdentity'
import type { Catalog } from '../shared/types'

// The Worker has no HTTP server and can only load the catalog bundled with the app.
self.onmessage = async (event: MessageEvent<unknown>) => {
  try {
    const { level, issues } = parseDraft(event.data)
    if (level) {
      const response = await fetch('/offline/levels.json')
      if (!response.ok) throw new Error('catalog')
      const { levels }: Catalog = await response.json()
      issues.push(...prerequisiteIssues(level, levels), ...shortChallengeLinkIssues(level, levels))
      if (!issues.length) issues.push(...checkGameReference(level, { path: '' }, levels))
      if (!issues.length) {
        const challenges = levels.filter(isMapChallenge)
        self.postMessage({ status: 200, body: { level, ...inspectMap(level, challenges, findDuplicateMap(level, challenges)) } })
        return
      }
    }
    self.postMessage({ status: 422, body: { error: 'invalid-level', issues } })
  } catch {
    self.postMessage({ status: 500, body: { error: 'internal' } })
  }
}
