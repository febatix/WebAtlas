/* WebAtlas front-end. No dependencies, no build step, no tracking. */

(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * 0. Small helpers
   * ------------------------------------------------------------------ */

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* Private mode: the interface still works, it just forgets. */
    }
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function debounce(fn, wait) {
    let timer = 0;
    return function debounced() {
      const args = arguments;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn.apply(null, args), wait);
    };
  }

  function uid() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }

  function normalizeUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const url = new URL(candidate);
      if (!/^https?:$/.test(url.protocol)) return '';
      return url.href;
    } catch (error) {
      return '';
    }
  }

  function domainOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch (error) {
      return '';
    }
  }

  function shortDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ *
   * 1. Catalogue data (shared search index)
   * ------------------------------------------------------------------ */

  let atlasData = { sites: [], categories: [], pages: [] };
  try {
    atlasData = JSON.parse($('#atlas-index').textContent);
  } catch (error) {
    atlasData = { sites: [], categories: [], pages: [] };
  }

  const catalogBySlug = new Map((atlasData.sites || []).map((site) => [site.s, site]));

  /* ------------------------------------------------------------------ *
   * 2. Theme
   * ------------------------------------------------------------------ */

  const themeToggle = $('[data-theme-toggle]');
  const themeMeta = $('#theme-color');

  function activeTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function paintTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#12110d' : '#f5f1e7');
    if (themeToggle) themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  if (themeToggle) {
    paintTheme(activeTheme());
    themeToggle.addEventListener('click', function () {
      const next = activeTheme() === 'dark' ? 'light' : 'dark';
      paintTheme(next);
      writeStore('webatlas_theme', next);
    });
  }

  /* ------------------------------------------------------------------ *
   * 3. Header, mobile navigation, back to top
   * ------------------------------------------------------------------ */

  const header = $('[data-site-header]');
  const backToTop = $('[data-back-to-top]');

  const onScroll = function () {
    const y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (backToTop) backToTop.classList.toggle('is-visible', y > 700);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (backToTop) {
    backToTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  const menuToggle = $('#menu-toggle');
  const navPanel = $('#nav-group');

  function setMenu(open) {
    if (!menuToggle || !navPanel) return;
    navPanel.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }

  if (menuToggle && navPanel) {
    menuToggle.addEventListener('click', function () {
      setMenu(!navPanel.classList.contains('is-open'));
    });
    navPanel.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && navPanel.classList.contains('is-open')) {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 980) setMenu(false);
    });
  }

  /* ------------------------------------------------------------------ *
   * 4. Toast
   * ------------------------------------------------------------------ */

  const toastEl = $('#toast');
  let toastTimer = 0;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  /* ------------------------------------------------------------------ *
   * 5. Collection store: saved atlas entries plus custom links and notes
   * ------------------------------------------------------------------ */

  const COLLECTION_KEY = 'webatlas_collection_v2';
  const LEGACY_KEY = 'webatlas_saved';
  const NOTE_LIMIT = 600;

  function normalizeStoredItem(item) {
    if (!item || typeof item !== 'object') return null;

    const note = String(item.note || '').slice(0, NOTE_LIMIT);
    const addedAt = item.addedAt || new Date().toISOString();

    if (item.type === 'custom') {
      const url = normalizeUrl(item.url);
      const name = String(item.name || '').trim().slice(0, 80);
      if (!url || !name) return null;
      return {
        id: String(item.id || `custom:${uid()}`),
        type: 'custom',
        name,
        url,
        domain: domainOf(url),
        note,
        tag: String(item.tag || '').trim().slice(0, 30),
        addedAt,
        updatedAt: item.updatedAt || addedAt
      };
    }

    if (item.type === 'curated' && item.slug) {
      return {
        id: `site:${item.slug}`,
        type: 'curated',
        slug: String(item.slug),
        note,
        addedAt
      };
    }

    return null;
  }

  function loadCollection() {
    try {
      const raw = readStore(COLLECTION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const items = Array.isArray(parsed && parsed.items) ? parsed.items : [];
        const seen = new Set();
        return {
          items: items.map(normalizeStoredItem).filter(function (item) {
            if (!item || seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          })
        };
      }
    } catch (error) {
      /* Fall through to the legacy store. */
    }

    let legacy = [];
    try {
      legacy = JSON.parse(readStore(LEGACY_KEY) || '[]');
    } catch (error) {
      legacy = [];
    }

    const migrated = Array.isArray(legacy)
      ? legacy.filter((slug) => typeof slug === 'string' && slug).map(function (slug) {
          return { id: `site:${slug}`, type: 'curated', slug, note: '', addedAt: new Date().toISOString() };
        })
      : [];

    return { items: migrated };
  }

  const collection = loadCollection();

  function persistCollection() {
    writeStore(COLLECTION_KEY, JSON.stringify({ version: 2, items: collection.items }));
    syncSavedUi();
  }

  function collectionItem(id) {
    return collection.items.find((item) => item.id === id) || null;
  }

  function siteItem(slug) {
    return collection.items.find((item) => item.type === 'curated' && item.slug === slug) || null;
  }

  function curatedCount() {
    return collection.items.filter((item) => item.type === 'curated').length;
  }

  function noteCount() {
    return collection.items.filter((item) => item.note && item.note.trim()).length;
  }

  let refreshDirectory = null;

  function syncSavedUi() {
    $$('[data-save]').forEach(function (button) {
      const saved = Boolean(siteItem(button.dataset.save));
      const name = button.dataset.name || 'this site';
      button.setAttribute('aria-pressed', String(saved));
      button.setAttribute('aria-label', saved ? `Remove ${name} from your collection` : `Add ${name} to your collection`);
      const label = button.querySelector('[data-save-label]');
      if (label) label.textContent = saved ? 'In collection' : 'Save';
    });
    $$('[data-saved-count]').forEach(function (node) {
      node.textContent = String(collection.items.length);
    });
    $$('[data-curated-count]').forEach(function (node) {
      node.textContent = String(curatedCount());
    });
  }

  function addSite(slug) {
    if (!slug || siteItem(slug)) return;
    collection.items.unshift({
      id: `site:${slug}`,
      type: 'curated',
      slug,
      note: '',
      addedAt: new Date().toISOString()
    });
    persistCollection();
  }

  function removeItem(id) {
    const index = collection.items.findIndex((item) => item.id === id);
    if (index < 0) return;
    collection.items.splice(index, 1);
    persistCollection();
  }

  document.addEventListener('click', function (event) {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    event.preventDefault();
    const id = button.dataset.save;
    const name = button.dataset.name || 'Site';
    const existing = siteItem(id);

    if (existing) {
      removeItem(existing.id);
      toast(`${name} removed from your collection`);
    } else {
      addSite(id);
      toast(`${name} added to your collection`);
    }

    syncSavedUi();
    if (typeof refreshDirectory === 'function') refreshDirectory();
  });

  /* ------------------------------------------------------------------ *
   * 6. Directory: search, category, price, sort, view, saved filter
   * ------------------------------------------------------------------ */

  function initDirectory() {
    const grid = $('[data-directory]');
    if (!grid) return;

    const isHome = grid.dataset.directory === 'home';
    const cards = $$('[data-site-card]', grid);
    if (!cards.length) return;

    const curatedOrder = new Map();
    cards.forEach((card, index) => {
      curatedOrder.set(card, index);
      const title = $('[data-hl="name"]', card);
      const tagline = $('[data-hl="tagline"]', card);
      if (title) title.dataset.original = title.innerHTML;
      if (tagline) tagline.dataset.original = tagline.innerHTML;
    });

    const searchInput = isHome ? $('#directory-search') : $('#category-search');
    const searchClear = $('#search-clear');
    const countEl = isHome ? $('#results-count') : $('#category-results');
    const emptyEl = $('#empty-state');
    const emptyTitle = $('[data-empty-title]');
    const emptyCopy = $('[data-empty-copy]');
    const emptyReset = $('#empty-reset');
    const resetAll = $('#reset-filters');
    const pricingSelect = $('#pricing-filter');
    const sortSelect = $('#sort-filter');
    const categoryChips = $$('.chip[data-category]', grid.closest('main') || document);
    const savedChip = $('[data-saved-filter]');
    const viewButtons = $$('[data-view]');

    const state = {
      query: '',
      category: 'all',
      pricing: 'all',
      sort: 'curated',
      view: 'grid',
      savedOnly: false
    };

    if (isHome) {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q');
      const cat = params.get('cat');
      const price = params.get('price');
      const sort = params.get('sort');
      const view = params.get('view');

      if (q) state.query = q;
      if (cat && categoryChips.some((chip) => chip.dataset.category === cat)) state.category = cat;
      if (price && pricingSelect && $$('option', pricingSelect).some((option) => option.value === price)) {
        state.pricing = price;
      }
      if (sort && sortSelect && $$('option', sortSelect).some((option) => option.value === sort)) {
        state.sort = sort;
      }
      if (view === 'grid' || view === 'list') state.view = view;
      if (params.get('saved') === '1') state.savedOnly = true;
    }

    function syncControls() {
      if (searchInput) searchInput.value = state.query;
      if (searchClear) searchClear.hidden = state.query.length === 0;
      if (pricingSelect) pricingSelect.value = state.pricing;
      if (sortSelect) sortSelect.value = state.sort;
      if (savedChip) {
        savedChip.classList.toggle('is-active', state.savedOnly);
        savedChip.setAttribute('aria-pressed', String(state.savedOnly));
      }
      categoryChips.forEach(function (chip) {
        const active = chip.dataset.category === state.category;
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
      viewButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
      });
      grid.dataset.view = state.view;
      if (resetAll) {
        const dirty = Boolean(state.query) || state.category !== 'all' || state.pricing !== 'all' ||
          state.sort !== 'curated' || state.view !== 'grid' || state.savedOnly;
        resetAll.hidden = !dirty;
      }
    }

    function updateUrl() {
      if (!isHome) return;
      const params = new URLSearchParams();
      if (state.query) params.set('q', state.query);
      if (state.category !== 'all') params.set('cat', state.category);
      if (state.pricing !== 'all') params.set('price', state.pricing);
      if (state.sort !== 'curated') params.set('sort', state.sort);
      if (state.view !== 'grid') params.set('view', state.view);
      if (state.savedOnly) params.set('saved', '1');
      const query = params.toString();
      const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', next);
    }

    const debouncedUrl = debounce(updateUrl, 220);

    function clearHighlights() {
      cards.forEach(function (card) {
        ['name', 'tagline'].forEach(function (field) {
          const node = $(`[data-hl="${field}"]`, card);
          if (node && node.dataset.original !== undefined) node.innerHTML = node.dataset.original;
        });
      });
    }

    function highlight(tokens) {
      if (!tokens.length) return;
      const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
      cards.forEach(function (card) {
        ['name', 'tagline'].forEach(function (field) {
          const node = $(`[data-hl="${field}"]`, card);
          if (!node || node.dataset.original === undefined) return;
          node.innerHTML = node.dataset.original.replace(pattern, '<mark>$1</mark>');
        });
      });
    }

    function sortVisible(list) {
      const copy = list.slice();
      if (state.sort === 'az') {
        return copy.sort((a, b) => a.dataset.name.localeCompare(b.dataset.name));
      }
      if (state.sort === 'newest') {
        return copy.sort(function (a, b) {
          return (b.dataset.updated || '').localeCompare(a.dataset.updated || '') ||
            a.dataset.name.localeCompare(b.dataset.name);
        });
      }
      if (state.sort === 'category') {
        return copy.sort(function (a, b) {
          return Number(a.dataset.order) - Number(b.dataset.order) ||
            a.dataset.name.localeCompare(b.dataset.name);
        });
      }
      return copy.sort((a, b) => curatedOrder.get(a) - curatedOrder.get(b));
    }

    function apply() {
      const tokens = state.query.toLowerCase().split(/\s+/).filter(Boolean);
      const visible = [];

      cards.forEach(function (card) {
        const matchesCategory = state.category === 'all' || card.dataset.category === state.category;
        const matchesPricing = state.pricing === 'all' || card.dataset.pricing === state.pricing;
        const matchesSaved = !state.savedOnly || Boolean(siteItem(card.dataset.slug));
        const haystack = card.dataset.search || '';
        const matchesQuery = !tokens.length || tokens.every((token) => haystack.includes(token));
        const show = matchesCategory && matchesPricing && matchesSaved && matchesQuery;
        card.hidden = !show;
        if (show) visible.push(card);
      });

      const ordered = sortVisible(visible);
      ordered.forEach((card) => grid.appendChild(card));
      cards.forEach(function (card) {
        if (!visible.includes(card)) grid.appendChild(card);
      });

      ordered.forEach(function (card, index) {
        const number = $('[data-card-index]', card);
        if (number) number.textContent = String(index + 1).padStart(2, '0');
      });

      clearHighlights();
      highlight(tokens);

      if (countEl) {
        if (isHome) {
          countEl.textContent = visible.length === cards.length
            ? `${cards.length} sites · every entry`
            : `${visible.length} of ${cards.length} sites`;
        } else {
          countEl.textContent = visible.length === 1 ? '1 site' : `${visible.length} sites`;
        }
      }

      if (emptyEl) {
        const isEmpty = visible.length === 0;
        emptyEl.hidden = !isEmpty;
        if (isEmpty) {
          const nothingSaved = state.savedOnly && collection.items.length === 0;
          if (emptyTitle) {
            emptyTitle.textContent = nothingSaved ? 'Nothing collected yet.' : 'Nothing on this part of the map.';
          }
          if (emptyCopy) {
            emptyCopy.textContent = nothingSaved
              ? 'Tap the bookmark on any site, or open your collection to add a link of your own.'
              : 'Try a broader search, clear the price filter, or reset the view.';
          }
          if (emptyReset) emptyReset.textContent = nothingSaved ? 'Browse all sites' : 'Reset all filters';
        }
      }

      syncControls();
    }

    function reset() {
      state.query = '';
      state.category = 'all';
      state.pricing = 'all';
      state.sort = 'curated';
      state.view = 'grid';
      state.savedOnly = false;
      clearHighlights();
      apply();
      updateUrl();
      if (searchInput) searchInput.focus();
    }

    categoryChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.category = chip.dataset.category || 'all';
        apply();
        updateUrl();
      });
    });

    if (savedChip) {
      savedChip.addEventListener('click', function () {
        state.savedOnly = !state.savedOnly;
        apply();
        updateUrl();
        if (state.savedOnly && collection.items.length === 0) {
          toast('Nothing collected yet — bookmark a site or add your own');
        }
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.query = searchInput.value.trim();
        apply();
        debouncedUrl();
      });

      searchInput.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          searchInput.value = '';
          state.query = '';
          apply();
          updateUrl();
        }
      });
    }

    if (searchClear) {
      searchClear.addEventListener('click', function () {
        state.query = '';
        apply();
        updateUrl();
        if (searchInput) searchInput.focus();
      });
    }

    if (pricingSelect) {
      pricingSelect.addEventListener('change', function () {
        state.pricing = pricingSelect.value;
        apply();
        updateUrl();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.sort = sortSelect.value;
        apply();
        updateUrl();
      });
    }

    viewButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        state.view = button.dataset.view === 'list' ? 'list' : 'grid';
        apply();
        updateUrl();
      });
    });

    if (resetAll) resetAll.addEventListener('click', reset);
    if (emptyReset) {
      emptyReset.addEventListener('click', function () {
        if (state.savedOnly && curatedCount() === 0) {
          state.savedOnly = false;
          apply();
          updateUrl();
          return;
        }
        reset();
      });
    }

    refreshDirectory = function () {
      syncSavedUi();
      apply();
    };

    syncSavedUi();
    apply();
    updateUrl();
  }

  syncSavedUi();
  initDirectory();

  /* ------------------------------------------------------------------ *
   * 7. Reading progress
   * ------------------------------------------------------------------ */

  const readingBar = $('[data-reading-bar] span');
  const article = $('[data-reading]');

  if (readingBar && article) {
    let frame = 0;
    const paintProgress = function () {
      frame = 0;
      const rect = article.getBoundingClientRect();
      const viewport = window.innerHeight;
      const total = rect.height - viewport + 160;
      if (total <= 0) {
        readingBar.style.transform = 'scaleX(0)';
        return;
      }
      const scrolled = Math.min(Math.max(-rect.top + 120, 0), total);
      readingBar.style.transform = `scaleX(${scrolled / total})`;
    };
    window.addEventListener('scroll', function () {
      if (frame) return;
      frame = window.requestAnimationFrame(paintProgress);
    }, { passive: true });
    window.addEventListener('resize', paintProgress, { passive: true });
    paintProgress();
  }

  /* ------------------------------------------------------------------ *
   * 8. Copy link and clipboard helpers
   * ------------------------------------------------------------------ */

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      try {
        document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
      } catch (error) {
        reject(error);
      } finally {
        document.body.removeChild(field);
      }
    });
  }

  document.addEventListener('click', function (event) {
    const button = event.target.closest('[data-copy-link]');
    if (!button) return;
    copyText(window.location.href)
      .then(() => toast('Link copied'))
      .catch(() => toast('Could not copy the link'));
  });

  /* ------------------------------------------------------------------ *
   * 9. Command palette
   * ------------------------------------------------------------------ */

  function initPalette() {
    const dialog = $('#command-palette');
    if (!dialog) return;

    const input = $('#palette-input', dialog);
    const results = $('#palette-results', dialog);
    if (!input || !results) return;

    let items = [];
    let activeIndex = 0;
    let isOpen = false;

    function score(item, query) {
      const name = (item.n || '').toLowerCase();
      const domain = (item.d || '').toLowerCase();
      const category = (item.cn || '').toLowerCase();
      const kind = (item.k || '').toLowerCase();
      const haystack = `${name} ${domain} ${category} ${kind}`;
      const tokens = query.split(/\s+/).filter(Boolean);
      if (!tokens.length) return 1;
      if (!tokens.every((token) => haystack.includes(token))) return 0;
      if (name === query) return 120;
      if (name.startsWith(query)) return 100;
      if (name.includes(query)) return 80;
      if (domain.includes(query)) return 60;
      if (category.includes(query)) return 45;
      return 30;
    }

    function collect(query) {
      const pool = [...atlasData.sites, ...atlasData.categories, ...atlasData.pages];
      const q = query.trim().toLowerCase();
      if (!q) {
        const picks = atlasData.sites.filter((site) => site.f).slice(0, 4);
        return [...atlasData.pages.slice(0, 3), ...atlasData.categories, ...picks];
      }
      return pool
        .map((item) => ({ item, value: score(item, q) }))
        .filter((entry) => entry.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 14)
        .map((entry) => entry.item);
    }

    function markActive(index) {
      activeIndex = index;
      const nodes = $$('.palette-item', results);
      nodes.forEach(function (node, nodeIndex) {
        const active = nodeIndex === index;
        node.classList.toggle('is-active', active);
        node.setAttribute('aria-selected', String(active));
      });
      const activeNode = nodes[index];
      if (activeNode) {
        activeNode.scrollIntoView({ block: 'nearest' });
        input.setAttribute('aria-activedescendant', activeNode.id);
      }
    }

    function render() {
      items = collect(input.value);
      activeIndex = 0;

      if (!items.length) {
        results.innerHTML = '<p class="palette-empty">No site, discipline, or page matches that search.</p>';
        input.removeAttribute('aria-activedescendant');
        return;
      }

      results.innerHTML = items.map(function (item, index) {
        const kind = item.k || 'Page';
        const meta = item.d
          ? `${item.d}${item.cn ? ` · ${item.cn}` : ''}`
          : (item.count !== undefined ? `${item.count} sites` : 'WebAtlas page');
        const style = item.c ? ` style="--cat:${escapeHtml(item.c)}"` : '';
        return `<button class="palette-item" type="button" role="option" id="palette-opt-${index}" data-href="${escapeHtml(item.h)}" aria-selected="${index === 0}">
          <span class="palette-kind" data-kind="${escapeHtml(kind)}"${style}>${escapeHtml(kind)}</span>
          <span class="palette-main">
            <span class="palette-name">${escapeHtml(item.n)}</span>
            <span class="palette-meta">${escapeHtml(meta)}</span>
          </span>
          <span class="palette-go" aria-hidden="true">↵</span>
        </button>`;
      }).join('');

      markActive(0);
    }

    function open() {
      if (isOpen) return;
      isOpen = true;
      input.value = '';
      render();
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      document.body.classList.add('palette-open');
      input.focus();
    }

    function close() {
      if (!isOpen) return;
      isOpen = false;
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      document.body.classList.remove('palette-open');
    }

    function go(href) {
      if (!href) return;
      close();
      window.location.href = href;
    }

    document.addEventListener('click', function (event) {
      const trigger = event.target.closest('[data-palette-open]');
      if (trigger) {
        event.preventDefault();
        open();
      }
    });

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) close();
      const option = event.target.closest('.palette-item');
      if (option) go(option.dataset.href);
    });

    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      close();
    });

    results.addEventListener('mousemove', function (event) {
      const option = event.target.closest('.palette-item');
      if (!option) return;
      const index = $$('.palette-item', results).indexOf(option);
      if (index >= 0 && index !== activeIndex) markActive(index);
    });

    input.addEventListener('input', render);

    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (items.length) markActive((activeIndex + 1) % items.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (items.length) markActive((activeIndex - 1 + items.length) % items.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const current = items[activeIndex];
        if (current) go(current.h);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });

    document.addEventListener('click', function (event) {
      if (!isOpen) return;
      if (!dialog.contains(event.target) && !event.target.closest('[data-palette-open]')) close();
    });

    const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    $$('[data-kbd]').forEach(function (node) {
      node.textContent = isMac ? '⌘K' : 'Ctrl K';
    });

    document.addEventListener('keydown', function (event) {
      const typing = event.target.matches('input, textarea, select, [contenteditable="true"]');

      if ((event.metaKey || event.ctrlKey) && (event.key === 'k' || event.key === 'K')) {
        event.preventDefault();
        open();
        return;
      }

      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const search = $('#directory-search') || $('#category-search');
        if (search) {
          event.preventDefault();
          search.focus();
          search.select();
        } else {
          event.preventDefault();
          open();
        }
      }
    });
  }

  initPalette();

  /* ------------------------------------------------------------------ *
   * 10. Collection page
   * ------------------------------------------------------------------ */

  function initCollection() {
    const page = $('[data-collection-page]');
    if (!page) return;

    const list = $('[data-collection-list]');
    const empty = $('[data-collection-empty]');
    const countEl = $('[data-collection-count]');
    const searchInput = $('[data-collection-search]');
    const sortSelect = $('[data-collection-sort]');
    const filters = $$('[data-collection-filter]');
    const form = $('[data-collection-form]');
    const formTitle = $('[data-form-title]');
    const formCopy = $('[data-form-copy]');
    const formError = $('[data-form-error]');
    const submitButton = $('[data-submit]');
    const cancelButton = $('[data-cancel-edit]');
    const editInput = $('[data-edit-id]');
    const importInput = $('[data-import-input]');

    const state = { query: '', filter: 'all', sort: 'newest' };
    let editingId = null;

    function filteredItems() {
      const tokens = state.query.toLowerCase().split(/\s+/).filter(Boolean);
      return collection.items
        .filter(function (item) {
          const record = item.type === 'curated' ? catalogBySlug.get(item.slug) : null;
          const name = item.type === 'curated' ? (record ? record.n : '') : item.name;
          const domain = item.type === 'curated' ? (record ? record.d : '') : item.domain;
          const tag = item.type === 'curated' ? (record ? record.cn : '') : item.tag;
          const haystack = `${name} ${domain} ${tag} ${item.note}`.toLowerCase();
          if (tokens.length && !tokens.every((token) => haystack.includes(token))) return false;
          if (state.filter === 'curated' && item.type !== 'curated') return false;
          if (state.filter === 'custom' && item.type !== 'custom') return false;
          if (state.filter === 'notes' && !(item.note && item.note.trim())) return false;
          return true;
        })
        .sort(function (a, b) {
          if (state.sort === 'az') {
            const nameA = a.type === 'curated' ? (catalogBySlug.get(a.slug) || {}).n || '' : a.name;
            const nameB = b.type === 'curated' ? (catalogBySlug.get(b.slug) || {}).n || '' : b.name;
            return nameA.localeCompare(nameB);
          }
          if (state.sort === 'oldest') return String(a.addedAt).localeCompare(String(b.addedAt));
          return String(b.addedAt).localeCompare(String(a.addedAt));
        });
    }

    function noteMarkup(item) {
      const note = item.note && item.note.trim();
      const body = note
        ? `<p class="collection-note">${escapeHtml(note).replace(/\n/g, '<br>')}</p>`
        : '<p class="collection-note collection-note--empty">No personal note yet.</p>';
      return `<div class="collection-note-block" data-note-block="${escapeHtml(item.id)}">
        ${body}
        <button class="text-button" type="button" data-edit-note="${escapeHtml(item.id)}">${note ? 'Edit note' : 'Add a note'}</button>
      </div>`;
    }

    function logoMarkup(record, fallbackName) {
      if (record && record.l) {
        return `<span class="site-logo site-logo--collection" aria-hidden="true"><img src="${escapeHtml(record.l)}" alt="" width="40" height="40" loading="lazy" decoding="async"></span>`;
      }
      const letter = escapeHtml((fallbackName || '?').trim().charAt(0).toUpperCase());
      return `<span class="site-logo site-logo--collection site-logo--monogram" aria-hidden="true">${letter}</span>`;
    }

    function cardMarkup(item) {
      if (item.type === 'curated') {
        const record = catalogBySlug.get(item.slug);
        if (!record) return '';
        return `<article class="collection-card" style="--cat:${escapeHtml(record.c || '#8a7c5f')}">
          <div class="collection-card-top">
            <span class="collection-kind">Atlas entry</span>
            <span class="collection-date">Added ${escapeHtml(shortDate(item.addedAt))}</span>
            <button class="collection-remove" type="button" data-remove-item="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(record.n)} from your collection">×</button>
          </div>
          <div class="collection-heading">
            ${logoMarkup(record, record.n)}
            <div class="collection-heading-text">
              <h3 class="collection-title"><a class="notranslate" href="${escapeHtml(record.h)}">${escapeHtml(record.n)}</a></h3>
              <p class="collection-domain notranslate">${escapeHtml(record.d)}</p>
            </div>
          </div>
          ${noteMarkup(item)}
          <div class="collection-card-foot">
            <span class="collection-tag">${escapeHtml(record.cn || 'Atlas')}</span>
            <div class="collection-card-links">
              <a href="${escapeHtml(record.h)}">Field guide <span aria-hidden="true">→</span></a>
              <a href="${escapeHtml(record.u)}" target="_blank" rel="noopener noreferrer">Visit <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </article>`;
      }

      return `<article class="collection-card collection-card--custom" style="--cat:#c06a36">
        <div class="collection-card-top">
          <span class="collection-kind">Custom link</span>
          <span class="collection-date">Added ${escapeHtml(shortDate(item.addedAt))}</span>
          <button class="collection-remove" type="button" data-remove-item="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.name)} from your collection">×</button>
        </div>
        <div class="collection-heading">
          ${logoMarkup(null, item.name)}
          <div class="collection-heading-text">
            <h3 class="collection-title"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.name)}</a></h3>
            <p class="collection-domain">${escapeHtml(item.domain)}</p>
          </div>
        </div>
        ${noteMarkup(item)}
        <div class="collection-card-foot">
          <span class="collection-tag">${escapeHtml(item.tag || 'Custom')}</span>
          <div class="collection-card-links">
            <button class="text-button" type="button" data-edit-custom="${escapeHtml(item.id)}">Edit</button>
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Visit <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </article>`;
    }

    function updateMetrics() {
      const total = collection.items.length;
      $$('[data-metric-total]').forEach((node) => { node.textContent = String(total); });
      $$('[data-metric-curated]').forEach((node) => { node.textContent = String(curatedCount()); });
      $$('[data-metric-custom]').forEach((node) => { node.textContent = String(total - curatedCount()); });
      $$('[data-metric-notes]').forEach((node) => { node.textContent = String(noteCount()); });
      $$('[data-collection-filter]').forEach(function (chip) {
        const value = chip.dataset.collectionFilter;
        const pressed = value === state.filter;
        chip.classList.toggle('is-active', pressed);
        chip.setAttribute('aria-pressed', String(pressed));
        const badge = $('[data-filter-count]', chip);
        if (badge) {
          badge.textContent = String(value === 'curated' ? curatedCount()
            : value === 'custom' ? total - curatedCount()
            : value === 'notes' ? noteCount()
            : total);
        }
      });
    }

    function render() {
      const items = filteredItems();
      if (list) list.innerHTML = items.map(cardMarkup).join('');
      if (countEl) {
        countEl.textContent = items.length === collection.items.length
          ? `${items.length} ${items.length === 1 ? 'entry' : 'entries'}`
          : `${items.length} of ${collection.items.length} entries`;
      }
      if (empty) {
        empty.hidden = items.length > 0;
        const title = $('[data-empty-title]', empty);
        const copy = $('[data-empty-copy]', empty);
        const cta = $('.button', empty);
        if (cta) cta.hidden = collection.items.length > 0;
        if (title) {
          title.textContent = collection.items.length === 0 ? 'Your collection is empty.' : 'Nothing matches that view.';
        }
        if (copy) {
          copy.textContent = collection.items.length === 0
            ? 'Bookmark an atlas entry or add any website of your own. Everything stays in this browser.'
            : 'Clear the search or switch back to all entries.';
        }
      }
      updateMetrics();
    }

    function resetForm() {
      editingId = null;
      if (form) form.reset();
      if (editInput) editInput.value = '';
      if (formError) formError.hidden = true;
      if (formTitle) formTitle.textContent = 'Add a website';
      if (formCopy) formCopy.textContent = 'Any link, not only atlas entries. Give it a note you will actually use.';
      if (submitButton) submitButton.textContent = 'Add to collection';
      if (cancelButton) cancelButton.hidden = true;
    }

    function startEdit(item) {
      if (!item || !form) return;
      editingId = item.id;
      $('[name="name"]', form).value = item.name;
      $('[name="url"]', form).value = item.url;
      $('[name="note"]', form).value = item.note || '';
      $('[name="tag"]', form).value = item.tag || '';
      if (editInput) editInput.value = item.id;
      if (formError) formError.hidden = true;
      if (formTitle) formTitle.textContent = 'Edit this link';
      if (formCopy) formCopy.textContent = 'Update the address, label, or the note attached to it.';
      if (submitButton) submitButton.textContent = 'Save changes';
      if (cancelButton) cancelButton.hidden = false;
      form.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
      $('[name="name"]', form).focus({ preventScroll: true });
    }

    function startNoteEdit(id) {
      const item = collectionItem(id);
      const block = $(`[data-note-block="${CSS.escape(id)}"]`);
      if (!item || !block) return;
      block.innerHTML = `<label class="visually-hidden" for="note-${escapeHtml(id)}">Personal note</label>
        <textarea class="note-input" id="note-${escapeHtml(id)}" maxlength="${NOTE_LIMIT}" rows="4" placeholder="Why keep this site? A shortcut, a reminder, a quote...">${escapeHtml(item.note || '')}</textarea>
        <div class="note-actions">
          <button class="button button--primary" type="button" data-note-save="${escapeHtml(id)}">Save note</button>
          <button class="button button--ghost" type="button" data-note-cancel="${escapeHtml(id)}">Cancel</button>
        </div>`;
      const field = $('textarea', block);
      if (field) {
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
      }
    }

    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        const data = new FormData(form);
        const name = String(data.get('name') || '').trim();
        const rawUrl = String(data.get('url') || '').trim();
        const note = String(data.get('note') || '').slice(0, NOTE_LIMIT);
        const tag = String(data.get('tag') || '').trim().slice(0, 30);
        const url = normalizeUrl(rawUrl);

        if (!name) {
          if (formError) {
            formError.textContent = 'Give this link a name.';
            formError.hidden = false;
          }
          $('[name="name"]', form).focus();
          return;
        }

        if (!url) {
          if (formError) {
            formError.textContent = 'That URL does not look right. Use https://example.com.';
            formError.hidden = false;
          }
          $('[name="url"]', form).focus();
          return;
        }

        if (editingId) {
          const item = collectionItem(editingId);
          if (item) {
            item.name = name;
            item.url = url;
            item.domain = domainOf(url);
            item.note = note;
            item.tag = tag;
            item.updatedAt = new Date().toISOString();
            persistCollection();
            toast(`${name} updated`);
          }
        } else {
          collection.items.unshift({
            id: `custom:${uid()}`,
            type: 'custom',
            name,
            url,
            domain: domainOf(url),
            note,
            tag,
            addedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          persistCollection();
          toast(`${name} added to your collection`);
        }

        resetForm();
        render();
      });
    }

    if (cancelButton) {
      cancelButton.addEventListener('click', function () {
        resetForm();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.query = searchInput.value.trim();
        render();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.sort = sortSelect.value;
        render();
      });
    }

    filters.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.filter = chip.dataset.collectionFilter || 'all';
        render();
      });
    });

    page.addEventListener('click', function (event) {
      const removeButton = event.target.closest('[data-remove-item]');
      if (removeButton) {
        const item = collectionItem(removeButton.dataset.removeItem);
        if (!item) return;
        const record = item.type === 'curated' ? catalogBySlug.get(item.slug) : null;
        const name = record ? record.n : item.name;
        if (window.confirm(`Remove "${name}" from your collection?`)) {
          removeItem(item.id);
          resetForm();
          render();
          toast(`${name} removed`);
        }
        return;
      }

      const noteButton = event.target.closest('[data-edit-note]');
      if (noteButton) {
        startNoteEdit(noteButton.dataset.editNote);
        return;
      }

      const noteSave = event.target.closest('[data-note-save]');
      if (noteSave) {
        const item = collectionItem(noteSave.dataset.noteSave);
        const block = noteSave.closest('[data-note-block]');
        const field = block ? $('textarea', block) : null;
        if (item && field) {
          item.note = field.value.slice(0, NOTE_LIMIT);
          persistCollection();
          render();
          toast('Note saved');
        }
        return;
      }

      const noteCancel = event.target.closest('[data-note-cancel]');
      if (noteCancel) {
        render();
        return;
      }

      const editButton = event.target.closest('[data-edit-custom]');
      if (editButton) {
        startEdit(collectionItem(editButton.dataset.editCustom));
      }
    });

    const exportButton = $('[data-export-collection]');
    if (exportButton) {
      exportButton.addEventListener('click', function () {
        const payload = {
          app: 'WebAtlas',
          version: 2,
          exportedAt: new Date().toISOString(),
          items: collection.items
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `webatlas-collection-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('Collection exported');
      });
    }

    const importButton = $('[data-import-collection]');
    if (importButton && importInput) {
      importButton.addEventListener('click', function () {
        importInput.click();
      });
      importInput.addEventListener('change', function () {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          try {
            const parsed = JSON.parse(String(reader.result));
            const incoming = Array.isArray(parsed) ? parsed : parsed.items;
            if (!Array.isArray(incoming)) throw new Error('No items');
            let added = 0;
            let updated = 0;
            let skipped = 0;
            const existingIds = new Set(collection.items.map((item) => item.id));

            incoming.map(normalizeStoredItem).forEach(function (item) {
              if (!item) {
                skipped += 1;
                return;
              }
              if (item.type === 'curated' && !catalogBySlug.has(item.slug)) {
                skipped += 1;
                return;
              }
              if (existingIds.has(item.id)) {
                const current = collectionItem(item.id);
                if (current && !current.note && item.note) {
                  current.note = item.note;
                  updated += 1;
                } else {
                  skipped += 1;
                }
                return;
              }
              collection.items.push(item);
              existingIds.add(item.id);
              added += 1;
            });

            persistCollection();
            render();
            toast(`Imported ${added} new, ${updated} notes, skipped ${skipped}`);
          } catch (error) {
            toast('That file is not a valid collection export');
          } finally {
            importInput.value = '';
          }
        };
        reader.readAsText(file);
      });
    }

    const markdownButton = $('[data-copy-markdown]');
    if (markdownButton) {
      markdownButton.addEventListener('click', function () {
        if (!collection.items.length) {
          toast('Your collection is empty');
          return;
        }
        const lines = ['# My WebAtlas collection', ''];
        collection.items.forEach(function (item) {
          if (item.type === 'curated') {
            const record = catalogBySlug.get(item.slug);
            if (!record) return;
            lines.push(`- [${record.n}](${record.u})${item.note ? ` — ${item.note.replace(/\n/g, ' ')}` : ''}`);
          } else {
            lines.push(`- [${item.name}](${item.url})${item.note ? ` — ${item.note.replace(/\n/g, ' ')}` : ''}`);
          }
        });
        copyText(`${lines.join('\n')}\n`)
          .then(() => toast('Markdown copied'))
          .catch(() => toast('Could not copy the list'));
      });
    }

    const clearButton = $('[data-clear-collection]');
    if (clearButton) {
      clearButton.addEventListener('click', function () {
        if (!collection.items.length) {
          toast('Your collection is already empty');
          return;
        }
        if (window.confirm('Clear every saved site and note from this browser? This cannot be undone.')) {
          collection.items.length = 0;
          persistCollection();
          resetForm();
          render();
          toast('Collection cleared');
        }
      });
    }

    window.addEventListener('storage', function (event) {
      if (event.key !== COLLECTION_KEY) return;
      collection.items = loadCollection().items;
      syncSavedUi();
      render();
    });

    resetForm();
    render();
    syncSavedUi();
  }

  initCollection();

  /* ------------------------------------------------------------------ *
   * 11. Google Translate, loaded only on demand
   * ------------------------------------------------------------------ */

  const langSelects = $$('[data-lang-select]');

  if (langSelects.length) {
    const LANG_KEY = 'webatlas_lang';
    const INCLUDED = 'en,hi,bn,ta,te,mr,gu,es,fr,de,ja,ar';

    function setGoogTransCookie(langCode) {
      const value = langCode === 'en' ? '/en/en' : `/en/${langCode}`;
      const host = window.location.hostname;
      document.cookie = `googtrans=${value}; path=/`;
      if (host && host.includes('.')) {
        document.cookie = `googtrans=${value}; path=/; domain=.${host}`;
      }
    }

    function getSavedLang() {
      const saved = readStore(LANG_KEY);
      if (saved) return saved;
      const match = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([a-zA-Z-]+)/);
      return match ? match[1] : 'en';
    }

    function syncLangSelects(value) {
      langSelects.forEach(function (select) {
        if ($(`option[value="${value}"]`, select)) select.value = value;
      });
    }

    function triggerGoogleTranslate(langCode) {
      const combo = document.querySelector('.goog-te-combo');
      if (!combo) return false;
      combo.value = langCode;
      combo.dispatchEvent(new Event('change'));
      return true;
    }

    window.googleTranslateElementInit = function () {
      if (!window.google || !window.google.translate) return;
      new window.google.translate.TranslateElement(
        { pageLanguage: 'en', includedLanguages: INCLUDED, autoDisplay: false },
        'google_translate_element'
      );
      const saved = getSavedLang();
      if (saved && saved !== 'en') {
        window.setTimeout(function () {
          triggerGoogleTranslate(saved);
        }, 350);
      }
    };

    function loadGoogleTranslateScript() {
      if (document.getElementById('google-translate-script')) return;
      const script = document.createElement('script');
      script.id = 'google-translate-script';
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      document.head.appendChild(script);
    }

    const initialLang = getSavedLang();
    syncLangSelects(initialLang);

    if (initialLang !== 'en') {
      setGoogTransCookie(initialLang);
      loadGoogleTranslateScript();
    }

    langSelects.forEach(function (select) {
      select.addEventListener('change', function () {
        const targetLang = select.value;
        writeStore(LANG_KEY, targetLang);
        syncLangSelects(targetLang);
        setGoogTransCookie(targetLang);

        if (targetLang === 'en') {
          if (!triggerGoogleTranslate('en')) window.location.reload();
          return;
        }

        if (!triggerGoogleTranslate(targetLang)) {
          loadGoogleTranslateScript();
          window.setTimeout(function () {
            if (!triggerGoogleTranslate(targetLang)) window.location.reload();
          }, 900);
        }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * 12. PWA: install prompt, offline status, service worker
   * ------------------------------------------------------------------ */

  let deferredPrompt = null;

  function setStatus(selector, text) {
    $$(selector).forEach((node) => { node.textContent = text; });
  }

  function paintNetworkStatus() {
    const offline = !navigator.onLine;
    setStatus('[data-offline-status]', offline ? 'Offline — your collection is still here.' : 'Offline copy ready after the first visit.');
    const banner = $('[data-offline-banner]');
    if (banner) banner.hidden = !offline;
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    setStatus('[data-install-status]', 'Ready to install on this device.');
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    setStatus('[data-install-status]', 'Installed. Open it from your home screen or app list.');
    toast('WebAtlas installed');
  });

  document.addEventListener('click', function (event) {
    const button = event.target.closest('[data-install-app]');
    if (!button) return;
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          setStatus('[data-install-status]', 'Installed. It will open like an app.');
        }
        deferredPrompt = null;
      });
      return;
    }
    const help = $('[data-install-help]');
    if (help) help.hidden = false;
    toast('Use your browser menu to install this site');
  });

  window.addEventListener('online', paintNetworkStatus);
  window.addEventListener('offline', paintNetworkStatus);
  paintNetworkStatus();

  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', function () {
      const root = document.body.dataset.root || './';
      navigator.serviceWorker.register(`${root}sw.js`, { scope: root })
        .then(function (registration) {
          navigator.serviceWorker.ready.then(function () {
            setStatus('[data-install-status]', 'Offline copy cached for this device.');
            if (registration.active && navigator.serviceWorker.controller) {
              setStatus('[data-offline-status]', 'Cached — collection and pages work offline.');
            }
          });
        })
        .catch(function () {
          setStatus('[data-offline-status]', 'Offline caching is unavailable in this browser.');
        });
    });
  } else {
    setStatus('[data-offline-status]', 'Offline caching is unavailable in this browser.');
  }
})();
