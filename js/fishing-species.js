(function (root, factory) {
  var rate = root && root.GUIDE ? root.GUIDE.fishingRate : null;
  if (!rate && typeof require === 'function') rate = require('./fishing-rate.js');
  var api = factory(rate);
  if (root) {
    root.GUIDE = root.GUIDE || {};
    root.GUIDE.fishingSpecies = api;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null, function (fishingRate) {
  'use strict';

  var SEASONS = ['spring', 'summer', 'autumn', 'winter', 'moonspring'];
  var VARIANT_RARITIES = ['giant', 'mutant', 'apocryphal', 'silver', 'golden'];
  var VARIANT_ORDER = ['normal'].concat(VARIANT_RARITIES);

  function finite(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function recordName(record) {
    if (!record) return '';
    if (typeof record.name === 'string') return record.name;
    if (record.name && typeof record.name === 'object') return record.name.en || record.name.id || '';
    return '';
  }

  function variantEntry(record) {
    return {
      fishId: record.id,
      itemId: record.itemId,
      name: recordName(record),
      price: finite(record.price),
      icon: record.icon,
      iconIndex: record.iconIndex,
      rarity: record.rarity || null
    };
  }

  function lookupRate(rateById, fishId) {
    if (!rateById) return null;
    var key = Number(fishId);
    if (typeof rateById.get === 'function') return rateById.get(key) || rateById.get(fishId) || null;
    return rateById[key] || rateById[fishId] || null;
  }

  // Species are the base fish (no rarity) followed by consecutive rarity records.
  // The usual case is four records (normal, giant, mutant, apocryphal), but a few
  // late-game species only have a silver/golden/mutant partner. Keep any run of
  // consecutive rarity records with the base so all 85 records stay represented.
  function groupSpecies(fishRecords) {
    var records = (Array.isArray(fishRecords) ? fishRecords : [])
      .filter(function (record) { return record && record.id !== null && record.id !== undefined; })
      .slice()
      .sort(function (a, b) { return Number(a.id) - Number(b.id); });
    var species = [];
    var index = 0;
    while (index < records.length) {
      var base = records[index];
      var variants = { normal: variantEntry(base) };
      var cursor = index + 1;
      var previousId = Number(base.id);
      while (cursor < records.length) {
        var record = records[cursor];
        var recordId = Number(record.id);
        var rarity = record.rarity;
        var isVariant = VARIANT_RARITIES.indexOf(rarity) !== -1;
        if (!isVariant) break;
        if (recordId !== previousId + 1) break;
        if (variants[rarity]) break;
        if (Object.keys(variants).length >= 5) break;
        variants[rarity] = variantEntry(record);
        previousId = recordId;
        cursor += 1;
      }
      var variantKeys = Object.keys(variants);
      species.push({
        id: Number(base.id),
        itemId: base.itemId,
        name: recordName(base),
        icon: base.icon,
        iconIndex: base.iconIndex,
        price: finite(base.price),
        variants: variants,
        variantKeys: variantKeys,
        variantCount: variantKeys.length
      });
      index = cursor;
    }
    return species;
  }

  function normalizedPlaceId(value) {
    return value === undefined || value === null || value === 'all' || value === '' ? null : String(value);
  }

  function normalizedSeason(value) {
    return value === undefined || value === null || value === 'all' || value === '' ? null : String(value);
  }

  function normalizedHour(value) {
    if (value === undefined || value === null || value === '' || value === 'all') return null;
    var hour = Number(value);
    return Number.isFinite(hour) ? hour : null;
  }

  function buildView(record, filters, selection, hour) {
    if (!record || !fishingRate) return null;
    return fishingRate.buildFishView(record, {
      placeId: normalizedPlaceId(filters.placeId),
      season: normalizedSeason(filters.season),
      hour: hour,
      hideZero: false
    }, selection || {});
  }

  function rateAt(view, placeId, seasonNames, start, end) {
    if (!view) return null;
    var place = (view.places || []).find(function (entry) {
      return String(entry.placeId) === String(placeId);
    });
    if (!place) return null;
    for (var groupIndex = 0; groupIndex < place.groups.length; groupIndex += 1) {
      var group = place.groups[groupIndex];
      var sharesSeason = (group.seasonNames || []).some(function (season) {
        return seasonNames.indexOf(season) !== -1;
      });
      if (!sharesSeason) continue;
      for (var periodIndex = 0; periodIndex < group.periods.length; periodIndex += 1) {
        var period = group.periods[periodIndex];
        if (String(period.timeStart) === String(start) && String(period.timeEnd) === String(end)) {
          return typeof period.rate === 'number' ? period.rate : null;
        }
      }
    }
    return null;
  }

  function collectContexts(species, rateById, filters, selection, ignoreHour) {
    var views = {};
    var normal = null;
    species.variantKeys.forEach(function (key) {
      var record = lookupRate(rateById, species.variants[key].fishId);
      views[key] = buildView(record, filters, selection, ignoreHour ? null : normalizedHour(filters.hour));
      if (key === 'normal') normal = views[key];
    });
    if (!normal) {
      normal = species.variantKeys.map(function (key) { return views[key]; }).find(Boolean) || null;
    }
    var candidates = [];
    if (!normal) return { views: views, candidates: candidates };
    (normal.places || []).forEach(function (place) {
      (place.groups || []).forEach(function (group) {
        (group.periods || []).forEach(function (period) {
          var rates = {};
          var total = 0;
          var positive = false;
          species.variantKeys.forEach(function (key) {
            var value = rateAt(views[key], place.placeId, group.seasonNames || [], period.timeStart, period.timeEnd);
            rates[key] = value;
            if (typeof value === 'number') {
              total += value;
              if (value > 0) positive = true;
            }
          });
          if (!positive) return;
          candidates.push({
            placeId: place.placeId,
            placeName: place.placeName,
            seasonNames: (group.seasonNames || []).slice(),
            timeStart: period.timeStart,
            timeEnd: period.timeEnd,
            rates: rates,
            total: total
          });
        });
      });
    });
    return { views: views, candidates: candidates };
  }

  function chooseBest(candidates) {
    var best = null;
    (candidates || []).forEach(function (candidate) {
      if (!best) { best = candidate; return; }
      if (candidate.total > best.total + 1e-9) { best = candidate; return; }
      if (Math.abs(candidate.total - best.total) <= 1e-9 && Number(candidate.timeStart) < Number(best.timeStart)) best = candidate;
    });
    return best;
  }

  function chooseLater(candidates, hour) {
    var scored = (candidates || []).map(function (candidate) {
      var start = Number(candidate.timeStart);
      var delta = Number.isFinite(start) ? (start - hour + 24) % 24 : 24;
      return { candidate: candidate, delta: delta };
    }).filter(function (entry) { return entry.delta > 0 || !Number.isFinite(entry.delta); });
    if (!scored.length) return chooseBest(candidates);
    scored.sort(function (a, b) {
      if (a.delta !== b.delta) return a.delta - b.delta;
      return b.candidate.total - a.candidate.total;
    });
    return scored[0].candidate;
  }

  function seasonsFor(species, rateById, filters, selection) {
    var found = Object.create(null);
    species.variantKeys.forEach(function (key) {
      var record = lookupRate(rateById, species.variants[key].fishId);
      var view = buildView(record, filters, selection, null);
      if (!view) return;
      (view.places || []).forEach(function (place) {
        (place.groups || []).forEach(function (group) {
          var catchable = (group.periods || []).some(function (period) {
            return typeof period.rate === 'number' && period.rate > 0;
          });
          if (!catchable) return;
          (group.seasonNames || []).forEach(function (season) { found[season] = true; });
        });
      });
    });
    return SEASONS.filter(function (season) { return found[season]; });
  }

  function markHours(hours, period) {
    if (!fishingRate || !period) return;
    for (var hour = 0; hour < 24; hour += 1) {
      if (fishingRate.periodCoversHour(period, hour)) hours[hour] = true;
    }
  }

  function hoursFor(species, rateById, filters, placeId, selection) {
    var hours = new Array(24).fill(false);
    if (!placeId) return hours;
    species.variantKeys.forEach(function (key) {
      var record = lookupRate(rateById, species.variants[key].fishId);
      var view = buildView(record, { placeId: placeId, season: filters.season, hour: null }, selection, null);
      if (!view) return;
      (view.places || []).forEach(function (place) {
        if (String(place.placeId) !== String(placeId)) return;
        (place.groups || []).forEach(function (group) {
          (group.periods || []).forEach(function (period) {
            if (typeof period.rate === 'number' && period.rate > 0) markHours(hours, period);
          });
        });
      });
    });
    return hours;
  }

  function speciesView(species, rateRecordByFishId, filters, selection) {
    filters = filters || {};
    selection = selection || {};
    var result = {
      status: 'none',
      rates: {},
      total: 0,
      context: null,
      seasons: [],
      hours: new Array(24).fill(false),
      placeCount: 0,
      startsAt: null
    };
    if (!species) return result;
    var hour = normalizedHour(filters.hour);
    var active = collectContexts(species, rateRecordByFishId, filters, selection, false);
    var best = chooseBest(active.candidates);
    var used = active.candidates;
    if (best) {
      result.status = 'catchable';
    } else if (hour !== null) {
      var later = collectContexts(species, rateRecordByFishId, filters, selection, true);
      best = chooseLater(later.candidates, hour);
      used = later.candidates;
      if (best) result.status = 'later';
    }
    if (best) {
      result.rates = best.rates;
      result.total = best.total;
      result.context = {
        placeId: best.placeId,
        placeName: best.placeName,
        seasonNames: best.seasonNames,
        timeStart: best.timeStart,
        timeEnd: best.timeEnd
      };
      result.startsAt = Number(best.timeStart);
      var places = Object.create(null);
      used.forEach(function (candidate) { places[String(candidate.placeId)] = true; });
      result.placeCount = Object.keys(places).length;
      result.hours = hoursFor(species, rateRecordByFishId, filters, filters.placeId || best.placeId, selection);
    }
    result.seasons = seasonsFor(species, rateRecordByFishId, filters, selection);
    return result;
  }

  function variantPlaces(record, filters, selection) {
    filters = filters || {};
    var view = buildingView(record, filters, selection);
    if (!view) return { places: [], bestPct: null };
    var places = [];
    (view.places || []).forEach(function (place) {
      if (!(place.bestPct > 0)) return;
      var seasons = Object.create(null);
      var hours = new Array(24).fill(false);
      (place.groups || []).forEach(function (group) {
        (group.periods || []).forEach(function (period) {
          if (!(typeof period.rate === 'number' && period.rate > 0)) return;
          (group.seasonNames || []).forEach(function (season) { seasons[season] = true; });
          markHours(hours, period);
        });
      });
      places.push({
        placeId: place.placeId,
        placeName: place.placeName,
        bestPct: place.bestPct,
        seasons: SEASONS.filter(function (season) { return seasons[season]; }),
        hours: hours
      });
    });
    places.sort(function (a, b) {
      if (b.bestPct !== a.bestPct) return b.bestPct - a.bestPct;
      return String(a.placeName || a.placeId).localeCompare(String(b.placeName || b.placeId));
    });
    return { places: places, bestPct: places.length ? places[0].bestPct : null };
  }

  function buildingView(record, filters, selection) {
    if (!record || !fishingRate) return null;
    return fishingRate.buildFishView(record, {
      placeId: normalizedPlaceId(filters.placeId),
      season: normalizedSeason(filters.season),
      hour: null,
      hideZero: true
    }, selection || {});
  }

  function uniqueNumbers(values) {
    return values.map(Number).filter(function (value, index, list) {
      return Number.isFinite(value) && list.indexOf(value) === index;
    });
  }

  function requirementFor(variantRecordId, rules, selection) {
    selection = selection || {};
    var rodValues = [];
    var baitValues = [];
    (Array.isArray(rules) ? rules : []).forEach(function (rule) {
      if (!rule || String(rule.fishId) !== String(variantRecordId)) return;
      (rule.requires || []).forEach(function (requirement) {
        if (!requirement) return;
        var values = Array.isArray(requirement.value) ? requirement.value : [requirement.value];
        if (requirement.type === 'rod') rodValues = rodValues.concat(values);
        if (requirement.type === 'bait') baitValues = baitValues.concat(values);
      });
    });
    rodValues = uniqueNumbers(rodValues);
    baitValues = uniqueNumbers(baitValues);
    var rodMet = !rodValues.length || (selection.rodId !== null && selection.rodId !== undefined && rodValues.indexOf(Number(selection.rodId)) !== -1);
    var baitMet = !baitValues.length || (selection.baitId !== null && selection.baitId !== undefined && baitValues.indexOf(Number(selection.baitId)) !== -1);
    var needs = null;
    var type = null;
    if (!rodMet) {
      needs = Math.min.apply(Math, rodValues);
      type = 'rod';
    } else if (!baitMet) {
      needs = Math.min.apply(Math, baitValues);
      type = 'bait';
    }
    return {
      met: rodMet && baitMet,
      needs: needs,
      type: type,
      rodValues: rodValues,
      baitValues: baitValues
    };
  }

  function comboId(selection) {
    selection = selection || {};
    if (selection.baitId === null || selection.baitId === undefined) return 'no-bait';
    if (selection.rodId === null || selection.rodId === undefined) return null;
    return 'rod-' + Number(selection.rodId) + '-bait-' + Number(selection.baitId);
  }

  function equipmentFor(equipment, selection) {
    var id = comboId(selection);
    if (!id) return null;
    var list = Array.isArray(equipment) ? equipment : [];
    return list.find(function (entry) { return entry && entry.id === id; }) ||
      list.find(function (entry) { return entry && entry.id === 'no-bait'; }) || null;
  }

  function hourRanges(hours) {
    var list = Array.isArray(hours) ? hours : [];
    if (list.length === 24 && list.every(Boolean)) return [{ start: 0, end: 24, allDay: true }];
    var ranges = [];
    var hour = 0;
    while (hour < 24) {
      if (!list[hour]) { hour += 1; continue; }
      var start = hour;
      while (hour < 24 && list[hour]) hour += 1;
      ranges.push({ start: start, end: hour });
    }
    if (ranges.length > 1 && ranges[0].start === 0 && ranges[ranges.length - 1].end === 24) {
      var first = ranges.shift();
      var last = ranges.pop();
      ranges.unshift({ start: last.start, end: 24 + first.end });
    }
    return ranges;
  }

  return {
    SEASONS: SEASONS,
    VARIANT_ORDER: VARIANT_ORDER,
    groupSpecies: groupSpecies,
    speciesView: speciesView,
    variantPlaces: variantPlaces,
    requirementFor: requirementFor,
    comboId: comboId,
    equipmentFor: equipmentFor,
    hourRanges: hourRanges,
    recordName: recordName
  };
});
