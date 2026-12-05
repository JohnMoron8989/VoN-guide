(function (root, factory) {
  var util = root && root.GUIDE ? root.GUIDE.util : null;
  if (!util && typeof require === 'function') util = require('./util.js');
  var api = factory(util);
  if (root) { root.GUIDE = root.GUIDE || {}; root.GUIDE.search = api; }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null, function (util) {
  'use strict';

  var TYPE_ORDER = ['character', 'item', 'fish', 'recipe', 'map'];
  var RARITY_WORDS = /\b(giant|mutant|apocryphal|raksasa|purba|silver|golden|emas|perak)\b/gi;

  function suggestions(i18n) {
    return [i18n.t('search.suggestion.oil'), i18n.t('search.suggestion.perch'), i18n.t('search.suggestion.guild'), i18n.t('search.suggestion.curry')];
  }

  function mapHref(entry) {
    return '#/maps/' + (entry.mapId === undefined ? encodeURIComponent(entry.id) : encodeURIComponent(entry.mapId) + '/' + encodeURIComponent(entry.id));
  }

  function buildIndex(store) {
    var entries = [];
    var fishIds = new Set(store.lists.fish.map(function (value) { return Number(value.id); }));
    store.lists.characters.forEach(function (value) { entries.push({ id: value.id, name: value.name, type: 'character', icon: value.portrait, value: value }); });
    store.lists.items.forEach(function (value) { if (!fishIds.has(Number(value.id))) entries.push({ id: value.id, name: value.name && value.name.raw ? value.name.raw : value.name, type: 'item', icon: value.icon, value: value }); });
    store.lists.fish.forEach(function (value) { entries.push({ id: value.id, name: value.name, type: 'fish', icon: value.icon, value: value }); });
    store.lists.recipes.forEach(function (value) { var item = store.getItem(value.resultItemId); entries.push({ id: value.id, name: value.name, type: 'recipe', icon: item && item.icon, value: value }); });
    (store.mapIndexes && store.mapIndexes.maps || store.lists.maps || store.lists.places || []).forEach(function (value) {
      entries.push({ id: value.id, name: value.name, type: 'map', value: value });
      (value.areas || []).forEach(function (area) {
        if (area.isParent || !area.label || /^\d+$/.test(area.label)) return;
        entries.push({ id: area.id, mapId: value.id, mapName: value.name, name: area.label, type: 'map', value: area });
      });
    });
    entries.forEach(function (entry) {
      entry.normalizedId = util.normalizeSearch(entry.id);
      entry.normalized = util.normalizeSearch(entry.name) + ' ' + entry.normalizedId;
    });
    return entries;
  }

  function query(index, value, limit) {
    var needle = util.normalizeSearch(value);
    if (!needle) return [];
    return index.filter(function (entry) { return entry.normalized.indexOf(needle) !== -1; }).sort(function (a, b) {
      var exactId = Number(b.normalizedId === needle) - Number(a.normalizedId === needle);
      var aStart = a.normalized.indexOf(needle) === 0 ? 0 : 1; var bStart = b.normalized.indexOf(needle) === 0 ? 0 : 1;
      return exactId || aStart - bStart || util.compareValues(a.name, b.name);
    }).slice(0, limit || 12);
  }

  function init(store, ui, i18n) {
    var index = buildIndex(store);
    var current = null;
    var variantCache = new Map();

    function t(key, params) { return i18n.t(key, params); }
    function n(value) { return i18n.n(value); }

    function typeLabel(type) {
      if (type === 'character') return t('search.resultType.character');
      if (type === 'fish') return t('search.resultType.fish');
      if (type === 'item') return t('search.resultType.item');
      if (type === 'recipe') return t('search.resultType.recipe');
      if (type === 'map') return t('search.type.map');
      return t('common.unknown');
    }

    function baseFishName(name) {
      return util.normalizeSearch(String(name || '').replace(RARITY_WORDS, ' ').replace(/\s+/g, ' '));
    }

    function variantCount(fish) {
      var key = baseFishName(fish && fish.name);
      if (!key) return 1;
      if (variantCache.has(key)) return variantCache.get(key);
      var count = store.lists.fish.filter(function (entry) { return baseFishName(entry.name) === key; }).length;
      variantCache.set(key, count || 1);
      return count || 1;
    }

    function statusNode(panel) {
      if (!panel || !panel.parentNode) return null;
      var node = panel.__status;
      if (!node) {
        node = ui.el('div', { className: 'visually-hidden', role: 'status', 'aria-live': 'polite' });
        panel.__status = node;
        panel.parentNode.insertBefore(node, panel.nextSibling);
      }
      return node;
    }

    function announce(message) {
      var status = current && statusNode(current.panel);
      if (status) status.textContent = message;
    }

    function highlight(name, value) {
      var text = String(name === null || name === undefined ? '' : name);
      var needle = String(value || '').trim();
      if (!needle) return document.createTextNode(text);
      var haystack = text.toLocaleLowerCase();
      var needleLower = needle.toLocaleLowerCase();
      var at = haystack.indexOf(needleLower);
      if (at === -1) return document.createTextNode(text);
      return [
        document.createTextNode(text.slice(0, at)),
        ui.el('mark', {}, text.slice(at, at + needle.length)),
        document.createTextNode(text.slice(at + needle.length))
      ];
    }

    function characterImage(entry) {
      var portrait = entry.value && entry.value.portrait;
      var source = util.thumb ? util.thumb('portrait', portrait) : null;
      if (source) return ui.el('img', { src: source, alt: '', width: 40, height: 40, loading: 'lazy' });
      return ui.spriteImage(portrait, '', 32);
    }

    function mapImage(entry) {
      var image = entry.value && entry.value.image;
      var source = image && util.thumb ? util.thumb('map', image.path) : null;
      if (source) return ui.el('img', { src: source, alt: '', width: 40, height: 40, loading: 'lazy' });
      return ui.icon('map', 20);
    }

    function leading(entry) {
      if (entry.type === 'character') return ui.el('span', { className: 'search-row-visual is-round' }, characterImage(entry));
      if (entry.type === 'map') return ui.el('span', { className: 'search-row-visual is-map' }, mapImage(entry));
      return ui.el('span', { className: 'search-row-visual' }, ui.spriteImage(entry.icon, '', 32));
    }

    function subtitle(entry) {
      var separator = t('common.listSeparator');
      if (entry.type === 'character') {
        var role = entry.value && entry.value.desc;
        return role ? String(role) : '';
      }
      if (entry.type === 'item') {
        var parts = [];
        if (entry.value && entry.value.category) parts.push(String(entry.value.category));
        var used = store.recipesUsingItem && store.recipesUsingItem.get(Number(entry.value && entry.value.id));
        if (used && used.length) parts.push(i18n.plural('search.subtitle.usedInRecipes', used.length, { count: n(used.length) }));
        return parts.join(separator);
      }
      if (entry.type === 'fish') {
        var variants = variantCount(entry.value);
        return i18n.plural('search.subtitle.variants', variants, { count: n(variants) });
      }
      if (entry.type === 'recipe') {
        var count = entry.value && Array.isArray(entry.value.ingredients) ? entry.value.ingredients.length : 0;
        return count ? i18n.plural('search.subtitle.ingredients', count, { count: n(count) }) : '';
      }
      if (entry.type === 'map') {
        if (entry.mapId !== undefined) return String(entry.mapName);
        var id = String(entry.id);
        var chests = store.chestIndexes && store.chestIndexes.chestsByMap && store.chestIndexes.chestsByMap.get(id);
        var monsters = store.mapIndexes && store.mapIndexes.monstersByMap && store.mapIndexes.monstersByMap.get(id);
        var values = [];
        if (chests && chests.length) values.push(i18n.plural('search.subtitle.chests', chests.length, { count: n(chests.length) }));
        if (monsters && monsters.length) values.push(i18n.plural('search.subtitle.monsters', monsters.length, { count: n(monsters.length) }));
        return values.join(separator);
      }
      return '';
    }

    function defaultChoose(entry, trigger) {
      if (entry.type === 'character') location.hash = '#/characters/' + entry.id;
      else if (entry.type === 'recipe') location.hash = '#/recipes/' + entry.id;
      else if (entry.type === 'map') location.hash = mapHref(entry);
      else ui.showItem(entry.id, trigger);
    }

    function navigate(entry, trigger) { defaultChoose(entry, trigger); }

    function choose(entry, trigger) {
      if (!current) { defaultChoose(entry, trigger); return; }
      var options = current.options || {};
      var input = current.input;
      input.value = '';
      closePanel();
      if (typeof options.onChoose === 'function') options.onChoose(entry, trigger);
      else defaultChoose(entry, input);
    }

    function resultRow(entry, position) {
      var attrs = {
        id: 'search-option-' + position,
        className: 'search-row',
        role: 'option',
        tabindex: '-1',
        'aria-selected': 'false'
      };
      var isMap = entry.type === 'map';
      if (isMap) attrs.href = mapHref(entry); else attrs.type = 'button';
      var detail = subtitle(entry);
      var node = ui.el(isMap ? 'a' : 'button', attrs, [leading(entry), ui.el('span', { className: 'search-row-body' }, [
        ui.el('span', { className: 'search-row-name' }, highlight(entry.name, current.input.value)),
        detail ? ui.el('span', { className: 'search-row-sub' }, detail) : null
      ]), ui.el('span', { className: 'search-badge ' + entry.type }, typeLabel(entry.type))]);
      node.addEventListener('click', function (event) {
        if (isMap) {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
        }
        choose(entry, node);
      });
      return node;
    }

    function renderPopular(panel) {
      var terms = suggestions(i18n);
      var group = ui.el('div', { className: 'search-group', role: 'presentation' }, [
        ui.el('div', { className: 'search-group-label', role: 'presentation' }, [ui.el('span', {}, t('search.popular')), ui.el('span', {}, n(terms.length))])
      ]);
      var list = ui.el('div', { className: 'search-popular', role: 'presentation' });
      terms.forEach(function (term, index) {
        var item = ui.el('button', { type: 'button', id: 'search-suggestion-' + index, role: 'option', tabindex: '-1', 'aria-selected': 'false' }, [ui.icon('search', 18), ui.el('span', {}, term)]);
        item.addEventListener('click', function () {
          if (!current) return;
          current.input.value = term;
          current.input.focus();
          render();
        });
        list.appendChild(item);
      });
      group.appendChild(list);
      panel.appendChild(group);
    }

    function renderResults(panel, value) {
      var results = query(index, value, 12);
      var groups = new Map();
      results.forEach(function (entry) { if (!groups.has(entry.type)) groups.set(entry.type, []); groups.get(entry.type).push(entry); });
      var position = 0;
      TYPE_ORDER.forEach(function (type) {
        var entries = groups.get(type);
        if (!entries || !entries.length) return;
        var group = ui.el('div', { className: 'search-group', role: 'presentation' }, [
          ui.el('div', { className: 'search-group-label', role: 'presentation' }, [ui.el('span', {}, typeLabel(type)), ui.el('span', {}, n(entries.length))])
        ]);
        entries.forEach(function (entry) {
          group.appendChild(resultRow(entry, position));
          position += 1;
        });
        panel.appendChild(group);
      });
      if (!position) {
        panel.appendChild(ui.el('div', { className: 'search-empty' }, [
          ui.icon('moon', 28),
          ui.el('strong', {}, t('search.none', { query: value })),
          ui.el('p', {}, t('search.noneHint'))
        ]));
      }
      announce(position ? t('search.results', { count: n(position) }) : t('search.none', { query: value }));
    }

    function render() {
      if (!current) return;
      clearTimeout(current.timer);
      current.timer = null;
      var panel = current.panel;
      var value = String(current.input.value || '').trim();
      panel.replaceChildren();
      panel.scrollTop = 0;
      current.active = -1;
      current.input.removeAttribute('aria-activedescendant');
      if (!value) {
        renderPopular(panel);
        announce('');
      } else {
        renderResults(panel, value);
      }
      panel.hidden = false;
      current.input.setAttribute('aria-expanded', 'true');
    }

    function optionsList() {
      if (!current) return [];
      return Array.from(current.panel.querySelectorAll('[role="option"]'));
    }

    function setActive(next) {
      if (!current) return;
      var options = optionsList();
      if (!options.length) return;
      current.active = Math.max(0, Math.min(options.length - 1, next));
      options.forEach(function (node, index) {
        node.setAttribute('aria-selected', String(index === current.active));
      });
      var selected = options[current.active];
      current.input.setAttribute('aria-activedescendant', selected.id);
      var view = current.panel.getBoundingClientRect();
      var row = selected.getBoundingClientRect();
      if (row.top < view.top) current.panel.scrollTop += row.top - view.top;
      else if (row.bottom > view.bottom) current.panel.scrollTop += row.bottom - view.bottom;
    }

    function onKey(event) {
      if (!current || event.isComposing) return;
      if (event.key === 'Escape') {
        if (current.panel.hidden && typeof current.options.onEscape !== 'function') return;
        event.preventDefault();
        event.stopPropagation();
        closePanel();
        if (typeof current.options.onEscape === 'function') current.options.onEscape();
        return;
      }
      var arrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
      if (current.panel.hidden && !arrow && current.timer === null) return;
      if (arrow || event.key === 'Enter') {
        if (current.panel.hidden || current.timer !== null) render();
      } else {
        return;
      }
      var options = optionsList();
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive(current.active + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive(current.active < 0 ? options.length - 1 : current.active - 1);
      } else if (event.key === 'Enter' && options.length) {
        event.preventDefault();
        var target = options[current.active >= 0 ? current.active : 0];
        if (target) target.click();
      }
    }

    function closePanel() {
      if (!current) return;
      clearTimeout(current.timer);
      current.timer = null;
      current.panel.hidden = true;
      current.active = -1;
      current.input.setAttribute('aria-expanded', 'false');
      current.input.removeAttribute('aria-activedescendant');
      var options = optionsList();
      options.forEach(function (node) { node.setAttribute('aria-selected', 'false'); });
      if (current.panel.__status) current.panel.__status.textContent = '';
    }

    function open() {
      if (!current) return;
      render();
    }

    function unbind() {
      if (!current) return;
      var bound = current;
      closePanel();
      current = null;
      bound.abort.abort();
    }

    function bind(input, panel, options) {
      unbind();
      if (!input || !panel) return null;
      var abort = new AbortController();
      current = { input: input, panel: panel, options: options || {}, active: -1, abort: abort, timer: null };
      panel.hidden = true;
      panel.setAttribute('role', 'listbox');
      panel.setAttribute('aria-label', t('search.label'));
      input.setAttribute('role', 'combobox');
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('aria-autocomplete', 'list');
      input.setAttribute('aria-controls', panel.id || (panel.id = 'search-listbox-' + Date.now()));
      input.setAttribute('aria-expanded', 'false');
      var listenerOptions = { signal: abort.signal };
      input.addEventListener('input', function () {
        clearTimeout(current.timer);
        current.timer = setTimeout(render, 120);
      }, listenerOptions);
      input.addEventListener('focus', open, listenerOptions);
      input.addEventListener('click', open, listenerOptions);
      input.addEventListener('keydown', onKey, listenerOptions);
      input.addEventListener('blur', function (event) {
        if (!current.options.keepOpen && !panel.contains(event.relatedTarget)) closePanel();
      }, listenerOptions);
      panel.addEventListener('mousedown', function (event) {
        if (event.target.closest('[role="option"]')) event.preventDefault();
      }, listenerOptions);
      return { close: closePanel, open: open, unbind: unbind, input: input, panel: panel };
    }

    function focus() {
      if (!current) return;
      if (document.activeElement === current.input) open();
      else current.input.focus();
    }

    function close() { closePanel(); }

    function setStore(nextStore) {
      store = nextStore;
      index = buildIndex(store);
      variantCache = new Map();
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', function (event) {
        if (!current || current.options.keepOpen) return;
        if (current.panel.contains(event.target) || current.input === event.target) return;
        closePanel();
      });
    }

    return {
      bind: bind,
      unbind: unbind,
      open: open,
      close: close,
      focus: focus,
      navigate: navigate,
      setStore: setStore,
      isOpen: function () { return !!current && !current.panel.hidden; }
    };
  }

  return { buildIndex: buildIndex, query: query, init: init, suggestions: suggestions };
});
