(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  GUIDE.pages = GUIDE.pages || {};
  var state = {
    view: 'cards', query: '', romance: 'all', season: 'all',
    sort: 'default', calendarSeason: null, mobileSearchOpen: false
  };

  function birthdayText(character) {
    var t = GUIDE.i18n.t; var n = GUIDE.i18n.n;
    if (!character.birthday) return t('common.unknown');
    return t('characters.birthdayValue', { season: String(character.birthday.season), day: n(character.birthday.day) });
  }

  var REACTIONS = ['loved', 'liked', 'neutral', 'disliked', 'hated'];
  var detailState = {
    characterId: null, tab: 'gifts', reaction: null, query: '', category: 'all',
    showUsedInRecipes: false, visible: 12, view: 'grid'
  };
  var detailObserver = null;

  function resetDetailState(character) {
    if (detailState.characterId === character.id) return;
    detailState.characterId = character.id;
    detailState.tab = 'gifts';
    detailState.reaction = null;
    detailState.query = '';
    detailState.category = 'all';
    detailState.showUsedInRecipes = false;
    detailState.visible = 12;
    detailState.view = 'grid';
  }

  function giftItems(gift, reaction, store) {
    return (gift && gift[reaction] || []).map(function (id) { return store.getItem(id); }).filter(Boolean);
  }

  function giftCounts(gift, store) {
    var counts = {};
    REACTIONS.forEach(function (reaction) { counts[reaction] = giftItems(gift, reaction, store).length; });
    return counts;
  }

  function defaultReaction(gift, counts) {
    if (!gift) return null;
    if (detailState.reaction && counts[detailState.reaction]) return detailState.reaction;
    detailState.reaction = REACTIONS.find(function (reaction) { return counts[reaction] > 0; }) || 'neutral';
    return detailState.reaction;
  }

  function detailSearch(input) {
    var timer = null;
    function commit() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (detailState.query === input.value) return;
      var focus = document.activeElement === input;
      var start = input.selectionStart;
      var end = input.selectionEnd;
      detailState.query = input.value;
      detailState.visible = 12;
      rerender('cd-search', focus ? [start, end] : null);
    }
    input.addEventListener('input', function () {
      if (timer) clearTimeout(timer);
      timer = setTimeout(commit, 150);
    });
  }

  function detailTabs(active) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    var entries = [
      { id: 'gifts', label: t('characters.gifts') },
      { id: 'events', label: t('nav.events') },
      { id: 'quests', label: t('nav.quests') }
    ];
    var list = ui.el('div', { className: 'cd-tabs', role: 'tablist', 'aria-label': t('characters.detailTabs') });
    entries.forEach(function (entry, index) {
      list.appendChild(ui.el('button', {
        type: 'button', className: 'cd-tab', role: 'tab', id: 'cd-tab-' + entry.id,
        'aria-selected': String(entry.id === active), 'aria-controls': entry.id === active ? 'cd-panel-' + entry.id : null,
        tabindex: entry.id === active ? '0' : '-1', 'data-focus': 'cd-tab-' + entry.id,
        onClick: function () { detailState.tab = entry.id; rerender('cd-tab-' + entry.id); },
        onKeydown: function (event) {
          var next = null;
          if (event.key === 'ArrowRight') next = (index + 1) % entries.length;
          else if (event.key === 'ArrowLeft') next = (index - 1 + entries.length) % entries.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = entries.length - 1;
          if (next === null) return;
          event.preventDefault();
          detailState.tab = entries[next].id;
          rerender('cd-tab-' + entries[next].id);
        }
      }, entry.label));
    });
    return list;
  }

  function detailEmpty(kind, title, hint) {
    var ui = GUIDE.ui;
    return ui.el('div', { className: 'cd-empty' }, [ui.icon(kind, 34), ui.heading(3, title), ui.el('p', {}, hint)]);
  }

  function eventsPanel(character, store) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    var events = store.lists.events.filter(function (event) { return event.characterId === character.id; });
    if (!events.length) return detailEmpty('spark', t('characters.eventsEmptyTitle'), t('characters.eventsEmptyHint', { name: character.name }));
    return ui.el('div', { className: 'cd-list' }, events.map(function (event) {
      return ui.el('article', { className: 'cd-list-card' }, [
        ui.el('span', { className: 'cd-list-icon' }, ui.icon('cal', 20)),
        ui.el('span', { className: 'cd-list-body' }, [
          ui.heading(3, event.title),
          event.summary ? ui.el('p', {}, event.summary) : null
        ])
      ]);
    }));
  }

  function questsPanel(character, store) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    var quests = store.questsByGiver.get(character.id) || [];
    if (!quests.length) return detailEmpty('book', t('characters.questsEmptyTitle'), t('characters.questsEmptyHint', { name: character.name }));
    return ui.el('div', {}, [
      ui.el('h2', { className: 'visually-hidden' }, t('characters.relatedQuests')),
      ui.el('div', { className: 'cd-list' }, quests.map(function (quest) {
        var steps = (quest.steps || []).length;
        return ui.el('a', { href: '#/quests/' + encodeURIComponent(quest.id), className: 'cd-list-card' }, [
          ui.el('span', { className: 'cd-list-icon' }, ui.icon('book', 20)),
          ui.el('span', { className: 'cd-list-body' }, [
            ui.heading(3, quest.title),
            ui.el('span', { className: 'cd-list-meta' }, GUIDE.i18n.plural('home.quests.steps', steps, { n: GUIDE.i18n.n(steps) }))
          ]),
          ui.el('span', { className: 'cd-list-chev' }, ui.icon('chev', 18))
        ]);
      }))
    ]);
  }

  function giftPanel(character, store, gift) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var n = GUIDE.i18n.n;
    if (!gift) return ui.emptyState('notFound');
    var counts = giftCounts(gift, store);
    var reaction = defaultReaction(gift, counts);
    var group = giftItems(gift, reaction, store);
    var kinds = [];
    group.forEach(function (item) {
      var kind = GUIDE.util.itemKind(item);
      if (kinds.indexOf(kind) === -1) kinds.push(kind);
    });
    if (detailState.category !== 'all' && kinds.indexOf(detailState.category) === -1) detailState.category = 'all';

    var reactionSeg = ui.segmented({
      label: t('characters.giftPreferences'),
      value: reaction,
      className: 'cd-reactions',
      options: REACTIONS.map(function (entry) {
        return {
          value: entry,
          label: t('reaction.' + entry) + ' ' + n(counts[entry]),
          disabled: counts[entry] === 0,
          focusKey: 'cd-reaction-' + entry
        };
      }),
      onChange: function (value) {
        detailState.reaction = value;
        detailState.category = 'all';
        detailState.visible = 12;
        rerender('cd-reaction-' + value);
      }
    });

    var searchInput = ui.el('input', {
      id: 'cd-item-search', type: 'search', value: detailState.query,
      placeholder: t('characters.searchItemsPlaceholder'), 'aria-label': t('characters.searchItems'),
      'data-focus': 'cd-search', autocomplete: 'off'
    });
    detailSearch(searchInput);
    var search = ui.el('label', { className: 'cd-search' }, [ui.icon('search', 18), searchInput]);

    var viewSeg = ui.segmented({
      label: t('characters.itemViewLabel'),
      value: detailState.view,
      className: 'cd-view-toggle',
      options: [
        { value: 'grid', label: t('characters.viewGrid'), icon: 'grid', focusKey: 'cd-view-grid' },
        { value: 'list', label: t('characters.viewList'), icon: 'list', focusKey: 'cd-view-list' }
      ],
      onChange: function (value) { detailState.view = value; rerender('cd-view-' + value); }
    });

    var chips = [chipNode(t('common.all'), {
      pressed: detailState.category === 'all',
      focusKey: 'cd-cat-all',
      onClick: function () { detailState.category = 'all'; detailState.visible = 12; rerender('cd-cat-all'); }
    })];
    kinds.forEach(function (kind) {
      chips.push(chipNode(ui.itemKindLabel(kind), {
        pressed: detailState.category === kind,
        focusKey: 'cd-cat-' + kind,
        onClick: function () { detailState.category = kind; detailState.visible = 12; rerender('cd-cat-' + kind); }
      }));
    });
    chips.push(chipNode(t('characters.usedInRecipes'), {
      icon: 'bag',
      className: 'cd-used-chip',
      pressed: detailState.showUsedInRecipes,
      focusKey: 'cd-used-recipes',
      onClick: function () { detailState.showUsedInRecipes = !detailState.showUsedInRecipes; detailState.visible = 12; rerender('cd-used-recipes'); }
    }));

    var filtered = group.filter(function (item) {
      if (detailState.category !== 'all' && GUIDE.util.itemKind(item) !== detailState.category) return false;
      if (detailState.showUsedInRecipes && !(store.recipesUsingItem.get(item.id) || []).length) return false;
      if (detailState.query) {
        var haystack = String(item.name) + ' ' + ui.itemKindLabel(GUIDE.util.itemKind(item));
        if (GUIDE.util.normalizeSearch(haystack).indexOf(GUIDE.util.normalizeSearch(detailState.query)) === -1) return false;
      }
      return true;
    });
    var visible = filtered.slice(0, detailState.visible);
    var grid = visible.length ? ui.el('div', { className: 'cd-item-grid' + (detailState.view === 'list' ? ' is-list' : '') }, visible.map(function (item) {
      return ui.itemCard(item.id, { compact: detailState.view === 'grid', characterId: character.id, focusKey: 'cd-item-' + item.id });
    })) : ui.emptyState('noResults', t('characters.noItems'));

    var remaining = filtered.length - visible.length;
    var more = null;
    if (remaining > 0) {
      var nextItem = filtered[detailState.visible];
      var moreCount = Math.min(24, remaining);
      more = ui.el('div', { className: 'cd-show-more' }, ui.button(t('characters.showMoreItems', { n: n(moreCount) }), function () {
        detailState.visible += 24;
        rerender(nextItem ? 'cd-item-' + nextItem.id : 'cd-tab-gifts');
      }, { className: 'cd-show-more-button', 'data-focus': 'cd-more' }));
    }

    return ui.el('div', {}, [
      ui.el('div', { className: 'cd-gift-toolbar' }, [
        reactionSeg,
        ui.el('div', { className: 'cd-searchrow' }, [search, viewSeg]),
        ui.el('div', { className: 'cd-category-chips', role: 'group', 'aria-label': t('item.category') }, chips)
      ]),
      grid,
      more
    ]);
  }

  function heroPortrait(character) {
    var ui = GUIDE.ui; var util = GUIDE.util; var source = util.thumb('hero', character.portrait);
    if (!source) return ui.spriteImage(character.portrait, '', 420, 'cd-portrait-fallback');
    var image = ui.el('img', {
      className: 'cd-hero-portrait', src: source, alt: '', width: 840, height: 1050,
      loading: 'eager', decoding: 'async', fetchpriority: 'high'
    });
    image.addEventListener('error', function () {
      image.replaceWith(ui.spriteImage(character.portrait, '', 420, 'cd-portrait-fallback'));
    }, { once: true });
    return image;
  }

  function roleText(character) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var role = characterRole(character);
    if (role) return ui.el('p', { className: 'cd-role' }, role);
    return ui.el('p', { className: 'cd-role' }, [
      ui.el('span', { 'aria-hidden': 'true' }, '—'),
      ui.el('span', { className: 'visually-hidden' }, t('characters.noRole'))
    ]);
  }

  function birthdayValue(character) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    if (!character.birthday) return ui.el('span', { className: 'unknown' }, t('common.unknown'));
    return ui.el('span', { className: 'cd-season-value' }, [
      seasonDot(character.birthday.season),
      ui.el('span', {}, birthdayLabel(character))
    ]);
  }

  function factRow(label, value) {
    return GUIDE.ui.el('div', { className: 'cd-fact' }, [GUIDE.ui.el('dt', {}, label), GUIDE.ui.el('dd', {}, value)]);
  }

  function detailFacts(character) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    return ui.el('dl', { className: 'cd-facts' }, [
      factRow(t('characters.birthday'), birthdayValue(character)),
      factRow(t('characters.home'), character.home ? String(character.home) : ui.el('span', { className: 'unknown' }, t('common.unknown'))),
      factRow(t('characters.romanceable'), character.romanceable === null || character.romanceable === undefined ? ui.el('span', { className: 'unknown' }, t('common.unknown')) : character.romanceable ? t('common.yes') : t('common.no'))
    ]);
  }

  function mobileChips(character) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    var romance = character.romanceable === true ? t('characters.romanceYes') : character.romanceable === false ? t('characters.romanceNo') : t('common.unknown');
    return ui.el('div', { className: 'cd-mobile-chips' }, [
      ui.el('span', { className: 'cd-mobile-chip' }, [
        character.birthday ? seasonDot(character.birthday.season) : null,
        ui.el('span', {}, character.birthday ? birthdayLabel(character) : t('common.unknown'))
      ]),
      ui.el('span', { className: 'cd-mobile-chip' }, romance)
    ]);
  }

  function shareCharacter(character) {
    var t = GUIDE.i18n.t;
    var status = document.querySelector('[data-cd-share-status]');
    var data = { title: character.name, text: character.name, url: root.location.href };
    function copied() {
      if (!status) return;
      status.textContent = t('characters.shareCopied');
      setTimeout(function () { if (status) status.textContent = ''; }, 2400);
    }
    if (root.navigator && typeof root.navigator.share === 'function') {
      root.navigator.share(data).catch(function () { /* The user dismissed the share sheet. */ });
      return;
    }
    if (root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === 'function') {
      root.navigator.clipboard.writeText(root.location.href).then(copied, function () { /* Clipboard permission denied. */ });
    }
  }

  function mobileBar(character) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    return ui.el('div', { className: 'cd-mobile-bar' }, [
      ui.el('a', { href: '#/characters', className: 'cd-mobile-back', 'aria-label': t('characters.backToList') }, ui.icon('chev', 20)),
      ui.el('button', {
        type: 'button', className: 'cd-mobile-share', 'aria-label': t('characters.share', { name: character.name }),
        onClick: function () { shareCharacter(character); }
      }, ui.icon('share', 20)),
      ui.el('span', { className: 'visually-hidden', 'aria-live': 'polite', 'data-cd-share-status': '' })
    ]);
  }

  function stickyHeader(character, meta) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var source = GUIDE.util.thumb('hero', character.portrait);
    return ui.el('div', { className: 'cd-mobile-sticky', 'data-cd-sticky': '' }, [
      ui.el('a', { href: '#/characters', className: 'cd-sticky-back', 'aria-label': t('characters.backToList') }, ui.icon('chev', 18)),
      source ? ui.el('img', { className: 'cd-sticky-avatar', src: source, alt: '', width: 36, height: 36, loading: 'lazy' }) : ui.spriteImage(character.portrait, '', 36, 'cd-sticky-avatar'),
      ui.el('span', { className: 'cd-sticky-name' }, character.name),
      ui.el('span', { className: 'cd-sticky-meta' }, meta)
    ]);
  }

  function bindDetailObserver(node) {
    if (detailObserver) { detailObserver.disconnect(); detailObserver = null; }
    if (!root.IntersectionObserver) return;
    var hero = node.querySelector('.cd-hero');
    if (!hero) return;
    detailObserver = new root.IntersectionObserver(function (entries) {
      var entry = entries[entries.length - 1];
      node.classList.toggle('is-scrolled', !entry.isIntersecting && entry.boundingClientRect.top < 0);
    }, { threshold: 0 });
    detailObserver.observe(hero);
  }

  function detail(character, context) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var store = context.store;
    if (detailObserver) { detailObserver.disconnect(); detailObserver = null; }
    if (!character) return { node: ui.el('div', { className: 'page' }, [ui.heading(1, t('characters.notFound')), ui.emptyState('notFound'), ui.link('#/characters', t('common.back'))]), title: t('nav.characters') };
    resetDetailState(character);
    var gift = store.giftByCharacter.get(character.id);
    var counts = gift ? giftCounts(gift, store) : null;
    var reaction = gift ? defaultReaction(gift, counts) : null;
    var selectedPanel;
    if (detailState.tab === 'events') selectedPanel = eventsPanel(character, store);
    else if (detailState.tab === 'quests') selectedPanel = questsPanel(character, store);
    else selectedPanel = giftPanel(character, store, gift);
    var stickyMeta = reaction ? ui.reactionLabel(reaction) + ' · ' + GUIDE.i18n.n(counts[reaction]) : t(detailState.tab === 'events' ? 'nav.events' : detailState.tab === 'quests' ? 'nav.quests' : 'characters.gifts');
    var panel = ui.el('div', {
      className: 'cd-panel', id: 'cd-panel-' + detailState.tab, role: 'tabpanel',
      'aria-labelledby': 'cd-tab-' + detailState.tab
    }, selectedPanel);
    var node = ui.el('article', { className: 'page cd-page' }, [
      mobileBar(character),
      stickyHeader(character, stickyMeta),
      ui.datasetNotice('characters'),
      ui.el('nav', { className: 'cd-breadcrumb-wrap' }, ui.link('#/characters', [
        ui.el('span', { 'aria-hidden': 'true' }, '‹'),
        ui.el('span', {}, t('nav.characters'))
      ], 'cd-breadcrumb')),
      ui.el('div', { className: 'cd-layout' }, [
        ui.el('aside', { className: 'cd-hero' }, [
          ui.el('div', { className: 'cd-portrait-wrap' }, [
            ui.el('div', { className: 'cd-arch' }, heroPortrait(character)),
            ui.el('span', { className: 'cd-moon', 'aria-hidden': 'true' }, ui.icon('moon', 40))
          ]),
          ui.heading(1, character.name, 'cd-name'),
          roleText(character),
          mobileChips(character),
          detailFacts(character)
        ]),
        ui.el('section', { className: 'cd-main' }, [detailTabs(detailState.tab), panel])
      ])
    ]);
    bindDetailObserver(node);
    return { node: node, title: character.name };
  }

  var SEASONS = ['spring', 'summer', 'autumn', 'winter', 'moonspring'];
  var ribbonResizeBound = false;
  var ribbonFrame = 0;

  function rerender(focusKey, selection) {
    if (!GUIDE.app) return;
    var key = focusKey === undefined ? focusedKey() : focusKey;
    GUIDE.app.renderRoute();
    if (!key) return;
    var safeKey = String(key).replace(/[^a-zA-Z0-9_-]/g, '');
    var next = document.querySelector('[data-focus="' + safeKey + '"]');
    if (!next) return;
    next.focus({ preventScroll: true });
    if (selection && typeof next.setSelectionRange === 'function') {
      next.setSelectionRange(selection[0], selection[1]);
    }
  }

  function focusedKey() {
    var active = document.activeElement;
    return active && active.getAttribute ? active.getAttribute('data-focus') : null;
  }

  function seasonLabel(season) {
    var t = GUIDE.i18n.t;
    if (season === 'spring') return t('season.spring');
    if (season === 'summer') return t('season.summer');
    if (season === 'autumn') return t('season.autumn');
    if (season === 'winter') return t('season.winter');
    if (season === 'moonspring') return t('season.moonspring');
    return String(season);
  }

  function seasonDot(season) {
    return GUIDE.ui.el('span', {
      className: 'chars-season-dot',
      'aria-hidden': 'true',
      style: '--season-dot: var(--season-' + season + ')'
    });
  }

  function characterRole(character) {
    var value = character && character.desc;
    if (value && typeof value === 'object' && value.raw) value = value.raw;
    var text = value === null || value === undefined ? '' : String(value).trim();
    return !text || text === '-' ? null : text;
  }

  function birthdayLabel(character) {
    if (!character.birthday) return null;
    return GUIDE.i18n.t('characters.birthdayShort', {
      season: seasonLabel(character.birthday.season),
      day: GUIDE.i18n.n(character.birthday.day)
    });
  }

  function matchCharacter(character, filters) {
    var util = GUIDE.util;
    if (filters.query && util.normalizeSearch(character.name).indexOf(util.normalizeSearch(filters.query)) === -1) return false;
    if (filters.romance === 'yes' && character.romanceable !== true) return false;
    if (filters.romance === 'no' && character.romanceable !== false) return false;
    if (filters.season !== 'all' && (!character.birthday || character.birthday.season !== filters.season)) return false;
    return true;
  }

  function filterCharacters(characters, filters) {
    return characters.filter(function (character) { return matchCharacter(character, filters); });
  }

  function sortCharacters(characters, sort) {
    var sorted = characters.slice();
    if (sort === 'name') {
      sorted.sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name), GUIDE.i18n.getLocale(), { sensitivity: 'base', numeric: true });
      });
    } else if (sort === 'birthday') {
      sorted.sort(function (a, b) {
        var aSeason = a.birthday ? SEASONS.indexOf(a.birthday.season) : -1;
        var bSeason = b.birthday ? SEASONS.indexOf(b.birthday.season) : -1;
        if (aSeason !== bSeason) {
          if (aSeason === -1) return 1;
          if (bSeason === -1) return -1;
          return aSeason - bSeason;
        }
        var aDay = a.birthday ? a.birthday.day : Infinity;
        var bDay = b.birthday ? b.birthday.day : Infinity;
        if (aDay !== bDay) return aDay - bDay;
        return String(a.name).localeCompare(String(b.name), GUIDE.i18n.getLocale(), { sensitivity: 'base', numeric: true });
      });
    }
    return sorted;
  }

  function seasonsWithBirthdays(characters) {
    var available = new Set(characters.filter(function (character) { return !!character.birthday; }).map(function (character) { return character.birthday.season; }));
    return SEASONS.filter(function (season) { return available.has(season); });
  }

  function filterCount() {
    return (state.romance !== 'all' ? 1 : 0) + (state.season !== 'all' ? 1 : 0) + (state.sort !== 'default' ? 1 : 0);
  }

  function portraitImage(character, className, loading) {
    var ui = GUIDE.ui; var util = GUIDE.util; var source = util.thumb('portrait', character.portrait);
    if (!source) {
      return ui.el('span', { className: className + ' chars-portrait-fallback', role: 'img', 'aria-label': GUIDE.i18n.t('image.missing') }, ui.icon('users', 28));
    }
    var image = ui.el('img', {
      className: className, src: source, alt: '', width: 480, height: 480,
      loading: loading || 'lazy', decoding: 'async'
    });
    image.addEventListener('error', function () {
      image.replaceWith(ui.el('span', { className: className + ' chars-portrait-fallback', role: 'img', 'aria-label': GUIDE.i18n.t('image.missing') }, ui.icon('users', 28)));
    }, { once: true });
    return image;
  }

  function roleLine(character) {
    var ui = GUIDE.ui; var role = characterRole(character);
    if (role) return ui.el('p', { className: 'chars-role' }, role);
    return ui.el('p', { className: 'chars-role' }, [
      ui.el('span', { 'aria-hidden': 'true' }, '—'),
      ui.el('span', { className: 'visually-hidden' }, GUIDE.i18n.t('characters.noRole'))
    ]);
  }

  function birthdayLine(character) {
    if (!character.birthday) return null;
    return GUIDE.ui.el('p', { className: 'chars-birthday' }, [
      seasonDot(character.birthday.season),
      GUIDE.ui.el('span', {}, birthdayLabel(character))
    ]);
  }

  function characterCard(character, index) {
    var ui = GUIDE.ui;
    var heart = character.romanceable === true ? ui.el('span', {
      className: 'chars-heart', role: 'img', 'aria-label': GUIDE.i18n.t('characters.romanceable')
    }, ui.icon('heart', 14)) : null;
    return ui.el('a', { href: '#/characters/' + character.id, className: 'chars-card' }, [
      ui.el('div', { className: 'chars-arch' }, [portraitImage(character, 'chars-portrait', index < 5 ? 'eager' : 'lazy'), heart]),
      ui.heading(2, character.name, 'chars-name'),
      roleLine(character),
      birthdayLine(character)
    ]);
  }

  function chipNode(label, options) {
    var ui = GUIDE.ui;
    options = options || {};
    var children = [];
    if (options.icon) children.push(ui.icon(options.icon, options.iconSize || 14));
    if (options.season) children.push(seasonDot(options.season));
    children.push(ui.el('span', {}, label));
    return ui.el('button', {
      type: 'button',
      className: 'chars-chip' + (options.accent ? ' chars-chip-accent' : '') + (options.className ? ' ' + options.className : ''),
      'aria-pressed': options.pressed === undefined ? null : String(!!options.pressed),
      'aria-haspopup': options.haspopup || null,
      'data-focus': options.focusKey || null,
      title: options.title || null,
      onClick: options.onClick
    }, children);
  }

  function searchField(kind, className) {
    var ui = GUIDE.ui;
    var input = ui.el('input', {
      id: 'characters-search-' + kind,
      type: 'search',
      value: state.query,
      placeholder: GUIDE.i18n.t('characters.searchPlaceholder'),
      'aria-label': GUIDE.i18n.t('characters.searchLabel'),
      'data-focus': 'search-' + kind,
      autocomplete: 'off'
    });
    wireSearch(input, kind);
    return ui.el('label', { className: 'chars-search' + (className ? ' ' + className : '') }, [ui.icon('search', 18), input]);
  }

  function wireSearch(input, kind) {
    var timer = null;
    function commit() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (state.query === input.value) return;
      var hadFocus = document.activeElement === input;
      var key = focusedKey();
      var start = input.selectionStart;
      var end = input.selectionEnd;
      state.query = input.value;
      rerender(key || null, hadFocus ? [start, end] : null);
    }
    input.addEventListener('input', function () {
      if (timer) clearTimeout(timer);
      timer = setTimeout(commit, 150);
    });
    input.addEventListener('blur', function (event) {
      if (kind !== 'mobile') return;
      if (timer) { clearTimeout(timer); timer = null; }
      if (input.value) return;
      var changed = state.query !== '';
      state.query = '';
      hideMobileSearch(false);
      if (changed) {
        var nextKey = event.relatedTarget && event.relatedTarget.getAttribute ? event.relatedTarget.getAttribute('data-focus') : null;
        rerender(nextKey || null);
      }
    });
    input.addEventListener('keydown', function (event) {
      if (kind === 'mobile' && event.key === 'Escape') {
        event.preventDefault();
        closeMobileSearch(true);
      }
    });
  }

  function openMobileSearch() {
    state.mobileSearchOpen = true;
    var wrapper = document.querySelector('.chars-mobile-search');
    var toggle = document.querySelector('[data-focus="mobile-search-toggle"]');
    if (wrapper) wrapper.classList.add('is-open');
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
    var input = wrapper && wrapper.querySelector('input');
    if (input) input.focus();
  }

  function hideMobileSearch(focusToggle) {
    state.mobileSearchOpen = false;
    var wrapper = document.querySelector('.chars-mobile-search');
    var toggle = document.querySelector('[data-focus="mobile-search-toggle"]');
    if (wrapper) wrapper.classList.remove('is-open');
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      if (focusToggle) toggle.focus();
    }
  }

  function closeMobileSearch(focusToggle) {
    state.query = '';
    var input = document.querySelector('[data-focus="search-mobile"]');
    if (input) input.value = '';
    hideMobileSearch(focusToggle);
    rerender('mobile-search-toggle');
  }

  function viewToggle(prefix) {
    return GUIDE.ui.segmented({
      label: GUIDE.i18n.t('characters.viewLabel'),
      value: state.view,
      className: 'chars-view-toggle',
      options: [
        { value: 'cards', label: GUIDE.i18n.t('characters.viewCards'), icon: 'grid', focusKey: 'view-' + prefix + '-cards' },
        { value: 'calendar', label: GUIDE.i18n.t('characters.viewCalendar'), icon: 'cal', focusKey: 'view-' + prefix + '-calendar' }
      ],
      onChange: function (value) {
        state.view = value;
        rerender('view-' + prefix + '-' + value);
      }
    });
  }

  function allChip() {
    return chipNode(GUIDE.i18n.t('common.all'), {
      pressed: state.romance === 'all' && state.season === 'all',
      focusKey: 'desk-all',
      onClick: function () {
        state.romance = 'all';
        state.season = 'all';
        rerender('desk-all');
      }
    });
  }

  function romanceChip(value, label, focusKey) {
    return chipNode(label, {
      icon: 'heart',
      pressed: state.romance === value,
      focusKey: focusKey,
      onClick: function () {
        state.romance = state.romance === value ? 'all' : value;
        rerender(focusKey);
      }
    });
  }

  function seasonChip(season, focusKey) {
    return chipNode(seasonLabel(season), {
      season: season,
      pressed: state.season === season,
      focusKey: focusKey,
      onClick: function () {
        state.season = state.season === season ? 'all' : season;
        rerender(focusKey);
      }
    });
  }

  function statsNode(total, romanceable) {
    var ui = GUIDE.ui; var n = GUIDE.i18n.n;
    return ui.el('div', { className: 'chars-stats' }, [
      ui.el('div', { className: 'chars-stat' }, [
        ui.el('strong', {}, n(total)),
        ui.el('span', {}, GUIDE.i18n.t('characters.statCharacters'))
      ]),
      ui.el('div', { className: 'chars-stat' }, [
        ui.el('strong', {}, n(romanceable)),
        ui.el('span', {}, GUIDE.i18n.t('characters.statRomanceable'))
      ])
    ]);
  }

  function titleBlock(total, romanceable, searchToggle) {
    var ui = GUIDE.ui;
    return ui.el('div', { className: 'chars-title-layout' }, [
      ui.el('div', { className: 'chars-title-copy' }, [
        ui.el('p', { className: 'chars-eyebrow' }, GUIDE.i18n.t('characters.eyebrow')),
        ui.el('div', { className: 'chars-title-row' }, [
          ui.heading(1, GUIDE.i18n.t('nav.characters'), 'chars-title'),
          searchToggle
        ]),
        ui.el('p', { className: 'chars-lede' }, GUIDE.i18n.t('characters.lede', { n: GUIDE.i18n.n(total) })),
        ui.el('p', { className: 'chars-mobile-count' }, GUIDE.i18n.t('characters.count', { n: GUIDE.i18n.n(total) }))
      ]),
      statsNode(total, romanceable)
    ]);
  }

  function ribbonNode(characters, availableSeasons, matches) {
    var ui = GUIDE.ui; var n = GUIDE.i18n.n; var t = GUIDE.i18n.t;
    var columns = availableSeasons.map(function (season) {
      var people = characters.filter(function (character) { return character.birthday && character.birthday.season === season; }).sort(function (a, b) {
        return a.birthday.day - b.birthday.day || String(a.name).localeCompare(String(b.name), GUIDE.i18n.getLocale(), { sensitivity: 'base' });
      });
      var rail = ui.el('div', { className: 'chars-ribbon-rail' });
      people.forEach(function (character) {
        var left = ((character.birthday.day - 1) / 27) * 100;
        var label = character.name + ', ' + seasonLabel(season) + ' ' + n(character.birthday.day);
        rail.appendChild(ui.el('a', {
          href: '#/characters/' + character.id,
          className: 'chars-ribbon-dot' + (matches.has(character.id) ? '' : ' is-dim'),
          style: 'left:' + left + '%;--season-dot: var(--season-' + season + ')',
          'aria-label': t('characters.dotLabel', { name: character.name, season: seasonLabel(season), day: n(character.birthday.day) }),
          title: label
        }));
        rail.appendChild(ui.el('span', {
          className: 'chars-ribbon-day',
          style: 'left:' + left + '%',
          'aria-hidden': 'true'
        }, n(character.birthday.day)));
      });
      return ui.el('div', { className: 'chars-ribbon-col' }, [
        ui.el('div', { className: 'chars-ribbon-head' }, [
          ui.el('span', { className: 'chars-ribbon-season' }, [seasonDot(season), ui.el('span', {}, seasonLabel(season))]),
          ui.el('span', { className: 'chars-ribbon-count' }, n(people.length))
        ]),
        rail
      ]);
    });
    return ui.el('section', { className: 'chars-ribbon', 'aria-label': t('characters.birthdayCalendarLabel') }, [
      ui.el('p', { className: 'chars-ribbon-label' }, t('characters.birthdayCalendarLabel')),
      ui.el('div', { className: 'chars-ribbon-cols' }, columns)
    ]);
  }

  function scheduleRibbonLayout() {
    if (!root.requestAnimationFrame) return;
    if (!ribbonResizeBound) {
      root.addEventListener('resize', scheduleRibbonLayout);
      ribbonResizeBound = true;
    }
    if (ribbonFrame) root.cancelAnimationFrame(ribbonFrame);
    ribbonFrame = root.requestAnimationFrame(function () {
      ribbonFrame = 0;
      Array.prototype.forEach.call(document.querySelectorAll('.chars-ribbon-rail'), function (rail) {
        var width = rail.clientWidth;
        var labels = Array.prototype.slice.call(rail.querySelectorAll('.chars-ribbon-day'));
        labels.forEach(function (label) { label.hidden = false; });
        var previousCenter = null;
        labels.forEach(function (label) {
          var center = width * (parseFloat(label.style.left) || 0) / 100;
          if (previousCenter !== null && center - previousCenter < 14) label.hidden = true;
          else previousCenter = center;
        });
      });
    });
  }

  function emptyView() {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t;
    return ui.el('div', { className: 'chars-empty', role: 'status' }, [
      ui.icon('moon', 22),
      ui.el('p', {}, t('characters.noMatch')),
      ui.button(t('characters.clearFilters'), clearFilters, { className: 'chars-clear' })
    ]);
  }

  function clearFilters() {
    state.query = '';
    state.romance = 'all';
    state.season = 'all';
    state.sort = 'default';
    state.calendarSeason = null;
    state.mobileSearchOpen = false;
    rerender(null);
  }

  function cardsView(filtered) {
    if (!filtered.length) return emptyView();
    return GUIDE.ui.el('div', { className: 'chars-grid' }, filtered.map(characterCard));
  }

  function heartBadge(character) {
    if (character.romanceable !== true) return null;
    return GUIDE.ui.el('span', {
      className: 'chars-cal-heart', role: 'img', 'aria-label': GUIDE.i18n.t('characters.romanceable')
    }, GUIDE.ui.icon('heart', 18));
  }

  function calendarRole(character) {
    var role = characterRole(character);
    if (role) return GUIDE.ui.el('span', { className: 'chars-cal-role' }, role);
    return GUIDE.ui.el('span', { className: 'chars-cal-role' }, [
      GUIDE.ui.el('span', { 'aria-hidden': 'true' }, '—'),
      GUIDE.ui.el('span', { className: 'visually-hidden' }, GUIDE.i18n.t('characters.noRole'))
    ]);
  }

  function calendarRow(character, variant) {
    var ui = GUIDE.ui; var n = GUIDE.i18n.n;
    var day;
    if (variant === 'mobile') {
      day = ui.el('span', { className: 'chars-cal-dayblock' }, [
        ui.el('strong', {}, n(character.birthday.day)),
        ui.el('span', {}, seasonLabel(character.birthday.season))
      ]);
    } else {
      day = ui.el('span', { className: 'chars-cal-day' }, n(character.birthday.day));
    }
    return ui.el('a', { href: '#/characters/' + character.id, className: 'chars-cal-row' + (variant === 'mobile' ? ' is-mobile' : '') }, [
      day,
      portraitImage(character, 'chars-cal-avatar', 'lazy'),
      ui.el('span', { className: 'chars-cal-body' }, [
        ui.el('span', { className: 'chars-cal-name' }, character.name),
        calendarRole(character)
      ]),
      heartBadge(character)
    ]);
  }

  function desktopCalendar(people) {
    var ui = GUIDE.ui; var n = GUIDE.i18n.n;
    if (!people.length) return emptyView();
    var available = seasonsWithBirthdays(people);
    return ui.el('div', { className: 'chars-calendar-grid' }, available.map(function (season) {
      var rows = people.filter(function (character) { return character.birthday && character.birthday.season === season; }).sort(function (a, b) {
        return a.birthday.day - b.birthday.day || String(a.name).localeCompare(String(b.name), GUIDE.i18n.getLocale(), { sensitivity: 'base' });
      });
      return ui.el('section', { className: 'chars-cal-col' }, [
        ui.el('div', { className: 'chars-cal-col-head' }, [
          ui.heading(2, [seasonDot(season), ui.el('span', {}, seasonLabel(season))], 'chars-cal-season'),
          ui.el('span', { className: 'chars-cal-count' }, n(rows.length))
        ]),
        rows.map(function (character) { return calendarRow(character, 'desktop'); })
      ]);
    }));
  }

  function mobileCalendar(baseFiltered) {
    var ui = GUIDE.ui; var n = GUIDE.i18n.n; var t = GUIDE.i18n.t;
    if (!baseFiltered.length) return ui.el('div', { className: 'chars-calendar-mobile' }, emptyView());
    var available = seasonsWithBirthdays(baseFiltered);
    if (available.indexOf(state.calendarSeason) === -1) state.calendarSeason = available[0] || null;
    var selected = state.calendarSeason;
    var rows = baseFiltered.filter(function (character) {
      return character.birthday && character.birthday.season === selected;
    }).sort(function (a, b) {
      return a.birthday.day - b.birthday.day || String(a.name).localeCompare(String(b.name), GUIDE.i18n.getLocale(), { sensitivity: 'base' });
    });
    var tabs = [];
    available.forEach(function (season, index) {
      var selectedTab = season === selected;
      tabs.push(ui.el('button', {
        type: 'button',
        className: 'chars-cal-tab',
        role: 'tab',
        'aria-selected': String(selectedTab),
        tabindex: selectedTab ? '0' : '-1',
        'data-focus': 'mob-cal-tab-' + season,
        onClick: function () { state.calendarSeason = season; rerender('mob-cal-tab-' + season); },
        onKeydown: function (event) {
          var next = null;
          if (event.key === 'ArrowRight') next = (index + 1) % available.length;
          else if (event.key === 'ArrowLeft') next = (index - 1 + available.length) % available.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = available.length - 1;
          if (next === null) return;
          event.preventDefault();
          state.calendarSeason = available[next];
          rerender('mob-cal-tab-' + available[next]);
        }
      }, seasonLabel(season)));
    });
    return ui.el('div', { className: 'chars-calendar-mobile' }, [
      ui.el('div', { className: 'chars-cal-tabs', role: 'tablist', 'aria-label': t('characters.birthdayCalendarLabel') }, tabs),
      ui.el('div', { className: 'chars-cal-rows', role: 'tabpanel', 'aria-label': seasonLabel(selected) }, rows.map(function (character) {
        return calendarRow(character, 'mobile');
      }))
    ]);
  }

  function openFilterSheet(store) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var n = GUIDE.i18n.n;
    var trigger = document.querySelector('[data-focus="mob-filters"]');
    if (trigger) trigger.focus({ preventScroll: true });
    var draft = { romance: state.romance, season: state.season, sort: state.sort };
    var seasonButtons = {};
    var applyButton;
    var romanceSeg;
    var sortSeg;

    function liveCount() {
      return filterCharacters(store.lists.characters, { query: state.query, romance: draft.romance, season: draft.season }).length;
    }

    function refresh() {
      if (romanceSeg) romanceSeg.setValue(draft.romance);
      if (sortSeg) sortSeg.setValue(draft.sort);
      Object.keys(seasonButtons).forEach(function (season) {
        seasonButtons[season].setAttribute('aria-pressed', String(draft.season === season));
      });
      if (applyButton) applyButton.textContent = t('characters.showN', { n: n(liveCount()) });
    }

    romanceSeg = ui.segmented({
      label: t('characters.romanceable'),
      value: draft.romance,
      className: 'chars-sheet-segmented',
      options: [
        { value: 'all', label: t('common.all') },
        { value: 'yes', label: t('common.yes'), icon: 'heart' },
        { value: 'no', label: t('common.no') }
      ],
      onChange: function (value) { draft.romance = value; refresh(); }
    });
    sortSeg = ui.segmented({
      label: t('characters.sortBy'),
      value: draft.sort,
      className: 'chars-sheet-segmented',
      options: [
        { value: 'default', label: t('characters.sortDefault') },
        { value: 'name', label: t('characters.sortName') },
        { value: 'birthday', label: t('characters.sortBirthday') }
      ],
      onChange: function (value) { draft.sort = value; refresh(); }
    });

    var seasonChips = [chipNode(t('common.all'), {
      pressed: draft.season === 'all',
      onClick: function () { draft.season = 'all'; refresh(); }
    })];
    seasonsWithBirthdays(store.lists.characters).forEach(function (season) {
      var button = chipNode(seasonLabel(season), {
        season: season,
        pressed: draft.season === season,
        onClick: function () { draft.season = season; refresh(); }
      });
      seasonButtons[season] = button;
      seasonChips.push(button);
    });

    applyButton = ui.button('', apply, { className: 'chars-sheet-apply' });
    var reset = ui.button(t('characters.reset'), function () {
      draft.romance = 'all';
      draft.season = 'all';
      draft.sort = 'default';
      refresh();
    }, { className: 'chars-sheet-reset' });

    var content = ui.el('div', { className: 'chars-sheet' }, [
      ui.el('section', { className: 'chars-sheet-section' }, [
        ui.el('p', { className: 'chars-sheet-label' }, t('characters.romanceable')),
        romanceSeg
      ]),
      ui.el('section', { className: 'chars-sheet-section' }, [
        ui.el('p', { className: 'chars-sheet-label' }, t('characters.birthdaySeason')),
        ui.el('div', { className: 'chars-sheet-chips' }, seasonChips)
      ]),
      ui.el('section', { className: 'chars-sheet-section' }, [
        ui.el('p', { className: 'chars-sheet-label' }, t('characters.sortBy')),
        sortSeg
      ]),
      applyButton
    ]);

    var handle = ui.sheet({ title: t('characters.filters'), content: content });
    handle.panel.classList.add('chars-filter-sheet');
    var header = handle.panel.querySelector('.sheet-header');
    var close = header && header.querySelector('.sheet-close');
    if (header && close) header.insertBefore(reset, close);
    refresh();

    function apply() {
      state.romance = draft.romance;
      state.season = draft.season;
      state.sort = draft.sort;
      ui.closeSheet();
      rerender('mob-filters');
    }
  }

  function list(context) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var store = context.store;
    var characters = store.lists.characters;
    if (state.view !== 'cards' && state.view !== 'calendar') state.view = 'cards';
    if (state.sort !== 'default' && state.sort !== 'name' && state.sort !== 'birthday') state.sort = 'default';
    var availableSeasons = seasonsWithBirthdays(characters);
    if (state.season !== 'all' && availableSeasons.indexOf(state.season) === -1) state.season = 'all';
    var totalRomanceable = characters.filter(function (character) { return character.romanceable === true; }).length;

    var baseFiltered = filterCharacters(characters, { query: state.query, romance: state.romance, season: 'all' });
    var filtered = sortCharacters(filterCharacters(characters, { query: state.query, romance: state.romance, season: state.season }), state.sort);
    var matchingIds = new Set(filtered.map(function (character) { return character.id; }));

    var searchToggle = ui.el('button', {
      type: 'button',
      className: 'chars-mobile-search-toggle',
      'aria-label': t('characters.searchLabel'),
      'aria-expanded': String(state.mobileSearchOpen),
      'aria-controls': 'characters-search-mobile',
      'data-focus': 'mobile-search-toggle',
      onClick: function () {
        if (state.mobileSearchOpen) closeMobileSearch(true);
        else openMobileSearch();
      }
    }, ui.icon('search', 18));
    var titleBlockNode = titleBlock(characters.length, totalRomanceable, searchToggle);
    var ribbon = ribbonNode(characters, availableSeasons, matchingIds);
    var desktopSearch = searchField('desktop');
    var desktopChips = ui.el('div', { className: 'chars-chips' }, [
      allChip(),
      romanceChip('yes', t('characters.romanceYes'), 'desk-romance-yes'),
      romanceChip('no', t('characters.romanceNo'), 'desk-romance-no')
    ].concat(availableSeasons.map(function (season) { return seasonChip(season, 'desk-season-' + season); })));
    var toolbar = ui.el('div', { className: 'chars-toolbar' }, [
      desktopSearch,
      desktopChips,
      viewToggle('desktop')
    ]);

    var mobileSearch = searchField('mobile', 'chars-mobile-search' + (state.mobileSearchOpen ? ' is-open' : ''));
    var mobileView = ui.el('div', { className: 'chars-mobile-view' }, viewToggle('mobile'));

    var mobileChips = null;
    if (state.view === 'cards') {
      var activeCount = filterCount();
      var filtersLabel = t('characters.filters') + (activeCount ? ' · ' + GUIDE.i18n.n(activeCount) : '');
      var filterChip = chipNode(filtersLabel, {
        icon: 'sliders',
        accent: true,
        focusKey: 'mob-filters',
        haspopup: 'dialog',
        onClick: function () { openFilterSheet(store); }
      });
      mobileChips = ui.el('div', { className: 'chars-mobile-chips' }, [
        filterChip,
        romanceChip('yes', t('characters.romanceYes'), 'mob-romance-yes')
      ].concat(availableSeasons.map(function (season) { return seasonChip(season, 'mob-season-' + season); })));
    }

    var content;
    if (state.view === 'cards') {
      content = cardsView(filtered);
    } else {
      content = ui.el('div', { className: 'chars-calendar-views' }, [
        ui.el('div', { className: 'chars-calendar-desktop' }, desktopCalendar(filtered)),
        mobileCalendar(baseFiltered)
      ]);
    }

    var node = ui.el('div', { className: 'page chars-page' }, [
      titleBlockNode,
      ribbon,
      toolbar,
      mobileSearch,
      mobileView,
      mobileChips,
      content
    ]);
    scheduleRibbonLayout();
    return { node: node, title: t('nav.characters') };
  }

  GUIDE.pages.characters = {
    render: function (route, context) { return route.id !== null && route.id !== undefined ? detail(context.store.getCharacter(route.id), context) : list(context); }
  };
})(window);
