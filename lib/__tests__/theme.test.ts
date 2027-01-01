import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../..')
const css = readFileSync(path.join(root, 'app/globals.css'), 'utf8')

/** The declarations of one top-level rule, such as `:root` or `.dark`. */
function declarations(selector: string): Record<string, string> {
  const escaped = selector.replace('.', '\\.')
  const blocks = [...css.matchAll(new RegExp(`^${escaped} \\{([^}]*)\\}`, 'gm'))]
  return Object.fromEntries(
    blocks.flatMap(([, body]) =>
      [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value])
    )
  )
}

const LEVELS = ['--level-none', '--level-1', '--level-2', '--level-3']

describe('derailleur theme', () => {
  it('uses the derailleur teal as the light primary color', () => {
    expect(declarations(':root')['--primary']).toBe('#0a6b63')
  })

  it.each([':root', '.dark'])('defines the four level colors in %s', (selector) => {
    expect(Object.keys(declarations(selector))).toEqual(expect.arrayContaining(LEVELS))
  })

  // mapbox-gl.css sets its own font on the map container, which covers the popup and attribution.
  it('gives the map container the site font', () => {
    expect(declarations('.mapboxgl-map')['font-family']).toBe('var(--font-sans), sans-serif')
  })

  // At half strength the focus ring falls under 3:1 against the light page.
  it('draws no focus ring or outline at half strength', () => {
    const halfStrength = ['app', 'components'].flatMap((dir) =>
      readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.(tsx?|css)$/.test(file))
        .map((file) => path.join(dir, file))
        .filter((file) =>
          /(ring-ring|outline-ring)\/50/.test(readFileSync(path.join(root, file), 'utf8'))
        )
    )

    expect(halfStrength).toEqual([])
  })
})
