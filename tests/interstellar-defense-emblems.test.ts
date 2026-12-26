import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { createElement, Fragment, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { RACES } from '../src/web/minigames/interstellar-defense/content'
import { REWARDS, rewardById } from '../src/web/minigames/interstellar-defense/honours/rewards'
import { SHAPES, type Reward, type Slot } from '../src/web/minigames/interstellar-defense/honours/types'

// The drawings bring their style sheet along, which means nothing outside of a browser.
registerHooks({ load: (url, context, next) => url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context) })
const { Emblem, Keepsake, ShiftCard } = await import('../src/web/minigames/interstellar-defense/shell/emblems')

const markup = (...pictures: ReactNode[]) => renderToStaticMarkup(createElement(Fragment, null, ...pictures))
const one = (reward: Reward, dim = false) => markup(createElement(Emblem, { reward, dim }))
/** The same colours for everybody, so that only the drawing itself can tell two of them apart. */
const sample = (slot: Slot, shape: string): Reward => ({ id: 'sample', slot, name: { zh: '样品', en: 'Sample' }, about: { zh: '样品', en: 'Sample' }, look: { shape, color: '#a08c6a', second: '#5f7fa8' } })
/** A drawing without the names it uses for itself. */
const bare = (html: string) => html.replaceAll(/\bem_?\w*?_?(?=[a-z]\b)/g, '')
const clean = (html: string, what: string) => { assert.doesNotMatch(html, /NaN|undefined|Infinity|\[object/, `${what} has a hole in it`); assert.match(html, /<(path|circle|ellipse)\b/, `${what} is empty`) }

test('every reward can be drawn, earned and not yet earned', () => {
  assert.equal(REWARDS.length, 100)
  for (const reward of REWARDS) {
    clean(one(reward), reward.id); clean(one(reward, true), reward.id + ' as an outline')
    assert.match(one(reward, true), /data-dim/); assert.doesNotMatch(one(reward, true), /<\w+Gradient/, `${reward.id} needs no gradients as an outline`)
  }
})

test('every shape of every place has a drawing of its own', () => {
  for (const [slot, shapes] of Object.entries(SHAPES) as [Slot, readonly string[]][]) for (const dim of [false, true]) {
    const drawn = new Map<string, string>()
    for (const shape of shapes) { const html = bare(one(sample(slot, shape), dim)); clean(html, `${slot} ${shape}`); assert.equal(drawn.get(html), undefined, `${slot} ${shape} looks like ${drawn.get(html)}`); drawn.set(html, shape) }
  }
})

test('no two rewards of the same place look the same, and no title is the copy of another', () => {
  for (const slot of Object.keys(SHAPES) as Slot[]) {
    const drawn = new Map<string, string>()
    for (const reward of REWARDS.filter(o => o.slot === slot)) { const html = bare(one(reward)); assert.equal(drawn.get(html), undefined, `${reward.id} looks like ${drawn.get(html)}`); drawn.set(html, reward.id) }
  }
})

test('gradients keep to their own picture when all of them are on one page', () => {
  const html = markup(...REWARDS.flatMap(reward => [createElement(Emblem, { key: reward.id, reward }), createElement(Emblem, { key: reward.id + '2', reward, size: 40 })]), ...REWARDS.filter(o => o.slot === 'page' || o.slot === 'letter').map(reward => createElement(Keepsake, { key: reward.id + '3', reward, locale: 'zh' })))
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(o => o[1]), used = [...html.matchAll(/url\(#([^)]+)\)/g)].map(o => o[1])
  assert.ok(ids.length > 300); assert.equal(new Set(ids).size, ids.length, 'two gradients have the same name')
  assert.deepEqual([...new Set(used)].filter(id => !ids.includes(id)), [], 'a picture asks for a gradient that is not there')
})

test('a small picture stays small', () => {
  for (const reward of REWARDS) { const count = [...one(reward).matchAll(/<(?!\/)\w/g)].length; assert.ok(count <= 60, `${reward.id} has ${count} parts`) }
})

test('every reward has a large view with its words in both languages, and pictures and letters say them all', () => {
  for (const reward of REWARDS) for (const locale of ['zh', 'en'] as const) {
    const html = markup(createElement(Keepsake, { reward, locale })), said = html.replaceAll(/<[^>]*>/g, '').replaceAll('&#x27;', '\'').replaceAll('&quot;', '"').replaceAll('&amp;', '&')
    clean(html, reward.id); assert.ok(said.includes(reward.name[locale]), `${reward.id} has no name`); assert.match(html, new RegExp(`lang="${locale}"`))
    if (reward.slot !== 'page' && reward.slot !== 'letter') { assert.match(html, /fl-emblem/); assert.ok(said.includes(reward.about[locale].split('\n')[0]), `${reward.id} says nothing about itself`); continue }
    // The form puts the colons away, everything else is there word by word.
    const letters = (text: string) => text.replaceAll(/[\s：:]/g, '')
    for (const line of reward.text![locale].split('\n')) assert.ok(letters(said).includes(letters(line)), `${reward.id} does not say “${line}”`)
    if (reward.slot === 'page') assert.ok(html.includes(`aria-label="${reward.about[locale]}"`))
  }
})

test('the pictures keep their word: thirty stars, five kinds of handwriting on a full rota, and a beat that is missing', () => {
  const big = (id: string) => markup(createElement(Keepsake, { reward: rewardById.get(id)!, locale: 'zh' }))
  const river = big('page-star-river'), [left, top, wide, high] = river.match(/viewBox="([^"]+)" role="img"/)![1].split(' ').map(Number), stars = river.match(/data-thirty="" d="([^"]+)"/)![1].split('Z').filter(Boolean)
  assert.equal(stars.length, 30)
  for (const star of stars) assert.ok([...star.matchAll(/-?\d+(\.\d+)?/g)].map(o => Number(o[0])).every((v, k) => k % 2 ? v > top && v < top + high : v > left && v < left + wide), `a star nobody can count, for it lies outside of the picture: ${star}`)
  assert.equal([...big('page-rota').matchAll(/data-sign=/g)].length, 30, 'the rota has an empty box')
  assert.equal(big('letter-two-minutes').match(/data-beats="" d="([^"]+)"/)![1].split('M').length - 1, 119)
})

test('the shift card has a place for the title and the badge, also while there are none', () => {
  const numbers = [{ value: '12', label: 'Tasks' }, { value: '31', label: 'Stars' }, { value: '7', label: 'Honours' }], title = REWARDS.find(o => o.slot === 'title')!, badge = REWARDS.find(o => o.slot === 'badge')!
  for (const { id: race, name } of RACES) for (const locale of ['zh', 'en'] as const) {
    const full = markup(createElement(ShiftCard, { locale, race, title, badge, numbers })), empty = markup(createElement(ShiftCard, { locale, race, title: null, badge: null, numbers }))
    for (const text of [name[locale], title.name[locale], '12', '31', '7']) assert.ok(full.includes(text), `${race} ${locale}: ${text}`)
    assert.match(full, /fl-emblem/); assert.doesNotMatch(empty, /fl-emblem/); assert.ok(empty.includes(locale === 'zh' ? '见习' : 'Trainee')); assert.ok(empty.includes(locale === 'zh' ? '还没有别徽章' : 'No badge yet'))
  }
})
