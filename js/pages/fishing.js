(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  GUIDE.pages = GUIDE.pages || {};
  var i18n = GUIDE.i18n;
  var ui = GUIDE.ui;
  var util = GUIDE.util;
  var rate = GUIDE.fishingRate;
  var speciesLogic = GUIDE.fishingSpecies;
  var SEASONS = ['spring', 'summer', 'autumn', 'winter', 'moonspring'];
  var VARIANT_KEYS = ['normal', 'giant', 'mutant', 'apocryphal'];
  var PREFERENCES_KEY = 'guide.fishingRates';
  var state = {
    query: '',
    placeId: null,
    season: null,
    weather: null,
    hourMode: 'any',
    hour: 10,
    sort: 'best',
    baitId: null,
    rodId: null,
    selectedSpeciesId: null,
    selectedVariant: 'normal'
  };
  var index = null;
  var store = null;
  var refs = {};
  var controlRefs = { combos: [], seasons: [], times: [], weather: [] };
  var memo = new Map();
  var initializedFor = null;
  var expandedPlaces = new Set();
  var lastView = null;
  var savedListScroll = 0;
  var paneFirstRender = true;
  var lastPaneSpeciesId = null;
  var paneRenderState = { opening: false, switching: false, pulseId: null };
  var paneReturnFocusId = null;
  var paneClosing = false;

  function t(key, params) { return i18n.t(key, params); }

  function isMobile() {
    return !!(root.matchMedia && root.matchMedia('(max-width: 899px)').matches);
  }

  function reducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function cardRects() {
    var rects = {};
    if (!root.document) return rects;
    root.document.querySelectorAll('.fsh-card[data-fish-id]').forEach(function (card) {
      rects[card.getAttribute('data-fish-id')] = card.getBoundingClientRect();
    });
    return rects;
  }

  function scheduleFlip(oldRects) {
    if (!oldRects || reducedMotion() || !root.requestAnimationFrame) return;
    root.requestAnimationFrame(function () {
      if (reducedMotion()) return;
      var cards = root.document.querySelectorAll('.fsh-card[data-fish-id]');
      if (cards.length > 40) return;
      cards.forEach(function (card) {
        var oldRect = oldRects[card.getAttribute('data-fish-id')];
        if (!oldRect || typeof card.animate !== 'function') return;
        var rect = card.getBoundingClientRect();
        var dx = oldRect.left - rect.left;
        var dy = oldRect.top - rect.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        card.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px)' },
          { transform: 'translate(0,0)' }
        ], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
      });
    });
  }

  function focusAfterRender(selector) {
    var focus = function () {
      var node = root.document && root.document.querySelector(selector);
      if (node) node.focus({ preventScroll: true });
    };
    if (root.requestAnimationFrame) root.requestAnimationFrame(focus); else root.setTimeout(focus, 0);
  }

  function focusCard(id) {
    if (id === null || id === undefined) return;
    focusAfterRender('.fsh-card[data-fish-id="' + String(id) + '"]');
  }

  function announcePane(name) {
    if (!refs.liveRegion) return;
    var message = t('fishing.detail.showing', { name: name });
    refs.liveRegion.textContent = '';
    if (root.requestAnimationFrame) {
      root.requestAnimationFrame(function () { if (refs.liveRegion) refs.liveRegion.textContent = message; });
    } else {
      root.setTimeout(function () { if (refs.liveRegion) refs.liveRegion.textContent = message; }, 0);
    }
  }

  function clock(hour) { return String(hour) + ':00'; }

  function compareNames(a, b) {
    return String(a || '').localeCompare(String(b || ''), i18n.getLocale());
  }

  function formatChance(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '-';
    var number = Number(value);
    if (number > 0 && number < 0.1) {
      return '<' + i18n.n(0.1, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
    }
    return i18n.n(number, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }

  function formatHour(hour) {
    var value = Number(hour);
    return Number.isFinite(value) ? value + ':00' : '-';
  }

  function hoursText(hours) {
    if (!hours || !hours.some(Boolean)) return t('common.none');
    if (hours.every(Boolean)) return t('fishing.hours.allDay');
    return speciesLogic.hourRanges(hours).map(function (range) {
      return formatHour(range.start) + '–' + formatHour(range.end === 24 ? 24 : range.end % 24);
    }).join(' · ');
  }

  function seasonName(season) { return t('season.' + season); }

  function variantTileName(key) {
    if (key === 'apocryphal') return t('fishing.variant.apocryphalShort');
    return variantName(key);
  }

  function variantName(key) {
    if (key === 'giant') return t('fishing.variant.giant');
    if (key === 'mutant') return t('fishing.variant.mutant');
    if (key === 'apocryphal') return t('fishing.variant.apocryphal');
    if (key === 'silver') return t('fishing.variant.silver');
    if (key === 'golden') return t('fishing.variant.golden');
    return t('fishing.variant.normal');
  }

  function seasonLabel(seasons) {
    if (!seasons || !seasons.length) return t('common.none');
    if (seasons.length === SEASONS.length) return t('fishing.seasons.all');
    if (seasons.length === 1) return t('fishing.seasons.only', { seasons: seasonName(seasons[0]) });
    return seasons.map(seasonName).join(' · ');
  }

  function itemName(id) {
    if (id === null || id === undefined) return '';
    var item = store && store.getItem(id);
    if (item && item.name) return String(item.name);
    var equipment = index && index.equipment.find(function (entry) {
      return Number(entry.rodItemId) === Number(id) || Number(entry.baitItemId) === Number(id);
    });
    if (equipment) return Number(equipment.rodItemId) === Number(id) ? equipment.rodName : equipment.baitName;
    return '#' + id;
  }

  function itemPrice(id) {
    var item = store && store.getItem(id);
    return item && item.price !== null && item.price !== undefined ? item.price : null;
  }

  function gearLabel() {
    if (state.baitId === null) return t('fishing.gear.noBait');
    var rod = state.rodId === null ? t('common.none') : itemName(state.rodId);
    return rod + ' + ' + itemName(state.baitId);
  }

  function savedPreferences() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(PREFERENCES_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) { return {}; }
  }

  function savePreferences() {
    try {
      if (!root.localStorage) return;
      root.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({
        baitId: state.baitId,
        rodId: state.rodId,
        sort: state.sort
      }));
    } catch (_) { /* Storage is optional. */ }
  }

  function initializeState(nextIndex) {
    if (initializedFor === nextIndex.records) return;
    var saved = savedPreferences();
    var bait = saved.baitId === null || saved.baitId === undefined ? null : Number(saved.baitId);
    state.baitId = bait !== null && nextIndex.combos.baits.indexOf(bait) !== -1 ? bait : null;
    var rod = Number(saved.rodId);
    state.rodId = nextIndex.combos.rods.indexOf(rod) !== -1 ? rod : (nextIndex.combos.rods[0] === undefined ? null : nextIndex.combos.rods[0]);
    state.sort = saved.sort === 'name' || saved.sort === 'price' || saved.sort === 'best' ? saved.sort : 'best';
    initializedFor = nextIndex.records;
  }

  function displayPlaceName(placeId, recordName) {
    var id = String(placeId);
    var stored = store && store.places.get(placeId);
    if (stored && stored.name && String(stored.name) !== id) return String(stored.name);
    if (recordName && String(recordName) !== id) return String(recordName);
    if (/^rmMap_/.test(id) && !/(_backup|_wedding)/i.test(id)) {
      var label = id.replace(/^rmMap_/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    return null;
  }

  function placeName(placeId, recordedName) {
    var key = String(placeId);
    var entry = index && index.placeByKey[key];
    if (entry) return entry.name;
    return displayPlaceName(placeId, recordedName) || key;
  }

  function buildIndex(nextStore) {
    var records = nextStore.lists.fishingRate || [];
    var groups = speciesLogic.groupSpecies(nextStore.lists.fish || []);
    var speciesByFish = new Map();
    groups.forEach(function (entry) {
      entry.variantKeys.forEach(function (key) { speciesByFish.set(Number(entry.variants[key].fishId), entry.id); });
    });
    var rateById = new Map(records.map(function (record) { return [Number(record.id), record]; }));
    var places = new Map();
    records.forEach(function (record) {
      (record.places || []).forEach(function (place) {
        var name = displayPlaceName(place.placeId, place.placeName);
        if (!name) return;
        var key = String(place.placeId);
        var entry = places.get(key);
        if (!entry) { entry = { id: place.placeId, name: name, species: new Set() }; places.set(key, entry); }
        var speciesId = speciesByFish.get(Number(record.id));
        if (speciesId !== undefined) entry.species.add(speciesId);
      });
    });
    var placeList = Array.from(places.values()).map(function (entry) {
      return { id: entry.id, name: entry.name, count: entry.species.size };
    }).sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return compareNames(a.name, b.name);
    });
    var placeByKey = {};
    placeList.forEach(function (entry) { placeByKey[String(entry.id)] = entry; });
    var weather = util.unique((nextStore.lists.fishing || []).flatMap(function (rule) {
      return Array.isArray(rule.weather) ? rule.weather : [];
    })).sort(util.compareValues);
    return {
      records: records,
      rateById: rateById,
      species: groups,
      speciesByFish: speciesByFish,
      places: placeList,
      placeByKey: placeByKey,
      rules: nextStore.lists.fishing || [],
      equipment: (nextStore.data.fishingRate && nextStore.data.fishingRate.equipment) || [],
      combos: rate.listCombos(records),
      weather: weather,
      prices: new Map((nextStore.lists.items || []).map(function (item) { return [Number(item.id), item.price]; }))
    };
  }

  function filters() {
    return {
      placeId: state.placeId,
      season: state.season,
      hour: state.hourMode === 'pick' ? state.hour : null
    };
  }

  function selection() {
    return { baitId: state.baitId, rodId: state.rodId };
  }

  function viewFor(species) {
    var key = JSON.stringify([species.id, filters(), selection()]);
    if (memo.has(key)) return memo.get(key);
    if (memo.size > 2000) memo.clear();
    var view = speciesLogic.speciesView(species, index.rateById, filters(), selection());
    memo.set(key, view);
    return view;
  }

  function visibleSpecies() {
    var query = util.normalizeSearch(state.query || '');
    var list = [];
    index.species.forEach(function (species) {
      if (query && util.normalizeSearch(species.name).indexOf(query) === -1) return;
      var view = viewFor(species);
      if (view.status === 'none') return;
      list.push({ species: species, view: view });
    });
    list.sort(function (a, b) {
      if (state.sort === 'name') return compareNames(a.species.name, b.species.name);
      if (state.sort === 'price') {
        if ((a.species.price || 0) !== (b.species.price || 0)) return (a.species.price || 0) - (b.species.price || 0);
        return compareNames(a.species.name, b.species.name);
      }
      if (b.view.total !== a.view.total) return b.view.total - a.view.total;
      return compareNames(a.species.name, b.species.name);
    });
    return list;
  }

  function selectedSpecies() {
    if (state.selectedSpeciesId === null || state.selectedSpeciesId === undefined) return null;
    return index.species.find(function (entry) { return Number(entry.id) === Number(state.selectedSpeciesId); }) || null;
  }

  function validVariant(species, key) {
    return species && species.variants[key] ? key : (species && species.variants.normal ? 'normal' : (species ? species.variantKeys[0] : null));
  }

  function requirementForVariant(species, variantKey) {
    var variant = species && species.variants[variantKey];
    if (!variant) return { met: true, needs: null, type: null };
    return speciesLogic.requirementFor(variant.fishId, index.rules, selection());
  }

  function variantLocked(species, variantKey, variantRate) {
    var requirement = requirementForVariant(species, variantKey);
    return !requirement.met && (variantRate === null || variantRate === undefined || variantRate <= 0);
  }

  function activeFilterParts() {
    var parts = [];
    if (state.placeId !== null) parts.push({ key: 'place', label: placeName(state.placeId) });
    if (state.season !== null) parts.push({ key: 'season', label: seasonName(state.season) });
    if (state.hourMode === 'pick') parts.push({ key: 'hour', label: clock(state.hour) });
    if (state.weather !== null) parts.push({ key: 'weather', label: String(state.weather) });
    return parts;
  }

  function activeFilterCount() { return activeFilterParts().length; }

  function countLabel(visible) {
    var count = visible.length;
    if (state.hourMode === 'pick') {
      var catchable = visible.filter(function (entry) { return entry.view.status === 'catchable'; }).length;
      return t('fishing.countCatchable', { n: i18n.n(count), k: i18n.n(catchable) });
    }
    return t('fishing.count', { n: i18n.n(count) });
  }

  function variantBar(rates, keys) {
    var bar = ui.el('div', { className: 'fsh-varbar', 'aria-hidden': 'true' });
    keys.forEach(function (key) {
      var value = Number(rates && rates[key]);
      if (!Number.isFinite(value) || value <= 0) return;
      bar.appendChild(ui.el('span', {
        className: 'fsh-varbar-seg fsh-color-' + key,
        style: 'flex-grow:' + Math.max(value, 0.6)
      }));
    });
    if (!bar.children.length) bar.appendChild(ui.el('span', { className: 'fsh-varbar-empty' }));
    return bar;
  }

  function variantLegend(species, view, keys) {
    var legend = ui.el('div', { className: 'fsh-varlegend', style: '--var-count:' + keys.length });
    keys.forEach(function (key) {
      var variantRate = view.rates ? view.rates[key] : null;
      var locked = variantLocked(species, key, variantRate);
      legend.appendChild(ui.el('span', { className: 'fsh-varlegend-item', title: t('fishing.variantChance', { variant: variantName(key) }) }, [
        ui.el('span', { className: 'fsh-varlegend-dot fsh-color-' + key, 'aria-hidden': 'true' }),
        ui.el('span', { className: 'fsh-varlegend-label' }, variantName(key)),
        locked
          ? ui.el('span', {
            className: 'fsh-varlegend-lock', title: t('fishing.req.needs', { item: itemName(requirementForVariant(species, key).needs) })
          }, ui.icon('lock', 13))
          : ui.el('span', { className: 'fsh-varlegend-value' }, formatChance(variantRate))
      ]));
    });
    return legend;
  }

  function gearVariantBlock() {
    var equipment = speciesLogic.equipmentFor(index.equipment, selection());
    var rates = equipment ? equipment.variantRatesPercent || {} : {};
    return ui.el('div', { className: 'fsh-gear-variants-block' }, [
      variantBar(rates, VARIANT_KEYS),
      ui.el('div', { className: 'fsh-varlegend', style: '--var-count:4' }, VARIANT_KEYS.map(function (key) {
        return ui.el('span', { className: 'fsh-varlegend-item' }, [
          ui.el('span', { className: 'fsh-varlegend-dot fsh-color-' + key, 'aria-hidden': 'true' }),
          ui.el('span', { className: 'fsh-varlegend-label' }, variantName(key)),
          ui.el('span', { className: 'fsh-varlegend-value' }, formatChance(rates[key]))
        ]);
      }))
    ]);
  }

  function gearRequirementText() {
    var parts = [];
    ['mutant', 'apocryphal'].forEach(function (key) {
      var speciesWith = index.species.find(function (entry) { return !!entry.variants[key]; });
      if (!speciesWith) return;
      var requirement = speciesLogic.requirementFor(speciesWith.variants[key].fishId, index.rules, { baitId: state.baitId, rodId: null });
      if (requirement.needs === null) return;
      parts.push(t('fishing.gear.needsNote', {
        variant: variantName(key),
        rod: itemName(requirement.needs)
      }));
    });
    return parts.join(' ');
  }

  function seasonPips(seasons) {
    var wrapper = ui.el('span', { className: 'fsh-pips', 'aria-label': seasonLabel(seasons) });
    SEASONS.forEach(function (season) {
      var on = seasons.indexOf(season) !== -1;
      wrapper.appendChild(ui.el('span', {
        className: 'fsh-pip' + (on ? ' is-on' : ''),
        style: '--pip:var(--season-' + season + ')',
        title: seasonName(season),
        'aria-hidden': 'true'
      }));
    });
    wrapper.appendChild(ui.el('span', { className: 'fsh-pip-label' }, seasonLabel(seasons)));
    return wrapper;
  }

  function timeStrip(hours) {
    var strip = ui.el('div', { className: 'fsh-strip', role: 'img', 'aria-label': hoursText(hours) });
    for (var hour = 0; hour < 24; hour += 1) {
      strip.appendChild(ui.el('span', {
        className: 'fsh-strip-cell' + (hours[hour] ? ' is-on' : ''),
        'aria-hidden': 'true'
      }));
    }
    var ticks = ui.el('div', { className: 'fsh-strip-ticks', 'aria-hidden': 'true' }, ['0', '6', '12', '18', '24'].map(function (label) {
      return ui.el('span', {}, label);
    }));
    return ui.el('div', { className: 'fsh-strip-wrap' }, [strip, ticks]);
  }

  function statusChip(view) {
    if (state.hourMode !== 'pick') return null;
    if (view.status === 'catchable') return ui.el('span', { className: 'fsh-status is-live' }, t('fishing.status.catchable'));
    if (view.status === 'later') return ui.el('span', { className: 'fsh-status is-next' }, t('fishing.status.from', { h: view.startsAt }));
    return null;
  }

  function speciesCard(entry) {
    var species = entry.species;
    var view = entry.view;
    var selected = !isMobile() && Number(state.selectedSpeciesId) === Number(species.id);
    var pulse = selected && paneRenderState.pulseId !== null && Number(paneRenderState.pulseId) === Number(species.id);
    var href = '#/fishing/' + species.id;
    var chanceLabel = formatChance(view.total);
    var priceText = i18n.n(species.price);
    var fromPriceText = i18n.plural('fishing.fromPrice', species.variantCount, {
      n: i18n.n(species.variantCount),
      price: priceText
    });
    var priceIndex = fromPriceText.lastIndexOf(priceText);
    var cardMeta = priceIndex === -1 ? [fromPriceText] : [
      fromPriceText.slice(0, priceIndex),
      ui.el('span', { className: 'fsh-card-price' }, [
        ui.el('span', { className: 'coin-dot', 'aria-hidden': 'true' }),
        priceText
      ]),
      fromPriceText.slice(priceIndex + priceText.length)
    ];
    var aria = [
      species.name,
      chanceLabel + ' ' + t('fishing.chancePerCatch'),
      seasonLabel(view.seasons),
      hoursText(view.hours)
    ].join(', ');
    var status = statusChip(view);
    var badges = [];
    if (selected) badges.push(ui.el('span', { className: 'fsh-viewing' }, [
      t('fishing.detail.viewing'),
      ui.icon('chev', 12)
    ]));
    if (status) badges.push(status);
    var card = ui.el('a', {
      href: href,
      className: 'fsh-card' + (view.status === 'catchable' ? ' is-catchable' : '') + (selected ? ' is-selected' : '') + (pulse ? ' just-selected' : ''),
      'data-fish-id': species.id,
      'aria-label': aria,
      'aria-current': selected ? 'true' : null,
      onClick: function (event) {
        if (paneClosing) {
          event.preventDefault();
          return;
        }
        if (!isMobile() && Number(state.selectedSpeciesId) === Number(species.id)) {
          event.preventDefault();
          closeDetail();
        }
      }
    }, [
      ui.el('div', { className: 'fsh-card-head' }, [
        ui.el('span', { className: 'fsh-card-tile' }, ui.spriteImage(species.icon, '', 32)),
        ui.el('span', { className: 'fsh-card-copy' }, [
          ui.el('span', { className: 'fsh-card-name' }, species.name),
          ui.el('span', { className: 'fsh-card-meta' }, cardMeta)
        ]),
        badges.length ? ui.el('div', { className: 'fsh-card-badges' }, badges) : null
      ]),
      ui.el('div', { className: 'fsh-card-chance' }, [
        ui.el('span', { className: 'fsh-card-total' }, chanceLabel),
        ui.el('span', { className: 'fsh-card-caption' }, t('fishing.chancePerCatch'))
      ]),
      ui.el('div', { className: 'fsh-card-variants' }, [
        variantBar(view.rates, species.variantKeys),
        variantLegend(species, view, species.variantKeys)
      ]),
      state.placeId === null ? ui.el('div', { className: 'fsh-card-place', title: t('fishing.bestPlace') }, [
        ui.icon('pin', 15),
        ui.el('span', {}, placeName(view.context ? view.context.placeId : '', view.context ? view.context.placeName : '')),
        view.placeCount > 1 ? ui.el('span', { className: 'fsh-card-more' }, t('fishing.morePlaces', { n: view.placeCount - 1 })) : null
      ]) : null,
      ui.el('div', { className: 'fsh-card-foot' }, [
        seasonPips(view.seasons),
        ui.el('span', { className: 'fsh-card-hours' }, [ui.icon('clock', 14), ui.el('span', {}, hoursText(view.hours))])
      ])
    ]);
    return card;
  }

  function cardsGrid(entries) {
    if (!entries.length) return emptyNode();
    return ui.el('div', { className: 'fsh-grid' }, entries.map(speciesCard));
  }

  function emptyNode() {
    return ui.el('div', { className: 'fsh-empty' }, [
      ui.icon('moon', 38),
      ui.el('h2', { className: 'fsh-empty-title' }, t('fishing.empty')),
      ui.button(t('fishing.clear'), clearFilters, { className: 'button fsh-clear' })
    ]);
  }

  function searchInput(className) {
    var input = ui.el('input', {
      type: 'search',
      className: 'fsh-search-input ' + (className || ''),
      placeholder: t('fishing.searchFishPlaceholder'),
      'aria-label': t('fishing.searchFish'),
      value: state.query,
      onInput: function () {
        state.query = input.value;
        drawResults();
      }
    });
    refs.searchInputs.push(input);
    return input;
  }

  function searchPill(className) {
    return ui.el('label', { className: 'fsh-search ' + (className || '') }, [
      ui.icon('search', 18),
      searchInput()
    ]);
  }

  function placeOptions() {
    return [{
      value: 'all',
      label: t('fishing.place.any'),
      meta: t('fishing.place.metaPlaces', { n: i18n.n(index.places.length) })
    }].concat(index.places.map(function (place) {
      return {
        value: String(place.id),
        label: place.name,
        meta: t('fishing.place.meta', { n: i18n.n(place.count) })
      };
    }));
  }

  function placeCombo(mobile) {
    var combo = ui.combobox({
      label: t('fishing.place'),
      icon: 'pin',
      options: placeOptions(),
      value: state.placeId === null ? 'all' : String(state.placeId),
      mobile: mobile,
      className: mobile ? 'fsh-place-combo is-sheet' : 'fsh-place-combo',
      searchPlaceholder: t('fishing.place.search'),
      searchLabel: t('fishing.place.search'),
      sheetTitle: t('fishing.place.choose'),
      doneLabel: t('fishing.place.done'),
      emptyTitle: function (query) { return t('fishing.place.none', { query: query || '' }); },
      emptyHint: t('fishing.place.noneHint'),
      resultsLabel: function (count) { return i18n.plural('fishing.place.results', count, { n: i18n.n(count) }); },
      hints: t('fishing.place.hints'),
      onChange: setPlace
    });
    controlRefs.combos.push(combo);
    return combo;
  }

  function weatherChips(value, onChange) {
    var wrapper = ui.el('div', { className: 'season-chips fsh-weather-chips', role: 'group', 'aria-label': t('fishing.weather') });
    var buttons = [];
    function setValue(next) {
      buttons.forEach(function (buttonNode) {
        var active = String(buttonNode.__weatherValue) === String(next);
        buttonNode.setAttribute('aria-pressed', String(active));
        buttonNode.classList.toggle('is-selected', active);
      });
      wrapper.__weatherValue = next;
    }
    [null].concat(index.weather).forEach(function (weather) {
      var label = weather === null ? t('common.any') : String(weather);
      var buttonNode = ui.el('button', {
        type: 'button',
        className: 'season-chip fsh-weather-chip',
        'aria-pressed': 'false',
        onClick: function () { setValue(weather); onChange(weather); }
      }, label);
      buttonNode.__weatherValue = weather;
      buttons.push(buttonNode);
      wrapper.appendChild(buttonNode);
    });
    wrapper.setValue = setValue;
    wrapper.setValue(value);
    controlRefs.weather.push(wrapper);
    return wrapper;
  }

  function seasonChipsNode() {
    var chips = ui.seasonChips({
      seasons: SEASONS,
      value: state.season,
      label: t('fishing.season'),
      anyLabel: t('fishing.season.any'),
      onChange: setSeason
    });
    controlRefs.seasons.push(chips);
    return chips;
  }

  function timeControlNode() {
    var control = ui.timeControl({
      mode: state.hourMode,
      hour: state.hour,
      label: t('fishing.time.title'),
      anyLabel: t('fishing.time.any'),
      pickLabel: t('fishing.time.pick'),
      hourLabel: t('fishing.time.hour'),
      onChange: function (mode, hour) {
        state.hourMode = mode === 'pick' ? 'pick' : 'any';
        state.hour = hour;
        refreshAll();
      }
    });
    controlRefs.times.push(control);
    return control;
  }

  function field(label, control) {
    return ui.el('div', { className: 'fsh-field' }, [ui.el('span', { className: 'fsh-label' }, label), control]);
  }

  function drawGearPanel() {
    if (!refs.gearPanelHost) return;
    var equipment = speciesLogic.equipmentFor(index.equipment, selection());
    var note = gearRequirementText();
    refs.gearPanelHost.replaceChildren(
      ui.el('div', { className: 'fsh-gear-panel-head' }, [
        ui.el('span', { className: 'fsh-label' }, t('fishing.gear.title'))
      ]),
      ui.el('div', { className: 'fsh-gear-boxes' }, [
        gearBox('rod', state.rodId === null ? t('common.none') : itemName(state.rodId), openGearSheet),
        gearBox('bait', state.baitId === null ? t('fishing.gear.noBait') : itemName(state.baitId), openGearSheet)
      ]),
      ui.el('p', { className: 'fsh-gear-hint' }, t('fishing.gear.hint')),
      ui.el('div', { className: 'fsh-gear-variant-chance' }, [
        ui.el('span', { className: 'fsh-label' }, t('fishing.gear.variantChance')),
        gearVariantBlock()
      ]),
      note ? ui.el('p', { className: 'fsh-gear-note' }, note) : null
    );
  }

  function gearBox(kind, value, onClick) {
    return ui.el('button', {
      type: 'button', className: 'fsh-gear-box', 'aria-haspopup': 'dialog', onClick: onClick
    }, [
      ui.el('span', { className: 'fsh-gear-box-label' }, kind === 'rod' ? t('fishing.gear.rod') : t('fishing.gear.bait')),
      ui.el('span', { className: 'fsh-gear-box-value' }, value),
      ui.icon('chevDown', 15)
    ]);
  }

  function drawGearBar() {
    if (!refs.gearBarHost) return;
    refs.gearBarHost.replaceChildren(ui.el('button', {
      type: 'button', className: 'fsh-gear-bar', onClick: openGearSheet, 'aria-haspopup': 'dialog'
    }, [
      ui.el('span', { className: 'fsh-gear-bar-icon' }, ui.icon('fish', 18)),
      ui.el('span', { className: 'fsh-gear-bar-copy' }, [
        ui.el('span', { className: 'fsh-gear-bar-label' }, t('fishing.gear.title')),
        ui.el('span', { className: 'fsh-gear-bar-value' }, [
          state.rodId === null ? t('common.none') : itemName(state.rodId),
          ' · ',
          state.baitId === null ? t('fishing.gear.noBait') : itemName(state.baitId)
        ])
      ]),
      ui.el('span', { className: 'fsh-gear-bar-change' }, [t('fishing.gear.changeShort'), ui.icon('chev', 15)])
    ]));
  }

  function gearReturnTarget(node) {
    if (!node || !node.classList) return null;
    if (node.classList.contains('fsh-gear-bar')) return { kind: 'bar' };
    if (node.classList.contains('fsh-gear-box')) {
      var boxes = Array.from(root.document.querySelectorAll('.fsh-gear-box'));
      return { kind: 'box', index: Math.max(0, boxes.indexOf(node)) };
    }
    if (node.classList.contains('fsh-req-change')) return { kind: 'variant' };
    return null;
  }

  function restoreGearFocus(target) {
    if (!target) return;
    var focus = function () {
      var node = null;
      if (target.kind === 'bar') node = root.document.querySelector('.fsh-gear-bar');
      else if (target.kind === 'box') {
        var boxes = root.document.querySelectorAll('.fsh-gear-box');
        node = boxes[target.index] || boxes[0];
      } else if (target.kind === 'variant') {
        node = root.document.querySelector('.fsh-detail .fsh-variant-tile.is-selected, .fsh-detail-page .fsh-variant-tile.is-selected');
      }
      if (node) node.focus({ preventScroll: true });
    };
    if (root.requestAnimationFrame) root.requestAnimationFrame(focus); else root.setTimeout(focus, 0);
  }

  function openGearSheet() {
    if (refs.gearSheet) return;
    var returnFocus = gearReturnTarget(root.document.activeElement);
    var rodRadios = [];
    var baitRadios = [];
    var rodHint = ui.el('p', { className: 'fsh-gear-rod-hint', hidden: state.baitId !== null }, t('fishing.rates.rodHint'));
    var sheetHandle = null;
    var rodRows = index.combos.rods.map(function (rodId) {
      var radio = ui.el('input', {
        type: 'radio', name: 'fsh-rod', value: String(rodId),
        checked: Number(state.rodId) === Number(rodId), disabled: state.baitId === null,
        onChange: function () {
          state.rodId = Number(rodId);
          savePreferences();
          refreshAll();
        }
      });
      var price = itemPrice(rodId);
      var row = ui.el('label', { className: 'fsh-gear-option' + (Number(state.rodId) === Number(rodId) ? ' is-selected' : '') }, [
        radio,
        ui.el('span', { className: 'fsh-gear-option-name' }, itemName(rodId)),
        price === null ? null : ui.el('span', { className: 'fsh-gear-option-price' }, [ui.el('span', { className: 'coin-dot' }), i18n.n(price)])
      ]);
      rodRadios.push({ input: radio, row: row, id: Number(rodId) });
      return row;
    });
    var baitEntries = [{ value: 'none', label: t('fishing.gear.noBait') }].concat(index.combos.baits.map(function (baitId) {
      return { value: String(baitId), label: itemName(baitId) };
    }));
    var baitChips = baitEntries.map(function (entry) {
      var radio = ui.el('input', {
        type: 'radio', name: 'fsh-bait', value: entry.value,
        checked: entry.value === 'none' ? state.baitId === null : Number(state.baitId) === Number(entry.value),
        onChange: function () {
          state.baitId = entry.value === 'none' ? null : Number(entry.value);
          if (state.baitId !== null && state.rodId === null && index.combos.rods.length) state.rodId = index.combos.rods[0];
          savePreferences();
          refreshAll();
        }
      });
      var chip = ui.el('label', { className: 'fsh-bait-chip' }, [radio, ui.el('span', {}, entry.label)]);
      baitRadios.push({ input: radio, chip: chip, value: entry.value });
      return chip;
    });
    var variantHost = ui.el('div', { className: 'fsh-gear-sheet-variant' });
    var noteHost = ui.el('p', { className: 'fsh-gear-note' });
    var content = ui.el('div', { className: 'fsh-gear-sheet' }, [
      ui.el('p', { className: 'fsh-gear-hint' }, t('fishing.gear.hint')),
      ui.el('fieldset', { className: 'fsh-gear-group' }, [
        ui.el('legend', { className: 'fsh-label' }, t('fishing.gear.rod')),
        ui.el('div', { className: 'fsh-gear-rods' }, rodRows),
        rodHint
      ]),
      ui.el('fieldset', { className: 'fsh-gear-group' }, [
        ui.el('legend', { className: 'fsh-label' }, t('fishing.gear.bait')),
        ui.el('div', { className: 'fsh-bait-chips' }, baitChips)
      ]),
      ui.el('div', { className: 'fsh-gear-sheet-chance' }, [
        ui.el('span', { className: 'fsh-label' }, t('fishing.gear.variantChance')),
        variantHost
      ]),
      noteHost,
      ui.button(t('fishing.gear.apply'), function () { if (sheetHandle) sheetHandle.close(); }, { className: 'button fsh-gear-apply' })
    ]);
    refs.gearSheet = {
      rodRadios: rodRadios,
      baitRadios: baitRadios,
      rodHint: rodHint,
      variantHost: variantHost,
      noteHost: noteHost
    };
    sheetHandle = ui.sheet({
      title: t('fishing.gear.title'),
      content: content,
      panelClass: 'fsh-gear-sheet-panel',
      stack: true,
      onClose: function () {
        refs.gearSheet = null;
        restoreGearFocus(returnFocus);
      }
    });
    updateGearSheet();
  }

  function updateGearSheet() {
    var sheet = refs.gearSheet;
    if (!sheet) return;
    sheet.rodRadios.forEach(function (entry) {
      entry.input.checked = Number(state.rodId) === Number(entry.id);
      entry.input.disabled = state.baitId === null;
      entry.row.classList.toggle('is-selected', entry.input.checked);
    });
    sheet.baitRadios.forEach(function (entry) {
      entry.input.checked = entry.value === 'none' ? state.baitId === null : Number(state.baitId) === Number(entry.value);
    });
    sheet.rodHint.hidden = state.baitId !== null;
    sheet.variantHost.replaceChildren(gearVariantBlock());
    var note = gearRequirementText();
    sheet.noteHost.textContent = note;
    sheet.noteHost.hidden = !note;
  }

  function drawActiveFilters() {
    if (refs.filterBadge) {
      var count = activeFilterCount();
      refs.filterBadge.textContent = count ? i18n.n(count) : '';
      refs.filterBadge.hidden = count === 0;
      if (refs.filterButton) refs.filterButton.setAttribute('aria-label', count ? t('fishing.filters.countLabel', { n: i18n.n(count) }) : t('fishing.filters'));
    }
    if (!refs.activeFiltersHost) return;
    var parts = activeFilterParts();
    if (!parts.length) {
      refs.activeFiltersHost.replaceChildren();
      refs.activeFiltersHost.hidden = true;
      return;
    }
    refs.activeFiltersHost.hidden = false;
    var children = parts.map(function (part) {
      return ui.el('button', {
        type: 'button', className: 'fsh-filter-chip',
        'aria-label': t('fishing.filters.remove', { filter: part.label }),
        onClick: function () { clearFilter(part.key); }
      }, [ui.el('span', {}, part.label), ui.icon('x', 13)]);
    });
    children.push(ui.el('button', {
      type: 'button', className: 'fsh-clear-all', onClick: clearFilters
    }, t('fishing.filters.clearAll')));
    refs.activeFiltersHost.replaceChildren.apply(refs.activeFiltersHost, children);
  }

  function resultsHeader(visible) {
    var parts = activeFilterParts();
    var summary = parts.length ? parts.map(function (part) { return part.label; }).join(' · ') : t('fishing.allFish');
    var sortLabel = t('table.sortByMobile');
    return ui.el('div', { className: 'fsh-results-head' }, [
      ui.el('h2', { className: 'fsh-results-title' }, [
        ui.el('span', {}, summary),
        ui.el('span', { className: 'fsh-results-count' }, ' · ' + countLabel(visible))
      ]),
      ui.el('div', { className: 'fsh-results-tools' }, [
        ui.el('span', { className: 'fsh-sort-label' }, sortLabel),
        ui.segmented({
          className: 'fsh-sort',
          label: sortLabel,
          value: state.sort,
          options: [
            { value: 'best', label: t('fishing.sort.best') },
            { value: 'name', label: t('fishing.sort.name') },
            { value: 'price', label: t('fishing.sort.price') }
          ],
          onChange: function (value) {
            state.sort = value;
            savePreferences();
            drawResults();
            var sortHost = refs.resultsHeaderHost || refs.resultsRoot;
            var target = sortHost && sortHost.querySelector('.fsh-sort .segmented-option.is-selected');
            if (target) target.focus();
          }
        })
      ])
    ]);
  }

  function paneNode() {
    var close = ui.el('button', {
      type: 'button',
      className: 'fsh-pane-close',
      'aria-label': t('fishing.detail.close'),
      onClick: closeDetail
    }, ui.icon('x', 18));
    var barCopy = ui.el('div', {
      className: 'fsh-pane-bar-copy' + (paneRenderState.switching ? ' is-swapping' : '')
    });
    var bar = ui.el('div', { className: 'fsh-pane-bar' }, [barCopy, close]);
    var body = ui.el('div', { className: 'fsh-pane-body' });
    var pane = ui.el('aside', {
      className: 'fsh-pane' + (paneRenderState.opening ? ' is-opening' : ''),
      role: 'complementary',
      'aria-labelledby': 'fish-pane-title'
    }, [bar, body]);
    refs.paneHost = pane;
    refs.paneBarCopy = barCopy;
    refs.paneBodyHost = body;
    return pane;
  }

  function drawResults() {
    if (!refs.resultsRoot) return;
    var visible = visibleSpecies();
    if (refs.mobileCount) refs.mobileCount.textContent = countLabel(visible);
    if (refs.mobileSortHost) {
      refs.mobileSortHost.replaceChildren(ui.el('button', {
        type: 'button', className: 'fsh-mobile-sort', onClick: openSortSheet
      }, [t('fishing.sort.' + state.sort), ui.icon('chevDown', 14)]));
    }
    if (isMobile()) {
      refs.resultsRoot.replaceChildren(cardsGrid(visible));
      return;
    }
    var species = selectedSpecies();
    var currentId = species ? Number(species.id) : null;
    var first = paneFirstRender;
    var previousId = lastPaneSpeciesId;
    var opening = !!species && !first && previousId === null;
    var switching = !!species && !first && previousId !== null && previousId !== currentId;
    var closing = !species && !first && previousId !== null;
    paneFirstRender = false;
    paneRenderState = {
      opening: opening,
      switching: switching,
      pulseId: opening || switching ? currentId : null
    };
    lastPaneSpeciesId = currentId;
    var oldRects = (opening || closing) && !reducedMotion() ? cardRects() : null;
    if (refs.resultsHeaderHost) refs.resultsHeaderHost.replaceChildren(resultsHeader(visible));
    if (species) {
      refs.resultsRoot.className = 'fsh-results has-pane';
      refs.resultsRoot.replaceChildren(cardsGrid(visible), paneNode());
      drawDetail();
      if (opening) focusAfterRender('#fish-pane-title');
      if (switching) {
        announcePane(species.name);
        focusCard(species.id);
      }
    } else {
      refs.resultsRoot.className = 'fsh-results';
      refs.resultsRoot.replaceChildren(cardsGrid(visible));
      refs.paneHost = null;
      refs.paneBarCopy = null;
      refs.paneBodyHost = null;
      if (closing && paneReturnFocusId !== null) {
        focusCard(paneReturnFocusId);
        paneReturnFocusId = null;
      }
    }
    scheduleFlip(oldRects);
  }

  function drawDetail() {
    var host = refs.paneBodyHost || refs.mobileDetailHost;
    if (!host) return;
    var species = selectedSpecies();
    if (!species) { host.replaceChildren(); return; }
    var variantKey = validVariant(species, state.selectedVariant);
    var view = viewFor(species);
    var variant = species.variants[variantKey];
    var variantRate = view.rates ? view.rates[variantKey] : null;
    var requirement = requirementForVariant(species, variantKey);
    var locked = variantLocked(species, variantKey, variantRate);
    var mobile = !!refs.mobileDetailHost;
    var contextPlace = view.context ? placeName(view.context.placeId, view.context.placeName) : '';
    var when = state.hourMode === 'pick'
      ? (view.status === 'later' ? t('fishing.status.from', { h: view.startsAt }) : clock(state.hour))
      : t('fishing.anyTime');
    var itemInfo = ui.button(t('fishing.detail.itemInfo'), function (event) {
      ui.showItem(species.id, event.currentTarget);
    }, { className: 'text-button fsh-iteminfo' });
    var speciesMeta = i18n.plural('fishing.detail.species', species.variantCount, { n: i18n.n(species.variantCount) });
    var header = null;
    var notice = null;
    if (mobile) {
      header = ui.el('div', { className: 'fsh-detail-head' }, [
        ui.el('span', { className: 'fsh-detail-tile' }, ui.spriteImage(species.icon, '', 40)),
        ui.el('div', { className: 'fsh-detail-head-copy' }, [
          ui.el('h1', { className: 'fsh-detail-name' }, species.name),
          ui.el('p', { className: 'fsh-detail-sub' }, [
            speciesMeta,
            ' · ',
            itemInfo
          ])
        ])
      ]);
      if (view.status === 'none') {
        notice = ui.el('p', { className: 'fsh-detail-notice' }, t('fishing.detail.notCatchable'));
      }
    } else if (refs.paneBarCopy) {
      refs.paneBarCopy.replaceChildren(
        ui.el('p', { className: 'fsh-pane-eyebrow' }, t('fishing.detail.eyebrow')),
        ui.el('h2', { id: 'fish-pane-title', tabindex: '-1', className: 'fsh-pane-title' }, species.name),
        view.status === 'none'
          ? ui.el('p', { className: 'fsh-pane-sub is-muted' }, t('fishing.detail.notCatchable'))
          : ui.el('p', { className: 'fsh-pane-sub' }, [speciesMeta, ' · ', itemInfo])
      );
    }
    var tiles = ui.el('div', { className: 'fsh-variant-tiles', style: '--variant-count:' + species.variantCount }, species.variantKeys.map(function (key) {
      var rateValue = view.rates ? view.rates[key] : null;
      var keyLocked = variantLocked(species, key, rateValue);
      return ui.el('button', {
        type: 'button',
        className: 'fsh-variant-tile' + (key === variantKey ? ' is-selected' : '') + (keyLocked ? ' is-locked' : ''),
        'aria-pressed': String(key === variantKey),
        onClick: function () { selectVariant(key); }
      }, [
        ui.el('span', { className: 'fsh-variant-dot fsh-color-' + key, 'aria-hidden': 'true' }),
        ui.el('span', { className: 'fsh-variant-name' }, variantTileName(key)),
        keyLocked ? ui.el('span', { className: 'fsh-variant-chance is-locked' }, ui.icon('lock', 13)) : ui.el('span', { className: 'fsh-variant-chance' }, formatChance(rateValue))
      ]);
    }));
    var caption = view.context ? ui.el('p', { className: 'fsh-detail-caption' }, t('fishing.chanceAt', {
      where: contextPlace,
      when: when,
      gear: gearLabel()
    })) : null;
    var variantRow = ui.el('div', { className: 'fsh-detail-variant-row' }, [
      ui.el('span', { className: 'fsh-variant-dot fsh-color-' + variantKey, 'aria-hidden': 'true' }),
      ui.el('span', { className: 'fsh-detail-variant-name' }, (variantKey === 'normal' ? '' : variantName(variantKey) + ' ') + species.name),
      variant.price === null ? null : ui.el('span', { className: 'fsh-detail-price' }, [ui.el('span', { className: 'coin-dot' }), i18n.n(variant.price)])
    ]);
    var requirementNode;
    var hasRodRequirement = requirement.rodValues && requirement.rodValues.length;
    var hasBaitRequirement = requirement.baitValues && requirement.baitValues.length;
    if (!hasRodRequirement && !hasBaitRequirement) {
      requirementNode = ui.el('div', { className: 'fsh-req is-none' }, [
        ui.el('span', { className: 'fsh-req-icon' }, ui.icon('check', 15)),
        ui.el('span', { className: 'fsh-req-text' }, t('fishing.req.none'))
      ]);
    } else if (requirement.met) {
      var requiredItem = hasRodRequirement ? Math.min.apply(Math, requirement.rodValues) : Math.min.apply(Math, requirement.baitValues);
      var ownedItem = hasRodRequirement ? state.rodId : state.baitId;
      requirementNode = ui.el('div', { className: 'fsh-req is-met' }, [
        ui.el('span', { className: 'fsh-req-icon' }, ui.icon('check', 15)),
        ui.el('span', { className: 'fsh-req-text' }, [
          t('fishing.req.needs', { item: itemName(requiredItem) }) + ' · ',
          ui.el('span', { className: 'fsh-req-met' }, t('fishing.req.met', { item: itemName(ownedItem) }))
        ])
      ]);
    } else {
      requirementNode = ui.el('div', { className: 'fsh-req is-unmet' }, [
        ui.el('span', { className: 'fsh-req-icon' }, ui.icon('lock', 15)),
        ui.el('span', { className: 'fsh-req-text' }, t('fishing.req.needs', { item: itemName(requirement.needs) }) + ' · ' + t('fishing.req.unmet')),
        ui.button(t('fishing.gear.change'), openGearSheet, { className: 'text-button fsh-req-change' })
      ]);
    }
    var places = speciesLogic.variantPlaces(variant.fishId ? index.rateById.get(Number(variant.fishId)) : null, {
      placeId: state.placeId,
      season: state.season
    }, selection());
    var expandKey = species.id + ':' + variantKey;
    var expanded = expandedPlaces.has(expandKey);
    var visiblePlaces = expanded ? places.places : places.places.slice(0, 3);
    var moreCount = places.places.length - visiblePlaces.length;
    var whereRows = visiblePlaces.map(function (place) {
      return ui.el('div', { className: 'fsh-place-block' }, [
        ui.el('div', { className: 'fsh-place-head' }, [
          ui.el('span', { className: 'fsh-place-name' }, [ui.icon('pin', 15), ui.el('span', {}, placeName(place.placeId, place.placeName))]),
          ui.el('span', { className: 'fsh-place-chance fsh-color-text-' + variantKey, title: t('fishing.detail.peak') }, formatChance(place.bestPct))
        ]),
        ui.el('div', { className: 'fsh-place-meta' }, [
          seasonPips(place.seasons),
          ui.el('span', { className: 'fsh-card-hours' }, [ui.icon('clock', 14), ui.el('span', {}, hoursText(place.hours))])
        ]),
        timeStrip(place.hours)
      ]);
    });
    var where = ui.el('div', { className: 'fsh-detail-where' }, [
      ui.el('div', { className: 'fsh-detail-where-head' }, [
        ui.el('h3', { className: 'fsh-detail-section-title' }, t('fishing.detail.whereWhen', { variant: variantName(variantKey) })),
        ui.el('span', { className: 'fsh-detail-peak-label' }, t('fishing.detail.peak'))
      ]),
      whereRows.length ? ui.el('div', { className: 'fsh-place-list' }, whereRows) : ui.el('p', { className: 'fsh-muted' }, t('fishing.detail.notCatchable')),
      moreCount > 0
        ? ui.button(t('fishing.detail.morePlaces', { n: i18n.n(moreCount) }), function () {
          expandedPlaces.add(expandKey);
          drawDetail();
        }, { className: 'text-button fsh-more-places' })
        : (expanded && places.places.length > 3 ? ui.button(t('fishing.detail.fewerPlaces'), function () {
          expandedPlaces.delete(expandKey);
          drawDetail();
        }, { className: 'text-button fsh-more-places' }) : null)
    ]);
    var content = [tiles, caption, variantRow, requirementNode, where];
    if (mobile) {
      host.replaceChildren(ui.el('div', { className: 'fsh-detail-card' }, [header, notice].concat(content)));
    } else {
      host.replaceChildren(ui.el('div', {
        className: 'fsh-pane-content' + (paneRenderState.switching ? ' is-swapping' : '')
      }, content));
    }
  }

  function selectVariant(variantKey) {
    if (!index || state.selectedSpeciesId === null) return;
    if (!validVariant(selectedSpecies(), variantKey)) return;
    var hash = '#/fishing/' + state.selectedSpeciesId + '/' + variantKey;
    if (root.location.hash === hash) return;
    try { root.history.replaceState(null, '', hash); } catch (_) { root.location.hash = hash; }
    if (GUIDE.app && typeof GUIDE.app.renderRoute === 'function') GUIDE.app.renderRoute();
    var revealFocus = function () {
      var selectedTile = root.document && root.document.querySelector('.fsh-pane .fsh-variant-tile.is-selected, .fsh-detail-page .fsh-variant-tile.is-selected');
      if (selectedTile) selectedTile.focus({ preventScroll: true });
    };
    if (root.requestAnimationFrame) root.requestAnimationFrame(revealFocus); else root.setTimeout(revealFocus, 0);
  }

  function closeDetail() {
    if (root.location.hash === '#/fishing') return;
    if (paneClosing) return;
    paneReturnFocusId = state.selectedSpeciesId;
    var finish = function () {
      paneClosing = false;
      if (root.location.hash.indexOf('#/fishing/') === 0) root.location.hash = '#/fishing';
    };
    if (isMobile() || reducedMotion() || !refs.paneHost) {
      finish();
      return;
    }
    paneClosing = true;
    refs.paneHost.classList.add('is-closing');
    root.setTimeout(finish, 160);
  }

  function setPlace(value) {
    state.placeId = value === 'all' || value === null || value === undefined || value === '' ? null : String(value);
    refreshAll();
  }

  function setSeason(value) {
    state.season = value === null || value === undefined || value === 'all' ? null : String(value);
    refreshAll();
  }

  function clearFilter(key) {
    if (key === 'place') state.placeId = null;
    else if (key === 'season') state.season = null;
    else if (key === 'hour') state.hourMode = 'any';
    else if (key === 'weather') state.weather = null;
    refreshAll();
  }

  function clearFilters() {
    state.query = '';
    state.placeId = null;
    state.season = null;
    state.weather = null;
    state.hourMode = 'any';
    refs.searchInputs.forEach(function (input) { input.value = ''; });
    refreshAll();
  }

  function refreshAll() {
    controlRefs.combos.forEach(function (combo) { if (combo.isConnected) combo.setValue(state.placeId === null ? 'all' : String(state.placeId)); });
    controlRefs.seasons.forEach(function (chips) { if (chips.isConnected) chips.setValue(state.season); });
    controlRefs.times.forEach(function (control) {
      if (!control.isConnected) return;
      control.setMode(state.hourMode, false);
      control.setHour(state.hour, false);
    });
    controlRefs.weather.forEach(function (chips) { if (chips.isConnected) chips.setValue(state.weather); });
    drawActiveFilters();
    if (refs.resultsRoot) drawResults();
    if (refs.mobileDetailHost) drawDetail();
    drawGearPanel();
    drawGearBar();
    updateGearSheet();
    updateFilterSheet();
  }

  function openSortSheet() {
    var options = ['best', 'name', 'price'];
    var content = ui.el('div', { className: 'fsh-sort-sheet' }, options.map(function (value) {
      return ui.el('button', {
        type: 'button',
        className: 'fsh-sheet-option' + (state.sort === value ? ' is-selected' : ''),
        'aria-pressed': String(state.sort === value),
        onClick: function () {
          state.sort = value;
          savePreferences();
          ui.closeSheet();
          refreshAll();
          var target = refs.mobileSortHost && refs.mobileSortHost.querySelector('.fsh-mobile-sort');
          if (target) target.focus();
        }
      }, [
        ui.el('span', {}, t('fishing.sort.' + value)),
        state.sort === value ? ui.icon('check', 18) : null
      ]);
    }));
    ui.sheet({ title: t('table.sortByMobile'), content: content, stack: false });
  }

  function ensureFilterSheet() {
    if (refs.filterSheet) return refs.filterSheet;
    var showButton = ui.button(t('fishing.filters.showN', { n: i18n.n(visibleSpecies().length) }), function () {
      if (refs.filterSheet) refs.filterSheet.handle.close();
      else ui.closeSheet();
    }, { className: 'button fsh-filter-apply' });
    var resetButton = ui.el('button', { type: 'button', className: 'text-button fsh-sheet-reset', onClick: clearFilters }, t('fishing.filters.reset'));
    var content = ui.el('div', { className: 'fsh-filter-sheet' }, [
      field(t('fishing.place'), placeCombo(true)),
      field(t('fishing.season'), seasonChipsNode()),
      (function () {
        var time = timeControlNode();
        time.classList.add('fsh-time-sheet');
        return time;
      })(),
      index.weather.length ? field(t('fishing.weather'), weatherChips(state.weather, function (value) {
        state.weather = value;
        refreshAll();
      })) : null,
      ui.el('div', { className: 'fsh-filter-sheet-foot' }, showButton)
    ]);
    var handle = ui.sheet({
      title: t('fishing.filters'),
      content: content,
      action: resetButton,
      panelClass: 'fsh-filter-sheet-panel',
      onClose: function () { refs.filterSheet = null; }
    });
    refs.filterSheet = { handle: handle, showButton: showButton };
    return refs.filterSheet;
  }

  function updateFilterSheet() {
    if (!refs.filterSheet) return;
    refs.filterSheet.showButton.textContent = t('fishing.filters.showN', { n: i18n.n(visibleSpecies().length) });
  }

  function openFilterSheet() { ensureFilterSheet(); }

  function mobileListPage() {
    var title = ui.el('h1', { className: 'fsh-mobile-title' }, t('nav.fishing'));
    var filterButton = ui.el('button', {
      type: 'button', className: 'fsh-filter-button', onClick: openFilterSheet, 'aria-label': t('fishing.filters')
    }, [ui.icon('sliders', 17), ui.el('span', {}, t('fishing.filters')), ui.el('span', { className: 'fsh-filter-count', hidden: true })]);
    refs.filterButton = filterButton;
    refs.filterBadge = filterButton.querySelector('.fsh-filter-count');
    refs.activeFiltersHost = ui.el('div', { className: 'fsh-active-filters', hidden: true });
    refs.gearBarHost = ui.el('div', { className: 'fsh-gear-bar-host' });
    var count = ui.el('span', { className: 'fsh-mobile-count' });
    refs.mobileCount = count;
    refs.mobileSortHost = ui.el('span', { className: 'fsh-mobile-sort-host' });
    refs.resultsRoot = ui.el('div', { className: 'fsh-results' });
    var page = ui.el('div', { className: 'page fsh-page fsh-mobile-list' }, [
      title,
      ui.el('div', { className: 'fsh-mobile-search-row' }, [searchPill('is-mobile'), filterButton]),
      refs.activeFiltersHost,
      refs.gearBarHost,
      ui.el('div', { className: 'fsh-mobile-result-row' }, [count, refs.mobileSortHost]),
      refs.resultsRoot
    ]);
    drawActiveFilters();
    drawGearBar();
    drawResults();
    return page;
  }

  function titleBlock() {
    return ui.el('header', { className: 'fsh-title-block' }, [
      ui.el('div', { className: 'fsh-title-copy' }, [
        ui.el('p', { className: 'fsh-eyebrow' }, t('fishing.eyebrow')),
        ui.el('h1', { className: 'fsh-title' }, t('nav.fishing')),
        ui.el('p', { className: 'fsh-lede' }, t('fishing.lede'))
      ]),
      ui.el('dl', { className: 'fsh-stats' }, [
        stat(index.species.length, t('fishing.stat.species')),
        stat(index.records.length, t('fishing.stat.variants')),
        stat(SEASONS.length, t('fishing.stat.seasons'))
      ])
    ]);
  }

  function stat(value, label) {
    return ui.el('div', { className: 'fsh-stat' }, [
      ui.el('dt', { className: 'fsh-stat-value' }, i18n.n(value)),
      ui.el('dd', { className: 'fsh-stat-label' }, label)
    ]);
  }

  function desktopFilterPanel() {
    var left = ui.el('div', { className: 'fsh-filter-left' }, [
      ui.el('div', { className: 'fsh-search-row' }, [
        searchPill('is-desktop'),
        ui.el('div', { className: 'fsh-place-field' }, [placeCombo(false)])
      ]),
      field(t('fishing.season'), seasonChipsNode()),
      index.weather.length ? field(t('fishing.weather'), weatherChips(state.weather, function (value) {
        state.weather = value;
        refreshAll();
      })) : null,
      (function () {
        var time = timeControlNode();
        time.classList.add('fsh-time-desktop');
        return time;
      })()
    ]);
    refs.gearPanelHost = ui.el('div', { className: 'fsh-gear-panel' });
    drawGearPanel();
    return ui.el('section', { className: 'fsh-filter-panel' }, [left, refs.gearPanelHost]);
  }

  function desktopPage() {
    refs.resultsHeaderHost = ui.el('div', { className: 'fsh-results-header' });
    refs.resultsRoot = ui.el('div', { className: 'fsh-results' });
    refs.liveRegion = ui.el('p', {
      className: 'visually-hidden',
      role: 'status',
      'aria-live': 'polite'
    });
    var page = ui.el('div', { className: 'page fsh-page fsh-desktop' }, [
      titleBlock(),
      desktopFilterPanel(),
      refs.resultsHeaderHost,
      refs.resultsRoot,
      refs.liveRegion
    ]);
    drawResults();
    return page;
  }

  function mobileDetailPage(species) {
    var back = ui.el('a', {
      href: '#/fishing', className: 'fsh-back is-round', 'aria-label': t('common.back')
    }, [ui.icon('chev', 20)]);
    refs.mobileDetailHost = ui.el('div', { className: 'fsh-mobile-detail-body' });
    var detail = selectedSpecies();
    var page = ui.el('div', { className: 'page fsh-page fsh-detail-page' }, [
      ui.el('div', { className: 'fsh-mobile-bar' }, back),
      refs.mobileDetailHost
    ]);
    if (detail) drawDetail();
    return page;
  }

  function notFoundPage() {
    return ui.el('div', { className: 'page fsh-page' }, [
      ui.el('div', { className: 'fsh-mobile-bar' }, [
        ui.el('a', { href: '#/fishing', className: 'fsh-back', 'aria-label': t('common.back') }, [ui.icon('chev', 20), ui.el('span', {}, t('nav.fishing'))])
      ]),
      ui.emptyState('notFound', t('fishing.notFound'))
    ]);
  }

  function scrollAfterRender(view) {
    if (!isMobile()) { lastView = view; return; }
    var previous = lastView;
    if (view === 'detail' && previous !== 'detail') {
      if (previous === 'list') savedListScroll = root.pageYOffset || root.scrollY || 0;
      var reset = function () { root.scrollTo(0, 0); };
      if (root.requestAnimationFrame) root.requestAnimationFrame(reset); else root.setTimeout(reset, 0);
    } else if (view === 'list' && previous === 'detail') {
      var restore = function () { root.scrollTo(0, savedListScroll); };
      if (root.requestAnimationFrame) root.requestAnimationFrame(restore); else root.setTimeout(restore, 0);
    }
    lastView = view;
  }

  function render(route, context) {
    store = context.store;
    var nextIndex = buildIndex(store);
    if (nextIndex.records !== (index && index.records)) {
      index = nextIndex;
      memo.clear();
      controlRefs = { combos: [], seasons: [], times: [], weather: [] };
    } else {
      index = nextIndex;
    }
    initializeState(index);
    refs = {
      searchInputs: [],
      resultsRoot: null,
      resultsHeaderHost: null,
      paneHost: null,
      paneBarCopy: null,
      paneBodyHost: null,
      liveRegion: null,
      mobileDetailHost: null,
      gearPanelHost: null,
      gearBarHost: null,
      gearSheet: null,
      filterSheet: null,
      activeFiltersHost: null,
      filterBadge: null,
      filterButton: null,
      mobileCount: null,
      mobileSortHost: null
    };
    controlRefs = { combos: [], seasons: [], times: [], weather: [] };
    expandedPlaces = new Set(expandedPlaces);
    var mobile = isMobile();
    var selected = route.id !== null && route.id !== undefined ? index.species.find(function (entry) { return Number(entry.id) === Number(route.id); }) : null;
    if (route.id !== null && route.id !== undefined && !selected) {
      scrollAfterRender('list');
      return { title: t('nav.fishing'), node: notFoundPage() };
    }
    if (route.unknown) {
      scrollAfterRender('list');
      return { title: t('nav.fishing'), node: notFoundPage() };
    }
    state.selectedSpeciesId = selected ? selected.id : null;
    state.selectedVariant = selected ? validVariant(selected, route.variant || 'normal') : 'normal';
    var view = mobile && selected ? 'detail' : 'list';
    scrollAfterRender(view);
    var node;
    if (mobile && selected) node = mobileDetailPage(selected);
    else if (mobile) node = mobileListPage();
    else node = desktopPage();
    return {
      title: selected ? selected.name + ' · ' + t('nav.fishing') : t('nav.fishing'),
      node: node
    };
  }

  if (root.document) {
    root.document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (isMobile()) return;
      if (root.document.body.getAttribute('data-page') !== 'fishing-detail') return;
      if (root.document.querySelector('.sheet-overlay, .dialog-overlay, .search-overlay, .map-viewer-overlay')) return;
      event.preventDefault();
      closeDetail();
    });
  }

  function presetPlace(placeId) {
    state.placeId = placeId === null || placeId === undefined || placeId === 'all' || placeId === '' ? null : String(placeId);
    return state.placeId;
  }

  GUIDE.pages.fishing = { render: render, presetPlace: presetPlace };
})(window);
