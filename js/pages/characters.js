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

  function preferenceGroup(label, ids, store) {
    var ui = GUIDE.ui;
    var knownIds = (ids || []).filter(function (id) {
      var item = store.getItem(id);
      return item && typeof item.name === 'string' && item.name.trim();
    });
    return ui.el('section', { className: 'preference-group' }, [
      ui.heading(4, label),
      knownIds.length ? ui.el('div', { className: 'chip-list' }, knownIds.map(function (id) { return ui.itemChip(id); })) : ui.emptyState('notYet')
    ]);
  }

  function giftPreferences(character, store) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var gift = store.giftByCharacter.get(character.id);
    if (!gift) return ui.emptyState('notFound');
    return ui.el('div', { className: 'preference-groups' }, [
      preferenceGroup(t('reaction.loved'), gift.loved, store),
      preferenceGroup(t('reaction.liked'), gift.liked, store),
      preferenceGroup(t('reaction.neutral'), gift.neutral, store),
      preferenceGroup(t('reaction.disliked'), gift.disliked, store),
      preferenceGroup(t('reaction.hated'), gift.hated, store)
    ]);
  }

  function detail(character, context) {
    var ui = GUIDE.ui; var t = GUIDE.i18n.t; var store = context.store;
    if (!character) return { node: ui.el('div', { className: 'page' }, [ui.heading(1, t('characters.notFound')), ui.emptyState('notFound'), ui.link('#/characters', t('common.back'))]), title: t('nav.characters') };
    var events = store.lists.events.filter(function (event) { return event.characterId === character.id; });
    var quests = store.questsByGiver.get(character.id) || [];
    var notice = ui.datasetNotice('characters');
    var node = ui.el('article', { className: 'page detail-page' }, [
      ui.link('#/characters', t('characters.backToList'), 'back-link'),
      notice,
      ui.el('header', { className: 'character-hero' }, [ui.spriteImage(character.portrait, '', 144, 'portrait'), ui.el('div', {}, [ui.heading(1, character.name), character.desc ? ui.el('p', { className: 'lede' }, character.desc) : ui.emptyState('unknown'), ui.el('dl', { className: 'facts' }, [
        ui.field(t('characters.birthday'), birthdayText(character)), ui.field(t('characters.home'), character.home || t('common.unknown')),
        ui.field(t('characters.romanceable'), character.romanceable === null ? t('common.unknown') : character.romanceable ? t('common.yes') : t('common.no'))
      ])])]),
      ui.el('section', { className: 'panel' }, [ui.heading(2, t('characters.giftPreferences')), giftPreferences(character, store)]),
      ui.el('section', { className: 'panel' }, [ui.heading(2, t('nav.events')), events.length ? ui.el('div', { className: 'card-list' }, events.map(function (event) { return ui.el('article', { className: 'mini-card' }, [ui.heading(3, event.title), ui.el('p', {}, event.summary)]); })) : ui.emptyState('notYet', t('empty.events'))]),
      ui.el('section', { className: 'panel' }, [ui.heading(2, t('characters.relatedQuests')), quests.length ? ui.el('ul', { className: 'link-list' }, quests.map(function (quest) { return ui.el('li', {}, ui.link('#/quests/' + encodeURIComponent(quest.id), quest.title)); })) : ui.emptyState('notFound')])
    ]);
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
      className: 'chars-chip' + (options.accent ? ' chars-chip-accent' : ''),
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
