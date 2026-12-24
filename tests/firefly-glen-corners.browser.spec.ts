import { expect, test, type Page } from '@playwright/test'
import { observeStory, startStory } from '../games/firefly-glen/story'
import { act, DAY, step, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { target } from '../src/web/minigames/firefly-glen/WishStroke'

test.use({ viewport: { width: 1240, height: 800 }, launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.beforeEach(({}, info) => info.setTimeout(300_000))

function prepare(n: 5 | 7 | 19, granted: number) {
  const g = startStory(n)
  g.corners = {}
  let seen = 0
  for (let i = 0; i < 6*DAY; i++) {
    step(g)
    if (g.events.length) observeStory(g, g.events.splice(0))
    const w = g.wishes.find(w => (n === 19 ? w.dream === 'starmap' : w.story === (n === 5 ? 'bench' : 'sunring')) && w.open)
    if (w) {
      if (seen++ === granted) return g
      if (!act(g,{type:'cast',kind:w.needs[0],...target(w)})) throw Error('wish failed')
    }
    if (granted === 3 && seen === 3 && g.corners.bench && g.corners.bench.every(s=>g.folk.find(f=>f.name===s.name)?.sit)) return g
  }
  throw Error('the wish never came')
}

async function open(page: Page, g: Glen) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/games/firefly-glen/index.html?lang=zh')
  await expect(page.locator('.wind-start')).toBeEnabled({ timeout: 50000 })
  await page.evaluate(async town => {
    const path = '/games/firefly-glen/archive.ts'
    const { newSlot } = await import(path)
    await newSlot('story',town)
  }, g)
  await page.reload()
  await page.getByRole('button',{ name: '回到我的小镇' }).click({timeout:50000})
  const game = page.getByTestId('firefly-glen')
  await expect(game).toHaveAttribute('data-ready','true',{timeout:125000})
  return errors
}

const card = (page: Page) => page.locator('.fg-card')
async function corners(page: Page) {
  await page.getByRole('button',{name:'小镇菜单'}).click()
  await page.getByRole('button',{name:'街角故事', exact:true}).click()
  await expect(card(page)).toContainText('树下的小台')
}

test('an unfinished rain stroke is free, the full stroke grants the wish and a corner can change plans before payment',async ({page}) => {
  const errors = await open(page, prepare(7,0))
  await page.locator('.fg-wish[data-story="true"]').first().click()
  const stroke = card(page).locator('[data-stroke=rain]')
  await expect(stroke).toBeVisible()
  await stroke.scrollIntoViewIfNeeded()
  const drag = async (from: number, to: number) => {
    const r = (await stroke.boundingBox())!
    await page.mouse.move(r.x+from*r.width,r.y+r.height/2)
    await page.mouse.down()
    await page.mouse.move(r.x+to*r.width,r.y+r.height/2,{steps:7})
    await page.mouse.up()
  }
  await drag(.1,.48)
  await expect(stroke).toBeVisible()
  await drag(.1,.92)
  await expect(stroke).toBeHidden()
  await corners(page)
  await card(page).getByText('给风的路标').click()
  await card(page).getByText('这里可以歇歇脚').click()
  await card(page).getByText('换个主意').click()
  await card(page).getByText('这里可以放风筝').click()
  await card(page).locator('.fg-send').click()
  await expect(card(page)).toContainText(/材料备齐|红风筝/)
  await page.setViewportSize({width:390,height:840})
  expect(await card(page).evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy()
  expect(errors).toEqual([])
})

test('the river bench identifies both people, its date and the shared orange',async ({page}) => {
  const errors = await open(page,prepare(5,3))
  await page.getByRole('button',{name:'暂停',exact:true}).click()
  await corners(page)
  await card(page).getByText('听水长椅').click()
  await expect(card(page)).toContainText('一个橘子')
  await expect(card(page)).toContainText('第 5 章')
  if (process.env.GLEN_POSTCARDS) {
    await page.waitForTimeout(6800)
    await page.screenshot({path:'games/firefly-glen/screens/corner-bench.jpg', quality:93})
  }
  expect(errors).toEqual([])
})

test('trace the resident’s constellation and return to the signed public chart',async ({page}) => {
  const errors = await open(page,prepare(19,2))
  // This is the last objective on the page. Pause to inspect the chart before turning it.
  await page.getByRole('button',{name:'暂停',exact:true}).click()
  await page.locator('.fg-wish[data-story="true"][data-kind="spark"]').first().click()
  const stroke = card(page).locator('[data-stroke=spark]')
  await expect(stroke).toBeVisible()
  await stroke.scrollIntoViewIfNeeded()
  const box = (await stroke.boundingBox())!
  const move = (x: number, y: number) => page.mouse.move(box.x+x*box.width/222,box.y+y*box.height/72,{steps:3})
  await move(20,55)
  await page.mouse.down()
  for (const [x,y] of [[65,23],[118,42],[151,18],[202,33]]) await move(x,y)
  await page.mouse.up()
  await expect(stroke).toBeHidden()
  await corners(page)
  await card(page).getByText('一张夜空图').click()
  await card(page).getByText('凑近看').click()
  await expect(card(page)).toContainText('第 19 章')
  await expect(card(page)).toContainText('这颗是今晚新来的')
  if (process.env.GLEN_POSTCARDS) {
    await page.waitForTimeout(6700)
    await page.screenshot({path:'games/firefly-glen/screens/corner-stars.jpg', quality:93})
  }
  expect(errors).toEqual([])
})
