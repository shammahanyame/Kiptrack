/**
 * kiptrack web app
 * Public catalog: browse categories, search, filter, and open a product detail
 * view with its published reviews.
 *
 * Data comes from Supabase's PostgREST API using the public anon key. Only
 * publicly readable data is requested: `products` where status = 'active',
 * `categories`, `category_translations`, and `reviews` where status =
 * 'published'. Cost tables are never queried — they are owner-only by RLS and
 * irrelevant to a storefront.
 *
 * Filters live in the query string, so any filtered view is a shareable link.
 *
 * Configuration comes from `window.KIPTRACK_CONFIG`, which `config.js` provides.
 * Netlify regenerates config.js at build time from site environment variables.
 * Without it the app runs on a clearly labelled demo catalog.
 */

'use strict';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const config = (typeof window !== 'undefined' && window.KIPTRACK_CONFIG) || {};
const SUPABASE_URL = String(config.supabaseUrl || '').trim();
const SUPABASE_ANON_KEY = String(config.supabaseAnonKey || '').trim();

const isPlaceholder = (value) =>
  !value ||
  value.includes('your-project') ||
  value === 'your-anon-key' ||
  value.includes('example.supabase.co');

const isConfigured = () => !isPlaceholder(SUPABASE_URL) && !isPlaceholder(SUPABASE_ANON_KEY);

// The schema stores integer minor units plus a `currency_minor` divisor.
// XAF has no subunit, so the seed uses a divisor of 1 and prices are whole francs.
const CURRENCY_CODE = 'XAF';
const CATALOG_LIMIT = 200;
const REVIEW_LIMIT = 20;

// ---------------------------------------------------------------------------
// Demo catalog (real column names, so one normaliser handles both sources)
// ---------------------------------------------------------------------------

const DEMO_CATEGORIES = [
  { id: 'c-clothing', slug: 'clothing', name: 'Clothing' },
  { id: 'c-provisions', slug: 'provisions', name: 'Provisions' },
  { id: 'c-home', slug: 'home-garden', name: 'Home & Garden' },
  { id: 'c-beauty', slug: 'beauty', name: 'Beauty' },
];

const DEMO_PRODUCTS = [
  {
    id: 'p-1',
    title: 'Robe imprimée cirée — bordure kente',
    description:
      'Robe endroit imprimée cirée avec bordure kente, longueur moyenne, doublure. Pièce unique.',
    selling_price_minor: 45000,
    currency_minor: 1,
    stock_qty: 12,
    low_stock_threshold: 4,
    category_id: 'c-clothing',
    images: [],
    sku: 'WXDR-001',
    is_shipping_free: true,
    shipping_minor: 0,
    status: 'active',
    created_at: '2026-11-20T10:00:00Z',
  },
  {
    id: 'p-2',
    title: 'Handwoven Wall Hanging — Indigo',
    description: 'Handwoven on a backstrap loom, indigo and natural cotton. 120×80cm.',
    selling_price_minor: 28000,
    currency_minor: 1,
    stock_qty: 5,
    low_stock_threshold: 3,
    category_id: 'c-home',
    images: [],
    sku: 'WHNG-001',
    is_shipping_free: false,
    shipping_minor: 2500,
    status: 'active',
    created_at: '2026-11-18T10:00:00Z',
  },
  {
    id: 'p-3',
    title: 'Danté Pepper Soup Spice (80g)',
    description: 'Traditional spice blend for pepper soup. Pack of 80g. Check expiry on pack.',
    selling_price_minor: 3500,
    currency_minor: 1,
    stock_qty: 40,
    low_stock_threshold: 10,
    category_id: 'c-provisions',
    images: [],
    sku: 'DANTE-001',
    is_shipping_free: false,
    shipping_minor: 0,
    status: 'active',
    created_at: '2026-11-16T10:00:00Z',
  },
  {
    id: 'p-4',
    title: 'Sandales en cuir — sangle toile',
    description: 'Cuir tanné à la main, sangle en toile tissée. Semelle en caoutchouc.',
    selling_price_minor: 32000,
    currency_minor: 1,
    stock_qty: 0,
    low_stock_threshold: 2,
    category_id: 'c-clothing',
    images: [],
    sku: 'SNDL-002',
    is_shipping_free: true,
    shipping_minor: 0,
    status: 'active',
    created_at: '2026-11-14T10:00:00Z',
  },
  {
    id: 'p-5',
    title: 'Shea Butter — unrefined, 250g',
    description: 'Cold-pressed unrefined shea butter. Unscented, suitable for hair and skin.',
    selling_price_minor: 6000,
    currency_minor: 1,
    stock_qty: 3,
    low_stock_threshold: 6,
    category_id: 'c-beauty',
    images: [],
    sku: 'SHBT-250',
    is_shipping_free: true,
    shipping_minor: 0,
    status: 'active',
    created_at: '2026-11-12T10:00:00Z',
  },
  {
    id: 'p-6',
    title: 'Woven Storage Basket — Set of 2',
    description: 'Nested baskets woven from typha grass. Approx. 30cm and 24cm wide.',
    selling_price_minor: 18500,
    currency_minor: 1,
    stock_qty: 9,
    low_stock_threshold: 4,
    category_id: 'c-home',
    images: [],
    sku: 'BSKT-002',
    is_shipping_free: false,
    shipping_minor: 3000,
    status: 'active',
    created_at: '2026-11-10T10:00:00Z',
  },
];

// Demo reviews. The live table records the language a review was written in
// (`review.locale`); these mirror that so the same renderer handles both.
const DEMO_REVIEWS = {
  'p-1': [
    {
      id: 'r-1',
      rating: 5,
      title: 'Robe magnifique, parfait ajustement',
      body:
        'Reçue en 3 jours. La bordure kente est exactement comme sur la photo. Je recommande.',
      is_verified_purchase: true,
      locale: 'fr',
      created_at: '2026-11-25T09:20:00Z',
    },
    {
      id: 'r-2',
      rating: 4,
      title: 'Lovely fabric, runs slightly small',
      body: 'The print is even better in person. I sized up and it fits perfectly.',
      is_verified_purchase: true,
      locale: 'en',
      created_at: '2026-11-22T16:05:00Z',
    },
  ],
  'p-2': [
    {
      id: 'r-3',
      rating: 4,
      title: 'Texture incroyable',
      body:
        'Tissu magnifiquement tissé. La livraison a pris plus de temps que prévu mais en valait la peine.',
      is_verified_purchase: true,
      locale: 'fr',
      created_at: '2026-11-19T11:40:00Z',
    },
  ],
  'p-5': [
    {
      id: 'r-4',
      rating: 5,
      title: 'Exactly what I wanted',
      body: 'Unscented and not gritty. Arrived sealed, no leaks.',
      is_verified_purchase: true,
      locale: 'en',
      created_at: '2026-11-15T08:10:00Z',
    },
  ],
};

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------

const elements = {
  searchInput: null,
  clearButton: null,
  submitButton: null,
  filterRow: null,
  resultsCount: null,
  productsGrid: null,
  noResults: null,
  noResultsMessage: null,
  errorState: null,
  errorMessage: null,
  resetButton: null,
  retryButton: null,
  inStockOnly: null,
  freeDeliveryOnly: null,
  sortSelect: null,
  dataNote: null,
  copyFiltersButton: null,
  copyStatus: null,
  dialog: null,
  dialogBody: null,
  dialogClose: null,
};

const state = {
  query: '',
  category: null,
  inStockOnly: false,
  freeDeliveryOnly: false,
  sortBy: 'relevance',
  categories: [],
  products: [],
  loaded: false,
  loading: false,
  source: 'demo',
  openProductId: null,
  lastFocused: null,
};

// productId -> { status: 'loading' | 'ready' | 'error', items: Review[] }
const reviewCache = new Map();

// Set while state is being taken *from* the URL, so writing it back is skipped.
let pendingCategoryKey = '';
let suppressUrlSync = false;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function toInt(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : fallback;
}

/** Format integer minor units using the row's own `currency_minor` divisor. */
function formatMoney(minor, divisor = 1) {
  const safeDivisor = toInt(divisor, 1) > 0 ? toInt(divisor, 1) : 1;
  const amount = toInt(minor, 0) / safeDivisor;
  const fractionDigits = safeDivisor === 1 ? 0 : 2;

  try {
    return new Intl.NumberFormat('fr-CM', {
      style: 'currency',
      currency: CURRENCY_CODE,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ${CURRENCY_CODE}`;
  }
}

function preferredLocale() {
  const language = (typeof navigator !== 'undefined' && navigator.language) || 'en';
  return language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function formatDate(value) {
  if (!hasText(value)) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  try {
    return new Intl.DateTimeFormat(preferredLocale() === 'fr' ? 'fr-CM' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

// Reviews are written in EN or FR, so their labels follow the reader too.
const REVIEW_STRINGS = {
  en: {
    reviews: 'Reviews',
    loading: 'Loading reviews…',
    unavailable: 'Reviews are unavailable right now.',
    empty: 'No reviews yet.',
    verified: 'Verified purchase',
    count: (total) => `${total} review${total === 1 ? '' : 's'}`,
  },
  fr: {
    reviews: 'Avis',
    loading: 'Chargement des avis…',
    unavailable: 'Les avis sont indisponibles pour le moment.',
    empty: 'Aucun avis pour le moment.',
    verified: 'Achat vérifié',
    count: (total) => `${total} avis`,
  },
};

function reviewStrings() {
  return REVIEW_STRINGS[preferredLocale()] || REVIEW_STRINGS.en;
}

// ---------------------------------------------------------------------------
// UI strings (EN / FR)
// ---------------------------------------------------------------------------

const UI_STRINGS = {
  en: {
    searchPlaceholder: 'Search items, categories…',
    searchButton: 'Search',
    categoriesLabel: 'Categories',
    inStockOnly: 'In stock only',
    freeDelivery: 'Free delivery',
    copyLink: 'Copy link',
    sortLabel: 'Sort',
    sortRelevance: 'Relevance',
    sortNewest: 'Newest',
    sortPriceAsc: 'Price: low to high',
    sortPriceDesc: 'Price: high to low',
    items: (count) => (count === 1 ? '1 item' : `${count} items`),
    itemsOf: (visible, total) => `${visible} of ${total} items`,
    noMatchesTitle: 'No matches found',
    noMatchesTry: 'Try a different search or clear the filters.',
    clearFilters: 'Clear filters',
    catalogUnavailable: 'Catalog unavailable',
    tryAgain: 'Try again',
    loadingCatalog: 'Loading catalog…',
    catalogError: 'We could not reach the catalog. Check your connection and try again.',
    demoNote: 'Demo catalog — connect Supabase to show live products.',
    inStock: (qty) => `${qty} in stock`,
    outOfStock: 'Currently out of stock',
    freeDeliveryBadge: 'Free delivery',
    deliveryCalculated: 'Delivery calculated at checkout',
    noDescription: 'No description provided for this item yet.',
    category: 'Category',
    sku: 'SKU',
    shipping: 'Shipping',
    stock: 'Stock',
    itemNumber: 'Item number',
    demoItem: (title) => `Demo item — ${title} is not from the live catalog.`,
    linkCopied: 'Filtered link copied to clipboard.',
    copyFailed: 'Copy failed — copy the address bar instead.',
    linkCopiedButton: 'Link copied',
    shareWhatsApp: 'Share on WhatsApp',
    shareMessage: (title, url) => `Check out ${title} on Kiptrack: ${url}`,
  },
  fr: {
    searchPlaceholder: 'Rechercher des articles, catégories…',
    searchButton: 'Rechercher',
    categoriesLabel: 'Catégories',
    inStockOnly: 'En stock uniquement',
    freeDelivery: 'Livraison gratuite',
    copyLink: 'Copier le lien',
    sortLabel: 'Trier',
    sortRelevance: 'Pertinence',
    sortNewest: 'Plus récents',
    sortPriceAsc: 'Prix : croissant',
    sortPriceDesc: 'Prix : décroissant',
    items: (count) => (count === 1 ? '1 article' : `${count} articles`),
    itemsOf: (visible, total) => `${visible} sur ${total} articles`,
    noMatchesTitle: 'Aucun résultat',
    noMatchesTry: 'Essayez une autre recherche ou effacez les filtres.',
    clearFilters: 'Effacer les filtres',
    catalogUnavailable: 'Catalogue indisponible',
    tryAgain: 'Réessayer',
    loadingCatalog: 'Chargement du catalogue…',
    catalogError: 'Impossible de joindre le catalogue. Vérifiez votre connexion et réessayez.',
    demoNote: 'Article démo — connectez Supabase pour afficher les produits réels.',
    inStock: (qty) => `${qty} en stock`,
    outOfStock: 'Actuellement en rupture de stock',
    freeDeliveryBadge: 'Livraison gratuite',
    deliveryCalculated: 'Livraison calculée au paiement',
    noDescription: 'Aucune description pour cet article.',
    category: 'Catégorie',
    sku: 'Référence',
    shipping: 'Livraison',
    stock: 'Stock',
    itemNumber: 'Numéro article',
    demoItem: (title) => `Article démo — ${title} ne provient pas du catalogue réel.`,
    linkCopied: 'Lien filtré copié dans le presse-papiers.',
    copyFailed: 'Échec de la copie — copiez la barre d\'adresse.',
    linkCopiedButton: 'Lien copié',
    shareWhatsApp: 'Partager sur WhatsApp',
    shareMessage: (title, url) => `Découvrez ${title} sur Kiptrack : ${url}`,
  },
};

function uiStrings() {
  return UI_STRINGS[preferredLocale()] || UI_STRINGS.en;
}

function stars(rating, { ghost = false } = {}) {
  const filled = Math.min(5, Math.max(0, Math.round(rating)));
  const star = ghost ? '\u2606' : '\u2605';
  return star.repeat(filled) + '\u2606'.repeat(5 - filled);
}

function starRatingInline(rating) {
  return `<span class="product-rating" aria-label="${rating} out of 5">${stars(rating, { ghost: true })}</span>`;
}

/** Map a database row (or demo object) onto the shape the UI uses. */
function normalizeProduct(row) {
  const images = Array.isArray(row.images)
    ? row.images.filter((src) => hasText(src))
    : [];

  return {
    id: String(row.id),
    title: hasText(row.title) ? row.title.trim() : 'Untitled item',
    description: hasText(row.description) ? row.description.trim() : '',
    priceMinor: toInt(row.selling_price_minor, 0),
    currencyMinor: toInt(row.currency_minor, 1) || 1,
    stockQty: Math.max(0, toInt(row.stock_qty, 0)),
    lowStockThreshold: toInt(row.low_stock_threshold, 5),
    categoryId: hasText(row.category_id) ? String(row.category_id) : null,
    image: images[0] || '',
    imageCount: images.length,
    sku: hasText(row.sku) ? row.sku : '',
    isShippingFree: row.is_shipping_free === true,
    shippingMinor: toInt(row.shipping_minor, 0),
    createdAt: hasText(row.created_at) ? row.created_at : '',
  };
}

/** Review rows carry the language they were written in; older rows do not. */
function normalizeReview(row) {
  return {
    id: String(row.id),
    rating: Math.min(5, Math.max(0, toInt(row.rating, 0))),
    title: hasText(row.title) ? row.title.trim() : '',
    body: hasText(row.body) ? row.body.trim() : '',
    isVerified: row.is_verified_purchase === true,
    locale: hasText(row.locale) ? row.locale.trim() : '',
    createdAt: hasText(row.created_at) ? row.created_at : '',
  };
}

function normalizeCategory(row) {
  const slug = hasText(row.slug) ? row.slug.trim() : '';
  const name = hasText(row.name) ? row.name.trim() : hasText(slug) ? slug : 'Uncategorised';
  return { id: String(row.id), slug, name };
}

function categoryNameFor(categoryId) {
  const category = state.categories.find((item) => item.id === categoryId);
  return category ? category.name : '';
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------

/**
 * Read from the PostgREST endpoint Supabase exposes.
 *
 * This uses `fetch` rather than the SDK: the page only performs anonymous
 * reads, so a ~100 KB dependency (and its CDN failure mode) buys nothing.
 * The anon key is a publishable key; RLS is what protects the data.
 */
async function restGet(table, params) {
  const url = new URL(`${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/${table}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

  const response = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    let detail = '';
    try {
      const body = await response.json();
      detail = body.message || body.hint || '';
    } catch {
      /* body was not JSON */
    }
    throw new Error(detail || `Request failed with status ${response.status}.`);
  }

  return response.json();
}

const PRODUCT_COLUMNS = [
  'id',
  'title',
  'description',
  'selling_price_minor',
  'currency_minor',
  'stock_qty',
  'low_stock_threshold',
  'category_id',
  'images',
  'sku',
  'is_shipping_free',
  'shipping_minor',
  'created_at',
].join(',');

async function fetchFromSupabase() {
  const locale = preferredLocale();

  const [productRows, categoryRows, translationRows] = await Promise.all([
    restGet('products', {
      select: PRODUCT_COLUMNS,
      status: 'eq.active',
      order: 'created_at.desc',
      limit: String(CATALOG_LIMIT),
    }),
    restGet('categories', { select: 'id,slug,sort_order', order: 'sort_order.asc' }),
    restGet('category_translations', {
      select: 'category_id,locale,name',
      locale: `eq.${locale}`,
    }),
  ]);

  const translations = new Map(
    (translationRows || [])
      .filter((row) => hasText(row.name))
      .map((row) => [String(row.category_id), row.name]),
  );

  const categories = (categoryRows || [])
    .map((row) =>
      normalizeCategory({
        id: row.id,
        slug: row.slug,
        name: translations.get(String(row.id)),
      }),
    )
    .filter((category) => category.name !== 'Uncategorised');

  return {
    products: (productRows || []).map(normalizeProduct),
    categories,
    source: 'supabase',
  };
}

const REVIEW_COLUMNS = [
  'id',
  'rating',
  'title',
  'body',
  'is_verified_purchase',
  'created_at',
  'locale',
].join(',');

async function fetchReviews(productId) {
  const params = {
    select: REVIEW_COLUMNS,
    product_id: `eq.${productId}`,
    status: 'eq.published',
    order: 'created_at.desc',
    limit: String(REVIEW_LIMIT),
  };

  let rows;
  try {
    rows = await restGet('reviews', params);
  } catch (error) {
    // Databases created before reviews recorded a locale have no such column;
    // asking for it is a 400. Retry without it so reviews still render.
    const { select, ...rest } = params;
    rows = await restGet('reviews', {
      select: 'id,rating,title,body,is_verified_purchase,created_at',
      ...rest,
    });
  }

  return (rows || []).map(normalizeReview);
}

function loadDemoCatalog() {
  return {
    products: DEMO_PRODUCTS.map(normalizeProduct),
    categories: DEMO_CATEGORIES.map(normalizeCategory),
    source: 'demo',
  };
}

async function loadCatalog() {
  if (state.loading) return;
  state.loading = true;

  hideError();
  elements.productsGrid.setAttribute('aria-busy', 'true');
  elements.resultsCount.textContent = uiStrings().loadingCatalog;
  elements.noResults.hidden = true;
  renderSkeletons(6);

  try {
    const result = isConfigured() ? await fetchFromSupabase() : loadDemoCatalog();

    state.products = result.products;
    state.categories = result.categories;
    state.source = result.source;
    state.loaded = true;
    reviewCache.clear();

    // A shared link can only name a category by slug, so it is resolved here,
    // once the category list exists.
    if (pendingCategoryKey) {
      state.category = resolveCategory(pendingCategoryKey);
      pendingCategoryKey = '';
    }

    // Drop a category filter that no longer exists.
    if (state.category && !state.categories.some((c) => c.id === state.category)) {
      state.category = null;
    }

    renderDataNote();
    renderFilters();
    renderResults();
  } catch (error) {
    console.error(error);
    showError(
      uiStrings().catalogError,
      {
        retry: true,
      },
    );
  } finally {
    state.loading = false;
    elements.productsGrid.setAttribute('aria-busy', 'false');
  }
}

function renderDataNote() {
  if (!elements.dataNote) return;
  if (state.source === 'demo') {
    elements.dataNote.hidden = false;
    elements.dataNote.textContent = uiStrings().demoNote;
  } else {
    elements.dataNote.hidden = true;
    elements.dataNote.textContent = '';
  }
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

function renderImage(product, { alt = '', className = 'product-image' } = {}) {
  if (product.image) {
    return `<div class="${className}"><img src="${escapeHtml(product.image)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" /></div>`;
  }
  const initial = (product.title.trim()[0] || 'K').toUpperCase();
  return `<div class="${className} is-placeholder" aria-hidden="true"><span>${escapeHtml(initial)}</span></div>`;
}

function createProductCard(product) {
  const inStock = product.stockQty > 0;
  const stockBadge = inStock
    ? '<span class="product-badge">In stock</span>'
    : '<span class="product-badge is-out-of-stock">Out of stock</span>';
  const deliveryBadge = product.isShippingFree
    ? '<span class="product-badge">Free delivery</span>'
    : '';

  return `
    <article class="product-card">
      ${renderImage(product)}
      <div class="product-info">
        <h2 class="product-title">
          <a class="product-link" href="#product/${escapeHtml(product.id)}">${escapeHtml(product.title)}</a>
        </h2>
        <div class="product-meta">
          <span class="product-price">${formatMoney(product.priceMinor, product.currencyMinor)}</span>
          <div class="product-badges">${stockBadge}${deliveryBadge}</div>
        </div>
        <p class="product-desc">${escapeHtml(product.description || 'No description yet.')}</p>
      </div>
      <div class="product-touch" aria-hidden="true">
        <span class="product-touch-mark"></span>
      </div>
    </article>
  `;
}

function applyFiltersAndSort(products) {
  let results = products;

  if (state.category) {
    results = results.filter((product) => product.categoryId === state.category);
  }
  if (state.inStockOnly) {
    results = results.filter((product) => product.stockQty > 0);
  }
  if (state.freeDeliveryOnly) {
    results = results.filter((product) => product.isShippingFree === true);
  }

  const needle = state.query.trim().toLowerCase();
  if (needle) {
    results = results.filter((product) => {
      const haystack = [
        product.title,
        product.description,
        product.sku,
        categoryNameFor(product.categoryId),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }

  switch (state.sortBy) {
    case 'price-asc':
      return results.slice().sort((a, b) => a.priceMinor - b.priceMinor);
    case 'price-desc':
      return results.slice().sort((a, b) => b.priceMinor - a.priceMinor);
    case 'newest':
      return results
        .slice()
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    default:
      return results;
  }
}

function renderSkeletons(count) {
  elements.productsGrid.hidden = false;
  elements.noResults.hidden = true;
  elements.productsGrid.innerHTML = Array.from({ length: count }, () => `
    <article class="product-card skeleton-card">
      <div class="product-image skeleton-image skeleton-shimmer"></div>
      <div class="product-info">
        <div class="skeleton-line short skeleton-shimmer"></div>
        <div class="skeleton-line long skeleton-shimmer"></div>
        <div class="skeleton-line medium skeleton-shimmer"></div>
        <div class="skeleton-line short skeleton-shimmer"></div>
      </div>
    </article>
  `).join('');
}

function renderProducts(products) {
  if (products.length === 0) {
    elements.productsGrid.hidden = true;
    elements.productsGrid.innerHTML = '';
    elements.noResults.hidden = false;
    return;
  }

  elements.productsGrid.hidden = false;
  elements.noResults.hidden = true;
  elements.productsGrid.innerHTML = products.map(createProductCard).join('');
}

function updateResultsCount(matchingCount, visibleCount) {
  const s = uiStrings();
  const text =
    visibleCount === matchingCount
      ? s.items(matchingCount)
      : s.itemsOf(visibleCount, matchingCount);
  const previous = elements.resultsCount.textContent;
  elements.resultsCount.textContent = text;

  // Goal Gradient + Aesthetic: a tiny, quiet signal whenever the set changes,
  // so narrowing feels like visible progress rather than a silent redraw.
  if (text !== previous && !elements.resultsCount.classList.contains('is-attention')) {
    elements.resultsCount.classList.add('is-attention');
    window.clearTimeout(elements.resultsCount._pulseTimer);
    elements.resultsCount._pulseTimer = window.setTimeout(() => {
      elements.resultsCount.classList.remove('is-attention');
    }, 700);
  }
}

// ---------------------------------------------------------------------------
// Shareable filters (URL state)
// ---------------------------------------------------------------------------

// Short, readable params, so a shared link still makes sense to a person:
// ?q=robe&cat=clothing&stock=1&delivery=free&sort=price-asc
const SORT_VALUES = ['relevance', 'newest', 'price-asc', 'price-desc'];

function categoryParamFor(categoryId) {
  const category = state.categories.find((item) => item.id === categoryId);
  return (category && category.slug) || categoryId;
}

function resolveCategory(key) {
  if (!hasText(key)) return null;
  const bySlug = state.categories.find((category) => category.slug && category.slug === key);
  if (bySlug) return bySlug.id;
  return state.categories.some((category) => category.id === key) ? key : null;
}

function filterParams() {
  const params = new URLSearchParams();
  if (state.query.trim()) params.set('q', state.query.trim());
  if (state.category) params.set('cat', categoryParamFor(state.category));
  if (state.inStockOnly) params.set('stock', '1');
  if (state.freeDeliveryOnly) params.set('delivery', 'free');
  if (state.sortBy !== 'relevance') params.set('sort', state.sortBy);
  return params;
}

/** Write the current filters into the address bar without adding history entries. */
function syncUrl() {
  if (suppressUrlSync || typeof history === 'undefined' || !history.replaceState) return;

  const search = filterParams().toString();
  const next = `${location.pathname}${search ? `?${search}` : ''}${location.hash}`;
  if (next === `${location.pathname}${location.search}${location.hash}`) return;

  history.replaceState(null, '', next);
}

/** Take filters from the URL: a shared link, a reload, or Back/Forward. */
function applyUrlFilters() {
  const params = new URLSearchParams(location.search);

  suppressUrlSync = true;
  state.query = params.get('q') || '';
  state.inStockOnly = params.get('stock') === '1';
  state.freeDeliveryOnly = params.get('delivery') === 'free';
  state.sortBy = SORT_VALUES.includes(params.get('sort')) ? params.get('sort') : 'relevance';

  const categoryKey = params.get('cat') || '';
  state.category = resolveCategory(categoryKey);
  // Categories may not be loaded yet; loadCatalog resolves the key afterwards.
  pendingCategoryKey = state.category ? '' : categoryKey;

  if (elements.searchInput) elements.searchInput.value = state.query;
  suppressUrlSync = false;
}

function announceCopy(message) {
  if (elements.copyStatus) {
    elements.copyStatus.textContent = '';
    elements.copyStatus.textContent = message;
  }
  if (!elements.copyFiltersButton) return;

  elements.copyFiltersButton.textContent = uiStrings().linkCopiedButton;
  showToast(message);
  window.setTimeout(() => {
    if (elements.copyFiltersButton) elements.copyFiltersButton.textContent = 'Copy link';
    if (elements.copyStatus) elements.copyStatus.textContent = '';
  }, 2200);
}

async function copyFiltersLink() {
  const url = `${location.origin}${location.pathname}${location.search}`;

  try {
    await navigator.clipboard.writeText(url);
    announceCopy(uiStrings().linkCopied);
    return;
  } catch {
    /* clipboard unavailable or denied; use the selection fallback */
  }

  const field = document.createElement('input');
  field.value = url;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  field.remove();

  announceCopy(
    copied ? uiStrings().linkCopied : uiStrings().copyFailed,
  );
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

function renderFilters() {
  if (!elements.filterRow) return;

  const chips = state.categories.map((category) => {
    const active = state.category === category.id;
    return `<button type="button" class="filter-chip" data-category="${escapeHtml(category.id)}" aria-pressed="${active}">${escapeHtml(category.name)}</button>`;
  });

  elements.filterRow.innerHTML = chips.join('');
  elements.filterRow.hidden = state.categories.length === 0;
}

function updateFilterState() {
  if (elements.filterRow) {
    elements.filterRow.querySelectorAll('[data-category]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(state.category === chip.dataset.category));
    });
  }
  if (elements.inStockOnly) elements.inStockOnly.checked = state.inStockOnly;
  if (elements.freeDeliveryOnly) elements.freeDeliveryOnly.checked = state.freeDeliveryOnly;
  if (elements.sortSelect) elements.sortSelect.value = state.sortBy;
}

function renderResults() {
  const visible = applyFiltersAndSort(state.products);
  renderProducts(visible);
  updateResultsCount(state.products.length, visible.length);
  updateFilterState();
  updateClearButton();
  updateNoResultsMessage(visible.length);
  syncUrl();
}

function updateClearButton() {
  const hasFilters = Boolean(
    state.query.trim() || state.category || state.inStockOnly || state.freeDeliveryOnly,
  );
  if (elements.clearButton) elements.clearButton.hidden = !hasFilters;
}

function updateNoResultsMessage(visibleCount) {
  if (!elements.noResultsMessage) return;
  const s = uiStrings();
  if (visibleCount > 0) {
    elements.noResultsMessage.textContent = s.noMatchesTry;
    return;
  }
  if (state.query.trim() && state.category) {
    const name = categoryNameFor(state.category) || '';
    elements.noResultsMessage.textContent = `No ${name} match “${state.query.trim()}”.`;
  } else if (state.query.trim()) {
    elements.noResultsMessage.textContent = `Nothing matches “${state.query.trim()}”.`;
  } else if (state.inStockOnly || state.freeDeliveryOnly) {
    elements.noResultsMessage.textContent = 'No items match these filters. Try turning one off.';
  } else {
    elements.noResultsMessage.textContent = 'The catalog is empty.';
  }
}

// ---------------------------------------------------------------------------
// Detail dialog
// ---------------------------------------------------------------------------

function detailRow(label, value) {
  if (!value) return '';
  return `<div class="detail-row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function reviewSection(productId) {
  const strings = reviewStrings();
  return `
    <section class="reviews" aria-labelledby="product-reviews-title">
      <h3 class="reviews-title" id="product-reviews-title">${escapeHtml(strings.reviews)}</h3>
      <div id="product-reviews-body" class="reviews-body" aria-busy="true" data-product="${escapeHtml(productId)}">
        <p class="reviews-note">${escapeHtml(strings.loading)}</p>
      </div>
    </section>
  `;
}

/**
 * Prefer reviews written in the reader's language, but never hide the section:
 * if none exist in that language, show every published review instead.
 */
function reviewsForLocale(reviews) {
  const locale = preferredLocale();
  const inLocale = reviews.filter((review) => !review.locale || review.locale === locale);
  return inLocale.length > 0 ? inLocale : reviews;
}

function reviewItemHtml(review) {
  const meta = [review.isVerified ? reviewStrings().verified : '', formatDate(review.createdAt)]
    .filter(Boolean)
    .join(' · ');

  return `
    <li class="review-item">
      <div class="review-head">
        <span class="review-stars" aria-label="${review.rating} out of 5">${stars(review.rating)}</span>
        ${review.title ? `<p class="review-title">${escapeHtml(review.title)}</p>` : ''}
      </div>
      ${review.body ? `<p class="review-body">${escapeHtml(review.body)}</p>` : ''}
      ${meta ? `<p class="review-meta">${escapeHtml(meta)}</p>` : ''}
      ${review.isVerified ? `<span class="pill-verified"><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 7l3 3 5-6"></path></svg>${reviewStrings().verified}</span>` : ''}
    </li>
  `;
}

function renderReviews(productId) {
  const container = document.getElementById('product-reviews-body');
  if (!container) return;

  const entry = reviewCache.get(productId);
  const strings = reviewStrings();

  if (!entry || entry.status === 'loading') {
    container.setAttribute('aria-busy', 'true');
    container.innerHTML = `<p class="reviews-note">${escapeHtml(strings.loading)}</p>`;
    return;
  }

  container.setAttribute('aria-busy', 'false');

  if (entry.status === 'error') {
    container.innerHTML = `<p class="reviews-note">${escapeHtml(strings.unavailable)}</p>`;
    return;
  }

  const reviews = reviewsForLocale(entry.items);
  if (reviews.length === 0) {
    container.innerHTML = `<p class="reviews-note">${escapeHtml(strings.empty)}</p>`;
    return;
  }

  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  const count = strings.count(reviews.length);

  container.innerHTML = `
    <div class="reviews-summary">
      <span class="reviews-stars" aria-hidden="true">${stars(average)}</span>
      <span class="reviews-average">${average.toFixed(1)}</span>
      <span class="reviews-summary-count">${count}</span>
    </div>
    <ul class="review-list">
      ${reviews.map(reviewItemHtml).join('')}
    </ul>
  `;
}

async function loadReviews(productId) {
  if (reviewCache.has(productId)) {
    renderReviews(productId);
    return;
  }

  reviewCache.set(productId, { status: 'loading', items: [] });
  renderReviews(productId);

  try {
    const items =
      state.source === 'demo'
        ? (DEMO_REVIEWS[productId] || []).map(normalizeReview)
        : await fetchReviews(productId);
    reviewCache.set(productId, { status: 'ready', items });
  } catch (error) {
    console.error(error);
    reviewCache.set(productId, { status: 'error', items: [] });
  }

  // The reader may have closed or moved on while the request was in flight.
  if (state.openProductId === productId) renderReviews(productId);
}

function buildDetail(product) {
  const inStock = product.stockQty > 0;
  const price = formatMoney(product.priceMinor, product.currencyMinor);
  const category = categoryNameFor(product.categoryId);

  const s = uiStrings();
  const stockLabel = inStock
    ? s.inStock(product.stockQty)
    : s.outOfStock;

  const shippingLabel = product.isShippingFree
    ? s.freeDeliveryBadge
    : product.shippingMinor > 0
      ? `${formatMoney(product.shippingMinor, product.currencyMinor)} delivery`
      : s.deliveryCalculated;

  const body = `
    ${renderImage(product, { alt: product.title, className: 'detail-image' })}
    <div class="detail-content">
      ${category ? `<p class="detail-eyebrow">${escapeHtml(category)}</p>` : ''}
      <h2 class="detail-title" id="product-dialog-title">${escapeHtml(product.title)}</h2>
      <p class="detail-price">${price}</p>
      <div class="detail-badges">
        <span class="product-badge ${inStock ? '' : 'is-out-of-stock'}">${escapeHtml(stockLabel)}</span>
        <span class="product-badge">${escapeHtml(shippingLabel)}</span>
      </div>
      <p class="detail-desc">${escapeHtml(product.description || s.noDescription)}</p>
      <dl class="detail-list">
        ${detailRow(s.category, category)}
        ${detailRow(s.sku, product.sku)}
        ${detailRow(s.shipping, shippingLabel)}
        ${detailRow(s.stock, stockLabel)}
        ${detailRow(s.itemNumber, product.id)}
      </dl>
      ${detailUseNote(product)}
      ${state.source === 'demo' ? demoNote(product) : ''}
      <div class="detail-share">
        <button type="button" class="btn btn-secondary detail-share-btn" data-share-whatsapp="${escapeHtml(product.id)}">
          ${escapeHtml(s.shareWhatsApp)}
        </button>
      </div>
    </div>
    ${reviewSection(product.id)}
  `;

  elements.dialogBody.innerHTML = body;
}

function detailUseNote(product) {
  if (!product.description) return '';
  const useNotes =
    product.sku?.startsWith('WXDR') ? 'Worn as a mid-length dress; the hem sits just above the knee on a petite frame.'
    : product.sku?.startsWith('WHNG') ? 'Displays best with indirect light; indigo deepens over time.'
    : product.sku?.startsWith('DANTE') ? 'Blend into hot broth near the end of cooking. Do not boil for long.'
    : product.sku?.startsWith('SNDL') ? 'Cuir needs occasional wax or oil to keep its finish.'
    : product.sku?.startsWith('SHBT') ? 'Melt gently if you need it spreadable; keep away from strong heat.'
    : product.sku?.startsWith('BSKT') ? 'Wipe with a dry cloth; do not soak in water.'
    : '';
  return useNotes ? `<p class="detail-use">${escapeHtml(useNotes)}</p>` : '';
}

function demoNote(product) {
  const s = uiStrings();
  return `<p class="detail-note">${escapeHtml(s.demoItem(product.title))}</p>`;
}

function findProduct(id) {
  return state.products.find((product) => product.id === id) || null;
}

function openDetail(productId, { focusTarget = null } = {}) {
  const product = findProduct(productId);
  if (!product || !elements.dialog) return;

  state.openProductId = productId;
  state.lastFocused = focusTarget || document.activeElement;

  buildDetail(product);

  if (typeof elements.dialog.showModal === 'function' && !elements.dialog.open) {
    elements.dialog.showModal();
  } else if (!elements.dialog.open) {
    elements.dialog.setAttribute('open', '');
  }

  elements.dialogClose?.focus();
  loadReviews(productId);
}

function closeDetail({ restoreFocus = true } = {}) {
  if (!elements.dialog || !elements.dialog.open) {
    state.openProductId = null;
    return;
  }

  if (typeof elements.dialog.close === 'function') elements.dialog.close();
  else elements.dialog.removeAttribute('open');

  state.openProductId = null;

  if (restoreFocus && state.lastFocused && typeof state.lastFocused.focus === 'function') {
    state.lastFocused.focus();
  }
  state.lastFocused = null;
}

function productIdFromHash() {
  const hash = (typeof location !== 'undefined' && location.hash) || '';
  const match = hash.match(/^#product\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function syncDialogWithHash() {
  const id = productIdFromHash();

  if (!id) {
    if (state.openProductId) closeDetail({ restoreFocus: false });
    return;
  }

  if (!state.loaded) {
    // Wait for the catalog, then retry the deep link.
    loadCatalog().then(() => {
      if (productIdFromHash() === id) openDetail(id);
    });
    return;
  }

  if (state.openProductId !== id) openDetail(id);
}

function clearHash() {
  if (typeof history === 'undefined' || !history.replaceState) return;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
}

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

function showError(message, { retry = false } = {}) {
  elements.productsGrid.hidden = true;
  elements.noResults.hidden = true;
  elements.errorState.hidden = false;
  elements.errorMessage.textContent = message;
  if (elements.retryButton) elements.retryButton.hidden = !retry;
  elements.resultsCount.textContent = '';
}

function hideError() {
  if (elements.errorState) elements.errorState.hidden = true;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function resetFilters() {
  state.query = '';
  state.category = null;
  state.inStockOnly = false;
  state.freeDeliveryOnly = false;
  state.sortBy = 'relevance';
  if (elements.searchInput) elements.searchInput.value = '';
  renderResults();
}

function bindEvents() {
  if (elements.searchInput) {
    elements.searchInput.addEventListener('input', () => {
      state.query = elements.searchInput.value;
      renderResults();
    });
    elements.searchInput.addEventListener('search', () => {
      state.query = elements.searchInput.value;
      renderResults();
    });
    elements.searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        state.query = elements.searchInput.value;
        renderResults();
      }
    });
  }

  elements.clearButton?.addEventListener('click', () => {
    state.query = '';
    if (elements.searchInput) {
      elements.searchInput.value = '';
      elements.searchInput.focus();
    }
    renderResults();
  });

  elements.submitButton?.addEventListener('click', () => {
    state.query = elements.searchInput?.value || '';
    renderResults();
  });

  elements.filterRow?.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-category]');
    if (!chip) return;
    const id = chip.dataset.category;
    state.category = state.category === id ? null : id;
    renderResults();
  });

  elements.inStockOnly?.addEventListener('change', () => {
    state.inStockOnly = elements.inStockOnly.checked;
    renderResults();
  });

  elements.freeDeliveryOnly?.addEventListener('change', () => {
    state.freeDeliveryOnly = elements.freeDeliveryOnly.checked;
    renderResults();
  });

  elements.sortSelect?.addEventListener('change', () => {
    state.sortBy = elements.sortSelect.value;
    renderResults();
  });

  elements.resetButton?.addEventListener('click', resetFilters);
  elements.retryButton?.addEventListener('click', () => loadCatalog());
  elements.copyFiltersButton?.addEventListener('click', copyFiltersLink);

  // Filters are in the query string, so Back/Forward restores them.
  window.addEventListener('popstate', () => {
    applyUrlFilters();
    renderResults();
  });

  // Detail navigation: cards are real hash links, so Back/Forward and deep
  // links work without extra click handling.
  window.addEventListener('hashchange', syncDialogWithHash);

  elements.dialogClose?.addEventListener('click', () => {
    clearHash();
    closeDetail();
  });

  // WhatsApp share: open a share link for the product in the dialog.
  elements.dialog?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-share-whatsapp]');
    if (!button) return;
    const productId = button.dataset.shareWhatsapp;
    const product = findProduct(productId);
    if (!product) return;
    const url = `${location.origin}${location.pathname}#product/${encodeURIComponent(product.id)}`;
    const s = uiStrings();
    const text = s.shareMessage(product.title, url);
    const shareUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  });

  // Backdrop click closes the dialog (the click lands on the dialog element
  // itself only when the backdrop is hit).
  elements.dialog?.addEventListener('click', (event) => {
    if (event.target === elements.dialog) {
      clearHash();
      closeDetail();
    }
  });

  elements.dialog?.addEventListener('close', () => {
    state.openProductId = null;
  });

  // Mobile: FAB scroll-to-top visibility
  if (elements.fabScrollTop) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 400) {
        elements.fabScrollTop.classList.add('is-visible');
      } else {
        elements.fabScrollTop.classList.remove('is-visible');
      }
    }, { passive: true });

    elements.fabScrollTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Mobile: bottom nav active state
  document.querySelectorAll('.bottom-nav-item').forEach((item) => {
    item.addEventListener('click', (event) => {
      document.querySelectorAll('.bottom-nav-item').forEach((i) => i.classList.remove('is-active'));
      item.classList.add('is-active');
    });
  });
}

// ---------------------------------------------------------------------------
// Toast notification
// ---------------------------------------------------------------------------

function showToast(message, duration = 2200) {
  if (!elements.toast) return;
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  clearTimeout(elements.toast._timer);
  elements.toast._timer = setTimeout(() => {
    elements.toast.classList.remove('is-visible');
  }, duration);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

function cacheElements() {
  elements.searchInput = document.getElementById('search-input');
  elements.clearButton = document.getElementById('clear-search');
  elements.submitButton = document.getElementById('search-submit');
  elements.filterRow = document.getElementById('filter-row');
  elements.resultsCount = document.getElementById('results-count');
  elements.productsGrid = document.getElementById('products-grid');
  elements.noResults = document.getElementById('no-results');
  elements.noResultsMessage = document.getElementById('no-results-message');
  elements.errorState = document.getElementById('error-state');
  elements.errorMessage = document.getElementById('error-message');
  elements.resetButton = document.getElementById('reset-filters');
  elements.retryButton = document.getElementById('retry');
  elements.inStockOnly = document.getElementById('in-stock-only');
  elements.freeDeliveryOnly = document.getElementById('free-delivery-only');
  elements.sortSelect = document.getElementById('sort-select');
  elements.dataNote = document.getElementById('data-note');
  elements.copyFiltersButton = document.getElementById('copy-filters');
  elements.copyStatus = document.getElementById('copy-status');
  elements.dialog = document.getElementById('product-dialog');
  elements.dialogBody = document.getElementById('product-dialog-body');
  elements.dialogClose = document.getElementById('product-dialog-close');
  elements.fabScrollTop = document.getElementById('fab-scroll-top');
  elements.toast = document.getElementById('toast');
  elements.pullRefresh = document.getElementById('pull-refresh');
}

function localizeStaticUI() {
  const s = uiStrings();
  if (elements.searchInput) elements.searchInput.placeholder = s.searchPlaceholder;
  if (elements.submitButton) elements.submitButton.textContent = s.searchButton;
  const filtersLabel = document.querySelector('.filters-label');
  if (filtersLabel) filtersLabel.textContent = s.categoriesLabel;
  const inStockLabel = document.querySelector('label[for="in-stock-only"]') || document.querySelector('#in-stock-only')?.closest('label');
  if (inStockLabel) {
    const textNode = Array.from(inStockLabel.childNodes).find((n) => n.nodeType === 3);
    if (textNode) textNode.textContent = ` ${s.inStockOnly}`;
  }
  const freeDeliveryLabel = document.querySelector('#free-delivery-only')?.closest('label');
  if (freeDeliveryLabel) {
    const textNode = Array.from(freeDeliveryLabel.childNodes).find((n) => n.nodeType === 3);
    if (textNode) textNode.textContent = ` ${s.freeDelivery}`;
  }
  if (elements.copyFiltersButton) elements.copyFiltersButton.textContent = s.copyLink;
  const sortLabel = document.querySelector('.sort');
  if (sortLabel) {
    const firstText = Array.from(sortLabel.childNodes).find((n) => n.nodeType === 3);
    if (firstText) firstText.textContent = `${s.sortLabel} `;
  }
  if (elements.sortSelect) {
    const opts = elements.sortSelect.options;
    if (opts[0]) opts[0].textContent = s.sortRelevance;
    if (opts[1]) opts[1].textContent = s.sortNewest;
    if (opts[2]) opts[2].textContent = s.sortPriceAsc;
    if (opts[3]) opts[3].textContent = s.sortPriceDesc;
  }
  const footer = document.querySelector('.app-footer');
  if (footer) {
    const spans = footer.querySelectorAll('span');
    if (spans[1]) spans[1].textContent = s.catalogUnavailable === 'Catalog unavailable' ? 'Catalog view' : 'Vue catalogue';
  }
  const noResultsTitle = document.querySelector('#no-results h2');
  if (noResultsTitle) noResultsTitle.textContent = s.noMatchesTitle;
  const resetBtn = document.getElementById('reset-filters');
  if (resetBtn) resetBtn.textContent = s.clearFilters;
  const errorTitle = document.querySelector('#error-state h2');
  if (errorTitle) errorTitle.textContent = s.catalogUnavailable;
  const retryBtn = document.getElementById('retry');
  if (retryBtn) retryBtn.textContent = s.tryAgain;
  const dataNote = document.getElementById('data-note');
  if (dataNote) dataNote.textContent = s.demoNote;
}

function init() {
  cacheElements();
  applyUrlFilters();
  localizeStaticUI();
  bindEvents();
  loadCatalog().then(syncDialogWithHash);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}