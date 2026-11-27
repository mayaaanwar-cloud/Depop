/**
 * Site-wide settings. Edit these, run `npm run build`, redeploy.
 *
 * Anything left as an empty string is simply hidden on the site —
 * nothing placeholder-y ever shows to visitors.
 */
export default {
  // How the artist's name appears everywhere (wordmark, titles, structured data).
  name: 'K.F. Broderick',

  // Canonical address of the live site — no trailing slash.
  url: 'https://www.kfbroderick.com',

  // Short professional description, used in search results and social cards.
  discipline: 'Painter and photographer',
  place: 'Half Moon Bay, California',
  region: 'California',
  country: 'US',

  // ——— Contact ———————————————————————————————————————————————
  // The contact form works without these (on Netlify, messages arrive in the
  // Netlify dashboard and by email notification). Fill them in to also show
  // a direct email address and an Instagram link.
  email: '',          // e.g. 'studio@kfbroderick.com'
  instagram: '',      // handle only, e.g. 'kfbroderick'

  // Footer sign-up for occasional news of new work and shows. Sign-ups arrive in
  // Netlify → Forms → "studio-list" (exportable as CSV). Set to false to hide it.
  studioList: true,

  // ——— CV (each list hides itself when empty) ——————————————————————
  // Example entry: { year: '2025', text: 'Coastal Light, Coastside Gallery, Half Moon Bay (group)' }
  exhibitions: [],
  education: [],
  press: [],

  // Year the copyright line starts from.
  since: 2023,
};
