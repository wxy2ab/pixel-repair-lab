import { expect, test, type Page } from '@playwright/test'
import { emptyJournal, JOURNAL_KEY } from '../src/web/minigames/hero-towers/achievements'
import { WARDROBE_KEY } from '../src/web/minigames/hero-towers/rewards'

const url = '/games/hero-towers/index.html'
test.use({ launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}, hasTouch:true })
test.setTimeout(120_000)

function wardrobe(page: Page) {
  return page.evaluate(key => {
    const w = JSON.parse(localStorage.getItem(key) ?? '{}')
    return { claimed:(w.claimed ?? []).sort(), equipped:(w.equipped ?? []).sort() }
  }, WARDROBE_KEY)
}

async function preview(page: Page) {
  const dialog = page.locator('dialog.reward-detail')
  const canvas = dialog.locator('canvas')
  await expect(canvas).toBeVisible({timeout:20000})
  await expect(canvas).toHaveAttribute('data-engine', /three\.js/, {timeout:20000})
  return dialog
}

test('on a phone an imported achievement grants a hero outfit, with a separate claim, equip and reset', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:minigames:hero-towers:cleared','{"1":0}'))
  await page.goto(url)
  const hall = page.locator('.hall-link:not(.book-link)')
  const first = page.locator('.hall-entry[data-id="clears-1"]')
  await hall.tap()
  await expect(first).toContainText('补认')
  const date = await first.locator('time').getAttribute('datetime')
  await first.locator('.hall-reward').tap()
  const dialog = await preview(page)
  const equip = dialog.locator('.reward-equip')
  await dialog.getByRole('button',{name:'对比原装'}).tap()
  await expect(dialog.locator('.reward-compare button')).toHaveAttribute('aria-pressed','true')
  await expect(dialog.locator('.reward-demo button:enabled')).toHaveCount(0)
  await preview(page)
  await dialog.getByRole('button',{name:'查看皮肤'}).tap()
  await preview(page)
  await dialog.getByRole('button',{name:'攻击'}).tap()
  await dialog.getByRole('button',{name:'施法'}).tap()
  expect(await wardrobe(page)).toEqual({claimed:[],equipped:[]})
  await dialog.locator('.reward-claim').tap()
  await expect(equip).toHaveAttribute('aria-pressed','false')
  expect(await wardrobe(page)).toEqual({claimed:['clears-1'], equipped:[]})
  await equip.tap()
  await expect(equip).toHaveAttribute('aria-pressed','true')
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(first).toBeVisible()
  await page.reload()
  await hall.tap()
  await expect(first.locator('time')).toHaveAttribute('datetime',date!)
  await first.locator('.hall-reward').tap()
  await expect(equip).toHaveAttribute('aria-pressed','true')
  await expect(dialog.locator('.reward-claim:enabled')).toHaveCount(0)
  await equip.tap()
  await expect(equip).toHaveAttribute('aria-pressed','false')
  await dialog.locator('.reward-close').tap()
  expect(await wardrobe(page)).toEqual({claimed:['clears-1'],equipped:[]})
})

test('legendary hero and tower previews show matching weapons and let locked players try effects',async ({page})=>{
  const failures:string[] = []
  page.on('pageerror',e=>failures.push(e.message))
  await page.goto(url)
  await page.locator('.hall-link:not(.book-link)').click()
  await page.locator('.hall-vault').click()
  await page.locator('.reward-find select').selectOption('legendary')
  const items = page.locator('.reward-tile')
  await expect(items).toHaveCount(25)
  await expect(page.locator('.tile-legend')).toHaveCount(25)
  for (const [kind,count,name] of [['hero',13,'龙牙断王剑'],['tower',12,'幽焰龙首']] as const) {
    await page.locator('.reward-kind[data-kind="'+kind+'"]').click()
    await expect(items).toHaveCount(count)
    await page.getByRole('searchbox').fill(name)
    await expect(items).toHaveCount(1)
    await items.click()
    const dialog = await preview(page)
    await expect(dialog.locator('.reward-weapon')).toContainText(name)
    await expect(dialog.locator('.reward-claim')).toBeDisabled()
    for (const label of ['攻击','施法']) {
      await dialog.getByRole('button',{name:label}).click()
      await page.evaluate(async () => {
        for (let i=0;i<17;i++) await new Promise(requestAnimationFrame)
      })
    }
    await dialog.locator('.reward-close').click()
    await page.getByRole('searchbox').fill('')
  }
  expect(failures).toEqual([])
  expect(await wardrobe(page)).toEqual({claimed:[],equipped:[]})
})

test('the mobile vault filters and searches both languages and lets players preview locked cosmetics', async ({page}) => {
  await page.setViewportSize({width:375,height:812})
  await page.goto(url)
  await page.locator('.hall-link:not(.book-link)').tap()
  await page.locator('.hall-vault').tap()
  const items = page.locator('.reward-tile')
  for (const [kind,count] of Object.entries({all:103,tower:36,castle:3,kill:16,aura:12,hero:36})) {
    await page.locator(`.reward-kind[data-kind="${kind}"]`).tap()
    await expect(items).toHaveCount(count)
  }
  const search = page.getByRole('searchbox')
  for (const term of ['谁在敲门','Knock Knock']) {
    if (term === 'Knock Knock') await page.getByRole('button',{name:'English'}).tap()
    await search.fill(term)
    await expect(items).toHaveCount(1)
    await expect(items).toHaveAttribute('data-id','apple-1')
    expect(await page.locator('.hall').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await items.tap()
  const dialog = await preview(page)
  await expect(dialog).toContainText('Knock Knock')
  await expect(dialog.locator('.reward-claim:enabled, .reward-equip:enabled')).toHaveCount(0)
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await dialog.locator('.reward-close').tap()
  await expect(page.locator('.reward-all:enabled')).toHaveCount(0)
  expect(await wardrobe(page)).toEqual({claimed:[],equipped:[]})
})

test('claiming all keeps locked items out and an outfit swap preserves the tower, kill effect and aura', async ({page}) => {
  const ids = ['apple-1','built-10','clears-1','flawless-1','kills-100']
  const journal = emptyJournal()
  for (const id of ids) journal.unlocked[id] = Date.now()
  await page.goto(url)
  await page.evaluate(([key,value]) => localStorage.setItem(key,value),[JOURNAL_KEY,JSON.stringify(journal)])
  await page.reload()
  const open = async () => {
    await page.locator('.hall-link:not(.book-link)').click()
    await page.locator('.hall-vault').click()
  }
  await open()
  const status = page.locator('.reward-find select')
  await status.selectOption('claim')
  await expect(page.locator('.reward-tile')).toHaveCount(ids.length)
  await page.locator('.reward-all').click()
  expect(await wardrobe(page)).toEqual({claimed:ids,equipped:[]})
  await expect(page.locator('.reward-tile')).toHaveCount(0)
  await status.selectOption('owned')
  for (const id of ['clears-1','built-10','kills-100','flawless-1','apple-1']) {
    await page.locator(`.reward-tile[data-id="${id}"]`).click()
    const dialog = await preview(page)
    const equip = dialog.locator('.reward-equip')
    await equip.click()
    await expect(equip).toHaveAttribute('aria-pressed','true')
    await dialog.locator('.reward-close').click()
  }
  await page.reload()
  await open()
  expect(await wardrobe(page)).toEqual({claimed:ids,equipped:ids.filter(id => id !== 'clears-1')})
  await status.selectOption('equipped')
  await expect(page.locator('.reward-tile')).toHaveCount(4)
  await status.selectOption('owned')
  await page.locator('.reward-tile[data-id="clears-1"]').click()
  await expect(page.locator('.reward-equip')).toHaveAttribute('aria-pressed','false')
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).unlocked,JOURNAL_KEY)).toEqual(journal.unlocked)
})
