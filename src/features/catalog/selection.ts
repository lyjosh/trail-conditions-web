export interface Selection {
  kind: 'trailhead' | 'peak' | 'viewpoint'
  slug: string
  name: string
  coordinates: [number, number]
  hasRoute?: boolean
  source?: string
  sourceUrl?: string
}
