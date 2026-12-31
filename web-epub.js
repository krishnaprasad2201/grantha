/* Zero-dependency browser EPUB parser (mirrors epub-parser.js using DecompressionStream) */
(function (global) {
  'use strict';

  const textDecoder = new TextDecoder('utf-8');

  function findEndOfCentralDirectory(u8, dv) {
    const minOffset = Math.max(0, u8.length - 65558);
    for (let i = u8.length - 22; i >= minOffset; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        return i;
      }
    }
    return -1;
  }

  function posixNormalize(raw) {
    const parts = String(raw || '').replace(/\\/g, '/').split('/');
    const out = [];
    for (const p of parts) {
      if (!p || p === '.') continue;
      if (p === '..') {
        if (out.length > 0) out.pop();
      } else {
        out.push(p);
      }
    }
    return out.join('/');
  }

  function posixDirname(p) {
    const s = String(p || '').replace(/\\/g, '/');
    const idx = s.lastIndexOf('/');
    return idx === -1 ? '' : s.slice(0, idx);
  }

  function normalizeZipPath(p) {
    let decoded = String(p || '').replace(/\\/g, '/');
    try {
      decoded = decodeURIComponent(decoded);
    } catch (_err) {
      // keep raw
    }
    decoded = decoded.split('#')[0].split('?')[0];
    return posixNormalize(decoded);
  }

  function resolveRelativePath(baseDir, relPath) {
    if (!relPath) return '';
    if (/^(https?:|data:|mailto:)/i.test(relPath)) return relPath;
    const cleaned = relPath.replace(/\\/g, '/').split('#')[0].split('?')[0];
    let decoded = cleaned;
    try {
      decoded = decodeURIComponent(cleaned);
    } catch (_err) {
      // keep raw
    }
    if (!baseDir || baseDir === '.') {
      return normalizeZipPath(decoded);
    }
    return normalizeZipPath(`${baseDir}/${decoded}`);
  }

  async function inflateRawBytes(compressed) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Your browser does not support DecompressionStream needed to open compressed EPUBs.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([compressed]).stream().pipeThrough(ds);
    const outBuf = await new Response(stream).arrayBuffer();
    return new Uint8Array(outBuf);
  }

  function readZipEntries(arrayBuffer) {
    const u8 = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const eocdOffset = findEndOfCentralDirectory(u8, dv);
    if (eocdOffset === -1) {
      throw new Error('Invalid EPUB archive: central directory not found.');
    }

    const totalEntries = dv.getUint16(eocdOffset + 10, true);
    const cdOffset = dv.getUint32(eocdOffset + 16, true);
    const entries = new Map();

    let ptr = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
      if (ptr + 46 > u8.length || dv.getUint32(ptr, true) !== 0x02014b50) {
        break;
      }

      const method = dv.getUint16(ptr + 10, true);
      const compressedSize = dv.getUint32(ptr + 20, true);
      const nameLen = dv.getUint16(ptr + 28, true);
      const extraLen = dv.getUint16(ptr + 30, true);
      const commentLen = dv.getUint16(ptr + 32, true);
      const localHeaderOffset = dv.getUint32(ptr + 42, true);

      const rawName = textDecoder.decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
      const normalizedName = normalizeZipPath(rawName);
      entries.set(normalizedName, { method, compressedSize, localHeaderOffset, name: normalizedName });

      ptr += 46 + nameLen + extraLen + commentLen;
    }

    return {
      entries,
      async getBytes(zipPath) {
        const key = normalizeZipPath(zipPath);
        let entry = entries.get(key);
        if (!entry) {
          const lower = key.toLowerCase();
          for (const [k, v] of entries.entries()) {
            if (k.toLowerCase() === lower) {
              entry = v;
              break;
            }
          }
        }
        if (!entry) return null;

        const lh = entry.localHeaderOffset;
        if (lh + 30 > u8.length || dv.getUint32(lh, true) !== 0x04034b50) {
          return null;
        }
        const localNameLen = dv.getUint16(lh + 26, true);
        const localExtraLen = dv.getUint16(lh + 28, true);
        const dataStart = lh + 30 + localNameLen + localExtraLen;
        const compressed = u8.subarray(dataStart, dataStart + entry.compressedSize);

        if (entry.method === 0) {
          return compressed.slice();
        }
        if (entry.method === 8) {
          return await inflateRawBytes(compressed);
        }
        throw new Error(`Unsupported ZIP compression method (${entry.method}) for ${entry.name}`);
      },
      async getText(zipPath) {
        const bytes = await this.getBytes(zipPath);
        return bytes ? textDecoder.decode(bytes) : null;
      }
    };
  }

  function decodeXmlEntities(str) {
    if (!str) return '';
    return str
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&apos;|&#39;/gi, "'")
      .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_m, num) => String.fromCodePoint(parseInt(num, 10)))
      .replace(/&amp;/gi, '&');
  }

  function parseAttrs(attrString) {
    const attrs = {};
    const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(attrString || '')) !== null) {
      attrs[m[1].toLowerCase()] = decodeXmlEntities(m[2] !== undefined ? m[2] : m[3]);
    }
    return attrs;
  }

  function stripTags(html) {
    return decodeXmlEntities(String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).trim();
  }

  function getMimeType(filePath, fallback = 'application/octet-stream') {
    const lower = String(filePath || '').toLowerCase();
    const dot = lower.lastIndexOf('.');
    const ext = dot >= 0 ? lower.slice(dot) : '';
    const map = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml'
    };
    return map[ext] || fallback;
  }

  function bytesToBase64(bytes) {
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }

  function parseOpf(opfXml, opfDir) {
    const titleMatch = opfXml.match(/<(?:[\w-]+:)?title\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?title>/i);
    const creatorMatch = opfXml.match(/<(?:[\w-]+:)?creator\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?creator>/i);
    const title = titleMatch ? stripTags(titleMatch[1]) : '';
    const author = creatorMatch ? stripTags(creatorMatch[1]) : '';

    const manifest = new Map();
    let coverId = null;
    let navId = null;
    let ncxId = null;

    const metaRe = /<(?:[\w-]+:)?meta\b([^>]*?)\/?>/gi;
    let metaMatch;
    while ((metaMatch = metaRe.exec(opfXml)) !== null) {
      const attrs = parseAttrs(metaMatch[1]);
      if (attrs.name && attrs.name.toLowerCase() === 'cover' && attrs.content) {
        coverId = attrs.content;
      }
    }

    const itemRe = /<(?:[\w-]+:)?item\b([^>]*?)\/?>/gi;
    let itemMatch;
    while ((itemMatch = itemRe.exec(opfXml)) !== null) {
      const attrs = parseAttrs(itemMatch[1]);
      if (!attrs.id || !attrs.href) continue;
      const resolvedHref = resolveRelativePath(opfDir, attrs.href);
      const props = (attrs.properties || '').toLowerCase().split(/\s+/);
      const mediaType = (attrs['media-type'] || '').toLowerCase();

      if (props.includes('cover-image') && !coverId) coverId = attrs.id;
      if (props.includes('nav')) navId = attrs.id;
      if (mediaType === 'application/x-dtbncx+xml') ncxId = attrs.id;

      manifest.set(attrs.id, { id: attrs.id, href: resolvedHref, mediaType, properties: props });
    }

    const spineTagMatch = opfXml.match(/<(?:[\w-]+:)?spine\b([^>]*)>([\s\S]*?)<\/(?:[\w-]+:)?spine>/i);
    const spineIds = [];
    if (spineTagMatch) {
      const spineAttrs = parseAttrs(spineTagMatch[1]);
      if (!ncxId && spineAttrs.toc) ncxId = spineAttrs.toc;
      const itemrefRe = /<(?:[\w-]+:)?itemref\b([^>]*?)\/?>/gi;
      let refMatch;
      while ((refMatch = itemrefRe.exec(spineTagMatch[2])) !== null) {
        const attrs = parseAttrs(refMatch[1]);
        if (attrs.idref && manifest.has(attrs.idref)) spineIds.push(attrs.idref);
      }
    }

    if (!coverId) {
      for (const item of manifest.values()) {
        if (item.mediaType.startsWith('image/') && /(^|\/)cover\./i.test(item.href)) {
          coverId = item.id;
          break;
        }
      }
    }

    return { title, author, manifest, spineIds, coverId, navId, ncxId };
  }

  function parseNcxToc(ncxXml, ncxDir, hrefToChapterIdx) {
    const toc = [];
    const navPointRe = /<(?:[\w-]+:)?navPoint\b[^>]*>([\s\S]*?)<(?:[\w-]+:)?content\b([^>]*?)\/?>/gi;
    let m;
    while ((m = navPointRe.exec(ncxXml)) !== null) {
      const labelMatch = m[1].match(/<(?:[\w-]+:)?text\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?text>/i);
      const contentAttrs = parseAttrs(m[2]);
      if (!labelMatch || !contentAttrs.src) continue;
      const targetPath = resolveRelativePath(ncxDir, contentAttrs.src).toLowerCase();
      const chapterIndex = hrefToChapterIdx.get(targetPath);
      if (chapterIndex !== undefined) {
        toc.push({ title: stripTags(labelMatch[1]), chapterIndex });
      }
    }
    return toc;
  }

  function parseNavToc(navXml, navDir, hrefToChapterIdx) {
    const toc = [];
    const tocNavMatch = navXml.match(/<nav\b[^>]*epub:type\s*=\s*["']toc["'][^>]*>([\s\S]*?)<\/nav>/i)
      || navXml.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/i);
    if (!tocNavMatch) return toc;

    const linkRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(tocNavMatch[1])) !== null) {
      const attrs = parseAttrs(m[1]);
      if (!attrs.href) continue;
      const targetPath = resolveRelativePath(navDir, attrs.href).toLowerCase();
      const chapterIndex = hrefToChapterIdx.get(targetPath);
      const label = stripTags(m[2]);
      if (chapterIndex !== undefined && label) {
        toc.push({ title: label, chapterIndex });
      }
    }
    return toc;
  }

  async function replaceAsync(str, regex, asyncFn) {
    const matches = [];
    str.replace(regex, (...args) => {
      matches.push(args);
      return args[0];
    });
    if (matches.length === 0) return str;
    const replacements = await Promise.all(matches.map((args) => asyncFn(...args)));
    let i = 0;
    return str.replace(regex, () => replacements[i++]);
  }

  async function sanitizeAndInlineChapter(xhtml, chapterDir, zip) {
    const bodyMatch = xhtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    let body = bodyMatch ? bodyMatch[1] : xhtml;

    body = body
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<link\b[^>]*\/?>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    body = await replaceAsync(body, /<img\b([^>]*?)>/gi, async (full, attrStr) => {
      const attrs = parseAttrs(attrStr);
      const src = attrs.src;
      if (!src || /^data:/i.test(src)) return full;
      if (/^https?:/i.test(src)) return '';
      const imgPath = resolveRelativePath(chapterDir, src);
      const imgBytes = await zip.getBytes(imgPath);
      if (!imgBytes) return '';
      const mime = getMimeType(imgPath, 'image/jpeg');
      const alt = (attrs.alt || '').replace(/"/g, '&quot;');
      return `<img src="data:${mime};base64,${bytesToBase64(imgBytes)}" alt="${alt}" />`;
    });

    body = await replaceAsync(body, /<image\b([^>]*?)\/?>/gi, async (_full, attrStr) => {
      const attrs = parseAttrs(attrStr);
      const href = attrs['xlink:href'] || attrs.href;
      if (!href || /^https?:/i.test(href)) return '';
      if (/^data:/i.test(href)) return `<img src="${href}" alt="" />`;
      const imgPath = resolveRelativePath(chapterDir, href);
      const imgBytes = await zip.getBytes(imgPath);
      if (!imgBytes) return '';
      const mime = getMimeType(imgPath, 'image/jpeg');
      return `<img src="data:${mime};base64,${bytesToBase64(imgBytes)}" alt="" />`;
    });

    const plainText = stripTags(body);
    return { html: body.trim(), plainText };
  }

  async function parseEpubArrayBuffer(data, fallbackFileName = 'Untitled Book.epub') {
    const zip = readZipEntries(data);
    const containerXml = await zip.getText('META-INF/container.xml');
    if (!containerXml) {
      throw new Error('Invalid EPUB: missing META-INF/container.xml');
    }

    const rootfileMatch = containerXml.match(/<rootfile\b([^>]*?)\/?>/i);
    if (!rootfileMatch) {
      throw new Error('Invalid EPUB: missing rootfile reference.');
    }
    const opfPath = normalizeZipPath(parseAttrs(rootfileMatch[1])['full-path'] || '');
    const opfXml = await zip.getText(opfPath);
    if (!opfXml) {
      throw new Error(`Invalid EPUB: could not read OPF package (${opfPath}).`);
    }

    const opfDir = posixDirname(opfPath);
    const meta = parseOpf(opfXml, opfDir);

    let coverDataUrl = null;
    if (meta.coverId && meta.manifest.has(meta.coverId)) {
      const coverItem = meta.manifest.get(meta.coverId);
      const coverBytes = await zip.getBytes(coverItem.href);
      if (coverBytes) {
        const mime = coverItem.mediaType.startsWith('image/')
          ? coverItem.mediaType
          : getMimeType(coverItem.href, 'image/jpeg');
        coverDataUrl = `data:${mime};base64,${bytesToBase64(coverBytes)}`;
      }
    }

    const chapters = [];
    const hrefToChapterIdx = new Map();

    for (const id of meta.spineIds) {
      const item = meta.manifest.get(id);
      if (!item) continue;
      const xhtml = await zip.getText(item.href);
      if (!xhtml) continue;

      const chDir = posixDirname(item.href);
      const { html, plainText } = await sanitizeAndInlineChapter(xhtml, chDir, zip);
      if (!plainText && !/<img\b/i.test(html)) continue;

      const idx = chapters.length;
      hrefToChapterIdx.set(item.href.toLowerCase(), idx);

      const hMatch = html.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);
      const chapterTitle = hMatch ? stripTags(hMatch[1]) : '';

      chapters.push({ id: item.id, href: item.href, title: chapterTitle, html, plainText });
    }

    if (chapters.length === 0) {
      throw new Error('This EPUB does not contain any readable chapters.');
    }

    let toc = [];
    if (meta.navId && meta.manifest.has(meta.navId)) {
      const navItem = meta.manifest.get(meta.navId);
      const navXml = await zip.getText(navItem.href);
      if (navXml) toc = parseNavToc(navXml, posixDirname(navItem.href), hrefToChapterIdx);
    }
    if (toc.length === 0 && meta.ncxId && meta.manifest.has(meta.ncxId)) {
      const ncxItem = meta.manifest.get(meta.ncxId);
      const ncxXml = await zip.getText(ncxItem.href);
      if (ncxXml) toc = parseNcxToc(ncxXml, posixDirname(ncxItem.href), hrefToChapterIdx);
    }
    if (toc.length === 0) {
      toc = chapters
        .map((ch, idx) => (ch.title ? { title: ch.title, chapterIndex: idx } : null))
        .filter(Boolean);
    }

    return {
      title: meta.title || fallbackFileName.replace(/\.epub$/i, ''),
      author: meta.author || '',
      coverDataUrl,
      chapters,
      toc
    };
  }

  global.parseEpubArrayBuffer = parseEpubArrayBuffer;
})(typeof window !== 'undefined' ? window : globalThis);
