import type { Page } from '@playwright/test'

export async function serveBasemapFixture(page: Page) {
  await page.route('https://tiles.openfreemap.org/styles/liberty', (route) => route.fulfill({
    json: {
      version: 8,
      sources: {
        basemap: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: 'OpenFreeMap' },
      },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#dce6d9' } },
        { id: 'basemap', type: 'circle', source: 'basemap' },
      ],
    },
  }))
}
