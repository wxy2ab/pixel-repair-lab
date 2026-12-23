import assert from 'node:assert/strict'
import test from 'node:test'
import { BOSSES, bossPlanFor } from '../src/web/minigames/hero-towers/bosses'
import { CHAPTERS, CHAPTER_SIZE } from '../src/web/minigames/hero-towers/chapters'
import { HEROES } from '../src/web/minigames/hero-towers/hero'
import { LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { EPILOGUE, PROLOGUE, STORY, storyFor } from '../src/web/minigames/hero-towers/story'

test('the chapter map and battle story use the same numbered stages', () => {
  assert.equal(STORY.length, CHAPTERS.length)
  assert.equal(STORY.length * CHAPTER_SIZE, LEVEL_COUNT)
  for (const [index, { title, intro, levels }] of STORY.entries()) {
    assert.equal(levels.length, CHAPTERS[index].levels.length)
    for (const [offset, beat] of levels.entries()) {
      const stage = index * CHAPTER_SIZE + offset + 1
      assert.deepEqual(storyFor(stage), { title, intro, ...beat })
    }
  }
  for (const invalid of [0, -1, 1.5, NaN, LEVEL_COUNT + 1]) assert.throws(() => storyFor(invalid), RangeError)
})

for (const locale of ['zh', 'en'] as const) {
  test(`every ${locale} story beat matches its own battle and the heroes recruited there`, () => {
    const passages = [PROLOGUE, EPILOGUE]
    for (const chapter of STORY) passages.push(chapter.title, chapter.intro)
    for (let stage = 1; stage <= LEVEL_COUNT; stage++) {
      const { before, after } = storyFor(stage)
      passages.push(before, after)
      const opponent = BOSSES[bossPlanFor(stage).final].name[locale]
      assert.ok(before[locale].includes(opponent), `Level ${stage} should introduce ${opponent}`)
      for (const hero of Object.values(HEROES)) {
        if (hero.unlock === stage) assert.ok(after[locale].includes(hero.name[locale]), `Missing ${hero.name[locale]} after level ${stage}`)
      }
    }
    const lines = passages.map(text => text[locale].trim())
    assert.ok(lines.every(Boolean))
    assert.equal(new Set(lines).size, lines.length)
  })
}
