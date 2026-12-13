(function (root) {
  'use strict';
  var GUIDE = root.GUIDE = root.GUIDE || {};
  var viewerId = 0;

  function t(key, params) { return GUIDE.i18n.t(key, params); }

  function clamp(value) { return Math.max(0.25, Math.min(8, value)); }

  function create(config) {
    config = config || {};
    var ui = GUIDE.ui;
    var uid = 'mv' + (++viewerId);
    var host = config.container;
    if (!host) throw new Error('mapViewer.create requires a container');
    var viewport = ui.el('div', {
      className: 'md-viewport' + (config.className ? ' ' + config.className : ''),
      tabindex: '0',
      role: 'group',
      'aria-label': config.ariaLabel || t('maps.viewer.panArea')
    });
    var stage = ui.el('div', { className: 'md-stage' });
    var image = ui.el('img', {
      className: 'md-stage-image',
      src: config.image,
      alt: config.alt || '',
      draggable: 'false',
      loading: config.eager === false ? 'lazy' : 'eager',
      decoding: 'async'
    });
    var pins = ui.el('div', { className: 'md-pins' });
    stage.appendChild(image);
    stage.appendChild(pins);
    viewport.appendChild(stage);
    host.appendChild(viewport);

    var naturalWidth = Number(config.width) || 0;
    var naturalHeight = Number(config.height) || 0;
    var scale = 1;
    var fitScale = 1;
    var x = 0;
    var y = 0;
    var closed = false;
    var pinsById = new Map();
    var markers = [];
    var pointers = new Map();
    var dragging = false;
    var selectedKey = null;

    if (naturalWidth && naturalHeight) {
      stage.style.width = naturalWidth + 'px';
      stage.style.height = naturalHeight + 'px';
    }

    function ready() { return naturalWidth > 0 && naturalHeight > 0 && viewport.clientWidth > 0 && viewport.clientHeight > 0; }

    function draw() {
      stage.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
      var pinScale = 1 / scale;
      pinsById.forEach(function (pin) { pin.style.setProperty('--pin-scale', pinScale); });
      viewport.classList.toggle('is-zoomed', scale > fitScale + 0.01);
      if (typeof config.onZoom === 'function') config.onZoom(scale, fitScale);
    }

    function centerAt(nextScale) {
      scale = clamp(nextScale);
      x = (viewport.clientWidth - naturalWidth * scale) / 2;
      y = (viewport.clientHeight - naturalHeight * scale) / 2;
      draw();
    }

    function fit() {
      if (!ready()) return;
      fitScale = clamp(Math.min(viewport.clientWidth / naturalWidth, viewport.clientHeight / naturalHeight));
      centerAt(fitScale);
    }

    function actual() {
      if (!ready()) return;
      centerAt(1);
    }

    function zoomTo(nextScale, clientX, clientY) {
      if (!ready()) {
        scale = clamp(nextScale);
        draw();
        return;
      }
      var next = clamp(nextScale);
      if (Math.abs(next - scale) < 0.0001) return;
      var bounds = viewport.getBoundingClientRect();
      var cx = clientX === undefined ? viewport.clientWidth / 2 : clientX - bounds.left;
      var cy = clientY === undefined ? viewport.clientHeight / 2 : clientY - bounds.top;
      var ratio = next / scale;
      x = cx - (cx - x) * ratio;
      y = cy - (cy - y) * ratio;
      scale = next;
      draw();
    }

    function zoomBy(factor, clientX, clientY) { zoomTo(scale * factor, clientX, clientY); }

    function panToMarker(key) {
      if (!ready()) return;
      var marker = markers.find(function (entry) { return String(entry.key) === String(key); });
      if (!marker) return;
      if (scale <= fitScale + 0.01) return;
      var px = (Number(marker.leftPct) || 0) / 100 * naturalWidth * scale;
      var py = (Number(marker.topPct) || 0) / 100 * naturalHeight * scale;
      x = viewport.clientWidth / 2 - px;
      y = viewport.clientHeight / 2 - py;
      draw();
    }

    function applyMarkerState(pin, marker) {
      var selected = selectedKey !== null && String(marker.key) === String(selectedKey);
      pin.classList.toggle('is-selected', selected);
      pin.setAttribute('aria-pressed', String(selected));
      pin.classList.toggle('is-locked', !!marker.locked);
    }

    function renderMarkers() {
      pins.replaceChildren();
      pinsById.clear();
      markers.forEach(function (marker, markerIndex) {
        var labelId = 'md-pin-label-' + uid + '-' + markerIndex;
        var pin = ui.el('button', {
          type: 'button',
          className: 'md-pin',
          'aria-labelledby': labelId,
          'aria-pressed': 'false'
        }, [
          String(marker.number === null || marker.number === undefined ? '' : marker.number),
          ui.el('span', { id: labelId, className: 'visually-hidden' }, marker.label || '')
        ]);
        pin.style.left = (Number(marker.leftPct) || 0) + '%';
        pin.style.top = (Number(marker.topPct) || 0) + '%';
        if (marker.locked) {
          pin.appendChild(ui.el('span', { className: 'md-pin__lock', 'aria-hidden': 'true' }, ui.icon('lock', 9)));
        }
        pin.addEventListener('click', function (event) {
          event.stopPropagation();
          selectedKey = marker.key;
          pinsById.forEach(function (entry, key) {
            var entryMarker = markers.find(function (candidate) { return String(candidate.key) === String(key); });
            if (entryMarker) applyMarkerState(entry, entryMarker);
          });
          if (typeof config.onMarkerClick === 'function') config.onMarkerClick(marker.key, pin);
        });
        pin.addEventListener('pointerenter', function () {
          if (typeof config.onMarkerHover === 'function') config.onMarkerHover(marker.key, true);
        });
        pin.addEventListener('pointerleave', function () {
          if (typeof config.onMarkerHover === 'function') config.onMarkerHover(marker.key, false);
        });
        pin.addEventListener('focus', function () {
          if (typeof config.onMarkerHover === 'function') config.onMarkerHover(marker.key, true);
        });
        pin.addEventListener('blur', function () {
          if (typeof config.onMarkerHover === 'function') config.onMarkerHover(marker.key, false);
        });
        pinsById.set(String(marker.key), pin);
        pins.appendChild(pin);
        applyMarkerState(pin, marker);
      });
      draw();
    }

    function setMarkers(next) {
      markers = (next || []).slice();
      renderMarkers();
    }

    function setSelectedMarker(key) {
      selectedKey = key === null || key === undefined ? null : key;
      pinsById.forEach(function (pin, pinKey) {
        var marker = markers.find(function (entry) { return String(entry.key) === String(pinKey); });
        if (marker) applyMarkerState(pin, marker);
      });
    }

    function setMarkersVisible(visible) {
      pins.hidden = !visible;
    }

    function highlightMarker(key, highlighted) {
      var pin = pinsById.get(String(key));
      if (pin) pin.classList.toggle('is-highlighted', !!highlighted);
    }

    function onKeydown(event) {
      if (event.key === '+' || event.key === '=' || event.key === 'Add') { event.preventDefault(); zoomBy(1.25); return; }
      if (event.key === '-' || event.key === '_' || event.key === 'Subtract') { event.preventDefault(); zoomBy(1 / 1.25); return; }
      if (event.key === '0') { event.preventDefault(); actual(); return; }
      if (event.key === 'Escape' && typeof config.onEscape === 'function') { event.preventDefault(); config.onEscape(); return; }
      var distance = 32;
      if (event.key === 'ArrowLeft') x += distance;
      else if (event.key === 'ArrowRight') x -= distance;
      else if (event.key === 'ArrowUp') y += distance;
      else if (event.key === 'ArrowDown') y -= distance;
      else return;
      event.preventDefault();
      draw();
    }

    viewport.addEventListener('wheel', function (event) {
      var wheelMode = config.wheelZoom || 'modifier';
      if (wheelMode === 'modifier' && !event.ctrlKey && !event.metaKey) return;
      if (!ready()) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX, event.clientY);
    }, { passive: false });

    viewport.addEventListener('dblclick', function (event) {
      if (event.target.closest && event.target.closest('button')) return;
      event.preventDefault();
      if (Math.abs(scale - fitScale) < 0.01) actual(); else fit();
    });

    viewport.addEventListener('pointerdown', function (event) {
      if (event.target.closest && event.target.closest('button')) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      dragging = pointers.size === 1 && scale > fitScale + 0.01;
      try { viewport.setPointerCapture(event.pointerId); } catch (_) { /* Pointer capture is optional. */ }
    });

    viewport.addEventListener('pointermove', function (event) {
      if (!pointers.has(event.pointerId)) return;
      var before = Array.from(pointers.values());
      var previous = pointers.get(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      var after = Array.from(pointers.values());
      if (after.length >= 2 && before.length >= 2) {
        var oldCenterX = (before[0].x + before[1].x) / 2;
        var oldCenterY = (before[0].y + before[1].y) / 2;
        var newCenterX = (after[0].x + after[1].x) / 2;
        var newCenterY = (after[0].y + after[1].y) / 2;
        var oldDistance = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y);
        var newDistance = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
        if (oldDistance > 0) zoomTo(scale * newDistance / oldDistance, oldCenterX, oldCenterY);
        x += newCenterX - oldCenterX;
        y += newCenterY - oldCenterY;
        draw();
      } else if (after.length === 1 && dragging) {
        x += event.clientX - previous.x;
        y += event.clientY - previous.y;
        draw();
      }
    });

    function releasePointer(event) {
      pointers.delete(event.pointerId);
      if (!pointers.size) dragging = false;
    }
    viewport.addEventListener('pointerup', releasePointer);
    viewport.addEventListener('pointercancel', releasePointer);
    viewport.addEventListener('keydown', onKeydown);

    image.addEventListener('load', function () {
      naturalWidth = image.naturalWidth || naturalWidth;
      naturalHeight = image.naturalHeight || naturalHeight;
      if (!naturalWidth || !naturalHeight) return;
      stage.style.width = naturalWidth + 'px';
      stage.style.height = naturalHeight + 'px';
      if (config.aspectContainer && host) host.style.setProperty('--map-aspect', String(naturalWidth / naturalHeight));
      fit();
    }, { once: true });
    image.addEventListener('error', function () {
      if (config.fallbackImage && image.getAttribute('src') !== config.fallbackImage) {
        image.setAttribute('src', config.fallbackImage);
        return;
      }
      if (typeof config.onImageError === 'function') config.onImageError();
    });

    var resizeObserver = null;
    if (root.ResizeObserver) {
      resizeObserver = new root.ResizeObserver(function () {
        if (closed) return;
        if (!ready()) return;
        if (scale <= fitScale + 0.01) fit();
      });
      resizeObserver.observe(viewport);
    } else {
      root.addEventListener('resize', fit);
    }

    function destroy() {
      closed = true;
      if (resizeObserver) resizeObserver.disconnect(); else root.removeEventListener('resize', fit);
      viewport.remove();
    }

    if (naturalWidth && naturalHeight) root.requestAnimationFrame(fit);
    setMarkers(config.markers || []);

    return {
      element: viewport,
      stage: stage,
      image: image,
      pins: pinsById,
      fit: fit,
      actual: actual,
      zoomIn: function () { zoomBy(1.25); },
      zoomOut: function () { zoomBy(1 / 1.25); },
      zoomTo: zoomTo,
      zoomBy: zoomBy,
      panToMarker: panToMarker,
      setMarkers: setMarkers,
      setSelectedMarker: setSelectedMarker,
      setMarkersVisible: setMarkersVisible,
      highlightMarker: highlightMarker,
      getScale: function () { return scale; },
      getFitScale: function () { return fitScale; },
      focus: function () { viewport.focus({ preventScroll: true }); },
      destroy: destroy
    };
  }

  var active = null;

  function open(config) {
    config = config || {};
    var ui = GUIDE.ui;
    if (active) active.close();
    var priorFocus = document.activeElement;
    var priorOverflow = document.body.style.overflow;
    var id = ++viewerId;
    var titleId = 'map-fullscreen-title-' + id;
    var controller = null;
    var closed = false;
    var overlay = ui.el('div', { className: 'md-fs-overlay' });
    var closeButton = ui.button(t('maps.viewer.close'), function () { close(); }, {
      className: 'md-fs-close icon-button', 'aria-label': t('maps.viewer.close')
    });
    closeButton.replaceChildren(ui.icon('x', 20));
    var zoomText = ui.el('output', { className: 'md-fs-zoom', 'aria-live': 'polite' });
    var title = ui.el('div', { className: 'md-fs-heading' }, [
      ui.el('strong', { id: titleId }, config.title || ''),
      config.subtitle ? ui.el('span', {}, config.subtitle) : null
    ]);
    var top = ui.el('header', { className: 'md-fs-top' }, [closeButton, title, zoomText]);
    var viewportHost = ui.el('div', { className: 'md-fs-viewport-host' });
    var zoomIn = ui.button('+', function () { if (controller) controller.zoomIn(); }, { className: 'md-fs-tool', 'aria-label': t('maps.viewer.zoomIn') });
    var zoomOut = ui.button('−', function () { if (controller) controller.zoomOut(); }, { className: 'md-fs-tool', 'aria-label': t('maps.viewer.zoomOut') });
    var fitButton = ui.button('', function () { if (controller) controller.fit(); }, { className: 'md-fs-tool', 'aria-label': t('maps.viewer.fullscreenFit') });
    fitButton.appendChild(ui.icon('target', 20));
    var layerButton = ui.button('', function () {
      var next = layerButton.getAttribute('aria-pressed') !== 'true';
      layerButton.setAttribute('aria-pressed', String(next));
      if (controller) controller.setMarkersVisible(next);
      if (typeof config.onToggleOverlay === 'function') config.onToggleOverlay(next);
    }, { className: 'md-fs-tool', 'aria-label': t('maps.legend.chest'), 'aria-pressed': String(config.overlayEnabled !== false) });
    layerButton.appendChild(ui.icon('layers', 20));
    var toolbar = ui.el('div', { className: 'md-fs-toolbar' }, [zoomOut, zoomIn, fitButton, layerButton]);
    var hint = ui.el('p', { className: 'md-fs-hint' }, t('maps.viewer.mobileHint'));
    var panel = ui.el('div', { className: 'md-fs', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1' }, [
      top, viewportHost, zoomText, toolbar, hint
    ]);
    overlay.appendChild(panel);

    controller = create({
      container: viewportHost,
      image: config.image,
      width: config.width,
      height: config.height,
      alt: config.alt || '',
      ariaLabel: config.ariaLabel || t('maps.viewer.panArea'),
      markers: config.markers || [],
      overlayEnabled: config.overlayEnabled,
      wheelZoom: 'always',
      className: 'md-fs-canvas',
      aspectContainer: false,
      onZoom: function (scale) { zoomText.textContent = t('maps.viewer.zoomLevel', { percent: GUIDE.i18n.n(Math.round(scale * 100)) }); },
      onMarkerClick: function (key, pin) {
        if (typeof config.onMarkerClick === 'function') config.onMarkerSelect(key, pin);
      },
      onEscape: function () { close(); }
    });
    controller.setMarkersVisible(config.overlayEnabled !== false);
    if (config.selectedKey !== null && config.selectedKey !== undefined) controller.setSelectedMarker(config.selectedKey);

    function focusables() {
      return Array.from(panel.querySelectorAll('button:not([disabled]),[tabindex="0"]')).filter(function (node) { return node.offsetParent !== null; });
    }
    function onKeydown(event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      var nodes = focusables();
      if (!nodes.length) { event.preventDefault(); panel.focus(); return; }
      var first = nodes[0];
      var last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeydown);
      root.removeEventListener('hashchange', close);
      if (controller) controller.destroy();
      overlay.remove();
      document.body.style.overflow = priorOverflow;
      document.body.classList.remove('map-viewer-open');
      active = null;
      if (typeof config.onClose === 'function') config.onClose();
      if (priorFocus && document.contains(priorFocus)) priorFocus.focus({ preventScroll: true });
    }

    overlay.addEventListener('mousedown', function (event) { if (event.target === overlay) close(); });
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    document.body.classList.add('map-viewer-open');
    document.addEventListener('keydown', onKeydown);
    root.addEventListener('hashchange', close, { once: true });
    active = { close: close };
    closeButton.focus({ preventScroll: true });
    return { close: close };
  }

  GUIDE.mapViewer = { create: create, open: open };
})(window);
