(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  var i18n = GUIDE.i18n; var ui = GUIDE.ui; var util = GUIDE.util;
  var appRoot = null; var store = null; var loadResult = null; var router = null; var main = null; var searchController = null; var lastRouteKey = null;
  var scrollResetToken = 0; var savedScrollBehavior = null; var searchOverlay = null; var lastSearchTrigger = null;
  var lastLayoutKey = null;

  function t(key, params) { return i18n.t(key, params); }

  function guideName() { return t('shell.brand') + ' ' + t('shell.brandSuffix'); }

  function themeFromStorage() {
    var value = util.safeGet(root.localStorage, 'guide.theme', 'dark');
    return value === 'light' ? 'light' : 'dark';
  }

  function applyTheme(value) {
    document.documentElement.setAttribute('data-theme', value);
    util.safeSet(root.localStorage, 'guide.theme', value);
    var button = document.getElementById('theme-toggle');
    if (button) {
      var label = value === 'dark' ? t('theme.light') : t('theme.dark');
      button.setAttribute('aria-label', label); button.setAttribute('title', label);
      button.replaceChildren(ui.icon(value === 'dark' ? 'sun' : 'moon', 20));
    }
  }

  function localeCodeLabel(code) {
    if (code === 'id') return t('language.code.id');
    return t('language.code.en');
  }

  function nextLocale() {
    var languages = i18n.available();
    var current = i18n.getLocale();
    var index = Math.max(0, languages.indexOf(current));
    return languages[(index + 1) % languages.length];
  }

  function navItems() {
    return [
      { page: 'home', href: '#/', label: t('nav.home') }, { page: 'characters', href: '#/characters', label: t('nav.characters') },
      { page: 'fishing', href: '#/fishing', label: t('nav.fishing') },
      { page: 'maps', href: '#/maps', label: t('nav.maps') },
      { page: 'events', href: '#/events', label: t('nav.events') }, { page: 'quests', href: '#/quests', label: t('nav.quests') },
      { page: 'recipes', href: '#/recipes', label: t('nav.recipes') }
    ];
  }

  function tabItems() {
    return [
      { page: 'home', href: '#/', label: t('nav.home'), icon: 'home' },
      { page: 'characters', href: '#/characters', label: t('nav.characters'), icon: 'users' },
      { page: 'fishing', href: '#/fishing', label: t('nav.fishing'), icon: 'fish' },
      { page: 'maps', href: '#/maps', label: t('nav.maps'), icon: 'map' }
    ];
  }

  function trapFocus(container, event) {
    var focusable = Array.from(container.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]')).filter(function (node) {
      return node.tabIndex >= 0 && node.offsetParent !== null;
    });
    if (!focusable.length) { event.preventDefault(); container.focus(); return; }
    var first = focusable[0]; var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function bindHomeSearch() {
    var input = document.getElementById('home-search');
    var results = document.getElementById('home-search-results');
    if (input && results) searchController.bind(input, results);
  }

  function closeSearchOverlay() {
    if (!searchOverlay) return;
    var overlay = searchOverlay;
    var trigger = lastSearchTrigger;
    searchOverlay = null;
    lastSearchTrigger = null;
    overlay.remove();
    document.body.classList.remove('dialog-open');
    searchController.unbind();
    bindHomeSearch();
    if (trigger && document.contains(trigger)) trigger.focus({ preventScroll: true });
  }

  function openSearchOverlay(initialValue) {
    if (!searchController) return;
    if (searchOverlay) { searchController.focus(); return; }
    lastSearchTrigger = document.activeElement;
    var input = ui.el('input', {
      id: 'global-search', type: 'search', className: 'search-overlay-input',
      placeholder: t('search.placeholder'), 'aria-label': t('search.label')
    });
    var results = ui.el('div', { id: 'global-search-results', className: 'search-panel', role: 'listbox', hidden: true });
    var cancel = ui.button(t('search.cancel'), closeSearchOverlay, { className: 'search-cancel' });
    var panel = ui.el('div', {
      className: 'search-overlay-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('search.label'), tabindex: '-1'
    }, [
      ui.el('div', { className: 'search-overlay-bar' }, [ui.icon('search', 20), input, cancel]),
      results
    ]);
    var overlay = ui.el('div', { className: 'search-overlay', onMouseDown: function (event) { if (event.target === overlay) closeSearchOverlay(); } }, panel);
    overlay.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); closeSearchOverlay(); return; }
      if (event.key === 'Tab') trapFocus(panel, event);
    });
    if (initialValue) input.value = initialValue;
    document.body.appendChild(overlay);
    document.body.classList.add('dialog-open');
    searchOverlay = overlay;
    searchController.bind(input, results, {
      keepOpen: true,
      onEscape: closeSearchOverlay,
      onChoose: function (entry) {
        closeSearchOverlay();
        searchController.navigate(entry, document.activeElement);
      }
    });
    input.focus();
    if (input.value) input.select();
  }

  function focusSearch() {
    if (searchOverlay) { searchController.focus(); return; }
    if (document.querySelector('.dialog-overlay, .sheet-overlay, .map-viewer-overlay')) return;
    var route = router ? router.current() : { page: 'home' };
    var hero = document.getElementById('home-search');
    if (route.page === 'home' && hero && hero.offsetParent !== null) {
      searchController.focus();
      if (hero.select) hero.select();
      return;
    }
    openSearchOverlay();
  }

  function openMoreSheet(moreButton) {
    var currentRoute = router ? router.current() : { page: 'home' };
    var links = [
      { href: '#/recipes', label: t('nav.recipes') },
      { href: '#/quests', label: t('nav.quests') },
      { href: '#/events', label: t('nav.events') }
    ];
    var language = ui.button(localeCodeLabel(i18n.getLocale()), function () {
      var next = nextLocale();
      i18n.setLocale(next);
    }, { className: 'language-toggle', 'aria-label': t('language.switchTo', { language: i18n.localeLabel(nextLocale()) }) });
    var themeValue = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    var themeButton = ui.button('', function () {
      applyTheme(themeValue);
      ui.closeSheet();
    }, { className: 'theme-toggle', 'aria-label': themeValue === 'dark' ? t('theme.light') : t('theme.dark') });
    themeButton.replaceChildren(ui.icon(themeValue === 'dark' ? 'moon' : 'sun', 18), ui.el('span', {}, themeValue === 'dark' ? t('shell.dark') : t('shell.light')));
    var content = ui.el('div', {}, [
      ui.el('nav', { className: 'sheet-links', 'aria-label': t('nav.primary') }, links.map(function (item) {
        return ui.el('a', {
          href: item.href, 'aria-current': item.href === '#/' + currentRoute.page ? 'page' : null,
          onClick: function (event) {
            if (item.href === root.location.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) ui.closeSheet();
          }
        }, [ui.el('span', {}, item.label), ui.icon('chev', 18)]);
      })),
      ui.el('div', { className: 'sheet-row' }, [ui.el('span', { className: 'sheet-label' }, t('shell.language')), ui.el('span', { className: 'sheet-control' }, language)]),
      ui.el('div', { className: 'sheet-row' }, [ui.el('span', { className: 'sheet-label' }, t('shell.theme')), ui.el('span', { className: 'sheet-control' }, themeButton)])
    ]);
    moreButton.setAttribute('aria-expanded', 'true');
    moreButton.classList.add('active');
    ui.sheet({
      title: t('shell.moreTitle'),
      content: content,
      onClose: function () {
        moreButton.setAttribute('aria-expanded', 'false');
        if (router) updateNavigation(router.current());
      }
    });
  }

  function buildShell() {
    var currentRoute = router ? router.current() : { page: 'home' };
    closeSearchOverlay();
    ui.closeSheet();
    var theme = ui.button('', function () { applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); }, { id: 'theme-toggle', className: 'theme-toggle' });
    var search = ui.button('', focusSearch, { className: 'search-toggle', 'aria-label': t('shell.searchGuide'), title: t('shell.searchGuide') });
    search.appendChild(ui.icon('search', 20));
    var actions = ui.el('div', { className: 'header-actions' });
    if (i18n.available().length > 1) {
      var languages = i18n.available();
      var currentLanguage = i18n.getLocale();
      var currentIndex = Math.max(0, languages.indexOf(currentLanguage));
      var nextLanguage = languages[(currentIndex + 1) % languages.length];
      var languageLabel = t('language.switchTo', { language: i18n.localeLabel(nextLanguage) });
      var language = ui.button(localeCodeLabel(currentLanguage), function () { i18n.setLocale(nextLanguage); }, {
        id: 'language-toggle', className: 'language-toggle', 'aria-label': languageLabel, title: languageLabel
      });
      actions.appendChild(language);
    }
    actions.appendChild(theme);
    actions.appendChild(search);
    var brand = ui.el('a', { href: '#/', className: 'brand' }, [ui.icon('moon', 24), ui.el('span', { className: 'brand-name' }, [t('shell.brand') + ' ', ui.el('span', { className: 'brand-suffix' }, t('shell.brandSuffix'))])]);
    var header = ui.el('header', { className: 'site-header' }, [brand, ui.el('nav', { className: 'site-nav', 'aria-label': t('nav.primary') }, ui.el('ul', {}, navItems().map(function (item) {
      return ui.el('li', {}, ui.el('a', { href: item.href, className: item.page === currentRoute.page ? 'active' : '', 'aria-current': item.page === currentRoute.page ? 'page' : null }, item.label));
    }))), actions]);
    main = ui.el('main', { id: 'main-content', className: 'main-content', tabindex: '-1' });
    var footerTemplate = t('footer.support'); var footerMarker = '{icon}'; var footerMarkerIndex = footerTemplate.indexOf(footerMarker);
    var footerContent = footerMarkerIndex === -1 ? footerTemplate : [
      footerTemplate.slice(0, footerMarkerIndex).trimEnd(),
      ui.el('img', { className: 'footer-cendol-icon', src: 'assets/icons/cendol_icon.svg', alt: '', 'aria-hidden': 'true' }),
      footerTemplate.slice(footerMarkerIndex + footerMarker.length).trimStart()
    ];
    var footer = ui.el('footer', { className: 'site-footer' }, [
      ui.el('p', { className: 'footer-disclaimer' }, t('footer.disclaimer')),
      ui.el('a', { href: 'https://trakteer.id/demon_lord14', target: '_blank', rel: 'noopener noreferrer', 'aria-label': t('footer.supportLabel') }, footerContent)
    ]);
    var moreButton = ui.el('button', { type: 'button', className: 'tab-more', 'data-page': 'more', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': t('shell.more'), onClick: function () { openMoreSheet(moreButton); } }, [ui.icon('more', 22), ui.el('span', {}, t('shell.more'))]);
    var tabBar = ui.el('nav', { className: 'tab-bar', 'aria-label': t('shell.tabsLabel') }, tabItems().map(function (item) {
      return ui.el('a', { href: item.href, 'data-page': item.page, className: item.page === currentRoute.page ? 'active' : '', 'aria-current': item.page === currentRoute.page ? 'page' : null }, [ui.icon(item.icon, 22), ui.el('span', {}, item.label)]);
    }).concat([moreButton]));
    var shell = ui.el('div', { className: 'app-shell' }, [header, main, footer, tabBar]);
    appRoot.replaceChildren(shell);
    applyTheme(themeFromStorage());
    if (searchController) searchController.setStore(store);
    else searchController = GUIDE.search.init(store, ui, i18n);
    GUIDE.app.search = searchController;
    GUIDE.app.openSearch = openSearchOverlay;
    GUIDE.app.focusSearch = focusSearch;
    GUIDE.app.closeSearch = closeSearchOverlay;
  }

  function updateNavigation(route) {
    document.querySelectorAll('.site-nav a').forEach(function (link) {
      var page = GUIDE.router.parse(link.getAttribute('href')).page; var active = page === route.page;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('.tab-bar [data-page]').forEach(function (node) {
      var page = node.getAttribute('data-page');
      var active = page === 'more' ? ['recipes', 'quests', 'events'].indexOf(route.page) !== -1 : page === route.page;
      node.classList.toggle('active', active);
      if (node.tagName === 'A') {
        if (active) node.setAttribute('aria-current', 'page'); else node.removeAttribute('aria-current');
      }
    });
  }

  function routeKey(route) {
    return [route.page || '', route.id === null || route.id === undefined ? '' : String(route.id), route.unknown ? 'unknown' : 'known'].join('|');
  }

  function resetPageScroll() {
    var token = ++scrollResetToken;
    var html = document.documentElement;
    if (savedScrollBehavior === null) savedScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    function reset() {
      html.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      if (main) main.scrollTop = 0;
      root.scrollTo(0, 0);
    }
    reset();
    root.requestAnimationFrame(function () {
      reset();
      root.requestAnimationFrame(function () {
        if (token !== scrollResetToken) return;
        reset();
        html.style.scrollBehavior = savedScrollBehavior;
        savedScrollBehavior = null;
      });
    });
  }

  function layoutKey() {
    // These mirror the structural breakpoints in the page renderers: Maps/Recipes at 699px, Fishing at 899px.
    var mapsMobile = !!(root.matchMedia && root.matchMedia('(max-width: 699px)').matches);
    var fishingMobile = !!(root.matchMedia && root.matchMedia('(max-width: 899px)').matches);
    return (mapsMobile ? 'm' : 'd') + (fishingMobile ? 'm' : 'd');
  }

  function bindResponsiveLayout() {
    lastLayoutKey = layoutKey();
    if (!root.matchMedia) return;
    var queries = [root.matchMedia('(max-width: 699px)'), root.matchMedia('(max-width: 899px)')];
    function onChange() {
      var next = layoutKey();
      if (next === lastLayoutKey) return;
      lastLayoutKey = next;
      if (router) renderRoute(router.current());
    }
    queries.forEach(function (query) {
      if (!query) return;
      if (query.addEventListener) query.addEventListener('change', onChange);
      else if (query.addListener) query.addListener(onChange);
    });
  }

  function renderRoute(route) {
    if (!store || !main) return;
    closeSearchOverlay();
    ui.closeSheet();
    if (searchController) searchController.unbind();
    var nextRouteKey = routeKey(route); var changedPage = nextRouteKey !== lastRouteKey;
    var page = GUIDE.pages[route.page] || GUIDE.pages.home; var result = page.render(route, { store: store, source: loadResult.source });
    main.replaceChildren(result.node); updateNavigation(route);
    if (route.page === 'characters' && route.id !== null && route.id !== undefined) document.body.setAttribute('data-page', 'character-detail');
    else if (route.page === 'fishing' && route.id !== null && route.id !== undefined) document.body.setAttribute('data-page', 'fishing-detail');
    else if (route.page === 'recipes' && route.id !== null && route.id !== undefined) document.body.setAttribute('data-page', 'recipe-detail');
    else if (route.page === 'maps' && route.id !== null && route.id !== undefined) document.body.setAttribute('data-page', 'map-detail');
    else document.body.removeAttribute('data-page');
    if (route.page === 'home') bindHomeSearch();
    document.title = t('app.documentTitle', { page: result.title, game: guideName() });
    main.focus({ preventScroll: true });
    var sameFishing = route.page === 'fishing' && lastRouteKey !== null && lastRouteKey.split('|')[0] === 'fishing';
    lastRouteKey = nextRouteKey;
    if (changedPage && !sameFishing) resetPageScroll();
  }

  function renderFailure() {
    var failure = ui.el('main', { id: 'main-content', className: 'boot failure', tabindex: '-1' }, [
      ui.heading(1, t('data.failed.title')), ui.el('p', {}, t('data.failed.intro')), ui.el('ol', {}, [ui.el('li', {}, t('data.failed.server')), ui.el('li', {}, t('data.failed.bundle'))])
    ]);
    appRoot.replaceChildren(failure); document.title = t('data.failed.title'); failure.focus();
  }

  function updateProgress(name, current, total) {
    var progress = document.getElementById('boot-progress'); var status = document.getElementById('boot-status');
    if (progress) { progress.max = total; progress.value = current; }
    if (status) status.textContent = t('loading.dataset', { name: name, current: i18n.n(current), total: i18n.n(total) });
  }

  async function start() {
    appRoot = document.getElementById('app'); i18n.initialize(); i18n.apply(document); applyTheme(themeFromStorage());
    try { if ('scrollRestoration' in root.history) root.history.scrollRestoration = 'manual'; } catch (_) { /* Optional browser behavior. */ }
    loadResult = await GUIDE.data.loadBrowser(updateProgress);
    if (!loadResult.ok) { if (console && console.warn) console.warn(t('data.failed.title')); renderFailure(); return; }
    store = GUIDE.storeLogic.create(loadResult.datasets, i18n.getLocale()); ui.init(store);
    router = GUIDE.router.create(renderRoute); buildShell();
    GUIDE.app.store = store; GUIDE.app.renderRoute = function () { renderRoute(router.current()); };
    i18n.onChange(function () {
      store = GUIDE.storeLogic.create(loadResult.datasets, i18n.getLocale());
      ui.init(store); GUIDE.app.store = store;
      buildShell(); renderRoute(router.current());
    });
    router.start();
    bindResponsiveLayout();
  }

  function isTypingTarget(node) {
    if (!node || !node.tagName) return false;
    var tag = node.tagName.toLocaleLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || node.isContentEditable;
  }

  GUIDE.app = { start: start, renderRoute: function () {} };
  root.addEventListener('DOMContentLoaded', start, { once: true });
  root.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
      event.preventDefault();
      focusSearch();
      return;
    }
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isTypingTarget(event.target)) {
      var pageSearch = document.querySelector('.rc-search-input, .mp-search-input');
      event.preventDefault();
      if (pageSearch) pageSearch.focus();
      else focusSearch();
    }
  });
})(window);
