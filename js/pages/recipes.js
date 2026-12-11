(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  GUIDE.pages = GUIDE.pages || {};
  var util = GUIDE.util;
  var helpers = GUIDE.recipeHelpers;
  var DEFAULT_SORT = 'az';
  var state = { query: '', ingredients: new Set(), learn: 'all', sort: DEFAULT_SORT };
  var detailState = { recipeId: null, servings: 1, expanded: new Set() };
  var detailObserver = null;
  var filterSheetId = 0;

  function t(key, params) { return GUIDE.i18n.t(key, params); }
  function n(value) { return GUIDE.i18n.n(value); }
  function plural(key, count, params) {
    return GUIDE.i18n.plural(key, count, Object.assign({ n: n(count) }, params || {}));
  }
  function ui() { return GUIDE.ui; }

  function isMobileLayout() {
    return !!(root.matchMedia && root.matchMedia('(max-width: 699px)').matches);
  }

  function focusedKey() {
    var active = document.activeElement;
    return active && active.getAttribute ? active.getAttribute('data-focus') : null;
  }

  function rerender(focusKey, selection) {
    if (!GUIDE.app) return;
    var key = focusKey === undefined ? focusedKey() : focusKey;
    GUIDE.app.renderRoute();
    if (!key) return;
    var safeKey = String(key).replace(/[^a-zA-Z0-9_-]/g, '');
    var next = document.querySelector('[data-focus="' + safeKey + '"]');
    if (!next) return;
    next.focus({ preventScroll: true });
    if (selection && typeof next.setSelectionRange === 'function') next.setSelectionRange(selection[0], selection[1]);
  }

  function filteredRecipes(store, filters) {
    filters = filters || state;
    var normalized = util.normalizeSearch(filters.query || '');
    var selected = filters.ingredients instanceof Set ? filters.ingredients : new Set(filters.ingredients || []);
    var learn = filters.learn || 'all';
    return store.lists.recipes.filter(function (recipe) {
      if (normalized && util.normalizeSearch(recipe.name).indexOf(normalized) === -1) return false;
      if (learn !== 'all' && helpers.learnType(recipe) !== learn) return false;
      if (selected.size && !helpers.recipeMatchesItems(recipe, selected)) return false;
      return true;
    });
  }

  function collator() {
    try { return new Intl.Collator(GUIDE.i18n.getLocale()); }
    catch (_) { return null; }
  }

  function sortRecipes(store, recipes, sort) {
    var compare = collator();
    var compareNames = compare
      ? function (a, b) { return compare.compare(String(a.name), String(b.name)); }
      : function (a, b) { return String(a.name).localeCompare(String(b.name)); };
    return recipes.slice().sort(function (a, b) {
      if (sort === 'price') {
        var priceA = store.getItem(a.resultItemId);
        var priceB = store.getItem(b.resultItemId);
        var valueA = priceA && Number.isFinite(priceA.price) ? priceA.price : -Infinity;
        var valueB = priceB && Number.isFinite(priceB.price) ? priceB.price : -Infinity;
        if (valueA !== valueB) return valueA - valueB;
      } else if (sort === 'fewest') {
        var countA = (a.ingredients || []).length;
        var countB = (b.ingredients || []).length;
        if (countA !== countB) return countA - countB;
      }
      return compareNames(a, b);
    });
  }

  function sortLabel(sort) {
    if (sort === 'price') return t('recipes.sortPrice');
    if (sort === 'fewest') return t('recipes.sortFewest');
    return t('recipes.sortAz');
  }

  function learnLabel(type) {
    if (type === 'shop') return t('recipes.learnShop');
    if (type === 'world') return t('recipes.learnWorld');
    return t('recipes.learnCook');
  }

  function learnCounts(store) {
    var counts = { all: store.lists.recipes.length, shop: 0, world: 0, cook: 0 };
    store.lists.recipes.forEach(function (recipe) { counts[helpers.learnType(recipe)] += 1; });
    return counts;
  }

  function learnFilterOptions(store) {
    var counts = learnCounts(store);
    var options = [{ value: 'all', label: t('recipes.learnAll'), count: counts.all }];
    if (counts.shop) options.push({ value: 'shop', label: t('recipes.learnShop'), count: counts.shop });
    if (counts.world) options.push({ value: 'world', label: t('recipes.learnWorld'), count: counts.world });
    if (counts.cook) options.push({ value: 'cook', label: t('recipes.learnCook'), count: counts.cook });
    return options;
  }

  function segmentLabel(label, count) {
    return [document.createTextNode(label), ui().el('span', { className: 'rc-seg-count' }, n(count))];
  }

  function joinNames(names) {
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + ' ' + t('recipes.and') + ' ' + names[1];
    return names.slice(0, -1).join(', ') + ', ' + t('recipes.and') + ' ' + names[names.length - 1];
  }

  function activeIngredientNames(index) {
    return index.choices.filter(function (choice) { return state.ingredients.has(choice.id); }).map(function (choice) { return choice.item.name; });
  }

  function clearFilters(focusKey) {
    state.query = '';
    state.ingredients = new Set();
    state.learn = 'all';
    rerender(focusKey);
  }

  function hasFilters() {
    return !!state.query || state.ingredients.size > 0 || state.learn !== 'all';
  }

  function searchField() {
    var input = ui().el('input', {
      type: 'search', className: 'rc-search-input', value: state.query,
      placeholder: t('recipes.searchPlaceholder'), 'aria-label': t('recipes.searchLabel'),
      autocomplete: 'off', 'data-focus': 'rc-search',
      onInput: util.debounce(function () {
        var start = input.selectionStart;
        var end = input.selectionEnd;
        state.query = input.value;
        rerender('rc-search', [start, end]);
      }, 150)
    });
    return ui().el('label', { className: 'rc-search' }, [
      ui().icon('search', 18),
      input,
      ui().el('span', { className: 'rc-search-kbd', 'aria-hidden': 'true' }, '/')
    ]);
  }

  function sortControl() {
    var options = [
      { value: 'az', label: t('recipes.sortAz') },
      { value: 'price', label: t('recipes.sortPrice') },
      { value: 'fewest', label: t('recipes.sortFewest') }
    ];
    var select = ui().el('select', {
      className: 'rc-sort-select', 'aria-label': t('recipes.sort'), 'data-focus': 'rc-sort',
      onChange: function () { state.sort = select.value; rerender('rc-sort'); }
    }, options.map(function (entry) {
      return ui().el('option', { value: entry.value, selected: state.sort === entry.value }, entry.label);
    }));
    return ui().el('label', { className: 'rc-sort' }, [
      ui().el('span', { className: 'rc-sort-label' }, t('recipes.sort')),
      select,
      ui().icon('chevDown', 14)
    ]);
  }

  function iHaveCombobox(store, index, mobile) {
    return ui().combobox({
      multiple: true,
      mobile: !!mobile,
      className: 'rc-ihave-combo',
      label: t('recipes.iHave'),
      value: state.ingredients,
      options: index.choices.map(function (choice) {
        return { value: choice.id, label: choice.item.name, item: choice.item, count: choice.count };
      }),
      meta: function (option) { return plural('recipes.nRecipes', option.count); },
      count: function (values) {
        return filteredRecipes(store, {
          query: state.query,
          ingredients: new Set(values.map(Number)),
          learn: state.learn
        }).length;
      },
      onChange: function (values) {
        state.ingredients = new Set(values.map(Number));
        rerender('rc-add');
      },
      addLabel: t('recipes.addIngredient'),
      clearLabel: t('recipes.clear'),
      showLabel: function (count) { return plural('recipes.showN', count); },
      removeLabel: function (name) { return t('recipes.removeIngredient', { name: name }); },
      searchPlaceholder: t('recipes.searchIngredients'),
      searchLabel: t('recipes.searchIngredients'),
      sheetTitle: t('recipes.iHave'),
      backLabel: t('common.back'),
      emptyTitle: function (value) { return t('recipes.ingredientNone', { query: value }); },
      emptyHint: t('recipes.ingredientNoneHint'),
      focusKey: 'rc-add'
    });
  }

  function recipeTags(result) {
    return helpers.recipeTags(result).map(function (tag) { return helpers.tagLabel(tag); }).filter(Boolean);
  }

  function priceNode(result, className) {
    if (result && Number.isFinite(result.price)) {
      return ui().el('span', { className: 'rc-price ' + (className || '') }, [
        ui().el('span', { className: 'coin-dot', 'aria-hidden': 'true' }),
        ui().el('span', {}, n(result.price))
      ]);
    }
    return ui().el('span', { className: 'rc-price ' + (className || '') }, ui().rawValue(result && result.price));
  }

  function learnBadge(meta) {
    return ui().el('span', { className: 'rc-learn' }, [
      ui().el('span', { className: 'rc-learn-icon', style: 'color:' + meta.color }, ui().icon(meta.icon, 15)),
      ui().el('span', {}, meta.short)
    ]);
  }

  function ingredientChips(recipe, store, limit) {
    var shown = [];
    var matched = [];
    (recipe.ingredients || []).slice(0, limit).forEach(function (ingredient) {
      if (util.isRaw(ingredient.itemId)) {
        shown.push(ui().el('span', { className: 'rc-chip' }, [ui().rawValue(ingredient.itemId), ' ×' + n(ingredient.count)]));
        return;
      }
      var ids = util.asArray(ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
      var label = ids.length > 1 ? helpers.groupLabel(ingredient, store) : helpers.itemName(store, ids[0]);
      var active = ids.some(function (id) { return state.ingredients.has(id); });
      if (active) matched.push(label);
      shown.push(ui().el('span', { className: 'rc-chip' + (active ? ' is-matched' : '') }, label + ' ×' + n(ingredient.count)));
    });
    var rest = Math.max(0, (recipe.ingredients || []).length - shown.length);
    if (rest) shown.push(ui().el('span', { className: 'rc-chip-more' }, '+' + n(rest)));
    return shown;
  }

  function recipeCard(recipe, store, mobile) {
    var result = store.getItem(recipe.resultItemId);
    var meta = helpers.learnMeta(recipe);
    var tags = recipeTags(result);
    var count = (recipe.ingredients || []).length;
    var priceLine = ui().el('div', { className: 'rc-card-meta' }, [
      priceNode(result),
      tags.length ? ui().el('span', { className: 'rc-card-tag' }, ' · ' + tags[0]) : null
    ]);
    var description = result && result.desc
      ? ui().el('p', { className: 'rc-card-desc' }, util.isRaw(result.desc) ? ui().rawValue(result.desc) : result.desc)
      : null;
    var accessible = recipe.name + ', ' + plural('recipes.nIngredients', count) + ', ' + meta.short;
    return ui().el('a', {
      className: 'rc-card', href: '#/recipes/' + recipe.id, 'aria-label': accessible
    }, [
      ui().el('div', { className: 'rc-card-head' }, [
        ui().el('span', { className: 'rc-card-tile', 'aria-hidden': 'true' }, ui().spriteImage(result && result.icon, '', 32)),
        ui().el('div', { className: 'rc-card-copy' }, [
          ui().el('h3', { className: 'rc-card-name' }, recipe.name),
          priceLine
        ])
      ]),
      description,
      ui().el('div', { className: 'rc-card-chips' }, ingredientChips(recipe, store, mobile ? 3 : 4)),
      ui().el('div', { className: 'rc-card-foot' }, [
        ui().el('span', {}, plural('recipes.nIngredients', count)),
        learnBadge(meta)
      ])
    ]);
  }

  function emptyBlock(focusKey) {
    var node = ui().el('div', { className: 'rc-empty' }, [
      ui().el('span', { className: 'rc-empty-icon', 'aria-hidden': 'true' }, ui().icon('moon', 32)),
      ui().el('h3', {}, t('recipes.noMatch')),
      state.ingredients.size ? ui().el('p', {}, t('recipes.tryRemoving')) : null,
      ui().el('button', {
        type: 'button', className: 'button rc-empty-clear',
        onClick: function () { clearFilters(focusKey); }
      }, t('recipes.clearFilters'))
    ]);
    return node;
  }

  function resultsHeader(store, index, total) {
    var names = activeIngredientNames(index);
    var canClear = hasFilters();
    return ui().el('div', { className: 'rc-results-head' }, [
      ui().el('div', { className: 'rc-results-title' }, [
        ui().el('h2', {}, plural('recipes.nRecipes', total)),
        names.length ? ui().el('span', { className: 'rc-results-uses' }, '· ' + t('recipes.useIngredients', { list: joinNames(names) })) : null
      ]),
      canClear ? ui().el('button', {
        type: 'button', className: 'rc-clear-filters',
        onClick: function () { clearFilters('rc-search'); }
      }, t('recipes.clearFilters')) : null
    ]);
  }

  function stats(store, index) {
    var ways = new Set(store.lists.recipes.map(function (recipe) { return helpers.learnType(recipe); })).size;
    function stat(value, label) {
      return ui().el('div', { className: 'rc-stat' }, [ui().el('b', {}, n(value)), ui().el('span', {}, label)]);
    }
    return ui().el('div', { className: 'rc-stats' }, [
      stat(store.lists.recipes.length, t('recipes.stat.recipes')),
      stat(index.total, t('recipes.stat.ingredients')),
      stat(ways, t('recipes.stat.ways'))
    ]);
  }

  function desktopList(store, index) {
    var filtered = sortRecipes(store, filteredRecipes(store), state.sort);
    var learnOptions = learnFilterOptions(store).map(function (option) {
      return {
        value: option.value,
        label: segmentLabel(option.label, option.count),
        focusKey: 'rc-learn-' + option.value
      };
    });
    var segmented = ui().segmented({
      className: 'rc-learn-seg', label: t('recipes.howToLearn'),
      options: learnOptions, value: state.learn,
      onChange: function (value) { state.learn = value; rerender('rc-learn-' + value); }
    });
    var node = ui().el('article', { className: 'page rc-page' }, [
      ui().el('header', { className: 'rc-head' }, [
        ui().el('div', { className: 'rc-head-copy' }, [
          ui().el('p', { className: 'rc-eyebrow' }, t('recipes.eyebrow')),
          ui().el('h1', {}, t('nav.recipes')),
          ui().el('p', { className: 'rc-lede' }, t('recipes.lede')),
          ui().datasetNotice('recipes')
        ]),
        stats(store, index)
      ]),
      ui().el('section', { className: 'rc-filters' }, [
        ui().el('div', { className: 'rc-filter-searchrow' }, [searchField(), sortControl()]),
        ui().el('div', { className: 'rc-filter-grid' }, [
          ui().el('span', { className: 'rc-filter-label' }, t('recipes.iHave')),
          ui().el('div', { className: 'rc-i-have' }, iHaveCombobox(store, index, false)),
          ui().el('span', { className: 'rc-filter-label' }, t('recipes.howToLearn')),
          ui().el('div', { className: 'rc-learn-control' }, segmented)
        ])
      ]),
      ui().el('section', { className: 'rc-results' }, [
        resultsHeader(store, index, filtered.length),
        filtered.length
          ? ui().el('div', { className: 'rc-grid' }, filtered.map(function (recipe) { return recipeCard(recipe, store, false); }))
          : emptyBlock('rc-search')
      ])
    ]);
    return node;
  }

  function mobileFilterButton() {
    var active = state.ingredients.size + (state.learn !== 'all' ? 1 : 0);
    return ui().el('button', {
      type: 'button', className: 'rc-filter-button', 'data-focus': 'rc-mobile-filters',
      'aria-label': t('recipes.filters'),
      onClick: function () { openFilterSheet(GUIDE.app.store, helpers.ingredientIndex(GUIDE.app.store)); }
    }, [
      ui().icon('sliders', 17),
      ui().el('span', {}, t('recipes.filters')),
      active ? ui().el('span', { className: 'rc-filter-count' }, n(active)) : null
    ]);
  }

  function mobileSortButton() {
    return ui().el('button', {
      type: 'button', className: 'rc-mobile-sort', 'data-focus': 'rc-mobile-sort',
      onClick: function () { openFilterSheet(GUIDE.app.store, helpers.ingredientIndex(GUIDE.app.store)); }
    }, [ui().el('span', {}, sortLabel(state.sort)), ui().icon('chevDown', 14)]);
  }

  function mobileActiveChips(index) {
    if (!state.ingredients.size) return null;
    return ui().el('div', { className: 'rc-mobile-active' }, index.choices.filter(function (choice) {
      return state.ingredients.has(choice.id);
    }).map(function (choice) {
      return ui().el('button', {
        type: 'button', className: 'rc-mobile-chip', 'data-focus': 'rc-chip-' + choice.id,
        'aria-label': t('recipes.removeIngredient', { name: choice.item.name }),
        onClick: function () {
          state.ingredients.delete(choice.id);
          rerender('rc-mobile-filters');
        }
      }, [ui().el('span', {}, choice.item.name), ui().icon('x', 13)]);
    }).concat([
      ui().el('button', {
        type: 'button', className: 'rc-mobile-clear',
        onClick: function () { clearFilters('rc-mobile-filters'); }
      }, t('recipes.clearAll'))
    ]));
  }

  function mobileList(store, index) {
    var filtered = sortRecipes(store, filteredRecipes(store), state.sort);
    var node = ui().el('article', { className: 'page rc-page rc-mobile' }, [
      ui().el('h1', { className: 'rc-mobile-title' }, t('nav.recipes')),
      ui().el('div', { className: 'rc-mobile-searchrow' }, [searchField(), mobileFilterButton()]),
      mobileActiveChips(index),
      ui().el('div', { className: 'rc-mobile-countrow' }, [
        ui().el('div', { className: 'rc-mobile-count' }, [
          ui().el('strong', {}, plural('recipes.nRecipes', filtered.length)),
          state.ingredients.size ? ui().el('span', { className: 'rc-mobile-uses' }, '· ' + t('recipes.useYourIngredients')) : null
        ]),
        mobileSortButton()
      ]),
      filtered.length
        ? ui().el('div', { className: 'rc-grid rc-grid-mobile' }, filtered.map(function (recipe) { return recipeCard(recipe, store, true); }))
        : emptyBlock('rc-mobile-filters')
    ]);
    return node;
  }

  function openFilterSheet(store, index) {
    var draft = { ingredients: new Set(state.ingredients), learn: state.learn, sort: state.sort };
    var host = ui().el('div', { className: 'rc-sheet-content' });
    var radioName = 'rc-learn-' + (++filterSheetId);
    var picker = null;
    var sheetHandle = null;

    function currentCount() {
      return filteredRecipes(store, { query: state.query, ingredients: draft.ingredients, learn: draft.learn }).length;
    }

    function updateCta() {
      var button = host.querySelector('[data-rc-sheet-cta]');
      if (button) button.textContent = plural('recipes.showN', currentCount());
    }

    function pickerOptions() {
      return index.choices.map(function (choice) {
        return { value: choice.id, label: choice.item.name, item: choice.item, count: choice.count };
      });
    }

    function openPicker() {
      if (!picker) {
        picker = ui().combobox({
          multiple: true, mobile: true, label: t('recipes.iHave'),
          sheetTitle: t('recipes.iHave'), backLabel: t('common.back'),
          value: draft.ingredients,
          options: pickerOptions(),
          meta: function (option) { return plural('recipes.nRecipes', option.count); },
          count: function (values) {
            return filteredRecipes(store, {
              query: state.query,
              ingredients: new Set(values.map(Number)),
              learn: draft.learn
            }).length;
          },
          onChange: function (values) {
            draft.ingredients = new Set(values.map(Number));
            refreshIHave();
            updateCta();
          },
          addLabel: t('recipes.addIngredient'),
          clearLabel: t('recipes.clear'),
          showLabel: function (count) { return plural('recipes.showN', count); },
          removeLabel: function (name) { return t('recipes.removeIngredient', { name: name }); },
          searchPlaceholder: t('recipes.searchIngredients'),
          searchLabel: t('recipes.searchIngredients'),
          emptyTitle: function (value) { return t('recipes.ingredientNone', { query: value }); },
          emptyHint: t('recipes.ingredientNoneHint')
        });
      }
      picker.setValues(draft.ingredients);
      picker.open();
    }

    function selectedChips() {
      return index.choices.filter(function (choice) { return draft.ingredients.has(choice.id); }).map(function (choice) {
        return ui().el('span', { className: 'rc-ihave-chip' }, choice.item.name);
      });
    }

    function iHaveMain() {
      var chips = selectedChips();
      return [
        chips.length ? ui().el('span', { className: 'rc-ihave-chips' }, chips) : null,
        ui().el('span', { className: 'rc-ihave-hint' }, t('recipes.tapToAdd', { n: n(index.total) }))
      ];
    }

    function iHaveRow() {
      return ui().el('button', { type: 'button', className: 'rc-ihave-row', onClick: openPicker }, [
        ui().el('span', { className: 'rc-ihave-main' }, iHaveMain()),
        ui().icon('chev', 18)
      ]);
    }

    function refreshIHave() {
      var main = host.querySelector('.rc-ihave-main');
      if (!main) return;
      main.replaceChildren();
      iHaveMain().forEach(function (node) { if (node) main.appendChild(node); });
    }

    function learnRows() {
      var labels = {
        all: t('recipes.learnAllFull'),
        shop: t('recipes.learnShopFull'),
        world: t('item.recipeLearn.world'),
        cook: t('item.recipeLearn.cooking')
      };
      return ui().el('div', { className: 'rc-radio-list', role: 'radiogroup', 'aria-label': t('recipes.howToLearn') }, learnFilterOptions(store).map(function (option) {
        return ui().el('label', { className: 'rc-radio-row' }, [
          ui().el('input', {
            type: 'radio', name: radioName, value: option.value, checked: draft.learn === option.value,
            onChange: function () { draft.learn = option.value; updateCta(); }
          }),
          ui().el('span', { className: 'rc-radio-label' }, labels[option.value]),
          ui().el('span', { className: 'rc-radio-count' }, n(option.count))
        ]);
      }));
    }

    function sortRows() {
      return ui().segmented({
        className: 'rc-sheet-sort', label: t('recipes.sortBy'),
        options: [
          { value: 'az', label: t('recipes.sortAz') },
          { value: 'price', label: t('recipes.sortPrice') },
          { value: 'fewest', label: t('recipes.sortFewest') }
        ],
        value: draft.sort,
        onChange: function (value) { draft.sort = value; }
      });
    }

    function section(label, content) {
      return ui().el('section', { className: 'rc-sheet-section' }, [
        ui().el('div', { className: 'rc-sheet-label' }, label),
        content
      ]);
    }

    function cta() {
      return ui().el('button', {
        type: 'button', className: 'rc-sheet-cta', 'data-rc-sheet-cta': '',
        onClick: function () {
          state.ingredients = new Set(draft.ingredients);
          state.learn = draft.learn;
          state.sort = draft.sort;
          if (sheetHandle) sheetHandle.close();
          rerender('rc-mobile-filters');
        }
      }, plural('recipes.showN', currentCount()));
    }

    function build() {
      host.replaceChildren(
        section(t('recipes.iHave'), iHaveRow()),
        section(t('recipes.howToLearn'), learnRows()),
        section(t('recipes.sortBy'), sortRows()),
        cta()
      );
      updateCta();
    }

    var resetButton = ui().el('button', {
      type: 'button', className: 'rc-sheet-reset',
      onClick: function () {
        draft.ingredients = new Set();
        draft.learn = 'all';
        draft.sort = DEFAULT_SORT;
        build();
      }
    }, t('recipes.reset'));

    sheetHandle = ui().sheet({
      title: t('recipes.filters'),
      action: resetButton,
      content: host,
      panelClass: 'rc-sheet-panel',
      initialFocus: '.sheet-close'
    });
    build();
  }

  function breadcrumb() {
    return ui().el('nav', { className: 'rd-breadcrumb-wrap' }, ui().link('#/recipes', [
      ui().el('span', { className: 'rd-breadcrumb-icon', 'aria-hidden': 'true' }, ui().icon('chev', 15)),
      ui().el('span', {}, t('nav.recipes'))
    ], 'rd-breadcrumb'));
  }

  function hero(recipe, store) {
    var result = store.getItem(recipe.resultItemId);
    var tags = recipeTags(result);
    return ui().el('header', { className: 'rd-hero' }, [
      ui().el('div', { className: 'rd-hero-tile', 'aria-hidden': 'true' }, ui().spriteImage(result && result.icon, '', 60)),
      ui().el('div', { className: 'rd-hero-copy' }, [
        ui().el('h1', { className: 'rd-title' }, recipe.name),
        ui().el('div', { className: 'rd-meta' }, [
          priceNode(result),
          tags.length ? ui().el('span', { className: 'rd-tags' }, tags.map(function (tag) {
            return ui().el('span', { className: 'chip rd-tag' }, tag);
          })) : null
        ])
      ])
    ]);
  }

  function description(result) {
    if (!result || !result.desc) return null;
    return ui().el('p', { className: 'rd-desc' }, util.isRaw(result.desc) ? ui().rawValue(result.desc) : result.desc);
  }

  function learnSection(recipe) {
    var meta = helpers.learnMeta(recipe);
    return ui().el('section', { className: 'rd-section' }, [
      ui().el('div', { className: 'rd-label' }, t('recipes.howToLearn')),
      ui().el('div', { className: 'rd-learn-card' }, [
        ui().el('span', { className: 'rd-learn-tile', style: '--learn-color:' + meta.color }, ui().icon(meta.icon, 22)),
        ui().el('div', { className: 'rd-learn-copy' }, [
          ui().el('h3', {}, meta.title),
          ui().el('p', {}, meta.desc)
        ])
      ])
    ]);
  }

  function portrait(character) {
    var source = util.thumb('portrait', character.portrait);
    if (!source) {
      return ui().el('span', { className: 'rd-person-fallback', 'aria-hidden': 'true' }, ui().icon('users', 18));
    }
    var image = ui().el('img', {
      className: 'rd-person-img', src: source, alt: '', width: 40, height: 40,
      loading: 'lazy', decoding: 'async'
    });
    image.addEventListener('error', function () {
      image.replaceWith(ui().el('span', { className: 'rd-person-fallback', 'aria-hidden': 'true' }, ui().icon('users', 18)));
    }, { once: true });
    return image;
  }

  function whoSection(recipe, store) {
    var result = store.getItem(recipe.resultItemId);
    if (!result) return null;
    var entries = store.giftsByItem.get(result.id) || [];
    var groups = { loved: [], liked: [] };
    entries.forEach(function (entry) {
      if (entry.reaction !== 'loved' && entry.reaction !== 'liked') return;
      var character = store.characters.get(entry.characterId);
      if (!character) return;
      if (!groups[entry.reaction].some(function (person) { return person.id === character.id; })) groups[entry.reaction].push(character);
    });
    var sorter = collator();
    var compare = sorter
      ? function (a, b) { return sorter.compare(String(a.name), String(b.name)); }
      : function (a, b) { return String(a.name).localeCompare(String(b.name)); };
    groups.loved.sort(compare);
    groups.liked.sort(compare);
    if (!groups.loved.length && !groups.liked.length) return null;
    function group(reaction) {
      if (!groups[reaction].length) return null;
      return ui().el('div', { className: 'rd-like-group' }, [
        ui().el('div', { className: 'rd-like-head' }, [
          ui().el('span', { className: 'rd-like-dot is-' + reaction, 'aria-hidden': 'true' }),
          ui().el('span', {}, reaction === 'loved' ? t('recipes.lovedBy') : t('recipes.likedBy'))
        ]),
        ui().el('div', { className: 'rd-people' }, groups[reaction].map(function (character) {
          return ui().el('a', { className: 'rd-person', href: '#/characters/' + character.id }, [
            portrait(character),
            ui().el('span', {}, character.name)
          ]);
        }))
      ]);
    }
    return ui().el('section', { className: 'rd-section rd-who' }, [
      ui().el('div', { className: 'rd-label' }, t('recipes.whoLikes')),
      group('loved'),
      group('liked')
    ]);
  }

  function servingsControl() {
    return ui().segmented({
      className: 'rd-servings', label: t('recipes.servings'),
      value: String(detailState.servings),
      options: [1, 2, 3, 5].map(function (value) {
        return { value: String(value), label: '×' + n(value), focusKey: 'rd-serving-' + value };
      }),
      onChange: function (value) {
        detailState.servings = Number(value);
        rerender('rd-serving-' + value);
      }
    });
  }

  function ingredientQuantity(count) {
    return ui().el('span', { className: 'rd-qty' }, '×' + n((Number(count) || 0) * detailState.servings));
  }

  function priceEach(item) {
    if (item && Number.isFinite(item.price)) {
      return ui().el('span', { className: 'rd-each' }, [
        ui().el('span', { className: 'coin-dot', 'aria-hidden': 'true' }),
        ui().el('span', {}, t('recipes.eachPrice', { price: n(item.price) }))
      ]);
    }
    return ui().el('span', { className: 'rd-each' }, ui().rawValue(item && item.price));
  }

  function plainIngredientRow(ingredient, store) {
    var item = store.getItem(ingredient.itemId);
    if (!item) {
      return ui().el('div', { className: 'rd-ing' }, [
        ui().el('span', { className: 'rd-ing-body' }, ui().rawValue(ingredient.itemId)),
        ingredientQuantity(ingredient.count)
      ]);
    }
    var row = ui().el('button', {
      type: 'button', className: 'rd-ing', onClick: function () { ui().showItem(item.id, row); }
    }, [
      ui().el('span', { className: 'rd-ing-tile', 'aria-hidden': 'true' }, ui().spriteImage(item.icon, '', 30)),
      ui().el('span', { className: 'rd-ing-body' }, [
        ui().el('span', { className: 'rd-ing-name' }, item.name),
        priceEach(item)
      ]),
      ingredientQuantity(ingredient.count)
    ]);
    return row;
  }

  function altPills(ingredient, store) {
    return util.asArray(ingredient.itemId).filter(function (id) { return typeof id === 'number'; }).map(function (id) {
      var item = store.getItem(id);
      if (!item) return ui().el('span', { className: 'rd-alt' }, ui().rawValue(id));
      var pill = ui().el('button', {
        type: 'button', className: 'rd-alt', onClick: function () { ui().showItem(item.id, pill); }
      }, [
        ui().el('span', {}, item.name),
        item && Number.isFinite(item.price)
          ? ui().el('span', { className: 'rd-alt-price' }, [ui().el('span', { className: 'coin-dot', 'aria-hidden': 'true' }), ui().el('span', {}, n(item.price))])
          : ui().el('span', { className: 'rd-alt-price' }, ui().rawValue(item && item.price))
      ]);
      return pill;
    });
  }

  function groupIngredientRow(recipe, ingredient, store, index, mobile) {
    var ids = util.asArray(ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
    var first = store.getItem(ids[0]);
    var label = helpers.groupLabel(ingredient, store);
    if (mobile) {
      return ui().el('button', {
        type: 'button', className: 'rd-ing rd-ing-group', 'data-focus': 'rd-alt-' + index,
        onClick: function () { openAlternativeSheet(recipe, ingredient, store, index); }
      }, [
        ui().el('span', { className: 'rd-ing-tile', 'aria-hidden': 'true' }, ui().spriteImage(first && first.icon, '', 30)),
        ui().el('span', { className: 'rd-ing-body' }, [
          ui().el('span', { className: 'rd-ing-name' }, label),
          ui().el('span', { className: 'rd-ing-sub' }, t('recipes.anyOfN', { n: n(ids.length) }))
        ]),
        ingredientQuantity(ingredient.count),
        ui().el('span', { className: 'rd-chev' }, ui().icon('chevDown', 18))
      ]);
    }
    var expanded = detailState.expanded.has(index);
    var row = ui().el('button', {
      type: 'button', className: 'rd-ing rd-ing-group', 'aria-expanded': String(expanded),
      'data-focus': 'rd-alt-' + index,
      onClick: function () {
        if (detailState.expanded.has(index)) detailState.expanded.delete(index);
        else detailState.expanded.add(index);
        rerender('rd-alt-' + index);
      }
    }, [
      ui().el('span', { className: 'rd-ing-tile', 'aria-hidden': 'true' }, ui().spriteImage(first && first.icon, '', 30)),
      ui().el('span', { className: 'rd-ing-body' }, [
        ui().el('span', { className: 'rd-ing-name' }, label),
        ui().el('span', { className: 'rd-ing-sub' }, t('recipes.anyOfN', { n: n(ids.length) }))
      ]),
      ingredientQuantity(ingredient.count),
      ui().el('span', { className: 'rd-chev' + (expanded ? ' is-open' : '') }, ui().icon('chevDown', 18))
    ]);
    var block = ui().el('div', { className: 'rd-ing-block' }, row);
    if (expanded) block.appendChild(ui().el('div', { className: 'rd-alts' }, altPills(ingredient, store)));
    return block;
  }

  function openAlternativeSheet(recipe, ingredient, store, index) {
    var ids = util.asArray(ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
    var label = helpers.groupLabel(ingredient, store);
    var count = (Number(ingredient.count) || 0) * detailState.servings;
    var limit = 6;
    var showAll = false;
    var host = ui().el('div', { className: 'rd-alt-sheet-body' });
    var handle = null;
    function render() {
      var rows = (showAll ? ids : ids.slice(0, limit)).map(function (id) {
        var item = store.getItem(id);
        if (!item) return ui().el('div', { className: 'rd-alt-sheet-row' }, ui().rawValue(id));
        return ui().el('div', { className: 'rd-alt-sheet-row' }, [
          ui().el('span', { className: 'rd-alt-sheet-tile', 'aria-hidden': 'true' }, ui().spriteImage(item.icon, '', 26)),
          ui().el('span', { className: 'rd-alt-sheet-name' }, item.name),
          Number.isFinite(item.price)
            ? ui().el('span', { className: 'rd-alt-sheet-price' }, [ui().el('span', { className: 'coin-dot', 'aria-hidden': 'true' }), ui().el('span', {}, n(item.price))])
            : ui().el('span', { className: 'rd-alt-sheet-price' }, ui().rawValue(item.price))
        ]);
      });
      var hidden = ids.slice(limit);
      var next = hidden.length ? store.getItem(hidden[0]) : null;
      var more = !showAll && hidden.length
        ? ui().el('button', {
          type: 'button', className: 'rd-alt-showall',
          onClick: function () { showAll = true; render(); if (handle) handle.panel.focus(); }
        }, t('recipes.moreWithNext', { n: n(hidden.length), name: next ? next.name : '' }))
        : null;
      host.replaceChildren(
        ui().el('p', { className: 'rd-alt-sub' }, t('recipes.useAnyOne', { n: n(ids.length) })),
        ui().el('div', { className: 'rd-alt-sheet-list' }, rows),
        more
      );
    }
    render();
    handle = ui().sheet({
      title: label + ' ×' + n(count),
      content: host,
      panelClass: 'rd-alt-sheet'
    });
  }

  function ingredientsPanel(recipe, store, mobile) {
    var result = store.getItem(recipe.resultItemId);
    var total = (recipe.ingredients || []).reduce(function (sum, ingredient) { return sum + (Number(ingredient.count) || 0); }, 0) * detailState.servings;
    var dishes = (Number(recipe.resultCount) || 1) * detailState.servings;
    var rows = (recipe.ingredients || []).map(function (ingredient, index) {
      var ids = util.asArray(ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
      if (util.isRaw(ingredient.itemId) || !ids.length) {
        return ui().el('div', { className: 'rd-ing' }, [
          ui().el('span', { className: 'rd-ing-body' }, ui().rawValue(ingredient.itemId)),
          ingredientQuantity(ingredient.count)
        ]);
      }
      if (ids.length > 1) return groupIngredientRow(recipe, ingredient, store, index, mobile);
      return plainIngredientRow(ingredient, store);
    });
    return ui().el('aside', { className: 'rd-panel' + (mobile ? ' rd-panel-mobile' : '') }, [
      ui().el('div', { className: 'rd-panel-head' }, [
        ui().el('h2', { className: 'rd-panel-title' }, t('recipes.ingredients')),
        servingsControl()
      ]),
      ui().el('p', { className: 'rd-panel-sub' }, plural('recipes.itemsForDishes', dishes, { total: n(total) })),
      ui().el('div', { className: 'rd-ings' }, rows),
      ui().el('div', { className: 'rd-result' }, [
        ui().el('span', { className: 'rd-result-label' }, t('recipes.result')),
        ui().el('span', { className: 'rd-result-value' }, [
          ui().el('span', { className: 'rd-result-tile', 'aria-hidden': 'true' }, ui().spriteImage(result && result.icon, '', 22)),
          ui().el('span', {}, (result ? result.name : '') + ' ×' + n((Number(recipe.resultCount) || 1) * detailState.servings))
        ])
      ])
    ]);
  }

  function moreSection(recipe, store, mobile) {
    var itemId = helpers.firstIngredientItemId(recipe);
    if (itemId === null) return null;
    var item = store.getItem(itemId);
    if (!item) return null;
    var allWithItem = store.recipesUsingItem.get(itemId) || [];
    var others = allWithItem.filter(function (other) { return other.id !== recipe.id; });
    if (!others.length) return null;
    var sorter = collator();
    var compare = sorter
      ? function (a, b) { return sorter.compare(String(a.name), String(b.name)); }
      : function (a, b) { return String(a.name).localeCompare(String(b.name)); };
    others.sort(compare);
    var shown = others.slice(0, mobile ? 2 : 3);
    var seeAll = ui().el('a', {
      href: '#/recipes', className: 'rd-see-all',
      onClick: function () {
        state.query = '';
        state.ingredients = new Set([itemId]);
        state.learn = 'all';
      }
    }, t('recipes.seeAllN', { n: n(allWithItem.length) }));
    var moreTitle = mobile
      ? t('recipes.moreWithShort', { item: item.name })
      : t('recipes.moreWith', { item: item.name });
    var grid = ui().el('div', { className: 'rd-more-grid' }, shown.map(function (other) {
      var result = store.getItem(other.resultItemId);
      var meta = helpers.learnMeta(other);
      return ui().el('a', { className: 'rd-more-row', href: '#/recipes/' + other.id }, [
        ui().el('span', { className: 'rd-more-tile', 'aria-hidden': 'true' }, ui().spriteImage(result && result.icon, '', 28)),
        ui().el('span', { className: 'rd-more-body' }, [
          ui().el('span', { className: 'rd-more-name' }, other.name),
          ui().el('span', { className: 'rd-more-meta' }, plural('recipes.nIngredients', (other.ingredients || []).length) + ' · ' + meta.short)
        ]),
        ui().el('span', { className: 'rd-more-chev' }, ui().icon('chev', 18))
      ]);
    }));
    return ui().el('section', { className: 'rd-more' }, [
      ui().el('div', { className: 'rd-more-head' }, [
        ui().el('h2', {}, moreTitle),
        seeAll
      ]),
      grid
    ]);
  }

  function shareRecipe(recipe) {
    var status = document.querySelector('[data-rd-share-status]');
    var data = { title: recipe.name, text: recipe.name, url: root.location.href };
    function copied() {
      if (!status) return;
      status.textContent = t('recipes.shareCopied');
      setTimeout(function () { if (status) status.textContent = ''; }, 2400);
    }
    if (root.navigator && typeof root.navigator.share === 'function') {
      root.navigator.share(data).catch(function () { /* dismissed */ });
      return;
    }
    if (root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === 'function') {
      root.navigator.clipboard.writeText(root.location.href).then(copied, function () { /* denied */ });
    }
  }

  function mobileBar(recipe) {
    return ui().el('div', { className: 'rd-mobile-bar' }, [
      ui().el('a', { href: '#/recipes', className: 'rd-round-btn', 'aria-label': t('recipes.backToList') }, ui().icon('chev', 20)),
      ui().el('button', {
        type: 'button', className: 'rd-round-btn', 'aria-label': t('recipes.share'),
        onClick: function () { shareRecipe(recipe); }
      }, ui().icon('share', 20)),
      ui().el('span', { className: 'visually-hidden', 'aria-live': 'polite', 'data-rd-share-status': '' })
    ]);
  }

  function stickyHeader(recipe, store) {
    var result = store.getItem(recipe.resultItemId);
    return ui().el('div', { className: 'rd-mobile-sticky', 'data-rd-sticky': '' }, [
      ui().el('a', { href: '#/recipes', className: 'rd-sticky-back', 'aria-label': t('recipes.backToList') }, ui().icon('chev', 18)),
      ui().el('span', { className: 'rd-sticky-tile', 'aria-hidden': 'true' }, ui().spriteImage(result && result.icon, '', 24)),
      ui().el('span', { className: 'rd-sticky-name' }, recipe.name)
    ]);
  }

  function bindDetailObserver(node) {
    if (detailObserver) { detailObserver.disconnect(); detailObserver = null; }
    if (!root.IntersectionObserver) return;
    var heroNode = node.querySelector('.rd-hero');
    if (!heroNode) return;
    detailObserver = new root.IntersectionObserver(function (entries) {
      var entry = entries[entries.length - 1];
      node.classList.toggle('is-scrolled', !entry.isIntersecting && entry.boundingClientRect.top < 0);
    }, { threshold: 0 });
    detailObserver.observe(heroNode);
  }

  function desktopDetail(recipe, store) {
    var result = store.getItem(recipe.resultItemId);
    return ui().el('article', { className: 'page rd-page' }, [
      breadcrumb(),
      ui().el('div', { className: 'rd-grid' }, [
        ui().el('div', { className: 'rd-main' }, [
          hero(recipe, store),
          description(result),
          learnSection(recipe),
          whoSection(recipe, store)
        ]),
        ingredientsPanel(recipe, store, false)
      ]),
      moreSection(recipe, store, false)
    ]);
  }

  function mobileDetail(recipe, store) {
    var result = store.getItem(recipe.resultItemId);
    var node = ui().el('article', { className: 'page rd-page rd-mobile' }, [
      mobileBar(recipe),
      stickyHeader(recipe, store),
      ui().el('div', { className: 'rd-mobile-body' }, [
        hero(recipe, store),
        description(result),
        ingredientsPanel(recipe, store, true),
        learnSection(recipe),
        whoSection(recipe, store),
        moreSection(recipe, store, true)
      ])
    ]);
    bindDetailObserver(node);
    return node;
  }

  function notFound() {
    return {
      node: ui().el('article', { className: 'page rd-page rd-notfound' }, [
        breadcrumb(),
        ui().el('h1', {}, t('recipes.notFound')),
        ui().el('div', { className: 'rd-notfound-card' }, [
          ui().el('span', { className: 'rd-notfound-icon', 'aria-hidden': 'true' }, ui().icon('pot', 30)),
          ui().el('p', {}, t('recipes.notFoundHint')),
          ui().link('#/recipes', t('recipes.backToList'), 'button rd-notfound-link')
        ])
      ]),
      title: t('nav.recipes')
    };
  }

  function detail(recipe, context) {
    if (detailObserver) { detailObserver.disconnect(); detailObserver = null; }
    if (!recipe) return notFound();
    if (detailState.recipeId !== recipe.id) {
      detailState.recipeId = recipe.id;
      detailState.servings = 1;
      detailState.expanded = new Set();
    }
    var node = isMobileLayout() ? mobileDetail(recipe, context.store) : desktopDetail(recipe, context.store);
    return { node: node, title: recipe.name };
  }

  function list(context) {
    if (detailObserver) { detailObserver.disconnect(); detailObserver = null; }
    var index = helpers.ingredientIndex(context.store);
    return {
      node: isMobileLayout() ? mobileList(context.store, index) : desktopList(context.store, index),
      title: t('nav.recipes')
    };
  }

  GUIDE.pages.recipes = {
    render: function (route, context) {
      return route.id !== null && route.id !== undefined
        ? detail(context.store.getRecipe(route.id), context)
        : list(context);
    }
  };
})(window);
