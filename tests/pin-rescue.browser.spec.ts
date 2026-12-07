import { expect, test } from '@playwright/test'

test('a phone player can open a vault, melt the gold, retry and save a real win', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#challenge-zone')
  const route = page.getByRole('region', { name: '闯关路线', exact: true })
  await route.locator('[data-challenge-route="pin-rescue"]').click()
  await route.getByRole('button', { name: '泉眼金库', exact: true }).click()
  const vault = page.getByTestId('pin-rescue')
  await expect(vault).toHaveAttribute('data-phase', 'ready')
  await vault.getByRole('button', { name: '开始挑战' }).click()
  await vault.getByRole('button', { name: '拔金币仓针' }).click()
  await expect(vault).toHaveAttribute('data-status', 'burned')
  await vault.getByRole('button', { name: '再试一次' }).click()
  await vault.getByRole('button', { name: '暂停' }).click()
  await expect(vault.getByRole('button', { name: '拔清泉仓针' })).toBeDisabled()
  await vault.getByRole('button', { name: '继续' }).click()
  await vault.getByRole('button', { name: '拔清泉仓针' }).click()
  await vault.getByRole('button', { name: '拔熔岩仓针' }).click()
  await expect(vault.getByRole('status')).toContainText('可以放金')
  await vault.getByRole('button', { name: '拔金币仓针' }).click()
  await expect(vault).toHaveAttribute('data-status', 'won')
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('pixel-repair-lab:challenge-scores') ?? '{}')['pin-rescue-spring-vault']?.['pin-rescue:1']?.best?.kind
  )).toBe('pin-rescue')
  await page.reload()
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('pixel-repair-lab:completed') ?? '[]').includes('pin-rescue-spring-vault')
  )).toBe(true)
})
