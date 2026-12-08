import { expect } from '@playwright/test'

/** Measures default opaque text/surfaces using the W3C sRGB contrast formula. */
export async function expectTextContrast(target, selectors) {
  const contrasts = await target.evaluate((element, { foreground, backgrounds }) => {
    // Any computed colour (`rgb()`, `oklab()`, `color(srgb …)` from color-mix) as sRGB bytes, read back from a canvas
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const bytes = color => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)

      return Array.from(context.getImageData(0, 0, 1, 1).data)
    }
    const luminance = color => {
      const channels = bytes(color).slice(0, 3).map(value => {
        const normalized = value / 255

        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4
      })

      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
    }
    const text = element.querySelector(foreground)
    const foregroundLuminance = luminance(getComputedStyle(text).color)

    return backgrounds.map(selector => {
      let surface = selector === ':scope' ? element : element.querySelector(selector)
      let color = getComputedStyle(surface).backgroundColor
      while (bytes(color)[3] === 0 && surface.parentElement) {
        surface = surface.parentElement
        color = getComputedStyle(surface).backgroundColor
      }
      const backgroundLuminance = luminance(color)

      return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
        / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
    })
  }, selectors)
  for (const contrast of contrasts) {
    expect(contrast).toBeGreaterThanOrEqual(4.5)
  }
}
