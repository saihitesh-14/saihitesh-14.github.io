# Still in Play — Sai Hitesh Bommagani

The homepage is a scroll documentary with direct links to the work and contact details. `work-experience.html` is the work timeline: roles, dates and results, then public repositories, education and technical skills. The MyPeps and Brain Bridge Labs screenshots in `assets/story/*-site.webp` need retaking if those sites change. Both pages use semantic HTML and the same stylesheet.

The published version of my portfolio, served by GitHub Pages. Source and development history live in [sai-hitesh-portfolio](https://github.com/saihitesh-14/sai-hitesh-portfolio); copy changes from there into this repository's root to publish them.

## Publishing

`.github/workflows/static.yml` deploys the repository root to GitHub Pages on every push to `main`. Pages must use **GitHub Actions** as its source (Settings → Pages → Build and deployment).

`sai_hitesh_portfolio.html` redirects to the homepage, so links to the previous single-page portfolio keep working. `case-studies.html` redirects to `work-experience.html` for the same reason.

## Run locally

Run the following command from the repository root.

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open [the preview](http://127.0.0.1:4173/). The globe loads local JSON over HTTP. There are no installs or build steps.

## Story assets

- The personal photos, posters and short H.264 clips live in `assets/story/`. Opening and closing match footage has optional sound and English captions. The event clips are silent. Keep original footage and unselected photos outside the published directory.
- The globe uses public-domain [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 1:110m land polygons sampled every two degrees. The route illustrates the move between countries. It does not represent an actual flight path.
- General Sans, Anton and Instrument Serif load from `assets/fonts/`. The OFL texts for Anton and Instrument Serif are alongside their font files.
- The DayRecap example runs entirely in the browser with sample data.

## Review before publishing

Test the chapter menu and replay with keyboard and touch. Scroll through “Run the day”, in both directions and with its icons, including on small screens. Its clips and drawings must play without a tap. The clock must match the countdown visible in each photo. With reduced motion or a short window the scenes become a plain list. Watch the sponsor rally to the end. Scroll through DayRecap and each project sample in both directions, then use their buttons. Verify direct links to each case and the downloadable résumé. Review the personal photos, contact details and first-person copy before a production push.
