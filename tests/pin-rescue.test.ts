import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { openVault, pullPin, runVaultReference, stepVault, vaultHz, type PinRescueLevel } from '../src/shared/pinRescue'
import { validateLevel } from '../src/shared/validate'
import { challengeType } from '../src/shared/challengeDirectory'
import { mapIdentity } from '../src/shared/mapIdentity'

const vaults = readdirSync('levels').filter(file => file.includes('-pin-rescue-')).sort()
  .map(file => JSON.parse(readFileSync('levels/' + file, 'utf8')) as PinRescueLevel)

test('each shipped vault has a unique playable layout and a winning fixed-step reference', () => {
  assert.equal(vaults.length, 5)
  assert.equal(new Set(vaults.map(mapIdentity)).size, 5)
  for (const level of vaults) {
    assert.equal(challengeType(level), 'pin-rescue')
    assert.deepEqual(validateLevel(level).issues, [])
    const result = runVaultReference(level.pinRescue)
    assert.equal(result.status, 'won')
    assert.equal(result.delivered, level.pinRescue.gold)
    assert.equal(result.cooled, level.pinRescue.lava)
  }
})
test('a hot collector melts gold, a lower pin holds it, and waiting to the deadline loses', () => {
  const hot = openVault(vaults[0].pinRescue)
  assert.ok(pullPin(hot, 'gold'))
  assert.equal(pullPin(hot, 'gold'), false)
  assert.equal(pullPin(hot, 'gold-stop'), false)
  for (let n = 0; n < vaultHz * 2; n++) stepVault(hot)
  assert.equal(hot.status, 'burned')
  assert.equal(hot.delivered, 0)
  const held = openVault(vaults[2].pinRescue)
  pullPin(held, 'gold')
  for (let n = 0; n < vaultHz * 3; n++) stepVault(held)
  assert.equal(held.status, 'playing')
  assert.equal(held.delivered, 0)
  while (held.status === 'playing') stepVault(held)
  assert.equal(held.status, 'timeout')
  assert.equal(pullPin(held, 'water'), false)
})
