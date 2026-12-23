import { test, expect } from '@playwright/test'

test('older medals retain their dates and grant claimable, equipable cosmetics', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    const key = 'horde-rush:web:awards-v1'
    if(localStorage.getItem(key)) return
    const record = {stars:{},kills:0,bosses:0,endless:0,best:{easy:0,normal:0,hard:0}}
    const day = new Date(2026,6,8,12).getTime()
    localStorage.setItem(key,JSON.stringify({
      runs:{}, progress:{}, stars:{1:3}, records:{manual:record,auto:record},
      unlocked:{departure:day,brave:day-86400000,whole:day},
    }))
  })
  await page.goto('/games/horde-rush/index.html?lang=en')
  const click = (selector:string) => page.locator(selector).click()
  await click('.honors')
  const search = page.locator('.hall input[type=search]')
  await search.fill('out of twin')
  await expect(page.locator('[data-medal]')).toHaveCount(1)
  await search.fill('Lightkeeper')
  await expect(page.locator('[data-medal]')).toHaveCount(0)
  await search.fill('')
  await click('[data-hall="4"]')
  await expect(page.locator('.unlock-day')).toHaveCount(2)
  await click('[data-medal=departure] .reward-link')
  await expect(page.locator('.gift-detail canvas')).toBeVisible()
  await click('[data-act=claim]')
  await click('[data-act=equip]')
  await page.keyboard.press('Escape')
  await click('[data-hall="3"]')
  await expect(page.locator('[data-reward]')).toHaveCount(100)
  await click('[data-act=claim-all]')
  await expect(page.locator('[data-act=claim-all]')).toBeDisabled()
  await click('[data-reward=brave]')
  await click('[data-act=equip]')
  await page.keyboard.press('Escape')
  await page.reload()
  await click('.honors')
  await click('[data-hall="3"]')
  await expect(page.locator('[data-reward=departure]')).toHaveAttribute('data-state','2')
  await expect(page.locator('[data-reward=brave]')).toHaveAttribute('data-state','1')
  await click('[data-reward=brave]')
  await click('[data-act=unequip]')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-state="1"]')).toHaveCount(0)
  await click('[data-reward=chapter1]')
  await expect(page.locator('.gift-detail [data-act]')).toHaveCount(0)
})
