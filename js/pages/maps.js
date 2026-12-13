(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  GUIDE.pages = GUIDE.pages || {};
  var pendingChestKey = null;
  var CHEST_OVERLAY_KEY = 'guide.chests.overlay';
  var MAP_CHEST_TYPES = ['obj_chest', 'obj_chest_lock_enemy'];
  var AREA_GALLERY_LIMIT = 10;
  var FISH_ROW_LIMIT = 12;
  var metaCacheStore = null;
  var metaCache = null;
  var speciesCacheStore = null;
  var speciesCache = null;

  function t(key, params) { return GUIDE.i18n.t(key, params); }
  function n(value) { return GUIDE.i18n.n(value); }
  function ui() { return GUIDE.ui; }

  function isMobile() {
    return !!(root.matchMedia && root.matchMedia('(max-width: 699px)').matches);
  }

  function reducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function mapChestsForArea(chests, areaId) {
    return GUIDE.chestsLogic.filterChests(chests, { areaId: areaId }).filter(function (chest) {
      return MAP_CHEST_TYPES.indexOf(String(chest && chest.type)) !== -1;
    });
  }

  function mapName(map) {
    return String(map && map.name || map && map.id || '');
  }

  function findArea(map, areaId) {
    if (!map || !map.group || areaId === null || areaId === undefined) return null;
    var folded = String(areaId).toLocaleLowerCase();
    return (map.areas || []).find(function (area) { return String(area.id).toLocaleLowerCase() === folded; }) || null;
  }

  function visibleAreas(map) {
    return (map && map.areas || []).filter(function (area) {
      return area && (area.isParent || String(area.label || area.id) !== String(area.id));
    });
  }

  function childAreas(map) {
    return visibleAreas(map).filter(function (area) { return !area.isParent; });
  }

  function areaLabel(area) {
    return String(area && (area.label || area.id) || '');
  }

  function areaDisplayName(area) {
    if (!area) return t('maps.area.main');
    if (area.isParent) return t('maps.area.main');
    var label = areaLabel(area);
    if (/^\d+$/.test(label)) return t('maps.areas.areaN', { n: label });
    return label;
  }

  function detailTitle(map, area) {
    return area ? mapName(map) + ' · ' + areaDisplayName(area) : mapName(map);
  }

  function areaHash(map, area) {
    var hash = '#/maps/' + encodeURIComponent(map.id);
    return area ? hash + '/' + encodeURIComponent(area.id) : hash;
  }

  function selectArea(map, area) {
    root.location.replace(areaHash(map, area));
  }

  function areaSelection(map, areaId) {
    if (areaId === null || areaId === undefined || areaId === '') return { area: null, valid: true };
    if (!map || !map.group) return { area: null, valid: false };
    var found = findArea(map, areaId);
    if (!found) return { area: null, valid: false };
    if (found.isParent) return { area: null, valid: true };
    return { area: found, valid: true };
  }

  function directImage(path, alt, size, className) {
    var module = ui();
    if (!path) return module.spriteImage(null, alt, size, className);
    var image = module.el('img', {
      className: 'pixel-icon ' + (className || ''), src: path, alt: alt || '', width: size, height: size, loading: 'lazy'
    });
    image.addEventListener('error', function () { image.replaceWith(module.spriteImage(null, alt, size, className)); }, { once: true });
    return image;
  }

  function storageValue(key, fallback) {
    try { return GUIDE.util.safeGet(root.localStorage, key, fallback); }
    catch (_) { return fallback; }
  }

  function saveStorageValue(key, value) {
    try { GUIDE.util.safeSet(root.localStorage, key, value); }
    catch (_) { /* Storage is optional. */ }
  }

  function overlayEnabled() {
    return storageValue(CHEST_OVERLAY_KEY, 'true') === 'true';
  }

  function chestEntryKey(chest) {
    return String(chest && (chest.key || chest.instanceId) || 'unknown');
  }

  function chestCardId(chest) {
    return 'chest-card-' + chestEntryKey(chest).replace(/[^A-Za-z0-9_-]/g, '-');
  }

  function chestNumber(chest, allChests) {
    if (chest && typeof chest.mark === 'number' && Number.isFinite(chest.mark)) return n(chest.mark);
    var index = (allChests || []).findIndex(function (entry) { return chestEntryKey(entry) === chestEntryKey(chest); });
    return n(Math.max(1, index + 1));
  }

  function chestNumberMap(chests) {
    var result = new Map();
    (chests || []).forEach(function (chest) { result.set(chestEntryKey(chest), chestNumber(chest, chests)); });
    return result;
  }

  function chestType(store, chest) {
    return store.chestIndexes.typesById.get(String(chest && chest.type)) || {
      id: chest && chest.type, name: chest && chest.typeName || t('common.unknown')
    };
  }

  function chestUnlockType(chest) {
    return String(chest && chest.unlock && chest.unlock.type || 'none');
  }

  function chestStatus(chest) {
    var unlock = chestUnlockType(chest);
    if (unlock === 'enemies') return { key: 'locked', text: t('maps.chest.lockedEnemies'), locked: true };
    if (unlock === 'key') return { key: 'key', text: t('maps.chest.needsKey'), locked: true };
    if (unlock === 'none') return { key: 'open', text: t('maps.chest.open'), locked: false };
    return { key: 'other', text: t('maps.chests.filter.unlock.other'), locked: false };
  }

  function chestRegionName(chest) {
    var region = String(chest && chest.position && chest.position.region || '');
    if (region === 'upper-left') return t('maps.chest.region.upperLeft');
    if (region === 'top') return t('maps.chest.region.top');
    if (region === 'upper-right') return t('maps.chest.region.upperRight');
    if (region === 'left') return t('maps.chest.region.left');
    if (region === 'center') return t('maps.chest.region.center');
    if (region === 'right') return t('maps.chest.region.right');
    if (region === 'lower-left') return t('maps.chest.region.lowerLeft');
    if (region === 'bottom') return t('maps.chest.region.bottom');
    if (region === 'lower-right') return t('maps.chest.region.lowerRight');
    return null;
  }

  function chestTitle(chest) {
    var region = chestRegionName(chest);
    return region ? t('maps.chest.title', { region: region }) : t('maps.chest.titleFallback');
  }

  function pinLabel(chest, number) {
    return t('maps.chest.pinLabel', { n: number, state: chestStatus(chest).text });
  }

  function itemName(store, itemId) {
    var item = store.getItem(itemId);
    if (!item) return t('maps.chests.itemFallback', { id: n(itemId) });
    return String(item.name && item.name.raw ? item.name.raw : item.name);
  }

  function imageInfo(source) {
    if (!source) return null;
    if (Object.prototype.hasOwnProperty.call(source, 'image') && source.image === null) return null;
    var data = source.image;
    if (!data || !data.path) return null;
    var width = Number(data.width) || Number(source.size && source.size.width) || null;
    var height = Number(data.height) || Number(source.size && source.size.height) || null;
    return {
      id: String(source.id),
      path: String(data.path),
      previewPath: GUIDE.util.thumb('map', source.id, 'md') || String(data.path),
      cardPath: GUIDE.util.thumb('map', source.id) || String(data.path),
      width: width,
      height: height,
      alt: t('maps.image.alt', { name: source.name ? String(source.name) : mapName(source) })
    };
  }

  function areaImageInfo(map, area) {
    if (area) {
      var info = imageInfo(area);
      if (!info) return null;
      info.alt = t('maps.area.imageAlt', { name: mapName(map), area: areaDisplayName(area) });
      return info;
    }
    return imageInfo(map);
  }

  function overlayRoomSize(map, chests) {
    var chest = (chests || []).find(function (entry) {
      return entry && entry.roomSize && Number(entry.roomSize.width) > 0 && Number(entry.roomSize.height) > 0;
    });
    return chest ? chest.roomSize : map && map.size;
  }

  function speciesIndex(store) {
    if (speciesCacheStore === store && speciesCache) return speciesCache;
    var groups = GUIDE.fishingSpecies && GUIDE.fishingSpecies.groupSpecies
      ? GUIDE.fishingSpecies.groupSpecies(store.lists.fish || []) : [];
    var byItem = new Map();
    groups.forEach(function (species) {
      byItem.set(Number(species.itemId), species);
      Object.keys(species.variants || {}).forEach(function (key) {
        var variant = species.variants[key];
        if (variant && variant.itemId !== null && variant.itemId !== undefined) byItem.set(Number(variant.itemId), species);
      });
    });
    speciesCacheStore = store;
    speciesCache = { groups: groups, byItem: byItem };
    return speciesCache;
  }

  function speciesForEntries(store, entries) {
    var index = speciesIndex(store);
    var found = new Map();
    (entries || []).forEach(function (entry) {
      var species = index.byItem.get(Number(entry.itemId));
      if (!species) {
        var resolved = GUIDE.mapsLogic.resolveItem(entry.itemId, store.lists.items, store.lists.fish, store.lists.sprites);
        species = {
          id: Number(entry.itemId), itemId: entry.itemId, name: resolved.name, icon: resolved.icon,
          price: null, variants: { normal: { itemId: entry.itemId } }, variantKeys: ['normal']
        };
      }
      found.set(String(species.id), species);
    });
    return Array.from(found.values()).sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name), GUIDE.i18n.getLocale());
    });
  }

  function areaOrMapEntries(entries, mapId, areaId) {
    var direct = GUIDE.mapsLogic.filterByArea(entries, areaId);
    var merged = new Map();
    direct.concat((entries || []).filter(function (entry) {
      return !Array.isArray(entry && entry.areas) || !entry.areas.length ||
        entry.areas.some(function (id) { return String(id) === String(mapId); });
    })).forEach(function (entry) {
      merged.set(String(entry.itemId), entry);
    });
    return Array.from(merged.values());
  }

  function monsterAreaCount(store, mapId, areaId, monsterId) {
    var monster = store.monsters.get(String(monsterId));
    if (!monster || !Array.isArray(monster.locations)) return null;
    var total = 0;
    var found = false;
    monster.locations.forEach(function (location) {
      var target = store.mapIndexes.roomToMap.get(location.placeId);
      if (!target) return;
      if (String(target.mapId) !== String(mapId)) return;
      if (target.areaId === null || target.areaId === undefined) return;
      if (String(target.areaId) !== String(areaId)) return;
      found = true;
      total += Number(location.placedCount) || 0;
    });
    return found ? total : null;
  }

  function buildMeta(store) {
    if (metaCacheStore === store && metaCache) return metaCache;
    var result = new Map();
    (store.mapIndexes.maps || []).forEach(function (map) {
      var allChests = store.chestIndexes.chestsByMap.get(String(map.id)) || [];
      var mapChests = mapChestsForArea(allChests, null);
      var monsters = store.mapIndexes.monstersByMap.get(String(map.id)) || [];
      var fishEntries = store.mapIndexes.fishByMap.get(String(map.id)) || [];
      var fishSpecies = speciesForEntries(store, fishEntries);
      var areas = childAreas(map);
      var areaById = new Map();
      visibleAreas(map).forEach(function (area) {
        var selectedId = area.isParent ? null : area.id;
        var areaChests = mapChestsForArea(allChests, selectedId);
        var areaMonsters = area.isParent ? monsters : GUIDE.mapsLogic.filterByArea(monsters, area.id);
        var areaFishEntries = area.isParent ? fishEntries : areaOrMapEntries(fishEntries, map.id, area.id);
        var areaSpecies = speciesForEntries(store, areaFishEntries);
        var counts = new Map();
        areaMonsters.forEach(function (entry) {
          var count = monsterAreaCount(store, map.id, area.id, entry.monsterId);
          if (count !== null) counts.set(String(entry.monsterId), count);
        });
        areaById.set(String(area.id), {
          area: area,
          chests: areaChests,
          monsterEntries: areaMonsters,
          fishEntries: areaFishEntries,
          fishSpecies: areaSpecies,
          monsterCounts: counts
        });
      });
      result.set(String(map.id), {
        map: map,
        chests: mapChests,
        monsters: monsters,
        fishEntries: fishEntries,
        fishSpecies: fishSpecies,
        areas: areas,
        areaById: areaById
      });
    });
    metaCacheStore = store;
    metaCache = result;
    return result;
  }

  function currentMeta(meta, area) {
    if (!area) return meta;
    var entry = meta.areaById.get(String(area.id));
    if (!entry) return meta;
    return {
      chests: entry.chests,
      monsters: entry.monsterEntries,
      fishEntries: entry.fishEntries,
      fishSpecies: entry.fishSpecies,
      monsterCounts: entry.monsterCounts,
      area: entry.area
    };
  }

  function statsFor(meta) {
    return {
      chests: meta.chests.length,
      monsters: meta.monsters.length,
      fish: meta.fishSpecies.length
    };
  }

  function statNode(iconName, count, label, className) {
    var module = ui();
    return module.el('span', {
      className: 'mp-stat ' + (className || ''),
      title: label,
      'aria-label': label + ': ' + n(count)
    }, [module.icon(iconName, 14), module.el('b', {}, n(count))]);
  }

  function statBlock(iconName, count, label, className) {
    var module = ui();
    return module.el('div', { className: 'md-stat ' + (className || '') }, [
      module.el('span', { className: 'md-stat-icon', 'aria-hidden': 'true' }, module.icon(iconName, 21)),
      module.el('span', { className: 'md-stat-copy' }, [
        module.el('strong', {}, n(count)),
        module.el('small', {}, label)
      ])
    ]);
  }

  function mapStatsNodes(meta, className) {
    var stats = statsFor(meta);
    var nodes = [];
    if (stats.chests) nodes.push(statNode('bag', stats.chests, t('maps.chests'), 'is-chest'));
    if (stats.monsters) nodes.push(statNode('sword', stats.monsters, t('maps.monsters'), 'is-monster'));
    if (stats.fish) nodes.push(statNode('fish', stats.fish, t('maps.fish'), 'is-fish'));
    if (!nodes.length) nodes.push(ui().el('span', { className: 'mp-card-nothing' }, t('maps.card.nothing')));
    return ui().el('span', { className: 'mp-stats ' + (className || '') }, nodes);
  }

  function summaryCounts(chest) {
    var summary = GUIDE.chestsLogic.contentsSummary(chest && chest.contents);
    return { items: (chest && chest.contents && chest.contents.items || []).filter(function (entry) {
      return entry && typeof entry.itemId === 'number';
    }), extras: summary.extras || [] };
  }

  function confidenceBadge(chest) {
    var label;
    if (chest.confidence === 'low') label = t('maps.chests.unverified');
    else if (chest.confidence === 'medium') label = t('maps.chests.partlyVerified');
    else return null;
    return GUIDE.ui.tooltip(GUIDE.ui.el('span', { className: 'md-confidence' }, label), t('maps.chests.unverifiedHint'));
  }

  function highlight(text, query) {
    var value = String(text === null || text === undefined ? '' : text);
    var needle = String(query || '').trim();
    if (!needle) return [document.createTextNode(value)];
    var index = value.toLocaleLowerCase().indexOf(needle.toLocaleLowerCase());
    if (index === -1) return [document.createTextNode(value)];
    return [
      document.createTextNode(value.slice(0, index)),
      ui().el('mark', {}, value.slice(index, index + needle.length)),
      document.createTextNode(value.slice(index + needle.length))
    ];
  }

  function imageNode(info, alt, className, variant, eager) {
    var module = ui();
    var src = variant === 'md' ? info.previewPath : info.cardPath;
    var image = module.el('img', {
      className: className || '', src: src, alt: alt || info.alt || '', loading: eager ? 'eager' : 'lazy', decoding: 'async'
    });
    image.addEventListener('error', function () {
      var current = image.getAttribute('src');
      if (current !== info.path) { image.setAttribute('src', info.path); return; }
      image.replaceWith(mediaPlaceholder());
    });
    return image;
  }

  function mediaPlaceholder() {
    return ui().el('span', { className: 'mp-media-placeholder', 'aria-hidden': 'true' }, [
      ui().icon('map', 26),
      ui().el('span', {}, t('maps.card.noImage'))
    ]);
  }

  function mapMedia(meta) {
    var module = ui();
    var info = imageInfo(meta.map);
    var media = module.el('span', { className: 'mp-card-media' });
    if (info) media.appendChild(imageNode(info, mapName(meta.map), 'mp-card-image', 'card'));
    else media.appendChild(mediaPlaceholder());
    if (meta.areas.length) {
      media.appendChild(module.el('span', { className: 'mp-card-areas' }, [
        module.icon('layers', 13),
        module.el('span', {}, t('maps.card.areas', { n: n(meta.areas.length) }))
      ]));
    }
    media.appendChild(module.el('span', { className: 'mp-card-arrow', 'aria-hidden': 'true' }, module.icon('chev', 18)));
    return media;
  }

  function mapCard(meta) {
    var module = ui();
    var map = meta.map;
    var link = module.el('a', {
      className: 'mp-card', href: '#/maps/' + encodeURIComponent(map.id),
      'aria-label': t('maps.card.open', { name: mapName(map) }) + '. ' + mapStatsText(meta)
    }, [
      mapMedia(meta),
      module.el('span', { className: 'mp-card-body' }, [
        module.el('span', { className: 'mp-card-name' }, mapName(map)),
        mapStatsNodes(meta)
      ])
    ]);
    return link;
  }

  function mapStatsText(meta) {
    var stats = statsFor(meta);
    var parts = [];
    if (stats.chests) parts.push(t('maps.chests') + ' ' + n(stats.chests));
    if (stats.monsters) parts.push(t('maps.monsters') + ' ' + n(stats.monsters));
    if (stats.fish) parts.push(t('maps.fish') + ' ' + n(stats.fish));
    if (!parts.length) return t('maps.card.nothing');
    return parts.join(', ');
  }

  function mapRow(meta) {
    var module = ui();
    var info = imageInfo(meta.map);
    var media = module.el('span', { className: 'mp-row-media' });
    if (info) media.appendChild(imageNode(info, mapName(meta.map), 'mp-row-image', 'card'));
    else media.appendChild(mediaPlaceholder());
    return module.el('a', {
      className: 'mp-row', href: '#/maps/' + encodeURIComponent(meta.map.id),
      'aria-label': t('maps.card.open', { name: mapName(meta.map) }) + '. ' + mapStatsText(meta)
    }, [
      media,
      module.el('span', { className: 'mp-row-copy' }, [
        module.el('span', { className: 'mp-row-name' }, mapName(meta.map)),
        mapStatsNodes(meta, 'mp-row-stats')
      ]),
      module.el('span', { className: 'mp-row-chev', 'aria-hidden': 'true' }, module.icon('chev', 18))
    ]);
  }

  function placeRow(map, area, query) {
    var module = ui();
    var info = areaImageInfo(map, area);
    var media = module.el('span', { className: 'mp-place-media' });
    if (info) media.appendChild(imageNode(info, areaDisplayName(area), 'mp-place-image', 'card'));
    else media.appendChild(mediaPlaceholder());
    return module.el('a', {
      className: 'mp-place-row',
      href: '#/maps/' + encodeURIComponent(map.id) + '/' + encodeURIComponent(area.id)
    }, [
      media,
      module.el('span', { className: 'mp-place-copy' }, [
        module.el('span', { className: 'mp-place-name' }, highlight(areaDisplayName(area), query)),
        module.el('span', { className: 'mp-place-map' }, [module.icon('map', 12), t('maps.place.inMap', { map: mapName(map) })])
      ]),
      module.el('span', { className: 'mp-row-chev', 'aria-hidden': 'true' }, module.icon('chev', 18))
    ]);
  }

  function filterCounts(meta) {
    var counts = { all: meta.size, chests: 0, monsters: 0, fishing: 0, areas: 0 };
    meta.forEach(function (entry) {
      if (entry.chests.length) counts.chests += 1;
      if (entry.monsters.length) counts.monsters += 1;
      if (entry.fishSpecies.length) counts.fishing += 1;
      if (entry.areas.length) counts.areas += 1;
    });
    return counts;
  }

  function filterDefinitions(counts) {
    return [
      { id: null, label: t('maps.filter.all'), count: counts.all },
      { id: 'chests', label: t('maps.filter.chests'), count: counts.chests, icon: 'bag' },
      { id: 'monsters', label: t('maps.filter.monsters'), count: counts.monsters, icon: 'sword' },
      { id: 'fishing', label: t('maps.filter.fishing'), count: counts.fishing, icon: 'fish' },
      { id: 'areas', label: t('maps.filter.areas'), count: counts.areas, icon: 'layers' }
    ];
  }

  function mapPassesFilters(entry, filters) {
    if (filters.has('chests') && !entry.chests.length) return false;
    if (filters.has('monsters') && !entry.monsters.length) return false;
    if (filters.has('fishing') && !entry.fishSpecies.length) return false;
    if (filters.has('areas') && !entry.areas.length) return false;
    return true;
  }

  function compareNames(a, b) {
    return mapName(a).localeCompare(mapName(b), GUIDE.i18n.getLocale());
  }

  function sortedMaps(maps, sort, meta) {
    if (sort === 'name') return maps.slice().sort(compareNames);
    if (sort === 'chests') {
      return maps.slice().sort(function (a, b) {
        var diff = (meta.get(String(b.id)).chests.length || 0) - (meta.get(String(a.id)).chests.length || 0);
        return diff || compareNames(a, b);
      });
    }
    return GUIDE.mapsLogic.sortMaps(maps.slice(), 'id');
  }

  function searchField(placeholder, onInput, className) {
    var module = ui();
    var input = module.el('input', {
      type: 'search', className: 'mp-search-input ' + (className || ''),
      placeholder: placeholder, 'aria-label': t('maps.search'), onInput: onInput
    });
    return module.el('label', { className: 'mp-search' }, [
      module.icon('search', 18), input,
      module.el('button', {
        type: 'button', className: 'mp-search-clear', 'aria-label': t('maps.clear'),
        onClick: function () { input.value = ''; onInput(); input.focus(); }
      }, module.icon('x', 15))
    ]);
  }

  function sortControl(value, onChange, className) {
    return ui().combobox({
      className: 'mp-sort ' + (className || ''),
      label: t('maps.sort'),
      icon: 'sliders',
      value: value,
      highlight: false,
      searchPlaceholder: t('maps.sort'),
      searchLabel: t('maps.sort'),
      emptyTitle: t('maps.sort'),
      options: [
        { value: 'story', label: t('maps.sort.story') },
        { value: 'name', label: t('maps.sort.name') },
        { value: 'chests', label: t('maps.sort.chests') }
      ],
      onChange: onChange
    });
  }

  function filterSheet(options) {
    var module = ui();
    var draft = new Set(options.filters);
    var draftSort = options.sort;
    var counts = options.counts;
    var checks = new Map();
    var content = module.el('div', { className: 'mp-filter-sheet' });
    content.appendChild(module.el('p', { className: 'mp-sheet-lede' }, t('maps.filters.lede')));
    var group = module.el('div', { className: 'mp-check-list', role: 'group', 'aria-label': t('maps.filters.lede') });
    ['chests', 'monsters', 'fishing', 'areas'].forEach(function (id) {
      var input = module.el('input', { type: 'checkbox', checked: draft.has(id) });
      var label = module.el('label', { className: 'mp-check' }, [
        input,
        module.el('span', { className: 'mp-check-mark', 'aria-hidden': 'true' }, module.icon('check', 15)),
        module.el('span', { className: 'mp-check-copy' }, module.el('strong', {}, t('maps.filter.' + id))),
        module.el('span', { className: 'mp-check-count' }, t('maps.filter.mapCount', { n: n(counts[id]) }))
      ]);
      input.addEventListener('change', function () {
        if (input.checked) draft.add(id); else draft.delete(id);
        update();
      });
      checks.set(id, input);
      group.appendChild(label);
    });
    content.appendChild(group);
    content.appendChild(module.el('h3', { className: 'mp-sheet-label' }, t('maps.sort')));
    var seg = module.segmented({
      className: 'mp-sort-sheet',
      label: t('maps.sort'),
      value: draftSort,
      options: [
        { value: 'story', label: t('maps.sort.story') },
        { value: 'name', label: t('maps.sort.name') },
        { value: 'chests', label: t('maps.sort.chests') }
      ],
      onChange: function (value) { draftSort = value; update(); }
    });
    content.appendChild(seg);
    var cta = module.el('button', { type: 'button', className: 'mp-cta' });
    content.appendChild(cta);
    var reset = module.el('button', { type: 'button', className: 'sheet-action', onClick: function () {
      draft.clear();
      draftSort = 'story';
      checks.forEach(function (input) { input.checked = false; });
      seg.setValue('story');
      update();
    } }, t('maps.filters.reset'));

    function draftCount() {
      var total = 0;
      options.meta.forEach(function (entry) { if (mapPassesFilters(entry, draft)) total += 1; });
      return total;
    }
    function update() {
      var total = draftCount();
      cta.textContent = t('maps.filters.showN', { n: n(total) });
    }
    update();
    cta.addEventListener('click', function () {
      options.filters.clear();
      draft.forEach(function (id) { options.filters.add(id); });
      options.setSort(draftSort);
      if (handle) handle.close();
    });
    var handle = module.sheet({
      title: t('maps.filters'), content: content, action: reset, panelClass: 'mp-filter-sheet-panel'
    });
  }


  function list(context) {
    var module = ui();
    var store = context.store;
    var maps = store.mapIndexes.maps.slice();
    var node = module.el('div', { className: 'mp-page' + (isMobile() ? ' mp-mobile' : '') });
    if (!maps.length) {
      node.appendChild(module.el('h1', { className: 'mp-title' }, t('maps.title')));
      node.appendChild(module.emptyState('notFound', t('maps.empty.noData')));
      return { node: node, title: t('maps.title') };
    }
    var meta = buildMeta(store);
    var mobile = isMobile();
    var counts = filterCounts(meta);
    var defs = filterDefinitions(counts);
    var state = { query: '', filters: new Set(), sort: 'story', view: 'grid' };
    var results = module.el('div', { className: 'mp-results' });
    var filterHost = module.el('div', { className: 'mp-chips', role: 'group', 'aria-label': t('maps.filter.label') });
    var filterButtons = new Map();
    var filterBadge = module.el('span', { className: 'mp-filter-count' });
    var countLabel = module.el('p', { className: 'mp-result-count' });
    var sortHost = module.el('div', { className: 'mp-sort-host' });
    var searchInput = null;

    var head = module.el('header', { className: 'mp-head' }, mobile ? [
      module.el('h1', { className: 'mp-title' }, t('maps.title')),
      module.el('p', { className: 'mp-lede' }, t('maps.subtitle'))
    ] : [
      module.el('div', { className: 'mp-head-copy' }, [
        module.el('p', { className: 'mp-eyebrow' }, t('maps.eyebrow')),
        module.el('h1', { className: 'mp-title' }, t('maps.title')),
        module.el('p', { className: 'mp-lede' }, t('maps.subtitle'))
      ]),
      module.el('div', { className: 'mp-summary' }, [
        module.el('div', { className: 'mp-summary-item' }, [module.el('strong', {}, n(maps.length)), module.el('span', {}, t('maps.stats.maps'))]),
        module.el('div', { className: 'mp-summary-item' }, [module.el('strong', {}, n(Array.from(meta.values()).reduce(function (sum, entry) { return sum + entry.areas.length; }, 0))), module.el('span', {}, t('maps.stats.areas'))]),
        module.el('div', { className: 'mp-summary-item' }, [module.el('strong', {}, n(Array.from(meta.values()).reduce(function (sum, entry) { return sum + entry.chests.length; }, 0))), module.el('span', {}, t('maps.stats.chests'))])
      ])
    ]);
    node.appendChild(head);

    var search = searchField(mobile ? t('maps.search.mobile') : t('maps.search.placeholder'), function () {
      state.query = searchInput ? searchInput.value : '';
      render();
    });
    searchInput = search.querySelector('input');
    searchInput.value = state.query;
    var searchRow = module.el('div', { className: 'mp-search-row' }, [search]);
    if (mobile) {
      var filterButton = module.el('button', {
        type: 'button', className: 'mp-filter-button', 'aria-haspopup': 'dialog',
        onClick: function () {
          filterSheet({
            filters: state.filters, sort: state.sort, counts: counts, meta: meta,
            setSort: function (value) { state.sort = value; syncSort(); render(); }
          });
        }
      }, [module.icon('sliders', 17), module.el('span', {}, t('maps.filters')), filterBadge]);
      searchRow.appendChild(filterButton);
      node.appendChild(searchRow);
    }

    defs.forEach(function (def) {
      var button = module.el('button', {
        type: 'button', className: 'mp-chip' + (def.icon ? '' : ' mp-chip-all'),
        'aria-pressed': String(def.id === null ? !state.filters.size : state.filters.has(def.id)),
        onClick: function () {
          if (def.id === null) state.filters.clear();
          else if (state.filters.has(def.id)) state.filters.delete(def.id);
          else state.filters.add(def.id);
          syncChips();
          render();
        }
      }, [
        def.icon ? module.icon(def.icon, 14) : null,
        module.el('span', {}, def.label),
        module.el('span', { className: 'mp-chip-count' }, n(def.count))
      ]);
      filterButtons.set(def.id === null ? 'all' : def.id, button);
      filterHost.appendChild(button);
    });
    node.appendChild(filterHost);

    if (mobile) {
      var tools = module.el('div', { className: 'mp-mobile-tools' }, [
        countLabel,
        sortHost
      ]);
      node.appendChild(tools);
    } else {
      var view = module.segmented({
        className: 'mp-view',
        label: t('maps.view.label'),
        value: state.view,
        options: [
          { value: 'grid', label: t('maps.view.grid'), icon: 'grid', iconSize: 14 },
          { value: 'list', label: t('maps.view.list'), icon: 'list', iconSize: 14 }
        ],
        onChange: function (value) { state.view = value; render(); }
      });
      var toolbar = module.el('div', { className: 'mp-toolbar' }, [
        module.el('div', { className: 'mp-toolbar-chips' }, filterHost),
        module.el('div', { className: 'mp-toolbar-end' }, [view, sortHost])
      ]);
      node.appendChild(module.el('div', { className: 'mp-filterbar' }, [searchRow, toolbar]));
    }
    node.appendChild(results);

    function syncChips() {
      filterButtons.forEach(function (button, id) {
        var active = id === 'all' ? !state.filters.size : state.filters.has(id);
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      filterBadge.textContent = String(state.filters.size);
      filterBadge.hidden = !state.filters.size;
      if (mobile) countLabel.textContent = GUIDE.i18n.plural('maps.count', filteredMaps().length, { count: n(filteredMaps().length) });
    }

    function syncSort() {
      sortHost.replaceChildren(sortControl(state.sort, function (value) { state.sort = value; render(); }));
    }

    function filteredMaps() {
      var filtered = [];
      maps.forEach(function (map) {
        var entry = meta.get(String(map.id));
        if (entry && mapPassesFilters(entry, state.filters)) filtered.push(map);
      });
      return sortedMaps(filtered, state.sort, meta);
    }

    function matchesMap(map, query) {
      var folded = query.toLocaleLowerCase();
      return mapName(map).toLocaleLowerCase().indexOf(folded) !== -1 || String(map.id).toLocaleLowerCase().indexOf(folded) !== -1;
    }

    function matchingPlaces(filtered, query) {
      var folded = query.toLocaleLowerCase();
      var places = [];
      filtered.forEach(function (map) {
        childAreas(map).forEach(function (area) {
          var name = areaDisplayName(area);
          if (name.toLocaleLowerCase().indexOf(folded) !== -1 || String(area.id).toLocaleLowerCase().indexOf(folded) !== -1 || areaLabel(area).toLocaleLowerCase().indexOf(folded) !== -1) {
            places.push({ map: map, area: area });
          }
        });
      });
      return places;
    }

    function groupLabel(text, total, className) {
      return module.el('div', { className: 'mp-group-label ' + (className || '') }, [
        module.el('span', {}, text),
        module.el('span', { className: 'mp-group-count' }, n(total))
      ]);
    }

    function render() {
      var filtered = filteredMaps();
      var query = state.query.trim();
      var mapResults = filtered;
      var places = [];
      if (query) {
        mapResults = filtered.filter(function (map) { return matchesMap(map, query); });
        places = matchingPlaces(filtered, query);
      }
      syncChips();
      syncSort();
      if (mobile) countLabel.textContent = GUIDE.i18n.plural('maps.count', mapResults.length, { count: n(mapResults.length) });
      results.replaceChildren();
      if (!query && !mapResults.length) {
        var clear = module.el('button', { type: 'button', className: 'mp-empty-clear', onClick: function () {
          state.filters.clear(); render();
        } }, t('maps.clear'));
        results.appendChild(module.el('div', { className: 'mp-empty' }, [
          module.icon('map', 30),
          module.el('strong', {}, t('maps.empty.noMatch')),
          clear
        ]));
        return;
      }
      if (query && !mapResults.length && !places.length) {
        var clearSearch = module.el('button', { type: 'button', className: 'mp-empty-clear', onClick: function () {
          state.query = ''; if (searchInput) searchInput.value = ''; render(); if (searchInput) searchInput.focus();
        } }, t('maps.clear'));
        results.appendChild(module.el('div', { className: 'mp-empty' }, [
          module.icon('moon', 30),
          module.el('strong', {}, t('maps.empty.noMatch')),
          clearSearch
        ]));
        return;
      }
      if (!mapResults.length && !places.length) {
        results.appendChild(module.el('div', { className: 'mp-empty' }, [module.icon('map', 30), module.el('strong', {}, t('maps.empty.noMatch'))]));
        return;
      }
      if (query && !mapResults.length && places.length) {
        results.appendChild(module.el('p', { className: 'mp-no-map' }, GUIDE.i18n.plural('maps.noMapNamed', places.length, { query: query, n: n(places.length) })));
      }
      var mapsSection = module.el('section', { className: 'mp-group' });
      if (query) mapsSection.appendChild(groupLabel(t('maps.group.maps'), mapResults.length));
      if (mapResults.length) {
        if (mobile || state.view === 'grid') {
          mapsSection.appendChild(module.el('div', { className: 'mp-grid' }, mapResults.map(function (map) { return mapCard(meta.get(String(map.id))); })));
        } else {
          mapsSection.appendChild(module.el('div', { className: 'mp-list' }, mapResults.map(function (map) { return mapRow(meta.get(String(map.id))); })));
        }
      }
      var placesSection = null;
      if (query && places.length) {
        placesSection = module.el('section', { className: 'mp-group mp-places-group' }, [
          groupLabel(t('maps.group.places'), places.length),
          module.el('div', { className: 'mp-place-list' }, places.map(function (entry) {
            return placeRow(entry.map, entry.area, query);
          }))
        ]);
      }
      if (query && mobile && placesSection) results.appendChild(placesSection);
      if (mapResults.length) results.appendChild(mapsSection);
      if (query && !mobile && placesSection) results.appendChild(placesSection);
    }

    syncSort();
    render();
    return { node: node, title: t('maps.title') };
  }

  function dataNotesSection(map, store, areaId) {
    var module = ui();
    var notes = [];
    (map.warnings || []).forEach(function (warning) { notes.push(t('maps.dataNotes.mapWarning', { warning: String(warning) })); });
    (store.mapIndexes.unmatchedPlaces || []).forEach(function (room) { notes.push(t('maps.dataNotes.unmatchedPlace', { room: room })); });
    (store.chestIndexes.unmatchedRooms || []).forEach(function (room) { notes.push(t('maps.dataNotes.unmatchedChestRoom', { room: room })); });
    var chests = mapChestsForArea(store.chestIndexes.chestsByMap.get(String(map.id)) || [], areaId);
    chests.forEach(function (chest) {
      if (!chest.position || typeof chest.position.x !== 'number' || typeof chest.position.y !== 'number') {
        notes.push(t('maps.dataNotes.chestWithoutPosition', { key: chestEntryKey(chest) }));
      }
    });
    if (store.data.chests && store.data.chests.status === 'partial') notes.push(t('maps.dataNotes.chestsPartial'));
    var content = notes.length
      ? module.el('ul', { className: 'md-note-list' }, notes.map(function (note) { return module.el('li', {}, note); }))
      : module.el('p', {}, t('maps.dataNotes.none'));
    return module.el('details', { className: 'md-notes' }, [module.el('summary', {}, t('maps.dataNotes')), content]);
  }

  function detail(map, context, areaId) {
    var module = ui();
    var store = context.store;
    var mobile = isMobile();
    if (!map) return notFound();
    var selection = areaSelection(map, areaId);
    if (!selection.valid) return notFound();
    var selectedArea = selection.area;
    var meta = buildMeta(store).get(String(map.id));
    if (!meta) return notFound();
    var data = currentMeta(meta, selectedArea);
    var allChests = data.chests;
    var numbers = chestNumberMap(allChests);
    var info = areaImageInfo(map, selectedArea);
    var title = detailTitle(map, selectedArea);
    var state = {
      tab: 'chests', selectedChestKey: null, openChestKey: null,
      monsterScope: selectedArea ? 'area' : 'map', fishExpanded: false, galleryExpanded: false,
      overlayEnabled: overlayEnabled()
    };
    var interaction = {
      viewer: null, cards: new Map(), visibleChests: allChests, selectedKey: null, overlayToggle: null,
      highlightCard: function (key, active) {
        var card = this.cards.get(key);
        if (card && card.root) card.root.classList.toggle('is-highlighted', !!active);
      },
      highlightPin: function (key, active) {
        if (this.viewer) this.viewer.highlightMarker(key, active);
      },
      setMarkers: function (chests) {
        if (!this.viewer) return;
        this.visibleChests = chests;
        this.viewer.setMarkers(this.markerList(chests));
        if (state.selectedChestKey !== null) this.viewer.setSelectedMarker(state.selectedChestKey);
      },
      markerList: function (chests) {
        var roomSize = overlayRoomSize(map, allChests);
        if (!info || !roomSize || !GUIDE.chestsLogic.canOverlay(info, roomSize)) return [];
        return (chests || []).map(function (chest) {
          var position = GUIDE.chestsLogic.markerPosition(chest, roomSize);
          if (!position) return null;
          var number = numbers.get(chestEntryKey(chest)) || chestNumber(chest, allChests);
          return {
            key: chestEntryKey(chest), number: number, leftPct: position.leftPct, topPct: position.topPct,
            locked: chestUnlockType(chest) === 'enemies', label: pinLabel(chest, number)
          };
        }).filter(Boolean);
      },
      setSelected: function (key) {
        state.selectedChestKey = key;
        this.selectedKey = key;
        if (this.viewer) this.viewer.setSelectedMarker(key);
        this.applyCards();
      },
      applyCards: function () {
        var self = this;
        this.cards.forEach(function (card, cardKey) {
          var selected = state.selectedChestKey !== null && String(cardKey) === String(state.selectedChestKey);
          var open = state.openChestKey !== null && String(cardKey) === String(state.openChestKey);
          card.root.classList.toggle('is-selected', selected);
          card.root.classList.toggle('is-open', open && !mobile);
          card.head.setAttribute('aria-expanded', String(open && !mobile));
          if (card.panel) card.panel.hidden = !(open && !mobile);
          if (card.chevron) card.chevron.classList.toggle('is-open', open && !mobile);
        });
      },
      openChest: function (key, fromPin) {
        this.setSelected(key);
        state.openChestKey = key;
        this.applyCards();
        if (mobile) {
          var chest = allChests.find(function (entry) { return chestEntryKey(entry) === String(key); });
          if (chest) openChestSheet(chest, numbers.get(String(key)) || chestNumber(chest, allChests));
          return;
        }
        if (this.viewer && fromPin) this.viewer.panToMarker(key);
        var card = this.cards.get(key);
        if (card) revealTarget(card.root, 'md-pulse');
      }
    };

    var node = module.el('article', { className: 'md-page' + (mobile ? ' md-mobile' : '') });
    if (mobile) node.appendChild(mobileTopBar(title));
    else node.appendChild(module.el('a', { className: 'md-back', href: '#/maps', 'aria-label': t('maps.back') }, [module.icon('chev', 17), module.el('span', {}, t('nav.maps'))]));

    var headerStats = module.el('div', { className: 'md-header-stats' }, [
      statBlock('bag', data.chests.length, t('maps.chests'), 'is-chest'),
      statBlock('sword', data.monsters.length, t('maps.monsters'), 'is-monster'),
      statBlock('fish', data.fishSpecies.length, t('maps.fish'), 'is-fish')
    ]);
    var header = module.el('header', { className: 'md-header' }, [
      module.el('div', { className: 'md-header-copy' }, [
        module.el('p', { className: 'md-eyebrow' }, selectedArea ? t('maps.detail.areaEyebrow', { map: mapName(map) }) : (map.group ? t('maps.detail.mainPlusAreas', { n: n(childAreas(map).length) }) : t('maps.detail.single'))),
        module.el('h1', { className: 'md-title' }, mapName(map)),
        headerStats
      ])
    ]);
    node.appendChild(header);

    if (!mobile && map.group && childAreas(map).length) {
      node.appendChild(areaSwitcher(map, selectedArea, mobile, meta));
    }
    if (mobile) {
      var areaButton = null;
      if (map.group && childAreas(map).length) {
        areaButton = module.el('button', {
          type: 'button', className: 'md-area-button', 'aria-haspopup': 'dialog',
          onClick: function () { openAreaSheet(map, selectedArea, meta); }
        }, [
          module.icon('layers', 17),
          module.el('span', { className: 'md-area-button-copy' }, [
            module.el('strong', {}, selectedArea ? areaDisplayName(selectedArea) : t('maps.area.main')),
            module.el('small', {}, t('maps.area.toChoose', { n: n(childAreas(map).length + 1) }))
          ]),
          module.icon('chevDown', 16)
        ]);
        node.appendChild(module.el('div', { className: 'md-mobile-area-row' }, areaButton));
      }
    }

    var viewerPanel = createViewer(map, selectedArea, info, data, allChests, numbers, state, interaction, mobile);
    var panel = tabsPanel(map, store, selectedArea, data, meta, allChests, numbers, state, interaction, mobile);
    if (mobile) {
      node.appendChild(viewerPanel.node);
      node.appendChild(panel.node);
    } else {
      node.appendChild(module.el('div', { className: 'md-grid' }, [viewerPanel.node, panel.node]));
    }

    if (!mobile && meta.areas.length) node.appendChild(areasGallery(map, store, meta, selectedArea, state));
    node.appendChild(dataNotesSection(map, store, selectedArea ? selectedArea.id : null));
    interaction.applyCards();
    revealPending(interaction);
    return { node: node, title: title };
  }

  function notFound() {
    var module = ui();
    return {
      node: module.el('div', { className: 'md-page md-notfound' }, [
        module.el('a', { className: 'md-back', href: '#/maps', 'aria-label': t('maps.back') }, [module.icon('chev', 17), module.el('span', {}, t('nav.maps'))]),
        module.el('h1', { className: 'md-title' }, t('maps.notFound')),
        module.emptyState('notFound', t('maps.notFound')),
        module.link('#/maps', t('maps.back'), 'back-link')
      ]),
      title: t('maps.notFound')
    };
  }

  function mobileTopBar(title) {
    var module = ui();
    var share = null;
    if (root.navigator && typeof root.navigator.share === 'function') {
      share = module.el('button', {
        type: 'button', className: 'md-top-action', 'aria-label': t('maps.share'),
        onClick: function () {
          root.navigator.share({ title: title, url: root.location.href }).catch(function () { /* Sharing may be cancelled. */ });
        }
      }, module.icon('share', 19));
    }
    return module.el('div', { className: 'md-topbar' }, [
      module.el('a', { className: 'md-top-action md-top-back', href: '#/maps', 'aria-label': t('maps.back') }, module.icon('chev', 20)),
      module.el('span', { className: 'md-topbar-title' }, t('maps.title')),
      share || module.el('span', { className: 'md-top-action md-top-action-empty', 'aria-hidden': 'true' })
    ]);
  }

  function areaSwitcher(map, selectedArea, mobile, meta) {
    var module = ui();
    var choices = [{ area: null, label: t('maps.area.main') }].concat(childAreas(map).map(function (area) {
      return { area: area, label: areaDisplayName(area) };
    }));
    var row = module.el('div', { className: 'md-area-row' });
    if (choices.length <= 6) {
      var tabs = [];
      var tablist = module.el('div', { className: 'md-area-tabs', role: 'tablist', 'aria-label': t('maps.area.label') });
      choices.forEach(function (choice, index) {
        var selected = choice.area ? selectedArea && String(choice.area.id) === String(selectedArea.id) : !selectedArea;
        var tab = module.el('button', {
          type: 'button', className: 'md-area-tab', role: 'tab', 'aria-selected': String(!!selected),
          tabindex: selected ? '0' : '-1', onClick: function () { selectArea(map, choice.area); }
        }, choice.label);
        tab.addEventListener('keydown', function (event) {
          var next = null;
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
          else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = tabs.length - 1;
          if (next === null) return;
          event.preventDefault();
          tabs[next].focus();
          tabs[next].click();
        });
        tabs.push(tab);
        tablist.appendChild(tab);
      });
      row.appendChild(tablist);
    } else {
      var combo = module.combobox({
        className: 'md-area-combo',
        label: t('maps.area.choose'),
        icon: 'layers',
        value: selectedArea ? selectedArea.id : 'main',
        options: choices.map(function (choice) {
          var entry = choice.area && meta ? meta.areaById.get(String(choice.area.id)) : null;
          return {
            value: choice.area ? choice.area.id : 'main',
            label: choice.label,
            meta: choice.area ? t('maps.area.areaMeta', {
              chests: n(entry ? entry.chests.length : 0),
              monsters: n(entry ? entry.monsterEntries.length : 0)
            }) : t('maps.area.mainMeta')
          };
        }),
        optionIcon: function (option) { return option.value === 'main' ? 'layers' : 'pin'; },
        searchPlaceholder: t('maps.area.search'),
        searchLabel: t('maps.area.choose'),
        emptyTitle: t('maps.area.empty'),
        onChange: function (value) {
          if (value === 'main') selectArea(map, null);
          else { var area = findArea(map, value); if (area) selectArea(map, area); }
        }
      });
      row.appendChild(combo);
    }
    if (!mobile && selectedArea) row.appendChild(module.el('small', { className: 'md-area-note' }, t('maps.detail.areaNote')));
    return module.el('div', { className: 'md-area-row-wrap' }, row);
  }

  function createViewer(map, selectedArea, info, data, allChests, numbers, state, interaction, mobile) {
    var module = ui();
    var wrap = module.el('div', { className: 'md-viewer-wrap' });
    if (!info) {
      wrap.appendChild(module.el('div', { className: 'md-viewer md-viewer-empty' }, [
        module.icon('map', 34), module.el('strong', {}, t('maps.card.noImage')), module.el('span', {}, t('maps.image.missing'))
      ]));
      return { node: wrap };
    }
    var aspect = info.width && info.height ? info.width / info.height : 1.5;
    var viewer = module.el('div', { className: 'md-viewer' });
    viewer.style.aspectRatio = String(aspect);
    wrap.appendChild(viewer);
    var hasMarkers = data.chests.length > 0 && GUIDE.chestsLogic.canOverlay(info, overlayRoomSize(map, allChests));
    var controller = GUIDE.mapViewer.create({
      container: viewer,
      image: info.previewPath,
      fallbackImage: info.path,
      width: info.width || 0,
      height: info.height || 0,
      alt: info.alt,
      ariaLabel: t('maps.viewer.panArea'),
      markers: interaction.markerList(allChests),
      wheelZoom: 'modifier',
      onMarkerClick: function (key) { interaction.openChest(key, true); },
      onMarkerHover: function (key, active) { interaction.highlightCard(key, active); },
      onImageError: function () {
        viewer.replaceChildren(module.el('div', { className: 'md-viewer-empty' }, [
          module.icon('map', 34), module.el('strong', {}, t('maps.card.noImage')), module.el('span', {}, t('maps.image.missing'))
        ]));
      }
    });
    interaction.viewer = controller;
    controller.setMarkersVisible(state.overlayEnabled);
    if (state.selectedChestKey !== null) controller.setSelectedMarker(state.selectedChestKey);

    if (!mobile) {
      var legend = module.el('div', { className: 'md-legend' });
      if (hasMarkers) {
        var toggle = module.el('button', {
          type: 'button', className: 'md-legend-chip', 'aria-pressed': String(state.overlayEnabled),
          onClick: function () {
            state.overlayEnabled = !state.overlayEnabled;
            toggle.setAttribute('aria-pressed', String(state.overlayEnabled));
            controller.setMarkersVisible(state.overlayEnabled);
            saveStorageValue(CHEST_OVERLAY_KEY, String(state.overlayEnabled));
          }
        }, [module.el('span', { className: 'md-legend-dot' }), module.el('span', {}, t('maps.legend.chest'))]);
        interaction.overlayToggle = toggle;
        legend.appendChild(toggle);
        legend.appendChild(module.el('span', { className: 'md-legend-chip is-static' }, [module.el('span', { className: 'md-legend-dot is-lock' }), module.el('span', {}, t('maps.legend.enemyLock'))]));
      } else if (data.chests.length) {
        legend.appendChild(module.el('span', { className: 'md-legend-chip is-muted' }, t('maps.legend.noPositions')));
      }
      if (legend.childNodes.length) viewer.appendChild(legend);
      var controls = module.el('div', { className: 'md-zoom', 'aria-label': t('maps.viewer.controls') }, [
        module.el('button', { type: 'button', className: 'md-zoom-button', 'aria-label': t('maps.viewer.zoomIn'), onClick: function () { controller.zoomIn(); } }, '+'),
        module.el('button', { type: 'button', className: 'md-zoom-button', 'aria-label': t('maps.viewer.zoomOut'), onClick: function () { controller.zoomOut(); } }, '−'),
        module.el('button', { type: 'button', className: 'md-zoom-button', 'aria-label': t('maps.viewer.fit'), onClick: function () { controller.fit(); } }, module.icon('target', 16))
      ]);
      viewer.appendChild(controls);
      var full = module.el('button', {
        type: 'button', className: 'md-fullscreen',
        'aria-label': t('maps.viewer.title', { name: info.alt || mapName(map) }),
        onClick: function () { openFullscreen(map, selectedArea, info, allChests, numbers, state, interaction, controller); }
      }, [module.icon('expand', 15), module.el('span', {}, t('maps.viewer.fullscreen'))]);
      viewer.appendChild(full);
      viewer.appendChild(module.el('span', { className: 'md-viewer-caption' }, t('maps.image.caption', { name: selectedArea ? areaDisplayName(selectedArea) : mapName(map), width: n(info.width || 0), height: n(info.height || 0) })));
      wrap.appendChild(module.el('p', { className: 'md-viewer-hint' }, [module.icon('target', 14), module.el('span', {}, t('maps.viewer.hint'))]));
    } else {
      var mobileControls = module.el('div', { className: 'md-zoom md-zoom-mobile' }, [
        module.el('button', { type: 'button', className: 'md-zoom-button', 'aria-label': t('maps.viewer.zoomIn'), onClick: function () { controller.zoomIn(); } }, '+'),
        module.el('button', { type: 'button', className: 'md-zoom-button', 'aria-label': t('maps.viewer.zoomOut'), onClick: function () { controller.zoomOut(); } }, '−'),
        module.el('button', { type: 'button', className: 'md-zoom-button', 'aria-label': t('maps.viewer.fullscreen'), onClick: function () {
          openFullscreen(map, selectedArea, info, allChests, numbers, state, interaction, controller);
        } }, module.icon('expand', 17))
      ]);
      viewer.appendChild(mobileControls);
    }
    return { node: wrap };
  }

  function openFullscreen(map, selectedArea, info, allChests, numbers, state, interaction, inlineController) {
    var module = ui();
    var overlayEnabled = state.overlayEnabled;
    var fullscreen = null;
    var markers = allChests.map(function (chest) {
      var roomSize = overlayRoomSize(map, allChests);
      var position = roomSize ? GUIDE.chestsLogic.markerPosition(chest, roomSize) : null;
      if (!position) return null;
      var number = numbers.get(chestEntryKey(chest)) || chestNumber(chest, allChests);
      return {
        key: chestEntryKey(chest), number: number, leftPct: position.leftPct, topPct: position.topPct,
        locked: chestUnlockType(chest) === 'enemies', label: pinLabel(chest, number)
      };
    }).filter(Boolean);
    fullscreen = GUIDE.mapViewer.open({
      title: selectedArea ? areaDisplayName(selectedArea) : mapName(map),
      subtitle: selectedArea ? mapName(map) : '',
      image: info.path,
      width: info.width,
      height: info.height,
      alt: info.alt,
      ariaLabel: t('maps.viewer.panArea'),
      markers: markers,
      selectedKey: state.selectedChestKey,
      overlayEnabled: overlayEnabled,
      onToggleOverlay: function (enabled) {
        state.overlayEnabled = enabled;
        saveStorageValue(CHEST_OVERLAY_KEY, String(enabled));
        if (inlineController) inlineController.setMarkersVisible(enabled);
        if (interaction.overlayToggle) interaction.overlayToggle.setAttribute('aria-pressed', String(enabled));
      },
      onMarkerSelect: function (key) {
        if (fullscreen) fullscreen.close();
        interaction.openChest(key, false);
      }
    });
    return fullscreen;
  }

  function openChestSheet(chest, number) {
    var module = ui();
    var content = module.el('div', { className: 'md-chest-sheet' }, chestDetailContent(chest, number));
    module.sheet({ title: chestTitle(chest), content: content, panelClass: 'md-chest-sheet-panel' });
  }

  function tabsPanel(map, store, selectedArea, data, meta, allChests, numbers, state, interaction, mobile) {
    var module = ui();
    var tabs = [
      { id: 'chests', label: t('maps.chests'), count: data.chests.length },
      { id: 'monsters', label: t('maps.monsters'), count: data.monsters.length },
      { id: 'fish', label: t('maps.fish'), count: data.fishSpecies.length }
    ];
    var gatherEntries = GUIDE.mapsLogic.filterByArea(store.mapIndexes.gatherablesByMap.get(String(map.id)) || [], selectedArea ? selectedArea.id : null);
    if (gatherEntries.length) tabs.push({ id: 'gatherables', label: t('maps.gather'), count: gatherEntries.length });
    var tablist = module.el('div', { className: 'md-tabs', role: 'tablist', 'aria-label': t('maps.detail.tabs') });
    var tabButtons = [];
    var panels = {};
    var host = module.el('div', { className: 'md-tab-panels' });
    var root = module.el('div', { className: 'md-panel' + (mobile ? ' md-panel-mobile' : '') }, [tablist, host]);

    function activeTab() {
      if (!panels[state.tab]) state.tab = tabs[0].id;
      return state.tab;
    }
    function selectTab(id, focus) {
      state.tab = id;
      tabButtons.forEach(function (button) {
        var selected = button.__tabId === id;
        button.setAttribute('aria-selected', String(selected));
        button.setAttribute('tabindex', selected ? '0' : '-1');
        button.classList.toggle('is-active', selected);
        if (selected && focus) button.focus();
      });
      Object.keys(panels).forEach(function (panelId) { panels[panelId].hidden = panelId !== id; });
    }

    tabs.forEach(function (tab, index) {
      var button = module.el('button', {
        type: 'button', className: 'md-tab', role: 'tab', 'aria-selected': 'false', tabindex: '-1',
        'aria-controls': 'md-tab-' + tab.id,
        onClick: function () { selectTab(tab.id, false); }
      }, [module.el('span', {}, tab.label), module.el('span', { className: 'md-tab-count' }, n(tab.count))]);
      button.__tabId = tab.id;
      button.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        selectTab(tabs[next].id, true);
      });
      tabButtons.push(button);
      tablist.appendChild(button);
    });

    var chestPanel = chestTab(map, store, selectedArea, data, allChests, numbers, state, interaction, mobile);
    panels.chests = module.el('div', { id: 'md-tab-chests', className: 'md-tab-panel', role: 'tabpanel' }, chestPanel.node);
    host.appendChild(panels.chests);
    var monsterPanel = monsterTab(map, store, selectedArea, data, meta, state, mobile);
    panels.monsters = module.el('div', { id: 'md-tab-monsters', className: 'md-tab-panel', role: 'tabpanel', hidden: true }, monsterPanel.node);
    host.appendChild(panels.monsters);
    var fishPanel = fishTab(map, store, selectedArea, data, state, mobile);
    panels.fish = module.el('div', { id: 'md-tab-fish', className: 'md-tab-panel', role: 'tabpanel', hidden: true }, fishPanel.node);
    host.appendChild(panels.fish);
    if (gatherEntries.length) {
      panels.gatherables = module.el('div', { id: 'md-tab-gatherables', className: 'md-tab-panel', role: 'tabpanel', hidden: true }, gatherTab(map, store, selectedArea, gatherEntries));
      host.appendChild(panels.gatherables);
    }
    selectTab(activeTab(), false);
    return { node: root };
  }

  function chestTab(map, store, selectedArea, data, allChests, numbers, state, interaction, mobile) {
    var module = ui();
    var root = module.el('div', { className: 'md-chests' });
    var dataset = store.data.chests;
    if (!dataset || dataset.malformed || dataset.status === 'not_found') {
      interaction.setMarkers([]);
      root.appendChild(module.emptyState('notFound', t('maps.chests.unavailable')));
      return { node: root };
    }
    var base = data.chests;
    var filterState = { typeId: null, unlock: null, search: '' };
    var listHost = module.el('div', { className: 'md-chest-list' });
    if (data.chests.length > 5) {
      root.appendChild(chestFilters(store, base, filterState, draw));
    }
    root.appendChild(listHost);
    if (selectedArea && allChests.length > base.length) {
      root.appendChild(module.el('a', { className: 'md-show-all', href: '#/maps/' + encodeURIComponent(map.id) }, t('maps.chest.showAll', { n: n(allChests.length) })));
    }
    root.appendChild(module.el('p', { className: 'md-marker-note' }, t('maps.chests.mapMarkerNote')));

    function draw() {
      var filtered = GUIDE.chestsLogic.filterChests(base, { typeId: filterState.typeId, onlyUnlockType: filterState.unlock, search: filterState.search });
      if (state.selectedChestKey !== null && !filtered.some(function (chest) { return chestEntryKey(chest) === String(state.selectedChestKey); })) {
        state.selectedChestKey = null;
      }
      interaction.cards.clear();
      interaction.setMarkers(filtered);
      if (!filtered.length) {
        listHost.replaceChildren(module.emptyState(base.length ? 'noResults' : 'notFound', base.length ? t('empty.noResults') : (selectedArea ? t('maps.chests.emptyArea') : t('maps.chests.empty'))));
        return;
      }
      var list = module.el('div', { className: 'md-chest-cards', role: 'list' });
      filtered.forEach(function (chest) {
        list.appendChild(chestCard(map, store, chest, numbers.get(chestEntryKey(chest)) || chestNumber(chest, allChests), selectedArea, state, interaction, mobile));
      });
      listHost.replaceChildren(list);
      interaction.applyCards();
    }
    draw();
    return { node: root };
  }

  function chestFilters(store, chests, filterState, onChange) {
    var module = ui();
    var form = module.el('form', { className: 'md-chest-filters', role: 'search', onSubmit: function (event) { event.preventDefault(); } });
    var typeCounts = new Map();
    chests.forEach(function (chest) { typeCounts.set(String(chest.type), (typeCounts.get(String(chest.type)) || 0) + 1); });
    if (typeCounts.size > 1) {
      var types = module.el('div', { className: 'md-type-chips', role: 'group', 'aria-label': t('maps.chests.filter.type') });
      var buttons = [];
      function addType(id, name, count) {
        var button = module.el('button', {
          type: 'button', className: 'md-type-chip', 'aria-pressed': String(filterState.typeId === id),
          onClick: function () {
            filterState.typeId = id;
            buttons.forEach(function (entry) { entry.button.setAttribute('aria-pressed', String(entry.id === id)); });
            onChange();
          }
        }, [module.el('span', {}, name), module.el('span', { className: 'md-type-count' }, n(count))]);
        buttons.push({ id: id, button: button });
        types.appendChild(button);
      }
      addType(null, t('common.all'), chests.length);
      typeCounts.forEach(function (count, id) {
        var type = store.chestIndexes.typesById.get(id) || { name: id };
        addType(id, String(type.name || id), count);
      });
      form.appendChild(types);
    }
    var unlock = module.el('select', {
      className: 'md-unlock-select', 'aria-label': t('maps.chests.filter.unlock.label'),
      onChange: function () { filterState.unlock = unlock.value || null; onChange(); }
    }, [
      module.el('option', { value: '' }, t('maps.chests.filter.unlock.any')),
      module.el('option', { value: 'none' }, t('maps.chests.filter.unlock.free')),
      module.el('option', { value: 'enemies' }, t('maps.chests.filter.unlock.enemies')),
      module.el('option', { value: 'key' }, t('maps.chests.filter.unlock.key')),
      module.el('option', { value: 'other' }, t('maps.chests.filter.unlock.other'))
    ]);
    var search = module.el('input', {
      type: 'search', className: 'md-chest-search', placeholder: t('maps.chests.filter.search'),
      'aria-label': t('maps.chests.filter.search'),
      onInput: function () { filterState.search = search.value; onChange(); }
    });
    form.appendChild(module.el('div', { className: 'md-filter-row' }, [unlock, search]));
    return form;
  }

  function chestCard(map, store, chest, number, selectedArea, state, interaction, mobile) {
    var module = ui();
    var key = chestEntryKey(chest);
    var status = chestStatus(chest);
    var summary = summaryCounts(chest);
    var panelId = 'chest-panel-' + key.replace(/[^A-Za-z0-9_-]/g, '-');
    var card = module.el('article', { id: chestCardId(chest), className: 'md-chest', role: 'listitem', tabindex: '-1' });
    var badge = module.el('span', { className: 'md-chest-badge', 'aria-hidden': 'true' }, number);
    var title = module.el('div', { className: 'md-chest-title-row' }, [
      module.el('span', { className: 'md-chest-title' }, chestTitle(chest)),
      !selectedArea && map.group ? chestAreaChip(map, chest) : null
    ]);
    var statusLine = module.el('div', { className: 'md-chest-status' }, [
      status.locked ? module.icon('lock', 11) : module.icon('check', 11),
      module.el('span', {}, status.text),
      module.el('span', { className: 'md-dot', 'aria-hidden': 'true' }, '·'),
      module.el('span', {}, summary.items.length + summary.extras.length ? GUIDE.i18n.plural('maps.chest.rewards', summary.items.length + summary.extras.length, { count: n(summary.items.length + summary.extras.length) }) : t('maps.chest.emptyShort'))
    ]);
    var confidence = confidenceBadge(chest);
    var head = module.el('button', {
      type: 'button', className: 'md-chest-head', 'aria-expanded': 'false', 'aria-controls': panelId,
      onClick: function () {
        interaction.setSelected(key);
        state.openChestKey = state.openChestKey === key ? null : key;
        interaction.applyCards();
        if (mobile) {
          openChestSheet(chest, number);
          return;
        }
        if (state.openChestKey === key) revealTarget(card, 'md-pulse');
      }
    }, [
      badge,
      module.el('span', { className: 'md-chest-copy' }, [title, statusLine]),
      confidence,
      module.el('span', { className: 'md-chest-chev', 'aria-hidden': 'true' }, module.icon('chevDown', 17))
    ]);
    var panel = module.el('div', { id: panelId, className: 'md-chest-panel', hidden: true }, chestDetailContent(chest, number));
    card.appendChild(head);
    card.appendChild(panel);
    card.addEventListener('pointerenter', function () { interaction.highlightPin(key, true); });
    card.addEventListener('pointerleave', function () { interaction.highlightPin(key, false); });
    card.addEventListener('focusin', function () { interaction.highlightPin(key, true); });
    card.addEventListener('focusout', function (event) {
      if (!event.relatedTarget || !card.contains(event.relatedTarget)) interaction.highlightPin(key, false);
    });
    interaction.cards.set(key, { root: card, head: head, panel: panel, chevron: card.querySelector('.md-chest-chev') });
    return card;
  }

  function chestAreaChip(map, chest) {
    if (!map.group || chest.areaId === null || chest.areaId === undefined) return null;
    var area = findArea(map, chest.areaId);
    var label = area && !area.isParent ? areaDisplayName(area) : chest.areaLabel;
    if (!label || (area && area.isParent)) return null;
    return ui().el('span', {
      className: 'md-chest-area',
      'aria-label': t('maps.chests.areaChipLabel', { area: label })
    }, t('maps.chests.areaChip', { area: label }));
  }

  function chestDetailContent(chest, number) {
    var module = ui();
    var store = GUIDE.app.store;
    var status = chestStatus(chest);
    var summary = summaryCounts(chest);
    var content = module.el('div', { className: 'md-chest-detail' });
    if (status.locked) content.classList.add('is-locked');
    content.appendChild(module.el('p', { className: 'md-chest-detail-status' }, [module.icon(status.locked ? 'lock' : 'check', 14), module.el('span', {}, status.text)]));
    var openBlock = module.el('section', { className: 'md-chest-block' }, [module.el('h4', {}, t('maps.chest.toOpen'))]);
    if (chestUnlockType(chest) === 'enemies') {
      openBlock.appendChild(module.el('p', {}, t('maps.chest.defeatEnemies')));
      var enemyIds = chest.unlock && chest.unlock.details && chest.unlock.details.enemyObjects || [];
      if (enemyIds.length) {
        openBlock.appendChild(module.el('div', { className: 'md-enemy-chips' }, enemyIds.map(function (id) {
          var monster = store && store.monsters.get(String(id));
          var name = monster ? String(monster.name) : t('common.unknown');
          return module.el('span', { className: 'md-enemy-chip' }, [
            monster && monster.icon ? directImage(monster.icon, '', 22, 'md-enemy-icon') : null,
            module.el('span', {}, name)
          ]);
        })));
      }
    } else if (chestUnlockType(chest) === 'key') {
      openBlock.appendChild(module.el('p', {}, t('maps.chest.needsKey')));
    } else if (chestUnlockType(chest) === 'none') {
      openBlock.appendChild(module.el('p', {}, t('maps.chest.open')));
    } else {
      openBlock.appendChild(module.el('p', {}, GUIDE.chestsLogic.pickText(chest.howToGet, GUIDE.i18n.getLocale()) || t('maps.chests.filter.unlock.other')));
    }
    content.appendChild(openBlock);
    var inside = module.el('section', { className: 'md-chest-block' }, [module.el('h4', {}, t('maps.chest.inside'))]);
    if (!summary.items.length && !summary.extras.length) {
      inside.appendChild(module.el('p', { className: 'md-chest-empty' }, t('maps.chest.empty')));
    } else {
      var loot = module.el('div', { className: 'md-loot-list' });
      summary.items.forEach(function (entry) { loot.appendChild(lootRow(store, entry)); });
      summary.extras.forEach(function (extra) { loot.appendChild(extraChip(extra)); });
      inside.appendChild(loot);
    }
    content.appendChild(inside);
    var how = module.el('section', { className: 'md-chest-block md-chest-how' }, [module.el('h4', {}, t('maps.chests.howToGet'))]);
    how.appendChild(module.el('p', {}, [module.icon('pin', 13), module.el('span', {}, GUIDE.chestsLogic.pickText(chest.howToGet, GUIDE.i18n.getLocale()) || t('common.unknown'))]));
    content.appendChild(how);
    return [content];
  }

  function lootRow(store, entry) {
    var module = ui();
    var item = store.getItem(entry.itemId);
    var name = itemName(store, entry.itemId);
    var button = module.el('button', {
      type: 'button', className: 'md-loot-name', onClick: function () { module.showItem(entry.itemId, button); },
      'aria-label': t('item.open', { name: name })
    }, name);
    var icon = item ? module.spriteImage(item.icon, '', 28, 'md-loot-icon') : module.spriteImage(null, '', 28, 'md-loot-icon');
    var quantity = '';
    if (typeof entry.min === 'number' && typeof entry.max === 'number' && Number.isFinite(entry.min) && Number.isFinite(entry.max)) {
      quantity = entry.min === entry.max ? '×' + n(entry.min) : t('maps.chests.quantityRange', { min: n(entry.min), max: n(entry.max) });
    }
    var chance = typeof entry.chancePct === 'number' && Number.isFinite(entry.chancePct)
      ? GUIDE.fishingRate.formatPercent(entry.chancePct) : null;
    return module.el('div', { className: 'md-loot-row' }, [
      module.el('span', { className: 'md-loot-tile', 'aria-hidden': 'true' }, icon),
      button,
      quantity ? module.el('span', { className: 'md-loot-qty' }, quantity) : null,
      chance ? module.el('span', { className: 'md-loot-chance', 'aria-label': t('maps.chests.chance', { chance: chance }) }, chance) : null
    ]);
  }

  function extraChip(extra) {
    var module = ui();
    var type = extra && extra.type;
    if (type === 'money') return module.el('span', { className: 'md-extra-chip' }, [module.el('span', { className: 'md-coin' }, '●'), module.el('span', {}, t('maps.chest.goldChip', { n: n(extra.min === extra.max ? extra.min : (n(extra.min || 0) + '–' + n(extra.max || 0))) }))]);
    if (type === 'exp') return module.el('span', { className: 'md-extra-chip' }, t('maps.chest.expChip', { n: extra.min === extra.max ? n(extra.min) : n(extra.min || 0) + '–' + n(extra.max || 0) }));
    var min = extra && extra.min; var max = extra && extra.max;
    var label = typeof min === 'number' && typeof max === 'number'
      ? (min === max ? t('maps.chests.extra.fixed', { type: t('maps.chests.extra.other'), count: n(min) }) : t('maps.chests.extra.range', { type: t('maps.chests.extra.other'), min: n(min), max: n(max) }))
      : t('maps.chests.extra.unknown', { type: t('maps.chests.extra.other') });
    return module.el('span', { className: 'md-extra-chip' }, label);
  }

  function monsterTab(map, store, selectedArea, data, meta, state, mobile) {
    var module = ui();
    var root = module.el('div', { className: 'md-monsters' });
    var scopeHost = module.el('div', { className: 'md-scope' });
    var listHost = module.el('div', { className: 'md-monster-list' });
    var areaId = selectedArea ? selectedArea.id : null;
    if (selectedArea && (data.monsters.length || meta.monsters.length)) {
      var seg = module.segmented({
        className: 'md-scope-seg', label: t('maps.monsters'), value: state.monsterScope,
        options: [
          { value: 'area', label: t('maps.monsters.thisArea', { n: n(data.monsters.length) }) },
          { value: 'map', label: t('maps.monsters.wholeMap', { n: n(meta.monsters.length) }) }
        ],
        onChange: function (value) { state.monsterScope = value; draw(); }
      });
      scopeHost.appendChild(seg);
    }
    root.appendChild(scopeHost);
    root.appendChild(listHost);

    var available = store.data.monsters && !store.data.monsters.malformed && store.data.monsters.status !== 'not_found' && store.lists.monsters.length > 0;
    function draw() {
      var whole = !selectedArea || state.monsterScope === 'map';
      var entries = whole ? meta.monsters : data.monsters;
      listHost.replaceChildren();
      if (!available) {
        listHost.appendChild(module.emptyState('notFound', t('maps.monsters.unavailable')));
        return;
      }
      if (!entries.length) {
        listHost.appendChild(module.emptyState('notFound', selectedArea ? t('maps.area.empty') : t('maps.monsters.empty')));
        return;
      }
      var list = module.el('div', { className: 'md-monster-cards', role: 'list' });
      entries.forEach(function (entry) {
        var monster = store.monsters.get(String(entry.monsterId)) || { id: entry.monsterId, name: String(entry.monsterId) };
        var count = whole ? null : (data.monsterCounts.get(String(entry.monsterId)) || null);
        var stats = monster.stats || {};
        var statText = count !== null ? t('maps.monsters.statsArea', { hp: n(stats.hp || 0), atk: n(stats.attack || stats.atk || 0), count: n(count) }) : t('maps.monsters.statsMap', { hp: n(stats.hp || 0), atk: n(stats.attack || stats.atk || 0) });
        var drops = (monster.drops || []).map(function (drop) {
          var label = itemName(store, drop.itemId);
          var chance = typeof drop.chancePct === 'number' && Number.isFinite(drop.chancePct) ? GUIDE.fishingRate.formatPercent(drop.chancePct) : null;
          return module.el('span', { className: 'md-drop-chip' }, [module.el('span', { className: 'md-drop-name' }, label), chance ? module.el('span', { className: 'md-drop-chance' }, chance) : null]);
        });
        list.appendChild(module.el('article', { className: 'md-monster', role: 'listitem' }, [
          module.el('span', { className: 'md-monster-tile', 'aria-hidden': 'true' }, monster.icon ? directImage(monster.icon, '', 34, 'md-monster-icon') : module.spriteImage(monster.sprite, '', 34, 'md-monster-icon')),
          module.el('div', { className: 'md-monster-copy' }, [
            module.el('div', { className: 'md-monster-title' }, [
              module.el('strong', {}, String(monster.name || monster.id)),
              monster.kind === 'boss' ? module.el('span', { className: 'md-boss' }, t('maps.monsters.boss')) : null
            ]),
            module.el('p', { className: 'md-monster-stats' }, statText),
            drops.length ? module.el('div', { className: 'md-drops' }, drops) : null,
            whole ? areaChips(map, entry.areas) : null
          ])
        ]));
      });
      listHost.appendChild(list);
    }
    draw();
    return { node: root };
  }

  function fishTab(map, store, selectedArea, data, state, mobile) {
    var module = ui();
    var root = module.el('div', { className: 'md-fish' });
    var available = store.data.fishingRate && !store.data.fishingRate.malformed && store.data.fishingRate.status !== 'not_found' && store.lists.fishingRate.length > 0;
    var placeId = map.room || map.id;
    var banner = module.el('div', { className: 'md-fish-banner' }, [
      module.el('span', { className: 'md-fish-banner-icon', 'aria-hidden': 'true' }, module.icon('fish', 20)),
      module.el('span', { className: 'md-fish-banner-copy' }, [module.el('strong', {}, t('maps.fish.banner')), module.el('small', {}, t('maps.fish.bannerHint'))]),
      module.el('a', {
        className: 'md-fish-rates', href: '#/fishing',
        onClick: function () {
          if (GUIDE.pages.fishing && GUIDE.pages.fishing.presetPlace) GUIDE.pages.fishing.presetPlace(placeId);
        }
      }, t('maps.fish.catchRates'))
    ]);
    root.appendChild(banner);
    var host = module.el('div', { className: 'md-fish-list' });
    root.appendChild(host);

    function draw() {
      host.replaceChildren();
      if (!available) {
        host.appendChild(module.emptyState('notFound', t('maps.fish.unavailable')));
        return;
      }
      if (!data.fishSpecies.length) {
        host.appendChild(module.emptyState('notFound', selectedArea ? t('maps.area.empty') : t('maps.fish.empty')));
        var wholeFish = store.mapIndexes.fishByMap.get(String(map.id)) || [];
        if (selectedArea && wholeFish.length) {
          host.appendChild(module.link('#/maps/' + encodeURIComponent(map.id), t('maps.fish.wholeMap'), 'md-fish-whole'));
        }
        return;
      }
      var visible = state.fishExpanded ? data.fishSpecies : data.fishSpecies.slice(0, FISH_ROW_LIMIT);
      var list = module.el('div', { className: 'md-fish-rows', role: 'list' });
      visible.forEach(function (species) {
        var resolved = GUIDE.mapsLogic.resolveItem(species.itemId, store.lists.items, store.lists.fish, store.lists.sprites);
        list.appendChild(module.el('a', {
          className: 'md-fish-row', role: 'listitem',
          href: '#/fishing/' + encodeURIComponent(species.id),
          'aria-label': t('maps.fish.open', { name: resolved.name })
        }, [
          module.el('span', { className: 'md-fish-tile', 'aria-hidden': 'true' }, directImage(resolved.icon, '', 34, 'md-fish-icon')),
          module.el('span', { className: 'md-fish-copy' }, [
            module.el('strong', {}, resolved.name),
            typeof species.price === 'number' ? module.el('span', { className: 'md-fish-price' }, [module.el('span', { className: 'md-coin' }, '●'), n(species.price)]) : null
          ]),
          module.el('span', { className: 'md-row-chev', 'aria-hidden': 'true' }, module.icon('chev', 17))
        ]));
      });
      host.appendChild(list);
      if (data.fishSpecies.length > FISH_ROW_LIMIT) {
        host.appendChild(module.el('button', {
          type: 'button', className: 'md-fish-more', 'aria-expanded': String(state.fishExpanded),
          onClick: function () { state.fishExpanded = !state.fishExpanded; draw(); }
        }, state.fishExpanded ? t('maps.fish.showLess') : t('maps.fish.showMore')));
      }
    }
    draw();
    return { node: root };
  }

  function gatherTab(map, store, selectedArea, entries) {
    var module = ui();
    var list = module.el('div', { className: 'md-gather-list' });
    entries.forEach(function (entry) {
      var chip = module.itemChip(entry.itemId);
      var names = entry.nodeNames || [];
      var chipNode = names.length ? module.tooltip(chip, t('maps.gather.node', { name: names.join(t('common.listSeparator')) })) : chip;
      var how = (entry.how || []).map(gatherHowLabel).filter(Boolean);
      list.appendChild(module.el('div', { className: 'md-gather-row' }, [
        chipNode,
        how.length ? module.el('small', {}, how.join(t('common.listSeparator'))) : null,
        areaChips(map, entry.areas)
      ]));
    });
    return list;
  }

  function gatherHowLabel(how) {
    if (how === 'placed') return t('maps.gather.how.placed');
    if (how === 'spawner') return t('maps.gather.how.spawner');
    if (how === 'random') return t('maps.gather.how.random');
    if (how === 'event') return t('maps.gather.how.event');
    return null;
  }

  function areaChips(map, areaIds) {
    if (!map || !map.group || !Array.isArray(areaIds) || !areaIds.length) return null;
    var areas = areaIds.map(function (id) { return findArea(map, id); }).filter(function (area) { return area && !area.isParent && String(area.label || area.id) !== String(area.id); });
    if (!areas.length) return null;
    return ui().el('div', { className: 'md-area-chips', 'aria-label': t('maps.area.foundIn', { areas: areas.map(areaDisplayName).join(t('common.listSeparator')) }) }, areas.map(function (area) {
      return ui().el('span', { className: 'md-area-chip' }, areaDisplayName(area));
    }));
  }

  function areasGallery(map, store, meta, selectedArea, state) {
    var module = ui();
    var section = module.el('section', { className: 'md-areas' });
    var head = module.el('div', { className: 'md-areas-head' }, [
      module.el('h2', {}, t('maps.areas.title')),
      module.el('span', {}, t('maps.areas.count', { n: n(meta.areas.length) }))
    ]);
    section.appendChild(head);
    var grid = module.el('div', { className: 'md-area-grid' });
    var toggle = null;
    if (meta.areas.length > AREA_GALLERY_LIMIT) {
      toggle = module.el('button', {
        type: 'button', className: 'md-areas-toggle', 'aria-expanded': String(state.galleryExpanded),
        onClick: function () { state.galleryExpanded = !state.galleryExpanded; draw(); }
      });
      section.appendChild(toggle);
    }
    section.insertBefore(grid, toggle);

    function draw() {
      grid.replaceChildren();
      (state.galleryExpanded ? meta.areas : meta.areas.slice(0, AREA_GALLERY_LIMIT)).forEach(function (area) {
        var areaData = meta.areaById.get(String(area.id));
        var info = areaImageInfo(map, area);
        var media = module.el('span', { className: 'md-area-media' });
        if (info) media.appendChild(imageNode(info, t('maps.area.imageAlt', { name: mapName(map), area: areaDisplayName(area) }), 'md-area-image', 'card'));
        else media.appendChild(mediaPlaceholder());
        var selected = selectedArea && String(selectedArea.id) === String(area.id);
        var stats = module.el('span', { className: 'md-area-stats' }, [
          module.el('span', { className: 'mp-stat is-chest', title: t('maps.chests'), 'aria-label': t('maps.chests') + ': ' + n(areaData ? areaData.chests.length : 0) }, [module.icon('bag', 12), module.el('b', {}, n(areaData ? areaData.chests.length : 0))]),
          module.el('span', { className: 'mp-stat is-monster', title: t('maps.monsters'), 'aria-label': t('maps.monsters') + ': ' + n(areaData ? areaData.monsterEntries.length : 0) }, [module.icon('sword', 12), module.el('b', {}, n(areaData ? areaData.monsterEntries.length : 0))])
        ]);
        grid.appendChild(module.el('a', {
          className: 'md-area-card' + (selected ? ' is-selected' : ''),
          href: '#/maps/' + encodeURIComponent(map.id) + '/' + encodeURIComponent(area.id),
          'aria-current': selected ? 'true' : null
        }, [
          media,
          module.el('span', { className: 'md-area-card-name' }, areaDisplayName(area)),
          stats
        ]));
      });
      if (toggle) {
        toggle.textContent = state.galleryExpanded ? t('maps.areas.showLess') : t('maps.areas.showAll', { n: n(meta.areas.length) });
        toggle.setAttribute('aria-expanded', String(state.galleryExpanded));
      }
    }
    draw();
    return section;
  }

  function openAreaSheet(map, selectedArea, meta) {
    var module = ui();
    var content = module.el('div', { className: 'md-area-sheet' });
    var search = module.el('input', {
      type: 'search', className: 'md-area-sheet-search', placeholder: t('maps.area.search'), 'aria-label': t('maps.area.search')
    });
    var listHost = module.el('div', { className: 'md-area-sheet-list' });
    content.appendChild(module.el('label', { className: 'mp-search md-area-sheet-search-wrap' }, [module.icon('search', 17), search]));
    content.appendChild(listHost);
    var handle = null;

    function rows() {
      var query = search.value.trim().toLocaleLowerCase();
      listHost.replaceChildren();
      var choices = [{ area: null, label: t('maps.area.main') }].concat(childAreas(map).map(function (area) { return { area: area, label: areaDisplayName(area) }; }));
      choices.filter(function (choice) { return !query || choice.label.toLocaleLowerCase().indexOf(query) !== -1 || (choice.area && String(choice.area.id).toLocaleLowerCase().indexOf(query) !== -1); }).forEach(function (choice) {
        var area = choice.area;
        var info = areaImageInfo(map, area);
        var areaData = area ? meta.areaById.get(String(area.id)) : null;
        var selected = area ? String(selectedArea && selectedArea.id) === String(area.id) : !selectedArea;
        var media = module.el('span', { className: 'md-area-option-media' });
        if (info) media.appendChild(imageNode(info, choice.label, 'md-area-option-image', 'card'));
        else media.appendChild(mediaPlaceholder());
        var stats = module.el('span', { className: 'md-area-option-stats' }, [
          module.el('span', {}, [module.icon('bag', 11), module.el('span', {}, n(areaData ? areaData.chests.length : meta.chests.length))]),
          module.el('span', {}, [module.icon('sword', 11), module.el('span', {}, n(areaData ? areaData.monsterEntries.length : meta.monsters.length))])
        ]);
        listHost.appendChild(module.el('button', {
          type: 'button', className: 'md-area-option' + (selected ? ' is-selected' : ''),
          onClick: function () {
            if (handle) handle.close();
            selectArea(map, area);
          }
        }, [
          media,
          module.el('span', { className: 'md-area-option-copy' }, [module.el('strong', {}, choice.label), stats]),
          module.el('span', { className: 'md-radio', 'aria-hidden': 'true' })
        ]));
      });
    }
    search.addEventListener('input', rows);
    rows();
    handle = module.sheet({ title: t('maps.area.choose'), content: content, panelClass: 'md-area-sheet-panel', initialFocus: '.md-area-sheet-search' });
  }

  function revealTarget(target, pulseClass) {
    if (!target) return;
    target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
    try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
    if (reducedMotion()) return;
    target.classList.remove(pulseClass);
    root.requestAnimationFrame(function () {
      target.classList.add(pulseClass);
      target.addEventListener('animationend', function () { target.classList.remove(pulseClass); }, { once: true });
    });
  }

  function revealPending(interaction) {
    var key = pendingChestKey;
    pendingChestKey = null;
    if (!key || !interaction.cards.has(key)) return;
    root.requestAnimationFrame(function () {
      root.requestAnimationFrame(function () {
        interaction.openChest(key, false);
      });
    });
  }

  GUIDE.pages.maps = {
    render: function (route, context) {
      if (route.id === null || route.id === undefined) return list(context);
      var map = context.store.maps.get(String(route.id));
      if (map) return detail(map, context, route.areaId);
      if (route.areaId === null || route.areaId === undefined) {
        var target = context.store.mapIndexes.roomToMap.get(route.id);
        if (target && target.mapId !== String(route.id)) {
          var group = context.store.maps.get(String(target.mapId));
          if (group) {
            root.location.replace(GUIDE.mapsLogic.mapRouteForRoom(context.store.mapIndexes.roomToMap, route.id));
            return detail(group, context, target.areaId);
          }
        }
      }
      return detail(null, context);
    }
  };
})(window);
