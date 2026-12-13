(function (root, factory) {
  var api = factory();
  if (root) {
    root.GUIDE = root.GUIDE || {};
    root.GUIDE.util = api;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function normalizeSearch(value) {
    return String(value === null || value === undefined ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase()
      .trim();
  }

  function isRaw(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value) && typeof value.raw === 'string';
  }

  function asArray(value) {
    if (value === null || value === undefined) return [];
    return Array.isArray(value) ? value : [value];
  }

  function unique(values) {
    return Array.from(new Set(values));
  }

  function splitPlaces(list, max) {
    var limit = Number.isFinite(Number(max)) ? Math.max(0, Math.floor(Number(max))) : 3;
    var seen = new Set();
    var names = [];
    (Array.isArray(list) ? list : []).forEach(function (value) {
      if (value === null || value === undefined) return;
      var name = String(value);
      if (!name.trim() || seen.has(name)) return;
      seen.add(name);
      names.push(name);
    });
    var visible = names.slice(0, limit);
    var hidden = names.slice(limit);
    return { visible: visible, hidden: hidden, hiddenCount: hidden.length };
  }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments;
      var context = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(context, args); }, wait);
    };
  }

  function timeMatches(hour, start, end) {
    if (hour === null || hour === undefined || hour === '') return true;
    if (start === null || start === undefined || end === null || end === undefined) return true;
    if (isRaw(start) || isRaw(end)) return false;
    var value = ((Number(hour) % 24) + 24) % 24;
    var from = ((Number(start) % 24) + 24) % 24;
    var to = ((Number(end) % 24) + 24) % 24;
    if (from === to) return true;
    return from < to ? value >= from && value < to : value >= from || value < to;
  }

  function compareValues(a, b) {
    if (a === b) return 0;
    if (a === null || a === undefined) return 1;
    if (b === null || b === undefined) return -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  }

  function safeGet(storage, key, fallback) {
    try {
      var value = storage && storage.getItem(key);
      return value === null || value === undefined ? fallback : value;
    } catch (_) { return fallback; }
  }

  function safeSet(storage, key, value) {
    try { if (storage) storage.setItem(key, value); return true; }
    catch (_) { return false; }
  }

  function safeRemove(storage, key) {
    try { if (storage) storage.removeItem(key); return true; }
    catch (_) { return false; }
  }

  function mapPush(map, key, value) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  }

  var ITEM_ICON_KINDS = {
    spr_icon_materials: 'material',
    spr_icon_ingredients: 'ingredient',
    spr_icon_fish: 'fish',
    spr_icon_seeds: 'seed',
    spr_icon_tools: 'tool',
    spr_icon_foods: 'food',
    spr_icon_foods_2: 'food',
    spr_icon_bakery: 'food',
    spr_icon_dessert: 'food',
    spr_icon_fruits: 'food',
    spr_icon_monster: 'monster',
    spr_icon_animal: 'animal',
    spr_icon_skill: 'skill'
  };
  var ITEM_CATEGORY_KINDS = {
    material: 'material', consumable: 'food', seed: 'seed', tool: 'tool',
    weapon: 'tool', crate: 'other', quest_item: 'other'
  };
  var ITEM_TYPE_KINDS = {
    food: 'food', drink: 'food', seed: 'seed', tool: 'tool', sword: 'tool',
    magic_crystal: 'material', magic_stone: 'material', crate: 'other'
  };

  var THUMB_DIRS = { portrait: 'assets/thumbs/portraits/', hero: 'assets/thumbs/portraits/', map: 'assets/thumbs/maps/' };

  function thumb(kind, name, variant) {
    var directory = THUMB_DIRS[kind];
    if (!directory || name === null || name === undefined || String(name) === '') return null;
    var value = String(name);
    if (kind === 'portrait' || kind === 'hero') {
      value = value.replace(/^assets\/icons\//, '').replace(/^spr_picture_/, '').replace(/\.png$/i, '');
      return directory + value + (kind === 'hero' ? '-hero' : '-sq') + '.webp';
    }
    value = value.replace(/^assets\/maps\//, '').replace(/\.png$/i, '');
    var suffix = variant ? '-' + String(variant) : '';
    return directory + value + suffix + '.webp';
  }

  function plainValue(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object' && !Array.isArray(value)) {
      if (value.raw !== undefined) return String(value.raw);
      if (value.en !== undefined) return String(value.en);
      if (value.id !== undefined) return String(value.id);
      return '';
    }
    return String(value);
  }

  function itemKind(item) {
    if (!item) return 'other';
    var icon = item.icon ? String(item.icon).replace(/^assets\/icons\//, '').replace(/\.png$/i, '') : '';
    if (ITEM_ICON_KINDS[icon]) return ITEM_ICON_KINDS[icon];
    var category = item.category && !isRaw(item.category) ? String(item.category).toLocaleLowerCase() : '';
    if (ITEM_CATEGORY_KINDS[category]) return ITEM_CATEGORY_KINDS[category];
    var type = item.type && !isRaw(item.type) ? String(item.type).toLocaleLowerCase() : '';
    return ITEM_TYPE_KINDS[type] || 'other';
  }

  function recipeLearn(recipe) {
    var i18n = typeof window !== 'undefined' && window.GUIDE ? window.GUIDE.i18n : null;
    var unlock = recipe && recipe.unlock;
    var type = unlock && !isRaw(unlock) && unlock.type ? String(unlock.type).toLocaleLowerCase() : '';
    if (type === 'shop') return i18n ? i18n.t('item.recipeLearn.shop') : 'Sold at a shop';
    if (type === 'item') return i18n ? i18n.t('item.recipeLearn.world') : 'Found in the world';
    if (type === 'unknown' || !type) return i18n ? i18n.t('item.recipeLearn.cooking') : 'Discover by cooking';
    return i18n ? i18n.t('item.recipeLearn.other') : 'Other source';
  }

  function lookupItem(items, id) {
    if (!items) return null;
    if (typeof items.get === 'function') return items.get(Number(id)) || items.get(id) || null;
    if (Array.isArray(items)) return items.find(function (entry) { return String(entry.id) === String(id); }) || null;
    return items[id] || null;
  }

  function ingredientLabel(ingredient, items) {
    var i18n = typeof window !== 'undefined' && window.GUIDE ? window.GUIDE.i18n : null;
    if (!ingredient) return '';
    if (isRaw(ingredient.itemId)) return i18n ? i18n.t('value.cannotCompute') : '(cannot be computed)';
    var ids = asArray(ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
    var names = ids.map(function (id) {
      var item = lookupItem(items, id);
      return item ? plainValue(item.name) : '';
    }).filter(Boolean);
    var count = Number(ingredient.count);
    if (!names.length) return i18n ? i18n.t('value.cannotCompute') : '(cannot be computed)';
    if (names.length > 1) return (i18n ? i18n.t('item.ingredientAnyOf') : 'Any of {names}').replace('{names}', names.join(', '));
    return (i18n ? i18n.t('item.ingredientCount') : '{name} ×{count}')
      .replace('{name}', names[0])
      .replace('{count}', Number.isFinite(count) ? String(count) : '1');
  }

  return {
    normalizeSearch: normalizeSearch,
    isRaw: isRaw,
    asArray: asArray,
    unique: unique,
    splitPlaces: splitPlaces,
    debounce: debounce,
    timeMatches: timeMatches,
    compareValues: compareValues,
    safeGet: safeGet,
    safeSet: safeSet,
    safeRemove: safeRemove,
    mapPush: mapPush,
    thumb: thumb,
    itemKind: itemKind,
    recipeLearn: recipeLearn,
    ingredientLabel: ingredientLabel
  };
});
