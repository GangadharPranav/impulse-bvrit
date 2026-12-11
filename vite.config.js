import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const pages = [
  'index.html',
  'about/index.html',
  'events/index.html',
  'events/ceo-challenge/index.html',
  'events/ceo-challenge-2025/index.html',
  'events/verbal-nexus/index.html',
  'events/cmwc/index.html',
  'events/cmwc-2025/index.html',
  'team/index.html',
  'contact/index.html',
  'journey/index.html',
  'gallery/index.html',
]
const input = pages.map((page) => fileURLToPath(new URL(page, import.meta.url)))

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

function photoGrid(photos) {
  if (!photos?.length) return ''
  const figures = photos.map(({ src, alt, caption, width, height }) => {
    if (!/^\/assets\/[a-z0-9_/-]+\.(?:avif|jpe?g|png|webp)$/i.test(src)
      || !Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
      throw new Error(`Check the local event photo path and dimensions for ${src}`)
    }
    return `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(alt ?? '')}" width="${width}" height="${height}" loading="lazy" decoding="async"><figcaption>${escapeHtml(caption ?? '')}</figcaption></figure>`
  }).join('')
  return `<div class="event-photo-grid">${figures}</div>`
}

function instagramAlbum(post) {
  if (!post) return ''
  const { code, slide, title, description } = post
  if (!code || !/^[A-Za-z0-9_-]+$/.test(code)
    || (slide !== undefined && (!Number.isInteger(slide) || slide < 2))) {
    throw new Error(`Check the Instagram photo album for ${code}`)
  }
  const path = `p/${code}/`
  const permalink = `https://www.instagram.com/impulsebvrit/${path}${slide ? `?img_index=${slide}` : ''}`
  const embed = `https://www.instagram.com/${path}embed/`
  return `
    <p>${escapeHtml(description)}</p>
    <div class="info-actions">
      <button class="button button-mint" type="button" data-embed-toggle aria-controls="event-instagram" aria-expanded="false" hidden>Preview photo album</button>
      <a class="button event-results-link" href="${permalink}" target="_blank" rel="noopener noreferrer">${slide ? 'Open the photo on Instagram' : 'View album on Instagram'}</a>
    </div>
    <div class="media-embed" id="event-instagram" hidden>
      <iframe title="${escapeHtml(title)} on Instagram" data-embed-src="${embed}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>`
}

function eventMedia(media) {
  const photos = photoGrid(media?.photos)
  const instagram = instagramAlbum(media?.instagram)
  if (!photos && !instagram) return ''
  return `<section class="event-gallery" id="photos" aria-labelledby="event-photos-title" data-reveal>
    <h2 id="event-photos-title">Event photos</h2>
    ${photos}
    ${instagram}
  </section>`
}

let siteBase = '/'

const sitePartials = {
  name: 'impulse-site-partials',
  configResolved(config) {
    siteBase = config.base
  },
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      const page = html.match(/data-page="([a-z]+)"/)?.[1] ?? 'home'
      const event = html.match(/data-event-media="([a-z0-9-]+)"/)?.[1]
      const media = event
        ? JSON.parse(readFileSync(new URL('./content/event-media.json', import.meta.url), 'utf8'))[event]
        : null
      return html
        .replace(/<!-- include:([a-z]+) -->/g, (_, name) =>
          readFileSync(new URL(`./partials/${name}.html`, import.meta.url), 'utf8').trim())
        .replace(/ data-nav="([a-z]+)"/g, (_, link) => link === page ? ' aria-current="page"' : '')
        .replaceAll('{{event-media}}', () => eventMedia(media))
        .replaceAll('{{event-results}}', () => media?.results
          ? `<div class="info-actions"><a class="button event-results-link" href="${escapeHtml(media.results)}" target="_blank" rel="noopener noreferrer">View published results</a></div>`
          : '')
        .replace(/(<a\b[^>]*?\shref=")\/(?!\/)([^"]*)"/g, (_, prefix, path) =>
          prefix + siteBase + path + '"')
    },
  },
}

export default defineConfig({ plugins: [sitePartials], build: { rolldownOptions: { input } } })
