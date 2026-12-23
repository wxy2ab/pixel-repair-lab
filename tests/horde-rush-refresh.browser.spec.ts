import { test, expect } from '@playwright/test'

const url = '/games/horde-rush/index.html'

test('English title and main menu use Legion TD', async ({ page }) => {
  await page.goto(url + '?lang=en')
  await expect(page).toHaveTitle('Legion TD · Road of Embers')
  await expect(page.locator('.rush-title h1')).toHaveText('Legion TD')
})

test('parchment charts use ten illustrated landmarks, map intel and no numbered pins', async ({page}) => {
  await page.goto(url)
  await expect(page).toHaveTitle('军团塔防 · 烽火归途')
  await expect(page.locator('.rush-title img')).toHaveAttribute('alt','军团塔防')
  await page.locator('.open-codex').click()
  await expect(page.locator('[data-boss]')).toHaveCount(9)
  await expect(page.locator('.codex-content canvas')).toHaveCount(0)
  await page.locator('.codex-notes .gold').click()
  await expect(page.locator('[data-mission="6"]')).toHaveAttribute('aria-pressed','true')
  await page.locator('.atlas-nav button').nth(1).click()
  await page.locator('.march-orders .plain').click()
  await expect(page.locator('dialog .hrs-nav option')).toHaveCount(4)
  await page.locator('dialog .hrs-nav select').selectOption('3')
  await expect(page.locator('.hrs-summary')).toContainText('第 4 波')
  await page.getByRole('button',{name:'守军手册'}).click()
  await expect(page.locator('.defenders details')).toHaveCount(2)
  await page.locator('.defenders summary').first().click()
  await expect(page.getByText('连弩塔',{exact:true})).toBeVisible()
  await page.keyboard.press('Escape')
  for (const size of [{width:1366,height:768},{width:390,height:844},{width:844,height:390},{width:320,height:568}]) {
    await page.setViewportSize(size)
    for (let tab=1; tab<=6; tab++) {
      await page.locator('.atlas-nav button').nth(tab).click()
      const markers = page.locator('.atlas-node')
      await expect(markers.locator('.landmark')).toHaveCount(10)
      const invalid = await markers.evaluateAll(nodes=>nodes.filter(node=>{
        const caption = node.querySelector('strong')!
        const rect = caption.getBoundingClientRect()
        const map = node.closest('.atlas-land')!.getBoundingClientRect()
        return !caption.innerText.trim() || /[0-9]/.test(node.textContent ?? '') ||
          rect.left < map.left || rect.right > map.right || rect.bottom > map.bottom
      }).map(el=>el.getAttribute('aria-label')))
      expect(invalid).toEqual([])
    }
  }
  await expect(page.locator('.map-counter')).toContainText('/ 30')
  await expect(page.locator('.briefing .gold')).toBeDisabled()
  await page.locator('.brief-body .plain').click()
  await expect(page.locator('[data-mission="3"]')).toHaveAttribute('aria-pressed','true')
})

test('trial unlocks, persists an independent field and resumes paused in the optional slot', async ({page})=>{
  test.setTimeout(180_000)
  await page.goto(url)
  await page.evaluate(()=>{
    const r = {stars:{}, kills:0, bosses:0, endless:0, best:{easy:0,normal:0,hard:0}}
    localStorage.setItem('horde-rush:web:awards-v1',JSON.stringify({stars:{1:3,2:2,3:1}, records:{auto:r,manual:r}, runs:{}, progress:{}, unlocked:{}}))
  })
  await page.reload()
  await page.locator('[data-menu=story]').click()
  await expect(page.locator('.map-counter')).toContainText('6 / 150')
  await page.locator('.atlas-nav button').last().click()
  await expect(page.locator('[data-mission="51"]')).toHaveClass(/ready/)
  await page.locator('.atlas .gold').click()
  await expect(page.getByTestId('horde-rush')).toHaveAttribute('data-save','saved',{timeout:60000})
  await page.reload()
  await page.locator('[data-menu=saves]').click()
  const row = page.locator('article[data-slot=side]')
  await expect(row).toContainText('孤桥箭雨')
  await row.locator('.plain').click()
  await expect(page.getByTestId('horde-rush')).toHaveAttribute('data-overlay','pause',{timeout:60000})
  await expect(page.locator('[data-act=resume]')).toBeVisible()
})
