import axe from 'axe-core'
import { expect, type Page } from '@playwright/test'

export async function expectAccessible(page: Page) {
  await page.addScriptTag({ content: axe.source })
  const violations = await page.evaluate(async () => {
    const engine = (window as typeof window & { axe?: typeof axe }).axe
    if (!engine) throw new Error('Accessibility scanner did not load')
    const result = await engine.run({ runOnly: { type: 'tag', values: [
      'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa',
    ] } })
    return result.violations.map(({ id, help, nodes }) => ({
      id, help, elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    }))
  })
  expect(violations).toEqual([])
}
