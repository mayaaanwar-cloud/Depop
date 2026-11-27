/**
 * The catalogue. One entry per painting, in display order.
 *
 * Image: put the photo in assets/originals/ named `<slug>.jpg` (slug is
 * generated from the title, e.g. "abstract-landscape-no-4.jpg"). Higher-
 * resolution photos are used automatically — the bigger, the better.
 *
 * Fields:
 *   title        Shown as the work's name. Change freely.
 *   slug         Optional. URL + image filename. Defaults to the title, slugified.
 *                (If you rename a work, keep the old slug so links don't break.)
 *   descriptor   Short subtitle, shown in italics.
 *   alt          What the image shows, for screen readers and Google Images.
 *   description  One or two sentences for the work's own page.
 *   year         e.g. '2024'                          — hidden if empty
 *   medium       e.g. 'Acrylic and oil pastel on canvas' — hidden if empty
 *   size         e.g. { w: 24, h: 36, unit: 'in' }    — hidden if empty
 *   status       '' (shows "Inquire"), 'available', 'reserved', 'sold', 'nfs'
 *   price        e.g. 1800 (USD). Only shown when status is 'available'.
 *   buyUrl       Optional checkout link, e.g. a Stripe Payment Link
 *                (https://buy.stripe.com/…). With status 'available' and a price,
 *                the work shows a "Buy now" button; otherwise visitors inquire.
 */

export const series = {
  name: 'Abstract Landscapes',
  place: 'Half Moon Bay, California',
  summary:
    'Abstract landscapes made from the fields, tree lines and shoreline in and around Half Moon Bay, California.',
};

export const artworks = [
  {
    title: 'Abstract Landscape No. 1',
    descriptor: 'Grey drift over pale sand',
    alt: 'Abstract landscape painting: bands of smoky grey drifting across a pale, sand-coloured ground, like sea fog settling over a beach.',
    description:
      'Smoky greys are dragged across a ground of bone and sand, with fine vertical runs beneath — a shoreline reduced to weather and texture.',
  },
  {
    title: 'Abstract Landscape No. 2',
    descriptor: 'Ochre through celadon',
    alt: 'Tall, narrow abstract painting: a flare of saturated ochre and orange running down the left side through veils of pale celadon green and cream, with drips throughout.',
    description:
      'A column of ochre burns down through layers of celadon and cream. The paint is left to run, so the picture reads from top to bottom, like rain or falling light.',
  },
  {
    title: 'Abstract Landscape No. 3',
    descriptor: 'Dark trees, turquoise sky',
    alt: 'Abstract landscape painting of dark green tree masses with dripping trunks against a turquoise and white sky, above a band of vivid green grass.',
    description:
      'Dense crowns of deep green stand against a turquoise, cloud-streaked sky. Below them the ground turns an electric spring green.',
  },
  {
    title: 'Abstract Landscape No. 4',
    descriptor: 'A narrow field in chartreuse',
    alt: 'Very tall, narrow abstract landscape painting: a grey sky over a thin line of dark blue water, then bands of chartreuse and green field with vertical drips.',
    description:
      'Grey sky, a sliver of dark water, then a field of chartreuse running down into green — a whole stretch of coast compressed into one narrow vertical.',
  },
  {
    title: 'Abstract Landscape No. 5',
    descriptor: 'Navy, chartreuse, turquoise',
    alt: 'Wide abstract seascape painting: a pale cream sky over a deep navy band that opens into bright chartreuse, above a strip of turquoise water with white foam marks.',
    description:
      'A broad band of navy gives way to a flash of chartreuse; beneath it, turquoise water is broken by quick white strokes of surf.',
  },
  {
    title: 'Abstract Landscape No. 6',
    descriptor: 'Coral cloud over dark trees',
    alt: 'Abstract painting with a billowing coral and peach cloud shape against marbled greys, above a dark, almost black treeline flecked with yellow-green.',
    description:
      'Poured coral and peach bloom across a marbled grey sky, above a near-black treeline picked out with flecks of yellow-green.',
  },
  {
    title: 'Abstract Landscape No. 7',
    descriptor: 'Scribbled trees on a grey hill',
    alt: 'Abstract landscape painting: a grey hill against a pale blue sky, with loose black scribbled marks suggesting bare trees, over an olive and chartreuse field and a patch of pale blue water.',
    description:
      'Loose black line — scribbled, almost written — sketches trees along a grey ridge. Below, olive and chartreuse fields slope down to a patch of pale water.',
  },
  {
    title: 'Abstract Landscape No. 8',
    descriptor: 'Cerulean pour',
    alt: 'Tall abstract painting of vertical poured stripes: cream and pale yellow on the left giving way to deep cerulean and sky blue on the right, with drips running the full height.',
    description:
      'Cream, pale yellow and cerulean poured in long vertical runs. The blues gather and deepen toward the right edge, like water seen through rain.',
  },
  {
    title: 'Abstract Landscape No. 9',
    descriptor: 'Ochre field, low cloud',
    alt: 'Abstract landscape painting: soft white and grey-green cloud shapes in a blue-grey sky above a wide band of ochre and mustard field.',
    description:
      'Rounded clouds of white and grey-green hang low over a field of ochre and mustard, every stroke of the ground laid flat and horizontal.',
  },
  {
    title: 'Abstract Landscape No. 10',
    descriptor: 'Crimson and turquoise',
    alt: 'Abstract painting with thick, layered crimson, magenta and pink scraped vertically, a turquoise strip along the right edge, and a column of cream horizontal dashes.',
    description:
      'Crimson and magenta scraped on in thick vertical layers, cut by a turquoise edge and a ladder of cream marks.',
  },
  {
    title: 'Abstract Landscape No. 11',
    descriptor: 'Olive hills',
    alt: 'Abstract landscape painting of rolling olive and sage-green hills or tree canopies with dark green drips, under a pale blue-white sky.',
    description:
      'Rolling forms of olive and sage, mottled with a darker green that drips and pools — hills or trees, or both.',
  },
  {
    title: 'Abstract Landscape No. 12',
    descriptor: 'Grey-violet, a thread of pink',
    alt: 'Tall abstract painting in smoky grey-violet with soft vertical streaks, a faint horizon line low down, and a thin vertical thread of coral pink.',
    description:
      'Smoky grey-violet washes over a faint, low horizon — nearly monochrome, held together by a single thin thread of coral pink.',
  },
  {
    title: 'Abstract Landscape No. 13',
    descriptor: 'Green coast, white sky',
    alt: 'Wide abstract landscape painting of layered vivid greens and chartreuse fields beneath a textured white sky traced with fine blue lines.',
    description:
      'Thick, layered greens and chartreuse stack up toward a churned white sky traced with fine lines of blue.',
  },
  {
    title: 'Abstract Landscape No. 14',
    descriptor: 'Celadon rain',
    alt: 'Tall abstract painting of pale celadon and sea-green vertical streaks falling to a low, darker grey horizon.',
    description:
      'Pale celadon falls in soft vertical sheets to a low, darker horizon.',
  },
  {
    title: 'Abstract Landscape No. 15',
    descriptor: 'Green scribble, orange lines',
    alt: 'Abstract landscape: a dense, scribbled mass of dark green, like windblown foliage, against a pale blue sky, with loose strokes of orange across the pale ground below.',
    description:
      'Dark green is scrubbed on in fast, crossing strokes — a windbreak of trees, perhaps — over a pale ground marked with loose orange lines.',
  },
  {
    title: 'Abstract Landscape No. 16',
    descriptor: 'Dark trees, bright field',
    alt: 'Tall abstract landscape painting of dark green trees with dripping trunks against a grey sky, standing over a bright chartreuse and yellow-green field.',
    description:
      'Dark trees drip down into a field of luminous chartreuse under a grey, unsettled sky.',
  },
].map((a) => ({ year: '', medium: '', size: null, status: '', price: null, buyUrl: '', ...a }));

/** Works shown in the "Selected" spread on the home page, by number (1-based). */
export const featured = [3, 2, 5, 16];

/** Works used for the default social-share image, by number. */
export const shareTrio = [3, 2, 5];
