(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  var i18n = GUIDE.i18n;
  var util = GUIDE.util;
  var store = null;
  var lastFocus = null;
  var openDialog = null;
  var selectedTrigger = null;
  var placeChipId = 0;
  var sheetStack = [];
  var sheetId = 0;
  var comboId = 0;
  var activeComboClose = null;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var ICONS = {
    moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    home: '<path d="M4 11 12 4l8 7v9H4z"/>',
    users: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',
    fish: '<path d="M3 12c4-6 11-6 15 0-4 6-11 6-15 0z"/><path d="M18 12l3-3v6z"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    heartOff: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/><path d="M4 4l16 16"/>',
    pot: '<path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M8 7c0-1.5 1-1.5 1-3M13 7c0-1.5 1-1.5 1-3"/>',
    scroll: '<path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M7 4a2 2 0 0 0-2 2v1h2M10 9h6M10 13h6"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    sliders: '<path d="M4 7h9M18 7h2M4 17h2M10 17h10"/><circle cx="15.5" cy="7" r="2.2"/><circle cx="7.5" cy="17" r="2.2"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z"/><path d="M18 16l.7 2.3L21 19l-2.3.7L18 22l-.7-2.3L15 19l2.3-.7L18 16z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16M8 7h8"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    share: '<path d="M12 16V4M8 8l4-4 4 4"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>',
    pin: '<path d="M12 21s-6-5.2-6-11a6 6 0 1 1 12 0c0 5.8-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    check: '<path d="m5 12 4 4 10-10"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    sword: '<path d="m14 4 6-2-2 6-8 8"/><path d="m9 13-3 3M6 17l-2 3M4 15l5 5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
    door: '<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17"/><path d="M3 21h18M14 12h.01"/>'
  };

  function t(key, params) { return i18n.t(key, params); }

  function append(parent, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(function (entry) { append(parent, entry); });
    else if (child && child.nodeType) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (key.slice(0, 2) === 'on' && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (key === 'className') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'checked' || key === 'selected' || key === 'disabled' || key === 'hidden') node[key] = !!value;
      else if (key === 'value') node.value = value;
      else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
    });
    append(node, children);
    return node;
  }

  function button(label, onClick, attrs) {
    return el('button', Object.assign({ type: 'button', className: 'button', onClick: onClick }, attrs || {}), label);
  }

  function heading(level, text, className) {
    return el('h' + level, { className: className || '' }, text);
  }

  function icon(name, size) {
    var dimension = size || 24;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(dimension));
    svg.setAttribute('height', String(dimension));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = ICONS[name] || '';
    return svg;
  }

  function link(href, label, className) {
    return el('a', { href: href, className: className || '' }, label);
  }

  function rawValue(value) {
    if (value === null || value === undefined || value === '') return el('span', { className: 'unknown' }, t('common.unknown'));
    if (util.isRaw(value)) {
      return tooltip(el('span', { className: 'raw-value' }, t('value.cannotCompute')), t('value.rawTitle', { raw: value.raw }));
    }
    if (typeof value === 'number') return document.createTextNode(i18n.n(value));
    return document.createTextNode(String(value));
  }

  function badge(label, kind) {
    return el('span', { className: 'badge badge-' + (kind || 'neutral') }, label);
  }

  function seasonBadge(season, label) {
    var value = String(season || '').toLocaleLowerCase();
    var known = ['spring', 'summer', 'autumn', 'winter', 'moonspring'].indexOf(value) !== -1;
    return badge(label === null || label === undefined ? String(season || t('common.unknown')) : label, known ? 'season season-' + value : 'season');
  }

  function placeChips(names, options) {
    options = options || {};
    var split = util.splitPlaces(names, options.max === undefined ? 3 : options.max);
    var allNames = split.visible.concat(split.hidden);
    if (!allNames.length) return el('span', { className: 'unknown' }, i18n.n(null));
    var expanded = !!options.expanded;
    var hiddenId = 'place-chips-hidden-' + (++placeChipId);
    function chip(name) { return el('span', { className: 'place-chip' }, name); }
    var hidden = el('span', { id: hiddenId, className: 'place-chip-items place-chip-items-hidden', hidden: !expanded }, split.hidden.map(chip));
    var toggle = null;
    function updateToggle() {
      if (!toggle) return;
      var places = allNames.join(t('common.listSeparator'));
      var label = expanded ? t('table.placesShowLess') : i18n.plural('table.placesMore', split.hiddenCount, { count: i18n.n(split.hiddenCount) });
      var fullLabel = expanded ? t('table.placesShowLessLabel', { places: places }) : i18n.plural('table.placesMoreLabel', split.hiddenCount, { count: i18n.n(split.hiddenCount), places: places });
      toggle.textContent = label;
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.setAttribute('aria-label', fullLabel);
      toggle.setAttribute('title', fullLabel);
    }
    var children = [el('span', { className: 'place-chip-items' }, split.visible.map(chip)), hidden];
    if (split.hiddenCount) {
      toggle = button('', function () {
        expanded = !expanded;
        hidden.hidden = !expanded;
        updateToggle();
        if (typeof options.onToggle === 'function') options.onToggle(expanded);
      }, { className: 'place-chip-toggle', 'aria-controls': hiddenId });
      updateToggle();
      children.push(toggle);
    }
    return el('div', { className: 'place-chips' }, children);
  }

  function tooltip(content, message) {
    return el('span', { className: 'tooltip', tabindex: '0', 'aria-label': message, title: message }, content);
  }

  function reactionLabel(reaction) {
    if (reaction === 'loved') return t('reaction.loved');
    if (reaction === 'liked') return t('reaction.liked');
    if (reaction === 'neutral') return t('reaction.neutral');
    if (reaction === 'disliked') return t('reaction.disliked');
    if (reaction === 'hated') return t('reaction.hated');
    return t('common.unknown');
  }

  function reactionBadge(reaction) {
    return badge(reactionLabel(reaction), 'reaction-' + reaction);
  }

  function reactionByLabel(reaction) {
    if (reaction === 'loved') return t('item.reactionBy.loved');
    if (reaction === 'liked') return t('item.reactionBy.liked');
    if (reaction === 'neutral') return t('item.reactionBy.neutral');
    if (reaction === 'disliked') return t('item.reactionBy.disliked');
    if (reaction === 'hated') return t('item.reactionBy.hated');
    return reactionLabel(reaction);
  }

  function spriteImage(spriteName, alt, size, className) {
    var sprite = spriteName && store ? store.sprites.get(spriteName) : null;
    var dimension = size || 48;
    if (!sprite || !sprite.path) {
      return el('span', {
        className: 'image-placeholder ' + (className || ''),
        role: 'img',
        'aria-label': t('image.missing'),
        style: '--image-size:' + dimension + 'px'
      }, t('image.placeholder'));
    }
    var image = el('img', {
      className: 'pixel-icon ' + (className || ''),
      src: sprite.path,
      alt: alt || '',
      width: dimension,
      height: dimension,
      loading: 'lazy'
    });
    image.addEventListener('error', function () { image.replaceWith(spriteImage(null, '', dimension, className)); }, { once: true });
    return image;
  }

  function itemChip(itemId, options) {
    options = options || {};
    var item = store && store.getItem(itemId);
    var name = item ? String(item.name && item.name.raw ? item.name.raw : item.name) : t('item.unknownId', { id: i18n.n(itemId) });
    var chip = el('button', {
      type: 'button', className: 'item-chip' + (options.className ? ' ' + options.className : ''), 'aria-label': t('item.open', { name: name }),
      onClick: function () { showItem(itemId, chip); }
    }, [options.hideIcon ? null : spriteImage(item && item.icon, '', 28), el('span', {}, name)]);
    if (options.count !== null && options.count !== undefined) chip.appendChild(badge(t('item.count', { count: i18n.n(options.count) }), 'count'));
    return chip;
  }

  function itemKindLabel(kind) {
    if (kind === 'material') return t('item.kind.material');
    if (kind === 'ingredient') return t('item.kind.ingredient');
    if (kind === 'food') return t('item.kind.food');
    if (kind === 'fish') return t('item.kind.fish');
    if (kind === 'seed') return t('item.kind.seed');
    if (kind === 'tool') return t('item.kind.tool');
    if (kind === 'monster') return t('item.kind.monster');
    if (kind === 'animal') return t('item.kind.animal');
    if (kind === 'skill') return t('item.kind.skill');
    return t('item.kind.other');
  }

  function itemCard(itemId, options) {
    options = options || {};
    var item = store && store.getItem(itemId);
    if (!item) return null;
    var name = String(item.name && item.name.raw ? item.name.raw : item.name || '');
    var kind = util.itemKind(item);
    var kindLabel = itemKindLabel(kind);
    var recipes = store.recipesUsingItem.get(item.id) || [];
    var meta = [el('span', {}, kindLabel)];
    var labelParts = [name, kindLabel];
    if (typeof item.price === 'number' && Number.isFinite(item.price)) {
      meta.push(el('span', { className: 'item-card-dot', 'aria-hidden': 'true' }, '·'));
      meta.push(el('span', { className: 'item-card-coin', title: t('item.price'), 'aria-label': t('item.price') + ': ' + i18n.n(item.price) }, [
        el('span', { className: 'coin-dot', 'aria-hidden': 'true' }),
        el('span', {}, i18n.n(item.price))
      ]));
      labelParts.push(t('item.price') + ': ' + i18n.n(item.price));
    }
    if (recipes.length) {
      meta.push(el('span', { className: 'item-card-dot', 'aria-hidden': 'true' }, '·'));
      meta.push(el('span', { className: 'item-card-recipes', title: t('item.usedInRecipes'), 'aria-label': t('item.usedInRecipes') + ': ' + i18n.n(recipes.length) }, [icon('pot', 14), el('span', {}, i18n.n(recipes.length))]));
      labelParts.push(i18n.plural('item.usedInRecipesCount', recipes.length, { count: i18n.n(recipes.length) }));
    }
    var card = el('button', {
      type: 'button',
      className: 'item-card' + (options.compact ? ' is-compact' : '') + (options.className ? ' ' + options.className : ''),
      'data-item-id': item.id,
      'data-focus': options.focusKey || null,
      'aria-label': labelParts.join(', '),
      onClick: function () { showItem(item.id, card, { characterId: options.characterId }); }
    }, [
      el('span', { className: 'item-card-tile' }, spriteImage(item.icon, '', 32)),
      el('span', { className: 'item-card-body' }, [
        el('span', { className: 'item-card-name' }, name),
        el('span', { className: 'item-card-meta' }, meta)
      ])
    ]);
    return card;
  }

  function emptyState(kind, message) {
    var defaultMessage;
    if (kind === 'notFound') defaultMessage = t('empty.notFound');
    else if (kind === 'unknown') defaultMessage = t('empty.unknown');
    else if (kind === 'noResults') defaultMessage = t('empty.noResults');
    else defaultMessage = t('empty.notYet');
    return el('div', { className: 'empty-state', role: 'status' }, [el('div', { className: 'empty-mark', 'aria-hidden': 'true' }), el('p', {}, message || defaultMessage)]);
  }

  function notice(message, kind) {
    return el('div', { className: 'notice notice-' + (kind || 'info'), role: 'status' }, message);
  }

  function datasetNotice(name) {
    return null;
  }

  function field(label, value) {
    return el('div', { className: 'field' }, [el('dt', {}, label), el('dd', {}, value)]);
  }

  function tabs(config) {
    var wrapper = el('div', { className: 'tabs' });
    var list = el('div', { className: 'tab-list', role: 'tablist', 'aria-label': config.label });
    config.tabs.forEach(function (tab, index) {
      var tabButton = el('button', {
        type: 'button', className: 'tab-button' + (tab.id === config.active ? ' active' : ''), role: 'tab',
        'aria-selected': String(tab.id === config.active), tabindex: tab.id === config.active ? '0' : '-1',
        onClick: function () { config.onChange(tab.id); },
        onKeydown: function (event) {
          if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
          event.preventDefault();
          var direction = event.key === 'ArrowRight' ? 1 : -1;
          var next = (index + direction + config.tabs.length) % config.tabs.length;
          list.querySelectorAll('[role="tab"]')[next].focus();
          config.onChange(config.tabs[next].id);
        }
      }, tab.label);
      list.appendChild(tabButton);
    });
    wrapper.appendChild(list);
    return wrapper;
  }

  function segmented(config) {
    config = config || {};
    var options = config.options || [];
    var wrapper = el('div', {
      className: 'segmented' + (config.className ? ' ' + config.className : ''),
      role: 'radiogroup',
      'aria-label': config.label || null
    });
    var buttons = [];
    function setValue(value) {
      buttons.forEach(function (buttonNode) {
        var active = String(buttonNode.__segmentedValue) === String(value);
        buttonNode.classList.toggle('is-selected', active);
        buttonNode.setAttribute('aria-checked', String(active));
        buttonNode.setAttribute('tabindex', active && !buttonNode.disabled ? '0' : '-1');
      });
      wrapper.__segmentedValue = value;
    }
    function choose(value, focus, notify) {
      setValue(value);
      if (focus) {
        var target = buttons.find(function (buttonNode) { return String(buttonNode.__segmentedValue) === String(value); });
        if (target) target.focus();
      }
      if (notify && typeof config.onChange === 'function') config.onChange(value);
    }
    options.forEach(function (option, index) {
      var buttonNode = el('button', {
        type: 'button',
        className: 'segmented-option' + (String(option.value) === String(config.value) ? ' is-selected' : ''),
        role: 'radio',
        'aria-checked': String(String(option.value) === String(config.value)),
        disabled: !!option.disabled,
        tabindex: option.disabled ? '-1' : String(option.value) === String(config.value) ? '0' : '-1',
        'data-focus': option.focusKey || null,
        onClick: function () { if (option.disabled) return; choose(option.value, false, true); },
        onKeydown: function (event) {
          var next = null;
          var step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
          if (step) {
            for (var offset = 1; offset <= options.length; offset += 1) {
              var candidate = (index + step * offset + options.length * options.length) % options.length;
              if (!options[candidate].disabled) { next = candidate; break; }
            }
          } else if (event.key === 'Home') {
            for (var first = 0; first < options.length; first += 1) {
              if (!options[first].disabled) { next = first; break; }
            }
          } else if (event.key === 'End') {
            for (var last = options.length - 1; last >= 0; last -= 1) {
              if (!options[last].disabled) { next = last; break; }
            }
          }
          if (next === null || next < 0) return;
          event.preventDefault();
          var target = buttons[next];
          target.focus();
          choose(options[next].value, false, true);
        }
      }, [
        option.icon ? icon(option.icon, option.iconSize || 16) : null,
        el('span', {}, option.label)
      ]);
      buttonNode.__segmentedValue = option.value;
      buttons.push(buttonNode);
      wrapper.appendChild(buttonNode);
    });
    wrapper.setValue = function (value) { setValue(value); };
    return wrapper;
  }

  function multiCombobox(config) {
    config = config || {};
    var uid = 'combo-' + (++comboId);
    var options = (config.options || []).slice();
    var optionMap = new Map();
    options.forEach(function (option) { optionMap.set(Number(option.value), option); });
    var selected = new Set();
    function readValues(value, reset) {
      if (reset) selected.clear();
      var list = value instanceof Set ? Array.from(value) : (value || []);
      list.forEach(function (entry) { selected.add(Number(entry)); });
    }
    readValues(config.value);
    var mobile = config.mobile === undefined
      ? !!(root.matchMedia && root.matchMedia('(max-width: 899px)').matches)
      : !!config.mobile;
    var wrapper = el('div', { className: 'ui-combo ui-combo-multi' + (config.className ? ' ' + config.className : '') });
    var chips = el('div', { className: 'ui-combo-chips' });
    var addLabel = config.addLabel || t('recipes.addIngredient');
    var addButton = el('button', {
      type: 'button', className: 'ui-combo-add', 'aria-haspopup': 'listbox',
      'aria-expanded': 'false', 'aria-controls': 'combo-list-' + uid, 'aria-label': addLabel,
      'data-focus': config.focusKey || null
    }, [
      el('span', { className: 'ui-combo-add-plus', 'aria-hidden': 'true' }, '+'),
      el('span', {}, addLabel)
    ]);
    var live = el('span', { className: 'visually-hidden', 'aria-live': 'polite' });
    wrapper.appendChild(chips);
    wrapper.appendChild(live);

    var popover = null;
    var listHost = null;
    var search = null;
    var sheetHandle = null;
    var sheetPanel = null;
    var sheetSearch = null;
    var sheetListHost = null;
    var outsideHandler = null;
    var query = '';
    var filtered = [];
    var rowOptions = [];
    var activeIndex = 0;
    var changedSinceOpen = false;

    function values() { return Array.from(selected); }

    function optionLabel(option) { return option ? String(option.label || '') : ''; }
    function optionMeta(option) {
      if (typeof config.meta === 'function') return config.meta(option) || '';
      return option && option.meta ? String(option.meta) : '';
    }
    function showLabel(count) {
      if (typeof config.showLabel === 'function') return config.showLabel(count);
      if (typeof config.showLabel === 'string') return config.showLabel.replace('{n}', i18n.n(count));
      return String(count);
    }
    function clearLabel() { return config.clearLabel || t('common.none'); }
    function removeLabel(name) {
      return typeof config.removeLabel === 'function' ? config.removeLabel(name) : name;
    }
    function countMatches() {
      return typeof config.count === 'function' ? Number(config.count(values())) || 0 : selected.size;
    }
    function updateCounts() {
      var label = showLabel(countMatches());
      [popover, sheetPanel].forEach(function (scope) {
        if (!scope) return;
        scope.querySelectorAll('[data-combo-count], [data-combo-live]').forEach(function (node) { node.textContent = label; });
      });
      live.textContent = label;
    }
    function highlighted(text, value) {
      var label = String(text);
      var needle = String(value || '').toLocaleLowerCase();
      if (!needle) return [document.createTextNode(label)];
      var index = label.toLocaleLowerCase().indexOf(needle);
      if (index === -1) return [document.createTextNode(label)];
      return [
        document.createTextNode(label.slice(0, index)),
        el('mark', {}, label.slice(index, index + needle.length)),
        document.createTextNode(label.slice(index + needle.length))
      ];
    }
    function renderChips() {
      chips.replaceChildren();
      options.forEach(function (option) {
        if (!selected.has(Number(option.value))) return;
        var label = optionLabel(option);
        chips.appendChild(el('span', { className: 'ui-combo-chip' }, [
          el('span', {}, label),
          el('button', {
            type: 'button', className: 'ui-combo-chip-x', 'aria-label': removeLabel(label),
            onClick: function (event) {
              event.stopPropagation();
              selected.delete(Number(option.value));
              changedSinceOpen = false;
              renderChips();
              updateCounts();
              if (typeof config.onChange === 'function') config.onChange(values());
            }
          }, icon('x', 12))
        ]));
      });
      chips.appendChild(addButton);
      addButton.classList.toggle('has-selection', selected.size > 0);
    }
    function filterOptions(value) {
      var normalized = util.normalizeSearch(value || '');
      if (!normalized) return options.slice();
      return options.filter(function (option) {
        return util.normalizeSearch(optionLabel(option)).indexOf(normalized) !== -1;
      });
    }
    function rowNode(option, index) {
      var checked = selected.has(Number(option.value));
      var row = el('button', {
        type: 'button',
        className: 'ui-combo-option is-multi' + (checked ? ' is-selected' : '') + (index === activeIndex ? ' is-active' : ''),
        role: 'option', 'aria-selected': String(checked), id: 'combo-opt-' + uid + '-' + index,
        onClick: function () {
          toggle(option);
          if (search) search.focus();
        }
      }, [
        el('span', { className: 'ui-combo-check', 'aria-hidden': 'true' }, checked ? icon('check', 12) : null),
        el('span', { className: 'ui-combo-option-tile', 'aria-hidden': 'true' },
          option.item ? spriteImage(option.item.icon, '', 20) : null),
        el('span', { className: 'ui-combo-option-label' }, highlighted(optionLabel(option), query)),
        el('span', { className: 'ui-combo-option-meta' }, optionMeta(option))
      ]);
      row.addEventListener('mousemove', function () {
        if (activeIndex === index) return;
        activeIndex = index;
        updateActive();
      });
      return row;
    }
    function sectionLabel(text) {
      return el('div', { className: 'ui-combo-section' }, text);
    }
    function emptyNode(value) {
      var title = typeof config.emptyTitle === 'function' ? config.emptyTitle(value) : (config.emptyTitle || t('recipes.ingredientNone', { query: value }));
      return el('div', { className: 'ui-combo-empty' }, [
        icon('moon', 28),
        el('strong', {}, title),
        config.emptyHint ? el('p', {}, config.emptyHint) : null
      ]);
    }
    function buildList(value) {
      query = value || '';
      filtered = filterOptions(query);
      rowOptions = [];
      activeIndex = 0;
      var list = el('div', {
        className: 'ui-combo-list is-multi', role: 'listbox', id: 'combo-list-' + uid,
        'aria-label': config.label || '', 'aria-multiselectable': 'true'
      });
      var groups = [];
      if (!filtered.length) {
        list.appendChild(emptyNode(query));
      } else if (query) {
        groups.push({ label: i18n.plural('recipes.nResults', filtered.length, { n: i18n.n(filtered.length) }), options: filtered });
      } else {
        var selectedOptions = options.filter(function (option) { return selected.has(Number(option.value)); });
        var rest = options.filter(function (option) { return !selected.has(Number(option.value)); });
        if (selectedOptions.length) {
          groups.push({ label: t('recipes.selectedN', { n: i18n.n(selectedOptions.length) }), options: selectedOptions });
        }
        groups.push({ label: t('recipes.mostUsed', { n: i18n.n(options.length) }), options: rest });
      }
      groups.forEach(function (group) {
        list.appendChild(sectionLabel(group.label));
        group.options.forEach(function (option) {
          rowOptions.push(option);
          list.appendChild(rowNode(option, rowOptions.length - 1));
        });
      });
      if (search) search.setAttribute('aria-activedescendant', rowOptions.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
      if (sheetSearch) sheetSearch.setAttribute('aria-activedescendant', rowOptions.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
      return list;
    }
    function updateActive() {
      var list = listHost || sheetListHost;
      if (!list) return;
      Array.from(list.querySelectorAll('.ui-combo-option')).forEach(function (row, index) {
        row.classList.toggle('is-active', index === activeIndex);
        if (index === activeIndex) row.scrollIntoView({ block: 'nearest' });
      });
      var input = sheetSearch || search;
      if (input) input.setAttribute('aria-activedescendant', rowOptions.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
    }
    function moveActive(step) {
      if (!rowOptions.length) return;
      activeIndex = (activeIndex + step + rowOptions.length) % rowOptions.length;
      updateActive();
    }
    function toggle(option) {
      if (!option) return;
      var id = Number(option.value);
      if (selected.has(id)) selected.delete(id); else selected.add(id);
      changedSinceOpen = true;
      renderChips();
      var value = sheetSearch ? sheetSearch.value : (search ? search.value : '');
      if (listHost) {
        listHost.replaceChildren(buildList(value));
        updateActive();
      }
      if (sheetListHost) {
        sheetListHost.replaceChildren(buildList(value));
        updateActive();
      }
      updateCounts();
    }
    function toggleActive() {
      if (!rowOptions.length) return;
      toggle(rowOptions[activeIndex] || rowOptions[0]);
    }
    function handleKey(event) {
      if (event.key === 'ArrowDown') { event.preventDefault(); moveActive(1); return; }
      if (event.key === 'ArrowUp') { event.preventDefault(); moveActive(-1); return; }
      if (event.key === 'Home') { event.preventDefault(); activeIndex = 0; updateActive(); return; }
      if (event.key === 'End') { event.preventDefault(); activeIndex = Math.max(0, rowOptions.length - 1); updateActive(); return; }
      if (event.key === ' ') {
        var input = event.currentTarget;
        if (!String(input && input.value || '').trim()) { event.preventDefault(); toggleActive(); }
        return;
      }
      if (event.key === 'Enter') { event.preventDefault(); toggleActive(); return; }
      if (event.key === 'Escape') {
        event.preventDefault();
        if (sheetHandle) sheetHandle.close();
        else closePopover(true);
      }
    }
    function clearSelection() {
      if (!selected.size) return;
      selected.clear();
      changedSinceOpen = true;
      renderChips();
      if (listHost) listHost.replaceChildren(buildList(search ? search.value : ''));
      if (sheetListHost) sheetListHost.replaceChildren(buildList(sheetSearch ? sheetSearch.value : ''));
      updateCounts();
      if (search) search.focus();
      if (sheetSearch) sheetSearch.focus();
    }
    function footer() {
      var clear = el('button', {
        type: 'button', className: 'ui-combo-clear', onClick: clearSelection
      }, clearLabel());
      var show = el('button', {
        type: 'button', className: 'ui-combo-show', 'data-combo-count': '',
        onClick: function () { applyAndClose(); }
      }, showLabel(countMatches()));
      var liveCount = el('span', { className: 'visually-hidden', 'aria-live': 'polite', 'data-combo-live': '' }, showLabel(countMatches()));
      return el('div', { className: 'ui-combo-multi-footer' }, [clear, show, liveCount]);
    }
    function closePopover(focusTrigger) {
      if (!popover) return;
      var shouldApply = changedSinceOpen;
      changedSinceOpen = false;
      popover.remove();
      popover = null;
      listHost = null;
      search = null;
      wrapper.classList.remove('is-open');
      addButton.setAttribute('aria-expanded', 'false');
      if (outsideHandler) document.removeEventListener('pointerdown', outsideHandler, true);
      outsideHandler = null;
      if (activeComboClose === closePopover) activeComboClose = null;
      if (shouldApply && typeof config.onChange === 'function') config.onChange(values());
      else if (focusTrigger) addButton.focus();
    }
    function applyAndClose() {
      if (sheetHandle) {
        var handle = sheetHandle;
        var shouldApply = changedSinceOpen;
        changedSinceOpen = false;
        if (shouldApply && typeof config.onChange === 'function') config.onChange(values());
        if (handle) handle.close();
        return;
      }
      closePopover(false);
    }
    function openPopover() {
      if (popover) return;
      if (activeComboClose) activeComboClose();
      if (mobile) { openMobileSheet(); return; }
      wrapper.classList.add('is-open');
      addButton.setAttribute('aria-expanded', 'true');
      search = el('input', {
        type: 'search', className: 'ui-combo-search', role: 'combobox', 'aria-autocomplete': 'list',
        placeholder: config.searchPlaceholder || t('common.search'),
        'aria-label': config.searchLabel || config.label || t('common.search'),
        'aria-controls': 'combo-list-' + uid, 'aria-expanded': 'true', 'aria-activedescendant': ''
      });
      listHost = el('div', { className: 'ui-combo-list-host' });
      search.addEventListener('input', function () {
        listHost.replaceChildren(buildList(search.value));
        search.setAttribute('aria-activedescendant', rowOptions.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
      });
      search.addEventListener('keydown', handleKey);
      var footerNode = footer();
      popover = el('div', { className: 'ui-combo-popover is-multi' }, [
        el('label', { className: 'ui-combo-search-pill' }, [icon('search', 16), search]),
        listHost,
        footerNode
      ]);
      listHost.replaceChildren(buildList(''));
      wrapper.appendChild(popover);
      activeComboClose = function () { closePopover(false); };
      outsideHandler = function (event) {
        if (!wrapper.isConnected) { closePopover(false); return; }
        if (!wrapper.contains(event.target)) closePopover(false);
      };
      document.addEventListener('pointerdown', outsideHandler, true);
      search.focus();
      updateCounts();
    }
    function openMobileSheet() {
      if (sheetHandle) return;
      wrapper.classList.add('is-open');
      addButton.setAttribute('aria-expanded', 'true');
      sheetSearch = el('input', {
        type: 'search', className: 'ui-combo-search', role: 'combobox', 'aria-autocomplete': 'list',
        placeholder: config.searchPlaceholder || t('common.search'),
        'aria-label': config.searchLabel || config.label || t('common.search'),
        'aria-controls': 'combo-list-' + uid, 'aria-expanded': 'true', 'aria-activedescendant': ''
      });
      sheetListHost = el('div', { className: 'ui-combo-sheet-list' });
      sheetSearch.addEventListener('input', function () {
        sheetListHost.replaceChildren(buildList(sheetSearch.value));
        sheetSearch.setAttribute('aria-activedescendant', rowOptions.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
      });
      sheetSearch.addEventListener('keydown', handleKey);
      var body = el('div', { className: 'ui-combo-sheet' }, [
        el('label', { className: 'ui-combo-search-pill' }, [icon('search', 16), sheetSearch]),
        sheetListHost,
        footer()
      ]);
      sheetListHost.replaceChildren(buildList(''));
      sheetHandle = sheet({
        title: config.sheetTitle || config.label || t('recipes.iHave'),
        content: body,
        panelClass: 'ui-combo-sheet-panel is-multi',
        stack: true,
        back: true,
        backLabel: config.backLabel || t('common.back'),
        initialFocus: '.ui-combo-search',
        onClose: function () {
          var shouldApply = changedSinceOpen;
          changedSinceOpen = false;
          sheetHandle = null;
          sheetPanel = null;
          sheetSearch = null;
          sheetListHost = null;
          wrapper.classList.remove('is-open');
          addButton.setAttribute('aria-expanded', 'false');
          if (shouldApply && typeof config.onChange === 'function') config.onChange(values());
        }
      });
      sheetPanel = sheetHandle.panel;
      updateCounts();
    }
    addButton.addEventListener('click', function () {
      if (sheetHandle) return;
      if (popover) closePopover(true);
      else openPopover();
    });
    addButton.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!popover && !sheetHandle) openPopover();
      } else if (event.key === 'Escape') {
        closePopover(false);
      }
    });
    renderChips();
    updateCounts();
    wrapper.getValues = function () { return values(); };
    wrapper.setValues = function (next) {
      readValues(next, true);
      renderChips();
      if (listHost) listHost.replaceChildren(buildList(search ? search.value : ''));
      if (sheetListHost) sheetListHost.replaceChildren(buildList(sheetSearch ? sheetSearch.value : ''));
      updateCounts();
    };
    wrapper.open = function () {
      if (mobile) openMobileSheet(); else openPopover();
    };
    wrapper.close = function () {
      if (sheetHandle) sheetHandle.close(); else closePopover(false);
    };
    return wrapper;
  }

  function combobox(config) {
    config = config || {};
    if (config.multiple) return multiCombobox(config);
    var uid = 'combo-' + (++comboId);
    var wrapper = el('div', { className: 'ui-combo' + (config.className ? ' ' + config.className : '') });
    var options = (config.options || []).slice();
    var value = config.value;
    var mobile = config.mobile === undefined
      ? !!(root.matchMedia && root.matchMedia('(max-width: 899px)').matches)
      : !!config.mobile;
    var filtered = options.slice();
    var activeIndex = 0;
    var popover = null;
    var currentList = null;
    var outsideHandler = null;
    var sheetHandle = null;
    var sheetSearch = null;
    var sheetListHost = null;
    var trigger = el('button', {
      type: 'button', className: 'ui-combo-trigger', role: 'combobox',
      'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': 'combo-list-' + uid
    });
    wrapper.appendChild(trigger);

    function optionLabel(option) { return option ? String(option.label || '') : ''; }
    function optionMeta(option) {
      if (typeof config.meta === 'function') return config.meta(option) || '';
      return option && option.meta ? String(option.meta) : '';
    }
    function optionIcon(option) {
      if (typeof config.optionIcon === 'function') return config.optionIcon(option) || null;
      return config.optionIcon || (option && option.icon) || null;
    }
    function selectedOption() {
      return options.find(function (option) { return String(option.value) === String(value); }) || null;
    }
    function updateTrigger() {
      var option = selectedOption();
      trigger.replaceChildren(
        icon(config.icon || 'pin', 18),
        el('span', { className: 'ui-combo-value' }, optionLabel(option)),
        el('span', { className: 'ui-combo-meta' }, optionMeta(option)),
        icon('chevDown', 16)
      );
      trigger.classList.toggle('is-any', !option || String(option.value) === 'all');
      trigger.setAttribute('aria-label', (config.label ? config.label + ': ' : '') + optionLabel(option));
    }
    function filterOptions(query) {
      var normalized = util.normalizeSearch(query || '');
      if (!normalized) return options.slice();
      return options.filter(function (option) {
        return util.normalizeSearch(optionLabel(option)).indexOf(normalized) !== -1;
      });
    }
    function highlighted(label, query) {
      var text = String(label);
      if (!query || config.highlight === false) return [document.createTextNode(text)];
      var index = text.toLocaleLowerCase().indexOf(String(query).toLocaleLowerCase());
      if (index === -1) return [document.createTextNode(text)];
      return [
        document.createTextNode(text.slice(0, index)),
        el('mark', {}, text.slice(index, index + query.length)),
        document.createTextNode(text.slice(index + query.length))
      ];
    }
    function emptyStateNode(query) {
      return el('div', { className: 'ui-combo-empty' }, [
        icon('moon', 28),
        el('strong', {}, typeof config.emptyTitle === 'function' ? config.emptyTitle(query) : (config.emptyTitle || '')),
        config.emptyHint ? el('p', {}, config.emptyHint) : null
      ]);
    }
    function buildList(query) {
      filtered = filterOptions(query);
      if (!query && filtered.length) {
        var selectedIndex = filtered.findIndex(function (option) { return String(option.value) === String(value); });
        if (selectedIndex !== -1) activeIndex = selectedIndex;
      }
      if (activeIndex >= filtered.length) activeIndex = Math.max(0, filtered.length - 1);
      var list = el('div', {
        className: 'ui-combo-list', role: 'listbox', id: 'combo-list-' + uid,
        'aria-label': config.label || ''
      });
      if (!filtered.length) {
        list.appendChild(emptyStateNode(query));
      } else {
        if (query && typeof config.resultsLabel === 'function') {
          list.appendChild(el('div', { className: 'ui-combo-results' }, config.resultsLabel(filtered.length)));
        }
        filtered.forEach(function (option, index) {
          var selected = String(option.value) === String(value);
          var row = el('button', {
            type: 'button',
            className: 'ui-combo-option' + (selected ? ' is-selected' : '') + (index === activeIndex ? ' is-active' : ''),
            role: 'option', 'aria-selected': String(selected), id: 'combo-opt-' + uid + '-' + index,
            onClick: function () { choose(option); }
          }, [
            optionIcon(option) ? el('span', { className: 'ui-combo-option-icon', 'aria-hidden': 'true' }, icon(optionIcon(option), 18)) : el('span', { className: 'ui-combo-radio', 'aria-hidden': 'true' }),
            el('span', { className: 'ui-combo-option-label' }, highlighted(optionLabel(option), query)),
            el('span', { className: 'ui-combo-option-meta' }, optionMeta(option))
          ]);
          row.addEventListener('mousemove', function () {
            if (activeIndex === index) return;
            activeIndex = index;
            updateActive();
          });
          list.appendChild(row);
        });
      }
      currentList = list;
      var activeInput = sheetSearch || (popover && popover.querySelector('.ui-combo-search'));
      if (activeInput) activeInput.setAttribute('aria-activedescendant', filtered.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
      return list;
    }
    function updateActive() {
      if (!currentList) return;
      Array.from(currentList.querySelectorAll('.ui-combo-option')).forEach(function (row, index) {
        row.classList.toggle('is-active', index === activeIndex);
        if (index === activeIndex) row.scrollIntoView({ block: 'nearest' });
      });
      var activeInput = sheetSearch || (popover && popover.querySelector('.ui-combo-search'));
      if (activeInput) activeInput.setAttribute('aria-activedescendant', filtered.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
    }
    function moveActive(step) {
      if (!filtered.length) return;
      activeIndex = (activeIndex + step + filtered.length) % filtered.length;
      updateActive();
    }
    function handleKey(event) {
      if (event.key === 'ArrowDown') { event.preventDefault(); moveActive(1); return; }
      if (event.key === 'ArrowUp') { event.preventDefault(); moveActive(-1); return; }
      if (event.key === 'Home') { event.preventDefault(); activeIndex = 0; updateActive(); return; }
      if (event.key === 'End') { event.preventDefault(); activeIndex = Math.max(0, filtered.length - 1); updateActive(); return; }
      if (event.key === 'Enter') {
        if (!filtered.length) return;
        event.preventDefault();
        choose(filtered[activeIndex] || filtered[0]);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        if (sheetHandle) sheetHandle.close();
        else closePopover(true);
      }
    }
    function choose(option) {
      if (!option) return;
      var changed = String(value) !== String(option.value);
      value = option.value;
      updateTrigger();
      if (changed && typeof config.onChange === 'function') config.onChange(option.value);
      if (sheetHandle) {
        if (sheetListHost && sheetSearch) {
          sheetListHost.replaceChildren(buildList(sheetSearch.value));
          sheetSearch.focus();
        }
      } else {
        closePopover(true);
      }
    }
    function closePopover(focusTrigger) {
      if (!popover) return;
      popover.remove();
      popover = null;
      currentList = null;
      wrapper.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      if (outsideHandler) document.removeEventListener('pointerdown', outsideHandler, true);
      outsideHandler = null;
      if (activeComboClose === closePopover) activeComboClose = null;
      if (focusTrigger) trigger.focus();
    }
    function openPopover() {
      if (popover) return;
      if (activeComboClose) activeComboClose();
      wrapper.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      var search = el('input', {
        type: 'search', className: 'ui-combo-search',
        placeholder: config.searchPlaceholder || t('common.search'),
        'aria-label': config.searchLabel || config.label || t('common.search'),
        'aria-controls': 'combo-list-' + uid, 'aria-activedescendant': ''
      });
      var listHost = el('div', { className: 'ui-combo-list-host' });
      search.addEventListener('input', function () {
        listHost.replaceChildren(buildList(search.value));
        search.setAttribute('aria-activedescendant', filtered.length ? 'combo-opt-' + uid + '-' + activeIndex : '');
      });
      search.addEventListener('keydown', handleKey);
      popover = el('div', { className: 'ui-combo-popover' }, [
        el('label', { className: 'ui-combo-search-pill' }, [icon('search', 16), search]),
        listHost,
        config.hints ? el('div', { className: 'ui-combo-footer' }, config.hints) : null
      ]);
      listHost.replaceChildren(buildList(''));
      wrapper.appendChild(popover);
      activeComboClose = closePopover;
      outsideHandler = function (event) {
        if (!wrapper.isConnected) { closePopover(false); return; }
        if (!wrapper.contains(event.target)) closePopover(false);
      };
      document.addEventListener('pointerdown', outsideHandler, true);
      search.focus();
      search.select();
    }
    function openMobileSheet() {
      if (sheetHandle) return;
      wrapper.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      sheetSearch = el('input', {
        type: 'search', className: 'ui-combo-search',
        placeholder: config.searchPlaceholder || t('common.search'),
        'aria-label': config.searchLabel || config.label || t('common.search'),
        'aria-controls': 'combo-list-' + uid, 'aria-activedescendant': ''
      });
      sheetListHost = el('div', { className: 'ui-combo-sheet-list' });
      sheetSearch.addEventListener('input', function () {
        sheetListHost.replaceChildren(buildList(sheetSearch.value));
      });
      sheetSearch.addEventListener('keydown', handleKey);
      var done = button(config.doneLabel || t('common.close'), function () {
        if (sheetHandle) sheetHandle.close();
      }, { className: 'ui-combo-done' });
      var body = el('div', { className: 'ui-combo-sheet' }, [
        el('label', { className: 'ui-combo-search-pill' }, [icon('search', 16), sheetSearch]),
        sheetListHost,
        el('div', { className: 'ui-combo-sheet-footer' }, done)
      ]);
      sheetListHost.replaceChildren(buildList(''));
      sheetHandle = sheet({
        title: config.sheetTitle || config.label || '',
        content: body,
        panelClass: 'ui-combo-sheet-panel',
        stack: true,
        initialFocus: '.ui-combo-search',
        onClose: function () {
          sheetHandle = null;
          sheetSearch = null;
          sheetListHost = null;
          currentList = null;
          wrapper.classList.remove('is-open');
          trigger.setAttribute('aria-expanded', 'false');
        }
      });
    }
    trigger.addEventListener('click', function () {
      if (sheetHandle) return;
      if (popover) closePopover(false);
      else if (mobile) openMobileSheet();
      else openPopover();
    });
    trigger.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (mobile) openMobileSheet(); else openPopover();
      } else if (event.key === 'Escape') {
        closePopover(false);
      }
    });
    updateTrigger();
    wrapper.setValue = function (next) {
      value = next;
      updateTrigger();
      if (popover) {
        var host = popover.querySelector('.ui-combo-list-host');
        var search = popover.querySelector('.ui-combo-search');
        if (host) host.replaceChildren(buildList(search ? search.value : ''));
      }
      if (sheetHandle && sheetListHost && sheetSearch) {
        sheetListHost.replaceChildren(buildList(sheetSearch.value));
      }
    };
    wrapper.open = function () {
      if (mobile) openMobileSheet(); else openPopover();
    };
    wrapper.close = function () {
      if (sheetHandle) sheetHandle.close(); else closePopover(false);
    };
    return wrapper;
  }

  function seasonChips(config) {
    config = config || {};
    var wrapper = el('div', {
      className: 'season-chips ui-season-chips' + (config.className ? ' ' + config.className : ''),
      role: 'group', 'aria-label': config.label || ''
    });
    var buttons = [];
    var entries = [];
    if (config.includeAny !== false) entries.push({ value: null, label: config.anyLabel || t('common.any') });
    (config.seasons || []).forEach(function (season) {
      entries.push({ value: season, season: season, label: t('season.' + season) });
    });
    function setValue(next) {
      buttons.forEach(function (buttonNode) {
        var active = String(buttonNode.__seasonValue) === String(next);
        buttonNode.setAttribute('aria-pressed', String(active));
        buttonNode.classList.toggle('is-selected', active);
      });
      wrapper.__seasonValue = next;
    }
    entries.forEach(function (entry) {
      var buttonNode = el('button', {
        type: 'button',
        className: 'season-chip' + (entry.season ? ' ui-season-chip' : ' ui-season-chip-any'),
        'aria-pressed': 'false',
        onClick: function () {
          setValue(entry.value);
          if (typeof config.onChange === 'function') config.onChange(entry.value);
        }
      }, [
        entry.season ? el('span', {
          className: 'season-dot', 'aria-hidden': 'true',
          style: '--season-color:var(--season-' + entry.season + ')'
        }) : null,
        el('span', {}, entry.label)
      ]);
      buttonNode.__seasonValue = entry.value;
      buttons.push(buttonNode);
      wrapper.appendChild(buttonNode);
    });
    wrapper.setValue = setValue;
    wrapper.setValue(config.value === undefined ? null : config.value);
    return wrapper;
  }

  function timeControl(config) {
    config = config || {};
    var mode = config.mode === 'pick' ? 'pick' : 'any';
    var hour = Number(config.hour);
    if (!Number.isFinite(hour)) hour = 10;
    hour = Math.max(0, Math.min(23, Math.round(hour)));
    var frame = null;
    function clock(value) { return String(value) + ':00'; }
    var wrapper = el('div', { className: 'ui-time' + (config.className ? ' ' + config.className : '') });
    var valueNode = el('span', { className: 'ui-hour-value' }, clock(hour));
    var input = el('input', {
      type: 'range', className: 'ui-hour-input', min: '0', max: '23', step: '1',
      value: String(hour), 'aria-label': config.hourLabel || config.label || '',
      'aria-valuetext': clock(hour)
    });
    var slider = el('div', { className: 'ui-hour-slider' }, [
      el('div', { className: 'ui-hour-head' }, [
        el('span', { className: 'ui-hour-caption' }, config.hourLabel || ''),
        valueNode
      ]),
      input,
      el('div', { className: 'ui-hour-ticks', 'aria-hidden': 'true' }, ['0', '6', '12', '18', '24'].map(function (label) {
        return el('span', {}, label);
      }))
    ]);
    function paint() {
      valueNode.textContent = clock(hour);
      input.value = String(hour);
      input.style.setProperty('--hour-pct', (hour / 23 * 100) + '%');
      input.setAttribute('aria-valuetext', clock(hour));
    }
    function schedule() {
      if (frame !== null) return;
      var raf = root.requestAnimationFrame || function (callback) { return setTimeout(callback, 16); };
      frame = raf(function () {
        frame = null;
        if (typeof config.onChange === 'function') config.onChange(mode, hour);
      });
    }
    function setHour(next, notify) {
      var parsed = Number(next);
      if (!Number.isFinite(parsed)) return;
      hour = Math.max(0, Math.min(23, Math.round(parsed)));
      paint();
      if (notify) schedule();
    }
    var seg = segmented({
      options: [
        { value: 'any', label: config.anyLabel || t('common.any') },
        { value: 'pick', label: config.pickLabel || t('common.yes') }
      ],
      value: mode,
      label: config.label || '',
      onChange: function (next) {
        setMode(next, false);
        schedule();
      }
    });
    function setMode(next, notify) {
      mode = next === 'pick' ? 'pick' : 'any';
      seg.setValue(mode);
      slider.hidden = mode !== 'pick';
      wrapper.classList.toggle('is-picking', mode === 'pick');
      if (notify) schedule();
    }
    input.addEventListener('input', function () {
      setHour(input.value, true);
    });
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
      event.preventDefault();
      setHour(hour + (event.key === 'PageUp' ? 3 : -3), true);
    });
    wrapper.appendChild(el('div', { className: 'ui-time-top' }, [
      el('span', { className: 'ui-time-label' }, config.label || ''),
      seg
    ]));
    wrapper.appendChild(slider);
    wrapper.setMode = function (next, notify) { setMode(next, notify); };
    wrapper.setHour = function (next, notify) { setHour(next, notify); };
    wrapper.getMode = function () { return mode; };
    wrapper.getHour = function () { return hour; };
    setMode(mode, false);
    paint();
    return wrapper;
  }

  function collapsible(title, content, open) {
    return el('details', { className: 'collapsible', open: !!open }, [el('summary', {}, title), el('div', { className: 'collapsible-body' }, content)]);
  }

  function pager(page, pages, onChange) {
    if (pages <= 1) return null;
    return el('nav', { className: 'pager', 'aria-label': t('table.pagination') }, [
      button(t('common.previous'), function () { onChange(Math.max(0, page - 1)); }, { disabled: page <= 0 }),
      el('span', {}, t('table.page', { page: i18n.n(page + 1), pages: i18n.n(pages) })),
      button(t('common.next'), function () { onChange(Math.min(pages - 1, page + 1)); }, { disabled: page >= pages - 1 })
    ]);
  }

  function table(config) {
    var wrapper = el('div', { className: 'data-table-wrap' + (config.cards ? ' data-table-cards-wrap' : '') });
    var state = { sort: config.sort || null, direction: 1, page: 0, query: '' };
    var size = config.pageSize || (config.rows.length > 300 ? 100 : config.rows.length || 1);
    if (config.filterable) {
      var filter = el('input', {
        type: 'search', className: 'table-filter', placeholder: t('table.filterPlaceholder'), 'aria-label': t('table.filterLabel'),
        onInput: util.debounce(function () { state.query = util.normalizeSearch(filter.value); state.page = 0; draw(); }, 150)
      });
      wrapper.appendChild(filter);
    }
    var cardSortSelect = null;
    var cardDirection = null;
    if (config.cards) {
      var sortableColumns = config.columns.filter(function (column) { return column.sortable !== false; });
      cardSortSelect = el('select', { 'aria-label': t('table.sortByMobile'), onChange: function () {
        state.sort = cardSortSelect.value;
        state.direction = 1;
        state.page = 0;
        draw();
      } }, sortableColumns.map(function (column) { return el('option', { value: column.id, selected: column.id === state.sort }, column.label); }));
      cardDirection = button('', function () { state.direction *= -1; state.page = 0; draw(); }, { className: 'card-sort-direction' });
      wrapper.appendChild(el('div', { className: 'card-sort-controls' }, [
        el('label', {}, [el('span', {}, t('table.sortByMobile')), cardSortSelect]),
        cardDirection
      ]));
    }
    var host = el('div', { className: 'table-scroll' });
    var pagerHost = el('div');
    wrapper.appendChild(host);
    wrapper.appendChild(pagerHost);

    function draw() {
      if (cardSortSelect) cardSortSelect.value = state.sort || '';
      if (cardDirection) {
        var directionLabel = state.direction === 1 ? t('table.sortAscending') : t('table.sortDescending');
        cardDirection.textContent = directionLabel;
        cardDirection.setAttribute('aria-label', t('table.sortDirection', { direction: directionLabel }));
      }
      var rows = config.rows.slice();
      if (state.query) rows = rows.filter(function (row) { return util.normalizeSearch(config.filterText ? config.filterText(row) : JSON.stringify(row)).indexOf(state.query) !== -1; });
      if (state.sort) {
        var column = config.columns.find(function (entry) { return entry.id === state.sort; });
        if (column) rows.sort(function (a, b) {
          var av = column.sortValue ? column.sortValue(a) : a[column.id];
          var bv = column.sortValue ? column.sortValue(b) : b[column.id];
          return util.compareValues(av, bv) * state.direction;
        });
      }
      var pages = Math.max(1, Math.ceil(rows.length / size));
      state.page = Math.min(state.page, pages - 1);
      var shown = rows.slice(state.page * size, state.page * size + size);
      var tableNode = el('table', { className: 'data-table ' + (config.cards ? 'table--cards ' : '') + (config.className || ''), role: config.cards ? 'table' : null });
      var headerRow = el('tr', { role: config.cards ? 'row' : null });
      config.columns.forEach(function (column) {
        var header = el('th', { scope: 'col', className: column.className || '', role: config.cards ? 'columnheader' : null, 'aria-sort': config.cards && state.sort === column.id ? (state.direction === 1 ? 'ascending' : 'descending') : null });
        if (column.sortable === false) header.appendChild(document.createTextNode(column.label));
        else header.appendChild(el('button', {
          type: 'button', className: 'sort-button', 'aria-label': t('table.sortBy', { name: column.label }),
          onClick: function () {
            if (state.sort === column.id) state.direction *= -1;
            else { state.sort = column.id; state.direction = 1; }
            state.page = 0; draw();
          }
        }, column.label));
        headerRow.appendChild(header);
      });
      tableNode.appendChild(el('thead', { role: config.cards ? 'rowgroup' : null }, headerRow));
      var body = el('tbody', { role: config.cards ? 'rowgroup' : null });
      shown.forEach(function (row) {
        var rowNode = el('tr', { role: config.cards ? 'row' : null });
        config.columns.forEach(function (column) { rowNode.appendChild(el('td', { className: column.className || '', role: config.cards ? 'cell' : null, 'data-label': config.cards ? column.label : null }, column.render ? column.render(row) : rawValue(row[column.id]))); });
        body.appendChild(rowNode);
      });
      tableNode.appendChild(body);
      host.replaceChildren(tableNode);
      pagerHost.replaceChildren();
      var paging = pager(state.page, pages, function (page) { state.page = page; draw(); });
      if (paging) pagerHost.appendChild(paging);
      if (!shown.length) host.replaceChildren(emptyState('noResults'));
    }
    draw();
    return wrapper;
  }

  function clearSelected() {
    if (!selectedTrigger) return;
    selectedTrigger.classList.remove('is-selected');
    selectedTrigger.removeAttribute('aria-current');
    selectedTrigger = null;
  }

  function closeCurrentDialog() {
    if (!openDialog) return;
    openDialog.remove(); openDialog = null;
    document.body.classList.remove('dialog-open');
    clearSelected();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    lastFocus = null;
  }

  function showDialog(title, content, trigger, options) {
    options = options || {};
    closeCurrentDialog();
    lastFocus = trigger || document.activeElement;
    var titleId = 'dialog-title-' + Date.now();
    var headingNode = options.heading || heading(2, title);
    var titleNode = headingNode.tagName === 'H2' ? headingNode : headingNode.querySelector('h2');
    if (titleNode) titleNode.id = titleId;
    var closeButton = button('', closeCurrentDialog, { className: 'icon-button dialog-close', 'aria-label': t('common.close') });
    closeButton.appendChild(icon('x', 20));
    var panel = el('div', { className: 'dialog-panel' + (options.panelClass ? ' ' + options.panelClass : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [
      el('div', { className: 'dialog-grab', 'aria-hidden': 'true' }, el('span', {})),
      el('div', { className: 'dialog-header' + (options.headerClass ? ' ' + options.headerClass : '') }, [headingNode, closeButton]),
      el('div', { className: 'dialog-body' }, content)
    ]);
    var overlay = el('div', { className: 'dialog-overlay', onMouseDown: function (event) { if (event.target === overlay) closeCurrentDialog(); } }, panel);
    overlay.addEventListener('click', function (event) {
      var target = event.target && event.target.closest ? event.target.closest('a[href^="#/"]') : null;
      if (target) closeCurrentDialog();
    });
    overlay.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); closeCurrentDialog(); return; }
      if (event.key !== 'Tab') return;
      var focusable = Array.from(panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) return;
      var first = focusable[0]; var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    document.body.appendChild(overlay); document.body.classList.add('dialog-open'); openDialog = overlay;
    var initial = panel.querySelector('button,a,input,select,[tabindex="0"]');
    if (initial) initial.focus();
  }

  function removeSheet(entry, restoreFocus) {
    var index = sheetStack.indexOf(entry);
    if (index === -1) return;
    sheetStack.splice(index, 1);
    entry.overlay.remove();
    if (!sheetStack.length) document.body.classList.remove('sheet-open');
    if (restoreFocus !== false && entry.lastFocus && document.contains(entry.lastFocus)) entry.lastFocus.focus();
    if (typeof entry.onClose === 'function') entry.onClose();
  }

  function closeSheet() {
    var last = sheetStack[sheetStack.length - 1];
    while (sheetStack.length) removeSheet(sheetStack[sheetStack.length - 1], false);
    if (last && last.lastFocus && document.contains(last.lastFocus)) last.lastFocus.focus();
  }

  function sheet(config) {
    config = config || {};
    if (!config.stack) closeSheet();
    var entry = {
      overlay: null,
      lastFocus: document.activeElement,
      onClose: config.onClose
    };
    var title = config.title || '';
    var titleId = 'sheet-title-' + (++sheetId);
    var closeButton = button(t('common.close'), function () { removeSheet(entry, true); }, { className: 'sheet-close icon-button' });
    closeButton.replaceChildren(icon('x', 20));
    closeButton.setAttribute('aria-label', t('common.close'));
    var backButton = null;
    if (config.back) {
      backButton = button(t('common.back'), function () { removeSheet(entry, true); }, { className: 'sheet-back icon-button' });
      backButton.replaceChildren(icon('chev', 20));
      backButton.setAttribute('aria-label', config.backLabel || t('common.back'));
    }
    var grab = el('div', { className: 'sheet-grab', 'aria-hidden': 'true' }, el('span', {}));
    var headerChildren = [];
    if (backButton) headerChildren.push(backButton);
    headerChildren.push(heading(2, title, 'sheet-title'));
    if (config.action) headerChildren.push(config.action);
    if (!backButton) headerChildren.push(closeButton);
    var panel = el('div', {
      className: 'sheet-panel' + (config.panelClass ? ' ' + config.panelClass : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1'
    }, [
      grab,
      el('div', { className: 'sheet-header' + (backButton ? ' has-back' : '') }, headerChildren),
      el('div', { className: 'sheet-body' }, config.content || null)
    ]);
    panel.querySelector('.sheet-title').id = titleId;
    var overlay = el('div', {
      className: 'sheet-overlay',
      onMouseDown: function (event) { if (event.target === overlay) removeSheet(entry, true); }
    }, panel);
    entry.overlay = overlay;
    overlay.style.zIndex = String(120 + sheetStack.length);
    overlay.addEventListener('keydown', function (event) {
      if (sheetStack[sheetStack.length - 1] !== entry) return;
      if (event.key === 'Escape') { event.preventDefault(); removeSheet(entry, true); return; }
      if (event.key !== 'Tab') return;
      var focusable = Array.from(panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) { event.preventDefault(); panel.focus(); return; }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    var drag = { active: false, startY: 0, distance: 0 };
    function resetDrag() {
      panel.style.transform = '';
      panel.style.transition = '';
      drag.active = false;
      drag.distance = 0;
    }
    panel.querySelectorAll('.sheet-grab, .sheet-header').forEach(function (handle) {
      handle.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        drag.active = true;
        drag.startY = event.clientY;
        drag.distance = 0;
        panel.style.transition = 'none';
      });
    });
    panel.addEventListener('pointermove', function (event) {
      if (!drag.active) return;
      drag.distance = Math.max(0, event.clientY - drag.startY);
      panel.style.transform = 'translateY(' + drag.distance + 'px)';
    });
    function endDrag() {
      if (!drag.active) return;
      var shouldClose = drag.distance > 90;
      resetDrag();
      if (shouldClose) removeSheet(entry, true);
    }
    panel.addEventListener('pointerup', endDrag);
    panel.addEventListener('pointercancel', endDrag);
    document.body.appendChild(overlay);
    document.body.classList.add('sheet-open');
    sheetStack.push(entry);
    var initial = (config.initialFocus && panel.querySelector(config.initialFocus)) ||
      panel.querySelector('.sheet-close') || panel.querySelector('button,a,input,[tabindex="0"]');
    if (initial) initial.focus();
    return { close: function () { removeSheet(entry, true); }, panel: panel };
  }

  function relationList(entries, render, emptyKind) {
    if (!entries || !entries.length) return emptyState(emptyKind || 'notYet');
    return el('ul', { className: 'relation-list' }, entries.map(function (entry) { return el('li', {}, render(entry)); }));
  }

  function characterAvatar(character) {
    var source = character ? util.thumb('portrait', character.portrait) : null;
    function fallback() {
      return el('span', {
        className: 'idlg-who-avatar idlg-who-avatar-fallback',
        'aria-hidden': 'true'
      }, icon('users', 18));
    }
    if (!source) return fallback();
    var image = el('img', {
      className: 'idlg-who-avatar', src: source, alt: '', width: 40, height: 40,
      loading: 'lazy', decoding: 'async'
    });
    image.addEventListener('error', function () { image.replaceWith(fallback()); }, { once: true });
    return image;
  }

  function whoGroup(reaction, entries) {
    return el('div', { className: 'idlg-who-group idlg-who-group-' + reaction }, [
      el('h4', { className: 'idlg-who-label' }, [
        el('span', { className: 'idlg-who-dot', 'aria-hidden': 'true' }),
        el('span', {}, reactionByLabel(reaction))
      ]),
      el('div', { className: 'idlg-who-people' }, entries.map(function (entry) {
        var entryCharacter = store.getCharacter(entry.characterId);
        var name = entryCharacter ? String(entryCharacter.name) : t('common.unknown');
        return link('#/characters/' + entry.characterId, [
          characterAvatar(entryCharacter),
          el('span', { className: 'idlg-who-name' }, name)
        ], 'idlg-who-person');
      }))
    ]);
  }

  function whoSection(title, iconName, reactions, groups) {
    var active = reactions.filter(function (reaction) {
      return groups[reaction] && groups[reaction].length;
    });
    if (!active.length) return null;
    return el('div', { className: 'idlg-section idlg-who-section' }, [
      el('h3', { className: 'idlg-section-title' }, [icon(iconName, 15), el('span', {}, title)]),
      el('div', { className: 'idlg-who-groups' }, active.map(function (reaction) {
        return whoGroup(reaction, groups[reaction]);
      }))
    ]);
  }

  function requiredItemCount(recipe, itemId) {
    var total = 0;
    (recipe.ingredients || []).forEach(function (ingredient) {
      var ids = util.asArray(ingredient.itemId);
      if (ids.some(function (id) { return typeof id === 'number' && id === itemId; })) {
        total += typeof ingredient.count === 'number' ? ingredient.count : 1;
      }
    });
    return total;
  }

  function reactionForCharacter(characterId, itemId) {
    if (characterId === null || characterId === undefined) return null;
    var gift = store.giftByCharacter.get(Number(characterId));
    if (!gift) return null;
    for (var i = 0; i < GUIDE.storeLogic.REACTIONS.length; i += 1) {
      var reaction = GUIDE.storeLogic.REACTIONS[i];
      if ((gift[reaction] || []).indexOf(itemId) !== -1) return reaction;
    }
    return null;
  }

  function itemRecipeRow(recipe, itemId) {
    var result = store.getItem(recipe.resultItemId);
    var required = requiredItemCount(recipe, itemId);
    var sub = [required ? t('item.needs', { count: i18n.n(required) }) : null, util.recipeLearn(recipe)].filter(Boolean).join(' · ');
    var recipeName = String(recipe.name);
    return el('a', {
      className: 'idlg-recipe',
      href: '#/recipes/' + encodeURIComponent(recipe.id),
      'aria-label': t('item.openRecipe', { name: recipeName })
    }, [
      el('span', { className: 'idlg-recipe-tile' }, spriteImage(result && result.icon, '', 28)),
      el('span', { className: 'idlg-recipe-body' }, [
        el('span', { className: 'idlg-recipe-name' }, recipeName),
        el('span', { className: 'idlg-recipe-sub' }, sub)
      ]),
      el('span', { className: 'idlg-recipe-chev' }, icon('chev', 16))
    ]);
  }

  function anyOfIngredientGroup(ingredient, ids) {
    var anyOf = t('recipes.anyOfN', { n: i18n.n(ids.length) });
    var groupLabel = GUIDE.recipeHelpers && typeof GUIDE.recipeHelpers.groupLabel === 'function'
      ? GUIDE.recipeHelpers.groupLabel(ingredient, store)
      : '';
    if (!groupLabel) groupLabel = anyOf;
    var sub = groupLabel === anyOf ? null : anyOf;
    var first = store.getItem(ids[0]);
    var optionsId = 'idlg-group-' + (++placeChipId);
    var options = el('div', {
      className: 'idlg-group-options chip-list', id: optionsId, role: 'group', hidden: true
    }, ids.map(function (id) { return itemChip(id, { hideIcon: true }); }));
    var chevron = el('span', { className: 'idlg-group-chev', 'aria-hidden': 'true' }, icon('chevDown', 16));
    var toggle = el('button', {
      type: 'button', className: 'idlg-group-toggle',
      'aria-expanded': 'false', 'aria-controls': optionsId
    }, [
      el('span', { className: 'idlg-group-icon', 'aria-hidden': 'true' }, spriteImage(first && first.icon, '', 26)),
      el('span', { className: 'idlg-group-copy' }, [
        el('span', { className: 'idlg-group-label' }, groupLabel),
        sub ? el('span', { className: 'idlg-group-sub' }, sub) : null
      ]),
      badge(t('item.count', { count: i18n.n(ingredient.count) }), 'count'),
      chevron
    ]);
    toggle.addEventListener('click', function () {
      var expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      options.hidden = expanded;
      chevron.classList.toggle('is-open', !expanded);
    });
    return el('div', { className: 'idlg-ingredient idlg-ingredient-group', role: 'group', 'aria-label': groupLabel }, [toggle, options]);
  }

  function ingredientGroup(ingredient) {
    var label = util.ingredientLabel(ingredient, store.items);
    if (util.isRaw(ingredient.itemId)) {
      return el('div', { className: 'idlg-ingredient', role: 'group', 'aria-label': label }, [
        rawValue(ingredient.itemId),
        badge(t('item.count', { count: i18n.n(ingredient.count) }), 'count')
      ]);
    }
    var ids = util.asArray(ingredient.itemId);
    if (ids.length > 1) return anyOfIngredientGroup(ingredient, ids);
    return el('div', { className: 'idlg-ingredient', role: 'group', 'aria-label': label }, [
      el('span', { className: 'chip-list' }, ids.map(function (id) { return itemChip(id, {}); })),
      badge(t('item.count', { count: i18n.n(ingredient.count) }), 'count')
    ]);
  }

  function madeByBlock(recipe) {
    var recipeName = String(recipe.name);
    return el('article', { className: 'idlg-made' }, [
      el('a', { className: 'idlg-made-head', href: '#/recipes/' + encodeURIComponent(recipe.id) }, [
        el('span', { className: 'idlg-made-name' }, recipeName),
        icon('chev', 16)
      ]),
      el('div', { className: 'idlg-ingredients' }, (recipe.ingredients || []).map(ingredientGroup)),
      el('div', { className: 'idlg-made-foot' }, [
        el('span', { className: 'idlg-learn', title: t('item.howToLearn') }, [icon('book', 14), el('span', {}, util.recipeLearn(recipe))]),
        link('#/recipes/' + encodeURIComponent(recipe.id), t('item.viewRecipe'), 'idlg-view')
      ])
    ]);
  }

  function listedRecipes(recipes, itemId) {
    var wrapper = el('div', { className: 'idlg-section', 'aria-label': t('item.usedInRecipes') });
    var list = el('div', { className: 'idlg-recipe-list' });
    var expanded = false;
    var toggle = null;
    function draw() {
      list.replaceChildren.apply(list, recipes.slice(0, expanded ? recipes.length : 3).map(function (recipe) {
        return itemRecipeRow(recipe, itemId);
      }));
      if (toggle) {
        toggle.replaceChildren(
          el('span', {}, expanded ? t('item.showFewerRecipes') : t('item.showAllRecipes', { n: i18n.n(recipes.length) })),
          icon(expanded ? 'chev' : 'arrow', 16)
        );
        toggle.setAttribute('aria-expanded', String(expanded));
      }
    }
    wrapper.appendChild(el('h3', { className: 'idlg-section-title' }, [icon('bag', 15), el('span', {}, i18n.plural('item.usedInRecipesCount', recipes.length, { count: i18n.n(recipes.length) }))]));
    wrapper.appendChild(list);
    if (recipes.length > 3) {
      toggle = el('button', {
        type: 'button', className: 'idlg-recipe-more',
        onClick: function () { expanded = !expanded; draw(); }
      });
      wrapper.appendChild(toggle);
    }
    draw();
    return wrapper;
  }

  function showItem(itemId, trigger, options) {
    options = options || {};
    var item = store && store.getItem(itemId);
    if (!item) { showDialog(t('item.unknownId', { id: i18n.n(itemId) }), emptyState('notFound'), trigger); return; }
    var name = String(item.name);
    var kind = util.itemKind(item);
    var kindLabel = itemKindLabel(kind);
    var giftEntries = (store.giftsByItem.get(item.id) || []).slice().sort(function (a, b) { return GUIDE.storeLogic.REACTIONS.indexOf(a.reaction) - GUIDE.storeLogic.REACTIONS.indexOf(b.reaction); });
    var using = store.recipesUsingItem.get(item.id) || [];
    var making = store.recipesMakingItem.get(item.id) || [];
    var quests = store.questsByItem.get(item.id) || [];
    var chestEntries = store.chestsByItem.get(item.id) || [];
    var fish = store.getFish(item.id);
    var tags = util.unique((Array.isArray(item.tags) ? item.tags : []).filter(function (tag) { return tag !== null && tag !== undefined && String(tag).trim(); }).map(String));
    var reaction = reactionForCharacter(options.characterId, item.id);
    var character = options.characterId === null || options.characterId === undefined ? null : store.getCharacter(options.characterId);

    var content = el('div', { className: 'idlg' });
    if (item.desc) content.appendChild(el('p', { className: 'idlg-desc' }, util.isRaw(item.desc) ? rawValue(item.desc) : String(item.desc)));
    if (tags.length) content.appendChild(el('div', { className: 'idlg-tags', 'aria-label': t('item.tags') }, tags.map(function (tag) { return badge(tag, 'item-tag'); })));

    var facts = el('dl', { className: 'idlg-facts' });
    if (typeof item.price === 'number' && Number.isFinite(item.price)) {
      facts.appendChild(el('div', { className: 'idlg-fact' }, [
        el('dt', {}, t('item.sellPrice')),
        el('dd', { className: 'idlg-sell', 'aria-label': t('item.price') + ': ' + i18n.n(item.price) }, [
          el('span', { className: 'coin-dot', 'aria-hidden': 'true' }),
          el('span', {}, i18n.n(item.price))
        ])
      ]));
    }
    if (reaction) {
      facts.appendChild(el('div', { className: 'idlg-fact' }, [
        el('dt', {}, t('item.characterReaction', { name: character ? String(character.name) : t('common.unknown') })),
        el('dd', { className: 'idlg-reaction idlg-reaction-' + reaction }, reactionLabel(reaction))
      ]));
    }
    if (facts.children.length) content.appendChild(facts);

    if (using.length) content.appendChild(listedRecipes(using, item.id));

    if (making.length) {
      var made = el('div', { className: 'idlg-section', 'aria-label': t('item.madeByRecipes') }, [
        el('h3', { className: 'idlg-section-title' }, [icon('pot', 15), el('span', {}, t('item.madeByRecipes'))])
      ]);
      making.forEach(function (recipe) { made.appendChild(madeByBlock(recipe)); });
      content.appendChild(made);
    }

    if (giftEntries.length) {
      var giftGroups = {};
      GUIDE.storeLogic.REACTIONS.forEach(function (reaction) { giftGroups[reaction] = []; });
      giftEntries.forEach(function (entry) {
        if (giftGroups[entry.reaction]) giftGroups[entry.reaction].push(entry);
      });
      var likes = whoSection(t('item.whoLikesIt'), 'heart', ['loved', 'liked'], giftGroups);
      if (likes) content.appendChild(likes);
      var dislikes = whoSection(t('item.whoDislikesIt'), 'heartOff', ['disliked', 'hated'], giftGroups);
      if (dislikes) content.appendChild(dislikes);
      if (giftGroups.neutral.length) {
        content.appendChild(el('details', { className: 'idlg-section idlg-who-section idlg-who-neutral' }, [
          el('summary', { className: 'idlg-who-summary' }, [
            el('span', { className: 'idlg-who-summary-main' }, [icon('users', 15), el('span', {}, t('item.neutralReactions'))]),
            el('span', { className: 'idlg-who-summary-side' }, [
              el('span', { className: 'idlg-who-count' }, i18n.n(giftGroups.neutral.length)),
              el('span', { className: 'idlg-who-summary-chev' }, icon('chev', 16))
            ])
          ]),
          el('div', { className: 'idlg-who-groups' }, [whoGroup('neutral', giftGroups.neutral)])
        ]));
      }
    }

    if (quests.length) {
      content.appendChild(el('div', { className: 'idlg-section' }, [
        el('h3', { className: 'idlg-section-title' }, [icon('book', 15), el('span', {}, t('item.relatedQuests'))]),
        relationList(quests, function (quest) { return link('#/quests/' + encodeURIComponent(quest.id), quest.title); })
      ]));
    }

    if (chestEntries.length) {
      content.appendChild(el('div', { className: 'idlg-section' }, [
        el('h3', { className: 'idlg-section-title' }, [icon('bag', 15), el('span', {}, t('item.foundInChests'))]),
        relationList(chestEntries, function (entry) {
          var map = store.maps.get(String(entry.mapId));
          var area = map && (map.areas || []).find(function (candidate) { return String(candidate.id) === String(entry.areaId); });
          var mapLabel = String(map && (map.name || map.id) || entry.mapId);
          var areaLabel = area && area.isParent ? t('maps.area.main') : (area && area.label && String(area.label) !== String(area.id) ? String(area.label) : null);
          var label = areaLabel ? t('item.foundInChests.entryArea', { map: mapLabel, area: areaLabel, count: i18n.n(entry.count) }) : t('item.foundInChests.entry', { map: mapLabel, count: i18n.n(entry.count) });
          var href = '#/maps/' + encodeURIComponent(entry.mapId) + (entry.areaId === null ? '' : '/' + encodeURIComponent(entry.areaId));
          return link(href, label);
        })
      ]));
    }

    if (fish) {
      content.appendChild(el('div', { className: 'idlg-section' }, [
        el('h3', { className: 'idlg-section-title' }, [icon('fish', 15), el('span', {}, t('item.fishQuestion'))]),
        link('#/fishing', t('item.openFishingInfo'), 'idlg-view')
      ]));
    }

    var headingNode = el('div', { className: 'idlg-header-main' }, [
      el('span', { className: 'idlg-head-tile' }, spriteImage(item.icon, '', 32)),
      el('div', { className: 'idlg-head-copy' }, [
        heading(2, name),
        el('p', { className: 'idlg-kind', 'aria-label': t('item.type') + ': ' + kindLabel }, kindLabel)
      ])
    ]);
    showDialog(name, content, trigger, { heading: headingNode, headerClass: 'idlg-header', panelClass: 'idlg-panel' });
    if (trigger && trigger.classList) {
      trigger.classList.add('is-selected');
      trigger.setAttribute('aria-current', 'true');
      selectedTrigger = trigger;
    }
  }

  function timeText(start, end) {
    if (start === null || start === undefined || end === null || end === undefined) return t('fishing.anyTime');
    if (util.isRaw(start) || util.isRaw(end)) return rawValue(util.isRaw(start) ? start : end);
    return t('fishing.timeRange', { start: i18n.n(start), end: i18n.n(end) });
  }

  function fishingRequirementType(type) {
    if (type === 'rod') return t('fishing.requirement.rod');
    if (type === 'bait') return t('fishing.requirement.bait');
    if (type === 'level') return t('fishing.requirement.level');
    if (type === 'event') return t('fishing.requirement.event');
    if (type === 'quest') return t('fishing.requirement.quest');
    if (type === 'flag') return t('fishing.requirement.flag');
    return String(type || t('common.unknown'));
  }

  function fishingRequirements(requirements) {
    if (!requirements || !requirements.length) return t('common.none');
    return el('ul', { className: 'compact-list requirement-list' }, requirements.map(function (requirement) {
      var values = util.asArray(requirement.value);
      var valueNode;
      if ((requirement.type === 'rod' || requirement.type === 'bait') && values.every(function (value) { return typeof value === 'number'; })) {
        valueNode = el('span', { className: 'chip-list' }, values.map(function (itemId) { return itemChip(itemId, { hideIcon: true }); }));
      } else if (requirement.type === 'quest' && values.length) {
        valueNode = el('span', { className: 'link-list-inline' }, values.map(function (questId) {
          var quest = store.getQuest(questId);
          return quest ? link('#/quests/' + encodeURIComponent(quest.id), quest.title) : String(questId);
        }));
      } else if (util.isRaw(requirement.value)) valueNode = rawValue(requirement.value);
      else valueNode = document.createTextNode(JSON.stringify(requirement.value));
      return el('li', {}, [el('strong', {}, t('fishing.requirement.label', { type: fishingRequirementType(requirement.type) })), valueNode]);
    }));
  }

  function init(nextStore) { store = nextStore; }

  GUIDE.ui = {
    init: init, el: el, append: append, button: button, heading: heading, link: link, rawValue: rawValue, badge: badge, seasonBadge: seasonBadge,
    tooltip: tooltip, reactionLabel: reactionLabel, reactionBadge: reactionBadge, spriteImage: spriteImage, itemChip: itemChip, itemCard: itemCard, itemKindLabel: itemKindLabel, placeChips: placeChips,
    emptyState: emptyState, notice: notice, datasetNotice: datasetNotice, field: field, tabs: tabs, segmented: segmented, collapsible: collapsible,
    pager: pager, table: table, showDialog: showDialog, closeDialog: closeCurrentDialog, showItem: showItem, timeText: timeText,
    fishingRequirements: fishingRequirements, icon: icon, sheet: sheet, closeSheet: closeSheet, ICONS: ICONS,
    combobox: combobox, seasonChips: seasonChips, timeControl: timeControl
  };
})(window);
