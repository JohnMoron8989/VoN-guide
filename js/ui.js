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
  var openSheet = null;
  var sheetLastFocus = null;
  var sheetId = 0;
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
    share: '<path d="M12 16V4M8 8l4-4 4 4"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>'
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

  function closeSheet() {
    if (!openSheet) return;
    var overlay = openSheet;
    var onClose = overlay.__onClose;
    openSheet = null;
    overlay.remove();
    document.body.classList.remove('sheet-open');
    if (sheetLastFocus && document.contains(sheetLastFocus)) sheetLastFocus.focus();
    sheetLastFocus = null;
    if (typeof onClose === 'function') onClose();
  }

  function sheet(config) {
    closeSheet();
    config = config || {};
    sheetLastFocus = document.activeElement;
    var title = config.title || '';
    var titleId = 'sheet-title-' + (++sheetId);
    var closeButton = button(t('common.close'), function () { closeSheet(); }, { className: 'sheet-close icon-button' });
    closeButton.replaceChildren(icon('x', 20));
    closeButton.setAttribute('aria-label', t('common.close'));
    var grab = el('div', { className: 'sheet-grab', 'aria-hidden': 'true' }, el('span', {}));
    var panel = el('div', {
      className: 'sheet-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1'
    }, [
      grab,
      el('div', { className: 'sheet-header' }, [heading(2, title, 'sheet-title'), closeButton]),
      el('div', { className: 'sheet-body' }, config.content || null)
    ]);
    panel.querySelector('.sheet-title').id = titleId;
    var overlay = el('div', {
      className: 'sheet-overlay',
      onMouseDown: function (event) { if (event.target === overlay) closeSheet(); }
    }, panel);
    overlay.__onClose = config.onClose;
    overlay.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); closeSheet(); return; }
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
      if (shouldClose) closeSheet();
    }
    panel.addEventListener('pointerup', endDrag);
    panel.addEventListener('pointercancel', endDrag);
    document.body.appendChild(overlay);
    document.body.classList.add('sheet-open');
    openSheet = overlay;
    var initial = panel.querySelector('.sheet-close') || panel.querySelector('button,a,input,[tabindex="0"]');
    if (initial) initial.focus();
    return { close: closeSheet, panel: panel };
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

  function ingredientGroup(ingredient) {
    var label = util.ingredientLabel(ingredient, store.items);
    if (util.isRaw(ingredient.itemId)) {
      return el('div', { className: 'idlg-ingredient', role: 'group', 'aria-label': label }, [
        rawValue(ingredient.itemId),
        badge(t('item.count', { count: i18n.n(ingredient.count) }), 'count')
      ]);
    }
    var ids = util.asArray(ingredient.itemId);
    return el('div', { className: 'idlg-ingredient', role: 'group', 'aria-label': label }, [
      ids.length > 1 ? badge(t('recipes.anyOf'), 'choice') : null,
      el('span', { className: 'chip-list' }, ids.map(function (id) { return itemChip(id, { hideIcon: ids.length > 1 }); })),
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
    fishingRequirements: fishingRequirements, icon: icon, sheet: sheet, closeSheet: closeSheet, ICONS: ICONS
  };
})(window);
