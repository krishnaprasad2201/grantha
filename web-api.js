/* Browser implementation of window.folioAPI for web-app-second
   Uses IndexedDB (real PDF/EPUB files) + localStorage (settings/notes/bookmarks)
   plus built-in virtual vintage demo volumes (demo://) that open in the EXACT
   same Folio Desk reader interface & 3D swinging-hardcover animation! */
(function () {
  'use strict';

  const STORE_KEY = 'folio-desk-second-store-v1';
  const DB_NAME = 'folio-desk-second-files-v1';
  const STORE_NAME = 'files';

  function defaultStore() {
    return {
      books: {},
      settings: {
        ambience: 'lamp',
        intensity: 85,
        spreadMode: 'double',
        pageTheme: 'wove',
        tableBg: 'walnut',
        fontFamily: 'original',
        fontSize: 100
      }
    };
  }

  function openFilesDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
    });
  }

  async function idbPut(key, record) {
    try {
      const db = await openFilesDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_err) {
      return false;
    }
  }

  async function idbGet(key) {
    try {
      const db = await openFilesDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_err) {
      return null;
    }
  }

  function makeBookKey(fileName, byteLength) {
    const clean = String(fileName || 'book').replace(/[^a-zA-Z0-9._-]+/g, '_');
    return `idb://${clean}__${byteLength}`;
  }

  function pickBookFile() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,.epub,application/pdf,application/epub+zip';
      input.style.position = 'fixed';
      input.style.left = '-9999px';
      input.style.opacity = '0';

      let settled = false;
      const done = (file) => {
        if (settled) return;
        settled = true;
        input.remove();
        resolve(file || null);
      };

      input.addEventListener('change', () => done(input.files?.[0] || null));
      input.addEventListener('cancel', () => done(null));
      window.addEventListener('focus', () => setTimeout(() => done(null), 500), { once: true });

      document.body.appendChild(input);
      input.click();
    });
  }

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function buildDemoEpubFromCatalog(filePath) {
    const meta = window.findDemoBookById ? window.findDemoBookById(filePath) : null;
    if (!meta) return null;

    const title = meta.title || 'Untitled Volume';
    const author = meta.author || 'Folio Desk Archive';
    const subtitle = meta.subtitle || '';
    const year = meta.year || '';
    const categoryName = meta.categoryName || 'Library';
    const floorName = meta.floorName || '';
    const excerpt = meta.excerpt || 'A curated volume shelved in your vintage wooden bookcase.';
    const extraParagraphs = Array.isArray(meta.paragraphs) && meta.paragraphs.length
      ? meta.paragraphs
      : [
          `This archival placeholder volume rests on the "${floorName}" floor of the ${categoryName} bookcase. You can read these opening study notes inside the full Folio Desk reader—complete with Candle Lamp, Modern Study Lamp, Firewood, and 11 AM Sunlight ambience modes, paper textures, font reflow, bookmarks, and curved page turns.`,
          `To bind a real PDF or EPUB edition to this rack floor, drag and drop any .pdf or .epub file directly onto the floor or onto the conveyor belt shelf, or click the + button in the top bar.`
        ];

    const ch1Html = `
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p><em>${escapeHtml(subtitle)}</em></p>` : ''}
      <p><strong>${escapeHtml(author)}</strong>${year ? ` &middot; ${escapeHtml(year)}` : ''}</p>
      <hr />
      <p>${escapeHtml(excerpt)}</p>
      ${extraParagraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
    `;

    const ch2Html = `
      <h2>Archival Notes &amp; Historical Context</h2>
      <p>Shelf location: <strong>${escapeHtml(categoryName)}</strong> &rsaquo; <strong>${escapeHtml(floorName)}</strong>.</p>
      <p>Every great library organizes thought spatially. By arranging books across scrollable wooden racks and distinct shelf floors, volumes stay anchored in memory alongside related campaigns, essays, monographs, and primary sources.</p>
      <blockquote>“${escapeHtml(excerpt)}”</blockquote>
      <p>Use the top bar controls while reading to switch between <em>Book Wove</em>, <em>Antique</em>, <em>Laid</em>, <em>Bible</em>, and <em>Newsprint</em> paper stocks, adjust fonts, turn on page-turn audio, or shift the lighting from Candle Lamp to 11 AM Sunlight.</p>
    `;

    const chapters = [
      { id: 'ch1', href: 'chapter1.xhtml', title: 'Chapter I — Overview', html: ch1Html, plainText: excerpt },
      { id: 'ch2', href: 'chapter2.xhtml', title: 'Chapter II — Archival Notes', html: ch2Html, plainText: extraParagraphs.join(' ') }
    ];

    return {
      title,
      author,
      coverDataUrl: null,
      chapters,
      toc: chapters.map((c, idx) => ({ title: c.title, chapterIndex: idx }))
    };
  }

  async function ingestFileBytes(fileName, bytes) {
    const safeBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const key = makeBookKey(fileName, safeBytes.byteLength);
    const isEpub = String(fileName || '').toLowerCase().endsWith('.epub');

    await idbPut(key, {
      fileName,
      format: isEpub ? 'epub' : 'pdf',
      buffer: safeBytes.slice().buffer,
      savedAt: Date.now()
    });

    if (isEpub) {
      try {
        const epub = await window.parseEpubArrayBuffer(safeBytes, fileName);
        return { filePath: key, fileName, format: 'epub', epub };
      } catch (err) {
        return { error: `Could not open EPUB: ${err.message}` };
      }
    }

    return { filePath: key, fileName, format: 'pdf', data: safeBytes };
  }

  window.folioAPI = {
    async openPdfDialog() {
      const file = await pickBookFile();
      if (!file) return null;
      const ab = await file.arrayBuffer();
      return await ingestFileBytes(file.name, new Uint8Array(ab));
    },

    async saveDroppedFile(fileName, bytes) {
      const safeBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const key = makeBookKey(fileName, safeBytes.byteLength);
      const isEpub = String(fileName || '').toLowerCase().endsWith('.epub');
      await idbPut(key, {
        fileName,
        format: isEpub ? 'epub' : 'pdf',
        buffer: safeBytes.slice().buffer,
        savedAt: Date.now()
      });
      return key;
    },

    async readPdfFile(filePath) {
      if (!filePath) {
        return { error: 'Book file reference is missing. Please re-add this book.' };
      }
      if (String(filePath).startsWith('demo://')) {
        const epub = buildDemoEpubFromCatalog(filePath);
        if (epub) {
          return { filePath, fileName: epub.title, format: 'epub', epub };
        }
        return { error: 'Sample volume metadata not found.' };
      }
      const record = await idbGet(filePath);
      if (!record || !record.buffer) {
        return { error: 'This book is not cached in browser storage yet. Click + to re-open it.' };
      }
      const bytes = new Uint8Array(record.buffer);
      if (record.format === 'epub' || String(record.fileName || '').toLowerCase().endsWith('.epub')) {
        try {
          const epub = await window.parseEpubArrayBuffer(bytes, record.fileName || 'Untitled.epub');
          return { filePath, fileName: record.fileName, format: 'epub', epub };
        } catch (err) {
          return { error: `Could not open EPUB: ${err.message}` };
        }
      }
      return { filePath, fileName: record.fileName, format: 'pdf', data: bytes };
    },

    async parseEpubBuffer(fileName, data) {
      try {
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        const epub = await window.parseEpubArrayBuffer(bytes, fileName || 'Untitled.epub');
        return { format: 'epub', epub };
      } catch (err) {
        return { error: `Could not parse EPUB: ${err.message}` };
      }
    },

    async deleteFile(key) {
      if (!key) return false;
      try {
        const db = await openFilesDb();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        });
      } catch (_err) {
        return false;
      }
    },

    async loadStore() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            books: parsed.books || {},
            settings: Object.assign(defaultStore().settings, parsed.settings || {})
          };
        }
      } catch (_err) {
        // fall through to default
      }
      return defaultStore();
    },

    async saveStore(data) {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(data));
        return true;
      } catch (_err) {
        try {
          const slim = JSON.parse(JSON.stringify(data));
          for (const b of Object.values(slim.books || {})) {
            if (b.coverDataUrl && b.coverDataUrl.length > 40000) {
              b.coverDataUrl = null;
            }
          }
          localStorage.setItem(STORE_KEY, JSON.stringify(slim));
          return true;
        } catch (_err2) {
          return false;
        }
      }
    }
  };
})();
