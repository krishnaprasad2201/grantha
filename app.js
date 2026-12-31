/* global pdfjsLib */
pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';

const state = {
  store: {
    books: {},
    settings: {
      ambience: 'lamp',
      intensity: 85,
      spreadMode: 'double',
      pageTheme: 'wove',
      fontFamily: 'original',
      fontSize: 100
    }
  },
  pdfDoc: null,
  epubDoc: null,
  bookFormat: 'pdf',
  currentBookId: null,
  currentPage: 1,
  zoom: 1.0,
  panX: 0,
  panY: 0,
  activeTool: 'select',
  undoStack: [],
  renderToken: 0,
  flipRafId: null,
  isFlipping: false,
  dragTurn: null,
  rawPageCache: {
    left: null,
    right: null
  },
  typesetSnapCache: {
    left: null,
    right: null
  },
  activeRenderTasks: [],
  zoomRenderTimer: null
};

const MAX_CANVAS_PIXELS = 12000000;

function cancelActiveRenderTasks() {
  for (const task of state.activeRenderTasks) {
    try {
      task.cancel();
    } catch (_err) {
      // ignore already-finished task cancellation
    }
  }
  state.activeRenderTasks = [];
}

const PAPER_PROFILES = {
  original: {
    label: 'Original PDF Paper',
    lamp: { bg: '#ffffff', ink: '#171717' },
    sunlight: { bg: '#ffffff', ink: '#171717' },
    filter: 'none'
  },
  wove: {
    label: 'Book Wove Paper',
    lamp: { bg: '#f2ebdb', ink: '#211c16' },
    sunlight: { bg: '#f7f2e6', ink: '#211c16' },
    filter: 'contrast(0.99) sepia(0.04)'
  },
  antique: {
    label: 'Antique Paper',
    lamp: { bg: '#e8d5b3', ink: '#261d14' },
    sunlight: { bg: '#efe0c2', ink: '#261d14' },
    filter: 'sepia(0.14) contrast(0.97) brightness(0.99)'
  },
  laid: {
    label: 'Laid Paper',
    lamp: { bg: '#efe3c8', ink: '#241c13' },
    sunlight: { bg: '#f5ebd5', ink: '#241c13' },
    filter: 'sepia(0.09) contrast(0.98)'
  },
  bible: {
    label: 'Bible Paper',
    lamp: { bg: '#f7f3e8', ink: '#1a1815' },
    sunlight: { bg: '#fbf8f0', ink: '#1a1815' },
    filter: 'contrast(1.01) brightness(1.0)'
  },
  newsprint: {
    label: 'Newsprint Paper',
    lamp: { bg: '#dad5c7', ink: '#2d2b26' },
    sunlight: { bg: '#e2ddd1', ink: '#2d2b26' },
    filter: 'contrast(0.91) brightness(1.02) saturate(0.75)'
  }
};

// DOM References
const libraryView = document.getElementById('library-view');
const readerView = document.getElementById('reader-view');
const bookShelf = document.getElementById('book-shelf');
const dropZone = document.getElementById('drop-zone');
const bookTitlePill = document.getElementById('book-title-pill');
const bookStage = document.getElementById('book-stage');
const bookShell = document.getElementById('book-shell');
const bookSpread = document.getElementById('book-spread');
const leftStack = document.getElementById('left-stack');
const rightStack = document.getElementById('right-stack');
const slotLeft = document.getElementById('page-slot-left');
const slotRight = document.getElementById('page-slot-right');
const canvasLeft = document.getElementById('canvas-left');
const canvasRight = document.getElementById('canvas-right');
const typesetLeft = document.getElementById('typeset-left');
const typesetRight = document.getElementById('typeset-right');
const annotLeft = document.getElementById('annot-left');
const annotRight = document.getElementById('annot-right');
const textLeft = document.getElementById('text-left');
const textRight = document.getElementById('text-right');
const pageFlipCanvas = document.getElementById('page-flip-canvas');
const pageJumpInput = document.getElementById('page-jump-input');
const pageTotalLabel = document.getElementById('page-total-label');
const zoomInput = document.getElementById('zoom-input');
const btnBookmark = document.getElementById('btn-bookmark');
const ambiencePopover = document.getElementById('ambience-popover');
const appearancePopover = document.getElementById('appearance-popover');
const intensitySlider = document.getElementById('light-intensity-slider');
const pageSoundToggle = document.getElementById('page-sound-toggle');
const pageSoundVolumeRow = document.getElementById('page-sound-volume-row');
const pageSoundVolumeSlider = document.getElementById('page-sound-volume-slider');
const pageSoundVolumeLabel = document.getElementById('page-sound-volume-label');
const pageTurnAudioEl = document.getElementById('page-turn-audio');
const fontSelect = document.getElementById('font-select');
const fontSizeRow = document.getElementById('font-size-row');
const fontSizeSlider = document.getElementById('font-size-slider');
const fontSizeLabel = document.getElementById('font-size-label');
const fontNote = document.getElementById('font-note');
const sidebar = document.getElementById('sidebar');
const tocList = document.getElementById('toc-list');
const bookmarksList = document.getElementById('bookmarks-list');
const searchInput = document.getElementById('search-input');
const searchStatus = document.getElementById('search-status');
const searchResults = document.getElementById('search-results');
const toastEl = document.getElementById('toast');
const bookOpenOverlay = document.getElementById('book-open-overlay');
const openBookStage = document.getElementById('open-book-stage');
const openBookAnchor = document.getElementById('open-book-anchor');
const openBook3d = document.getElementById('open-book-3d');
const bookPerspectiveWrapper = document.getElementById('book-perspective-wrapper');
const openCoverOuter = document.getElementById('open-cover-outer');
const openCoverTitle = document.getElementById('open-cover-title');
const openCoverSubtitle = document.getElementById('open-cover-subtitle');
const openCoverEmblem = document.getElementById('open-cover-emblem');
const openCoverMeta = document.getElementById('open-cover-meta');
const openCoverRightCanvas = document.getElementById('open-cover-right-canvas');
const openCoverLeftCanvas = document.getElementById('open-cover-left-canvas');
const heroBookTitle = document.getElementById('hero-book-title');
const heroBookAuthorRow = document.getElementById('hero-book-author-row');
const heroBookAuthor = document.getElementById('hero-book-author');
const libraryRackViewport = document.getElementById('library-rack-viewport');
const libSearchWrap = document.getElementById('lib-search-wrap');
const libSearchInput = document.getElementById('lib-search-input');
const libAmbLabel = document.getElementById('lib-amb-label');
const rackHint = document.getElementById('rack-hint');
const libIndexPanel = document.getElementById('lib-index-panel');
const libPanelSearchInput = document.getElementById('lib-panel-search-input');
const libPanelList = document.getElementById('lib-panel-list');
const libPanelCount = document.getElementById('lib-panel-count');
const btnLibAmbience = document.getElementById('btn-lib-ambience');
const libAmbienceDropdown = document.getElementById('lib-ambience-dropdown');

let librarySortMode = 'recent';
let libraryFilterQuery = '';
let featuredBookId = null;

// Critically damped smoothing (ported directly from reference anim.js / shelf.js)
function smoothDamp(current, target, velObj, smoothTime, dt) {
  smoothTime = Math.max(0.0001, smoothTime);
  if (dt <= 0) return current;
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velObj.v + omega * change) * dt;
  velObj.v = (velObj.v - omega * temp) * exp;
  let out = target + (change + temp) * exp;
  if ((target - current > 0) === (out > target)) {
    out = target;
    velObj.v = 0;
  }
  return out;
}

function shelfSmoothstep01(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

const rackCarousel = {
  items: [],     // [{ el, box, book, spineW, yaw, yawV: { v: 0 } }]
  p: 0,          // continuous eased shelf position
  pTarget: 0,    // target shelf position
  pv: { v: 0 },  // shelf position velocity
  dragging: false,
  gliding: false,
  rafId: null,
  lastTime: 0,
  wheelTimer: null,
  lastStep: 0,
  spineGap: 10,
  faceGap: 20,
  facePull: 86,
  openGap: 0,
  openGapWidth: 320,
  openGapSel: -1
};

function getRackCoverWidth() {
  return Math.round(Math.max(196, Math.min(244, window.innerWidth * 0.19)));
}

function setFeaturedTitleFromBook(book) {
  if (!heroBookTitle) return;
  if (!book) {
    heroBookTitle.textContent = 'Folio Desk';
    if (heroBookAuthor) heroBookAuthor.textContent = '';
    if (heroBookAuthorRow) heroBookAuthorRow.classList.add('is-empty');
    return;
  }
  const info = getSpineTitleAndAuthor(book);
  heroBookTitle.textContent = info.displayTitle;
  if (heroBookAuthor) heroBookAuthor.textContent = info.fullAuthor;
  if (heroBookAuthorRow) heroBookAuthorRow.classList.toggle('is-empty', !info.fullAuthor);
}

function renderSpineTitleLines(spineTitleEl, rawSpineTitle) {
  if (!spineTitleEl) return;
  const text = String(rawSpineTitle || '').replace(/\s+/g, ' ').trim();
  spineTitleEl.innerHTML = '';
  spineTitleEl.classList.remove('is-two-line', 'is-long');

  const words = text.split(' ').filter(Boolean);
  let lines = [text];

  // Wrap cleanly into two balanced vertical columns at a word boundary when longer than ~16 chars
  if (text.length > 16 && words.length >= 2) {
    let bestSplit = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const diff = Math.abs(l1.length - l2.length);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }
    lines = [
      words.slice(0, bestSplit).join(' '),
      words.slice(bestSplit).join(' ')
    ];
    spineTitleEl.classList.add('is-two-line');
    if (Math.max(lines[0].length, lines[1].length) > 19) {
      spineTitleEl.classList.add('is-long');
    }
  } else if (text.length > 22) {
    spineTitleEl.classList.add('is-long');
  }

  for (const line of lines) {
    const span = document.createElement('span');
    span.className = 'rb-spine-line';
    span.textContent = line;
    spineTitleEl.appendChild(span);
  }
}

function getRackCoverHeight() {
  return Math.round(Math.max(316, Math.min(412, window.innerHeight * 0.44)));
}

function getBookRackCoverWidth(it, fallbackW) {
  const aspect = it && Number.isFinite(it.coverAspect) && it.coverAspect > 0 ? it.coverAspect : 0;
  if (!aspect) return fallbackW;
  const rackH = getRackCoverHeight();
  const clampedAspect = Math.max(0.58, Math.min(0.94, aspect));
  return Math.round(Math.max(186, Math.min(310, rackH * clampedAspect)));
}

function layoutRackShelf(coverW, pc) {
  const items = rackCarousel.items;
  const count = items.length;
  if (count === 0) return;

  const { spineGap, faceGap, facePull } = rackCarousel;
  let x = 0;
  const centers = new Array(count);

  // Footprint width from each book's LIVE independently damped yaw angle & true cover width
  for (let i = 0; i < count; i++) {
    const it = items[i];
    const bw = getBookRackCoverWidth(it, coverW);
    it._bw = bw;
    const c = Math.cos(it.yaw);
    const s = Math.sin(it.yaw);
    const w = Math.abs(c) * bw + Math.abs(s) * it.spineW + spineGap + (faceGap - spineGap) * c;
    centers[i] = x + w / 2;
    x += w;
  }

  const i0 = Math.floor(pc);
  const i1 = Math.min(count - 1, i0 + 1);
  const fr = pc - i0;
  const cx = centers[i0] + (centers[i1] - centers[i0]) * fr;

  for (let i = 0; i < count; i++) {
    const it = items[i];
    const bw = it._bw || coverW;
    let xi = centers[i] - cx;
    // Reference shelf.js openGap: neighboring spines part cleanly left & right while a book opens!
    if (rackCarousel.openGap > 0 && rackCarousel.openGapSel >= 0 && i !== rackCarousel.openGapSel) {
      const partPx = rackCarousel.openGapWidth * rackCarousel.openGap;
      xi += i < rackCarousel.openGapSel ? -partPx : partPx;
    }
    const c = Math.cos(it.yaw);
    const s = Math.sin(it.yaw);

    // Front-most face sits on the shelf plane (spines at z=0, face-out cover pulled forward +facePull).
    // Pivoting at the book's 3D center and stepping back by rotated halfDepth creates the exact
    // silky turning motion from the reference site!
    const halfDepth = (Math.abs(s) * bw + Math.abs(c) * it.spineW) * 0.5;
    const zi = facePull * Math.max(0, c) - halfDepth;
    const deg = (it.yaw * 180) / Math.PI;

    const absDist = Math.abs(i - pc);
    const distDim = Math.max(0, Math.min(0.28, (absDist - 1) * 0.10));
    const frontShade = Math.max(0, Math.min(0.56, Math.sin(it.yaw) * 0.52)).toFixed(3);
    const spineShade = Math.max(0, Math.min(0.68, 0.48 - Math.sin(it.yaw * 2) * 0.36 - Math.cos(it.yaw) * 0.12 + distDim)).toFixed(3);

    it.el.style.setProperty('--rb-cover-w', `${bw}px`);
    it.el.style.setProperty('--rb-front-shade', frontShade);
    it.el.style.setProperty('--rb-spine-shade', spineShade);
    if (it.coverAspect > 0) {
      const rackH = getRackCoverHeight();
      const boxAspect = bw / Math.max(1, rackH);
      const covEl = it.el.querySelector('.vintage-cover.has-real-cover');
      if (covEl) {
        covEl.classList.toggle('cover-ratio-match', Math.abs(it.coverAspect - boxAspect) / boxAspect <= 0.08);
      }
    }
    it.el.style.transform = `translate3d(${xi.toFixed(2)}px, 0px, ${zi.toFixed(2)}px) rotateY(${deg.toFixed(2)}deg)`;

    const isSelected = absDist < 0.34;
    const isTurning = absDist >= 0.34 && absDist < 0.99;
    it.el.classList.toggle('is-selected', isSelected);
    it.el.classList.toggle('is-turning', isTurning);
    it.el.style.visibility = absDist > 7 ? 'hidden' : 'visible';
  }

  // Sync title & featuredBookId to nearest centered book
  const nearestIdx = Math.max(0, Math.min(count - 1, Math.round(pc)));
  const nearestBook = items[nearestIdx]?.book;
  if (nearestBook && nearestBook.id !== featuredBookId) {
    featuredBookId = nearestBook.id;
    setFeaturedTitleFromBook(nearestBook);
    renderLibraryIndexPanel();
  }
}

function applyRackCarouselFrame() {
  const count = rackCarousel.items.length;
  if (count === 0) return;
  const pc = Math.max(0, Math.min(count - 1, rackCarousel.p));
  layoutRackShelf(getRackCoverWidth(), pc);
}

function ensureRackRaf() {
  if (!rackCarousel.rafId) {
    rackCarousel.lastTime = performance.now();
    rackCarousel.rafId = requestAnimationFrame(stepRackCarousel);
  }
}

function stepRackCarousel(now) {
  rackCarousel.rafId = null;
  const items = rackCarousel.items;
  const count = items.length;
  if (count === 0) return;

  const dt = Math.min(0.05, Math.max(0, (now - rackCarousel.lastTime) / 1000));
  rackCarousel.lastTime = now;
  let moving = false;

  // Shelf position p eases first (0.22 gliding / 0.06 dragging / 0.12 wheel)
  const pBefore = rackCarousel.p;
  const pSmooth = rackCarousel.dragging ? 0.06 : rackCarousel.gliding ? 0.22 : 0.12;
  rackCarousel.p = dt > 0 ? smoothDamp(rackCarousel.p, rackCarousel.pTarget, rackCarousel.pv, pSmooth, dt) : rackCarousel.pTarget;
  if (Math.abs(rackCarousel.p - pBefore) > 1e-5) moving = true;
  if (Math.abs(rackCarousel.p - rackCarousel.pTarget) < 0.0005 && Math.abs(rackCarousel.pv.v) < 0.001) {
    rackCarousel.p = rackCarousel.pTarget;
    rackCarousel.pv.v = 0;
    rackCarousel.gliding = false;
  }

  const pc = Math.max(0, Math.min(count - 1, rackCarousel.p));

  // Each book's yaw eases independently with a slightly slower smoothTime (0.36 gliding / 0.12 drag / 0.20 wheel)
  // so books visibly keep turning on their own axis with weighty momentum!
  const yawSmooth = rackCarousel.gliding ? 0.36 : rackCarousel.dragging ? 0.12 : 0.20;
  for (let i = 0; i < count; i++) {
    const it = items[i];
    const f = shelfSmoothstep01(1 - Math.abs(i - pc));
    const targetYaw = (Math.PI / 2) * (1 - f);
    const prevYaw = it.yaw;
    it.yaw = dt > 0 ? smoothDamp(it.yaw, targetYaw, it.yawV, yawSmooth, dt) : targetYaw;
    if (Math.abs(it.yaw - prevYaw) > 1e-5) moving = true;
    if (Math.abs(it.yaw - targetYaw) < 0.0005 && Math.abs(it.yawV.v) < 0.001) {
      it.yaw = targetYaw;
      it.yawV.v = 0;
    }
  }

  layoutRackShelf(getRackCoverWidth(), pc);

  if (moving || rackCarousel.dragging) {
    rackCarousel.rafId = requestAnimationFrame(stepRackCarousel);
  }
}

function setRackTargetU(nextU, immediate = false) {
  const count = rackCarousel.items.length;
  if (count === 0) return;
  const clamped = Math.max(0, Math.min(count - 1, Math.round(nextU)));
  rackCarousel.pTarget = clamped;
  rackCarousel.gliding = true;
  if (immediate) {
    if (rackCarousel.rafId) {
      cancelAnimationFrame(rackCarousel.rafId);
      rackCarousel.rafId = null;
    }
    rackCarousel.p = clamped;
    rackCarousel.pv.v = 0;
    rackCarousel.gliding = false;
    for (let i = 0; i < count; i++) {
      const it = rackCarousel.items[i];
      const f = shelfSmoothstep01(1 - Math.abs(i - clamped));
      it.yaw = (Math.PI / 2) * (1 - f);
      it.yawV.v = 0;
    }
    layoutRackShelf(getRackCoverWidth(), clamped);
    return;
  }
  ensureRackRaf();
}

// 6 Curated Vintage Hardcover Binding Palettes
const VINTAGE_COVER_CLASSES = [
  'cover-taupe',
  'cover-burgundy',
  'cover-forest',
  'cover-navy',
  'cover-ochre',
  'cover-auburn'
];

// 6 Distinct Vintage Book Spine Varieties
const VINTAGE_SPINE_CLASSES = [
  'spine-classical',
  'spine-label',
  'spine-artdeco',
  'spine-academic',
  'spine-victorian',
  'spine-minimal'
];

// 6 Ornate Vintage Gold-Foil Embossed Emblems (inline SVG, zero network needed)
const VINTAGE_EMBLEMS = [
  // 0: Classic Palmette / Anthemion (echoing the reference cover)
  `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M60 12 C34 20, 22 44, 22 68 C22 92, 40 108, 60 108 C80 108, 98 92, 98 68 C98 44, 86 20, 60 12 Z" opacity="0.88"/>
    <path d="M60 72 C60 54, 58 34, 60 22" stroke-width="3.2"/>
    <path d="M56 72 C48 56, 42 40, 44 26" stroke-width="2.8"/>
    <path d="M64 72 C72 56, 78 40, 76 26" stroke-width="2.8"/>
    <path d="M52 74 C40 62, 30 50, 32 38" stroke-width="2.5"/>
    <path d="M68 74 C80 62, 90 50, 88 38" stroke-width="2.5"/>
    <path d="M48 76 C36 70, 26 62, 26 52" stroke-width="2.2"/>
    <path d="M72 76 C84 70, 94 62, 94 52" stroke-width="2.2"/>
    <path d="M40 82 C48 72, 72 72, 80 82"/>
    <path d="M52 84 C46 92, 48 100, 56 96 M68 84 C74 92, 72 100, 64 96 M60 80 L60 102"/>
  </svg>`,
  // 1: Celestial Compass Starburst
  `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <circle cx="60" cy="60" r="42" opacity="0.72"/>
    <circle cx="60" cy="60" r="34" stroke-dasharray="3 5" opacity="0.65"/>
    <path d="M60 14 L67 52 L106 60 L67 68 L60 106 L53 68 L14 60 L53 52 Z" fill="currentColor" fill-opacity="0.18"/>
    <path d="M30 30 L52 52 M90 30 L68 52 M90 90 L68 68 M30 90 L52 68" stroke-width="1.6"/>
    <circle cx="60" cy="60" r="5" fill="currentColor"/>
  </svg>`,
  // 2: Botanical Laurel Wreath
  `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M52 96 C26 84, 22 46, 44 26"/>
    <path d="M68 96 C94 84, 98 46, 76 26"/>
    <path d="M34 80 C24 72, 26 62, 34 62 M29 62 C22 52, 26 42, 34 44 M34 44 C30 34, 38 26, 44 30"/>
    <path d="M86 80 C96 72, 94 62, 86 62 M91 62 C98 52, 94 42, 86 44 M86 44 C90 34, 82 26, 76 30"/>
    <path d="M46 98 L60 88 L74 98"/>
    <path d="M60 30 L64 46 L78 46 L66 56 L70 70 L60 60 L50 70 L54 56 L42 46 L56 46 Z" fill="currentColor" fill-opacity="0.15"/>
  </svg>`,
  // 3: Scholar's Astrolabe
  `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="1.9">
    <circle cx="60" cy="60" r="44"/>
    <ellipse cx="60" cy="60" rx="22" ry="44"/>
    <ellipse cx="60" cy="60" rx="44" ry="18"/>
    <line x1="60" y1="12" x2="60" y2="108"/>
    <line x1="12" y1="60" x2="108" y2="60"/>
    <circle cx="60" cy="60" r="6" fill="currentColor" fill-opacity="0.28"/>
  </svg>`,
  // 4: Georgian Rosette Medallion
  `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2">
    <circle cx="60" cy="60" r="40" opacity="0.72"/>
    <path d="M60 20 C72 34, 72 46, 60 60 C48 46, 48 34, 60 20 Z" fill="currentColor" fill-opacity="0.16"/>
    <path d="M60 100 C72 86, 72 74, 60 60 C48 74, 48 86, 60 100 Z" fill="currentColor" fill-opacity="0.16"/>
    <path d="M20 60 C34 48, 46 48, 60 60 C46 72, 34 72, 20 60 Z" fill="currentColor" fill-opacity="0.16"/>
    <path d="M100 60 C86 48, 74 48, 60 60 C74 72, 86 72, 100 60 Z" fill="currentColor" fill-opacity="0.16"/>
    <circle cx="60" cy="60" r="8"/>
  </svg>`,
  // 5: Classic Open Folio Crest
  `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="60" cy="60" r="44" opacity="0.65"/>
    <path d="M60 40 C48 32, 30 34, 24 40 L24 84 C34 78, 48 78, 60 88 C72 78, 86 78, 96 84 L96 40 C90 34, 72 32, 60 40 Z" fill="currentColor" fill-opacity="0.14"/>
    <line x1="60" y1="40" x2="60" y2="88"/>
    <path d="M34 52 C42 49, 48 50, 52 53 M34 62 C42 59, 48 60, 52 63 M68 53 C72 50, 78 49, 86 52 M68 63 C72 60, 78 59, 86 62" opacity="0.72"/>
  </svg>`
];

function hashString(str) {
  let h = 2166136261;
  const s = String(str || 'folio');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getBookCoverStyle(bookId) {
  const custom = state.store?.books?.[bookId];
  const h = hashString(bookId);
  return {
    coverClass: custom?.coverClass || VINTAGE_COVER_CLASSES[h % VINTAGE_COVER_CLASSES.length],
    spineClass: custom?.spineClass || VINTAGE_SPINE_CLASSES[(h >> 5) % VINTAGE_SPINE_CLASSES.length],
    emblemHtml: VINTAGE_EMBLEMS[custom?.emblemIndex != null ? (custom.emblemIndex % VINTAGE_EMBLEMS.length) : ((h >> 3) % VINTAGE_EMBLEMS.length)]
  };
}
window.VINTAGE_EMBLEMS = VINTAGE_EMBLEMS;

function hasActiveBook() {
  return state.bookFormat === 'epub' ? Boolean(state.epubDoc) : Boolean(state.pdfDoc);
}

function getTotalPages() {
  if (state.bookFormat === 'epub' && state.epubDoc) {
    return Math.max(1, state.epubDoc.pages?.length || 1);
  }
  return state.pdfDoc ? state.pdfDoc.numPages : 0;
}

function computeBookPageBox(isDouble) {
  const stageH = Math.max(480, window.innerHeight - 138);
  const stageW = Math.max(540, window.innerWidth - 110);
  const maxPW = isDouble ? (stageW / 2) - 20 : stageW - 34;
  // Classic generous hardcover proportion (more print width per page)
  const targetH = Math.min(stageH, Math.round(maxPW * 1.38));
  const targetW = Math.min(maxPW, Math.round(targetH / 1.38));
  return { cssW: Math.round(targetW), cssH: Math.round(targetH) };
}

function flattenChapterNodes(html) {
  const tpl = document.createElement('div');
  tpl.innerHTML = html || '';
  const blocks = [];

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent.trim();
      if (t) {
        const p = document.createElement('p');
        p.textContent = t;
        blocks.push(p);
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toLowerCase();
    if (['script', 'style', 'link', 'meta'].includes(tag)) return;

    if (['p', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'pre', 'hr', 'img'].includes(tag)) {
      blocks.push(node.cloneNode(true));
      return;
    }
    // Descend into wrappers like <section>, <div>, <article>, <figure>
    if (node.children.length > 0) {
      Array.from(node.childNodes).forEach(walk);
    } else if ((node.textContent || '').trim()) {
      const p = document.createElement('p');
      p.textContent = node.textContent.trim();
      blocks.push(p);
    }
  }

  Array.from(tpl.childNodes).forEach(walk);
  return blocks;
}

/**
 * Extracts inline words while preserving simple inline formatting tags (em/i/strong/b)
 * so splitting a paragraph across two pages keeps the bottom of every page full!
 */
function tokenizeParagraphWords(pEl) {
  const tokens = [];
  function walk(node, wrapTag) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parts = (node.textContent || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      for (const word of parts) {
        tokens.push({ word, wrapTag });
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') return;
    const nextWrap = ['em', 'i', 'strong', 'b', 'span', 'small', 'sup', 'sub'].includes(tag) ? tag : wrapTag;
    for (const child of Array.from(node.childNodes)) {
      walk(child, nextWrap);
    }
  }
  walk(pEl, null);
  return tokens;
}

function appendTokensToParagraph(pEl, tokens, startIdx, endIdx) {
  let activeTag = null;
  let activeEl = null;
  let prevWord = '';
  for (let i = startIdx; i < endIdx; i++) {
    const tk = tokens[i];
    const noLeadingSpace = /^[,.;:!?)\]]/.test(tk.word) || /[([“‘]$/.test(prevWord);
    if (tk.wrapTag !== activeTag) {
      activeTag = tk.wrapTag;
      if (activeTag) {
        activeEl = document.createElement(activeTag);
        if (i > startIdx && !noLeadingSpace) pEl.appendChild(document.createTextNode(' '));
        pEl.appendChild(activeEl);
      } else {
        activeEl = null;
      }
    }
    const target = activeEl || pEl;
    const needsSpace = !noLeadingSpace && (activeEl ? activeEl.childNodes.length > 0 : (i > startIdx));
    target.appendChild(document.createTextNode((needsSpace ? ' ' : '') + tk.word));
    prevWord = tk.word;
  }
}

function paginateEpubDoc(epubDoc, pageW, pageH) {
  const padX = Math.round(pageW * 0.072);
  const padTop = Math.round(pageH * 0.055);
  const padBot = Math.round(pageH * 0.068);
  const innerW = Math.max(200, pageW - padX * 2);
  const innerH = Math.max(240, pageH - padTop - padBot);

  // Sync exact pixel padding with live .typeset-layer so pages match 1:1
  const root = document.documentElement.style;
  root.setProperty('--epub-pad-x', `${padX}px`);
  root.setProperty('--epub-pad-top', `${padTop}px`);
  root.setProperty('--epub-pad-bot', `${padBot}px`);

  // Standalone measurement box (never inherits .typeset-layer inset:0)
  const box = document.createElement('div');
  box.className = 'epub-measure-box';
  const inner = document.createElement('div');
  inner.className = 'epub-measure-inner';
  inner.style.width = `${innerW}px`;
  box.appendChild(inner);
  document.body.appendChild(box);

  const pages = [];
  const chapterStartPages = [];

  const flushPage = (chIdx) => {
    if (inner.innerHTML.trim()) {
      pages.push({ chapterIndex: chIdx, html: inner.innerHTML });
    }
    inner.innerHTML = '';
  };

  /**
   * Binary-searches the maximum number of words from `pBlock` that fit in the
   * remaining vertical space on the current page, then continues onto new pages!
   * Eliminates the huge empty bottom gaps caused by whole-paragraph page breaks.
   */
  const flowParagraphTightly = (chIdx, pBlock, blockTag = 'p') => {
    const tokens = tokenizeParagraphWords(pBlock);
    if (tokens.length === 0) return;

    let offset = 0;
    let isContinuation = false;

    while (offset < tokens.length) {
      const pEl = document.createElement(blockTag);
      if (isContinuation && blockTag === 'p') {
        pEl.style.textIndent = '0';
      }
      inner.appendChild(pEl);

      // Fast check: does the entire remaining paragraph fit on this page?
      appendTokensToParagraph(pEl, tokens, offset, tokens.length);
      if (inner.offsetHeight <= innerH) {
        return;
      }

      // Binary search for max fitting word count
      let lo = 1;
      let hi = tokens.length - offset;
      let best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        pEl.innerHTML = '';
        appendTokensToParagraph(pEl, tokens, offset, offset + mid);
        if (inner.offsetHeight <= innerH) {
          best = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }

      // Avoid leaving a tiny 1-line orphan at the very bottom if page already has content
      const pageHasOtherBlocks = inner.childNodes.length > 1;
      if (best === 0 || (pageHasOtherBlocks && best < 8)) {
        inner.removeChild(pEl);
        if (pageHasOtherBlocks) {
          flushPage(chIdx);
          continue;
        }
        // Single-word forced progress guard so loop can never stall
        best = 1;
      }

      pEl.innerHTML = '';
      appendTokensToParagraph(pEl, tokens, offset, offset + best);
      offset += best;
      isContinuation = true;

      if (offset < tokens.length) {
        flushPage(chIdx);
      }
    }
  };

  for (let chIdx = 0; chIdx < epubDoc.chapters.length; chIdx++) {
    const ch = epubDoc.chapters[chIdx];
    const blocks = flattenChapterNodes(ch.html);
    if (blocks.length === 0) {
      chapterStartPages.push(Math.max(1, pages.length));
      continue;
    }

    // Only force a fresh page for real chapter openings (avoids wasting pages on tiny spine snippets)
    const startsWithHeading = blocks[0].tagName && /^h[12]$/i.test(blocks[0].tagName);
    const hasSubstance = (ch.plainText || '').length >= 800;
    if (inner.innerHTML.trim() && (startsWithHeading || hasSubstance || inner.offsetHeight > innerH * 0.65)) {
      flushPage(chIdx);
    }

    chapterStartPages.push(pages.length + 1);

    for (const block of blocks) {
      const tag = block.tagName ? block.tagName.toLowerCase() : '';
      inner.appendChild(block);

      if (inner.offsetHeight <= innerH) continue;

      // Overflowed! Remove block and handle smartly:
      inner.removeChild(block);

      if (tag === 'p') {
        flowParagraphTightly(chIdx, block);
      } else {
        if (inner.childNodes.length > 0) {
          flushPage(chIdx);
        }
        inner.appendChild(block);
        if (inner.offsetHeight > innerH && tag === 'blockquote') {
          inner.removeChild(block);
          flowParagraphTightly(chIdx, block, 'blockquote');
        }
      }
    }
  }

  flushPage(Math.max(0, epubDoc.chapters.length - 1));
  document.body.removeChild(box);

  if (pages.length === 0) {
    pages.push({ chapterIndex: 0, html: '<p>Empty EPUB volume.</p>' });
  }

  epubDoc.pages = pages;
  epubDoc.chapterStartPages = chapterStartPages;
  epubDoc.pageW = pageW;
  epubDoc.pageH = pageH;
  return pages.length;
}

function cleanAuthorName(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length < 2 || s.length > 64) return '';
  if (/^(unknown|anonymous|admin|administrator|user|author|none|n\/a|untitled|pdf)/i.test(s)) return '';
  if (/@|https?:\/\/|www\.|\.(com|org|net|pdf|epub)\b/i.test(s)) return '';
  return s;
}

function getShortAuthorLabel(rawAuthor) {
  const clean = cleanAuthorName(rawAuthor);
  if (!clean) return '';
  // If multiple authors separated by comma/semicolon/"and", show the first author cleanly on the narrow spine
  const first = clean.split(/[;]|,\s+(?=[A-Z][a-z])|\s+and\s+/i)[0].trim();
  return first.length > 26 ? `${first.slice(0, 24).trim()}…` : first;
}

function cleanMetaTitle(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length < 3 || s.length > 110) return '';
  if (/^(untitled|document\d*|microsoft word|slide\s*\d*|powerpoint|presentation|print|cover|book\d*|pdf\b)/i.test(s)) return '';
  if (/\.(pdf|epub|docx?|pptx?|xlsx?|indd|qxd|dvi|tex)$/i.test(s)) return '';
  if (/(isbn|anna['’]?s\s*archive|z-?lib|libgen|oceanofpdf|[a-f0-9]{18,})/i.test(s)) return '';
  return s;
}

function getSpineTitleAndAuthor(book) {
  const raw = (book?.title || 'Untitled Volume')
    .replace(/\.(pdf|epub|azw3?|mobi|djvu)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Split Anna's Archive / Calibre multi-field filenames ("Title -- Author -- Year -- Publisher -- isbn -- hash -- Anna's Archive")
  const segments = raw
    .split(/\s*(?:--+|-\s+-)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  let titlePart = segments[0] || raw;
  let author = cleanAuthorName(book?.author);

  // Pull fallback author from segment 1 if it looks like a person's name (not edition/year/publisher/isbn/archive)
  if (!author && segments.length >= 2) {
    const seg1 = segments[1].replace(/\s*[\(\[][^\)\]]*[\)\]]\s*/g, ' ').trim();
    if (
      seg1 &&
      !/\b(ed(ition)?|press|pearson|springer|wiley|cambridge|oxford|mcgraw|penguin|harper|isbn|archive|z-?lib|libgen|converted|retail|scan|ocr|\d{4})\b/i.test(seg1) &&
      !/[a-f0-9]{14,}/i.test(seg1) &&
      /^[A-Za-z][A-Za-z.'\-\s,&]{2,48}$/.test(seg1)
    ) {
      author = cleanAuthorName(seg1);
    }
  }

  // Clean noise from primary title (keep real subtitles like ": Fresh Floods" for displayTitle)
  let displayTitle = titlePart
    // Remove bracketed/parenthetical tags: "(10th Edition)", "[converted]", "(z-lib.org)", "[PDF]"
    .replace(/\s*[\(\[][^\)\]]*[\)\]]\s*/g, ' ')
    // Also remove unclosed trailing "[converted" or "(10th ed..." fragments
    .replace(/\s*[\(\[][^\)\]]*$/g, ' ')
    // Strip archive/site tags, ISBNs, MD5/SHA hashes
    .replace(/\b(anna['’]?s\s*archive|z-?lib(\.org)?|libgen(\.\w+)?|oceanofpdf(\.com)?|pdfdrive|b-ok\.\w+|isbn\s*1[03]?\s*[:\-]?\s*[\d\-xX]+)\b.*$/i, '')
    .replace(/\b[a-f0-9]{20,}\b.*$/i, '')
    // Remove trailing edition phrases (", 10th Edition", "- 10th ed.", ", Tenth Edition")
    .replace(/[\s,–—-]+(\d+(st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|revised|updated|expanded|new)\s+(rev\.?\s*)?(ed(ition)?\.?|printing)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Check for "Title by Author" or "Title - Author" fallback when metadata author is missing
  const byMatch = titlePart.match(/\s+by\s+([A-Z][A-Za-z.'\-\s]{2,40})$/);
  const dashParts = displayTitle.split(/\s+[—–-]\s+/);
  if (!author && byMatch) {
    author = cleanAuthorName(byMatch[1]);
    displayTitle = displayTitle.replace(/\s+by\s+.*$/i, '').trim();
  } else if (!author && dashParts.length >= 2) {
    const tail = dashParts[dashParts.length - 1].trim();
    if (tail && !/\b(ed(ition)?|vol(ume)?|book|part|pdf|epub|lib)\b/i.test(tail) && /^[A-Z][A-Za-z.'\s]{2,34}$/.test(tail)) {
      author = cleanAuthorName(tail);
      displayTitle = dashParts.slice(0, -1).join(' ').trim();
    }
  }

  // Final tidy cleanup of dangling punctuation
  displayTitle = displayTitle.replace(/[\s,;:–—-]+$/g, '').replace(/\s+/g, ' ').trim();

  // Prefer clean PDF/EPUB embedded metadata title when the filename looked messy
  const metaTitle = cleanMetaTitle(book?.metaTitle);
  const filenameWasNoisy = segments.length >= 2 || /[\[\(]|isbn|anna['’]?s|z-?lib|libgen/i.test(raw);
  if (metaTitle && (filenameWasNoisy || !displayTitle)) {
    displayTitle = metaTitle;
  }

  if (!displayTitle) {
    displayTitle = raw.replace(/[-_]+/g, ' ').trim();
  }

  // Spine title stays extra crisp (drops subtitles after ':' for tidy two-line vertical spines)
  const spineTitle = displayTitle.replace(/\s*:.*$/, '').replace(/[\s,;:–—-]+$/g, '').trim() || displayTitle;

  return {
    title: spineTitle,
    displayTitle,
    fullAuthor: author,
    author: getShortAuthorLabel(author)
  };
}

async function extractPdfAuthorIfAvailable(pdfDoc, book) {
  if (!pdfDoc || !book) return '';
  try {
    const meta = await pdfDoc.getMetadata();
    const rawAuthor = meta?.info?.Author || '';
    const cleanedAuthor = cleanAuthorName(rawAuthor);
    const cleanedTitle = cleanMetaTitle(meta?.info?.Title || '');
    book.authorChecked = true;
    if (cleanedAuthor && !cleanAuthorName(book.author)) {
      book.author = cleanedAuthor;
    }
    if (cleanedTitle && !cleanMetaTitle(book.metaTitle)) {
      book.metaTitle = cleanedTitle;
    }
    return book.author || '';
  } catch (_err) {
    book.authorChecked = true;
    return book.author || '';
  }
}

function splitBookTitle(rawTitle) {
  const clean = (rawTitle || 'Untitled Volume').replace(/\.(pdf|epub)$/i, '').replace(/[_-]+/g, ' ').trim();
  const colonIdx = clean.indexOf(':');
  if (colonIdx > 1 && colonIdx < 28) {
    return {
      full: clean,
      main: clean.slice(0, colonIdx).trim(),
      sub: clean.slice(colonIdx + 1).trim()
    };
  }
  return {
    full: clean,
    main: clean,
    sub: 'Hardcover Edition'
  };
}

function setElementCoverClass(el, coverClass) {
  el.classList.remove(...VINTAGE_COVER_CLASSES);
  el.classList.add(coverClass);
}

/**
 * Checks whether a rendered PDF page 1 has real visual cover artwork/color
 * (as opposed to a plain white black-text title sheet).
 */
function detectVisualCover(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;
  if (w < 10 || h < 10) return false;

  const { data } = ctx.getImageData(0, 0, w, h);
  let colorful = 0;
  let darkBg = 0;
  let total = 0;
  const step = 4 * 12; // sample evenly across the page

  for (let i = 0; i < data.length; i += step) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = (r + g + b) / 3;
    if (sat >= 26) colorful++;
    if (lum < 195) darkBg++;
    total++;
  }

  const colorRatio = colorful / Math.max(1, total);
  const nonWhiteRatio = darkBg / Math.max(1, total);
  return colorRatio >= 0.14 || nonWhiteRatio >= 0.36;
}

async function extractPdfCoverIfAvailable(pdfDoc, book) {
  if (!pdfDoc || !book) return null;
  try {
    const page1 = await pdfDoc.getPage(1);
    const baseVp = page1.getViewport({ scale: 1 });
    const targetW = 420;
    const scale = targetW / Math.max(1, baseVp.width);
    const vp = page1.getViewport({ scale });

    const off = document.createElement('canvas');
    off.width = Math.round(vp.width);
    off.height = Math.round(vp.height);
    const ctx = off.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, off.width, off.height);

    await page1.render({ canvasContext: ctx, viewport: vp }).promise;

    const isArtCover = detectVisualCover(off);
    book.coverChecked = true;
    if (isArtCover) {
      book.coverDataUrl = off.toDataURL('image/jpeg', 0.78);
      book.coverAspect = Number((vp.width / Math.max(1, vp.height)).toFixed(4));
    } else {
      book.coverDataUrl = null;
      book.coverAspect = null;
    }
    if (!book.authorChecked) {
      await extractPdfAuthorIfAvailable(pdfDoc, book);
    }
    persistStore();
    return book.coverDataUrl;
  } catch (_err) {
    return null;
  }
}

let coverExtractBusy = false;
async function backfillMissingRackCovers(entries) {
  if (coverExtractBusy) return;
  const pending = entries.filter((b) => (!b.coverChecked || !b.authorChecked) && b.filePath);
  if (pending.length === 0) return;

  coverExtractBusy = true;
  try {
    for (const book of pending.slice(0, 6)) {
      const res = await window.folioAPI.readPdfFile(book.filePath);
      if (res.error) {
        book.coverChecked = true;
        book.authorChecked = true;
        continue;
      }
      let url = book.coverDataUrl || null;
      if (res.format === 'epub' && res.epub) {
        book.coverChecked = true;
        book.authorChecked = true;
        book.coverDataUrl = res.epub.coverDataUrl || null;
        if (res.epub.author && !book.author) book.author = cleanAuthorName(res.epub.author);
        url = book.coverDataUrl;
      } else if (res.data) {
        const loadingTask = pdfjsLib.getDocument({
          data: res.data,
          cMapUrl: 'vendor/pdfjs/cmaps/',
          cMapPacked: true
        });
        const doc = await loadingTask.promise;
        if (!book.coverChecked) {
          url = await extractPdfCoverIfAvailable(doc, book);
        }
        if (!book.authorChecked) {
          await extractPdfAuthorIfAvailable(doc, book);
        }
        await doc.destroy();
      } else {
        book.coverChecked = true;
        book.authorChecked = true;
      }

      if (libraryView.classList.contains('active')) {
        const rackEl = bookShelf.querySelector(`.rack-book[data-book-id="${CSS.escape(book.id)}"]`);
        if (rackEl) {
          const card = rackEl.querySelector('.vintage-cover');
          if (url && card && !card.classList.contains('has-real-cover')) {
            const itemRef = rackCarousel.items.find((it) => it.book?.id === book.id);
            applyRealCoverToElement(card, url, book.title, (aspect) => {
              if (aspect > 0) {
                book.coverAspect = Number(aspect.toFixed(4));
                if (itemRef) itemRef.coverAspect = aspect;
                applyRackCarouselFrame();
              }
            });
          }
          const spineInfo = getSpineTitleAndAuthor(book);
          const spineTitleEl = rackEl.querySelector('.rb-spine-title');
          if (spineTitleEl) {
            renderSpineTitleLines(spineTitleEl, spineInfo.title);
          }
          if (book.id === featuredBookId) {
            setFeaturedTitleFromBook(book);
          }
        }
      }
    }
    persistStore();
  } catch (_err) {
    // non-blocking best-effort cover/author extraction
  } finally {
    coverExtractBusy = false;
  }
}

function updateCoverFitMode(coverEl, imgEl) {
  if (!coverEl || !imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return;
  const imgAspect = imgEl.naturalWidth / imgEl.naturalHeight;
  const rect = coverEl.getBoundingClientRect();
  const w = rect.width || parseFloat(coverEl.style.width) || 0;
  const h = rect.height || parseFloat(coverEl.style.height) || 0;
  const boxAspect = w > 10 && h > 10 ? w / h : 0;
  // If cover matches the hardcover board within 8%, fill edge-to-edge; otherwise keep 100% uncropped with blurred edge fill
  const closeMatch = boxAspect > 0 && Math.abs(imgAspect - boxAspect) / boxAspect <= 0.08;
  coverEl.classList.toggle('cover-ratio-match', closeMatch);
}

function applyRealCoverToElement(coverEl, dataUrl, title, onAspect = null) {
  let img = coverEl.querySelector('img.vc-real-cover-img');
  let bg = coverEl.querySelector('img.vc-real-cover-bg');
  if (dataUrl) {
    coverEl.classList.add('has-real-cover');
    if (!bg) {
      bg = document.createElement('img');
      bg.className = 'vc-real-cover-bg';
      bg.alt = '';
      bg.setAttribute('aria-hidden', 'true');
      bg.draggable = false;
      coverEl.prepend(bg);
    }
    if (!img) {
      img = document.createElement('img');
      img.className = 'vc-real-cover-img';
      img.alt = title || 'Book cover';
      img.draggable = false;
      bg.after(img);
    }
    const handleLoaded = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const aspect = img.naturalWidth / img.naturalHeight;
      if (typeof onAspect === 'function') onAspect(aspect);
      updateCoverFitMode(coverEl, img);
    };
    img.onload = handleLoaded;
    bg.src = dataUrl;
    img.src = dataUrl;
    if (img.complete && img.naturalWidth > 0) {
      handleLoaded();
    }
  } else {
    coverEl.classList.remove('has-real-cover', 'cover-ratio-match');
    if (bg) bg.remove();
    if (img) img.remove();
  }
}

let toastTimer = null;
let openAnimTimers = [];
let activeOpenAnim = null;
let openFlightToken = 0;
let activeLaunchSession = null;
let launchingRackEl = null;
let panDrag = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2200);
}

async function persistStore() {
  await window.folioAPI.saveStore(state.store);
}

function ensureSettings() {
  if (!state.store.settings) state.store.settings = {};
  const defaults = {
    ambience: 'lamp',
    intensity: 85,
    spreadMode: 'double',
    pageTheme: 'wove',
    tableBg: 'walnut',
    fontFamily: 'original',
    fontSize: 100,
    pageTurnSound: true,
    pageTurnVolume: 65
  };
  for (const [k, v] of Object.entries(defaults)) {
    if (state.store.settings[k] === undefined || state.store.settings[k] === null) {
      state.store.settings[k] = v;
    }
  }
  // Migrate older saved theme keys cleanly to the 5 paper formats
  const migrations = { '1700s': 'antique', vintage: 'antique', cream: 'wove' };
  if (migrations[state.store.settings.pageTheme]) {
    state.store.settings.pageTheme = migrations[state.store.settings.pageTheme];
  }
  if (!PAPER_PROFILES[state.store.settings.pageTheme]) {
    state.store.settings.pageTheme = 'wove';
  }
}

// =========================================================
// PERSPECTIVE, AMBIENCE, PAPER & FONT SETTINGS
// =========================================================
function updateBookPerspective() {
  const zoomPct = Math.round(state.zoom * 100);
  const usePerspective = zoomPct <= 100;
  // Seated human-eye angled perspective at 100% (or zoomed out).
  // Zooming in even 1% (101%+) flattens the book straight and hides all bars for edge-to-edge reading.
  document.body.classList.toggle('perspective-active', usePerspective);
  document.body.classList.toggle('zoomed-immersive', !usePerspective);
  if (usePerspective) {
    document.body.classList.remove('reveal-top-bar', 'reveal-bottom-dock');
  }
}

let openGapRafId = null;
function animateRackOpenGap(targetGap, durationMs = 1000, delayMs = 150) {
  if (openGapRafId) {
    cancelAnimationFrame(openGapRafId);
    openGapRafId = null;
  }
  const startGap = rackCarousel.openGap;
  if (Math.abs(targetGap - startGap) < 0.001) return;
  const startAt = performance.now() + delayMs;
  const tick = (now) => {
    openGapRafId = null;
    if (now < startAt) {
      openGapRafId = requestAnimationFrame(tick);
      return;
    }
    const t = Math.min(1, (now - startAt) / Math.max(1, durationMs));
    // easeInOutCubic (exact match to reader.js OPEN.gap)
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    rackCarousel.openGap = startGap + (targetGap - startGap) * eased;
    applyRackCarouselFrame();
    if (t < 1) {
      openGapRafId = requestAnimationFrame(tick);
    }
  };
  openGapRafId = requestAnimationFrame(tick);
}

function clearBookOpenAnimation() {
  openFlightToken++;
  for (const t of openAnimTimers) clearTimeout(t);
  openAnimTimers = [];
  if (openGapRafId) {
    cancelAnimationFrame(openGapRafId);
    openGapRafId = null;
  }
  if (rackCarousel.openGap !== 0 || rackCarousel.openGapSel !== -1) {
    rackCarousel.openGap = 0;
    rackCarousel.openGapSel = -1;
    applyRackCarouselFrame();
  }
  if (activeOpenAnim) {
    try { activeOpenAnim.cancel(); } catch (_err) { /* ignore */ }
    activeOpenAnim = null;
  }
  activeLaunchSession = null;
  if (launchingRackEl) {
    launchingRackEl.classList.remove('is-launching');
    launchingRackEl = null;
  }
  document.body.classList.remove('book-opening', 'book-opening-from-library', 'book-stage-ready');
  bookOpenOverlay.classList.add('hidden');
  bookOpenOverlay.classList.remove('is-flying', 'is-loading', 'opening', 'settling', 'fading-out');
  openBookStage.style.perspectiveOrigin = '';
  openBookAnchor.style.width = '';
  openBookAnchor.style.height = '';
  openBookAnchor.style.transform = '';
  openBookAnchor.style.marginTop = '';
  openBook3d.style.position = '';
  openBook3d.style.left = '';
  openBook3d.style.top = '';
  openBook3d.style.removeProperty('--open-origin-x');
  openBook3d.style.removeProperty('--open-origin-y');
  openBook3d.style.removeProperty('--open-closed-dx');
}

function restoreLibraryViewAfterError() {
  clearBookOpenAnimation();
  document.body.classList.add('view-library');
  readerView.classList.remove('active');
  libraryView.classList.add('active');
}

function skipToOpenReader() {
  if (!hasActiveBook()) return;
  clearBookOpenAnimation();
  document.body.classList.remove('view-library');
  libraryView.classList.remove('active');
  readerView.classList.add('active');
}

function populateOpenCover(bookId, bookTitle, subtitleText, metaText, coverDataUrl) {
  const parts = splitBookTitle(bookTitle);
  const coverStyle = getBookCoverStyle(bookId);
  setElementCoverClass(openCoverOuter, coverStyle.coverClass);
  openCoverTitle.textContent = parts.main;
  openCoverSubtitle.textContent = subtitleText || parts.sub;
  openCoverEmblem.innerHTML = coverStyle.emblemHtml;
  openCoverMeta.textContent = metaText || '';
  applyRealCoverToElement(openCoverOuter, coverDataUrl || null, parts.full);
}

function paintBlankPaperOnCanvas(targetCanvas, pageW, pageH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  targetCanvas.width = Math.max(2, Math.round(pageW * dpr));
  targetCanvas.height = Math.max(2, Math.round(pageH * dpr));
  const ctx = targetCanvas.getContext('2d');
  const colors = getCurrentPaperColors();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
}

function computeSpreadAlignmentMetrics(isDouble, pageW, pageH) {
  const shellW = bookShell.offsetWidth;
  const shellH = bookShell.offsetHeight;
  const wrapperH = bookPerspectiveWrapper ? bookPerspectiveWrapper.offsetHeight : (shellH + 20);
  const shadowExtra = Math.max(0, wrapperH - shellH);

  const targetSlot = isDouble ? slotRight : slotLeft;
  const slotLeftInShell = bookSpread.offsetLeft + targetSlot.offsetLeft;
  const slotTopInShell = bookSpread.offsetTop + targetSlot.offsetTop;

  // Exact perspective-origin Y matching #book-perspective-wrapper's 50% 22%
  const perspY = window.innerHeight / 2 - 0.28 * wrapperH;

  // Horizontal offset inside #book-shell's flat plane so the closed cover rests dead-center at X = 50%
  const closedDx = (shellW / 2) - (slotLeftInShell + pageW / 2);

  return {
    shellW,
    shellH,
    shadowExtra,
    slotLeftInShell,
    slotTopInShell,
    perspY,
    closedDx
  };
}

function beginBookLaunchFromLibrary(book, sourceEl = null) {
  clearBookOpenAnimation();
  const token = openFlightToken;
  const isDouble = state.store.settings.spreadMode === 'double';
  const estBox = computeBookPageBox(isDouble);

  // Locate the visible front cover on the library rack if not explicitly passed
  let coverEl = sourceEl;
  let rackItem = sourceEl ? sourceEl.closest('.rack-book') : null;
  if (!coverEl && libraryView.classList.contains('active') && book?.id) {
    const found = bookShelf.querySelector(`.rack-book[data-book-id="${CSS.escape(book.id)}"]`);
    if (found) {
      rackItem = found;
      coverEl = found.classList.contains('is-selected')
        ? (found.querySelector('.vintage-cover') || found)
        : found;
    }
  }

  const rawRect = coverEl ? coverEl.getBoundingClientRect() : null;
  const hasSourceRect = Boolean(rawRect && rawRect.width > 40 && rawRect.height > 40 && libraryView.classList.contains('active'));

  const bookId = book?.id || book?.filePath || 'folio';
  const isEpub = book?.format === 'epub' || String(book?.filePath || '').toLowerCase().endsWith('.epub');
  const metaText = book?.numPages
    ? `${book.numPages} Pages${isEpub ? ' · EPUB' : ''}`
    : (isEpub ? 'EPUB Volume' : 'Hardcover Edition');
  populateOpenCover(bookId, book?.title || 'Untitled Volume', book?.author || null, metaText, book?.coverDataUrl || null);

  paintBlankPaperOnCanvas(openCoverLeftCanvas, estBox.cssW, estBox.cssH);
  paintBlankPaperOnCanvas(openCoverRightCanvas, estBox.cssW, estBox.cssH);

  // Position anchor centered on the desk for the flight phase
  const deskCenterX = window.innerWidth / 2;
  const deskCenterY = window.innerHeight / 2 - 10;
  openBookAnchor.style.setProperty('--open-page-w', `${estBox.cssW}px`);
  openBookAnchor.style.setProperty('--open-page-h', `${estBox.cssH}px`);
  openBookAnchor.style.width = `${estBox.cssW}px`;
  openBookAnchor.style.height = `${estBox.cssH}px`;
  openBookAnchor.style.marginTop = '-20px';
  openBookAnchor.style.transform = '';
  openBook3d.style.position = 'relative';
  openBook3d.style.left = '';
  openBook3d.style.top = '';
  openBook3d.style.setProperty('--open-closed-dx', '0px');
  openBookStage.style.perspectiveOrigin = '50% 22%';

  if (rackItem) {
    launchingRackEl = rackItem;
    rackItem.classList.add('is-launching');
    const selIdx = rackCarousel.items.findIndex((it) => it.el === rackItem);
    rackCarousel.openGapSel = selIdx;
    rackCarousel.openGapWidth = Math.max(220, Math.round(window.innerWidth * 0.28));
    animateRackOpenGap(1, 1000, 150);
  }

  // STAY on the exact same library screen! Reference reader.js OPEN timeline:
  // lift (0..0.42s), gap parting (0.15..1.15s), travel (0.30..1.45s), cover swing (0.45..1.45s).
  document.body.classList.add('book-opening', 'book-opening-from-library');
  document.body.classList.remove('book-stage-ready');
  libIndexPanel.classList.add('hidden');
  bookOpenOverlay.classList.remove('hidden', 'opening', 'settling', 'fading-out');
  bookOpenOverlay.classList.add('is-flying', 'is-loading');

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let flightPromise = Promise.resolve();

  if (!prefersReduced && typeof openBook3d.animate === 'function') {
    if (hasSourceRect) {
      const srcCx = rawRect.left + rawRect.width / 2;
      const srcCy = rawRect.top + rawRect.height / 2;
      const fromDx = srcCx - deskCenterX;
      const fromDy = srcCy - deskCenterY;
      const fromSx = rawRect.width / estBox.cssW;
      const fromSy = rawRect.height / estBox.cssH;
      // Lift pose (reader.js liftPose: rises slightly up & forward, tips back 7deg, scale * 1.02)
      const liftDx = fromDx * 0.92;
      const liftDy = fromDy - 26;
      const liftSx = fromSx * 1.04;
      const liftSy = fromSy * 1.04;

      activeOpenAnim = openBook3d.animate(
        [
          {
            offset: 0,
            transform: `translate3d(${fromDx.toFixed(1)}px, ${fromDy.toFixed(1)}px, 0px) scale(${fromSx.toFixed(3)}, ${fromSy.toFixed(3)}) rotateX(0deg)`
          },
          {
            offset: 0.34,
            transform: `translate3d(${liftDx.toFixed(1)}px, ${liftDy.toFixed(1)}px, 34px) scale(${liftSx.toFixed(3)}, ${liftSy.toFixed(3)}) rotateX(7deg)`
          },
          {
            offset: 1,
            transform: 'rotateX(13.5deg) translateY(-4px) scale(0.955, 0.955)'
          }
        ],
        {
          duration: 620,
          easing: 'cubic-bezier(0.32, 0.08, 0.24, 1)',
          fill: 'forwards'
        }
      );
    } else {
      activeOpenAnim = openBook3d.animate(
        [
          { opacity: 0, transform: 'rotateX(8deg) translateY(24px) scale(0.88)' },
          { opacity: 1, transform: 'rotateX(13.5deg) translateY(-4px) scale(0.955)' }
        ],
        {
          duration: 480,
          easing: 'cubic-bezier(0.32, 0.08, 0.24, 1)',
          fill: 'forwards'
        }
      );
    }

    flightPromise = activeOpenAnim.finished.catch(() => {});
  }

  activeLaunchSession = { token, estW: estBox.cssW, estH: estBox.cssH, hasSourceRect, flightPromise };
  return activeLaunchSession;
}

async function finishBookOpenReveal(session, pageW, pageH, isDouble) {
  if (!session || session.token !== openFlightToken) return;

  // Wait for the smooth lift/glide to finish before swinging open the hardcover
  await session.flightPromise;
  if (session.token !== openFlightToken) return;

  bookOpenOverlay.classList.remove('is-loading');

  // Paint exact live rendered page faces onto the inside cover & right page block
  const leftSurface = canvasLeft.parentElement;
  const rightSurface = canvasRight.parentElement;
  const hasRightPage = isDouble && !slotRight.classList.contains('hidden-slot');
  const useAsyncTypeset = isTypesetSnapshotMode(leftSurface);

  if (useAsyncTypeset) {
    const [leftSnap, rightSnap] = await Promise.all([
      captureTypesetSnapshotAsync(leftSurface, 'left', pageW, pageH),
      hasRightPage
        ? captureTypesetSnapshotAsync(rightSurface, 'right', pageW, pageH)
        : Promise.resolve(null)
    ]);
    if (session.token !== openFlightToken) return;
    const drawSnap = (targetCanvas, snap) => {
      if (!snap) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      targetCanvas.width = Math.max(2, Math.round(pageW * dpr));
      targetCanvas.height = Math.max(2, Math.round(pageH * dpr));
      const ctx = targetCanvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.drawImage(snap, 0, 0, targetCanvas.width, targetCanvas.height);
    };
    drawSnap(openCoverLeftCanvas, leftSnap);
    if (hasRightPage) {
      drawSnap(openCoverRightCanvas, rightSnap);
    } else {
      paintBlankPaperOnCanvas(openCoverRightCanvas, pageW, pageH);
    }
  } else {
    copySurfaceToCoverCanvas(openCoverLeftCanvas, leftSurface, 'left', pageW, pageH);
    if (hasRightPage) {
      copySurfaceToCoverCanvas(openCoverRightCanvas, rightSurface, 'right', pageW, pageH);
    } else {
      paintBlankPaperOnCanvas(openCoverRightCanvas, pageW, pageH);
    }
  }

  // Align #open-book-anchor directly onto live #book-shell's exact box & 3D plane!
  // Zero scale/origin mismatch between the open overlay spread and live #book-spread underneath.
  const metrics = computeSpreadAlignmentMetrics(isDouble, pageW, pageH);
  openBookStage.style.perspectiveOrigin = `50% ${metrics.perspY.toFixed(1)}px`;
  openBookAnchor.style.setProperty('--open-page-w', `${pageW}px`);
  openBookAnchor.style.setProperty('--open-page-h', `${pageH}px`);
  openBookAnchor.style.width = `${metrics.shellW}px`;
  openBookAnchor.style.height = `${metrics.shellH}px`;
  openBookAnchor.style.marginTop = `-${metrics.shadowExtra.toFixed(1)}px`;
  openBookAnchor.style.transform = '';
  openBook3d.style.position = 'absolute';
  openBook3d.style.left = `${metrics.slotLeftInShell}px`;
  openBook3d.style.top = `${metrics.slotTopInShell}px`;
  openBook3d.style.setProperty('--open-closed-dx', `${metrics.closedDx.toFixed(1)}px`);

  // Reset position for seamless open
  if (activeOpenAnim) {
    try { activeOpenAnim.cancel(); } catch (_err) { /* ignore */ }
    activeOpenAnim = null;
  }
  bookOpenOverlay.classList.remove('is-flying');
  void openBook3d.offsetWidth; // commit closed-state starting transform before swinging open

  // Wait one compositor frame so painted page textures are uploaded before rotating
  requestAnimationFrame(() => {
    if (session.token !== openFlightToken) return;
    // Literally swing the hardcover open on the same screen!
    bookOpenOverlay.classList.add('opening');

    // Warm the desk backdrop & corner lamp softly into reader mode mid-swing
    const ambienceTimer = setTimeout(() => {
      if (session.token !== openFlightToken) return;
      document.body.classList.remove('view-library');
    }, 180);
    openAnimTimers.push(ambienceTimer);

    // Quietly swap the live pixel-aligned #reader-view in BEHIND the open pages once cover is nearly flat
    const stageReadyTimer = setTimeout(() => {
      if (session.token !== openFlightToken) return;
      libraryView.classList.remove('active');
      readerView.classList.add('active');
      document.body.classList.add('book-stage-ready');
    }, 700);
    openAnimTimers.push(stageReadyTimer);

    // Once the cover completes its swing & #book-stage is 100% opaque underneath:
    // dissolve the overlay invisibly while top/bottom reader bars glide into view!
    const handoffTimer = setTimeout(() => {
      if (session.token !== openFlightToken) return;
      bookOpenOverlay.classList.add('settling', 'fading-out');
      document.body.classList.remove('book-opening', 'book-opening-from-library');

      const doneTimer = setTimeout(() => {
        if (session.token !== openFlightToken) return;
        clearBookOpenAnimation();
      }, 420);
      openAnimTimers.push(doneTimer);
    }, 1080);
    openAnimTimers.push(handoffTimer);
  });
}

function copySurfaceToCoverCanvas(targetCanvas, surfaceEl, side, pageW, pageH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  targetCanvas.width = Math.max(2, Math.round(pageW * dpr));
  targetCanvas.height = Math.max(2, Math.round(pageH * dpr));
  const snap = capturePageSnapshot(surfaceEl, side, pageW, pageH);
  const ctx = targetCanvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(snap, 0, 0, targetCanvas.width, targetCanvas.height);
}

function clampPan() {
  const z = Math.max(1, state.zoom);
  const maxX = Math.max(0, (window.innerWidth * (z - 1)) / 2);
  const maxY = Math.max(0, (window.innerHeight * (z - 1)) / 2);
  state.panX = Math.max(-maxX, Math.min(maxX, state.panX));
  state.panY = Math.max(-maxY, Math.min(maxY, state.panY));
}

function applySceneTransform(smooth = false) {
  clampPan();
  document.body.classList.toggle('zoom-smooth', smooth);
  const root = document.documentElement.style;
  root.setProperty('--scene-zoom', state.zoom.toFixed(3));
  root.setProperty('--desk-zoom', Math.max(1, state.zoom).toFixed(3));
  root.setProperty('--scene-pan-x', `${Math.round(state.panX)}px`);
  root.setProperty('--scene-pan-y', `${Math.round(state.panY)}px`);
}

function getNeededDprForZoom(zoomVal) {
  const baseDpr = Math.max(1, window.devicePixelRatio || 1);
  return Math.max(1.85, Math.min(3.5, baseDpr * Math.max(1.1, zoomVal * 1.15)));
}

function getFlipSnapshotDpr(pageW = 0, pageH = 0) {
  const target = getNeededDprForZoom(state.zoom);
  const maxSafe = pageW > 0 && pageH > 0
    ? Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, pageW * pageH * 2))
    : 2.5;
  return Math.max(1.5, Math.min(2.5, target, maxSafe));
}

function scheduleSharpReRender() {
  if (!state.pdfDoc || !readerView.classList.contains('active')) return;
  if (document.body.classList.contains('custom-font-active')) return;
  clearTimeout(state.zoomRenderTimer);
  state.zoomRenderTimer = setTimeout(async () => {
    const leftCached = state.rawPageCache.left;
    if (!leftCached) return;
    const needed = getNeededDprForZoom(state.zoom);
    const maxSafeLeft = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, leftCached.cssW * leftCached.cssH));
    const targetDpr = Math.min(needed, maxSafeLeft);
    // Only upgrade silently if backing resolution is meaningfully below target
    if (leftCached.dpr >= targetDpr - 0.12) return;

    const token = ++state.renderToken;
    cancelActiveRenderTasks();
    const isDouble = state.store.settings.spreadMode === 'double';
    const [leftNum, rightNum] = getSpreadPages();

    const [leftData, rightData] = await Promise.all([
      preparePageOffscreen(leftNum, state.zoom, isDouble),
      isDouble ? preparePageOffscreen(rightNum, state.zoom, isDouble) : Promise.resolve({ empty: true })
    ]);

    if (token !== state.renderToken || leftData?.cancelled || rightData?.cancelled) return;
    if (state.isFlipping || state.dragTurn) return;

    // Silent pixel-only swap (CSS size & scene transform never move — ZERO flash/jump!)
    if (!leftData.empty) {
      state.rawPageCache.left = {
        pageNum: leftData.pageNum,
        cssW: leftData.cssW,
        cssH: leftData.cssH,
        dpr: leftData.dpr,
        canvas: leftData.rawOff
      };
      compositePaperOntoCanvas(canvasLeft, leftData.rawOff, leftData.cssW, leftData.cssH, leftData.dpr, 'left');
    }
    if (isDouble && !rightData.empty) {
      state.rawPageCache.right = {
        pageNum: rightData.pageNum,
        cssW: rightData.cssW,
        cssH: rightData.cssH,
        dpr: rightData.dpr,
        canvas: rightData.rawOff
      };
      compositePaperOntoCanvas(canvasRight, rightData.rawOff, rightData.cssW, rightData.cssH, rightData.dpr, 'right');
    }
  }, 180);
}

function setZoom(nextZoom, showNotice = false, smooth = true) {
  const wasTilted = document.body.classList.contains('perspective-active');
  const clamped = Math.min(2.2, Math.max(0.6, Number(nextZoom.toFixed(2))));
  state.zoom = clamped;
  if (clamped <= 1.0) {
    state.panX = 0;
    state.panY = 0;
  }
  zoomInput.value = String(Math.round(state.zoom * 100));
  updateBookPerspective();
  // Instant seamless GPU zoom for the WHOLE interface (desk + lamp + book together, 0ms gap!)
  applySceneTransform(smooth);
  const isTiltedNow = document.body.classList.contains('perspective-active');

  if (showNotice && wasTilted !== isTiltedNow) {
    showToast(isTiltedNow ? 'Table perspective view' : 'Straight reading view');
  }

  // Silently upgrade canvas backing sharpness after zoom settles (zero gap, crystal-clear text at 220%!)
  scheduleSharpReRender();
}

function applyAmbience(mode) {
  const valid = ['lamp', 'study', 'fire', 'sunlight'].includes(mode) ? mode : 'lamp';
  state.store.settings.ambience = valid;
  document.body.classList.remove('ambience-lamp', 'ambience-study', 'ambience-fire', 'ambience-sunlight');
  document.body.classList.add(`ambience-${valid}`);

  document.querySelectorAll('[data-ambience]').forEach((el) => {
    el.classList.toggle('active', el.dataset.ambience === valid);
  });
  if (libAmbLabel) {
    const shortLabels = { lamp: 'Candle', study: 'Study Lamp', fire: 'Firewood', sunlight: 'Sunlight' };
    libAmbLabel.textContent = shortLabels[valid];
  }
  if (typeof window.syncRacksAmbienceLabel === 'function') {
    window.syncRacksAmbienceLabel(valid);
  }
  recompositeVisiblePages();
  persistStore();
}

function cycleAmbience() {
  const order = ['lamp', 'study', 'fire', 'sunlight'];
  const idx = order.indexOf(state.store.settings.ambience);
  const nextAmb = order[(idx + 1) % order.length];
  applyAmbience(nextAmb);
  const labels = {
    lamp: 'Candle Lamp',
    study: 'Modern Study Lamp',
    fire: 'Firewood Hearth',
    sunlight: '11 AM Morning Sunlight'
  };
  showToast(labels[nextAmb]);
}

function applyLightIntensity(val) {
  state.store.settings.intensity = Number(val);
  document.documentElement.style.setProperty('--light-intensity', (Number(val) / 100).toFixed(2));
  intensitySlider.value = String(val);
  recompositeVisiblePages();
  persistStore();
}

function applyTableBg(tableKey) {
  const allowed = ['walnut', 'mahogany', 'baize', 'oak', 'slate', 'leather'];
  const valid = allowed.includes(tableKey) ? tableKey : 'walnut';
  state.store.settings.tableBg = valid;
  document.body.dataset.table = valid;
  document.querySelectorAll('[data-table]').forEach((el) => {
    el.classList.toggle('active', el.dataset.table === valid);
  });
  persistStore();
}

// =========================================================
// STOCK PAPER PAGE-TURN SOUND (Local MP3 Pool — 100% offline, works on file://)
// =========================================================
const pageTurnAudioPool = [];
const PAGE_TURN_POOL_SIZE = 3;
let pageTurnPoolIdx = 0;

function getNextPageTurnAudio() {
  if (pageTurnAudioPool.length < PAGE_TURN_POOL_SIZE) {
    const src = pageTurnAudioEl ? pageTurnAudioEl.getAttribute('src') : 'audio/page-turn.mp3';
    while (pageTurnAudioPool.length < PAGE_TURN_POOL_SIZE) {
      const a = new Audio(src || 'audio/page-turn.mp3');
      a.preload = 'auto';
      pageTurnAudioPool.push(a);
    }
  }
  const el = pageTurnAudioPool[pageTurnPoolIdx];
  pageTurnPoolIdx = (pageTurnPoolIdx + 1) % pageTurnAudioPool.length;
  return el;
}

function playPageTurnSound({ direction = 'next', soft = false } = {}) {
  try {
    if (!state.store.settings.pageTurnSound) return;
    const vol = Math.max(0.05, Math.min(1, (Number(state.store.settings.pageTurnVolume) || 65) / 100));
    const audio = getNextPageTurnAudio();
    audio.pause();
    audio.currentTime = 0;
    audio.volume = Math.max(0, Math.min(1, vol * (soft ? 0.4 : 1.0)));
    // Slight natural pitch variation forward vs backward
    audio.playbackRate = direction === 'prev' ? 1.05 : (0.97 + Math.random() * 0.06);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => console.warn('Page turn sound blocked:', err));
    }
  } catch (err) {
    console.warn('Page turn sound error:', err);
  }
}

function applyPageSoundSettings(enabled, volumePct) {
  const on = Boolean(enabled);
  const vol = Math.max(10, Math.min(100, Math.round(Number(volumePct) || 65)));
  state.store.settings.pageTurnSound = on;
  state.store.settings.pageTurnVolume = vol;
  if (pageSoundToggle) pageSoundToggle.checked = on;
  if (pageSoundVolumeSlider) pageSoundVolumeSlider.value = String(vol);
  if (pageSoundVolumeLabel) pageSoundVolumeLabel.textContent = `${vol}%`;
  if (pageSoundVolumeRow) pageSoundVolumeRow.classList.toggle('hidden', !on);
  persistStore();
}

function applyPageTheme(theme) {
  const migrations = { '1700s': 'antique', vintage: 'antique', cream: 'wove' };
  const mapped = migrations[theme] || theme;
  const valid = PAPER_PROFILES[mapped] ? mapped : 'wove';
  state.store.settings.pageTheme = valid;
  document.body.dataset.paper = valid;
  document.querySelectorAll('[data-paper]').forEach((el) => {
    el.classList.toggle('active', el.dataset.paper === valid);
  });
  recompositeVisiblePages();
  persistStore();
}

function applyFontFamily(fontKey) {
  const allowed = ['original', 'caslon', 'baskerville', 'garamond', 'georgia', 'letterpress', 'sans'];
  const valid = allowed.includes(fontKey) ? fontKey : 'original';
  state.store.settings.fontFamily = valid;
  document.body.dataset.font = valid;
  const isCustom = valid !== 'original';
  const isEpub = state.bookFormat === 'epub';
  document.body.classList.toggle('custom-font-active', isCustom);

  fontSelect.value = valid;
  fontSizeRow.classList.toggle('hidden', !isCustom && !isEpub);
  fontNote.classList.toggle('hidden', !isCustom || isEpub);

  persistStore();
  if (state.bookFormat === 'epub' && state.epubDoc) {
    const ratio = state.currentPage / Math.max(1, getTotalPages());
    const box = computeBookPageBox(state.store.settings.spreadMode === 'double');
    const count = paginateEpubDoc(state.epubDoc, box.cssW, box.cssH);
    state.currentPage = Math.max(1, Math.min(count, Math.round(ratio * count)));
    pageTotalLabel.textContent = `/ ${count}`;
    renderCurrentSpread();
  } else if (state.pdfDoc) {
    renderCurrentSpread();
  }
}

function applyFontSize(pct) {
  const clamped = Math.min(135, Math.max(80, Number(pct) || 100));
  state.store.settings.fontSize = clamped;
  document.documentElement.style.setProperty('--font-scale', (clamped / 100).toFixed(2));
  fontSizeSlider.value = String(clamped);
  fontSizeLabel.textContent = `${clamped}%`;
  persistStore();
  if (state.bookFormat === 'epub' && state.epubDoc) {
    const ratio = state.currentPage / Math.max(1, getTotalPages());
    const box = computeBookPageBox(state.store.settings.spreadMode === 'double');
    const count = paginateEpubDoc(state.epubDoc, box.cssW, box.cssH);
    state.currentPage = Math.max(1, Math.min(count, Math.round(ratio * count)));
    pageTotalLabel.textContent = `/ ${count}`;
    renderCurrentSpread();
  }
}

function applySpreadMode(mode) {
  cancelFlipAnimation();
  state.store.settings.spreadMode = mode;
  document.body.dataset.spread = mode;
  persistStore();
  if (state.bookFormat === 'epub' && state.epubDoc) {
    const box = computeBookPageBox(mode === 'double');
    const count = paginateEpubDoc(state.epubDoc, box.cssW, box.cssH);
    state.currentPage = Math.min(state.currentPage, count);
    pageTotalLabel.textContent = `/ ${count}`;
    renderCurrentSpread();
  } else if (state.pdfDoc) {
    renderCurrentSpread();
  }
}

function setActiveTool(tool) {
  state.activeTool = tool;
  document.body.classList.toggle('tool-eraser', tool === 'eraser');
  document.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
}

// =========================================================
// LIBRARY RENDERING & BOOK OPENING
// =========================================================
function getSortedLibraryEntries() {
  let entries = Object.values(state.store.books);
  const floorFilter = window.folioActiveFloorFilter;
  if (floorFilter && Array.isArray(floorFilter.bookIds)) {
    const allowed = new Set(floorFilter.bookIds);
    entries = entries.filter((b) => allowed.has(b.id));
    if (librarySortMode !== 'title') {
      entries.sort((a, b) => floorFilter.bookIds.indexOf(a.id) - floorFilter.bookIds.indexOf(b.id));
    }
  }
  if (libraryFilterQuery) {
    entries = entries.filter((b) => (b.title || '').toLowerCase().includes(libraryFilterQuery));
  }
  if (librarySortMode === 'title') {
    entries.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  } else if (!floorFilter) {
    entries.sort((a, b) => (b.lastOpened || 0) - (a.lastOpened || 0));
  }
  return entries;
}

function selectRackBook(bookId, _scrollIntoView = true) {
  if (!bookId) return;
  featuredBookId = bookId;
  const book = state.store.books[bookId];
  if (book) {
    setFeaturedTitleFromBook(book);
  }

  const idx = rackCarousel.items.findIndex((it) => it.book?.id === bookId);
  if (idx >= 0) {
    clearTimeout(rackCarousel.wheelTimer);
    setRackTargetU(idx, false);
  }
  renderLibraryIndexPanel();
}

function renderLibraryIndexPanel() {
  if (!libPanelList) return;
  const query = (libPanelSearchInput?.value || '').trim().toLowerCase();
  const allBooks = Object.values(state.store.books);
  let entries = allBooks.slice();

  if (librarySortMode === 'title') {
    entries.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  } else {
    entries.sort((a, b) => (b.lastOpened || 0) - (a.lastOpened || 0));
  }

  if (query) {
    entries = entries.filter((b) => (b.title || '').toLowerCase().includes(query));
  }

  libPanelCount.textContent = query
    ? `${entries.length} of ${allBooks.length} volumes`
    : `${allBooks.length} ${allBooks.length === 1 ? 'volume' : 'volumes'}`;

  libPanelList.innerHTML = '';

  if (entries.length === 0) {
    libPanelList.innerHTML = `<div class="lib-panel-empty">${
      allBooks.length === 0 ? 'No books uploaded yet. Click + to add a PDF.' : 'No books match your search.'
    }</div>`;
    return;
  }

  for (const book of entries) {
    const parts = splitBookTitle(book.title);
    const style = getBookCoverStyle(book.id);
    const progressText = book.numPages
      ? `Page ${book.lastPage || 1} of ${book.numPages}`
      : 'Ready to read';

    const row = document.createElement('button');
    row.className = `lib-panel-item${book.id === featuredBookId ? ' active' : ''}`;
    row.innerHTML = `
      <span class="lib-panel-swatch ${style.coverClass}"></span>
      <span class="lib-panel-text">
        <span class="lib-panel-title"></span>
        <span class="lib-panel-meta">${progressText}</span>
      </span>
    `;
    row.querySelector('.lib-panel-title').textContent = getSpineTitleAndAuthor(book).displayTitle;

    row.addEventListener('click', () => {
      if (featuredBookId !== book.id) {
        selectRackBook(book.id, true);
      } else {
        libIndexPanel.classList.add('hidden');
        openStoredBook(book);
      }
    });

    row.addEventListener('dblclick', () => {
      libIndexPanel.classList.add('hidden');
      openStoredBook(book);
    });

    libPanelList.appendChild(row);
  }
}

async function openStoredBook(book, sourceEl = null) {
  if (!book) {
    await openPdfViaDialog();
    return;
  }
  // Launch the book cover IMMEDIATELY on click (before async file/PDF/EPUB loading!)
  const launchSession = beginBookLaunchFromLibrary(book, sourceEl);
  const res = await window.folioAPI.readPdfFile(book.filePath);
  if (launchSession.token !== openFlightToken) return;
  if (res.error) {
    restoreLibraryViewAfterError();
    showToast(res.error);
    return;
  }
  if (res.format === 'epub' && res.epub) {
    await openEpubDocument(res.filePath, res.fileName, res.epub, launchSession);
  } else {
    await openPdfBuffer(res.filePath, res.fileName, res.data, launchSession);
  }
}

function renderLibrary() {
  clearTimeout(rackCarousel.wheelTimer);
  if (openGapRafId) {
    cancelAnimationFrame(openGapRafId);
    openGapRafId = null;
  }
  rackCarousel.openGap = 0;
  rackCarousel.openGapSel = -1;
  if (rackCarousel.rafId) {
    cancelAnimationFrame(rackCarousel.rafId);
    rackCarousel.rafId = null;
  }
  rackCarousel.dragging = false;
  rackCarousel.gliding = false;
  rackCarousel.pv.v = 0;
  rackCarousel.items = [];
  bookShelf.innerHTML = '';
  bookShelf.style.transform = '';
  const entries = getSortedLibraryEntries();

  if (entries.length === 0) {
    featuredBookId = null;
    heroBookTitle.textContent = libraryFilterQuery ? 'No matching volumes' : 'Folio Desk';
    if (heroBookAuthor) heroBookAuthor.textContent = '';
    if (heroBookAuthorRow) heroBookAuthorRow.classList.add('is-empty');
    rackHint.textContent = 'Click the volume or drop any PDF onto the desk to begin';

    const coverW = getRackCoverWidth();
    const emptyBook = document.createElement('div');
    emptyBook.className = 'rack-book is-selected';
    emptyBook.style.setProperty('--rb-cover-w', `${coverW}px`);
    emptyBook.style.transform = 'translate3d(0px, 0px, 59px) rotateY(0deg)';
    emptyBook.innerHTML = `
      <div class="rb-box">
        <div class="rb-box-shadow"></div>
        <div class="rb-front">
          <div class="vintage-cover cover-taupe">
            <div class="vc-spine-groove"></div>
            <div class="vc-frame">
              <div class="vc-title-block">
                <div class="vc-title">Folio Desk</div>
                <div class="vc-subtitle">Private Vintage Library</div>
              </div>
              <div class="vc-emblem">${VINTAGE_EMBLEMS[0]}</div>
              <div class="vc-meta">Click to Open a PDF</div>
            </div>
            <div class="vc-linen-overlay"></div>
            <div class="vc-sheen"></div>
          </div>
        </div>
      </div>
    `;
    emptyBook.addEventListener('click', openPdfViaDialog);
    bookShelf.appendChild(emptyBook);
    return;
  }

  rackHint.textContent = 'Scroll sideways to turn books in 3D · click the front cover to open · drop any PDF or EPUB';

  // Default featured front-facing book to the last opened (or currently selected) book
  if (!featuredBookId || !entries.some((b) => b.id === featuredBookId)) {
    featuredBookId = entries[0].id;
  }

  const featuredIdx = Math.max(0, entries.findIndex((b) => b.id === featuredBookId));
  const featuredBook = entries[featuredIdx] || entries[0];
  setFeaturedTitleFromBook(featuredBook);

  const coverW = getRackCoverWidth();
  let prevSpineClass = '';
  let prevCoverClass = '';

  entries.forEach((book, idx) => {
    const parts = splitBookTitle(book.title);
    const style = getBookCoverStyle(book.id);
    // Avoid placing identical spine styles or binding colors immediately side by side
    let spineClass = style.spineClass;
    let coverClass = style.coverClass;
    if (spineClass === prevSpineClass) {
      spineClass = VINTAGE_SPINE_CLASSES[(VINTAGE_SPINE_CLASSES.indexOf(spineClass) + 1) % VINTAGE_SPINE_CLASSES.length];
    }
    if (coverClass === prevCoverClass) {
      coverClass = VINTAGE_COVER_CLASSES[(VINTAGE_COVER_CLASSES.indexOf(coverClass) + 1) % VINTAGE_COVER_CLASSES.length];
    }
    prevSpineClass = spineClass;
    prevCoverClass = coverClass;
    const spineW = Math.max(46, Math.min(68, Math.round(44 + (book.numPages || 150) * 0.035)));
    const progressText = book.numPages
      ? `Page ${book.lastPage || 1} of ${book.numPages}`
      : 'Ready to read';

    const item = document.createElement('div');
    item.className = `rack-book ${coverClass}`;
    item.dataset.bookId = book.id;
    item.style.setProperty('--rb-spine-w', `${spineW}px`);
    item.style.setProperty('--rb-cover-w', `${coverW}px`);
    const cleanTipTitle = getSpineTitleAndAuthor(book).displayTitle;
    item.title = idx === featuredIdx ? `Click to open "${cleanTipTitle}"` : `Click to turn "${cleanTipTitle}" to cover`;

    item.innerHTML = `
      <div class="rb-box">
        <div class="rb-box-shadow"></div>
        <div class="rb-spine ${spineClass} ${coverClass}">
          <div class="rb-spine-ornament" aria-hidden="true"></div>
          <div class="rb-spine-band"></div>
          <div class="rb-spine-title"></div>
          <div class="rb-spine-author"></div>
          <div class="rb-spine-emblem">${style.emblemHtml}</div>
          <div class="rb-spine-band"></div>
          <div class="vc-linen-overlay"></div>
        </div>
        <div class="rb-front">
          <button class="book-remove-btn" title="Remove from rack">&times;</button>
          <div class="vintage-cover ${coverClass}${window.folioActiveFloorFilter?.catName && /military|history/i.test(window.folioActiveFloorFilter.catName) ? ' design-campaign' : (window.folioActiveFloorFilter?.catName && /literature|personal/i.test(window.folioActiveFloorFilter.catName) ? ' design-clothbound' : '')}">
            <div class="vc-spine-groove"></div>
            <div class="vc-frame">
              <div class="vc-title-block">
                <div class="vc-title"></div>
                <div class="vc-subtitle"></div>
              </div>
              <div class="vc-emblem">${style.emblemHtml}</div>
              <div class="vc-meta">${progressText}</div>
            </div>
            <div class="vc-linen-overlay"></div>
            <div class="vc-sheen"></div>
          </div>
          <span class="rb-open-pill">Click to open</span>
        </div>
        <div class="rb-pages-edge"></div>
        <div class="rb-pages-top"></div>
      </div>
    `;

    const box = item.querySelector('.rb-box');
    const spineInfo = getSpineTitleAndAuthor(book);
    renderSpineTitleLines(item.querySelector('.rb-spine-title'), spineInfo.title);
    const spineAuthorEl = item.querySelector('.rb-spine-author');
    if (spineAuthorEl) {
      spineAuthorEl.textContent = spineInfo.author || book.author || '';
      spineAuthorEl.style.display = spineAuthorEl.textContent ? 'block' : 'none';
    }
    item.querySelector('.vc-title').textContent = parts.main;
    item.querySelector('.vc-subtitle').textContent = parts.sub;
    const f0 = shelfSmoothstep01(1 - Math.abs(idx - featuredIdx));
    const itemRef = {
      el: item,
      box,
      book,
      spineW,
      coverAspect: book.coverAspect || 0,
      yaw: (Math.PI / 2) * (1 - f0),
      yawV: { v: 0 }
    };

    bookShelf.appendChild(item);
    rackCarousel.items.push(itemRef);

    if (book.coverDataUrl) {
      applyRealCoverToElement(item.querySelector('.vintage-cover'), book.coverDataUrl, parts.full, (aspect) => {
        if (aspect > 0 && Math.abs((itemRef.coverAspect || 0) - aspect) > 0.01) {
          itemRef.coverAspect = aspect;
          if (!book.coverAspect) {
            book.coverAspect = Number(aspect.toFixed(4));
          }
          applyRackCarouselFrame();
        }
      });
    }

    item.querySelector('.book-remove-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      delete state.store.books[book.id];
      if (featuredBookId === book.id) featuredBookId = null;
      persistStore();
      renderLibrary();
    });

    // Two-step tactile flow matching reference shelf.js:
    // - Clicking a vertical spine glides it forward and turns it face-out.
    // - Clicking the front-facing cover opens it right on the same screen!
    item.addEventListener('click', () => {
      if (Math.abs(idx - rackCarousel.p) > 0.28) {
        clearTimeout(rackCarousel.wheelTimer);
        setRackTargetU(idx, false);
      } else {
        openStoredBook(book, item.querySelector('.vintage-cover') || item);
      }
    });
  });

  // Immediately seat the shelf onto the featured book with zero initial jump
  rackCarousel.p = featuredIdx;
  rackCarousel.pTarget = featuredIdx;
  rackCarousel.pv.v = 0;
  layoutRackShelf(coverW, featuredIdx);

  // Silently check existing uploaded PDFs for real cover artwork on page 1
  renderLibraryIndexPanel();
  backfillMissingRackCovers(entries);
}

async function openPdfViaDialog() {
  const res = await window.folioAPI.openPdfDialog();
  if (!res) return;
  if (res.error) {
    showToast(res.error);
    return;
  }
  if (res.format === 'epub' && res.epub) {
    await openEpubDocument(res.filePath, res.fileName, res.epub);
  } else {
    await openPdfBuffer(res.filePath, res.fileName, res.data);
  }
}

async function openEpubDocument(filePath, fileName, epubData, existingLaunch = null) {
  let session = existingLaunch && existingLaunch.token === openFlightToken ? existingLaunch : null;
  try {
    state.bookFormat = 'epub';
    state.pdfDoc = null;
    state.epubDoc = epubData;
    document.body.classList.add('format-epub');
    fontSizeRow.classList.remove('hidden');
    fontNote.classList.add('hidden');

    const bookId = filePath || fileName;
    const isDoubleInit = state.store.settings.spreadMode === 'double';
    const box = computeBookPageBox(isDoubleInit);
    const totalPages = paginateEpubDoc(epubData, box.cssW, box.cssH);

    if (!state.store.books[bookId]) {
      state.store.books[bookId] = {
        id: bookId,
        filePath,
        format: 'epub',
        title: epubData.title || fileName,
        author: epubData.author || '',
        coverChecked: true,
        coverDataUrl: epubData.coverDataUrl || null,
        numPages: totalPages,
        lastPage: 1,
        bookmarks: [],
        annotations: {}
      };
    }

    const book = state.store.books[bookId];
    book.format = 'epub';
    book.title = epubData.title || book.title || fileName;
    if (epubData.author) book.author = epubData.author;
    if (typeof window.folioRegisterUploadedBookToFloor === 'function' && !String(bookId).startsWith('demo://')) {
      window.folioRegisterUploadedBookToFloor(bookId, book);
    }
    if (epubData.coverDataUrl) {
      book.coverDataUrl = epubData.coverDataUrl;
      book.coverChecked = true;
    }
    book.numPages = totalPages;
    book.lastOpened = Date.now();

    state.currentBookId = bookId;
    state.currentPage = Math.min(Math.max(1, book.lastPage || 1), totalPages);
    state.undoStack = [];
    state.zoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    zoomInput.value = '100';
    updateBookPerspective();
    applySceneTransform(false);

    const displayInfo = getSpineTitleAndAuthor(book);
    bookTitlePill.textContent = displayInfo.displayTitle;
    pageTotalLabel.textContent = `/ ${totalPages}`;

    if (!session) {
      session = beginBookLaunchFromLibrary(book, null);
    }
    populateOpenCover(bookId, book.title, book.author || null, `${totalPages} Pages · EPUB`, book.coverDataUrl || null);

    await persistStore();
    await loadTableOfContents();
    renderBookmarksList();
    await renderCurrentSpread();
    if (session.token !== openFlightToken) return;

    const layoutDouble = state.store.settings.spreadMode === 'double';
    await finishBookOpenReveal(session, box.cssW, box.cssH, layoutDouble);
  } catch (err) {
    restoreLibraryViewAfterError();
    console.error(err);
    showToast('Could not open EPUB file.');
  }
}

async function openPdfBuffer(filePath, fileName, uint8Data, existingLaunch = null) {
  let session = existingLaunch && existingLaunch.token === openFlightToken ? existingLaunch : null;
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: uint8Data,
      cMapUrl: 'vendor/pdfjs/cmaps/',
      cMapPacked: true
    });
    const pdfDoc = await loadingTask.promise;
    if (session && session.token !== openFlightToken) return;

    const bookId = filePath || fileName;
    if (!state.store.books[bookId]) {
      state.store.books[bookId] = {
        id: bookId,
        filePath,
        title: fileName,
        numPages: pdfDoc.numPages,
        lastPage: 1,
        bookmarks: [],
        annotations: {}
      };
    }

    const book = state.store.books[bookId];
    book.numPages = pdfDoc.numPages;
    book.lastOpened = Date.now();
    if (typeof window.folioRegisterUploadedBookToFloor === 'function') {
      window.folioRegisterUploadedBookToFloor(bookId, book);
    }

    state.bookFormat = 'pdf';
    state.epubDoc = null;
    state.pdfDoc = pdfDoc;
    document.body.classList.remove('format-epub');
    const isCustomFont = state.store.settings.fontFamily !== 'original';
    fontSizeRow.classList.toggle('hidden', !isCustomFont);
    fontNote.classList.toggle('hidden', !isCustomFont);
    state.currentBookId = bookId;
    state.currentPage = Math.min(Math.max(1, book.lastPage || 1), pdfDoc.numPages);
    state.undoStack = [];
    // Open PDF at 100% seated table perspective
    state.zoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    zoomInput.value = '100';
    updateBookPerspective();
    applySceneTransform(false);

    const displayInfo = getSpineTitleAndAuthor(book);
    bookTitlePill.textContent = displayInfo.displayTitle;
    pageTotalLabel.textContent = `/ ${pdfDoc.numPages}`;

    // If opened directly (e.g. + upload or drag-and-drop), start smooth emerge animation
    if (!session) {
      session = beginBookLaunchFromLibrary(book, null);
    }

    // Update cover meta & extract page-1 artwork cover + PDF author if not yet cached
    if (!book.coverChecked) {
      await extractPdfCoverIfAvailable(pdfDoc, book);
      if (session.token !== openFlightToken) return;
    }
    if (!book.authorChecked) {
      await extractPdfAuthorIfAvailable(pdfDoc, book);
      if (session.token !== openFlightToken) return;
    }
    populateOpenCover(bookId, book.title, book.author || null, `${pdfDoc.numPages} Pages`, book.coverDataUrl || null);

    await persistStore();
    await loadTableOfContents();
    renderBookmarksList();
    await renderCurrentSpread();
    if (session.token !== openFlightToken) return;

    const leftSurface = canvasLeft.parentElement;
    const pageW = Math.round(parseFloat(leftSurface.style.width) || session.estW);
    const pageH = Math.round(parseFloat(leftSurface.style.height) || session.estH);
    const layoutDouble = state.store.settings.spreadMode === 'double';

    await finishBookOpenReveal(session, pageW, pageH, layoutDouble);
  } catch (err) {
    restoreLibraryViewAfterError();
    console.error(err);
    showToast('Could not open PDF file.');
  }
}

// =========================================================
// CUSTOM FONT TYPESET REFLOW RENDERER
// =========================================================
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildTypesetHtml(textContent) {
  const items = (textContent?.items || []).filter((it) => typeof it.str === 'string');
  if (items.length === 0) return '';

  const heights = items
    .filter((it) => it.str.trim().length > 0 && Array.isArray(it.transform))
    .map((it) => Math.abs(it.transform[3] || it.height || 0))
    .filter((h) => h > 0)
    .sort((a, b) => a - b);

  const bodyHeight = heights.length > 0 ? heights[Math.floor(heights.length * 0.5)] : 12;

  const lines = [];
  let currentLine = null;

  for (const item of items) {
    const text = item.str;
    const x = item.transform ? item.transform[4] : 0;
    const y = item.transform ? item.transform[5] : 0;
    const h = Math.abs((item.transform && item.transform[3]) || item.height || bodyHeight);

    if (!currentLine) {
      currentLine = { y, xEnd: x + (item.width || 0), h, text };
      continue;
    }

    const dy = Math.abs(y - currentLine.y);
    if (dy <= Math.max(2.5, bodyHeight * 0.35)) {
      const gap = x - currentLine.xEnd;
      const needsSpace = gap > h * 0.14 && !currentLine.text.endsWith(' ') && !text.startsWith(' ');
      currentLine.text += (needsSpace ? ' ' : '') + text;
      currentLine.xEnd = Math.max(currentLine.xEnd, x + (item.width || 0));
      currentLine.h = Math.max(currentLine.h, h);
      if (item.hasEOL) {
        lines.push(currentLine);
        currentLine = null;
      }
    } else {
      lines.push(currentLine);
      currentLine = { y, xEnd: x + (item.width || 0), h, text };
    }
  }
  if (currentLine) lines.push(currentLine);

  const cleaned = lines
    .map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.text.length > 0);

  if (cleaned.length === 0) return '';

  const blocks = [];
  let para = null;

  for (let i = 0; i < cleaned.length; i++) {
    const line = cleaned[i];
    const ratio = line.h / Math.max(1, bodyHeight);
    const isHeading = ratio >= 1.2 && line.text.length < 140;

    if (isHeading) {
      if (para) {
        blocks.push(para);
        para = null;
      }
      const tag = ratio >= 1.65 ? 'h1' : ratio >= 1.38 ? 'h2' : 'h3';
      blocks.push({ tag, text: line.text });
      continue;
    }

    const prev = cleaned[i - 1];
    const lineGap = prev ? Math.abs(prev.y - line.y) : 0;
    const isNewPara = !para || lineGap > bodyHeight * 1.72;

    if (isNewPara) {
      if (para) blocks.push(para);
      para = { tag: 'p', text: line.text };
    } else {
      if (para.text.endsWith('-') && /^[a-z]/.test(line.text)) {
        para.text = para.text.slice(0, -1) + line.text;
      } else {
        para.text += ` ${line.text}`;
      }
    }
  }
  if (para) blocks.push(para);

  return blocks
    .map((b) => `<${b.tag}>${escapeHtml(b.text)}</${b.tag}>`)
    .join('\n');
}

// =========================================================
// REAL-TIME CURVED FOLDING PAGE-TURN ENGINE (CANVAS 2D)
// =========================================================
function getCurrentPaperColors() {
  const isSun = document.body.classList.contains('ambience-sunlight');
  const paperKey = state.store.settings.pageTheme || 'wove';
  const profile = PAPER_PROFILES[paperKey] || PAPER_PROFILES.wove;
  const palette = isSun ? profile.sunlight : profile.lamp;
  return {
    key: paperKey,
    bg: palette.bg,
    ink: palette.ink,
    filter: profile.filter
  };
}

function paintPageOverlays(ctx, w, h, side) {
  const paper = state.store.settings.pageTheme || 'wove';
  const isSun = document.body.classList.contains('ambience-sunlight');
  const isDouble = state.store.settings.spreadMode === 'double';
  const intensity = (state.store.settings.intensity ?? 85) / 100;
  const curveAlpha = { original: 0.25, bible: 0.48, wove: 0.72, laid: 0.85, newsprint: 0.82, antique: 1.0 }[paper] ?? 0.72;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';

  // 1. Soft hardcover arch curvature shading (single source of truth)
  ctx.globalAlpha = curveAlpha;
  const cx = side === 'right' ? w * 0.58 : w * 0.52;
  const rg = ctx.createRadialGradient(cx, h * 0.24, w * 0.04, cx, h * 0.24, w * 0.62);
  rg.addColorStop(0, 'rgba(255, 250, 238, 0.26)');
  rg.addColorStop(1, 'rgba(255, 250, 238, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, w, h);

  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, 'rgba(255, 248, 232, 0.12)');
  vg.addColorStop(0.28, 'rgba(255, 248, 232, 0)');
  vg.addColorStop(1, 'rgba(84, 58, 28, 0.08)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // 2. Subtle ambience light cast onto page
  const isFire = document.body.classList.contains('ambience-fire');
  const isStudy = document.body.classList.contains('ambience-study');
  ctx.globalAlpha = paper === 'original' ? 0.18 : 1;
  if (!isSun) {
    if (side === 'left') {
      const lg = ctx.createLinearGradient(0, 0, w, h * 0.55);
      lg.addColorStop(0, isFire ? 'rgba(24, 9, 3, 0.14)' : isStudy ? 'rgba(18, 15, 10, 0.06)' : 'rgba(16, 10, 4, 0.10)');
      lg.addColorStop(0.68, isFire ? 'rgba(255, 134, 42, 0.05)' : isStudy ? 'rgba(255, 224, 132, 0.05)' : 'rgba(255, 198, 110, 0.03)');
      lg.addColorStop(1, isFire ? 'rgba(255, 128, 36, 0.10)' : isStudy ? 'rgba(255, 220, 118, 0.09)' : 'rgba(255, 192, 92, 0.07)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, h);
    } else {
      const lg = ctx.createRadialGradient(w * 0.96, h * 0.10, 0, w * 0.96, h * 0.10, w * 0.78);
      lg.addColorStop(0, isFire
        ? `rgba(255, 146, 52, ${(0.24 * intensity).toFixed(3)})`
        : isStudy
          ? `rgba(255, 232, 142, ${(0.24 * intensity).toFixed(3)})`
          : `rgba(255, 218, 138, ${(0.20 * intensity).toFixed(3)})`);
      lg.addColorStop(0.55, isFire ? 'rgba(232, 86, 22, 0.08)' : isStudy ? 'rgba(255, 210, 96, 0.07)' : 'rgba(255, 186, 88, 0.05)');
      lg.addColorStop(1, 'rgba(255, 186, 88, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // 3. Deep velvety concave central book gutter shadow (double-page spread only)
  if (isDouble) {
    ctx.globalAlpha = 1;
    const spineW = Math.min(82, w * 0.22);
    if (side === 'left') {
      const sg = ctx.createLinearGradient(w - spineW, 0, w, 0);
      sg.addColorStop(0, 'rgba(34, 22, 10, 0)');
      sg.addColorStop(0.35, 'rgba(34, 22, 10, 0.04)');
      sg.addColorStop(0.68, 'rgba(26, 16, 7, 0.14)');
      sg.addColorStop(0.88, 'rgba(18, 11, 5, 0.28)');
      sg.addColorStop(1, 'rgba(10, 6, 2, 0.48)');
      ctx.fillStyle = sg;
      ctx.fillRect(w - spineW, 0, spineW, h);
      // Subtle outer fore-edge darkening
      const og = ctx.createLinearGradient(0, 0, Math.min(28, w * 0.08), 0);
      og.addColorStop(0, 'rgba(22, 14, 6, 0.16)');
      og.addColorStop(1, 'rgba(22, 14, 6, 0)');
      ctx.fillStyle = og;
      ctx.fillRect(0, 0, Math.min(28, w * 0.08), h);
    } else if (side === 'right') {
      const sg = ctx.createLinearGradient(0, 0, spineW, 0);
      sg.addColorStop(0, 'rgba(10, 6, 2, 0.46)');
      sg.addColorStop(0.12, 'rgba(18, 11, 5, 0.26)');
      sg.addColorStop(0.32, 'rgba(26, 16, 7, 0.13)');
      sg.addColorStop(0.65, 'rgba(34, 22, 10, 0.04)');
      sg.addColorStop(1, 'rgba(34, 22, 10, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, spineW, h);
      const og = ctx.createLinearGradient(w - Math.min(28, w * 0.08), 0, w, 0);
      og.addColorStop(0, 'rgba(22, 14, 6, 0)');
      og.addColorStop(1, 'rgba(22, 14, 6, 0.14)');
      ctx.fillStyle = og;
      ctx.fillRect(w - Math.min(28, w * 0.08), 0, Math.min(28, w * 0.08), h);
    }
  }
  ctx.restore();
}

/**
 * Composites raw rendered PDF pixels + exact paper tone + lighting + spine crease
 * into ONE bitmap so live resting pages and turning flip pages are 100% pixel-identical.
 */
function compositePaperOntoCanvas(targetCanvas, rawCanvas, cssW, cssH, dpr, side = 'left') {
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (targetCanvas.width !== targetW || targetCanvas.height !== targetH) {
    targetCanvas.width = targetW;
    targetCanvas.height = targetH;
  }
  targetCanvas.style.width = `${cssW}px`;
  targetCanvas.style.height = `${cssH}px`;

  const ctx = targetCanvas.getContext('2d');
  const colors = getCurrentPaperColors();

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, targetW, targetH);

  if (rawCanvas && rawCanvas.width > 0 && rawCanvas.height > 0) {
    if (colors.key !== 'original') {
      ctx.globalCompositeOperation = 'multiply';
    }
    if (colors.filter && colors.filter !== 'none') {
      ctx.filter = colors.filter;
    }
    ctx.drawImage(rawCanvas, 0, 0, targetW, targetH);
  }
  ctx.restore();

  paintPageOverlays(ctx, targetW, targetH, side);
}

function recompositeVisiblePages() {
  if (state.rawPageCache.left) {
    const c = state.rawPageCache.left;
    compositePaperOntoCanvas(canvasLeft, c.canvas, c.cssW, c.cssH, c.dpr, 'left');
  }
  if (state.rawPageCache.right && state.store.settings.spreadMode === 'double') {
    const c = state.rawPageCache.right;
    compositePaperOntoCanvas(canvasRight, c.canvas, c.cssW, c.cssH, c.dpr, 'right');
  }
}

function drawTypesetSnapshot(ctx, w, h, typesetEl, colors) {
  const isEpub = state.bookFormat === 'epub';
  const styles = getComputedStyle(typesetEl);
  const fontFamily = styles.fontFamily || 'Georgia, serif';
  const baseSize = parseFloat(styles.fontSize) || (isEpub ? 12.5 : 14);
  const padX = parseFloat(styles.paddingLeft) || w * (isEpub ? 0.072 : 0.105);
  const padTop = parseFloat(styles.paddingTop) || h * (isEpub ? 0.055 : 0.078);
  const padBot = parseFloat(styles.paddingBottom) || h * (isEpub ? 0.068 : 0.095);
  const maxW = w - padX * 2;
  let cursorY = padTop;

  ctx.save();
  ctx.fillStyle = colors.ink;
  ctx.textBaseline = 'top';

  const blocks = Array.from(typesetEl.querySelectorAll('h1, h2, h3, h4, p, blockquote, li'));
  for (const el of blocks) {
    const tag = el.tagName.toLowerCase();
    const isH = tag.startsWith('h');
    const isQuote = tag === 'blockquote';
    const fontSize = tag === 'h1'
      ? baseSize * (isEpub ? 1.38 : 1.48)
      : tag === 'h2'
        ? baseSize * (isEpub ? 1.2 : 1.24)
        : tag === 'h3'
          ? baseSize * (isEpub ? 1.06 : 1.08)
          : baseSize;
    const lineH = fontSize * (isH ? (isEpub ? 1.24 : 1.28) : (isEpub ? 1.42 : 1.62));
    const indent = isQuote ? 16 : tag === 'li' ? 12 : 0;
    ctx.font = `${isH ? '700' : isQuote ? 'italic' : '400'} ${fontSize}px ${fontFamily}`;

    const words = (el.textContent || '').trim().split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > (maxW - indent) && line) {
        ctx.fillText(line, padX + indent, cursorY);
        cursorY += lineH;
        line = word;
        if (cursorY > h - padBot) break;
      } else {
        line = test;
      }
    }
    if (line && cursorY <= h - padBot) {
      ctx.fillText(line, padX + indent, cursorY);
      cursorY += lineH;
    }
    cursorY += fontSize * (isEpub ? 0.28 : (isH ? 0.42 : 0.72));
    if (cursorY > h - padBot) break;
  }
  ctx.restore();
}

function isTypesetSnapshotMode(surfaceEl) {
  if (state.bookFormat === 'epub') return true;
  const isCustomFont = document.body.classList.contains('custom-font-active');
  const srcCanvas = surfaceEl ? surfaceEl.querySelector('canvas.pdf-canvas') : null;
  const isFallback = srcCanvas && srcCanvas.dataset.fallbackVisible === '1';
  return isCustomFont && !isFallback;
}

function getTypesetSnapKey(surfaceEl, side, targetW, targetH) {
  const s = state.store.settings;
  const pageNum = surfaceEl?.dataset?.pageNumber || '';
  return [
    state.currentBookId || '',
    state.bookFormat,
    pageNum,
    side,
    targetW,
    targetH,
    s.pageTheme || 'wove',
    s.ambience || 'lamp',
    s.intensity ?? 85,
    s.fontFamily || 'original',
    s.fontSize || 100,
    s.spreadMode || 'double'
  ].join('|');
}

function invalidateTypesetSnapCache() {
  state.typesetSnapCache.left = null;
  state.typesetSnapCache.right = null;
}

/**
 * Pixel-exact DOM-to-Canvas rasterizer using SVG <foreignObject> + XMLSerializer.
 * Preserves exact Blink layout: justified text, hyphens:auto, p+p text-indent,
 * inline em/i/strong/b/sup/sub, blockquote borders, images, hr, and running footer
 * so turning EPUB/custom-font pages are visually identical to resting DOM pages!
 */
async function captureTypesetSnapshotAsync(surfaceEl, side, targetW, targetH) {
  const key = getTypesetSnapKey(surfaceEl, side, targetW, targetH);
  const cached = state.typesetSnapCache[side];
  if (cached && cached.key === key && cached.canvas) {
    return cached.canvas;
  }

  const off = document.createElement('canvas');
  const dpr = getFlipSnapshotDpr(targetW, targetH);
  off.width = Math.max(2, Math.round(targetW * dpr));
  off.height = Math.max(2, Math.round(targetH * dpr));
  const ctx = off.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = getCurrentPaperColors();
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, targetW, targetH);

  const typesetEl = surfaceEl.querySelector('.typeset-layer');
  if (!typesetEl || !typesetEl.innerHTML.trim()) {
    paintPageOverlays(ctx, targetW, targetH, side);
    return off;
  }

  try {
    const styles = getComputedStyle(typesetEl);
    const padTop = styles.paddingTop || '36px';
    const padRight = styles.paddingRight || '34px';
    const padBot = styles.paddingBottom || '44px';
    const padLeft = styles.paddingLeft || '34px';
    const fontFamily = styles.fontFamily || "'Palatino Linotype', Georgia, serif";
    const fontSize = styles.fontSize || '12.5px';
    const lineHeight = styles.lineHeight || '1.42';
    const letterSpacing = styles.letterSpacing || '0';
    const wordSpacing = styles.wordSpacing || 'normal';
    const fontWeight = styles.fontWeight || '400';
    const fontStyle = styles.fontStyle || 'normal';
    const textRendering = styles.textRendering || 'auto';
    const isEpub = state.bookFormat === 'epub';

    // Clone live HTML into a strict XHTML wrapper so XMLSerializer emits 100% valid XML
    const wrapper = document.createElement('div');
    wrapper.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    wrapper.setAttribute('lang', document.documentElement.lang || 'en');
    wrapper.className = 'fo-page';
    wrapper.innerHTML = typesetEl.innerHTML;
    const xmlBody = new XMLSerializer().serializeToString(wrapper);

    const css = `
      * { box-sizing: border-box; margin: 0; padding: 0; }
      .fo-page {
        position: relative;
        width: ${targetW}px;
        height: ${targetH}px;
        overflow: hidden;
        padding: ${padTop} ${padRight} ${padBot} ${padLeft};
        font-family: ${fontFamily};
        font-size: ${fontSize};
        font-weight: ${fontWeight};
        font-style: ${fontStyle};
        line-height: ${lineHeight};
        letter-spacing: ${letterSpacing};
        word-spacing: ${wordSpacing};
        text-rendering: ${textRendering};
        color: ${colors.ink};
        background: transparent;
      }
      h1, h2, h3, h4 {
        font-family: ${fontFamily};
        font-weight: 700;
        line-height: ${isEpub ? '1.24' : '1.28'};
        margin: ${isEpub ? '0.45em 0 0.28em' : '0.65em 0 0.42em'};
      }
      h1 { font-size: ${isEpub ? '1.38em' : '1.48em'}; }
      h2 { font-size: ${isEpub ? '1.2em' : '1.24em'}; }
      h3 { font-size: ${isEpub ? '1.06em' : '1.08em'}; }
      h4 { font-size: 1.0em; }
      p {
        margin-bottom: ${isEpub ? '0.28em' : '0.72em'};
        text-align: justify;
        hyphens: none;
      }
      ${isEpub ? 'p + p { text-indent: 1.25em; }' : ''}
      blockquote {
        margin: 0.45em 1.0em;
        padding-left: 0.8em;
        border-left: 2px solid rgba(110, 82, 48, 0.34);
        font-style: italic;
        opacity: 0.92;
      }
      ul, ol { margin: 0.35em 0 0.42em 1.3em; }
      li { margin-bottom: 0.2em; }
      img {
        display: block;
        max-width: 100%;
        max-height: 76%;
        height: auto;
        margin: 0.55em auto;
        border-radius: 2px;
      }
      hr {
        border: none;
        border-top: 1px solid rgba(110, 82, 48, 0.28);
        width: 34%;
        margin: 0.7em auto;
      }
      .epub-running-footer {
        position: absolute;
        bottom: 12px;
        left: 0;
        right: 0;
        text-align: center;
        font-family: ${fontFamily};
        font-size: 10px;
        letter-spacing: 0.5px;
        opacity: 0.52;
      }
      .epub-chapter-banner {
        margin-bottom: 0.6em;
        padding-bottom: 0.35em;
        border-bottom: 1px solid rgba(110, 82, 48, 0.18);
        font-family: ${fontFamily};
        font-size: 1.24em;
        font-weight: 700;
        text-align: center;
        letter-spacing: 0.25px;
      }
    `.replace(/]]>/g, '');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${targetW}" height="${targetH}" viewBox="0 0 ${targetW} ${targetH}"><foreignObject x="0" y="0" width="${targetW}" height="${targetH}"><div xmlns="http://www.w3.org/1999/xhtml"><style><![CDATA[${css}]]></style>${xmlBody}</div></foreignObject></svg>`;
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = dataUrl;
    });
    if (typeof img.decode === 'function') {
      try { await img.decode(); } catch (_err) { /* ignore decode warning */ }
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
  } catch (_err) {
    drawTypesetSnapshot(ctx, targetW, targetH, typesetEl, colors);
  }

  paintPageOverlays(ctx, targetW, targetH, side);
  state.typesetSnapCache[side] = { key, canvas: off };
  return off;
}

function prewarmTypesetSnapCache() {
  if (!hasActiveBook()) return;
  const leftSurface = canvasLeft.parentElement;
  const rightSurface = canvasRight.parentElement;
  if (!isTypesetSnapshotMode(leftSurface)) return;
  const isDouble = state.store.settings.spreadMode === 'double';
  const pageW = Math.round(parseFloat(leftSurface.style.width) || leftSurface.offsetWidth || 0);
  const pageH = Math.round(parseFloat(leftSurface.style.height) || leftSurface.offsetHeight || 0);
  if (pageW < 40 || pageH < 40) return;

  captureTypesetSnapshotAsync(leftSurface, 'left', pageW, pageH).catch(() => {});
  if (isDouble && !slotRight.classList.contains('hidden-slot')) {
    captureTypesetSnapshotAsync(rightSurface, 'right', pageW, pageH).catch(() => {});
  }
}

function capturePageSnapshot(surfaceEl, side, targetW, targetH) {
  const srcCanvas = surfaceEl.querySelector('canvas.pdf-canvas');
  const srcTypeset = surfaceEl.querySelector('.typeset-layer');
  const isCustomFont = document.body.classList.contains('custom-font-active');
  const isFallback = srcCanvas && srcCanvas.dataset.fallbackVisible === '1';

  // Match the resting canvas backing DPR so page text NEVER drops resolution (blurs) when turning!
  const srcDpr = srcCanvas && srcCanvas.width > 0 && targetW > 0 ? srcCanvas.width / targetW : 0;
  const dpr = Math.max(getFlipSnapshotDpr(targetW, targetH), Math.min(2.75, srcDpr || 0));

  const off = document.createElement('canvas');
  off.width = Math.max(2, Math.round(targetW * dpr));
  off.height = Math.max(2, Math.round(targetH * dpr));
  const ctx = off.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = getCurrentPaperColors();
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, targetW, targetH);

  const isEpub = state.bookFormat === 'epub';
  if ((isEpub || (isCustomFont && !isFallback)) && srcTypeset) {
    drawTypesetSnapshot(ctx, targetW, targetH, srcTypeset, colors);
    paintPageOverlays(ctx, targetW, targetH, side);
  } else if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
    // srcCanvas ALREADY contains exact baked paper color + ink filter + overlays (1:1 identical!)
    ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);
  }

  // Render annotations onto the snapshot when using native PDF view (exact match to CSS multiply highlights!)
  if (!isCustomFont && !isEpub) {
    const annots = surfaceEl.querySelectorAll('.annot-rect');
    for (const a of annots) {
      const left = (parseFloat(a.style.left) / 100) * targetW;
      const top = (parseFloat(a.style.top) / 100) * targetH;
      const aw = (parseFloat(a.style.width) / 100) * targetW;
      const ah = (parseFloat(a.style.height) / 100) * targetH;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      if (a.classList.contains('underline-ink')) {
        ctx.fillStyle = 'rgba(168, 44, 44, 0.62)';
        ctx.fillRect(left, top + ah, aw, 1.1);
      } else {
        ctx.fillStyle = a.classList.contains('highlight-pink')
          ? 'rgba(228, 134, 162, 0.44)'
          : a.classList.contains('highlight-green')
            ? 'rgba(136, 198, 142, 0.46)'
            : 'rgba(235, 196, 62, 0.56)';
        ctx.beginPath();
        ctx.moveTo(left + 2, top);
        ctx.lineTo(left + aw, top);
        ctx.lineTo(left + aw - 2, top + ah);
        ctx.lineTo(left, top + ah);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return off;
}

function stopFlipRaf() {
  if (state.flipRafId) {
    cancelAnimationFrame(state.flipRafId);
    state.flipRafId = null;
  }
}

function cancelFlipAnimation() {
  stopFlipRaf();
  state.isFlipping = false;
  pageFlipCanvas.classList.add('hidden');
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds the 3D arc-length-preserving curve of one horizontal edge (top or bottom)
 * of a page hinged strictly along `spineX`.
 * Returns N+1 projected 2D/3D points { x, y, z, angle }.
 */
function buildHingedPageCurve(spineX, edgeY, eyeY, camDist, pageW, N, params) {
  const { thetaBase, trailSign, lagAmp, edgeLead, zLift } = params;
  const ds = pageW / N;
  const pts = new Array(N + 1);

  let x3 = 0; // horizontal offset from spineX (+ right, - left)
  let z3 = 0; // lift height toward viewer (>= 0)

  for (let i = 0; i <= N; i++) {
    const u = i / N;
    // Smooth elastic bend: spine leads smoothly while outer edge trails gently behind
    const lag = lagAmp * Math.pow(u, 1.28) + edgeLead * Math.pow(u, 1.1);
    const angle = Math.max(0, Math.min(Math.PI, thetaBase + trailSign * lag));

    const persp = camDist / Math.max(220, camDist - z3 * zLift);
    pts[i] = {
      x: spineX + x3 * persp,
      y: eyeY + (edgeY - eyeY) * persp,
      z: z3,
      angle
    };

    if (i < N) {
      x3 += Math.cos(angle) * ds;
      z3 = Math.max(0, z3 + Math.sin(angle) * ds);
    }
  }
  return pts;
}

/**
 * Physically grounded 3D bound-book page-turn renderer.
 * - Page stays strictly pinned along the hardcover spine (zero tearing/detaching).
 * - Constant arc length across 80 curved vertical strips with painter's z-sorting.
 * - Real front & back page images seamlessly roll over the curved crest.
 * - Natural cast shadow under the hovering sheet + subtle Lambertian paper shading.
 */
function drawCurvedPageFoldFrame(ctx, spreadW, spreadH, opts) {
  const {
    progress,
    direction,
    isDouble,
    oldLeft,
    oldRight,
    newLeft,
    newRight,
    cornerBias = 0.36
  } = opts;

  const s = Math.max(0, Math.min(1, progress));
  const pageW = isDouble ? spreadW / 2 : spreadW;
  const spineX = isDouble ? pageW : 0;
  const isNext = direction === 'next';
  const env = Math.sin(Math.PI * s);

  ctx.clearRect(-FLIP_PAD_X, -FLIP_PAD_Y, spreadW + FLIP_PAD_X * 2, spreadH + FLIP_PAD_Y * 2);

  // At endpoints, draw exact flat pages with strictly ZERO extra shadow/tint
  if (s <= 0.001) {
    if (oldLeft) ctx.drawImage(oldLeft, 0, 0, pageW, spreadH);
    if (isDouble && oldRight) ctx.drawImage(oldRight, spineX, 0, pageW, spreadH);
    return;
  }
  if (s >= 0.999) {
    if (newLeft) ctx.drawImage(newLeft, 0, 0, pageW, spreadH);
    if (isDouble && newRight) ctx.drawImage(newRight, spineX, 0, pageW, spreadH);
    return;
  }

  // 1. Base stationary spread underneath
  if (isDouble) {
    if (isNext) {
      if (oldLeft) ctx.drawImage(oldLeft, 0, 0, pageW, spreadH);
      if (newRight) ctx.drawImage(newRight, spineX, 0, pageW, spreadH);
    } else {
      if (newLeft) ctx.drawImage(newLeft, 0, 0, pageW, spreadH);
      if (oldRight) ctx.drawImage(oldRight, spineX, 0, pageW, spreadH);
    }
  } else {
    const basePage = isNext ? newLeft : oldLeft;
    if (basePage) ctx.drawImage(basePage, 0, 0, pageW, spreadH);
  }

  // Unified angle convention: 0 = flat on RIGHT side, PI = flat on LEFT side
  const thetaBase = (isNext ? s : (1 - s)) * Math.PI;
  const trailSign = isNext ? -1 : 1;
  const lagAmp = 0.64 * env;
  const leadRaw = Math.max(-0.16, Math.min(0.16, cornerBias * 0.14)) * env;

  const camDist = Math.max(1080, spreadW * 1.62);
  const eyeY = spreadH * 0.48;
  const zLift = 0.40;
  const N = 80;

  const topPts = buildHingedPageCurve(spineX, 0, eyeY, camDist, pageW, N, {
    thetaBase,
    trailSign,
    lagAmp,
    edgeLead: leadRaw,
    zLift
  });
  const botPts = buildHingedPageCurve(spineX, spreadH, eyeY, camDist, pageW, N, {
    thetaBase,
    trailSign,
    lagAmp,
    edgeLead: -leadRaw,
    zLift
  });

  // 2. Soft cast shadow thrown onto the stationary spread beneath the hovering page
  const isFire = document.body.classList.contains('ambience-fire');
  const isSun = document.body.classList.contains('ambience-sunlight');
  let maxZ = 0;
  let shadowMinX = spineX;
  let shadowMaxX = spineX;
  for (let i = 0; i <= N; i++) {
    const midX = (topPts[i].x + botPts[i].x) * 0.5;
    const midZ = (topPts[i].z + botPts[i].z) * 0.5;
    if (midZ > maxZ) maxZ = midZ;
    // Slight leftward shadow shift when warm lamp/hearth light sits to the right
    const castX = midX - (isSun ? 0.04 : 0.14) * midZ;
    if (castX < shadowMinX) shadowMinX = castX;
    if (castX > shadowMaxX) shadowMaxX = castX;
  }

  const shadowAlpha = Math.min(0.42, (maxZ / Math.max(1, pageW)) * 0.44 * Math.pow(env, 0.72));
  if (shadowAlpha > 0.005) {
    ctx.save();
    // Clip shadow cleanly to the stationary book spread bounds
    ctx.beginPath();
    ctx.rect(0, 0, spreadW, spreadH);
    ctx.clip();

    // Soft penumbra under the lifted arc
    const outerReach = 18 + 38 * env;
    const leftBound = Math.max(0, shadowMinX - outerReach);
    const rightBound = Math.min(spreadW, shadowMaxX + outerReach);
    if (rightBound > leftBound + 2) {
      // Darkest under the spine & hovering body, feathering smoothly outward
      const bodyStart = Math.max(leftBound, shadowMinX);
      const bodyEnd = Math.min(rightBound, shadowMaxX);
      const sg = ctx.createLinearGradient(leftBound, 0, rightBound, 0);
      const span = rightBound - leftBound;
      const t0 = Math.max(0, Math.min(1, (bodyStart - leftBound) / span));
      const t1 = Math.max(0, Math.min(1, (bodyEnd - leftBound) / span));
      const spineT = Math.max(0, Math.min(1, (spineX - leftBound) / span));
      const tone = isFire ? '24, 10, 3' : '16, 10, 4';
      sg.addColorStop(0, `rgba(${tone}, 0)`);
      if (t0 > 0.02) sg.addColorStop(t0, `rgba(${tone}, ${(shadowAlpha * 0.62).toFixed(3)})`);
      sg.addColorStop(spineT, `rgba(${tone}, ${(shadowAlpha * 0.96).toFixed(3)})`);
      if (t1 < 0.98) sg.addColorStop(t1, `rgba(${tone}, ${(shadowAlpha * 0.56).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${tone}, 0)`);
      ctx.fillStyle = sg;
      ctx.fillRect(leftBound, 0, span, spreadH);
    }
    ctx.restore();
  }

  // 3. Determine front (right-facing) and back (left-facing) images
  const rightImg = isNext ? (isDouble ? oldRight : oldLeft) : newRight;
  const leftImg = isNext ? (isDouble ? newLeft : null) : oldLeft;
  const paperColors = getCurrentPaperColors();

  // Warm upper-right lamp light vector (x, z) for Lambertian curved-sheet shading
  const lightX = isSun ? -0.25 : 0.42;
  const lightZ = isSun ? 0.96 : 0.90;

  // Build strip list and sort back-to-front by average elevation z for perfect self-occlusion
  const strips = new Array(N);
  for (let i = 0; i < N; i++) {
    strips[i] = {
      i,
      zMid: (topPts[i].z + topPts[i + 1].z + botPts[i].z + botPts[i + 1].z) * 0.25
    };
  }
  strips.sort((a, b) => a.zMid - b.zMid);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  for (let k = 0; k < N; k++) {
    const i = strips[k].i;
    const t0 = topPts[i];
    const t1 = topPts[i + 1];
    const b0 = botPts[i];
    const b1 = botPts[i + 1];

    const u0 = i / N;
    const u1 = (i + 1) / N;
    const dxMid = ((t1.x - t0.x) + (b1.x - b0.x)) * 0.5;
    const avgAngle = (t0.angle + t1.angle + b0.angle + b1.angle) * 0.25;

    // Gracefully fade overhang past left edge in single-page mode
    let stripAlpha = 1;
    if (!isDouble) {
      const midX = (t0.x + t1.x + b0.x + b1.x) * 0.25;
      if (midX < -4) {
        stripAlpha = Math.max(0, 1 + (midX + 4) / (FLIP_PAD_X - 4));
      }
      if (stripAlpha <= 0.01) continue;
    }

    // Edge-on crest strip: draw subtle warm paper thickness edge instead of degenerate quad
    if (Math.abs(dxMid) < 0.09) {
      const mxTop = (t0.x + t1.x) * 0.5;
      const myTop = (t0.y + t1.y) * 0.5;
      const mxBot = (b0.x + b1.x) * 0.5;
      const myBot = (b0.y + b1.y) * 0.5;
      ctx.save();
      ctx.globalAlpha = stripAlpha;
      ctx.strokeStyle = `rgba(248, 236, 210, ${(0.55 * env).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(mxTop, myTop);
      ctx.lineTo(mxBot, myBot);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const facingRight = dxMid > 0;
    const img = facingRight ? rightImg : leftImg;

    // Map strip endpoints left-to-right on screen so text is ALWAYS upright & un-mirrored
    const xStartT = facingRight ? t0.x : t1.x;
    const yStartT = facingRight ? t0.y : t1.y;
    const xEndT = facingRight ? t1.x : t0.x;
    const yEndT = facingRight ? t1.y : t0.y;
    const xStartB = facingRight ? b0.x : b1.x;
    const yStartB = facingRight ? b0.y : b1.y;

    const srcWRef = img ? img.width : pageW;
    const srcHRef = img ? img.height : spreadH;
    const sx = (facingRight ? u0 : (1 - u1)) * srcWRef;
    const sw = Math.max(0.5, (u1 - u0) * srcWRef);
    const drawW = Math.min(srcWRef - sx, sw);
    if (drawW <= 0.1) continue;

    // Compute exact affine transform mapping (0..sw, 0..srcHRef) onto the curved strip
    const a = (xEndT - xStartT) / sw;
    const b = (yEndT - yStartT) / sw;
    const c = (xStartB - xStartT) / srcHRef;
    const d = (yStartB - yStartT) / srcHRef;
    const segLen = Math.hypot(xEndT - xStartT, yEndT - yStartT);
    const scaleX = segLen / sw;
    const overlapSrc = scaleX > 0.06 ? Math.min(sw * 0.35, 0.72 / scaleX) : 0;
    const safeDrawW = Math.min(srcWRef - sx, drawW + overlapSrc);

    ctx.save();
    ctx.globalAlpha = stripAlpha;
    ctx.transform(a, b, c, d, xStartT, yStartT);

    if (img) {
      ctx.drawImage(img, sx, 0, safeDrawW, srcHRef, 0, 0, safeDrawW, srcHRef);
    } else {
      ctx.fillStyle = paperColors.bg;
      ctx.fillRect(0, 0, safeDrawW, srcHRef);
    }

    // Subtle physically based Lambertian cylinder shading & warm paper sheen
    const normalSign = facingRight ? 1 : -1;
    const nx = -Math.sin(avgAngle) * normalSign;
    const nz = Math.cos(avgAngle) * normalSign;
    const ndl = nx * lightX + nz * lightZ;
    // Ambient base keeps paper readable; crest catches soft warm highlight, tucked valley darkens gently
    const rel = (ndl - 0.82) * env;
    if (rel > 0.015) {
      ctx.fillStyle = `rgba(255, 248, 226, ${Math.min(0.24, rel * 0.42).toFixed(3)})`;
      ctx.fillRect(-0.1, 0, drawW + 0.25, srcHRef);
    } else if (rel < -0.01) {
      // Soft valley darkening near spine & receding curve
      const dark = Math.min(0.38, (-rel) * 0.32 + (1 - Math.max(0, nz)) * 0.14 * env);
      ctx.fillStyle = `rgba(22, 14, 6, ${dark.toFixed(3)})`;
      ctx.fillRect(-0.1, 0, drawW + 0.25, srcHRef);
    }

    // Whisper-soft outer-edge cotton paper rim highlight on the final strip
    if (i === N - 1) {
      const edgeX = facingRight ? drawW - Math.max(0.5, 1.1 / Math.max(0.2, scaleX)) : 0;
      const edgeW = Math.max(0.6, 1.2 / Math.max(0.2, scaleX));
      ctx.fillStyle = `rgba(120, 96, 68, ${(0.28 * env).toFixed(3)})`;
      ctx.fillRect(edgeX, 0, edgeW, srcHRef);
    }

    ctx.restore();
  }

  // 4. Delicate glowing top/bottom paper rim following the curved silhouette
  ctx.save();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = `rgba(92, 72, 48, ${(0.20 * env).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i <= N; i++) {
    if (!isDouble && topPts[i].x < -FLIP_PAD_X + 2) break;
    ctx.lineTo(topPts[i].x, topPts[i].y);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(botPts[0].x, botPts[0].y);
  for (let i = 1; i <= N; i++) {
    if (!isDouble && botPts[i].x < -FLIP_PAD_X + 2) break;
    ctx.lineTo(botPts[i].x, botPts[i].y);
  }
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

const FLIP_PAD_Y = 96;
const FLIP_PAD_X = 48;

function setupFlipCanvas(spreadW, spreadH, preferredDpr = 0) {
  const fullW = spreadW + FLIP_PAD_X * 2;
  const fullH = spreadH + FLIP_PAD_Y * 2;
  // Match the resting supersampled canvas resolution so text NEVER softens on page turn
  const baseDpr = getFlipSnapshotDpr(spreadW / 2, spreadH);
  const maxSafe = spreadW > 0 && spreadH > 0
    ? Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, fullW * fullH))
    : 2.75;
  const dpr = Math.max(baseDpr, Math.min(2.75, maxSafe, preferredDpr || 0));
  const targetW = Math.max(2, Math.round(fullW * dpr));
  const targetH = Math.max(2, Math.round(fullH * dpr));
  // Only reallocate GPU backing buffer if dimensions changed (avoids blank-frame flashes!)
  if (pageFlipCanvas.width !== targetW || pageFlipCanvas.height !== targetH) {
    pageFlipCanvas.width = targetW;
    pageFlipCanvas.height = targetH;
    pageFlipCanvas.style.width = `${fullW}px`;
    pageFlipCanvas.style.height = `${fullH}px`;
    pageFlipCanvas.style.left = `${-FLIP_PAD_X}px`;
    pageFlipCanvas.style.top = `${-FLIP_PAD_Y}px`;
  }
  const ctx = pageFlipCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(dpr, 0, 0, dpr, FLIP_PAD_X * dpr, FLIP_PAD_Y * dpr);
  pageFlipCanvas.classList.remove('hidden');
  return ctx;
}

function animateCurvedPageTurn(spreadW, spreadH, opts, fromProgress = 0, durationMs = 1280, onComplete = null) {
  // Stop any prior rAF without hiding/blanking the overlay canvas!
  stopFlipRaf();
  const pageW = spreadW / (opts.isDouble ? 2 : 1);
  const snapDpr = opts.oldLeft && pageW > 0 ? opts.oldLeft.width / pageW : 0;
  const ctx = setupFlipCanvas(spreadW, spreadH, snapDpr);
  state.isFlipping = true;

  const startTime = performance.now();
  const startP = fromProgress;
  const targetP = opts.reverseToZero ? 0 : 1;

  // Draw the initial frame SYNCHRONOUSLY before the next rAF so the new page NEVER flashes raw underneath
  drawCurvedPageFoldFrame(ctx, spreadW, spreadH, { ...opts, progress: startP });

  function tick(now) {
    const raw = Math.min(1, (now - startTime) / durationMs);
    // Slow, unhurried human S-curve ease (gentle peel → graceful float → soft settle)
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * raw);
    const p = startP + (targetP - startP) * eased;

    drawCurvedPageFoldFrame(ctx, spreadW, spreadH, { ...opts, progress: p });

    if (raw < 1) {
      state.flipRafId = requestAnimationFrame(tick);
    } else {
      cancelFlipAnimation();
      if (onComplete) onComplete();
    }
  }

  state.flipRafId = requestAnimationFrame(tick);
}

// =========================================================
// PAGE & SPREAD RENDERING
// =========================================================
function getSpreadPages(centerPage = state.currentPage) {
  if (!hasActiveBook()) return [null, null];
  const total = getTotalPages();
  if (state.store.settings.spreadMode === 'single') {
    return [centerPage, null];
  }
  const left = centerPage;
  if (left > 1 && left % 2 === 0 && left === total) {
    return [left - 1, left];
  }
  const right = left + 1 <= total ? left + 1 : null;
  return [left, right];
}

function updatePageStacks() {
  if (!hasActiveBook()) return;
  const total = Math.max(1, getTotalPages());
  const progress = Math.max(0, Math.min(1, (state.currentPage - 1) / Math.max(1, total - 1)));
  // Real physical textbook weight: thicker total block for longer books (e.g. ~70px for an 850-page book!)
  const totalWeight = Math.max(24, Math.min(72, Math.round(20 + Math.sqrt(total) * 1.7)));
  const minSliver = 6;
  const usable = Math.max(12, totalWeight - minSliver * 2);

  // Enforce exact constant total width (leftWidth + rightWidth === totalWeight) so book never jitters ±1px
  const leftWidth = Math.round(minSliver + progress * usable);
  const rightWidth = Math.max(minSliver, totalWeight - leftWidth);

  const root = document.documentElement.style;
  root.setProperty('--left-stack-w', `${leftWidth}px`);
  root.setProperty('--right-stack-w', `${rightWidth}px`);
  root.setProperty('--left-weight', String(leftWidth));
  root.setProperty('--right-weight', String(rightWidth));
  leftStack.style.width = `${leftWidth}px`;
  rightStack.style.width = `${rightWidth}px`;

  // Reset lifts to 0 so resting page slots align 1:1 with the hardcover frame & turning sheet
  root.setProperty('--left-lift', '0px');
  root.setProperty('--right-lift', '0px');
}

async function preparePageOffscreen(pageNum, _targetZoom, isDouble) {
  if (!pageNum || pageNum < 1 || pageNum > state.pdfDoc.numPages) {
    return { empty: true, pageNum: null };
  }

  const page = await state.pdfDoc.getPage(pageNum);

  // Render at stable base fit size with crisp supersampling so optical GPU zoom
  // across the whole interface is 100% instant, razor-sharp, and gap-free!
  const stageHeight = Math.max(460, window.innerHeight - 160);
  const stageWidth = Math.max(520, window.innerWidth - 120);
  const unscaledViewport = page.getViewport({ scale: 1 });

  const maxPageWidth = isDouble ? (stageWidth / 2) - 22 : stageWidth - 36;
  const fitScale = Math.min(stageHeight / unscaledViewport.height, maxPageWidth / unscaledViewport.width);

  const viewport = page.getViewport({ scale: fitScale });
  const cssW = Math.round(viewport.width);
  const cssH = Math.round(viewport.height);

  // Render at high native resolution matching the current zoom level so text stays
  // razor-sharp even at full 220% zoom (within Chromium's safe GPU pixel budget).
  const desiredDpr = getNeededDprForZoom(state.zoom);
  const maxSafeDpr = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, cssW * cssH));
  const dpr = Math.max(1, Math.min(desiredDpr, maxSafeDpr));

  const renderViewport = page.getViewport({ scale: fitScale * dpr });
  const rawOff = document.createElement('canvas');
  rawOff.width = Math.round(cssW * dpr);
  rawOff.height = Math.round(cssH * dpr);
  const rawCtx = rawOff.getContext('2d');
  rawCtx.setTransform(1, 0, 0, 1, 0, 0);
  rawCtx.clearRect(0, 0, rawOff.width, rawOff.height);

  const renderTask = page.render({ canvasContext: rawCtx, viewport: renderViewport });
  state.activeRenderTasks.push(renderTask);

  try {
    await renderTask.promise;
  } catch (err) {
    if (err && err.name === 'RenderingCancelledException') {
      return { cancelled: true };
    }
    throw err;
  } finally {
    state.activeRenderTasks = state.activeRenderTasks.filter((t) => t !== renderTask);
  }

  const textContent = await page.getTextContent();
  const rawChars = textContent.items.map((it) => it.str || '').join('').trim().length;

  return {
    empty: false,
    cancelled: false,
    pageNum,
    cssW,
    cssH,
    dpr,
    viewport,
    rawOff,
    textContent,
    rawChars
  };
}

function commitPreparedPage(data, canvas, typesetContainer, textContainer, annotContainer, slotEl, cacheKey) {
  if (!data || data.empty) {
    slotEl.classList.add('hidden-slot');
    textContainer.innerHTML = '';
    typesetContainer.innerHTML = '';
    annotContainer.innerHTML = '';
    canvas.width = 0;
    canvas.height = 0;
    canvas.dataset.fallbackVisible = '0';
    state.rawPageCache[cacheKey] = null;
    return;
  }

  slotEl.classList.remove('hidden-slot');

  state.rawPageCache[cacheKey] = {
    pageNum: data.pageNum,
    cssW: data.cssW,
    cssH: data.cssH,
    dpr: data.dpr,
    canvas: data.rawOff
  };

  const surface = canvas.parentElement;
  surface.style.width = `${data.cssW}px`;
  surface.style.height = `${data.cssH}px`;
  surface.dataset.pageNumber = String(data.pageNum);
  compositePaperOntoCanvas(canvas, data.rawOff, data.cssW, data.cssH, data.dpr, cacheKey);

  textContainer.innerHTML = '';
  textContainer.style.setProperty('--scale-factor', data.viewport.scale);
  pdfjsLib.renderTextLayer({
    textContentSource: data.textContent,
    container: textContainer,
    viewport: data.viewport,
    textDivs: []
  }).promise.catch(() => {});

  if (data.rawChars >= 12) {
    typesetContainer.innerHTML = buildTypesetHtml(data.textContent);
    canvas.dataset.fallbackVisible = '0';
    canvas.style.opacity = '';
  } else {
    typesetContainer.innerHTML = '<div class="typeset-fallback-note">Scanned page — showing original image</div>';
    canvas.dataset.fallbackVisible = '1';
    if (document.body.classList.contains('custom-font-active')) {
      canvas.style.opacity = '1';
    }
  }

  renderAnnotationsForPage(data.pageNum, annotContainer);
}

function commitEpubPage(pageNum, typesetContainer, textContainer, annotContainer, canvas, slotEl) {
  if (!pageNum || !state.epubDoc || pageNum < 1 || pageNum > state.epubDoc.pages.length) {
    slotEl.classList.add('hidden-slot');
    typesetContainer.innerHTML = '';
    textContainer.innerHTML = '';
    annotContainer.innerHTML = '';
    return;
  }

  slotEl.classList.remove('hidden-slot');
  const pg = state.epubDoc.pages[pageNum - 1];
  const surface = canvas.parentElement;
  surface.style.width = `${state.epubDoc.pageW}px`;
  surface.style.height = `${state.epubDoc.pageH}px`;
  surface.dataset.pageNumber = String(pageNum);

  textContainer.innerHTML = '';
  annotContainer.innerHTML = '';
  typesetContainer.innerHTML = `${pg.html}<div class="epub-running-footer">${pageNum}</div>`;
}

async function renderCurrentSpread(direction = null, cornerBias = 0.42) {
  if (!hasActiveBook()) return;
  clearTimeout(state.zoomRenderTimer);
  const token = ++state.renderToken;
  const targetZoom = state.zoom;
  const isDouble = state.store.settings.spreadMode === 'double';

  // Cancel any superseded in-flight PDF.js renders immediately
  cancelActiveRenderTasks();

  let oldLeftSnap = null;
  let oldRightSnap = null;
  let pageW = 0;
  let pageH = 0;
  const leftSurface = canvasLeft.parentElement;
  const rightSurface = canvasRight.parentElement;
  const useExactTypeset = isTypesetSnapshotMode(leftSurface);

  if (direction) {
    stopFlipRaf();
    pageW = Math.round(parseFloat(leftSurface.style.width) || leftSurface.offsetWidth || 0);
    pageH = Math.round(parseFloat(leftSurface.style.height) || leftSurface.offsetHeight || 0);

    if (pageW > 40 && pageH > 40) {
      if (useExactTypeset) {
        // Capture pixel-exact XHTML/SVG snapshot while live resting page remains visible underneath!
        [oldLeftSnap, oldRightSnap] = await Promise.all([
          captureTypesetSnapshotAsync(leftSurface, 'left', pageW, pageH),
          isDouble && !slotRight.classList.contains('hidden-slot')
            ? captureTypesetSnapshotAsync(rightSurface, 'right', pageW, pageH)
            : Promise.resolve(null)
        ]);
        if (token !== state.renderToken) return;
      } else {
        oldLeftSnap = capturePageSnapshot(leftSurface, 'left', pageW, pageH);
        oldRightSnap = isDouble && !slotRight.classList.contains('hidden-slot')
          ? capturePageSnapshot(rightSurface, 'right', pageW, pageH)
          : null;
      }
      // Keep the crisp live resting DOM untouched & visible while destination renders offscreen
      // (no premature snapshot overlay / Z-shift / texture pop on arrow click!).
    }
  }

  const [leftNum, rightNum] = getSpreadPages();
  const labelText = rightNum ? `${leftNum}–${rightNum}` : `${leftNum}`;
  pageJumpInput.value = labelText;
  zoomInput.value = String(Math.round(targetZoom * 100));
  if (!direction) {
    updateBookPerspective();
    updatePageStacks();
  }
  updateBookmarkButtonState();

  const book = state.store.books[state.currentBookId];
  if (book) {
    book.lastPage = state.currentPage;
    persistStore();
  }

  if (state.bookFormat === 'epub') {
    if (direction && oldLeftSnap && pageW > 40 && pageH > 40) {
      const spreadW = isDouble ? pageW * 2 : pageW;
      const snapDpr = oldLeftSnap.width / pageW;
      const holdCtx = setupFlipCanvas(spreadW, pageH, snapDpr);
      holdCtx.clearRect(-FLIP_PAD_X, -FLIP_PAD_Y, spreadW + FLIP_PAD_X * 2, pageH + FLIP_PAD_Y * 2);
      holdCtx.drawImage(oldLeftSnap, 0, 0, pageW, pageH);
      if (isDouble && oldRightSnap) {
        holdCtx.drawImage(oldRightSnap, pageW, 0, pageW, pageH);
      }
    }
    commitEpubPage(leftNum, typesetLeft, textLeft, annotLeft, canvasLeft, slotLeft);
    if (isDouble) {
      commitEpubPage(rightNum, typesetRight, textRight, annotRight, canvasRight, slotRight);
    }
  } else {
    // Render BOTH destination pages offscreen in parallel BEFORE touching the live DOM!
    const [leftData, rightData] = await Promise.all([
      preparePageOffscreen(leftNum, targetZoom, isDouble),
      isDouble ? preparePageOffscreen(rightNum, targetZoom, isDouble) : Promise.resolve({ empty: true })
    ]);

    // If a newer zoom/page request superseded us, exit without mutating EITHER page!
    if (token !== state.renderToken || leftData?.cancelled || rightData?.cancelled) return;

    // For custom-font PDF mode, hold old snapshot while new typeset SVG encodes asynchronously
    if (direction && useExactTypeset && oldLeftSnap && pageW > 40 && pageH > 40) {
      const spreadW = isDouble ? pageW * 2 : pageW;
      const snapDpr = oldLeftSnap.width / pageW;
      const holdCtx = setupFlipCanvas(spreadW, pageH, snapDpr);
      holdCtx.clearRect(-FLIP_PAD_X, -FLIP_PAD_Y, spreadW + FLIP_PAD_X * 2, pageH + FLIP_PAD_Y * 2);
      holdCtx.drawImage(oldLeftSnap, 0, 0, pageW, pageH);
      if (isDouble && oldRightSnap) {
        holdCtx.drawImage(oldRightSnap, pageW, 0, pageW, pageH);
      }
    }

    // Commit BOTH pages synchronously in a single JS turn right before drawing frame 0
    // of the flip canvas (zero flash, zero mismatched-height blank bands!)
    commitPreparedPage(leftData, canvasLeft, typesetLeft, textLeft, annotLeft, slotLeft, 'left');
    if (isDouble) {
      commitPreparedPage(rightData, canvasRight, typesetRight, textRight, annotRight, slotRight, 'right');
    }
  }

  if (direction && oldLeftSnap && pageW > 40 && pageH > 40) {
    let newLeftSnap = null;
    let newRightSnap = null;
    if (isTypesetSnapshotMode(canvasLeft.parentElement)) {
      // Cache key already includes pageNum, so keep existing cache entries valid
      [newLeftSnap, newRightSnap] = await Promise.all([
        captureTypesetSnapshotAsync(canvasLeft.parentElement, 'left', pageW, pageH),
        isDouble && !slotRight.classList.contains('hidden-slot')
          ? captureTypesetSnapshotAsync(canvasRight.parentElement, 'right', pageW, pageH)
          : Promise.resolve(null)
      ]);
      if (token !== state.renderToken) return;
    } else {
      newLeftSnap = capturePageSnapshot(canvasLeft.parentElement, 'left', pageW, pageH);
      newRightSnap = isDouble && !slotRight.classList.contains('hidden-slot')
        ? capturePageSnapshot(canvasRight.parentElement, 'right', pageW, pageH)
        : null;
    }

    const spreadW = isDouble ? pageW * 2 : pageW;
    animateCurvedPageTurn(spreadW, pageH, {
      direction,
      isDouble,
      oldLeft: oldLeftSnap,
      oldRight: oldRightSnap,
      newLeft: newLeftSnap,
      newRight: newRightSnap,
      cornerBias
    }, 0, 1280, () => {
      updatePageStacks();
    });
  } else if (direction) {
    cancelFlipAnimation();
    updatePageStacks();
  } else {
    invalidateTypesetSnapCache();
    requestAnimationFrame(() => prewarmTypesetSnapCache());
  }
}

// =========================================================
// INTERACTIVE HUMAN DRAG-TO-FOLD PAGE TURN
// =========================================================
async function startEdgeDrag(side, clientX, clientY) {
  if (!hasActiveBook() || state.isFlipping || state.activeTool === 'eraser') return;
  const totalPages = getTotalPages();
  const isDouble = state.store.settings.spreadMode === 'double';
  const step = isDouble ? 2 : 1;
  const direction = side === 'right' ? 'next' : 'prev';

  if (direction === 'next' && state.currentPage >= totalPages) return;
  if (direction === 'prev' && state.currentPage <= 1) return;

  const targetPage = direction === 'next'
    ? Math.min(totalPages, state.currentPage + step)
    : Math.max(1, state.currentPage - step);

  const spreadRect = bookSpread.getBoundingClientRect();
  const leftSurface = canvasLeft.parentElement;
  const rightSurface = canvasRight.parentElement;
  const pageW = Math.round(parseFloat(leftSurface.style.width) || leftSurface.offsetWidth || 0);
  const pageH = Math.round(parseFloat(leftSurface.style.height) || leftSurface.offsetHeight || 0);
  if (pageW < 40 || pageH < 40) return;

  const spreadW = isDouble ? pageW * 2 : pageW;
  const relY = Math.max(0, Math.min(1, (clientY - spreadRect.top) / Math.max(1, spreadRect.height)));
  const cornerBias = (relY - 0.5) * 1.4;

  const useExactTypeset = isTypesetSnapshotMode(leftSurface);
  let oldLeftSnap = null;
  let oldRightSnap = null;
  if (useExactTypeset) {
    [oldLeftSnap, oldRightSnap] = await Promise.all([
      captureTypesetSnapshotAsync(leftSurface, 'left', pageW, pageH),
      isDouble && !slotRight.classList.contains('hidden-slot')
        ? captureTypesetSnapshotAsync(rightSurface, 'right', pageW, pageH)
        : Promise.resolve(null)
    ]);
  } else {
    oldLeftSnap = capturePageSnapshot(leftSurface, 'left', pageW, pageH);
    oldRightSnap = isDouble && !slotRight.classList.contains('hidden-slot')
      ? capturePageSnapshot(rightSurface, 'right', pageW, pageH)
      : null;
  }

  // Pre-render destination snapshot directly in background while keeping old pages visually frozen on flip canvas
  const prevPage = state.currentPage;
  const ctx = setupFlipCanvas(spreadW, pageH);
  const dragObj = {
    direction,
    isDouble,
    spreadW,
    pageH,
    spreadRect,
    startX: clientX,
    progress: 0,
    targetPage,
    prevPage,
    cornerBias,
    oldLeft: oldLeftSnap,
    oldRight: oldRightSnap,
    newLeft: oldLeftSnap,
    newRight: oldRightSnap,
    ctx,
    ready: false
  };
  state.dragTurn = dragObj;

  drawCurvedPageFoldFrame(ctx, spreadW, pageH, { ...dragObj, progress: 0.04 });

  // Render target pages offscreen in parallel while keeping old pages visually frozen
  const [destLeft, destRight] = getSpreadPages(targetPage);
  const dragZoom = state.zoom;
  state.currentPage = targetPage;

  if (state.bookFormat === 'epub') {
    commitEpubPage(destLeft, typesetLeft, textLeft, annotLeft, canvasLeft, slotLeft);
    if (isDouble) {
      commitEpubPage(destRight, typesetRight, textRight, annotRight, canvasRight, slotRight);
    }
  } else {
    const [leftData, rightData] = await Promise.all([
      preparePageOffscreen(destLeft, dragZoom, isDouble),
      isDouble ? preparePageOffscreen(destRight, dragZoom, isDouble) : Promise.resolve({ empty: true })
    ]);

    if (state.dragTurn !== dragObj || leftData?.cancelled || rightData?.cancelled) {
      if (state.dragTurn !== dragObj) {
        state.currentPage = prevPage;
        await renderCurrentSpread();
      }
      return;
    }

    commitPreparedPage(leftData, canvasLeft, typesetLeft, textLeft, annotLeft, slotLeft, 'left');
    if (isDouble) {
      commitPreparedPage(rightData, canvasRight, typesetRight, textRight, annotRight, slotRight, 'right');
    }
  }

  if (isTypesetSnapshotMode(canvasLeft.parentElement)) {
    invalidateTypesetSnapCache();
    [dragObj.newLeft, dragObj.newRight] = await Promise.all([
      captureTypesetSnapshotAsync(canvasLeft.parentElement, 'left', pageW, pageH),
      isDouble && !slotRight.classList.contains('hidden-slot')
        ? captureTypesetSnapshotAsync(canvasRight.parentElement, 'right', pageW, pageH)
        : Promise.resolve(null)
    ]);
  } else {
    dragObj.newLeft = capturePageSnapshot(canvasLeft.parentElement, 'left', pageW, pageH);
    dragObj.newRight = isDouble && !slotRight.classList.contains('hidden-slot')
      ? capturePageSnapshot(canvasRight.parentElement, 'right', pageW, pageH)
      : null;
  }
  dragObj.prevPage = prevPage;
  dragObj.ready = true;
  drawCurvedPageFoldFrame(ctx, spreadW, pageH, { ...dragObj, progress: dragObj.progress });
}

window.addEventListener('pointermove', (e) => {
  const drag = state.dragTurn;
  if (!drag) return;

  const dx = drag.direction === 'next' ? (drag.startX - e.clientX) : (e.clientX - drag.startX);
  const span = Math.max(120, drag.spreadRect.width * 0.72);
  drag.progress = Math.max(0.01, Math.min(0.99, dx / span));
  drawCurvedPageFoldFrame(drag.ctx, drag.spreadW, drag.pageH, drag);
});

window.addEventListener('pointerup', async () => {
  const drag = state.dragTurn;
  if (!drag) return;
  state.dragTurn = null;

  // Handle super-fast click before background page load finished
  if (!drag.ready) {
    cancelFlipAnimation();
    return;
  }

  const shouldComplete = drag.progress >= 0.28;
  const duration = Math.max(380, Math.round((shouldComplete ? (1 - drag.progress) : drag.progress) * 980));

  if (shouldComplete) {
    playPageTurnSound({ direction: drag.direction || 'next' });
    const [leftNum, rightNum] = getSpreadPages();
    pageJumpInput.value = rightNum ? `${leftNum}–${rightNum}` : `${leftNum}`;
    updateBookmarkButtonState();
    const book = state.store.books[state.currentBookId];
    if (book) {
      book.lastPage = state.currentPage;
      persistStore();
    }
    animateCurvedPageTurn(drag.spreadW, drag.pageH, drag, drag.progress, duration, () => {
      updatePageStacks();
    });
  } else {
    playPageTurnSound({ direction: drag.direction || 'next', soft: true });
    // Gently unfurl back to the current page
    animateCurvedPageTurn(drag.spreadW, drag.pageH, { ...drag, reverseToZero: true }, drag.progress, duration, async () => {
      if (drag.prevPage && drag.ready) {
        state.currentPage = drag.prevPage;
        await renderCurrentSpread();
      }
    });
  }
});

document.querySelector('.drag-right').addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  startEdgeDrag('right', e.clientX, e.clientY);
});

document.querySelector('.drag-left').addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  startEdgeDrag('left', e.clientX, e.clientY);
});

// =========================================================
// HIGHLIGHTING, UNDERLINING & ERASER
// =========================================================
function getBookAnnotations(pageNum) {
  const book = state.store.books[state.currentBookId];
  if (!book) return [];
  if (!book.annotations) book.annotations = {};
  if (!book.annotations[pageNum]) book.annotations[pageNum] = [];
  return book.annotations[pageNum];
}

function renderAnnotationsForPage(pageNum, container) {
  container.innerHTML = '';
  const list = getBookAnnotations(pageNum);

  for (const item of list) {
    for (const r of item.rects) {
      const div = document.createElement('div');
      div.className = `annot-rect ${item.type}`;
      div.style.left = `${r.x * 100}%`;
      div.style.top = `${r.y * 100}%`;
      div.style.width = `${r.w * 100}%`;
      div.style.height = `${r.h * 100}%`;
      div.dataset.annotId = item.id;
      div.dataset.pageNum = String(pageNum);

      div.addEventListener('click', (e) => {
        if (state.activeTool !== 'eraser') return;
        e.stopPropagation();
        deleteAnnotation(pageNum, item.id);
      });

      container.appendChild(div);
    }
  }
}

function deleteAnnotation(pageNum, annotId) {
  const list = getBookAnnotations(pageNum);
  const idx = list.findIndex((a) => a.id === annotId);
  if (idx === -1) return;
  const [removed] = list.splice(idx, 1);
  state.undoStack.push({ action: 'delete', pageNum, item: removed });
  persistStore();
  refreshVisibleAnnotations();
  showToast('Annotation removed');
}

function refreshVisibleAnnotations() {
  const leftPage = Number(canvasLeft.parentElement.dataset.pageNumber);
  const rightPage = Number(canvasRight.parentElement.dataset.pageNumber);
  if (leftPage) renderAnnotationsForPage(leftPage, annotLeft);
  if (rightPage && state.store.settings.spreadMode === 'double') {
    renderAnnotationsForPage(rightPage, annotRight);
  }
}

function handleTextSelectionAnnotation() {
  if (state.activeTool === 'select' || state.activeTool === 'eraser') return;
  if (document.body.classList.contains('custom-font-active')) {
    showToast('Switch font to Original PDF to save highlights');
    return;
  }

  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

  const range = selection.getRangeAt(0);
  const containerNode = range.commonAncestorContainer.nodeType === 1
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;

  const surface = containerNode ? containerNode.closest('.paper-surface') : null;
  if (!surface) return;

  const pageNum = Number(surface.dataset.pageNumber);
  if (!pageNum) return;

  const surfaceRect = surface.getBoundingClientRect();
  const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 2 && r.height > 2);
  if (clientRects.length === 0) return;

  const normalizedRects = clientRects.map((r) => ({
    x: (r.left - surfaceRect.left) / surfaceRect.width,
    y: (r.top - surfaceRect.top) / surfaceRect.height,
    w: r.width / surfaceRect.width,
    h: r.height / surfaceRect.height
  }));

  const newAnnot = {
    id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: state.activeTool,
    rects: normalizedRects
  };

  getBookAnnotations(pageNum).push(newAnnot);
  state.undoStack.push({ action: 'add', pageNum, item: newAnnot });
  selection.removeAllRanges();
  persistStore();
  refreshVisibleAnnotations();
}

function undoLastAnnotation() {
  const last = state.undoStack.pop();
  if (!last) {
    showToast('Nothing to undo');
    return;
  }
  const list = getBookAnnotations(last.pageNum);
  if (last.action === 'add') {
    const idx = list.findIndex((a) => a.id === last.item.id);
    if (idx !== -1) list.splice(idx, 1);
  } else if (last.action === 'delete') {
    list.push(last.item);
  }
  persistStore();
  refreshVisibleAnnotations();
  showToast('Undid last change');
}

// =========================================================
// TOC, BOOKMARKS & SEARCH
// =========================================================
async function loadTableOfContents() {
  tocList.innerHTML = '';

  if (state.bookFormat === 'epub' && state.epubDoc) {
    const items = state.epubDoc.toc || [];
    if (items.length === 0) {
      tocList.innerHTML = '<div class="search-status">No table of contents in this EPUB.</div>';
      return;
    }
    for (const item of items) {
      const btn = document.createElement('button');
      btn.className = 'list-item';
      btn.textContent = item.title;
      btn.addEventListener('click', () => {
        const target = state.epubDoc.chapterStartPages?.[item.chapterIndex] || 1;
        goToPage(target, target >= state.currentPage ? 'next' : 'prev');
      });
      tocList.appendChild(btn);
    }
    return;
  }

  const outline = await state.pdfDoc.getOutline();
  if (!outline || outline.length === 0) {
    tocList.innerHTML = '<div class="search-status">No table of contents in this PDF.</div>';
    return;
  }

  async function appendItems(items, depth = 0) {
    for (const item of items) {
      const btn = document.createElement('button');
      btn.className = 'list-item';
      btn.style.paddingLeft = `${10 + depth * 14}px`;
      btn.textContent = item.title;
      btn.addEventListener('click', async () => {
        try {
          let dest = item.dest;
          if (typeof dest === 'string') {
            dest = await state.pdfDoc.getDestination(dest);
          }
          if (Array.isArray(dest) && dest[0]) {
            const pageIdx = await state.pdfDoc.getPageIndex(dest[0]);
            goToPage(pageIdx + 1, pageIdx + 1 >= state.currentPage ? 'next' : 'prev');
          }
        } catch (err) {
          console.error(err);
        }
      });
      tocList.appendChild(btn);
      if (item.items && item.items.length > 0) {
        await appendItems(item.items, depth + 1);
      }
    }
  }

  await appendItems(outline);
}

function updateBookmarkButtonState() {
  const book = state.store.books[state.currentBookId];
  if (!book) return;
  const isSaved = (book.bookmarks || []).includes(state.currentPage);
  btnBookmark.classList.toggle('bookmarked', isSaved);
}

function toggleBookmark() {
  const book = state.store.books[state.currentBookId];
  if (!book) return;
  if (!book.bookmarks) book.bookmarks = [];
  const idx = book.bookmarks.indexOf(state.currentPage);
  if (idx === -1) {
    book.bookmarks.push(state.currentPage);
    book.bookmarks.sort((a, b) => a - b);
    showToast(`Bookmarked page ${state.currentPage}`);
  } else {
    book.bookmarks.splice(idx, 1);
    showToast(`Removed bookmark on page ${state.currentPage}`);
  }
  persistStore();
  updateBookmarkButtonState();
  renderBookmarksList();
}

function renderBookmarksList() {
  bookmarksList.innerHTML = '';
  const book = state.store.books[state.currentBookId];
  const marks = book?.bookmarks || [];
  if (marks.length === 0) {
    bookmarksList.innerHTML = '<div class="search-status">No bookmarks yet. Press B to bookmark a page.</div>';
    return;
  }
  for (const p of marks) {
    const btn = document.createElement('button');
    btn.className = 'list-item';
    btn.textContent = `Page ${p}`;
    btn.addEventListener('click', () => goToPage(p, p >= state.currentPage ? 'next' : 'prev'));
    bookmarksList.appendChild(btn);
  }
}

async function runPdfSearch() {
  const query = searchInput.value.trim().toLowerCase();
  searchResults.innerHTML = '';
  if (!query || !hasActiveBook()) return;

  searchStatus.textContent = 'Searching book...';
  let hits = 0;

  if (state.bookFormat === 'epub' && state.epubDoc) {
    for (let i = 0; i < state.epubDoc.pages.length; i++) {
      const pg = state.epubDoc.pages[i];
      const text = (pg.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const idx = text.toLowerCase().indexOf(query);
      if (idx !== -1) {
        hits++;
        const start = Math.max(0, idx - 32);
        const snippet = text.slice(start, idx + query.length + 52);
        const pNum = i + 1;
        const btn = document.createElement('button');
        btn.className = 'list-item';
        btn.innerHTML = `<strong>Page ${pNum}</strong><small>...${escapeHtml(snippet)}...</small>`;
        btn.addEventListener('click', () => goToPage(pNum, pNum >= state.currentPage ? 'next' : 'prev'));
        searchResults.appendChild(btn);
        if (hits >= 80) break;
      }
    }
    searchStatus.textContent = hits === 0 ? 'No matches found.' : `Found ${hits} matching page${hits === 1 ? '' : 's'}.`;
    return;
  }

  for (let p = 1; p <= state.pdfDoc.numPages; p++) {
    const page = await state.pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const fullText = content.items.map((it) => it.str).join(' ');
    const idx = fullText.toLowerCase().indexOf(query);
    if (idx !== -1) {
      hits++;
      const start = Math.max(0, idx - 32);
      const snippet = fullText.slice(start, idx + query.length + 52);
      const btn = document.createElement('button');
      btn.className = 'list-item';
      btn.innerHTML = `<strong>Page ${p}</strong><small>...${escapeHtml(snippet)}...</small>`;
      btn.addEventListener('click', () => goToPage(p, p >= state.currentPage ? 'next' : 'prev'));
      searchResults.appendChild(btn);
      if (hits >= 80) break;
    }
  }

  searchStatus.textContent = hits === 0 ? 'No matches found.' : `Found ${hits} matching page${hits === 1 ? '' : 's'}.`;
}

// =========================================================
// NAVIGATION & EVENTS
// =========================================================
function goToPage(pageNum, direction = null) {
  if (!hasActiveBook()) return;
  const total = getTotalPages();
  const clamped = Math.min(Math.max(1, pageNum), total);
  if (clamped === state.currentPage && direction) return;
  const prevPage = state.currentPage;
  state.currentPage = clamped;
  // Play synchronously inside the user click/keydown gesture so browsers never block audio
  if (direction || clamped !== prevPage) {
    playPageTurnSound({ direction: direction || (clamped >= prevPage ? 'next' : 'prev') });
  }
  renderCurrentSpread(direction, direction === 'next' ? 0.45 : -0.45);
}

function nextSpread() {
  if (!hasActiveBook()) return;
  const total = getTotalPages();
  const step = state.store.settings.spreadMode === 'double' ? 2 : 1;
  if (state.currentPage + step <= total) {
    goToPage(state.currentPage + step, 'next');
  } else if (state.currentPage < total) {
    goToPage(total, 'next');
  }
}

function prevSpread() {
  if (!hasActiveBook()) return;
  const step = state.store.settings.spreadMode === 'double' ? 2 : 1;
  if (state.currentPage > 1) {
    goToPage(Math.max(1, state.currentPage - step), 'prev');
  }
}

function openSidebarTab(tabName) {
  sidebar.classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
}

// Wire UI Events
document.getElementById('btn-open-pdf-lib').addEventListener('click', openPdfViaDialog);

document.getElementById('btn-lib-shelf-focus').addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = libIndexPanel.classList.contains('hidden');
  libIndexPanel.classList.toggle('hidden');
  if (willOpen) {
    renderLibraryIndexPanel();
    libPanelSearchInput.focus();
  }
});

document.getElementById('btn-close-lib-panel').addEventListener('click', () => {
  libIndexPanel.classList.add('hidden');
});

libPanelSearchInput.addEventListener('input', (e) => {
  const val = e.target.value;
  libraryFilterQuery = val.trim().toLowerCase();
  libSearchInput.value = val;
  renderLibrary();
});

libPanelSearchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    libIndexPanel.classList.add('hidden');
    libPanelSearchInput.blur();
  } else if (e.key === 'Enter') {
    const entries = getSortedLibraryEntries();
    if (entries.length > 0) {
      libIndexPanel.classList.add('hidden');
      openStoredBook(entries[0]);
    }
  }
});

document.addEventListener('click', (e) => {
  if (
    !libIndexPanel.classList.contains('hidden') &&
    !libIndexPanel.contains(e.target) &&
    !e.target.closest('#btn-lib-shelf-focus')
  ) {
    libIndexPanel.classList.add('hidden');
  }
});

// Horizontal wheel & drag ported directly from reference shelf.js
libraryRackViewport.addEventListener('wheel', (e) => {
  if (rackCarousel.items.length < 2) return;
  const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(rawDelta) < 0.5) return;
  e.preventDefault();
  rackCarousel.gliding = false;
  rackCarousel.pTarget = Math.max(-0.35, Math.min(rackCarousel.items.length - 1 + 0.35, rackCarousel.pTarget + rawDelta * 0.0042));
  clearTimeout(rackCarousel.wheelTimer);
  rackCarousel.wheelTimer = setTimeout(() => {
    setRackTargetU(Math.round(rackCarousel.pTarget), false);
  }, 140);
  ensureRackRaf();
}, { passive: false });

let rackDrag = null;
libraryRackViewport.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || rackCarousel.items.length < 2) return;
  clearTimeout(rackCarousel.wheelTimer);
  rackDrag = {
    startX: e.clientX,
    lastX: e.clientX,
    lastTime: performance.now(),
    vx: 0,
    dragP0: rackCarousel.pTarget,
    moved: false
  };
});
window.addEventListener('pointermove', (e) => {
  if (!rackDrag) return;
  const now = performance.now();
  const dxTotal = e.clientX - rackDrag.startX;
  const dtSeg = Math.max(0.001, (now - rackDrag.lastTime) / 1000);
  rackDrag.vx = (e.clientX - rackDrag.lastX) / dtSeg;
  rackDrag.lastX = e.clientX;
  rackDrag.lastTime = now;
  if (Math.abs(dxTotal) > 6) {
    rackDrag.moved = true;
    rackCarousel.dragging = true;
    rackCarousel.gliding = false;
    libraryRackViewport.classList.add('is-dragging');
  }
  if (rackDrag.moved) {
    const pitchPx = 72;
    rackCarousel.pTarget = Math.max(-0.45, Math.min(rackCarousel.items.length - 1 + 0.45, rackDrag.dragP0 - dxTotal / pitchPx));
    ensureRackRaf();
  }
});
window.addEventListener('pointerup', () => {
  if (rackDrag && rackDrag.moved) {
    rackCarousel.dragging = false;
    libraryRackViewport.classList.remove('is-dragging');
    const fling = -rackDrag.vx / 72; // books per second
    setRackTargetU(Math.round(rackCarousel.pTarget + fling * 0.22), false);
    // Prevent click on a book spine right after a horizontal drag scroll
    const blockClick = (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    libraryRackViewport.addEventListener('click', blockClick, { capture: true, once: true });
    setTimeout(() => libraryRackViewport.removeEventListener('click', blockClick, { capture: true }), 40);
  }
  rackDrag = null;
});

document.getElementById('btn-lib-search').addEventListener('click', () => {
  libSearchWrap.classList.toggle('hidden');
  if (!libSearchWrap.classList.contains('hidden')) {
    libSearchInput.focus();
  } else {
    libSearchInput.value = '';
    libraryFilterQuery = '';
    renderLibrary();
  }
});

libSearchInput.addEventListener('input', (e) => {
  const val = e.target.value;
  libraryFilterQuery = val.trim().toLowerCase();
  libPanelSearchInput.value = val;
  renderLibrary();
});

document.getElementById('btn-lib-sort').addEventListener('click', () => {
  librarySortMode = librarySortMode === 'recent' ? 'title' : 'recent';
  renderLibrary();
  showToast(librarySortMode === 'title' ? 'Sorted by Title (A–Z)' : 'Sorted by Recently Opened');
});

function closeLibAmbienceDropdown() {
  libAmbienceDropdown.classList.add('hidden');
  btnLibAmbience.setAttribute('aria-expanded', 'false');
}

btnLibAmbience.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = libAmbienceDropdown.classList.contains('hidden');
  libAmbienceDropdown.classList.toggle('hidden');
  btnLibAmbience.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
});

libAmbienceDropdown.querySelectorAll('[data-ambience]').forEach((btn) => {
  btn.addEventListener('click', () => {
    closeLibAmbienceDropdown();
  });
});

document.addEventListener('click', (e) => {
  if (
    !libAmbienceDropdown.classList.contains('hidden') &&
    !libAmbienceDropdown.contains(e.target) &&
    !btnLibAmbience.contains(e.target)
  ) {
    closeLibAmbienceDropdown();
  }
});

document.getElementById('btn-back-library').addEventListener('click', () => {
  cancelFlipAnimation();
  clearBookOpenAnimation();
  if (state.currentBookId) featuredBookId = state.currentBookId;
  state.zoom = 1.0;
  state.panX = 0;
  state.panY = 0;
  applySceneTransform(false);
  document.body.classList.remove('zoomed-immersive', 'reveal-top-bar', 'reveal-bottom-dock');
  document.body.classList.add('view-library');
  readerView.classList.remove('active');
  libraryView.classList.add('active');
  sidebar.classList.add('hidden');
  ambiencePopover.classList.add('hidden');
  appearancePopover.classList.add('hidden');
  renderLibrary();
});

// Click anywhere on opening animation to skip smoothly (once pages are ready)
bookOpenOverlay.addEventListener('click', () => {
  if (bookOpenOverlay.classList.contains('opening')) {
    skipToOpenReader();
  }
});

// Edge-hover reveal for auto-hidden bars when zoomed in (> 100%)
window.addEventListener('mousemove', (e) => {
  if (!document.body.classList.contains('zoomed-immersive')) return;
  const anyPopoverOpen = !ambiencePopover.classList.contains('hidden') || !appearancePopover.classList.contains('hidden') || !sidebar.classList.contains('hidden');
  document.body.classList.toggle('reveal-top-bar', anyPopoverOpen || e.clientY <= 48);
  document.body.classList.toggle('reveal-bottom-dock', e.clientY >= window.innerHeight - 62);
});

// Natural middle-click or Alt+drag panning across zoomed whole-interface scene
bookStage.addEventListener('pointerdown', (e) => {
  if (state.zoom <= 1.0) return;
  if (e.button === 1 || (e.button === 0 && e.altKey)) {
    e.preventDefault();
    document.body.classList.add('zoom-panning');
    panDrag = {
      startX: e.clientX,
      startY: e.clientY,
      panX: state.panX,
      panY: state.panY
    };
  }
});

window.addEventListener('pointermove', (e) => {
  if (!panDrag) return;
  state.panX = panDrag.panX + (e.clientX - panDrag.startX);
  state.panY = panDrag.panY + (e.clientY - panDrag.startY);
  applySceneTransform(false);
});

window.addEventListener('pointerup', () => {
  if (!panDrag) return;
  panDrag = null;
  document.body.classList.remove('zoom-panning');
});

document.getElementById('btn-prev').addEventListener('click', prevSpread);
document.getElementById('btn-next').addEventListener('click', nextSpread);
document.getElementById('btn-bookmark').addEventListener('click', toggleBookmark);
document.getElementById('btn-undo').addEventListener('click', undoLastAnnotation);

document.getElementById('btn-spread-toggle').addEventListener('click', () => {
  const nextMode = state.store.settings.spreadMode === 'double' ? 'single' : 'double';
  applySpreadMode(nextMode);
  showToast(nextMode === 'double' ? 'Two-page book spread' : 'Single-page view');
});

document.getElementById('btn-zoom-in').addEventListener('click', (e) => {
  const delta = e.shiftKey ? 0.01 : 0.05;
  setZoom(state.zoom + delta, true);
});

document.getElementById('btn-zoom-out').addEventListener('click', (e) => {
  const delta = e.shiftKey ? 0.01 : 0.05;
  setZoom(state.zoom - delta, true);
});

function commitZoomInput() {
  const parsed = parseInt(zoomInput.value, 10);
  if (!Number.isNaN(parsed)) {
    setZoom(parsed / 100, true);
  } else {
    zoomInput.value = String(Math.round(state.zoom * 100));
  }
}

zoomInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    commitZoomInput();
    zoomInput.blur();
  }
});
zoomInput.addEventListener('change', commitZoomInput);

window.addEventListener('wheel', (e) => {
  if (!readerView.classList.contains('active')) return;
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    const step = e.shiftKey ? 0.01 : 0.03;
    setZoom(state.zoom + (e.deltaY < 0 ? step : -step), true, false);
    return;
  }
  // Natural wheel/trackpad panning when zoomed in (> 100%)
  if (state.zoom > 1.0 && !e.target.closest('.sidebar') && !e.target.closest('.popover')) {
    e.preventDefault();
    state.panX -= e.deltaX;
    state.panY -= e.deltaY;
    applySceneTransform(false);
  }
}, { passive: false });

document.getElementById('btn-ambience-popover').addEventListener('click', (e) => {
  e.stopPropagation();
  appearancePopover.classList.add('hidden');
  ambiencePopover.classList.toggle('hidden');
});

document.getElementById('btn-appearance-popover').addEventListener('click', (e) => {
  e.stopPropagation();
  ambiencePopover.classList.add('hidden');
  appearancePopover.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
  if (!ambiencePopover.contains(e.target) && !e.target.closest('#btn-ambience-popover')) {
    ambiencePopover.classList.add('hidden');
  }
  if (!appearancePopover.contains(e.target) && !e.target.closest('#btn-appearance-popover')) {
    appearancePopover.classList.add('hidden');
  }
});

document.querySelectorAll('[data-ambience]').forEach((btn) => {
  btn.addEventListener('click', () => applyAmbience(btn.dataset.ambience));
});

document.querySelectorAll('[data-table]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyTableBg(btn.dataset.table);
    const name = btn.textContent.trim();
    showToast(`${name} Table`);
  });
});

document.querySelectorAll('[data-paper]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyPageTheme(btn.dataset.paper);
    const label = PAPER_PROFILES[btn.dataset.paper]?.label || 'Paper updated';
    showToast(label);
  });
});

fontSelect.addEventListener('change', (e) => {
  applyFontFamily(e.target.value);
  const label = e.target.options[e.target.selectedIndex]?.text || 'Font updated';
  showToast(label);
});

fontSizeSlider.addEventListener('input', (e) => applyFontSize(e.target.value));
intensitySlider.addEventListener('input', (e) => applyLightIntensity(e.target.value));
if (pageSoundToggle) {
  pageSoundToggle.addEventListener('change', (e) => {
    applyPageSoundSettings(e.target.checked, state.store.settings.pageTurnVolume);
    if (e.target.checked) playPageTurnSound({ direction: 'next' });
  });
}
if (pageSoundVolumeSlider) {
  pageSoundVolumeSlider.addEventListener('input', (e) => {
    applyPageSoundSettings(state.store.settings.pageTurnSound, e.target.value);
  });
  pageSoundVolumeSlider.addEventListener('change', () => {
    if (state.store.settings.pageTurnSound) {
      playPageTurnSound({ direction: 'next' });
    }
  });
}

document.querySelectorAll('.tool-btn').forEach((btn) => {
  btn.addEventListener('click', () => setActiveTool(btn.dataset.tool));
});

document.getElementById('btn-toggle-toc').addEventListener('click', () => {
  if (!sidebar.classList.contains('hidden') && document.getElementById('tab-toc').classList.contains('active')) {
    sidebar.classList.add('hidden');
  } else {
    openSidebarTab('toc');
  }
});

document.getElementById('btn-toggle-search').addEventListener('click', () => {
  openSidebarTab('search');
  searchInput.focus();
});

document.getElementById('btn-close-sidebar').addEventListener('click', () => {
  sidebar.classList.add('hidden');
});

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => openSidebarTab(btn.dataset.tab));
});

document.getElementById('btn-run-search').addEventListener('click', runPdfSearch);
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runPdfSearch();
});

pageJumpInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const parsed = parseInt(pageJumpInput.value, 10);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed, parsed >= state.currentPage ? 'next' : 'prev');
    }
    pageJumpInput.blur();
  }
});

document.addEventListener('mouseup', () => {
  setTimeout(handleTextSelectionAnnotation, 10);
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

window.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.pdf') && !lower.endsWith('.epub')) {
    showToast('Please drop a .pdf or .epub file');
    return;
  }
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const storedKey = window.folioAPI.saveDroppedFile
    ? await window.folioAPI.saveDroppedFile(file.name, bytes)
    : (file.path || file.name);
  if (lower.endsWith('.epub')) {
    const res = await window.folioAPI.parseEpubBuffer(file.name, bytes);
    if (res.error) {
      showToast(res.error);
      return;
    }
    await openEpubDocument(storedKey, file.name, res.epub);
  } else {
    await openPdfBuffer(storedKey, file.name, bytes);
  }
});

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (!bookOpenOverlay.classList.contains('hidden')) {
    if (e.key === 'Escape' && bookOpenOverlay.classList.contains('opening')) {
      skipToOpenReader();
    }
    return;
  }

  if (libraryView.classList.contains('active')) {
    if (e.key === 'Escape' && !libAmbienceDropdown.classList.contains('hidden')) {
      closeLibAmbienceDropdown();
      return;
    }
    if (e.key === 'Escape' && !libIndexPanel.classList.contains('hidden')) {
      libIndexPanel.classList.add('hidden');
      return;
    }
    const entries = getSortedLibraryEntries();
    if (entries.length > 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const t = performance.now();
      if (t - rackCarousel.lastStep < 150) return;
      rackCarousel.lastStep = t;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      clearTimeout(rackCarousel.wheelTimer);
      setRackTargetU(Math.round(rackCarousel.pTarget) + dir, false);
    } else if (entries.length > 0 && e.key === 'Enter') {
      const book = entries.find((b) => b.id === featuredBookId) || entries[0];
      openStoredBook(book);
    }
  }

  if (readerView.classList.contains('active')) {
    if (e.key === 'Escape') {
      if (!bookOpenOverlay.classList.contains('hidden')) {
        if (bookOpenOverlay.classList.contains('opening')) {
          skipToOpenReader();
        }
      } else if (document.body.classList.contains('zoomed-immersive')) {
        setZoom(1.0, true);
      }
      return;
    }
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      nextSpread();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevSpread();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      openSidebarTab('search');
      searchInput.focus();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoLastAnnotation();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      setZoom(state.zoom + (e.shiftKey ? 0.01 : 0.05), true);
    } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
      e.preventDefault();
      setZoom(state.zoom - (e.shiftKey ? 0.01 : 0.05), true);
    } else if ((e.ctrlKey || e.metaKey) && e.key === '0') {
      e.preventDefault();
      setZoom(1.0, true);
    } else if (e.key.toLowerCase() === 'b') {
      toggleBookmark();
    } else if (e.key === '1') {
      setActiveTool('select');
    } else if (e.key === '2') {
      setActiveTool('highlight-yellow');
    } else if (e.key === '3') {
      setActiveTool('highlight-pink');
    } else if (e.key === '4') {
      setActiveTool('highlight-green');
    } else if (e.key === '5') {
      setActiveTool('underline-ink');
    } else if (e.key === '6') {
      setActiveTool('eraser');
    }
  }

  if (e.key.toLowerCase() === 'l') {
    cycleAmbience();
  }
});

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (libraryView.classList.contains('active') && rackCarousel.items.length > 0) {
      applyRackCarouselFrame();
    }
    if (hasActiveBook() && readerView.classList.contains('active')) {
      cancelFlipAnimation();
      if (state.bookFormat === 'epub' && state.epubDoc) {
        const box = computeBookPageBox(state.store.settings.spreadMode === 'double');
        const count = paginateEpubDoc(state.epubDoc, box.cssW, box.cssH);
        state.currentPage = Math.min(state.currentPage, count);
        pageTotalLabel.textContent = `/ ${count}`;
      }
      renderCurrentSpread();
    }
  }, 180);
});

// Initialize App
(async function init() {
  state.store = await window.folioAPI.loadStore();
  ensureSettings();
  applyAmbience(state.store.settings.ambience);
  applyLightIntensity(state.store.settings.intensity);
  applyPageTheme(state.store.settings.pageTheme);
  applyTableBg(state.store.settings.tableBg || 'walnut');
  applyPageSoundSettings(state.store.settings.pageTurnSound !== false, state.store.settings.pageTurnVolume);
  applyFontSize(state.store.settings.fontSize);
  applyFontFamily(state.store.settings.fontFamily);
  document.body.dataset.spread = state.store.settings.spreadMode;
  updateBookPerspective();
  renderLibrary();
  window.folioState = state;
  window.folioRenderLibrary = renderLibrary;
  window.folioSetFeaturedBookId = (id) => { featuredBookId = id; };
  window.folioApplyAmbience = applyAmbience;
  window.folioPersistStore = persistStore;
  window.folioControls = {
    applyAmbience,
    applyLightIntensity,
    applyTableBg,
    applyPageTheme,
    applyFontFamily,
    applyFontSize,
    applyPageSoundSettings,
    setSpreadMode(mode) {
      const m = mode === 'single' ? 'single' : 'double';
      state.store.settings.spreadMode = m;
      document.body.dataset.spread = m;
      persistStore();
    }
  };
  if (typeof window.openRacksView === 'function') {
    window.openRacksView();
  }
})();
