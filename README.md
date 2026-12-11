# Impulse BVRIT

A scroll-driven website for BVRIT Narsapur’s Case Study & Group Discussion Club. The visit starts at a four-student roundtable and continues into the CEO Challenge, Verbal Nexus, and CMWC rooms from PRAXIS.

## Pages

- Home introduces the club through the illustrated, clickable roundtable.
- About explains the club’s activities and includes a hypothetical practice case.
- PRAXIS documents the 2026 event formats, with an FAQ and links to official updates. CEO Challenge, Verbal Nexus, and Choosing My Worst Company each have a dedicated page.
- Team lists the current leads, links to their public profiles, and includes an alumni tab.
- Contact links to the club’s official channels for membership, PRAXIS, and collaboration.
- Journey records the five dated milestones from the club timeline. Gallery opens the verified PRAXIS 2026 and CEO Challenge pilot photo albums.

## Run locally

```sh
npm ci
npm run dev
```

Run `npm run build` to create the static website in `dist/`. Run `npm run preview` to serve that build locally.

## GitHub Pages

The Pages workflow builds and publishes `dist/` on pushes to `main`. The build uses the path reported by GitHub Pages so navigation and assets resolve correctly on project URLs.

## Edit the artwork and motion

- The four JPEGs in `assets/` are AI-generated editorial illustrations. They depict the student roundtable, business-case boardroom, debate floor, and mock press conference.
- `script.js` holds the camera framing for each speaker and event phase. [Lenis](https://lenis.dev/) and [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) synchronize the crop changes and parallax with scroll. The event links in the roundtable transcript set the destinations for the clickable students.
- The dialogue has an optional browser read-aloud button. Reduced-motion mode presents the full transcript in the page flow.
- The shared HTML sections in `partials/` are included at build time. The event pages and team roster each have a corresponding partial.
- The homepage follows scroll position from the opening image and roundtable camera through the PRAXIS art reveals and closing section. The text uses a stagger adapted from [Motion Primitives](https://motion-primitives.com/docs/text-effect). The wave backdrop came from [Haikei](https://haikei.app/), and the palette is available in [Realtime Colors](https://www.realtimecolors.com/?colors=20182a-f8f4eb-126b6c-baf2d9-d9b9f3).
- To add an event photo, put the approved image under `assets/events/` and add its `src`, `alt`, `caption`, `width`, and `height` to the matching event in `content/event-media.json`. The page includes the photo on the next build.
- For an official Instagram photo album, set the event’s `instagram` entry with its `code`, `title`, and `description`. Add a `slide` number to link directly to a specific photo on Instagram. The embed opens at the start of the carousel.
