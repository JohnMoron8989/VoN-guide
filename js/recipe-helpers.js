(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  var util = GUIDE.util;

  var LEARN_TYPE = { shop: 'shop', item: 'world', unknown: 'cook' };
  var GROUP_TAG_KEY = { egg: 'recipes.anyEgg', milk: 'recipes.anyMilk', meat: 'recipes.anyMeat', fruit: 'recipes.anyFruit' };
  var DISPLAY_TAGS = ['spicy', 'fruit', 'meat', 'bread', 'cake', 'cookies', 'donut', 'egg', 'veggie', 'omelet', 'sweets', 'sweet'];
  var indexCache = { store: null, index: null };

  function t(key, params) {
    return GUIDE.i18n ? GUIDE.i18n.t(key, params) : key;
  }

  function learnType(recipe) {
    var unlock = recipe && recipe.unlock;
    var type = unlock && !util.isRaw(unlock) && unlock.type ? String(unlock.type).toLocaleLowerCase() : '';
    return LEARN_TYPE[type] || 'cook';
  }

  function unlockText(recipe) {
    var value = recipe && recipe.unlock && !util.isRaw(recipe.unlock) ? recipe.unlock.value : null;
    return util.asArray(value).map(function (entry) { return String(entry); }).join(' ').toLocaleLowerCase();
  }

  function learnMeta(recipe) {
    var type = learnType(recipe);
    if (type === 'shop') {
      var raw = unlockText(recipe);
      var title = raw.indexOf('bakery') !== -1
        ? t('recipes.learnShopBakery')
        : (raw.indexOf('sakura') !== -1 || raw.indexOf('fest') !== -1 ? t('recipes.learnShopFestival') : t('item.recipeLearn.shop'));
      return {
        type: type, icon: 'bag', color: 'var(--coin)', short: t('learn.short.shop'),
        title: title, desc: t('learn.desc.shop')
      };
    }
    if (type === 'world') {
      return {
        type: type, icon: 'scroll', color: 'var(--accent)', short: t('learn.short.world'),
        title: t('item.recipeLearn.world'), desc: t('learn.desc.world')
      };
    }
    return {
      type: 'cook', icon: 'spark', color: 'var(--season-moonspring)', short: t('learn.short.cook'),
      title: t('item.recipeLearn.cooking'), desc: t('learn.desc.cook')
    };
  }

  function numericIds(ingredient) {
    return util.asArray(ingredient && ingredient.itemId).filter(function (id) { return typeof id === 'number'; });
  }

  function itemName(store, itemId) {
    var item = store && store.getItem(itemId);
    return item ? String(item.name) : t('item.unknownId', { id: GUIDE.i18n ? GUIDE.i18n.n(itemId) : itemId });
  }

  function commonGroupTag(ids, store) {
    var counts = Object.create(null);
    ids.forEach(function (id) {
      var item = store.getItem(id);
      (item && Array.isArray(item.tags) ? item.tags : []).forEach(function (tag) {
        if (GROUP_TAG_KEY[tag]) counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    var threshold = Math.ceil(ids.length / 2);
    return Object.keys(GROUP_TAG_KEY).find(function (tag) { return (counts[tag] || 0) >= threshold; }) || null;
  }

  function groupLabel(ingredient, store) {
    var ids = numericIds(ingredient);
    if (!ids.length) return '';
    if (ids.length === 1) return itemName(store, ids[0]);
    var tag = commonGroupTag(ids, store);
    if (tag === 'egg') return t('recipes.anyEgg');
    if (tag === 'milk') return t('recipes.anyMilk');
    if (tag === 'meat') return t('recipes.anyMeat');
    if (tag === 'fruit') return t('recipes.anyFruit');
    return t('recipes.anyOfN', { n: GUIDE.i18n ? GUIDE.i18n.n(ids.length) : ids.length });
  }

  function ingredientItemIds(recipe) {
    var ids = new Set();
    (recipe && recipe.ingredients || []).forEach(function (ingredient) {
      numericIds(ingredient).forEach(function (id) { ids.add(id); });
    });
    return ids;
  }

  function recipeMatchesItems(recipe, selected) {
    var chosen = selected instanceof Set ? Array.from(selected) : (selected || []);
    if (!chosen.length) return true;
    var ids = ingredientItemIds(recipe);
    return chosen.every(function (id) { return ids.has(Number(id)); });
  }

  function ingredientIndex(store) {
    if (indexCache.store === store && indexCache.index) return indexCache.index;
    var byItem = new Map();
    store.lists.recipes.forEach(function (recipe) {
      var seen = new Set();
      (recipe.ingredients || []).forEach(function (ingredient) {
        numericIds(ingredient).forEach(function (id) {
          if (seen.has(id)) return;
          seen.add(id);
          util.mapPush(byItem, id, recipe);
        });
      });
    });
    var collator;
    try { collator = new Intl.Collator(GUIDE.i18n ? GUIDE.i18n.getLocale() : 'en'); }
    catch (_) { collator = null; }
    var choices = Array.from(byItem.keys()).map(function (id) {
      return { id: id, item: store.getItem(id), count: byItem.get(id).length };
    }).filter(function (entry) { return !!entry.item; }).sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return collator ? collator.compare(a.item.name, b.item.name) : String(a.item.name).localeCompare(String(b.item.name));
    });
    var index = { byItem: byItem, choices: choices, total: choices.length };
    indexCache = { store: store, index: index };
    return index;
  }

  function firstIngredientItemId(recipe) {
    var ingredients = recipe && recipe.ingredients || [];
    for (var i = 0; i < ingredients.length; i += 1) {
      if (typeof ingredients[i].itemId === 'number') return ingredients[i].itemId;
    }
    for (var j = 0; j < ingredients.length; j += 1) {
      var ids = numericIds(ingredients[j]);
      if (ids.length) return ids[0];
    }
    return null;
  }

  function recipeTags(item) {
    return (item && Array.isArray(item.tags) ? item.tags : []).filter(function (tag) {
      return DISPLAY_TAGS.indexOf(tag) !== -1;
    });
  }

  function tagLabel(tag) {
    if (tag === 'fruit') return t('recipe.tag.fruit');
    if (tag === 'meat') return t('recipe.tag.meat');
    if (tag === 'bread') return t('recipe.tag.bread');
    if (tag === 'cake') return t('recipe.tag.cake');
    if (tag === 'cookies') return t('recipe.tag.cookies');
    if (tag === 'donut') return t('recipe.tag.donut');
    if (tag === 'egg') return t('recipe.tag.egg');
    if (tag === 'veggie') return t('recipe.tag.veggie');
    if (tag === 'omelet') return t('recipe.tag.omelet');
    if (tag === 'sweets') return t('recipe.tag.sweets');
    if (tag === 'sweet') return t('recipe.tag.sweet');
    if (tag === 'spicy') return t('recipe.tag.spicy');
    return '';
  }

  GUIDE.recipeHelpers = {
    learnType: learnType,
    learnMeta: learnMeta,
    groupLabel: groupLabel,
    ingredientItemIds: ingredientItemIds,
    recipeMatchesItems: recipeMatchesItems,
    ingredientIndex: ingredientIndex,
    firstIngredientItemId: firstIngredientItemId,
    recipeTags: recipeTags,
    tagLabel: tagLabel,
    itemName: itemName
  };
})(window);
