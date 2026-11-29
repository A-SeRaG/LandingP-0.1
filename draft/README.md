# Draft: tasteskill rebuild of cmind.tech

A comparison draft built with tasteskill 2.5.1 (design-taste-frontend). Served at `/draft/`, marked `noindex` and
disallowed in robots.txt. It does not replace the live page unless this folder's page is moved to the root.

- Kind: software. Hero `split`; palette teal-on-paper; type Reddit Sans + JetBrains Mono; effect `fluted-glass`
  (hero), card ground `silk-folds`; moments `counter-rolls` (tracks) and `line-carries-colour` (getting started).
- `assets/` holds only the kit files this page loads (MIT, see `assets/LICENSE-taste-skill.txt`).
- Inline scripts were moved to `assets/page-boot.js` so the site's CSP (`script-src 'self'`) allows them.
- The demo form posts to the same Formspree address as the live page.
