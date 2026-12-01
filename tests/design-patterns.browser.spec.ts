import { expect, test, type Page } from '@playwright/test'

async function openCourse(page: Page) {
  await page.goto('/#track-design-patterns')
  await page.locator('[data-unit="design-patterns"]').click({ timeout: 30_000 })
}

function lesson(page: Page, name: string) {
  return page.locator('.mission-list button').filter({ has: page.getByText(name, { exact: true }) })
}

test('changing the strategy moves the same robot to another lane and reveals its Python', async ({ page }) => {
  await openCourse(page)
  const bench = page.getByTestId('pattern-workbench')
  const run = bench.getByTestId('pattern-run')
  await expect(bench.getByTestId('pattern-code')).toHaveCount(0)
  await expect(bench.locator('.pattern-fork-runner .sprout-figure[data-idle]')).toBeVisible()
  await run.click()
  await expect(bench.getByTestId('pattern-result')).toHaveAttribute('data-actual', '"left"')
  await expect(bench.locator('.sprout-figure[data-idle]')).toHaveCount(0)
  await bench.getByTestId('pattern-option-1').click()
  await run.click()
  await expect(bench.getByTestId('pattern-result')).toHaveAttribute('data-actual', '"right"')
  await expect(bench.locator('.pattern-shadow')).toHaveAttribute('data-end', 'left')
  await bench.getByTestId('pattern-code').locator('summary').click()
  await expect(bench.getByTestId('pattern-code').locator('pre')).toContainText('def choose_lane(')
  await expect(bench.getByTestId('pattern-code').locator('[data-changed="true"]').first()).toBeVisible()
  await expect(bench.getByTestId('pattern-code').locator('[aria-current="step"]')).toContainText('return')
  for (const i of [1, 2]) {
    await bench.getByTestId('pattern-trial-' + i).click()
    await run.click()
  }
  await expect(lesson(page, '同一个岔口，两种跑法')).toHaveAttribute('data-done', 'true')
  await lesson(page, '把两张卡放上试车台').click()
  await page.getByRole('button', { name: '运行', exact: true }).click()
  await expect(lesson(page, '把两张卡放上试车台')).toHaveAttribute('data-done', 'true')
})

test('a saved lane function can deliver the original game and pass both change orders by mouse', async ({ page }) => {
  test.setTimeout(80_000)
  await openCourse(page)
  await lesson(page, '让维修车认新策略卡').click()
  for (const name of ['逐个检查卡上的车道', '交回等待信号']) {
    await page.getByRole('button', { name, exact: true }).click()
  }
  const run = page.getByRole('button', { name: '运行', exact: true })
  await run.click()
  await page.getByRole('button', { name: '保存到我的算法', exact: true }).click()
  const capstone = lesson(page, '改规则日')
  await capstone.click()
  const orders = page.getByRole('region', { name: '改动单验收' })
  await expect(orders).toHaveCount(0)
  await page.getByRole('button', { name: '试跑并交付' }).click()
  await expect(orders.getByRole('button', { name: /原玩法/ })).toContainText('2/2')
  await expect(orders.getByRole('button', { name: /右道优先/ })).toContainText('0/2')
  await expect(capstone).not.toHaveAttribute('data-done', 'true')
  await page.getByRole('button', { name: '用我的函数 · choose_open_lane' }).click()
  await expect(page.locator('#advanced-python')).toHaveValue(/from my_algorithms import choose_open_lane/)
  await expect(orders.getByRole('button', { name: /原玩法/ })).toContainText('等待复测')
  for (const name of ['右优先卡先查右道', '接灯的工单登记终点灯', '用本单的设置出车']) {
    await page.getByRole('button', { name, exact: true }).click()
  }
  await run.click()
  await expect(orders.getByRole('button', { name: /原玩法/ })).toContainText('2/2')
  await expect(orders.getByRole('button', { name: /右道优先/ })).toContainText('2/2')
  await expect(orders.getByRole('button', { name: /终点灯/ })).toContainText('3/3')
  await expect(capstone).toHaveAttribute('data-done', 'true')
})
