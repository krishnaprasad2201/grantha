/* ==========================================================================
   Folio Racks — Full-Screen Library Control Centre (#settings-view)
   Calm, intuitive, dedicated full-page interface (NOT a popup modal!)
   Sections:
     - Overview       : Library stats & one-click quick actions
     - Racks & Floors : Master-detail 2-column rack & floor editor (with tags!)
     - Books & Bundles: Clean filterable list + spacious right-hand editor panel
     - Appearance     : Visual card pickers for all 4 Ambience Modes, Wood, Paper, Fonts & Sound
     - Backup & Reset : Export / Import JSON & safe rack reset
   ========================================================================== */
(function () {
  'use strict';

  const ui = {
    activeSection: 'overview',
    selectedCatId: null,
    selectedBookId: null,
    bookFilter: '',
    bookPill: 'all', // all | loose | bundled | uploaded
    bookCatFilter: 'all',
    prevView: 'racks',
    saveTimer: null
  };

  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  function getData() { return window.folioRacksState?.data; }

  function flashSaved(msg = 'Saved') {
    const el = document.getElementById('cc-saved-badge');
    if (!el) return;
    el.textContent = `✓ ${msg}`;
    el.classList.add('visible');
    clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(() => el.classList.remove('visible'), 1800);
  }

  function saveAll(msg = 'Saved') {
    if (typeof window.folioPersistRacks === 'function') window.folioPersistRacks();
    else if (getData()) window.saveRacksData(getData());

    if (typeof window.folioRenderRacksView === 'function') window.folioRenderRacksView();
    if (window.folioActiveFloorFilter && getData()) {
      const cat = getData().categories.find((c) => c.id === window.folioActiveFloorFilter.catId);
      const fl = cat?.floors?.find((f) => f.id === window.folioActiveFloorFilter.floorId);
      if (fl) {
        const bName = window.folioActiveFloorFilter.bundleName;
        window.folioActiveFloorFilter.catName = cat.name;
        window.folioActiveFloorFilter.floorName = fl.name;
        window.folioActiveFloorFilter.bookIds = bName
          ? fl.books.filter((b) => String(b.bundle || '').trim().toLowerCase() === bName.toLowerCase()).map((b) => b.id)
          : fl.books.map((b) => b.id);
        const crumb = document.getElementById('lib-floor-crumb');
        if (crumb) {
          crumb.textContent = bName
            ? `${cat.name} › ${fl.name} › ${bName} (${window.folioActiveFloorFilter.bookIds.length} vols)`
            : `${cat.name} › ${fl.name}`;
        }
      }
      window.folioRenderLibrary?.();
    }
    const pill = document.getElementById('cc-status-pill');
    if (pill) {
      const st = getStats();
      pill.textContent = `${st.cats} Racks · ${st.floors} Floors · ${st.books} Books`;
    }
    flashSaved(msg);
  }

  function getStats() {
    const data = getData();
    let cats = 0, floors = 0, books = 0, uploaded = 0;
    const bundleSet = new Set();
    for (const c of data?.categories || []) {
      cats++;
      for (const f of c.floors || []) {
        floors++;
        for (const b of f.books || []) {
          books++;
          if (!String(b.id).startsWith('demo://')) uploaded++;
          if (String(b.bundle || '').trim()) bundleSet.add(`${f.id}::${b.bundle.trim().toLowerCase()}`);
        }
      }
    }
    return { cats, floors, books, bundles: bundleSet.size, uploaded };
  }

  function getAllBookEntries() {
    const data = getData();
    const out = [];
    for (const cat of data?.categories || []) {
      for (const fl of cat.floors || []) {
        (fl.books || []).forEach((bk, idx) => {
          out.push({ cat, fl, bk, idx });
        });
      }
    }
    return out;
  }

  function getExistingBundles() {
    const set = new Set();
    getAllBookEntries().forEach(({ bk }) => {
      const b = String(bk.bundle || '').trim();
      if (b) set.add(b);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function readImageAsDataUrl(file) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => resolve(null);
      r.readAsDataURL(file);
    });
  }

  // ---- View Switching (True Full-Page Interface!) ----
  function openControlCentre(section = 'overview') {
    const settingsView = document.getElementById('settings-view');
    if (!settingsView) return;

    if (document.getElementById('library-view')?.classList.contains('active')) ui.prevView = 'library';
    else if (document.getElementById('reader-view')?.classList.contains('active')) ui.prevView = 'reader';
    else ui.prevView = 'racks';

    ui.activeSection = section;
    const data = getData();
    if (!ui.selectedCatId && data?.categories?.length) {
      ui.selectedCatId = data.categories[window.folioRacksState?.activeCatIdx || 0]?.id || data.categories[0].id;
    }

    document.getElementById('racks-view')?.classList.remove('active');
    document.getElementById('library-view')?.classList.remove('active');
    document.getElementById('reader-view')?.classList.remove('active');
    settingsView.classList.add('active');
    document.body.classList.add('view-settings');

    renderShell();
  }

  function closeControlCentre() {
    document.getElementById('settings-view')?.classList.remove('active');
    document.body.classList.remove('view-settings');
    if (ui.prevView === 'library') {
      document.getElementById('library-view')?.classList.add('active');
      window.folioRenderLibrary?.();
    } else if (ui.prevView === 'reader') {
      document.getElementById('reader-view')?.classList.add('active');
    } else {
      document.getElementById('racks-view')?.classList.add('active');
      window.folioRenderRacksView?.();
    }
  }

  window.openControlCentre = openControlCentre;

  function renderShell() {
    const root = document.getElementById('settings-view');
    const st = getStats();
    const backLabel = ui.prevView === 'library' ? '← Back to Shelf' : (ui.prevView === 'reader' ? '← Back to Reader' : '← Back to Racks');

    const navItems = [
      { id: 'overview', ico: '⌂', title: 'Overview', desc: 'Library summary & quick actions' },
      { id: 'racks', ico: '▤', title: 'Racks & Floors', desc: 'Rename racks, floors & index tabs' },
      { id: 'books', ico: '◫', title: 'Books & Bundles', desc: 'Edit, bundle, move or delete books' },
      { id: 'appearance', ico: '☀', title: 'Appearance & Modes', desc: 'Lighting, wood finish, paper & fonts' },
      { id: 'backup', ico: '⇪', title: 'Backup & Reset', desc: 'Export, import or restore defaults' }
    ];

    root.innerHTML = `
      <header class="cc-topbar">
        <div class="cc-topbar-left">
          <button class="cc-back-btn" id="cc-back-btn">${esc(backLabel)}</button>
          <h1 class="cc-page-title">Library Control Centre</h1>
        </div>
        <div class="cc-topbar-right">
          <span class="cc-saved-badge" id="cc-saved-badge">✓ Saved</span>
          <span class="cc-status-pill" id="cc-status-pill">${st.cats} Racks · ${st.floors} Floors · ${st.books} Books</span>
        </div>
      </header>
      <div class="cc-workspace">
        <nav class="cc-rail" aria-label="Control Centre Navigation">
          <div class="cc-rail-label">Manage Library</div>
          ${navItems.map((n) => `
            <button class="cc-nav-item ${ui.activeSection === n.id ? 'active' : ''}" data-cc-nav="${n.id}">
              <span class="cc-nav-ico">${n.ico}</span>
              <span class="cc-nav-text"><strong>${n.title}</strong><small>${n.desc}</small></span>
            </button>
          `).join('')}
        </nav>
        <main class="cc-content" id="cc-content"></main>
      </div>
    `;

    root.querySelector('#cc-back-btn').addEventListener('click', closeControlCentre);
    root.querySelectorAll('[data-cc-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.activeSection = btn.dataset.ccNav;
        root.querySelectorAll('[data-cc-nav]').forEach((b) => b.classList.toggle('active', b === btn));
        renderSectionContent();
      });
    });

    renderSectionContent();
  }

  function renderSectionContent() {
    const content = document.getElementById('cc-content');
    if (!content) return;
    if (ui.activeSection === 'overview') renderOverview(content);
    else if (ui.activeSection === 'racks') renderRacksSection(content);
    else if (ui.activeSection === 'books') renderBooksSection(content);
    else if (ui.activeSection === 'appearance') renderAppearanceSection(content);
    else renderBackupSection(content);
  }

  // ---- SECTION 1: Overview Dashboard ----
  function renderOverview(el) {
    const st = getStats();
    el.innerHTML = `
      <div class="cc-page-intro">
        <h2>Welcome to your Control Centre</h2>
        <p>Everything for your library lives here in one calm workspace—organize racks and floors, bundle multi-volume sets by author or topic, manage books, and customize your reading environment.</p>
      </div>

      <div class="cc-stat-grid">
        <div class="cc-stat-card"><strong>${st.cats}</strong><span>Category Racks</span></div>
        <div class="cc-stat-card"><strong>${st.floors}</strong><span>Total Floors</span></div>
        <div class="cc-stat-card"><strong>${st.books}</strong><span>Shelved Books</span></div>
        <div class="cc-stat-card"><strong>${st.bundles}</strong><span>Slipcase Bundles</span></div>
        <div class="cc-stat-card"><strong>${st.uploaded}</strong><span>Uploaded PDF / EPUBs</span></div>
      </div>

      <div class="cc-section-card">
        <h3>Quick Actions</h3>
        <div class="cc-quick-grid">
          <button class="cc-quick-card" id="cc-qa-rack">
            <strong>+ Add a Category Rack</strong>
            <span>Create a new wooden bookcase like History, Philosophy, or Biography.</span>
          </button>
          <button class="cc-quick-card" id="cc-qa-books">
            <strong>Manage &amp; Delete Books</strong>
            <span>Edit titles, authors, tags, move books between floors, or upload covers.</span>
          </button>
          <button class="cc-quick-card" id="cc-qa-bundle">
            <strong>Bundle a Multi-Volume Set</strong>
            <span>Group books by the same author or topic into one clickable slipcase box.</span>
          </button>
          <button class="cc-quick-card" id="cc-qa-look">
            <strong>Switch Lighting &amp; Wood</strong>
            <span>Choose Candle Lamp, Study Lamp, Firewood, or 11 AM Sunlight.</span>
          </button>
        </div>
      </div>
    `;

    el.querySelector('#cc-qa-rack').addEventListener('click', () => {
      const data = getData();
      const newCat = { id: uid('cat'), name: 'New Category', tags: '', floors: [{ id: uid('fl'), name: 'Shelf I', tabLabel: '', books: [] }] };
      data.categories.push(newCat);
      ui.selectedCatId = newCat.id;
      saveAll('Rack created');
      ui.activeSection = 'racks';
      renderShell();
    });
    el.querySelector('#cc-qa-books').addEventListener('click', () => { ui.activeSection = 'books'; renderShell(); });
    el.querySelector('#cc-qa-bundle').addEventListener('click', () => { ui.activeSection = 'books'; ui.bookPill = 'all'; renderShell(); });
    el.querySelector('#cc-qa-look').addEventListener('click', () => { ui.activeSection = 'appearance'; renderShell(); });
  }

  // ---- SECTION 2: Racks & Floors (2-Column Master-Detail!) ----
  function renderRacksSection(el) {
    const data = getData();
    if (!data?.categories?.length) return;
    if (!data.categories.some((c) => c.id === ui.selectedCatId)) ui.selectedCatId = data.categories[0].id;
    const cat = data.categories.find((c) => c.id === ui.selectedCatId);
    const catIdx = data.categories.indexOf(cat);

    el.innerHTML = `
      <div class="cc-page-intro">
        <h2>Racks &amp; Floors</h2>
        <p>Select a wooden category rack on the left to rename it, edit its tags, or manage its floors and cream index tabs on the right.</p>
      </div>

      <div class="cc-master-detail">
        <div class="cc-panel">
          <div class="cc-panel-head">
            <h3>Category Racks</h3>
            <button class="cc-btn cc-btn-gold cc-btn-sm" id="cc-new-rack-btn">+ New Rack</button>
          </div>
          <div class="cc-rack-list">
            ${data.categories.map((c) => {
              const vols = (c.floors || []).reduce((a, f) => a + (f.books?.length || 0), 0);
              return `
                <button class="cc-rack-item ${c.id === cat.id ? 'active' : ''}" data-pick-cat="${esc(c.id)}">
                  <span>
                    <strong>${esc(c.name)}</strong>
                    <small>${c.floors.length} ${c.floors.length === 1 ? 'floor' : 'floors'} · ${vols} ${vols === 1 ? 'book' : 'books'}</small>
                  </span>
                  <span style="opacity:0.5;">›</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="cc-panel">
          <div class="cc-panel-head">
            <h3>Editing: ${esc(cat.name)}</h3>
            <div style="display:flex;gap:6px;">
              <button class="cc-btn cc-btn-sm" id="cc-rack-up" ${catIdx === 0 ? 'disabled' : ''} title="Move rack left">←</button>
              <button class="cc-btn cc-btn-sm" id="cc-rack-down" ${catIdx === data.categories.length - 1 ? 'disabled' : ''} title="Move rack right">→</button>
              <button class="cc-btn cc-btn-danger cc-btn-sm" id="cc-rack-del">Delete Rack</button>
            </div>
          </div>
          <div class="cc-panel-body">
            <div class="cc-grid-2">
              <div class="cc-field">
                <label>Rack Name</label>
                <input class="cc-input" id="cc-edit-cat-name" value="${esc(cat.name)}" />
              </div>
              <div class="cc-field">
                <label>Rack Tags (searchable)</label>
                <input class="cc-input" id="cc-edit-cat-tags" placeholder="e.g., history, warfare, china" value="${esc(cat.tags || '')}" />
              </div>
            </div>

            <div style="border-top:1px solid rgba(255,240,210,0.08);padding-top:16px;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
                <strong style="font-size:14px;color:#f6e7c8;">Floors inside this rack</strong>
                <button class="cc-btn cc-btn-gold cc-btn-sm" id="cc-add-floor-btn">+ Add Floor</button>
              </div>
              <div id="cc-floors-editor" style="display:flex;flex-direction:column;gap:10px;"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-pick-cat]').forEach((b) => {
      b.addEventListener('click', () => { ui.selectedCatId = b.dataset.pickCat; renderRacksSection(el); });
    });

    el.querySelector('#cc-new-rack-btn').addEventListener('click', () => {
      const nc = { id: uid('cat'), name: 'New Category', tags: '', floors: [{ id: uid('fl'), name: 'Shelf I', tabLabel: '', books: [] }] };
      data.categories.push(nc);
      ui.selectedCatId = nc.id;
      saveAll('Rack added');
      renderRacksSection(el);
    });

    el.querySelector('#cc-edit-cat-name').addEventListener('input', (e) => {
      cat.name = e.target.value;
      saveAll('Rack renamed');
    });
    el.querySelector('#cc-edit-cat-name').addEventListener('change', () => {
      if (!cat.name.trim()) cat.name = 'Untitled Rack';
      saveAll('Rack saved');
      renderRacksSection(el);
    });
    el.querySelector('#cc-edit-cat-tags').addEventListener('change', (e) => {
      cat.tags = e.target.value.trim();
      saveAll('Tags saved');
    });

    el.querySelector('#cc-rack-up').addEventListener('click', () => {
      if (catIdx <= 0) return;
      const [item] = data.categories.splice(catIdx, 1);
      data.categories.splice(catIdx - 1, 0, item);
      saveAll('Rack moved');
      renderRacksSection(el);
    });
    el.querySelector('#cc-rack-down').addEventListener('click', () => {
      if (catIdx >= data.categories.length - 1) return;
      const [item] = data.categories.splice(catIdx, 1);
      data.categories.splice(catIdx + 1, 0, item);
      saveAll('Rack moved');
      renderRacksSection(el);
    });
    el.querySelector('#cc-rack-del').addEventListener('click', () => {
      if (data.categories.length <= 1) { alert('At least one rack must stay in your library.'); return; }
      if (!confirm(`Delete "${cat.name}" and all ${cat.floors.length} of its floors?`)) return;
      data.categories.splice(catIdx, 1);
      ui.selectedCatId = data.categories[0].id;
      saveAll('Rack deleted');
      renderRacksSection(el);
    });

    el.querySelector('#cc-add-floor-btn').addEventListener('click', () => {
      cat.floors.push({ id: uid('fl'), name: `Floor ${cat.floors.length + 1}`, tabLabel: '', books: [] });
      saveAll('Floor added');
      renderRacksSection(el);
    });

    const flEditor = el.querySelector('#cc-floors-editor');
    if (!cat.floors.length) {
      flEditor.innerHTML = `<div style="color:rgba(244,234,214,0.5);font-size:13px;font-style:italic;">No floors yet. Click "+ Add Floor" above.</div>`;
    } else {
      cat.floors.forEach((fl, fi) => {
        const card = document.createElement('div');
        card.className = 'cc-floor-card';
        card.innerHTML = `
          <div class="cc-field">
            <label>Floor Name</label>
            <input class="cc-input" data-fl-name value="${esc(fl.name)}" />
          </div>
          <div class="cc-field">
            <label>Cream Index Tab / Sub-Tag</label>
            <input class="cc-input" data-fl-tab placeholder="Optional second tab label" value="${esc(fl.tabLabel || '')}" />
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:12px;color:rgba(244,234,214,0.5);margin-right:4px;">${fl.books?.length || 0} vols</span>
            <button class="cc-btn cc-btn-sm" data-fl-up ${fi === 0 ? 'disabled' : ''}>↑</button>
            <button class="cc-btn cc-btn-sm" data-fl-dn ${fi === cat.floors.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="cc-btn cc-btn-danger cc-btn-sm" data-fl-del>Delete</button>
          </div>
        `;
        card.querySelector('[data-fl-name]').addEventListener('change', (e) => {
          fl.name = e.target.value.trim() || fl.name;
          saveAll('Floor renamed');
        });
        card.querySelector('[data-fl-tab]').addEventListener('change', (e) => {
          fl.tabLabel = e.target.value.trim();
          saveAll('Tab label saved');
        });
        card.querySelector('[data-fl-up]').addEventListener('click', () => {
          const [item] = cat.floors.splice(fi, 1);
          cat.floors.splice(fi - 1, 0, item);
          saveAll('Floor moved');
          renderRacksSection(el);
        });
        card.querySelector('[data-fl-dn]').addEventListener('click', () => {
          const [item] = cat.floors.splice(fi, 1);
          cat.floors.splice(fi + 1, 0, item);
          saveAll('Floor moved');
          renderRacksSection(el);
        });
        card.querySelector('[data-fl-del]').addEventListener('click', () => {
          if (!confirm(`Delete floor "${fl.name}" (${fl.books?.length || 0} books)?`)) return;
          cat.floors.splice(fi, 1);
          saveAll('Floor deleted');
          renderRacksSection(el);
        });
        flEditor.appendChild(card);
      });
    }
  }

  // ---- SECTION 3: Books & Bundles (Clean List + Spacious Edit Panel!) ----
  function renderBooksSection(el) {
    const data = getData();
    const allEntries = getAllBookEntries();
    const bundles = getExistingBundles();

    const filtered = allEntries.filter(({ cat, fl, bk }) => {
      if (ui.bookCatFilter !== 'all' && cat.id !== ui.bookCatFilter) return false;
      if (ui.bookPill === 'loose' && String(bk.bundle || '').trim()) return false;
      if (ui.bookPill === 'bundled' && !String(bk.bundle || '').trim()) return false;
      if (ui.bookPill === 'uploaded' && String(bk.id).startsWith('demo://')) return false;
      const q = ui.bookFilter.trim().toLowerCase();
      if (q) {
        const hay = `${bk.title} ${bk.author || ''} ${bk.bundle || ''} ${bk.tags || ''} ${cat.name} ${fl.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.some((x) => x.bk.id === ui.selectedBookId)) {
      ui.selectedBookId = filtered[0]?.bk?.id || null;
    }
    const sel = allEntries.find((x) => x.bk.id === ui.selectedBookId) || null;

    const floorOptions = [];
    data.categories.forEach((c) => (c.floors || []).forEach((f) => floorOptions.push({ val: `${c.id}::${f.id}`, label: `${c.name} › ${f.name}` })));

    el.innerHTML = `
      <div class="cc-page-intro">
        <h2>Books &amp; Bundles</h2>
        <p>Click any book on the left to edit its details, move it to another rack floor, upload an original cover image, group it into a <strong>Slipcase Bundle</strong> by author or topic, or delete it.</p>
      </div>

      <div class="cc-filter-bar">
        <input class="cc-input" id="cc-bk-search" type="search" style="flex:1;min-width:210px;max-width:340px;" placeholder="Search titles, authors, bundles…" value="${esc(ui.bookFilter)}" />
        <select class="cc-select" id="cc-bk-cat-sel" style="width:auto;min-width:160px;">
          <option value="all" ${ui.bookCatFilter === 'all' ? 'selected' : ''}>All Racks</option>
          ${data.categories.map((c) => `<option value="${esc(c.id)}" ${ui.bookCatFilter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <div class="cc-pill-tabs">
          ${[['all','All'],['loose','Loose'],['bundled','Bundled'],['uploaded','Uploaded']]
            .map(([k, lbl]) => `<button class="cc-pill ${ui.bookPill === k ? 'active' : ''}" data-bpill="${k}">${lbl}</button>`).join('')}
        </div>
      </div>

      <div class="cc-books-layout">
        <div class="cc-panel">
          <div class="cc-panel-head"><h3>${filtered.length} ${filtered.length === 1 ? 'Book' : 'Books'}</h3></div>
          <div class="cc-table-rows">
            ${filtered.length ? filtered.map(({ cat, fl, bk }) => {
              const realCover = window.folioState?.store?.books?.[bk.id]?.coverDataUrl || bk.coverDataUrl || null;
              return `
                <button class="cc-book-item ${bk.id === ui.selectedBookId ? 'active' : ''}" data-pick-bk="${esc(bk.id)}">
                  <span class="cc-thumb ${esc(bk.coverClass || 'cover-navy')}">${realCover ? `<img src="${realCover}" alt="" />` : ''}</span>
                  <span class="cc-book-meta">
                    <strong>${esc(bk.title)}</strong>
                    <small>${esc(bk.author || 'Unknown Author')} · ${esc(cat.name)} › ${esc(fl.name)}</small>
                  </span>
                  ${bk.bundle ? `<span class="cc-tag-pill">📦 ${esc(bk.bundle)}</span>` : '<span style="opacity:0.35;font-size:12px;">Edit ›</span>'}
                </button>
              `;
            }).join('') : `<div style="padding:28px;text-align:center;color:rgba(244,234,214,0.5);font-style:italic;">No books match your filter.</div>`}
          </div>
        </div>

        <div class="cc-panel" id="cc-book-editor-panel">
          ${sel ? renderBookEditorHtml(sel, floorOptions, bundles) : `<div class="cc-panel-body" style="color:rgba(244,234,214,0.5);font-style:italic;">Select a book to edit its details.</div>`}
        </div>
      </div>
    `;

    el.querySelector('#cc-bk-search').addEventListener('input', (e) => {
      ui.bookFilter = e.target.value;
      renderBooksSection(el);
      const inp = el.querySelector('#cc-bk-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    el.querySelector('#cc-bk-cat-sel').addEventListener('change', (e) => { ui.bookCatFilter = e.target.value; renderBooksSection(el); });
    el.querySelectorAll('[data-bpill]').forEach((b) => b.addEventListener('click', () => { ui.bookPill = b.dataset.bpill; renderBooksSection(el); }));
    el.querySelectorAll('[data-pick-bk]').forEach((b) => b.addEventListener('click', () => { ui.selectedBookId = b.dataset.pickBk; renderBooksSection(el); }));

    if (sel) bindBookEditor(el, sel, data);
  }

  function renderBookEditorHtml(sel, floorOptions, bundles) {
    const { cat, fl, bk } = sel;
    const realCover = window.folioState?.store?.books?.[bk.id]?.coverDataUrl || bk.coverDataUrl || null;
    const curLoc = `${cat.id}::${fl.id}`;
    const palettes = [
      ['cover-burgundy', 'Burgundy'],
      ['cover-forest', 'Forest'],
      ['cover-navy', 'Navy'],
      ['cover-taupe', 'Taupe'],
      ['cover-ochre', 'Ochre'],
      ['cover-auburn', 'Auburn']
    ];

    return `
      <div class="cc-panel-head">
        <h3>Edit Book</h3>
        <button class="cc-btn cc-btn-danger cc-btn-sm" id="cc-ed-del">Delete Book</button>
      </div>
      <div class="cc-panel-body">
        <div class="cc-field">
          <label>Title</label>
          <input class="cc-input" id="cc-ed-title" value="${esc(bk.title)}" />
        </div>
        <div class="cc-field">
          <label>Author</label>
          <input class="cc-input" id="cc-ed-author" value="${esc(bk.author || '')}" />
        </div>
        <div class="cc-field">
          <label>Rack &amp; Floor Location</label>
          <select class="cc-select" id="cc-ed-move">
            ${floorOptions.map((o) => `<option value="${esc(o.val)}" ${o.val === curLoc ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
          </select>
        </div>
        <div class="cc-field">
          <label>Slipcase Bundle Name (Optional)</label>
          <input class="cc-input" id="cc-ed-bundle" list="cc-bundle-datalist" placeholder="e.g., Chinese Modern History" value="${esc(bk.bundle || '')}" />
          <datalist id="cc-bundle-datalist">${bundles.map((b) => `<option value="${esc(b)}"></option>`).join('')}</datalist>
          <small>Books on the same floor sharing the same bundle name pack into one clickable slipcase box. Leave empty for a loose shelf book.</small>
        </div>
        <div class="cc-field">
          <label>Tags</label>
          <input class="cc-input" id="cc-ed-tags" placeholder="e.g., modern china, biography" value="${esc(bk.tags || '')}" />
        </div>
        <div class="cc-field">
          <label>Binding Palette</label>
          <div class="cc-palette-cards">
            ${palettes.map(([k, lbl]) => `<button type="button" class="cc-palette-card ${k} ${(bk.coverClass || 'cover-navy') === k ? 'active' : ''}" data-pal="${k}">${lbl}</button>`).join('')}
          </div>
        </div>
        <div class="cc-field">
          <label>Original Cover Image</label>
          <div style="display:flex;gap:8px;align-items:center;">
            <label class="cc-btn cc-btn-sm" style="flex:1;cursor:pointer;">${realCover ? 'Replace Cover Image' : 'Upload Cover Image'}<input type="file" accept="image/*" id="cc-ed-cover" style="display:none;" /></label>
            ${realCover ? `<button type="button" class="cc-btn cc-btn-sm" id="cc-ed-cover-clear">Remove</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function bindBookEditor(rootEl, sel, data) {
    const { fl, bk, idx } = sel;
    const syncStore = () => {
      const sb = window.folioState?.store?.books?.[bk.id];
      if (sb) {
        sb.title = bk.title;
        sb.author = bk.author;
        sb.coverClass = bk.coverClass;
        sb.coverDataUrl = bk.coverDataUrl || null;
        window.folioPersistStore?.();
      }
    };

    rootEl.querySelector('#cc-ed-title').addEventListener('change', (e) => {
      bk.title = e.target.value.trim() || bk.title;
      syncStore(); saveAll('Title updated'); renderBooksSection(rootEl);
    });
    rootEl.querySelector('#cc-ed-author').addEventListener('change', (e) => {
      bk.author = e.target.value.trim();
      syncStore(); saveAll('Author updated'); renderBooksSection(rootEl);
    });
    rootEl.querySelector('#cc-ed-bundle').addEventListener('change', (e) => {
      bk.bundle = e.target.value.trim();
      saveAll(bk.bundle ? `Bundled into "${bk.bundle}"` : 'Unbundled');
      renderBooksSection(rootEl);
    });
    rootEl.querySelector('#cc-ed-tags').addEventListener('change', (e) => {
      bk.tags = e.target.value.trim();
      saveAll('Tags saved');
    });
    rootEl.querySelector('#cc-ed-move').addEventListener('change', (e) => {
      const [ncId, nfId] = e.target.value.split('::');
      const nc = data.categories.find((c) => c.id === ncId);
      const nf = nc?.floors?.find((f) => f.id === nfId);
      if (!nf) return;
      fl.books.splice(idx, 1);
      nf.books.unshift(bk);
      const sb = window.folioState?.store?.books?.[bk.id];
      if (sb) { sb.floorId = nf.id; window.folioPersistStore?.(); }
      saveAll(`Moved to ${nc.name}`);
      renderBooksSection(rootEl);
    });
    rootEl.querySelectorAll('[data-pal]').forEach((b) => {
      b.addEventListener('click', () => {
        bk.coverClass = b.dataset.pal;
        syncStore(); saveAll('Binding updated'); renderBooksSection(rootEl);
      });
    });
    rootEl.querySelector('#cc-ed-cover').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const url = await readImageAsDataUrl(f);
      if (!url) return;
      bk.coverDataUrl = url;
      syncStore(); saveAll('Cover image applied'); renderBooksSection(rootEl);
    });
    rootEl.querySelector('#cc-ed-cover-clear')?.addEventListener('click', () => {
      bk.coverDataUrl = null;
      syncStore(); saveAll('Cover removed'); renderBooksSection(rootEl);
    });
    rootEl.querySelector('#cc-ed-del').addEventListener('click', async () => {
      if (!confirm(`Delete "${bk.title}" from your library?`)) return;
      fl.books.splice(idx, 1);
      if (window.folioState?.store?.books?.[bk.id]) {
        delete window.folioState.store.books[bk.id];
        await window.folioPersistStore?.();
      }
      if (!String(bk.id).startsWith('demo://') && window.folioAPI?.deleteFile) {
        await window.folioAPI.deleteFile(bk.id);
      }
      ui.selectedBookId = null;
      saveAll('Book deleted');
      renderBooksSection(rootEl);
    });
  }

  // ---- SECTION 4: Appearance & Reading Modes ----
  function renderAppearanceSection(el) {
    const s = window.folioState?.store?.settings || {};
    const c = window.folioControls || {};

    el.innerHTML = `
      <div class="cc-page-intro">
        <h2>Appearance &amp; Reading Modes</h2>
        <p>Changes apply live across your wooden category racks, conveyor-belt shelf, and open book reader.</p>
      </div>

      <div class="cc-section-card">
        <h3>Lighting &amp; Ambience Mode</h3>
        <div class="cc-option-grid">
          ${[
            ['lamp', 'Candle Lamp', '1700s glass hurricane glow', 'linear-gradient(135deg,#3e240f,#e29b3b)'],
            ['study', 'Modern Study Lamp', 'Steady warm yellow desk light', 'linear-gradient(135deg,#2a2c31,#e7c56e)'],
            ['fire', 'Firewood Hearth', 'Crackling ember warmth', 'linear-gradient(135deg,#3a1508,#f07228)'],
            ['sunlight', '11 AM Sunlight', 'Bright Georgian window rays', 'linear-gradient(135deg,#d8c6a6,#fff6dc)']
          ].map(([k, title, sub, bg]) => `
            <button class="cc-option-card ${s.ambience === k ? 'active' : ''}" data-amb="${k}">
              <span class="cc-option-swatch" style="background:${bg};"></span>
              <strong>${title}</strong>
              <small>${sub}</small>
            </button>
          `).join('')}
        </div>
        <div style="margin-top:18px;max-width:420px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
            <span>Light Intensity</span><strong id="cc-int-lbl">${s.intensity ?? 85}%</strong>
          </div>
          <input type="range" id="cc-int-rng" min="40" max="125" value="${s.intensity ?? 85}" style="width:100%;accent-color:#d8b26a;" />
        </div>
      </div>

      <div class="cc-section-card">
        <h3>Rack Wood &amp; Table Surface</h3>
        <div class="cc-option-grid">
          ${[
            ['walnut', 'Dark Walnut', 'linear-gradient(135deg,#4f331c,#24150a)'],
            ['mahogany', 'Mahogany', 'linear-gradient(135deg,#662d20,#2a0f09)'],
            ['baize', 'Green Baize', 'linear-gradient(135deg,#284f3b,#12291e)'],
            ['oak', 'Honey Oak', 'linear-gradient(135deg,#b58852,#6f4c24)'],
            ['slate', 'Slate Stone', 'linear-gradient(135deg,#5a5e63,#2a2c30)'],
            ['leather', 'Oxblood Leather', 'linear-gradient(135deg,#662c28,#2b110f)']
          ].map(([k, title, bg]) => `
            <button class="cc-option-card ${(s.tableBg || 'walnut') === k ? 'active' : ''}" data-tbl="${k}">
              <span class="cc-option-swatch" style="background:${bg};"></span>
              <strong>${title}</strong>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="cc-section-card">
        <h3>Reader Paper, Font &amp; Sound</h3>
        <div class="cc-pill-tabs" style="margin-bottom:18px;">
          ${[['original','Original'],['wove','Book Wove'],['antique','Antique'],['laid','Laid'],['bible','Bible'],['newsprint','Newsprint']]
            .map(([k, lbl]) => `<button class="cc-pill ${(s.pageTheme || 'wove') === k ? 'active' : ''}" data-ppr="${k}">${lbl}</button>`).join('')}
        </div>
        <div class="cc-grid-2" style="max-width:600px;">
          <div class="cc-field">
            <label>Book Font</label>
            <select id="cc-font-sel" class="cc-select">
              <option value="original" ${s.fontFamily === 'original' ? 'selected' : ''}>Original PDF Font</option>
              <option value="caslon" ${s.fontFamily === 'caslon' ? 'selected' : ''}>Old-Style (Caslon)</option>
              <option value="baskerville" ${s.fontFamily === 'baskerville' ? 'selected' : ''}>Baskerville</option>
              <option value="garamond" ${s.fontFamily === 'garamond' ? 'selected' : ''}>Garamond Classic</option>
              <option value="georgia" ${s.fontFamily === 'georgia' ? 'selected' : ''}>Georgia Serif</option>
              <option value="letterpress" ${s.fontFamily === 'letterpress' ? 'selected' : ''}>Letterpress</option>
              <option value="sans" ${s.fontFamily === 'sans' ? 'selected' : ''}>Modern Sans</option>
            </select>
          </div>
          <div class="cc-field">
            <label>Page Spread</label>
            <div style="display:flex;gap:8px;">
              <button class="cc-btn ${(s.spreadMode || 'double') === 'double' ? 'cc-btn-gold' : ''}" style="flex:1;" data-spd="double">Two-Page</button>
              <button class="cc-btn ${s.spreadMode === 'single' ? 'cc-btn-gold' : ''}" style="flex:1;" data-spd="single">Single</button>
            </div>
          </div>
        </div>
        <label style="display:inline-flex;align-items:center;gap:10px;margin-top:18px;font-size:13.5px;cursor:pointer;">
          <input type="checkbox" id="cc-snd-chk" ${s.pageTurnSound !== false ? 'checked' : ''} style="width:17px;height:17px;accent-color:#d8b26a;" />
          Enable page-turn audio when flipping pages
        </label>
      </div>
    `;

    el.querySelectorAll('[data-amb]').forEach((b) => b.addEventListener('click', () => {
      c.applyAmbience?.(b.dataset.amb);
      el.querySelectorAll('[data-amb]').forEach((x) => x.classList.toggle('active', x === b));
      flashSaved('Lighting updated');
    }));
    el.querySelector('#cc-int-rng').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      el.querySelector('#cc-int-lbl').textContent = `${v}%`;
      c.applyLightIntensity?.(v);
    });
    el.querySelectorAll('[data-tbl]').forEach((b) => b.addEventListener('click', () => {
      c.applyTableBg?.(b.dataset.tbl);
      el.querySelectorAll('[data-tbl]').forEach((x) => x.classList.toggle('active', x === b));
      flashSaved('Wood updated');
    }));
    el.querySelectorAll('[data-ppr]').forEach((b) => b.addEventListener('click', () => {
      c.applyPageTheme?.(b.dataset.ppr);
      el.querySelectorAll('[data-ppr]').forEach((x) => x.classList.toggle('active', x === b));
      flashSaved('Paper updated');
    }));
    el.querySelector('#cc-font-sel').addEventListener('change', (e) => { c.applyFontFamily?.(e.target.value); flashSaved('Font updated'); });
    el.querySelectorAll('[data-spd]').forEach((b) => b.addEventListener('click', () => {
      c.setSpreadMode?.(b.dataset.spd);
      el.querySelectorAll('[data-spd]').forEach((x) => x.classList.toggle('cc-btn-gold', x === b));
      flashSaved('Spread updated');
    }));
    el.querySelector('#cc-snd-chk').addEventListener('change', (e) => {
      c.applyPageSoundSettings?.(e.target.checked, s.pageTurnVolume ?? 65);
      flashSaved('Sound updated');
    });
  }

  // ---- SECTION 5: Backup & Reset ----
  function renderBackupSection(el) {
    const st = getStats();
    el.innerHTML = `
      <div class="cc-page-intro">
        <h2>Backup &amp; Reset</h2>
        <p>Everything in your library is saved privately on this device. Export a JSON snapshot anytime to back up your rack names, floors, tags, and bundles.</p>
      </div>

      <div class="cc-section-card">
        <h3>Export &amp; Import Backup</h3>
        <p style="font-size:13.5px;color:rgba(244,234,214,0.68);margin:0 0 16px;">
          Current library: <strong>${st.cats}</strong> racks, <strong>${st.floors}</strong> floors, <strong>${st.books}</strong> books (<strong>${st.uploaded}</strong> uploaded files).
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="cc-btn cc-btn-gold" id="cc-exp-btn">Export Backup JSON</button>
          <label class="cc-btn" style="cursor:pointer;">Import Backup JSON<input type="file" accept=".json,application/json" id="cc-imp-inp" style="display:none;" /></label>
        </div>
      </div>

      <div class="cc-section-card">
        <h3>Reset Sample Racks</h3>
        <p style="font-size:13.5px;color:rgba(244,234,214,0.64);margin:0 0 16px;">
          Restores the starter category racks and floors. Your uploaded PDF/EPUB files in browser storage stay untouched.
        </p>
        <button class="cc-btn cc-btn-danger" id="cc-rst-btn">Reset Racks to Default</button>
      </div>
    `;

    el.querySelector('#cc-exp-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ racks: getData(), settings: window.folioState?.store?.settings || {}, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `folio-racks-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flashSaved('Backup exported');
    });
    el.querySelector('#cc-imp-inp').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (parsed?.racks?.categories) {
          window.folioRacksState.data = parsed.racks;
          ui.selectedCatId = parsed.racks.categories[0]?.id || null;
          saveAll('Backup imported');
          renderBackupSection(el);
        }
      } catch (_err) {
        alert('Could not read that JSON backup file.');
      }
      e.target.value = '';
    });
    el.querySelector('#cc-rst-btn').addEventListener('click', () => {
      if (!confirm('Reset all rack names, floors, tags, and bundles back to default?')) return;
      window.folioRacksState.data = window.createDefaultRacksData();
      ui.selectedCatId = window.folioRacksState.data.categories[0]?.id || null;
      saveAll('Defaults restored');
      renderBackupSection(el);
    });
  }

  function wireTriggers() {
    document.getElementById('btn-open-control-centre-racks')?.addEventListener('click', () => openControlCentre('overview'));
    document.getElementById('btn-open-control-centre-lib')?.addEventListener('click', () => openControlCentre('books'));
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        openControlCentre('overview');
      } else if (e.key === 'Escape' && document.getElementById('settings-view')?.classList.contains('active')) {
        closeControlCentre();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireTriggers);
  else wireTriggers();
})();
