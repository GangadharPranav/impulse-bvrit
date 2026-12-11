import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const root = document.documentElement
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const canPin = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 540px)')
const mobile = matchMedia('(max-width: 630px)')
const lenis = new Lenis({ smoothWheel: true, syncTouch: false, lerp: .125 })
root.classList.add('has-script')
gsap.ticker.add((time) => lenis.raf(time * 1000))
gsap.ticker.lagSmoothing(0)

lenis.on('scroll', ({ progress }) => {
  root.style.setProperty('--read-progress', progress)
  ScrollTrigger.update()
})

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]')
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

  const hash = link.getAttribute('href')
  const target = document.getElementById(hash.slice(1))
  if (!target) return

  event.preventDefault()
  if (location.hash !== hash) history.pushState(null, '', hash)
  lenis.scrollTo(target, {
    immediate: reduceMotion.matches,
    onComplete: () => {
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1
      target.focus({ preventScroll: true })
    },
  })
})

function placeArtwork(image, { width, height }, shot, { anchorX = .5, anchorY = .5, bleed = 0 } = {}) {
  if (!width || !height) return null
  const aspect = 1.5
  const artWidth = Math.max(width, height * aspect) * shot.zoom
  const artHeight = artWidth / aspect
  const insetX = (artWidth - width) / 2
  const insetY = (artHeight - height) / 2
  const x = gsap.utils.clamp(-insetX, insetX + width * bleed, (anchorX - .5) * width - (shot.x - .5) * artWidth)
  const y = gsap.utils.clamp(-insetY, insetY, (anchorY - .5) * height - (shot.y - .5) * artHeight)
  gsap.set(image, { x, y, scale: shot.zoom })
  return { width, height, left: x - insetX, top: y - insetY, artWidth, artHeight }
}

function replayAnimation(element) {
  element.classList.remove('is-changing')
  void element.offsetWidth
  element.classList.add('is-changing')
}

const effects = gsap.matchMedia()

function startRoundtable() {
  const conversation = document.querySelector('[data-conversation]')
  const track = conversation.querySelector('.conversation-track')
  const steps = [...track.children]
  const stage = conversation.querySelector('.conversation-stage')
  const frame = conversation.querySelector('.conversation-image')
  const painting = frame.querySelector('img')
  const copy = conversation.querySelector('.dialogue-copy')
  const label = conversation.querySelector('[data-dialogue-label]')
  const quote = conversation.querySelector('[data-dialogue-quote]')
  const dialogueEvent = conversation.querySelector('[data-dialogue-event]')
  const cuts = conversation.querySelector('.cut-lines')
  const speakerLinks = [...conversation.querySelectorAll('.speaker-navigation a')]
  const audio = conversation.querySelector('.audio-toggle')
  const audioStatus = conversation.querySelector('[data-audio-status]')
  const speech = window.speechSynthesis
  const seats = [
    { x: .165, y: .468, zoom: 1.53 },
    { x: .363, y: .476, zoom: 1.62 },
    { x: .63, y: .44, zoom: 1.62 },
    { x: .86, y: .493, zoom: 1.56 },
  ]

  const heroFrame = document.querySelector('.hero-image')
  const heroArt = heroFrame.querySelector('img')
  const destinations = steps.map((step) => step.querySelector('.transcript a'))

  function createPersonLinks(container) {
    const group = container.querySelector('.person-links')
    return destinations.map((destination, index) => {
      const link = document.createElement('a')
      const tooltip = document.createElement('span')
      link.className = 'person-link'
      link.href = destination.getAttribute('href')
      link.hidden = true
      tooltip.textContent = destination.textContent
      link.setAttribute('aria-label', 'Student ' + (index + 1) + ' · ' + tooltip.textContent)
      link.append(tooltip)
      group.append(link)
      return link
    })
  }

  const heroPeople = createPersonLinks(heroFrame)
  const conversationPeople = createPersonLinks(frame)
  let frameSize = { width: frame.clientWidth, height: frame.clientHeight }
  let heroLayout
  const heroMotion = { zoom: 1, yPercent: 0 }

  function sizePeople(links, width, height) {
    const linkWidth = Math.max(44, Math.min(215, .175 * width)) + 'px'
    const linkHeight = Math.max(50, Math.min(220, .34 * height)) + 'px'
    for (const link of links) {
      link.style.width = linkWidth
      link.style.height = linkHeight
    }
  }

  function positionPeople(links, containerWidth, containerHeight, artLeft, artTop, artWidth, artHeight) {
    links.forEach((link, i) => {
      const x = artLeft + seats[i].x * artWidth
      const y = artTop + (seats[i].y + .052) * artHeight
      const outside = x < 18 || x > containerWidth - 18 || y < 18 || y > containerHeight - 18
      if (link.hidden !== outside) link.hidden = outside
      if (!outside) link.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px'
    })
  }

  function updateHeroPeople() {
    if (!heroLayout) return
    const { width, height, pictureWidth, pictureHeight, imageTop, contained } = heroLayout
    const scaledWidth = pictureWidth * heroMotion.zoom
    const scaledHeight = pictureHeight * heroMotion.zoom
    const artWidth = contained ? Math.min(scaledWidth, scaledHeight * 1.5) : Math.max(scaledWidth, scaledHeight * 1.5)
    const artHeight = artWidth / 1.5
    const left = (pictureWidth - scaledWidth) / 2 - (artWidth - scaledWidth) * .54
    const top = imageTop + (pictureHeight - scaledHeight) / 2 + pictureHeight * heroMotion.yPercent / 100
      - (artHeight - scaledHeight) * .51
    positionPeople(heroPeople, width, height, left, top, artWidth, artHeight)
  }

  function measureHero() {
    heroLayout = {
      width: heroFrame.clientWidth, height: heroFrame.clientHeight,
      pictureWidth: heroArt.offsetWidth, pictureHeight: heroArt.offsetHeight, imageTop: heroArt.offsetTop,
      contained: getComputedStyle(heroArt).objectFit === 'contain',
    }
    sizePeople(heroPeople, heroLayout.width, heroLayout.height)
    updateHeroPeople()
  }

  const camera = { ...seats[0] }
  let currentSpeaker = -1
  let audioEnabled = false
  let utterance
  let speakerTrigger
  let cameraTimeline
  let narrationTrigger

  function stopNarration() {
    const wasSpeaking = audioEnabled
    audioEnabled = false
    utterance = null
    if (wasSpeaking) speech.cancel()
    audio.setAttribute('aria-pressed', 'false')
    audio.querySelector('span').textContent = 'Listen'
  }

  function narrate(index) {
    if (!audioEnabled) return

    utterance = null
    speech.cancel()
    const text = steps[index].querySelector('blockquote').textContent.replace(/^[“]|[”]$/g, '')
    const next = new SpeechSynthesisUtterance(text)
    const localVoices = speech.getVoices().filter((voice) => voice.localService)
    const indianVoices = localVoices.filter((voice) => /^en[-_]IN$/.test(voice.lang))
    const englishVoices = localVoices.filter((voice) => /^en[-_]/.test(voice.lang))
    const voices = indianVoices.length ? indianVoices : englishVoices
    const voice = voices[index % voices.length]
    if (voice) next.voice = voice
    next.lang = voice?.lang || 'en-IN'
    next.pitch = [.96, 1.07, .91, 1.03][index]
    next.rate = .94
    next.onerror = () => {
      if (utterance !== next) return
      stopNarration()
      audioStatus.textContent = 'Read-aloud is unavailable in this browser. The dialogue is still on screen.'
    }
    utterance = next
    speech.speak(next)
  }

  if (speech && 'SpeechSynthesisUtterance' in window) {
    audio.hidden = false
    audio.addEventListener('click', () => {
      if (audioEnabled) {
        stopNarration()
      } else {
        audioStatus.textContent = ''
        audioEnabled = true
        audio.setAttribute('aria-pressed', 'true')
        audio.querySelector('span').textContent = 'Mute'
        narrate(currentSpeaker)
      }
    })
  }
  window.addEventListener('pagehide', stopNarration)

  function selectSpeaker(index, animate = false) {
    if (index === currentSpeaker) return
    currentSpeaker = index
    const step = steps[index]
    frame.dataset.speaker = index + 1
    label.textContent = step.querySelector('h3').textContent
    quote.textContent = step.querySelector('blockquote').textContent
    dialogueEvent.href = destinations[index].getAttribute('href')
    dialogueEvent.textContent = destinations[index].textContent
    speakerLinks.forEach((link, number) => {
      if (number === index) link.setAttribute('aria-current', 'step')
      else link.removeAttribute('aria-current')
    })
    if (animate) {
      replayAnimation(cuts)
      replayAnimation(copy)
    }
    narrate(index)
  }

  function updateConversationFrame() {
    if (canPin.matches) {
      const shot = placeArtwork(painting, frameSize, camera, {
        anchorX: mobile.matches ? .5 : .62, anchorY: .385, bleed: mobile.matches ? 0 : .29,
      })
      if (!shot) return
      const focus = (shot.left + camera.x * shot.artWidth) / shot.width * 100
      frame.style.setProperty('--focus-x', focus + '%')
      positionPeople(conversationPeople, shot.width, shot.height, shot.left, shot.top, shot.artWidth, shot.artHeight)
    } else {
      const { width, height } = frameSize
      const artWidth = Math.max(width, height * 1.5)
      const artHeight = artWidth / 1.5
      positionPeople(conversationPeople, width, height, (width - artWidth) / 2, (height - artHeight) / 2, artWidth, artHeight)
    }
  }

  function setupRoundtable() {
    speakerTrigger?.kill()
    cameraTimeline?.kill()
    narrationTrigger?.kill()
    stopNarration()
    root.classList.toggle('is-animated', canPin.matches)
    destinations.forEach((link) => {
      if (canPin.matches) link.tabIndex = -1
      else link.removeAttribute('tabindex')
    })

    if (!canPin.matches) {
      gsap.set(painting, { clearProps: 'transform' })
      updateConversationFrame()
      ScrollTrigger.refresh()
      return
    }

    currentSpeaker = -1
    Object.assign(camera, seats[0])
    selectSpeaker(0)
    updateConversationFrame()
    cameraTimeline = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onUpdate: updateConversationFrame })
    for (let i = 1; i < seats.length; i++) {
      cameraTimeline.to(camera, { ...seats[i], duration: .51 }, i - .51)
    }
    speakerTrigger = ScrollTrigger.create({
      trigger: track,
      start: () => 'top ' + getComputedStyle(stage).top,
      end: () => '+=' + (steps.at(-1).offsetTop - steps[0].offsetTop),
      animation: cameraTimeline,
      scrub: .50,
      onUpdate: (trigger) => {
        const next = Math.min(steps.length - 1, Math.floor(trigger.progress * (steps.length - 1) + .25))
        selectSpeaker(next, true)
      },
    })
    narrationTrigger = ScrollTrigger.create({
      trigger: conversation, start: 'top bottom', end: () => 'bottom ' + getComputedStyle(stage).top,
      onLeave: stopNarration, onLeaveBack: stopNarration,
    })
    ScrollTrigger.refresh()
  }

  new ResizeObserver(([entry]) => {
    frameSize = entry.contentRect
    sizePeople(conversationPeople, frameSize.width, frameSize.height)
    updateConversationFrame()
  }).observe(frame)
  canPin.addEventListener('change', setupRoundtable)
  setupRoundtable()

  const heroObserver = new ResizeObserver(measureHero)
  heroObserver.observe(heroFrame)
  heroObserver.observe(heroArt)
  measureHero()
  effects.add('(prefers-reduced-motion: no-preference)', () => {
    const hero = gsap.timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: {
        trigger: '.hero',
        start: () => 'top ' + getComputedStyle(root).getPropertyValue('--nav-height').trim(),
        end: 'bottom top', scrub: .58,
      },
    })
    hero.to(heroMotion, {
      zoom: 1.16, yPercent: 8,
      onUpdate: () => {
        gsap.set(heroArt, { scale: heroMotion.zoom, yPercent: heroMotion.yPercent, force3D: true })
        updateHeroPeople()
      },
    }, 0)
    hero.to('.hero-title-line > *', { yPercent: -24, opacity: .51, stagger: .06 }, 0)
    hero.to('.hero-description, .hero-copy .button', { y: -20, opacity: .68 }, .04)
    return () => {
      Object.assign(heroMotion, { zoom: 1, yPercent: 0 })
      gsap.set(heroArt, { clearProps: 'transform' })
      updateHeroPeople()
    }
  })
}

if (document.querySelector('[data-conversation]')) startRoundtable()

effects.add('(prefers-reduced-motion: no-preference)', () => {
  for (const panel of document.querySelectorAll('[data-scroll-copy]')) {
    gsap.fromTo(panel.querySelectorAll('[data-scroll-item]'), { y: 27, opacity: .64 }, {
      y: 0, opacity: 1, ease: 'none', stagger: .10,
      scrollTrigger: { trigger: panel, start: 'top 97%', end: 'clamp(top 60%)', scrub: .46 },
    })
  }
  for (const shot of document.querySelectorAll('[data-scroll-art]')) {
    const reveal = gsap.timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: { trigger: shot, start: 'top 96%', end: 'clamp(top 49%)', scrub: .54 },
    })
    reveal.fromTo(shot,
      { clipPath: 'polygon(9% 17%, 97% 7%, 91% 93%, 4% 92%)' },
      { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' }, 0)
    reveal.fromTo(shot.querySelector('img'), { scale: 1.18, yPercent: 4 }, { scale: 1, yPercent: 0 }, 0)
  }
  const reveals = gsap.utils.toArray('[data-reveal]')
  if (reveals.length) {
    ScrollTrigger.batch(reveals, {
      start: 'top 92%',
      once: true,
      onEnter: (items) => gsap.fromTo(items, { opacity: .65, y: 18 }, {
        opacity: 1, y: 0, duration: .65, stagger: .075, ease: 'power3.out', clearProps: 'transform,opacity',
      }),
    })
  }
  const journey = document.querySelector('[data-journey]')
  if (journey) {
    gsap.fromTo(journey, { '--journey-progress': 0 }, {
      '--journey-progress': 1, ease: 'none',
      scrollTrigger: { trigger: journey, start: 'top 65%', end: 'bottom 59%', scrub: .45 },
    })
  }
})

for (const button of document.querySelectorAll('[data-embed-toggle]')) {
  const panel = document.getElementById(button.getAttribute('aria-controls'))
  const player = panel.querySelector('iframe')
  const label = button.textContent
  button.hidden = false
  button.addEventListener('click', () => {
    const open = panel.hidden
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
    button.textContent = open ? 'Hide preview' : label
    if (open) player.src = player.dataset.embedSrc
    else player.removeAttribute('src')
    ScrollTrigger.refresh()
  })
}

const events = [...document.querySelectorAll('.event')]
const eventShots = {
  'ceo-challenge': [{ x: .5, y: .44, zoom: 1.09 }, { x: .38, y: .48, zoom: 1.41 }, { x: .65, y: .34, zoom: 1.52 }],
  'verbal-nexus': [{ x: .5, y: .39, zoom: 1.09 }, { x: .29, y: .31, zoom: 1.47 }, { x: .76, y: .31, zoom: 1.5 }],
  cmwc: [{ x: .5, y: .44, zoom: 1.09 }, { x: .52, y: .33, zoom: 1.49 }, { x: .7, y: .47, zoom: 1.42 }],
}

for (const event of events) {
  const media = event.querySelector('.event-media')
  const praxis = event.closest('.praxis')
  const art = event.querySelector('.event-art')
  const swipe = event.querySelector('.event-swipe')
  const phase = event.querySelector('.event-phase')
  const buttons = [...event.querySelectorAll('.event-steps button')]
  const shots = eventShots[event.id]
  const framing = { ...shots[0] }
  let mediaSize = { width: media.clientWidth, height: media.clientHeight }
  let manual = false

  praxis.dataset.scene = event.id

  function render() {
    placeArtwork(art, mediaSize, framing)
  }

  new ResizeObserver(([entry]) => {
    mediaSize = entry.contentRect
    render()
  }).observe(media)
  effects.add('(prefers-reduced-motion: no-preference)', () => {
    const progress = { value: 0 }
    gsap.to(progress, {
      value: 1, ease: 'none',
      scrollTrigger: { trigger: event, start: 'top 95%', end: 'bottom 16%', scrub: .64 },
      onUpdate: () => {
        if (manual) return
        framing.zoom = 1.06 + .23 * progress.value
        framing.y = .43 + .038 * progress.value
        render()
      },
    })
    gsap.fromTo(media, { opacity: .72, y: 14 }, {
      opacity: 1, y: 0, ease: 'none',
      scrollTrigger: { trigger: event, start: 'top 99%', end: 'top 69%', scrub: .34 },
    })
  })

  for (const [i, button] of buttons.entries()) {
    button.addEventListener('click', () => {
      manual = true
      buttons.forEach((option, selected) => option.setAttribute('aria-pressed', String(i === selected)))
      phase.textContent = button.textContent
      if (!reduceMotion.matches) replayAnimation(swipe)
      gsap.to(framing, {
        ...shots[i], duration: reduceMotion.matches ? 0 : .82,
        overwrite: true, ease: 'power3.inOut', onUpdate: render,
      })
    })
  }
}

const teamTabs = document.querySelector('.team-tabs')
if (teamTabs) {
  const tabs = [...teamTabs.querySelectorAll('[role="tab"]')]
  function selectTeamTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      const active = i === index
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active
    })
    if (focus) tabs[index].focus()
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTeamTab(index))
    tab.addEventListener('keydown', (event) => {
      const keyTargets = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }
      if (!Object.hasOwn(keyTargets, event.key)) return
      event.preventDefault()
      selectTeamTab(keyTargets[event.key], true)
    })
  })
  teamTabs.hidden = false
}

document.fonts.ready.then(() => {
  ScrollTrigger.refresh()
  const slug = location.hash.slice(1)
  const homeLinks = {
    praxis: 'events/',
    'ceo-challenge': 'events/ceo-challenge/',
    'verbal-nexus': 'events/verbal-nexus/',
    cmwc: 'events/cmwc/',
    team: 'team/',
    connect: 'contact/',
  }
  if (document.body.dataset.page === 'home' && Object.hasOwn(homeLinks, slug)) {
    location.replace(import.meta.env.BASE_URL + homeLinks[slug])
    return
  }
  const anchor = document.getElementById(slug)
  if (anchor) lenis.scrollTo(anchor, { immediate: true, force: true })
})
