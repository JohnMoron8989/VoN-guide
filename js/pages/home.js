(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  GUIDE.pages = GUIDE.pages || {};

  var SEASONS = ['spring', 'summer', 'autumn', 'winter', 'moonspring'];
  var CURRY_SAUCE_ID = 624;
  var WHEAT_ID = 1543;
  var HERO_MAP = 'rmMap_Gate';
  var FISHING_HOUR = 10;
  var state = { questType: 'all', birthdaySeason: null };

  function text(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object' && !Array.isArray(value)) {
      if (value.raw !== undefined) return String(value.raw);
      if (value.en !== undefined) return String(value.en);
      if (value.id !== undefined) return String(value.id);
    }
    return String(value);
  }

  function itemName(item) {
    if (!item) return '';
    if (typeof item.name === 'object' && item.name !== null) {
      if (item.name.raw !== undefined) return text(item.name.raw);
      if (item.name.en !== undefined) return text(item.name.en);
    }
    return text(item.name);
  }

  function seasonLabel(season) { return GUIDE.i18n.t('fishing.rates.season.' + season); }

  function seasonColor(season) { return '--dot: var(--season-' + season + ')'; }

  function portrait(character, size, width, height) {
    var ui = GUIDE.ui;
    var source = GUIDE.util.thumb('portrait', character && character.portrait);
    if (!source) return ui.spriteImage(character && character.portrait, '', size || 58);
    return ui.el('img', {
      src: source,
      alt: '',
      width: width || size || 58,
      height: height || size || 58,
      loading: 'lazy'
    });
  }

  function sectionHeading(title, id) {
    return GUIDE.ui.el('h2', { className: 'home-section-title', id: id }, title);
  }

  function heroIllustration(store) {
    var ui = GUIDE.ui;
    var people = store.lists.characters.filter(function (character) { return character.portrait; }).slice(0, 3);
    var mapSource = GUIDE.util.thumb('map', HERO_MAP);
    return ui.el('div', { className: 'home-illustration', 'aria-hidden': 'true' }, [
      ui.el('div', { className: 'illustration-map' }, [
        mapSource ? ui.el('img', { src: mapSource, alt: '', loading: 'lazy' }) : null
      ]),
      ui.el('div', { className: 'arch-stack illustration-people' }, people.map(function (character) {
        return ui.el('div', { className: 'arch' }, portrait(character, 104, 104, 132));
      })),
      ui.el('span', { className: 'illustration-badge' }, ui.icon('moon', 22))
    ]);
  }

  function heroSearch() {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var input = ui.el('input', {
      id: 'home-search', type: 'search', className: 'home-search-input', autocomplete: 'off',
      placeholder: t('home.search.placeholder'), 'aria-label': t('home.search.label')
    });
    var results = ui.el('div', {
      id: 'home-search-results', className: 'search-panel home-search-results', role: 'listbox', hidden: true
    });
    var field = ui.el('div', { className: 'home-search-field' }, [
      ui.icon('search', 20), input, ui.el('span', { className: 'home-search-key', 'aria-hidden': 'true', title: t('home.search.key') }, '/')
    ]);
    function openOverlay(value) {
      if (GUIDE.app && typeof GUIDE.app.openSearch === 'function') GUIDE.app.openSearch(value || undefined);
    }

    var mobileTrigger = ui.el('button', {
      type: 'button', className: 'home-search-field home-search-trigger', 'aria-haspopup': 'dialog',
      'aria-label': t('home.search.label'), onClick: function () { openOverlay(); }
    }, [ui.icon('search', 20), t('home.search.placeholder')]);

    var suggestions = GUIDE.search.suggestions(GUIDE.i18n);
    var chips = ui.el('div', { className: 'home-try' }, [
      ui.el('span', { className: 'home-try-label' }, t('home.try'))
    ].concat(suggestions.map(function (term) {
      return ui.el('button', {
        type: 'button', className: 'home-chip', onClick: function () {
          if (input.offsetParent === null) { openOverlay(term); return; }
          input.value = term;
          if (GUIDE.app && GUIDE.app.search) GUIDE.app.search.focus();
          else input.focus();
        }
      }, term);
    })));

    return ui.el('div', { className: 'home-search' }, [
      ui.el('div', { className: 'home-search-box' }, [field, results]),
      mobileTrigger,
      chips
    ]);
  }

  function taskCard(options) {
    var ui = GUIDE.ui;
    var label = GUIDE.i18n.t('home.open', { name: options.openName });
    return ui.el('a', {
      href: options.href, className: 'task-card', 'aria-label': label, title: label
    }, [
      ui.el('div', { className: 'task-preview' }, options.preview),
      ui.el('div', { className: 'task-body' }, [
        ui.el('h3', { className: 'task-title' }, options.title),
        ui.el('p', { className: 'task-sub' }, options.subtitle),
        ui.el('span', { className: 'task-open' }, [label, ui.icon('arrow', 15)])
      ])
    ]);
  }

  function giftPreview(store) {
    var ui = GUIDE.ui;
    var entries = (store.giftsByItem.get(CURRY_SAUCE_ID) || []).filter(function (entry) {
      return entry.reaction === 'loved';
    });
    var people = entries.map(function (entry) { return store.getCharacter(entry.characterId); }).filter(Boolean).slice(0, 3);
    if (!people.length) people = store.lists.characters.filter(function (character) { return character.portrait; }).slice(0, 3);
    return [
      ui.el('div', { className: 'arch-stack' }, people.map(function (character) {
        return ui.el('div', { className: 'arch' }, portrait(character, 58, 58, 72));
      })),
      ui.el('span', { className: 'task-heart' }, ui.icon('heart', 16))
    ];
  }

  function ingredientChip(ingredient, store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var ids = GUIDE.util.asArray(ingredient && ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
    if (!ids.length) return null;
    var label = ids.length > 1 ? t('home.cook.anyOf', { n: n(ids.length) }) : itemName(store.getItem(ids[0]));
    if (!label) return null;
    return ui.el('span', { className: 'recipe-chip' }, [
      ui.el('span', {}, label),
      ingredient.count !== null && ingredient.count !== undefined ? ui.el('span', { className: 'recipe-count' }, '×' + n(ingredient.count)) : null
    ]);
  }

  function cookPreview(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var recipe = (store.recipesUsingItem.get(WHEAT_ID) || [])[0];
    if (!recipe) {
      var wheat = itemName(store.getItem(WHEAT_ID));
      return wheat ? ui.el('span', { className: 'fish-preview-name' }, t('home.cook.anyTag', { tag: wheat })) : null;
    }
    var chips = (recipe.ingredients || []).slice(0, 2).map(function (ingredient) {
      return ingredientChip(ingredient, store);
    }).filter(Boolean);
    var result = store.getItem(recipe.resultItemId);
    return ui.el('div', { className: 'cook-preview' }, chips.concat([
      ui.el('span', { className: 'cook-arrow' }, ui.icon('arrow', 16)),
      ui.el('span', { className: 'dish-tile' }, result ? ui.spriteImage(result.icon, '', 32) : ui.icon('pot', 20))
    ]));
  }

  function fishPreview(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var chances = store.fishingChances({ time: FISHING_HOUR });
    var entry = chances.entries[0];
    var fish = entry && entry.fish;
    var record = fish ? store.lists.fishingRate.find(function (candidate) {
      return String(candidate.id) === String(fish.id) || String(candidate.itemId) === String(fish.id);
    }) : null;
    if (!record) record = store.lists.fishingRate[0];
    if (!record) return null;

    var view = GUIDE.fishingRate && GUIDE.fishingRate.buildFishView
      ? GUIDE.fishingRate.buildFishView(record, { hour: FISHING_HOUR }, { baitId: null })
      : null;
    var rate = view ? GUIDE.fishingRate.formatPercent(view.bestPct) : '-';
    var hours = [];
    for (var hour = 0; hour < 24; hour += 1) {
      var active = (record.places || []).some(function (place) {
        return (place.seasons || []).some(function (season) {
          return (season.periods || []).some(function (period) {
            var value = period.calculatedCatchRatesPercent && period.calculatedCatchRatesPercent['no-bait'];
            return Number(value) > 0 && GUIDE.fishingRate.periodCoversHour(period, hour);
          });
        });
      });
      hours.push(active);
    }
    var name = text(record.name) || text(fish && fish.name);
    return ui.el('div', { className: 'fish-preview' }, [
      ui.el('div', { className: 'fish-preview-top' }, [
        ui.el('span', { className: 'fish-preview-name' }, name),
        ui.el('span', { className: 'fish-preview-rate', title: t('home.fish.chance'), 'aria-label': t('home.fish.chance') + ': ' + rate }, rate)
      ]),
      ui.el('div', { className: 'mini-strip', 'aria-hidden': 'true' }, hours.map(function (value) {
        return ui.el('span', { className: 'mini-cell' + (value ? ' is-active' : '') });
      })),
      ui.el('span', { className: 'fish-hours-label' }, t('home.fish.hours'))
    ]);
  }

  function chestPreviewData(store) {
    var chosen = null;
    store.chestIndexes.chestsByMap.forEach(function (chests, mapId) {
      if (chosen) return;
      var groups = new Map();
      chests.forEach(function (chest) {
        if (!chest || !chest.position) return;
        var key = String(chest.areaId === null || chest.areaId === undefined ? chest.room : chest.areaId);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(chest);
      });
      groups.forEach(function (group, areaId) {
        if (chosen || group.length < 2) return;
        var map = store.maps.get(String(mapId));
        var area = map && (map.areas || []).find(function (candidate) { return String(candidate.id) === areaId; });
        var size = (area && area.size) || group[0].roomSize || (map && map.size);
        var source = area && area.image ? GUIDE.util.thumb('map', area.image.path) : null;
        if (!source || !size) return;
        chosen = { mapId: String(mapId), areaId: areaId, source: source, size: size, chests: group };
      });
    });
    return chosen;
  }

  function chestPreview(store) {
    var ui = GUIDE.ui;
    var data = chestPreviewData(store);
    if (!data) return null;
    return ui.el('div', { className: 'chest-preview' }, ui.el('div', {
      className: 'chest-map-frame', 'aria-hidden': 'true',
      style: '--map-aspect: ' + data.size.width + ' / ' + data.size.height
    }, [ui.el('img', { src: data.source, alt: '', loading: 'lazy' })].concat(data.chests.map(function (chest, index) {
      var position = GUIDE.chestsLogic.markerPosition(chest, data.size);
      if (!position) return null;
      var mark = chest.mark === null || chest.mark === undefined ? index + 1 : chest.mark;
      var left = Math.max(8, Math.min(92, position.leftPct));
      var top = Math.max(12, Math.min(88, position.topPct));
      return ui.el('span', {
        className: 'chest-pin',
        style: 'left: ' + left.toFixed(2) + '%; top: ' + top.toFixed(2) + '%'
      }, String(mark));
    }))));
  }

  function tasksSection(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var chest = chestPreviewData(store);
    var giftName = itemName(store.getItem(CURRY_SAUCE_ID)) || t('common.unknown');
    var ingredientName = itemName(store.getItem(WHEAT_ID)) || t('common.unknown');
    var cards = [
      { href: '#/characters', openName: t('nav.characters'), title: t('home.task.gift'), subtitle: t('home.task.giftSub', { name: giftName }), preview: giftPreview(store) },
      { href: '#/recipes', openName: t('nav.recipes'), title: t('home.task.cook'), subtitle: t('home.task.cookSub', { name: ingredientName }), preview: cookPreview(store) },
      { href: '#/fishing', openName: t('nav.fishing'), title: t('home.task.fish'), subtitle: t('home.task.fishSub'), preview: fishPreview(store) },
      {
        href: chest ? '#/maps/' + encodeURIComponent(chest.mapId) + '/' + encodeURIComponent(chest.areaId) : '#/maps',
        openName: t('nav.maps'), title: t('home.task.chest'), subtitle: t('home.task.chestSub'), preview: chestPreview(store)
      }
    ];
    return ui.el('section', { className: 'home-section', 'aria-labelledby': 'home-tasks-title' }, [
      ui.el('div', { className: 'home-section-head' }, [sectionHeading(t('home.tasks.title'), 'home-tasks-title')]),
      ui.el('div', { className: 'task-grid' }, cards.map(taskCard))
    ]);
  }

  function questTypeLabel(type) {
    if (type === 'adventure') return GUIDE.i18n.t('home.quests.type.adventure');
    if (type === 'character') return GUIDE.i18n.t('home.quests.type.character');
    if (type === 'main') return GUIDE.i18n.t('home.quests.type.main');
    if (type === 'world') return GUIDE.i18n.t('home.quests.type.world');
    return text(type);
  }

  function questRewardChips(quest) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var rewards = quest.rewards || [];
    var chips = [];
    var xp = rewards.filter(function (reward) { return reward.type === 'xp'; }).reduce(function (sum, reward) {
      return sum + Number(typeof reward.value === 'number' ? reward.value : reward.count || 0);
    }, 0);
    var gold = rewards.filter(function (reward) { return reward.type === 'currency'; }).reduce(function (sum, reward) {
      return sum + Number(reward.count || 0);
    }, 0);
    var items = rewards.filter(function (reward) { return reward.type === 'item'; }).reduce(function (sum, reward) {
      return sum + Number(reward.count || 0);
    }, 0);
    if (gold) chips.push(ui.el('span', { className: 'reward-chip' }, [ui.el('span', { className: 'coin-dot' }), t('home.quests.reward.gold', { n: n(gold) })]));
    if (xp) chips.push(ui.el('span', { className: 'reward-chip' }, t('home.quests.reward.xp', { n: n(xp) })));
    if (items) chips.push(ui.el('span', { className: 'reward-chip' }, GUIDE.i18n.plural('home.quests.reward.items', items, { n: n(items) })));
    return chips;
  }

  function questCard(quest) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var steps = (quest.steps || []).length;
    return ui.el('a', {
      href: '#/quests/' + encodeURIComponent(quest.id), className: 'mini-quest-card'
    }, [
      ui.el('div', { className: 'mini-quest-top' }, [
        ui.el('h3', { className: 'mini-quest-title' }, text(quest.title)),
        ui.el('span', { className: 'mini-quest-steps' }, GUIDE.i18n.plural('home.quests.steps', steps, { n: n(steps) }))
      ]),
      ui.el('div', { className: 'mini-quest-meta' }, [
        ui.el('span', { className: 'type-chip' }, questTypeLabel(quest.type))
      ].concat(questRewardChips(quest)))
    ]);
  }

  function startPanel(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var mainQuests = store.lists.quests.filter(function (quest) { return quest.type === 'main'; });
    var first = mainQuests[0];
    var rows = mainQuests.slice(0, 5).map(function (quest, index) {
      return ui.el('li', { className: 'start-row' }, ui.el('a', { href: '#/quests/' + encodeURIComponent(quest.id) }, [
        ui.el('span', { className: 'start-number' }, n(index + 1)),
        ui.el('span', {}, text(quest.title)),
        ui.icon('chev', 18)
      ]));
    });
    return ui.el('div', { className: 'start-panel' }, [
      ui.el('p', { className: 'start-eyebrow' }, t('home.start.eyebrow')),
      ui.el('h2', { className: 'start-title' }, t('home.start.title')),
      ui.el('p', { className: 'start-count' }, t('home.start.count', { n: n(mainQuests.length) })),
      rows.length ? ui.el('ol', { className: 'start-list' }, rows) : ui.emptyState('notYet'),
      ui.el('a', { className: 'start-cta', href: first ? '#/quests/' + encodeURIComponent(first.id) : '#/quests' }, t('home.start.cta'))
    ]);
  }

  function questsSection(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var quests = store.lists.quests;
    var types = [];
    quests.forEach(function (quest) {
      if (types.indexOf(quest.type) === -1) types.push(quest.type);
    });
    if (state.questType !== 'all' && types.indexOf(state.questType) === -1) state.questType = 'all';

    var cards = ui.el('div', { className: 'mini-quest-grid' });
    var chips = ui.el('div', { className: 'quest-chips', role: 'group', 'aria-label': t('home.quests.title') });
    var chipNodes = [];

    function updateCards() {
      var filtered = state.questType === 'all' ? quests : quests.filter(function (quest) { return quest.type === state.questType; });
      var nodes = filtered.slice(0, 3).map(questCard);
      nodes.push(ui.el('a', { className: 'browse-all-tile', href: '#/quests' }, t('home.quests.all', { n: n(quests.length) })));
      cards.replaceChildren.apply(cards, nodes);
    }

    function chip(type, label, count) {
      var button = ui.el('button', {
        type: 'button', className: 'filter-chip', 'aria-pressed': String(state.questType === type),
        onClick: function () {
          state.questType = type;
          chipNodes.forEach(function (node) {
            node.button.setAttribute('aria-pressed', String(node.type === type));
          });
          updateCards();
        }
      }, [ui.el('span', {}, label), ui.el('span', { className: 'filter-count' }, n(count))]);
      chipNodes.push({ type: type, button: button });
      chips.appendChild(button);
    }

    chip('all', t('common.all'), quests.length);
    types.forEach(function (type) {
      chip(type, questTypeLabel(type), quests.filter(function (quest) { return quest.type === type; }).length);
    });
    updateCards();

    return ui.el('section', { className: 'home-section' }, ui.el('div', { className: 'home-quests' }, [
      ui.el('div', { className: 'quest-block' }, [
        ui.el('div', { className: 'quest-block-head' }, [
          sectionHeading(t('home.quests.title')),
          ui.link('#/quests', t('home.quests.browse'), 'home-section-link')
        ]),
        chips,
        cards
      ]),
      startPanel(store)
    ]));
  }

  function birthdaysSection(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var characters = store.lists.characters.filter(function (character) { return !!character.birthday; });
    var available = SEASONS.filter(function (season) {
      return characters.some(function (character) { return character.birthday.season === season; });
    });
    if (!available.length) return null;
    if (available.indexOf(state.birthdaySeason) === -1) state.birthdaySeason = available[0];

    var row = ui.el('div', { className: 'birthday-row' });
    var buttons = [];

    function updateRow() {
      var people = characters.filter(function (character) { return character.birthday.season === state.birthdaySeason; })
        .sort(function (a, b) { return a.birthday.day - b.birthday.day || text(a.name).localeCompare(text(b.name)); });
      row.replaceChildren.apply(row, people.length ? people.map(function (character) {
        return ui.el('a', {
          href: '#/characters/' + character.id, className: 'birthday-person',
          'aria-label': t('home.birthdays.label', { name: text(character.name), n: n(character.birthday.day) })
        }, [
          ui.el('span', { className: 'birthday-arch' }, [
            ui.el('span', { className: 'arch' }, portrait(character, 62, 62, 78)),
            ui.el('span', { className: 'day-pill' }, t('home.birthdays.day', { n: n(character.birthday.day) }))
          ]),
          ui.el('span', { className: 'birthday-name' }, text(character.name))
        ]);
      }) : [ui.emptyState('noResults')]);
    }

    var chips = ui.el('div', { className: 'season-chips', role: 'group', 'aria-label': t('home.birthdays.title') }, available.map(function (season) {
      var button = ui.el('button', {
        type: 'button', className: 'season-chip', 'aria-pressed': String(season === state.birthdaySeason),
        onClick: function () {
          state.birthdaySeason = season;
          buttons.forEach(function (node) {
            node.button.setAttribute('aria-pressed', String(node.season === season));
          });
          updateRow();
        }
      }, [
        ui.el('span', { className: 'season-dot', 'aria-hidden': 'true', style: seasonColor(season) }),
        seasonLabel(season)
      ]);
      buttons.push({ season: season, button: button });
      return button;
    }));
    updateRow();

    return ui.el('section', { className: 'home-section', 'aria-labelledby': 'home-birthdays-title' }, [
      ui.el('div', { className: 'birthday-head' }, [sectionHeading(t('home.birthdays.title'), 'home-birthdays-title'), chips]),
      row
    ]);
  }

  function browseCounts(store) {
    var t = GUIDE.i18n.t;
    var n = GUIDE.i18n.n;
    var fish = store.lists.fish;
    var species = fish.filter(function (entry) { return entry.rarity === null || entry.rarity === undefined; }).length;
    var variants = Math.max(0, fish.length - species);
    var chests = store.data && store.data.chests && Number.isFinite(Number(store.data.chests.count))
      ? Number(store.data.chests.count)
      : Array.from(store.chestIndexes.chestsByMap.values()).reduce(function (sum, list) { return sum + list.length; }, 0);
    return {
      characters: t('home.browse.characters', { n: n(store.lists.characters.length) }),
      fishing: t('home.browse.fishing', { species: n(species), variants: n(variants) }),
      maps: t('home.browse.maps', { maps: n(store.lists.maps.length), chests: n(chests) }),
      events: store.lists.events.length ? t('home.browse.events', { n: n(store.lists.events.length) }) : t('home.browse.soon'),
      quests: t('home.browse.quests', { n: n(store.lists.quests.length) }),
      recipes: t('home.browse.recipes', { n: n(store.lists.recipes.length) })
    };
  }

  function browseRow(item, counts) {
    var ui = GUIDE.ui;
    var children = [
      ui.el('span', { className: 'topic-icon' }, ui.icon(item.icon, 22)),
      ui.el('span', { className: 'topic-body' }, [
        ui.el('span', { className: 'topic-title' }, item.title),
        ui.el('span', { className: 'topic-count' }, counts[item.key])
      ]),
      item.href ? ui.el('span', { className: 'topic-chev' }, ui.icon('chev', 18)) : null
    ];
    if (!item.href) return ui.el('div', { className: 'topic-row is-disabled', 'aria-disabled': 'true' }, children);
    return ui.el('a', { className: 'topic-row', href: item.href }, children);
  }

  function browseSection(store) {
    var ui = GUIDE.ui;
    var t = GUIDE.i18n.t;
    var counts = browseCounts(store);
    var items = [
      { key: 'characters', title: t('nav.characters'), href: '#/characters', icon: 'users' },
      { key: 'fishing', title: t('nav.fishing'), href: '#/fishing', icon: 'fish' },
      { key: 'maps', title: t('nav.maps'), href: '#/maps', icon: 'map' },
      { key: 'events', title: t('nav.events'), href: store.lists.events.length ? '#/events' : null, icon: 'cal' },
      { key: 'quests', title: t('nav.quests'), href: '#/quests', icon: 'scroll' },
      { key: 'recipes', title: t('nav.recipes'), href: '#/recipes', icon: 'pot' }
    ];
    return ui.el('section', { className: 'home-section', 'aria-labelledby': 'home-browse-title' }, [
      ui.el('div', { className: 'home-section-head' }, [sectionHeading(t('home.browse.title'), 'home-browse-title')]),
      ui.el('ul', { className: 'browse-list' }, items.map(function (item) {
        return ui.el('li', {}, browseRow(item, counts));
      }))
    ]);
  }

  GUIDE.pages.home = {
    render: function (route, context) {
      var ui = GUIDE.ui;
      var t = GUIDE.i18n.t;
      var store = context.store;
      var node = ui.el('div', { className: 'page home-page' }, [
        ui.el('section', { className: 'home-hero', 'aria-labelledby': 'home-title' }, [
          ui.el('div', { className: 'home-hero-copy' }, [
            ui.el('p', { className: 'eyebrow' }, t('home.eyebrow')),
            ui.el('h1', { className: 'home-title', id: 'home-title' }, [
              t('home.title.a'),
              ui.el('span', { className: 'home-title-accent' }, t('home.title.b'))
            ]),
            ui.el('p', { className: 'home-lede' }, t('home.lede')),
            heroSearch()
          ]),
          heroIllustration(store)
        ]),
        route.unknown ? ui.notice(t('route.unknown'), 'warning') : null,
        tasksSection(store),
        questsSection(store),
        birthdaysSection(store),
        browseSection(store)
      ]);
      return { node: node, title: t('nav.home') };
    }
  };
})(window);
