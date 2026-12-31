/* Scrollable Wooden Category Racks Controller
   - Video-exact continuous 3D horizontal depth-carousel (spring-damped translateX/scale/blur)
   - Video-exact vertical floor gliding inside fixed wooden cabinet frame (zero native scrollbars!)
   - Global instant search on landing page across ALL categories, floors, and uploaded books
   - Authentic vintage hardcover designs (Folio Society / Victorian Gilt / Penguin Clothbound / Osprey Campaign)
   - Original cover artwork (coverDataUrl) always overrides onto rack covers, conveyor belt & 3D open cover! */
(function () {
  'use strict';

  const RACK_STATE = {
    data: window.loadRacksData(),
    activeCatIdx: 0,
    activeFloor: null,
    // Horizontal spring carousel state
    hPos: 0,
    hTarget: 0,
    hVel: 0,
    hRaf: null,
    hDragging: false,
    hMoved: false,
    hDragStartX: 0,
    hDragStartPos: 0,
    // Vertical floor scroll state per bookcase index
    vPos: {},      // { [catIdx]: px }
    vTarget: {},   // { [catIdx]: px }
    vVel: {},      // { [catIdx]: px/s }
    vTimer: null
  };
  window.folioRacksState = RACK_STATE;

  const initIdx = RACK_STATE.data.categories.findIndex((c) => c.id === RACK_STATE.data.activeCategoryId);
  RACK_STATE.activeCatIdx = initIdx >= 0 ? initIdx : 0;
  RACK_STATE.hPos = RACK_STATE.activeCatIdx;
  RACK_STATE.hTarget = RACK_STATE.activeCatIdx;

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function uid(p) {
    return `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function persistRacks() {
    const cat = RACK_STATE.data.categories[RACK_STATE.activeCatIdx];
    if (cat) RACK_STATE.data.activeCategoryId = cat.id;
    window.saveRacksData(RACK_STATE.data);
  }

  function getEmblemHtml(idx) {
    if (Array.isArray(window.VINTAGE_EMBLEMS) && window.VINTAGE_EMBLEMS.length) {
      return window.VINTAGE_EMBLEMS[(Number(idx) || 0) % window.VINTAGE_EMBLEMS.length];
    }
    return '';
  }

  function getDesignClass(cat, bk) {
    if (bk?.designClass) return bk.designClass;
    const catName = String(cat?.name || '').toLowerCase();
    if (catName.includes('military') || catName.includes('history')) return 'design-campaign';
    if (catName.includes('literature') || catName.includes('personal')) return 'design-clothbound';
    return '';
  }

  // Pull real original coverDataUrl from either web-app store or racks metadata
  function getBookRealCover(bk) {
    const storeBk = window.folioState?.store?.books?.[bk.id];
    return storeBk?.coverDataUrl || bk.coverDataUrl || null;
  }

  // ---- Ensure starter demo books exist in web-app's state.store.books ----
  function syncBooksIntoFolioStore(floor) {
    if (!window.folioState?.store?.books) return [];
    const booksMap = window.folioState.store.books;
    const ids = [];

    for (const bk of floor.books || []) {
      ids.push(bk.id);
      if (!booksMap[bk.id]) {
        booksMap[bk.id] = {
          id: bk.id,
          filePath: bk.id,
          format: bk.format || 'epub',
          title: bk.title,
          subtitle: bk.subtitle || '',
          author: bk.author || '',
          numPages: bk.numPages || 220,
          lastPage: 1,
          lastOpened: 0,
          coverClass: bk.coverClass,
          spineClass: bk.spineClass,
          emblemIndex: bk.emblemIndex,
          coverDataUrl: bk.coverDataUrl || null,
          floorId: floor.id,
          bookmarks: [],
          annotations: {}
        };
      } else {
        booksMap[bk.id].floorId = floor.id;
        if (!booksMap[bk.id].coverClass && bk.coverClass) booksMap[bk.id].coverClass = bk.coverClass;
        if (!booksMap[bk.id].spineClass && bk.spineClass) booksMap[bk.id].spineClass = bk.spineClass;
        if (booksMap[bk.id].emblemIndex == null && bk.emblemIndex != null) booksMap[bk.id].emblemIndex = bk.emblemIndex;
        if (!booksMap[bk.id].author && bk.author) booksMap[bk.id].author = bk.author;
        if (!booksMap[bk.id].coverDataUrl && bk.coverDataUrl) booksMap[bk.id].coverDataUrl = bk.coverDataUrl;
      }
    }
    return ids;
  }

  // ---- Register uploaded PDF/EPUB directly onto active rack floor ----
  window.folioRegisterUploadedBookToFloor = function (bookId, bookMeta) {
    const target = RACK_STATE.activeFloor;
    let cat = RACK_STATE.data.categories[RACK_STATE.activeCatIdx];
    let floor = null;

    if (target) {
      cat = RACK_STATE.data.categories.find((c) => c.id === target.catId) || cat;
      floor = cat?.floors?.find((f) => f.id === target.floorId);
    }
    if (!floor && cat?.floors?.length) floor = cat.floors[0];
    if (!floor) return;

    const existing = floor.books.find((b) => b.id === bookId);
    if (!existing) {
      const classes = ['cover-taupe', 'cover-burgundy', 'cover-forest', 'cover-navy', 'cover-ochre', 'cover-auburn'];
      const spines = ['spine-classical', 'spine-label', 'spine-artdeco', 'spine-academic', 'spine-victorian', 'spine-minimal'];
      const idx = floor.books.length;
      floor.books.unshift({
        id: bookId,
        title: bookMeta?.title || 'Untitled Book',
        subtitle: (bookMeta?.format || 'PDF').toUpperCase() + ' Edition',
        author: bookMeta?.author || '',
        numPages: bookMeta?.numPages || 200,
        format: bookMeta?.format || 'pdf',
        coverClass: bookMeta?.coverClass || classes[idx % classes.length],
        spineClass: bookMeta?.spineClass || spines[idx % spines.length],
        emblemIndex: idx % 6,
        coverDataUrl: bookMeta?.coverDataUrl || null
      });
      persistRacks();
    } else if (existing) {
      let changed = false;
      if (bookMeta?.coverDataUrl && !existing.coverDataUrl) { existing.coverDataUrl = bookMeta.coverDataUrl; changed = true; }
      if (bookMeta?.numPages && existing.numPages !== bookMeta.numPages) { existing.numPages = bookMeta.numPages; changed = true; }
      if (changed) persistRacks();
    }
    if (window.folioActiveFloorFilter && window.folioActiveFloorFilter.floorId === floor.id) {
      if (!window.folioActiveFloorFilter.bookIds.includes(bookId)) {
        window.folioActiveFloorFilter.bookIds.unshift(bookId);
      }
    }
  };

  // =========================================================================
  // SPRING-DAMPED HORIZONTAL DEPTH-CAROUSEL (matches video 00:02–00:08!)
  // =========================================================================
  function layoutHorizontalCarousel() {
    const host = $('#racks-scroll-host');
    if (!host) return;
    const racks = Array.from(host.querySelectorAll('.wooden-rack'));
    const titles = Array.from($$('#racks-cat-titles .rack-cat-title-btn'));
    const count = racks.length;
    if (!count) return;

    const p = RACK_STATE.hPos;
    const spacing = Math.min(window.innerWidth * 0.64, 730);
    const titleStep = window.innerWidth < 760 ? 190 : 255;

    racks.forEach((el, idx) => {
      const delta = idx - p;
      const absD = Math.abs(delta);
      const tx = delta * spacing;
      const scale = Math.max(0.76, 1 - Math.min(1, absD) * 0.17);
      const blur = Math.min(5.5, absD * 3.8);
      const bright = Math.max(0.62, 1 - Math.min(1, absD) * 0.24);
      const opacity = absD > 1.85 ? 0 : Math.max(0, 1 - Math.max(0, absD - 0.85) * 0.65);

      el.style.transform = `translate3d(calc(-50% + ${tx}px), 0, 0) scale(${scale.toFixed(4)})`;
      el.style.filter = blur < 0.08 ? 'none' : `blur(${blur.toFixed(2)}px) brightness(${bright.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(absD < 0.45 ? 10 : Math.max(1, 8 - Math.round(absD * 2)));
      el.classList.toggle('is-active', absD < 0.45);
    });

    titles.forEach((btn, idx) => {
      const delta = idx - p;
      const absD = Math.abs(delta);
      const tx = delta * titleStep;
      const sc = absD < 0.5 ? 1 : Math.max(0.84, 0.96 - absD * 0.05);
      const op = absD > 2.8 ? 0 : Math.max(0.16, 1 - absD * 0.42);
      btn.style.transform = `translate(calc(-50% + ${tx}px), -50%) scale(${sc.toFixed(3)})`;
      btn.style.opacity = op.toFixed(3);
      btn.classList.toggle('active', absD < 0.45);
    });

    const nearest = Math.max(0, Math.min(count - 1, Math.round(p)));
    if (nearest !== RACK_STATE.activeCatIdx) {
      RACK_STATE.activeCatIdx = nearest;
      persistRacks();
      $$('#racks-dots .racks-dot').forEach((d, i) => d.classList.toggle('active', i === nearest));
    }

    $('#racks-prev')?.classList.toggle('is-hidden', RACK_STATE.hTarget <= 0.01);
    $('#racks-next')?.classList.toggle('is-hidden', RACK_STATE.hTarget >= count - 1.01);
  }

  function startCarouselRaf() {
    if (RACK_STATE.hRaf) return;
    let lastT = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;

      let moving = false;

      // Horizontal spring
      if (!RACK_STATE.hDragging) {
        const diff = RACK_STATE.hTarget - RACK_STATE.hPos;
        const stiffness = 140;
        const damping = 18;
        const accel = diff * stiffness - RACK_STATE.hVel * damping;
        RACK_STATE.hVel += accel * dt;
        RACK_STATE.hPos += RACK_STATE.hVel * dt;
        if (Math.abs(diff) < 0.001 && Math.abs(RACK_STATE.hVel) < 0.002) {
          RACK_STATE.hPos = RACK_STATE.hTarget;
          RACK_STATE.hVel = 0;
        } else {
          moving = true;
        }
      } else {
        moving = true;
      }

      // Vertical spring for each bookcase's internal floor track
      const host = $('#racks-scroll-host');
      if (host) {
        host.querySelectorAll('.wooden-rack').forEach((rackEl) => {
          const ci = Number(rackEl.dataset.catIndex);
          const track = rackEl.querySelector('.wr-floors-track');
          if (!track) return;
          const cur = RACK_STATE.vPos[ci] || 0;
          const tgt = RACK_STATE.vTarget[ci] || 0;
          const vel = RACK_STATE.vVel[ci] || 0;
          const diff = tgt - cur;
          if (Math.abs(diff) > 0.25 || Math.abs(vel) > 0.4) {
            const nextVel = vel + (diff * 150 - vel * 20) * dt;
            const nextPos = cur + nextVel * dt;
            RACK_STATE.vVel[ci] = nextVel;
            RACK_STATE.vPos[ci] = nextPos;
            track.style.transform = `translate3d(0, ${-nextPos.toFixed(2)}px, 0)`;
            track.classList.toggle('is-scrolling', Math.abs(nextVel) > 60);
            moving = true;
          } else {
            RACK_STATE.vPos[ci] = tgt;
            RACK_STATE.vVel[ci] = 0;
            track.style.transform = `translate3d(0, ${-tgt.toFixed(2)}px, 0)`;
            track.classList.remove('is-scrolling');
          }
          // Update vertical pager dots
          const maxScroll = Math.max(0, track.scrollHeight - (rackEl.querySelector('.wr-cabinet-window')?.clientHeight || 400));
          const pagerBtns = rackEl.querySelectorAll('.wr-floor-pager button');
          if (pagerBtns.length > 1 && maxScroll > 0) {
            const ratio = Math.max(0, Math.min(1, (RACK_STATE.vTarget[ci] || 0) / maxScroll));
            const activeDot = Math.round(ratio * (pagerBtns.length - 1));
            pagerBtns.forEach((b, bi) => b.classList.toggle('active', bi === activeDot));
          }
        });
      }

      layoutHorizontalCarousel();
      if (moving) {
        RACK_STATE.hRaf = requestAnimationFrame(tick);
      } else {
        RACK_STATE.hRaf = null;
      }
    };
    RACK_STATE.hRaf = requestAnimationFrame(tick);
  }

  function goToCategory(idx, instant = false) {
    const count = RACK_STATE.data.categories.length;
    const clamped = Math.max(0, Math.min(count - 1, idx));
    RACK_STATE.hTarget = clamped;
    RACK_STATE.activeCatIdx = clamped;
    persistRacks();
    $$('#racks-dots .racks-dot').forEach((d, i) => d.classList.toggle('active', i === clamped));
    if (instant) {
      RACK_STATE.hPos = clamped;
      RACK_STATE.hVel = 0;
      layoutHorizontalCarousel();
    } else {
      startCarouselRaf();
    }
  }

  function scrollFloorsVertically(catIdx, deltaPx) {
    const rackEl = $(`#racks-scroll-host .wooden-rack[data-cat-index="${catIdx}"]`);
    if (!rackEl) return;
    const win = rackEl.querySelector('.wr-cabinet-window');
    const track = rackEl.querySelector('.wr-floors-track');
    if (!win || !track) return;
    const maxScroll = Math.max(0, track.scrollHeight - win.clientHeight);
    if (maxScroll <= 0) return;
    const curTgt = RACK_STATE.vTarget[catIdx] || 0;
    RACK_STATE.vTarget[catIdx] = Math.max(0, Math.min(maxScroll, curTgt + deltaPx));
    startCarouselRaf();
  }

  // =========================================================================
  // RENDER WOODEN BOOKCASES
  // =========================================================================
  function renderRacksView() {
    const host = $('#racks-scroll-host');
    const titlesEl = $('#racks-cat-titles');
    const dotsEl = $('#racks-dots');
    if (!host) return;

    const cats = RACK_STATE.data.categories;
    if (RACK_STATE.activeCatIdx >= cats.length) RACK_STATE.activeCatIdx = Math.max(0, cats.length - 1);
    RACK_STATE.hTarget = RACK_STATE.activeCatIdx;
    RACK_STATE.hPos = RACK_STATE.activeCatIdx;

    // Top editorial serif carousel titles
    titlesEl.innerHTML = '';
    dotsEl.innerHTML = '';
    cats.forEach((cat, idx) => {
      const btn = document.createElement('button');
      btn.className = `rack-cat-title-btn${idx === RACK_STATE.activeCatIdx ? ' active' : ''}`;
      btn.textContent = cat.name;
      btn.addEventListener('click', () => goToCategory(idx));
      titlesEl.appendChild(btn);

      const dot = document.createElement('button');
      dot.className = `racks-dot${idx === RACK_STATE.activeCatIdx ? ' active' : ''}`;
      dot.title = cat.name;
      dot.addEventListener('click', () => goToCategory(idx));
      dotsEl.appendChild(dot);
    });

    // Bookcases
    host.innerHTML = '';
    cats.forEach((cat, ci) => {
      const rackEl = document.createElement('article');
      rackEl.className = `wooden-rack${ci === RACK_STATE.activeCatIdx ? ' is-active' : ''}`;
      rackEl.dataset.catIndex = String(ci);

      const floors = cat.floors || [];
      rackEl.innerHTML = `
        <div class="wr-picture-lamp" aria-hidden="true">
          <div class="wr-lamp-arms"><div class="wr-lamp-arm"></div><div class="wr-lamp-arm"></div></div>
          <div class="wr-lamp-hood"></div>
          <div class="wr-lamp-strip"></div>
          <div class="wr-lamp-cone"></div>
        </div>
        <div class="wr-crown">
          <div class="wr-crown-cap"></div>
          <div class="wr-crown-cove"></div>
          <div class="wr-crown-frieze"></div>
        </div>
        <div class="wr-body">
          <div class="wr-stile left"></div>
          <div class="wr-cabinet-window">
            <div class="wr-floors-track"></div>
            ${floors.length > 2 ? `<div class="wr-floor-pager" aria-label="Floor position"></div>` : ''}
          </div>
          <div class="wr-stile right"></div>
        </div>
      `;

      const track = rackEl.querySelector('.wr-floors-track');
      const pager = rackEl.querySelector('.wr-floor-pager');

      if (pager) {
        floors.forEach((fl, fi) => {
          const b = document.createElement('button');
          b.title = fl.name;
          if (fi === 0) b.classList.add('active');
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            const win = rackEl.querySelector('.wr-cabinet-window');
            const maxScroll = Math.max(0, track.scrollHeight - (win?.clientHeight || 400));
            const ratio = floors.length > 1 ? fi / (floors.length - 1) : 0;
            RACK_STATE.vTarget[ci] = maxScroll * ratio;
            startCarouselRaf();
          });
          pager.appendChild(b);
        });
      }

      floors.forEach((floor) => {
        const flEl = document.createElement('div');
        flEl.className = 'wr-floor';
        flEl.title = `Click to open "${floor.name}" in the 3D conveyor-belt shelf`;

        const row = document.createElement('div');
        row.className = 'wr-floor-books';
        const books = floor.books || [];

        if (!books.length) {
          row.innerHTML = `<div class="wr-empty-floor">Drop a PDF or EPUB here, or click + to add a book</div>`;
        } else {
          const looseBooks = books.filter((b) => !String(b.bundle || '').trim());
          const bundleMap = new Map();
          books.forEach((bk) => {
            const bName = String(bk.bundle || '').trim();
            if (!bName) return;
            const key = bName.toLowerCase();
            if (!bundleMap.has(key)) bundleMap.set(key, { name: bName, books: [] });
            bundleMap.get(key).books.push(bk);
          });

          if (looseBooks.length) {
            const stack = document.createElement('div');
            stack.className = 'wr-tabs-stack';

            // Two-tier protruding cream archival index divider tabs (video exact!)
            const parentTab = document.createElement('div');
            parentTab.className = 'wr-tab-parent';
            parentTab.textContent = floor.name;
            stack.appendChild(parentTab);

            if (floor.tabLabel && floor.tabLabel !== floor.name) {
              const subTab = document.createElement('div');
              subTab.className = 'wr-tab-sub';
              subTab.textContent = floor.tabLabel;
              stack.appendChild(subTab);
            }

            looseBooks.forEach((bk, bi) => {
              const coverCls = bk.coverClass || 'cover-taupe';
              const designCls = getDesignClass(cat, bk);
              const realCover = getBookRealCover(bk);

              if (bi === 0) {
                const lead = document.createElement('div');
                lead.className = 'wr-lead-cover';
                if (realCover) {
                  lead.innerHTML = `
                    <div class="vintage-cover has-real-cover ${esc(coverCls)}">
                      <img class="wr-lead-cover-img" src="${realCover}" alt="${esc(bk.title)}" />
                      <div class="vc-spine-groove"></div>
                      <div class="vc-sheen"></div>
                    </div>
                  `;
                } else {
                  lead.innerHTML = `
                    <div class="vintage-cover ${esc(coverCls)} ${esc(designCls)}">
                      <div class="vc-spine-groove"></div>
                      <div class="vc-frame">
                        <div class="vc-title-block">
                          <div class="vc-title">${esc(bk.title)}</div>
                          <div class="vc-subtitle">${esc(bk.subtitle || bk.author || '')}</div>
                        </div>
                        <div class="vc-emblem">${getEmblemHtml(bk.emblemIndex ?? 0)}</div>
                        <div class="vc-meta">${esc(bk.author || '')}</div>
                      </div>
                      <div class="vc-linen-overlay"></div>
                      <div class="vc-sheen"></div>
                    </div>
                  `;
                }
                stack.appendChild(lead);
              } else {
                const seed = String(bk.id || bk.title).split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
                const hScale = (0.88 + (seed % 14) / 100).toFixed(2);
                const sp = document.createElement('div');
                sp.className = `wr-mini-spine ${esc(coverCls)}`;
                sp.style.setProperty('--h-scale', hScale);
                sp.title = `${bk.title}${bk.author ? ' — ' + bk.author : ''}`;
                sp.innerHTML = `
                  <div class="wr-mini-spine-band"></div>
                  <div class="wr-mini-spine-text">
                    <span class="wr-mini-spine-title">${esc(bk.title)}</span>
                    ${bk.author ? `<span class="wr-mini-spine-author">${esc(bk.author)}</span>` : ''}
                  </div>
                  <div class="wr-mini-spine-band"></div>
                `;
                stack.appendChild(sp);
              }
            });

            row.appendChild(stack);
          }

          // REAL Interactive Bundle Slipcases (grouped by Author or Sub-topic name!)
          bundleMap.forEach((bundle) => {
            const firstBk = bundle.books[0];
            const authors = Array.from(new Set(bundle.books.map((b) => String(b.author || '').trim()).filter((a) => a && a.toLowerCase() !== 'unknown')));
            const sameAuthor = authors.length === 1 ? authors[0] : '';
            const slipCls = firstBk?.coverClass || 'cover-forest';

            const slip = document.createElement('div');
            slip.className = `wr-slipcase-end is-bundle ${esc(slipCls)}`;
            slip.title = `Open bundle "${bundle.name}" (${bundle.books.length} volumes)`;
            slip.innerHTML = `
              <div class="wr-slipcase-card">
                ${esc(bundle.name)}
                ${sameAuthor ? `<em class="wr-slipcase-author">${esc(sameAuthor)}</em>` : ''}
                <span>${bundle.books.length} ${bundle.books.length === 1 ? 'vol' : 'vols'}</span>
              </div>
              <div class="wr-slipcase-ring" aria-hidden="true"></div>
            `;
            slip.addEventListener('click', (e) => {
              e.stopPropagation();
              if (RACK_STATE.hMoved) return;
              if (Math.abs(ci - RACK_STATE.hPos) > 0.35) {
                goToCategory(ci);
                return;
              }
              openFloorInConveyorBelt(cat, floor, firstBk?.id, bundle);
            });
            row.appendChild(slip);
          });
        }

        flEl.appendChild(row);
        const plank = document.createElement('div');
        plank.className = 'wr-plank';
        flEl.appendChild(plank);

        // Clicking a floor on the active bookcase opens the EXACT web-app conveyor belt!
        flEl.addEventListener('click', (e) => {
          if (RACK_STATE.hMoved) return;
          if (Math.abs(ci - RACK_STATE.hPos) > 0.35) {
            e.stopPropagation();
            goToCategory(ci);
            return;
          }
          openFloorInConveyorBelt(cat, floor);
        });

        // Drag & drop PDF / EPUB directly onto any floor
        flEl.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.stopPropagation();
          flEl.classList.add('drag-over');
        });
        flEl.addEventListener('dragleave', () => flEl.classList.remove('drag-over'));
        flEl.addEventListener('drop', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          flEl.classList.remove('drag-over');
          const file = e.dataTransfer?.files?.[0];
          if (!file) return;
          const lower = file.name.toLowerCase();
          if (!lower.endsWith('.pdf') && !lower.endsWith('.epub')) return;
          RACK_STATE.activeCatIdx = ci;
          RACK_STATE.activeFloor = { catId: cat.id, catName: cat.name, floorId: floor.id, floorName: floor.name };
          const bytes = new Uint8Array(await file.arrayBuffer());
          const storedKey = await window.folioAPI.saveDroppedFile(file.name, bytes);
          const isEpub = lower.endsWith('.epub');
          const cleanTitle = file.name.replace(/\.(pdf|epub)$/i, '').replace(/[_-]+/g, ' ').trim();
          window.folioRegisterUploadedBookToFloor(storedKey, { title: cleanTitle, format: isEpub ? 'epub' : 'pdf' });
          if (window.folioState?.store?.books && !window.folioState.store.books[storedKey]) {
            window.folioState.store.books[storedKey] = {
              id: storedKey,
              filePath: storedKey,
              format: isEpub ? 'epub' : 'pdf',
              title: cleanTitle,
              numPages: 200,
              lastPage: 1,
              lastOpened: Date.now(),
              floorId: floor.id,
              bookmarks: [],
              annotations: {}
            };
            if (window.folioPersistStore) await window.folioPersistStore();
          }
          renderRacksView();
          openFloorInConveyorBelt(cat, floor, storedKey);
        });

        track.appendChild(flEl);
      });

      // Clicking a neighbor blurred bookcase glides it smoothly into center!
      rackEl.addEventListener('click', () => {
        if (Math.abs(ci - RACK_STATE.hPos) > 0.35) goToCategory(ci);
      });

      host.appendChild(rackEl);
    });

    // Apply initial vertical positions
    host.querySelectorAll('.wooden-rack').forEach((rackEl) => {
      const ci = Number(rackEl.dataset.catIndex);
      const track = rackEl.querySelector('.wr-floors-track');
      if (track) track.style.transform = `translate3d(0, ${-(RACK_STATE.vPos[ci] || 0)}px, 0)`;
    });

    layoutHorizontalCarousel();
  }

  // =========================================================================
  // GLOBAL SEARCH ACROSS ALL CATEGORIES, FLOORS & UPLOADED BOOKS
  // =========================================================================
  function getAllBooksForSearch() {
    const out = [];
    const seen = new Set();
    (RACK_STATE.data.categories || []).forEach((cat, ci) => {
      (cat.floors || []).forEach((fl) => {
        (fl.books || []).forEach((bk) => {
          seen.add(bk.id);
          out.push({ cat, catIdx: ci, floor: fl, book: bk, coverDataUrl: getBookRealCover(bk) });
        });
      });
    });
    // Include any real uploaded books sitting in state.store.books not yet placed on a rack
    const storeBooks = window.folioState?.store?.books || {};
    Object.values(storeBooks).forEach((bk) => {
      if (!seen.has(bk.id)) {
        out.push({ cat: null, catIdx: 0, floor: null, book: bk, coverDataUrl: bk.coverDataUrl || null });
      }
    });
    return out;
  }

  function renderGlobalSearch(query) {
    const panel = $('#racks-search-results');
    if (!panel) return;
    const q = String(query || '').trim().toLowerCase();
    if (!q) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }

    const matches = getAllBooksForSearch().filter(({ cat, floor, book }) => {
      return (
        String(book.title || '').toLowerCase().includes(q) ||
        String(book.author || '').toLowerCase().includes(q) ||
        String(book.subtitle || '').toLowerCase().includes(q) ||
        String(book.tags || '').toLowerCase().includes(q) ||
        String(book.bundle || '').toLowerCase().includes(q) ||
        String(cat?.name || '').toLowerCase().includes(q) ||
        String(cat?.tags || '').toLowerCase().includes(q) ||
        String(floor?.name || '').toLowerCase().includes(q) ||
        String(floor?.tabLabel || '').toLowerCase().includes(q)
      );
    });

    panel.classList.remove('hidden');
    if (!matches.length) {
      panel.innerHTML = `<div class="rs-empty">No books found matching “${esc(query)}”.</div>`;
      return;
    }

    panel.innerHTML = '';
    matches.slice(0, 18).forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rs-item';
      const coverCls = m.book.coverClass || 'cover-navy';
      btn.innerHTML = `
        <span class="rs-swatch ${esc(coverCls)}">${m.coverDataUrl ? `<img src="${m.coverDataUrl}" alt="" />` : ''}</span>
        <span class="rs-text">
          <strong>${esc(m.book.title || 'Untitled')}</strong>
          <small>${esc(m.book.author || 'Unknown Author')}</small>
        </span>
        <span class="rs-loc">${esc(m.floor ? `${m.cat.name} › ${m.floor.name}` : 'Library')}</span>
      `;
      btn.addEventListener('click', () => {
        panel.classList.add('hidden');
        $('#racks-global-search').value = '';
        if (m.cat && m.floor) {
          RACK_STATE.activeCatIdx = m.catIdx;
          openFloorInConveyorBelt(m.cat, m.floor, m.book.id);
        } else {
          window.folioActiveFloorFilter = null;
          $('#racks-view').classList.remove('active');
          $('#library-view').classList.add('active');
          document.body.classList.add('view-library');
          document.body.classList.remove('view-racks');
          window.folioSetFeaturedBookId?.(m.book.id);
          window.folioRenderLibrary?.();
        }
      });
      panel.appendChild(btn);
    });
  }

  // ---- Open Floor (or specific Bundle Slipcase) in EXACT web-app 3D Conveyor-Belt Interface ----
  function openFloorInConveyorBelt(cat, floor, focusBookId, bundleObj = null) {
    RACK_STATE.activeFloor = {
      catId: cat.id,
      catName: cat.name,
      floorId: floor.id,
      floorName: floor.name,
      bundleName: bundleObj?.name || null
    };
    const allBookIds = syncBooksIntoFolioStore(floor);
    const bookIds = bundleObj?.books?.length ? bundleObj.books.map((b) => b.id) : allBookIds;
    window.folioActiveFloorFilter = {
      catId: cat.id,
      catName: cat.name,
      floorId: floor.id,
      floorName: floor.name,
      bundleName: bundleObj?.name || null,
      bookIds
    };

    const crumb = $('#lib-floor-crumb');
    if (crumb) {
      crumb.textContent = bundleObj?.name
        ? `${cat.name} › ${floor.name} › ${bundleObj.name} (${bookIds.length} vols)`
        : `${cat.name} › ${floor.name}`;
      crumb.classList.remove('hidden');
    }

    $('#racks-view').classList.remove('active');
    $('#library-view').classList.add('active');
    document.body.classList.add('view-library');
    document.body.classList.remove('view-racks');

    if (typeof window.folioSetFeaturedBookId === 'function' && (focusBookId || bookIds[0])) {
      window.folioSetFeaturedBookId(focusBookId || bookIds[0]);
    }
    if (typeof window.folioRenderLibrary === 'function') {
      window.folioRenderLibrary();
    }
  }

  window.openRacksView = function openRacksView() {
    window.folioActiveFloorFilter = null;
    $('#library-view').classList.remove('active');
    $('#reader-view').classList.remove('active');
    $('#racks-view').classList.add('active');
    document.body.classList.remove('view-library');
    document.body.classList.add('view-racks');
    renderRacksView();
  };

  // ---- Add Category / Floor / Book Modal ----
  function openRackModal(tab = 'book', catId = null) {
    const modal = $('#rack-add-modal');
    const cats = RACK_STATE.data.categories;
    const chosenCatId = catId || cats[RACK_STATE.activeCatIdx]?.id;

    const opts = cats.map((c) => `<option value="${esc(c.id)}" ${c.id === chosenCatId ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    $('#rm-floor-cat').innerHTML = opts;
    $('#rm-book-cat').innerHTML = opts;
    refreshModalFloors();
    switchModalTab(tab);
    modal.classList.add('open');
  }

  function refreshModalFloors() {
    const cat = RACK_STATE.data.categories.find((c) => c.id === $('#rm-book-cat').value);
    $('#rm-book-floor').innerHTML = (cat?.floors || []).map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('');
  }

  function switchModalTab(tab) {
    $$('.rack-modal-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
    $('#rm-pane-floor').style.display = tab === 'floor' ? 'flex' : 'none';
    $('#rm-pane-book').style.display = tab === 'book' ? 'flex' : 'none';
    $('#rm-pane-cat').style.display = tab === 'cat' ? 'flex' : 'none';
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => resolve(null);
      r.readAsDataURL(file);
    });
  }

  function bindRacksUI() {
    $('#btn-back-to-racks')?.addEventListener('click', () => window.openRacksView());
    $('#racks-prev')?.addEventListener('click', () => goToCategory(RACK_STATE.hTarget - 1));
    $('#racks-next')?.addEventListener('click', () => goToCategory(RACK_STATE.hTarget + 1));

    // Global Search input bindings
    const searchInput = $('#racks-global-search');
    searchInput?.addEventListener('input', (e) => renderGlobalSearch(e.target.value));
    searchInput?.addEventListener('focus', (e) => {
      if (e.target.value.trim()) renderGlobalSearch(e.target.value);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.racks-search-wrap')) {
        $('#racks-search-results')?.classList.add('hidden');
      }
    });

    // Dual-axis wheel scrolling on carousel stage:
    // - Horizontal wheel / Shift+wheel glides smoothly between category bookcases (video exact!)
    // - Vertical wheel glides the oak shelves/floors up & down smoothly inside the active cabinet!
    const stage = $('#racks-scroll-host');
    let hWheelLock = 0;
    stage?.addEventListener('wheel', (e) => {
      if (!$('#racks-view').classList.contains('active')) return;
      if ($('#rack-add-modal').classList.contains('open')) return;

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const isHorizontal = e.shiftKey || absX > absY * 0.85;

      if (isHorizontal) {
        e.preventDefault();
        const mag = e.shiftKey ? e.deltaY : e.deltaX;
        if (Math.abs(mag) < 8) return;
        const now = performance.now();
        if (now - hWheelLock < 210) return;
        hWheelLock = now;
        goToCategory(Math.round(RACK_STATE.hTarget) + (mag > 0 ? 1 : -1));
      } else if (absY > 2) {
        e.preventDefault();
        scrollFloorsVertically(RACK_STATE.activeCatIdx, e.deltaY * 1.1);
      }
    }, { passive: false });

    // Pointer drag-flick horizontal carousel scrolling
    stage?.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.wr-floor-pager') || e.button !== 0) return;
      RACK_STATE.hDragging = true;
      RACK_STATE.hMoved = false;
      RACK_STATE.hDragStartX = e.clientX;
      RACK_STATE.hDragStartPos = RACK_STATE.hPos;
      RACK_STATE.hVel = 0;
      stage.classList.add('is-dragging');
      startCarouselRaf();
    });
    window.addEventListener('pointermove', (e) => {
      if (!RACK_STATE.hDragging) return;
      const dx = e.clientX - RACK_STATE.hDragStartX;
      if (Math.abs(dx) > 10) RACK_STATE.hMoved = true;
      const spacing = Math.min(window.innerWidth * 0.64, 730);
      const max = RACK_STATE.data.categories.length - 1;
      RACK_STATE.hPos = Math.max(-0.25, Math.min(max + 0.25, RACK_STATE.hDragStartPos - dx / spacing));
    });
    window.addEventListener('pointerup', () => {
      if (!RACK_STATE.hDragging) return;
      RACK_STATE.hDragging = false;
      stage?.classList.remove('is-dragging');
      goToCategory(Math.round(RACK_STATE.hPos));
      setTimeout(() => { RACK_STATE.hMoved = false; }, 60);
    });

    // Ambience mode dropdown (exact 4 original web-app modes!)
    const ambBtn = $('#btn-racks-ambience');
    const ambMenu = $('#racks-ambience-dropdown');
    ambBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      ambMenu.classList.toggle('hidden');
    });
    ambMenu?.querySelectorAll('.lib-amb-option').forEach((opt) => {
      opt.addEventListener('click', () => {
        const mode = opt.dataset.ambience;
        if (typeof window.folioApplyAmbience === 'function') window.folioApplyAmbience(mode);
        syncAmbienceMenuState(mode);
        ambMenu.classList.add('hidden');
      });
    });
    document.addEventListener('click', (e) => {
      if (ambMenu && !e.target.closest('#racks-ambience-dropdown') && !e.target.closest('#btn-racks-ambience')) {
        ambMenu.classList.add('hidden');
      }
    });

    // Add modal bindings
    $('#btn-racks-add')?.addEventListener('click', () => openRackModal('book'));
    $('#btn-close-rack-modal')?.addEventListener('click', () => $('#rack-add-modal').classList.remove('open'));
    $('#rack-add-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'rack-add-modal') e.target.classList.remove('open');
    });
    $$('.rack-modal-tab').forEach((t) => t.addEventListener('click', () => switchModalTab(t.dataset.tab)));
    $('#rm-book-cat')?.addEventListener('change', refreshModalFloors);

    $('#rm-pane-cat')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#rm-cat-name').value.trim();
      if (!name) return;
      RACK_STATE.data.categories.push({
        id: uid('cat'),
        name,
        description: $('#rm-cat-desc').value.trim(),
        floors: [{ id: uid('fl'), name: 'Shelf I', tabLabel: name, books: [] }]
      });
      RACK_STATE.activeCatIdx = RACK_STATE.data.categories.length - 1;
      persistRacks();
      $('#rm-pane-cat').reset();
      $('#rack-add-modal').classList.remove('open');
      renderRacksView();
    });

    $('#rm-pane-floor')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const cat = RACK_STATE.data.categories.find((c) => c.id === $('#rm-floor-cat').value);
      const name = $('#rm-floor-name').value.trim();
      if (!cat || !name) return;
      cat.floors.push({ id: uid('fl'), name, tabLabel: name, books: [] });
      RACK_STATE.activeCatIdx = RACK_STATE.data.categories.indexOf(cat);
      persistRacks();
      $('#rm-pane-floor').reset();
      $('#rack-add-modal').classList.remove('open');
      renderRacksView();
    });

    let pendingDetected = { numPages: null, coverDataUrl: null, author: '', title: '' };
    const detectStatus = $('#rm-book-detect-status');
    const rmFileInput = $('#rm-book-file');
    rmFileInput?.addEventListener('change', async () => {
      pendingDetected = { numPages: null, coverDataUrl: null, author: '', title: '' };
      const file = rmFileInput.files?.[0];
      if (!file) {
        if (detectStatus) detectStatus.style.display = 'none';
        return;
      }
      if (detectStatus) {
        detectStatus.style.display = 'block';
        detectStatus.textContent = 'Reading file metadata & page count…';
      }
      const lower = file.name.toLowerCase();
      const fallbackTitle = file.name.replace(/\.(pdf|epub)$/i, '').replace(/[_-]+/g, ' ').trim();
      const titleInput = $('#rm-book-title');
      const authorInput = $('#rm-book-author');
      if (titleInput && !titleInput.value.trim()) titleInput.value = fallbackTitle;

      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (lower.endsWith('.pdf') && window.pdfjsLib) {
          const doc = await window.pdfjsLib.getDocument({ data: bytes, cMapUrl: 'vendor/pdfjs/cmaps/', cMapPacked: true }).promise;
          pendingDetected.numPages = doc.numPages;
          const meta = await doc.getMetadata().catch(() => null);
          const info = meta?.info || {};
          if (info.Title && titleInput && (!titleInput.value.trim() || titleInput.value.trim() === fallbackTitle)) {
            titleInput.value = String(info.Title).trim();
          }
          if (info.Author && authorInput && !authorInput.value.trim()) {
            authorInput.value = String(info.Author).trim();
          }
          try { await doc.destroy(); } catch (_e) {}
          if (detectStatus) detectStatus.textContent = `✓ Auto-detected ${pendingDetected.numPages} pages from PDF`;
        } else if (lower.endsWith('.epub') && window.parseEpubArrayBuffer) {
          const epub = await window.parseEpubArrayBuffer(bytes, file.name);
          pendingDetected.coverDataUrl = epub.coverDataUrl || null;
          pendingDetected.numPages = null; // exact count computed automatically on open by reader pagination
          if (epub.title && titleInput && (!titleInput.value.trim() || titleInput.value.trim() === fallbackTitle)) {
            titleInput.value = epub.title;
          }
          if (epub.author && authorInput && !authorInput.value.trim()) {
            authorInput.value = epub.author;
          }
          if (detectStatus) {
            detectStatus.textContent = `✓ EPUB ready (${epub.chapters?.length || 0} chapters${epub.coverDataUrl ? ' · cover found' : ''}) — page count updates automatically on open`;
          }
        }
      } catch (_err) {
        if (detectStatus) detectStatus.textContent = 'File ready — page count will update automatically when opened.';
      }
    });

    $('#rm-pane-book')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const cat = RACK_STATE.data.categories.find((c) => c.id === $('#rm-book-cat').value);
      const floor = cat?.floors?.find((f) => f.id === $('#rm-book-floor').value) || cat?.floors?.[0];
      if (!cat || !floor) return;

      const file = $('#rm-book-file').files?.[0];
      const coverImgFile = $('#rm-book-cover-img')?.files?.[0];
      let bookId = `demo://${uid('bk')}`;
      let format = 'epub';
      let coverDataUrl = pendingDetected.coverDataUrl || null;

      if (coverImgFile) {
        coverDataUrl = await readFileAsDataUrl(coverImgFile);
      }
      if (file) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        format = file.name.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf';
        bookId = await window.folioAPI.saveDroppedFile(file.name, bytes);
      }

      const newBk = {
        id: bookId,
        title: $('#rm-book-title').value.trim(),
        subtitle: $('#rm-book-sub').value.trim(),
        author: $('#rm-book-author').value.trim() || 'Unknown',
        numPages: pendingDetected.numPages || null,
        coverClass: $('#rm-book-cover').value,
        spineClass: 'spine-classical',
        emblemIndex: Math.floor(Math.random() * 6),
        format,
        coverDataUrl,
        bundle: $('#rm-book-bundle')?.value.trim() || '',
        excerpt: $('#rm-book-excerpt').value.trim()
      };
      floor.books.unshift(newBk);
      persistRacks();
      syncBooksIntoFolioStore(floor);
      if (window.folioPersistStore) await window.folioPersistStore();
      pendingDetected = { numPages: null, coverDataUrl: null, author: '', title: '' };
      if (detectStatus) detectStatus.style.display = 'none';
      $('#rm-pane-book').reset();
      $('#rack-add-modal').classList.remove('open');
      RACK_STATE.activeCatIdx = RACK_STATE.data.categories.indexOf(cat);
      renderRacksView();
    });

    // Keyboard shortcuts on racks landing page
    window.addEventListener('keydown', (e) => {
      if (!$('#racks-view').classList.contains('active')) return;
      const tag = document.activeElement?.tagName;
      if (e.key === 'Escape') {
        $('#racks-search-results')?.classList.add('hidden');
        if ($('#rack-add-modal').classList.contains('open')) $('#rack-add-modal').classList.remove('open');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        $('#racks-global-search')?.focus();
        return;
      }
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '/') {
        e.preventDefault();
        $('#racks-global-search')?.focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToCategory(Math.round(RACK_STATE.hTarget) + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToCategory(Math.round(RACK_STATE.hTarget) - 1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollFloorsVertically(RACK_STATE.activeCatIdx, 260);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollFloorsVertically(RACK_STATE.activeCatIdx, -260);
      }
    });

    window.addEventListener('resize', () => {
      if ($('#racks-view').classList.contains('active')) layoutHorizontalCarousel();
    });
  }

  function syncAmbienceMenuState(mode) {
    const names = { lamp: 'Candle', study: 'Study', fire: 'Firewood', sunlight: 'Sunlight' };
    const lbl = $('#racks-amb-label');
    if (lbl) lbl.textContent = names[mode] || 'Candle';
    $$('#racks-ambience-dropdown .lib-amb-option').forEach((opt) => {
      opt.classList.toggle('active', opt.dataset.ambience === mode);
    });
  }
  window.syncRacksAmbienceLabel = syncAmbienceMenuState;
  window.folioRenderRacksView = renderRacksView;
  window.folioPersistRacks = persistRacks;

  function boot() {
    bindRacksUI();
    syncAmbienceMenuState(window.folioState?.store?.settings?.ambience || 'lamp');
    window.openRacksView();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
  } else {
    setTimeout(boot, 0);
  }
})();
