(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function initWesterosMap() {
    const data = window.WESTEROS_DATA;
    const stage = document.getElementById('westeros-stage');
    const legendList = document.getElementById('map-legend-list');
    const detailPanel = document.getElementById('map-detail-panel');
    const tooltip = document.getElementById('map-tooltip');
    const searchInput = document.getElementById('map-search-input');
    const modeBtns = document.querySelectorAll('[data-map-mode]');
    const toggleCities = document.getElementById('toggle-cities');
    const toggleRoads = document.getElementById('toggle-roads');
    const toggleNonPlayable = document.getElementById('toggle-non-playable');
    const zoomInBtn = document.getElementById('map-zoom-in');
    const zoomOutBtn = document.getElementById('map-zoom-out');
    const zoomResetBtn = document.getElementById('map-zoom-reset');
    const legendToggleBtn = document.getElementById('map-legend-toggle');
    const legendPanel = document.getElementById('map-legend-panel');

    if (!data || !stage || stage.dataset.initialized === '1') return;
    stage.dataset.initialized = '1';

    const mapState = {
      mode: 'dominant', // 'dominant' | 'vassals'
      selectedRegionId: null,
      selectedVassalId: null,
      showCities: true,
      showRoads: true,
      showNonPlayable: Boolean(toggleNonPlayable?.checked),
      scale: 1,
      tx: 0,
      ty: 0,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragOriginTx: 0,
      dragOriginTy: 0,
    };

    const regionsById = new Map(data.greatHouses.map((h) => [h.id, h]));
    const essosById = new Map((data.essosRegions || []).map((r) => [r.id, r]));
    const vassalsById = new Map(data.vassalHouses.map((v) => [v.id, v]));
    const vassalsByRegion = new Map();
    for (const h of data.greatHouses) vassalsByRegion.set(h.id, []);
    for (const r of data.essosRegions || []) vassalsByRegion.set(r.id, []);
    for (const v of data.vassalHouses) {
      if (vassalsByRegion.has(v.regionId)) vassalsByRegion.get(v.regionId).push(v);
    }

    const isMobileViewport = () => window.innerWidth <= 768;
    if (isMobileViewport() && legendPanel) {
      legendPanel.classList.add('is-collapsed');
      legendToggleBtn?.setAttribute('aria-expanded', 'false');
    } else {
      legendToggleBtn?.setAttribute('aria-expanded', 'true');
    }

    let rpHouses = [];
    let rpLoaded = false;
    let rpByLocation = new Map();

    function getRegionSovereignState(regionId) {
      const sovereigns = rpHouses.filter((h) => h.regionId === regionId && h.sovereign);
      if (sovereigns.length >= 2) {
        return { status: 'disputed', house: null, houses: sovereigns };
      }
      if (sovereigns.length === 1) {
        return { status: 'sovereign', house: sovereigns[0], houses: sovereigns };
      }
      return { status: 'none', house: null, houses: [] };
    }

    function getRegionSovereign(regionId) {
      return getRegionSovereignState(regionId).house;
    }

    function updateCrestBesideLabel(group, labelEl, crestUrl, size, yOffset, deferLoad = false) {
      const crestEl = group.querySelector('.map-crest-img');
      if (!crestEl || !labelEl) return;
      if (!crestUrl) {
        delete crestEl.dataset.pendingHref;
        crestEl.classList.add('hidden');
        crestEl.removeAttribute('href');
        return;
      }
      if (deferLoad) {
        crestEl.dataset.pendingHref = crestUrl;
        crestEl.dataset.crestSize = String(size);
        crestEl.dataset.crestYOffset = String(yOffset);
        return;
      }
      delete crestEl.dataset.pendingHref;
      const lx = Number(labelEl.getAttribute('x')) || 0;
      const ly = Number(labelEl.getAttribute('y')) || 0;
      const text = labelEl.textContent || '';
      let tw = 0;
      if (labelEl.dataset.twText === text && labelEl.dataset.tw) {
        tw = Number(labelEl.dataset.tw);
      } else {
        try {
          tw = labelEl.getComputedTextLength();
        } catch {
          tw = text.length * size * 0.36;
        }
        if (!tw) tw = text.length * size * 0.36;
        labelEl.dataset.twText = text;
        labelEl.dataset.tw = String(tw);
      }
      if (crestEl.getAttribute('href') !== crestUrl) {
        crestEl.setAttribute('href', crestUrl);
      }
      crestEl.setAttribute('x', (lx - tw / 2 - size - 4).toFixed(1));
      crestEl.setAttribute('y', (ly - size + yOffset).toFixed(1));
      crestEl.setAttribute('width', String(size));
      crestEl.setAttribute('height', String(size));
      crestEl.classList.remove('hidden');
    }

    function isHouseVisibleOnMap(house) {
      return Boolean(house?.playable) || mapState.showNonPlayable;
    }

    function isVassalPlayable(vassalId) {
      return Boolean(rpByLocation.get(vassalId)?.playable);
    }

    function syncRpOverrides() {
      rpByLocation = new Map();
      for (const rh of rpHouses) {
        if (rh.locationId) rpByLocation.set(rh.locationId, rh);
      }
      if (typeof regionLabelGroups !== 'undefined') {
        for (const [id, g] of regionLabelGroups) {
          const base = regionsById.get(id);
          const sov = getRegionSovereignState(id);
          const lbl = g.querySelector('.region-house-label');
          const showCrest = sov.status === 'sovereign' && isHouseVisibleOnMap(sov.house);
          if (lbl && base) {
            lbl.textContent = base.regionName;
            lbl.classList.toggle('is-playable-label', sov.status === 'sovereign' && Boolean(sov.house?.playable));
            updateCrestBesideLabel(g, lbl, showCrest ? sov.house?.crestUrl || '' : '', 18, 3);
          }
        }
      }
      if (typeof essosLabelGroups !== 'undefined') {
        for (const [id, g] of essosLabelGroups) {
          const sov = getRegionSovereignState(id);
          const lbl = g.querySelector('.essos-label');
          const showCrest = sov.status === 'sovereign' && isHouseVisibleOnMap(sov.house);
          if (lbl) {
            lbl.classList.toggle('is-playable-label', sov.status === 'sovereign' && Boolean(sov.house?.playable));
            updateCrestBesideLabel(g, lbl, showCrest ? sov.house?.crestUrl || '' : '', 20, 4);
          }
        }
      }
      if (typeof vassalNodes !== 'undefined') {
        for (const [id, g] of vassalNodes) {
          const base = vassalsById.get(id);
          const rep = rpByLocation.get(id);
          const lbl = g.querySelector('.vassal-label');
          if (lbl && base) {
            const nextText = rep?.seat || base.seat;
            if (lbl.textContent !== nextText) {
              lbl.textContent = nextText;
              delete lbl.dataset.tw;
            }
            lbl.classList.toggle('is-playable-label', Boolean(rep?.playable));
            const deferLoad = !g.classList.contains('is-visible');
            updateCrestBesideLabel(g, lbl, rep?.crestUrl || base.crestUrl || '', 13, 2, deferLoad);
          }
        }
      }
      if (typeof syncVisualState === 'function' && typeof regionGroups !== 'undefined') {
        syncVisualState();
      }
      if (legendList && legendList.dataset.bound === '1') {
        renderLegendList();
      }
    }

    async function loadPublicRpHouses() {
      try {
        const res = await fetch('/api/public/rp-houses', { cache: 'no-store' });
        if (!res.ok) return;
        const payload = await res.json();
        rpHouses = Array.isArray(payload.houses) ? payload.houses : [];
        rpLoaded = true;
        syncRpOverrides();
        if (mapState.selectedRegionId) renderDetailPanel();
      } catch {
        // ignore
      }
    }
    window.refreshWesterosRpHouses = loadPublicRpHouses;
    loadPublicRpHouses();

    // Build SVG
    const svg = createSvgEl('svg', {
      viewBox: `0 0 ${data.viewBox.width} ${data.viewBox.height}`,
      preserveAspectRatio: 'xMidYMin slice',
      class: 'westeros-svg',
      role: 'img',
      'aria-label': 'Mapa interativo de Westeros',
    });

    // Lightweight SVG symbols (no heavy feTurbulence / feDiffuseLighting filters)
    const defs = createSvgEl('defs');
    defs.innerHTML = `
      <g id="sym-mountain">
        <path d="M -16 7 L -9 -3 L -4 1 L 1 -11 L 7 -1 L 11 -5 L 17 7" class="ink-mtn-outline" />
        <path d="M 1 -11 L 4 -3 L 9 7 L 3 7 L 0 -1 L -2 7 L -4 7 Z" class="ink-mtn-shade" />
        <path d="M -9 -3 L -7 2 L -4 7 L -7 7 Z" class="ink-mtn-shade" />
        <path d="M 11 -5 L 14 2 L 16 7 L 12 7 Z" class="ink-mtn-shade" />
        <path d="M 1 -11 L 0 -2 M -9 -3 L -8 2 M 11 -5 L 11 1 M -12 5 L -9 3 M 5 4 L 8 3" class="ink-mtn-ridge" />
      </g>
      <g id="sym-pine">
        <path d="M 0 -9 L -4 -3 L -1.5 -3 L -5.5 2 L -2 2 L -6.5 7 L 6.5 7 L 2 2 L 5.5 2 L 1.5 -3 L 4 -3 Z" class="ink-tree-fill" />
        <path d="M 0 7 L 0 9.5" class="ink-tree-trunk" />
      </g>
      <g id="sym-canopy">
        <path d="M -7 3 C -9 0 -7 -4 -4 -4 C -3 -8 3 -8 4 -4 C 8 -4 9 0 7 3 C 8 5 5 7 2 6 C 0 7 -3 7 -5 5 C -7 6 -8 4 -7 3 Z" class="ink-tree-fill" />
        <path d="M -2 6 L -2 9 M 2 6 L 2 9" class="ink-tree-trunk" />
      </g>
    `;
    svg.appendChild(defs);

    const viewport = createSvgEl('g', { class: 'map-viewport' });
    svg.appendChild(viewport);

    // Layer 0: Subtle Cartographic Lat/Lon Grid
    const gridGroup = createSvgEl('g', { class: 'layer-grid' });
    for (let x = 0; x <= data.viewBox.width; x += 200) {
      gridGroup.appendChild(createSvgEl('line', { x1: x, y1: 0, x2: x, y2: data.viewBox.height, class: 'map-grid-line' }));
    }
    for (let y = 0; y <= data.viewBox.height; y += 200) {
      gridGroup.appendChild(createSvgEl('line', { x1: 0, y1: y, x2: data.viewBox.width, y2: y, class: 'map-grid-line' }));
    }
    viewport.appendChild(gridGroup);

    // Layer 1: Seas labels
    const seasGroup = createSvgEl('g', { class: 'layer-seas' });
    for (const sea of data.seas) {
      const label = createSvgEl('text', { x: sea.x, y: sea.y, class: 'sea-label' });
      label.textContent = sea.name;
      seasGroup.appendChild(label);
    }
    viewport.appendChild(seasGroup);

    // Layer 2: Beyond the Wall (edge-to-edge ice sheet)
    const beyondGroup = createSvgEl('g', { class: 'layer-beyond' });
    for (const d of data.beyondTheWall.paths) {
      beyondGroup.appendChild(createSvgEl('path', { d, class: 'beyond-land' }));
    }
    beyondGroup.appendChild(createSvgEl('path', { d: data.beyondTheWall.wallPath, class: 'the-wall' }));
    const beyondLabel = createSvgEl('text', {
      x: data.beyondTheWall.labelPos.x,
      y: data.beyondTheWall.labelPos.y,
      class: 'beyond-label',
    });
    beyondLabel.textContent = data.beyondTheWall.name;
    beyondGroup.appendChild(beyondLabel);
    viewport.appendChild(beyondGroup);

    // Layer 2.5: Essos
    const essosGroup = createSvgEl('g', { class: 'layer-essos' });
    const essosGroups = new Map();
    const regionLabelsGroup = createSvgEl('g', { class: 'layer-region-labels' });
    const regionLabelGroups = new Map();
    const essosLabelGroups = new Map();

    for (const region of data.essosRegions || []) {
      const g = createSvgEl('g', {
        class: 'essos-region',
        'data-essos-id': region.id,
        style: `--region-color: ${region.color}; --region-stroke: ${region.stroke};`,
      });
      for (const d of region.paths) {
        g.appendChild(createSvgEl('path', { d, class: 'essos-path' }));
      }
      const lg = createSvgEl('g', { class: 'region-label-group' });
      lg.appendChild(createSvgEl('image', { class: 'map-crest-img hidden', preserveAspectRatio: 'xMidYMid meet' }));
      const label = createSvgEl('text', {
        x: region.labelPos.x,
        y: region.labelPos.y,
        class: 'essos-label',
      });
      label.textContent = region.name;
      lg.appendChild(label);
      essosLabelGroups.set(region.id, lg);
      regionLabelsGroup.appendChild(lg);

      essosGroups.set(region.id, g);
      essosGroup.appendChild(g);
    }
    viewport.appendChild(essosGroup);

    // Layer 3: Great House Regions
    const regionsGroup = createSvgEl('g', { class: 'layer-regions' });
    const regionGroups = new Map();

    for (const house of data.greatHouses) {
      const g = createSvgEl('g', {
        class: 'region-group',
        'data-region-id': house.id,
        style: `--region-color: ${house.color}; --region-stroke: ${house.stroke};`,
      });

      for (const d of house.paths) {
        g.appendChild(createSvgEl('path', { d, class: 'region-path' }));
      }

      const lg = createSvgEl('g', { class: 'region-label-group' });
      lg.appendChild(createSvgEl('image', { class: 'map-crest-img hidden', preserveAspectRatio: 'xMidYMid meet' }));
      const houseLabel = createSvgEl('text', {
        x: house.labelPos.x,
        y: house.labelPos.y,
        class: 'region-house-label',
      });
      houseLabel.textContent = house.regionName;
      lg.appendChild(houseLabel);
      regionLabelGroups.set(house.id, lg);
      regionLabelsGroup.appendChild(lg);

      regionGroups.set(house.id, g);
      regionsGroup.appendChild(g);
    }
    viewport.appendChild(regionsGroup);

    // Layer 3.5: Terrain Relief (Hand-drawn ink Forests, Rivers, Mountains — delegated tooltips)
    const terrainGroup = createSvgEl('g', { class: 'layer-terrain' });
    const pineOffsets = [
      [-16, -10, 0.88], [10, -11, 0.9],
      [-20, 4, 0.92], [-2, 1, 1.05], [17, 5, 0.88],
      [-9, 15, 0.92], [10, 15, 0.9],
    ];
    for (const f of data.forests || []) {
      const fg = createSvgEl('g', {
        class: 'terrain-forest-cluster',
        ...(f.name ? { 'data-tip-title': f.name, 'data-tip-sub': 'Floresta / Pântano' } : {}),
      });
      const isPine = /assombrada|lobos|qohor/i.test(f.name || '');
      const sym = isPine ? '#sym-pine' : '#sym-canopy';
      const scaleX = (f.rx || 32) / 34;
      const scaleY = (f.ry || 24) / 24;
      for (const [ox, oy, ts] of pineOffsets) {
        fg.appendChild(
          createSvgEl('use', {
            href: sym,
            transform: `translate(${(f.cx + ox * scaleX).toFixed(1)} ${(f.cy + oy * scaleY).toFixed(1)}) scale(${ts})`,
          }),
        );
      }
      terrainGroup.appendChild(fg);
    }
    for (const r of data.rivers || []) {
      const d = typeof r === 'string' ? r : r.path;
      terrainGroup.appendChild(
        createSvgEl('path', {
          d,
          class: 'terrain-river',
          ...(r.name ? { 'data-tip-title': r.name, 'data-tip-sub': 'Rio' } : {}),
        }),
      );
    }
    for (const lake of data.lakes || []) {
      const lg = createSvgEl('g', {
        class: 'terrain-lake-group',
        ...(lake.name ? { 'data-tip-title': lake.name, 'data-tip-sub': 'Lago' } : {}),
      });
      lg.appendChild(createSvgEl('path', { d: lake.path, class: 'terrain-lake' }));
      if (lake.island) {
        lg.appendChild(createSvgEl('path', { d: lake.island, class: 'terrain-lake-island' }));
      }
      terrainGroup.appendChild(lg);
    }
    for (const m of data.mountains || []) {
      const s = (m.s || 1) * 1.05;
      const mg = createSvgEl('g', {
        transform: `translate(${m.x} ${m.y}) scale(${s})`,
        class: 'terrain-mountain',
        ...(m.name ? { 'data-tip-title': m.name, 'data-tip-sub': 'Cordilheira / Montanhas' } : {}),
      });
      mg.appendChild(createSvgEl('use', { href: '#sym-mountain' }));
      terrainGroup.appendChild(mg);
    }
    viewport.appendChild(terrainGroup);

    // Layer 4: Royal Roads
    const roadsGroup = createSvgEl('g', { class: 'layer-roads' });
    for (const road of data.roads) {
      roadsGroup.appendChild(
        createSvgEl('path', {
          d: road.path,
          class: 'road-path',
          'data-tip-title': road.name,
          'data-tip-sub': 'Estrada Real',
        }),
      );
    }
    viewport.appendChild(roadsGroup);

    // Layer 5: Cities & Castles
    const citiesGroup = createSvgEl('g', { class: 'layer-cities' });
    for (const city of data.cities) {
      const g = createSvgEl('g', {
        class: `city-node ${city.major ? 'is-major' : ''}`,
        'data-tip-title': city.name,
        'data-tip-sub': city.major ? 'Cidade / Fortaleza Principal' : 'Castelo',
      });
      g.appendChild(createSvgEl('circle', { cx: city.x, cy: city.y, r: city.major ? 3.8 : 2.6, class: 'city-dot' }));
      const label = createSvgEl('text', { x: city.x + 6, y: city.y + 3, class: 'city-label' });
      label.textContent = city.name;
      g.appendChild(label);
      citiesGroup.appendChild(g);
    }
    viewport.appendChild(citiesGroup);

    // Layer 6: Vassal Houses
    const vassalsGroup = createSvgEl('g', { class: 'layer-vassals' });
    const vassalNodes = new Map();

    for (const vassal of data.vassalHouses) {
      const parent = regionsById.get(vassal.regionId) || essosById.get(vassal.regionId);
      const g = createSvgEl('g', {
        class: 'vassal-node',
        'data-vassal-id': vassal.id,
        'data-region-id': vassal.regionId,
        style: `--region-color: ${parent?.color || '#aaa'};`,
      });
      g.appendChild(createSvgEl('circle', { cx: vassal.x, cy: vassal.y, r: 4, class: 'vassal-dot' }));
      g.appendChild(createSvgEl('image', { class: 'map-crest-img hidden', preserveAspectRatio: 'xMidYMid meet' }));
      const label = createSvgEl('text', { x: vassal.x, y: vassal.y - 7, class: 'vassal-label' });
      label.textContent = vassal.seat;
      g.appendChild(label);

      vassalNodes.set(vassal.id, g);
      vassalsGroup.appendChild(g);
    }
    viewport.appendChild(vassalsGroup);
    viewport.appendChild(regionLabelsGroup);

    stage.innerHTML = '';
    stage.appendChild(svg);

    // Tooltip helpers (cached dimensions + GPU translate3d, skipped on touch)
    let tipWidth = 0;
    let tipHeight = 0;
    let activeTipTarget = null;

    function showTooltip(event, title, subtitle) {
      if (!tooltip || event.pointerType === 'touch') return;
      tooltip.innerHTML = `<strong>${title}</strong><span>${subtitle}</span>`;
      tooltip.classList.remove('hidden');
      tipWidth = tooltip.offsetWidth;
      tipHeight = tooltip.offsetHeight;
      moveTooltip(event);
    }

    function moveTooltip(event) {
      if (!tooltip || tooltip.classList.contains('hidden')) return;
      const offset = 14;
      const x = Math.min(event.clientX + offset, window.innerWidth - tipWidth - 12);
      const y = Math.min(event.clientY + offset, window.innerHeight - tipHeight - 12);
      tooltip.style.transform = `translate3d(${Math.max(8, x)}px, ${Math.max(8, y)}px, 0)`;
    }

    function hideTooltip() {
      activeTipTarget = null;
      tooltip?.classList.add('hidden');
    }

    function resolveTooltipForTarget(target) {
      const vassalEl = target.closest?.('[data-vassal-id]');
      if (vassalEl) {
        const vassal = vassalsById.get(vassalEl.getAttribute('data-vassal-id'));
        if (!vassal) return null;
        const rep = rpByLocation.get(vassal.id);
        const houseTitle = rep ? rep.name : vassal.name;
        const seatTitle = rep?.seat || vassal.seat;
        return { el: vassalEl, title: seatTitle, sub: `${houseTitle}${rep?.lord ? ` · Lorde: ${rep.lord}` : ''}` };
      }

      const tipEl = target.closest?.('[data-tip-title]');
      if (tipEl) {
        return { el: tipEl, title: tipEl.getAttribute('data-tip-title'), sub: tipEl.getAttribute('data-tip-sub') || '' };
      }

      const regionEl = target.closest?.('.region-group[data-region-id]');
      if (regionEl) {
        const house = regionsById.get(regionEl.getAttribute('data-region-id'));
        if (!house) return null;
        const sov = getRegionSovereignState(house.id);
        const visibleSov = sov.status === 'sovereign' && isHouseVisibleOnMap(sov.house);
        const playableCount = rpHouses.filter((h) => h.regionId === house.id && h.playable).length;
        const houseText =
          sov.status === 'disputed' && mapState.showNonPlayable
            ? `Em disputa (${sov.houses.map((h) => h.name).join(' × ')})`
            : visibleSov
              ? sov.house.name
              : mapState.showNonPlayable
                ? rpLoaded
                  ? 'Sem soberano'
                  : house.houseName
                : playableCount > 0
                  ? `${playableCount} casa(s) jogável(is)`
                  : 'Sem casas jogáveis';
        return {
          el: regionEl,
          title: house.regionName,
          sub: `${houseText} · Sede: ${(visibleSov && sov.house?.seat) || house.seat}`,
        };
      }

      const essosEl = target.closest?.('[data-essos-id]');
      if (essosEl) {
        const region = essosById.get(essosEl.getAttribute('data-essos-id'));
        if (!region) return null;
        const count = rpHouses.filter((h) => h.regionId === region.id && isHouseVisibleOnMap(h)).length;
        return {
          el: essosEl,
          title: region.name,
          sub: count > 0 ? `Essos · ${count} casa(s) no RP` : 'Essos · Clique para ver detalhes',
        };
      }

      return null;
    }

    svg.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch' || mapState.dragging) return;
      const info = resolveTooltipForTarget(e.target);
      if (!info) {
        if (activeTipTarget) hideTooltip();
        return;
      }
      if (activeTipTarget !== info.el) {
        activeTipTarget = info.el;
        showTooltip(e, info.title, info.sub);
      }
    });

    svg.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || mapState.dragging || !activeTipTarget) return;
      moveTooltip(e);
    });

    svg.addEventListener('pointerleave', hideTooltip);

    // Transform & Pan/Zoom (rAF-coalesced, aspect-aware clamping, multi-touch pinch-zoom)
    let animTimer = null;
    let rafTransformId = 0;
    let pendingAnimate = false;

    function getSvgMetrics() {
      const rect = svg.getBoundingClientRect();
      const vbW = data.viewBox.width;
      const vbH = data.viewBox.height;
      if (!rect.width || !rect.height) {
        return { rect, k: 1, offsetX: 0, offsetY: 0, visibleW: vbW, visibleH: vbH };
      }
      const k = Math.max(rect.width / vbW, rect.height / vbH);
      const visibleW = rect.width / k;
      const visibleH = rect.height / k;
      const offsetX = (vbW - visibleW) / 2;
      return { rect, k, offsetX, offsetY: 0, visibleW, visibleH };
    }

    function clientToSvg(clientX, clientY) {
      const { rect, k, offsetX, offsetY } = getSvgMetrics();
      return {
        x: offsetX + (clientX - rect.left) / k,
        y: offsetY + (clientY - rect.top) / k,
      };
    }

    function clampTransform() {
      const { offsetX, visibleW, visibleH } = getSvgMetrics();
      const vbW = data.viewBox.width;
      const vbH = data.viewBox.height;
      mapState.scale = Math.min(3.8, Math.max(1, mapState.scale));
      const padX = 60;
      const padY = 40;
      const minTx = offsetX + visibleW - vbW * mapState.scale - padX;
      const maxTx = offsetX + padX;
      mapState.tx = Math.min(maxTx, Math.max(minTx, mapState.tx));
      const minTy = Math.min(0, visibleH - vbH * mapState.scale - padY);
      const maxTy = 0;
      mapState.ty = Math.min(maxTy, Math.max(minTy, mapState.ty));
    }

    function commitTransform(animate = false) {
      clampTransform();
      if (animate) {
        viewport.classList.add('is-animating');
        clearTimeout(animTimer);
        animTimer = setTimeout(() => viewport.classList.remove('is-animating'), 340);
      } else {
        viewport.classList.remove('is-animating');
      }
      viewport.style.transform = `translate(${mapState.tx.toFixed(2)}px, ${mapState.ty.toFixed(2)}px) scale(${mapState.scale.toFixed(4)})`;
    }

    function applyTransform(animate = false) {
      if (animate) {
        if (rafTransformId) {
          cancelAnimationFrame(rafTransformId);
          rafTransformId = 0;
        }
        commitTransform(true);
        return;
      }
      pendingAnimate = false;
      if (rafTransformId) return;
      rafTransformId = requestAnimationFrame(() => {
        rafTransformId = 0;
        commitTransform(pendingAnimate);
      });
    }

    function resetView(animate = true) {
      const { offsetX, visibleW } = getSvgMetrics();
      mapState.scale = 1;
      mapState.ty = 0;
      // On narrow portrait viewports, center on Westeros instead of empty ocean
      mapState.tx = visibleW < 1100 ? offsetX + visibleW / 2 - 360 : 0;
      applyTransform(animate);
    }

    function zoomBy(factor, cx, cy, animate = false) {
      const { offsetX, offsetY, visibleW, visibleH } = getSvgMetrics();
      const pivotX = cx ?? offsetX + visibleW / 2;
      const pivotY = cy ?? offsetY + visibleH / 2;
      const next = Math.min(3.8, Math.max(1, mapState.scale * factor));
      const ratio = next / mapState.scale;
      mapState.tx = pivotX - (pivotX - mapState.tx) * ratio;
      mapState.ty = pivotY - (pivotY - mapState.ty) * ratio;
      mapState.scale = next;
      applyTransform(animate);
    }

    function focusPoint(x, y, targetScale = 2.1) {
      const { offsetX, offsetY, visibleW, visibleH } = getSvgMetrics();
      mapState.scale = targetScale;
      mapState.tx = offsetX + visibleW / 2 - x * targetScale;
      mapState.ty = offsetY + visibleH / 2 - y * targetScale;
      applyTransform(true);
    }

    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const pt = clientToSvg(e.clientX, e.clientY);
        zoomBy(e.deltaY < 0 ? 1.18 : 0.85, pt.x, pt.y);
      },
      { passive: false },
    );

    const activePointers = new Map();
    let dragMoved = false;
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchWorldX = 0;
    let pinchWorldY = 0;

    function getPinchMetrics() {
      const pts = Array.from(activePointers.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      return {
        dist: Math.hypot(dx, dy) || 1,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
    }

    svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      hideTooltip();

      if (activePointers.size === 1) {
        mapState.dragging = true;
        dragMoved = false;
        mapState.dragStartX = e.clientX;
        mapState.dragStartY = e.clientY;
        mapState.dragOriginTx = mapState.tx;
        mapState.dragOriginTy = mapState.ty;
        svg.classList.add('is-dragging');
      } else if (activePointers.size === 2) {
        dragMoved = true;
        const { dist, midX, midY } = getPinchMetrics();
        const midSvg = clientToSvg(midX, midY);
        pinchStartDist = dist;
        pinchStartScale = mapState.scale;
        pinchWorldX = (midSvg.x - mapState.tx) / mapState.scale;
        pinchWorldY = (midSvg.y - mapState.ty) / mapState.scale;
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        const { dist, midX, midY } = getPinchMetrics();
        const midSvg = clientToSvg(midX, midY);
        const nextScale = Math.min(3.8, Math.max(1, pinchStartScale * (dist / pinchStartDist)));
        mapState.scale = nextScale;
        mapState.tx = midSvg.x - pinchWorldX * nextScale;
        mapState.ty = midSvg.y - pinchWorldY * nextScale;
        applyTransform();
        return;
      }

      if (!mapState.dragging) return;
      const dxPx = e.clientX - mapState.dragStartX;
      const dyPx = e.clientY - mapState.dragStartY;
      if (!dragMoved && Math.hypot(dxPx, dyPx) > 6) {
        dragMoved = true;
      }
      const { k } = getSvgMetrics();
      mapState.tx = mapState.dragOriginTx + dxPx / k;
      mapState.ty = mapState.dragOriginTy + dyPx / k;
      applyTransform();
    });

    function releasePointer(e) {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      if (activePointers.size === 1) {
        const [remaining] = activePointers.values();
        mapState.dragStartX = remaining.x;
        mapState.dragStartY = remaining.y;
        mapState.dragOriginTx = mapState.tx;
        mapState.dragOriginTy = mapState.ty;
      } else if (activePointers.size === 0) {
        mapState.dragging = false;
        svg.classList.remove('is-dragging');
      }
    }

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    svg.addEventListener('click', (e) => {
      if (dragMoved) {
        dragMoved = false;
        return;
      }
      const vassalEl = e.target.closest?.('[data-vassal-id]');
      if (vassalEl) {
        selectVassal(vassalEl.getAttribute('data-vassal-id'));
        return;
      }
      const regionEl = e.target.closest?.('.region-group[data-region-id]');
      if (regionEl) {
        selectRegion(regionEl.getAttribute('data-region-id'));
        return;
      }
      const essosEl = e.target.closest?.('[data-essos-id]');
      if (essosEl) {
        selectRegion(essosEl.getAttribute('data-essos-id'));
        return;
      }
      mapState.selectedRegionId = null;
      mapState.selectedVassalId = null;
      syncVisualState();
      renderDetailPanel();
    });

    window.addEventListener('resize', () => applyTransform(false), { passive: true });

    zoomInBtn?.addEventListener('click', () => zoomBy(1.25, undefined, undefined, true));
    zoomOutBtn?.addEventListener('click', () => zoomBy(0.8, undefined, undefined, true));
    zoomResetBtn?.addEventListener('click', () => resetView(true));

    // Visual state sync
    function syncVisualState() {
      svg.classList.toggle('mode-vassals', mapState.mode === 'vassals');
      citiesGroup.classList.toggle('hidden', !mapState.showCities);
      roadsGroup.classList.toggle('hidden', !mapState.showRoads);

      for (const [id, g] of regionGroups) {
        const isSelected = mapState.selectedRegionId === id;
        const isDimmed = Boolean(mapState.selectedRegionId) && !isSelected;
        g.classList.toggle('is-selected', isSelected);
        g.classList.toggle('is-dimmed', isDimmed);
        const lg = regionLabelGroups.get(id);
        if (lg) {
          lg.classList.toggle('is-selected', isSelected);
          lg.classList.toggle('is-dimmed', isDimmed);
        }
      }

      for (const [id, g] of vassalNodes) {
        const regionId = g.getAttribute('data-region-id');
        const isSelected = mapState.selectedVassalId === id;
        const playable = isVassalPlayable(id);
        const visibleInMode = playable
          ? true
          : mapState.showNonPlayable &&
            (mapState.mode === 'vassals' ||
              (mapState.selectedRegionId && regionId === mapState.selectedRegionId));
        const isDimmed =
          Boolean(mapState.selectedRegionId) && regionId !== mapState.selectedRegionId;
        g.classList.toggle('is-visible', Boolean(visibleInMode));
        g.classList.toggle('is-selected', isSelected);
        g.classList.toggle('is-dimmed', isDimmed);
        if (visibleInMode) {
          const crestEl = g.querySelector('.map-crest-img');
          if (crestEl?.dataset.pendingHref) {
            const lbl = g.querySelector('.vassal-label');
            updateCrestBesideLabel(
              g,
              lbl,
              crestEl.dataset.pendingHref,
              Number(crestEl.dataset.crestSize) || 13,
              Number(crestEl.dataset.crestYOffset) || 2,
              false,
            );
          }
        }
      }

      if (legendList) {
        for (const btn of legendList.querySelectorAll('[data-legend-region]')) {
          btn.classList.toggle('is-active', btn.dataset.legendRegion === mapState.selectedRegionId);
        }
      }
    }

    function selectRegion(regionId, shouldFocus = false) {
      mapState.selectedRegionId = regionId;
      mapState.selectedVassalId = null;
      if (isMobileViewport() && legendPanel && !legendPanel.classList.contains('is-collapsed')) {
        legendPanel.classList.add('is-collapsed');
        legendToggleBtn?.setAttribute('aria-expanded', 'false');
      }
      syncVisualState();
      renderDetailPanel();
      if (shouldFocus) {
        const region = regionsById.get(regionId) || essosById.get(regionId);
        if (region) focusPoint(region.labelPos.x, region.labelPos.y, 1.75);
      }
    }

    function selectVassal(vassalId, shouldFocus = false) {
      const vassal = vassalsById.get(vassalId);
      if (!vassal) return;
      mapState.selectedRegionId = vassal.regionId;
      mapState.selectedVassalId = vassal.id;
      if (isMobileViewport() && legendPanel && !legendPanel.classList.contains('is-collapsed')) {
        legendPanel.classList.add('is-collapsed');
        legendToggleBtn?.setAttribute('aria-expanded', 'false');
      }
      syncVisualState();
      renderDetailPanel();
      if (shouldFocus) focusPoint(vassal.x, vassal.y, 2.3);
    }

    // Legend list
    function renderLegendList() {
      if (!legendList) return;
      legendList.innerHTML = data.greatHouses
        .map((h) => {
          const playableCount = rpHouses.filter((rh) => rh.regionId === h.id && rh.playable).length;
          const totalVassals = vassalsByRegion.get(h.id)?.length || 0;
          const sov = getRegionSovereignState(h.id);
          const rep = sov.house;
          const showSov = sov.status === 'sovereign' && isHouseVisibleOnMap(rep);
          const houseText =
            sov.status === 'disputed' && mapState.showNonPlayable
              ? 'Em disputa'
              : showSov
                ? rep.name
                : mapState.showNonPlayable
                  ? rpLoaded
                    ? 'Sem soberano'
                    : h.houseName
                  : playableCount > 0
                    ? `${playableCount} jogável(is)`
                    : 'Sem casas jogáveis';
          const countText = mapState.showNonPlayable ? ` · ${totalVassals} localidades` : '';
          const badge =
            showSov && rep?.crestUrl
              ? `<img src="${rep.crestUrl}" alt="" class="legend-crest" />`
              : `<span class="legend-swatch" style="background: ${h.color}"></span>`;
          return `
            <button type="button" class="legend-house-btn ${mapState.selectedRegionId === h.id ? 'is-active' : ''}" data-legend-region="${h.id}">
              ${badge}
              <span class="legend-house-info">
                <strong>${h.regionName}</strong>
                <small>${houseText}${countText}</small>
              </span>
            </button>
          `;
        })
        .join('');

      if (legendList.dataset.bound === '1') return;
      legendList.dataset.bound = '1';
      legendList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-legend-region]');
        if (!btn) return;
        const id = btn.dataset.legendRegion;
        if (mapState.selectedRegionId === id) {
          mapState.selectedRegionId = null;
          mapState.selectedVassalId = null;
          syncVisualState();
          renderDetailPanel();
          resetView();
          return;
        }
        selectRegion(id, true);
      });
    }

    function renderDetailPanel() {
      if (!detailPanel) return;
      if (!mapState.selectedRegionId) {
        detailPanel.classList.add('hidden');
        detailPanel.innerHTML = '';
        return;
      }

      const house = regionsById.get(mapState.selectedRegionId);
      const essosRegion = !house ? essosById.get(mapState.selectedRegionId) : null;
      if (!house && !essosRegion) return;

      const regionRpHouses = rpHouses.filter(
        (h) => h.regionId === mapState.selectedRegionId && isHouseVisibleOnMap(h),
      );
      const allVassals = vassalsByRegion.get(mapState.selectedRegionId) || [];
      const vassals = allVassals.filter((v) => isVassalPlayable(v.id) || mapState.showNonPlayable);
      const activeVassal = mapState.selectedVassalId
        ? vassals.find((v) => v.id === mapState.selectedVassalId)
        : null;
      const replacingVassalRp = activeVassal ? rpByLocation.get(activeVassal.id) : null;
      const sovState = getRegionSovereignState(mapState.selectedRegionId);
      const primaryRp = !activeVassal && isHouseVisibleOnMap(sovState.house) ? sovState.house : null;
      const isDisputedRegion = !activeVassal && sovState.status === 'disputed' && mapState.showNonPlayable;

      const title = activeVassal
        ? replacingVassalRp
          ? replacingVassalRp.name
          : activeVassal.name
        : isDisputedRegion
          ? 'Em disputa'
          : primaryRp
            ? primaryRp.name
            : mapState.showNonPlayable
              ? rpLoaded
                ? 'Sem soberano'
                : house
                  ? house.houseName
                  : essosRegion.name
              : house
                ? house.regionName
                : essosRegion.name;
      const regionSovereignState = house ? getRegionSovereignState(house.id) : null;
      const regionSovereignName =
        regionSovereignState?.status === 'disputed'
          ? 'Região em disputa'
          : regionSovereignState?.house?.name || (rpLoaded ? 'Sem soberano' : house?.houseName || '');
      const subtitle = activeVassal
        ? house
          ? `Vassala de ${regionSovereignName} · ${house.regionName}`
          : `Domínio em ${essosRegion.name} · Essos`
        : house
          ? house.regionName
          : 'Essos';
      const seat = activeVassal ? replacingVassalRp?.seat || activeVassal.seat : primaryRp?.seat || house?.seat || '—';
      const isRoyal = activeVassal ? Boolean(replacingVassalRp?.isRoyal) : Boolean(primaryRp?.isRoyal);
      const isNoLord = activeVassal ? Boolean(replacingVassalRp?.noLord) : Boolean(primaryRp?.noLord);
      const lord = isNoLord
        ? 'Sem Lorde'
        : activeVassal
          ? replacingVassalRp?.lord || ''
          : isDisputedRegion
            ? 'Em disputa'
            : primaryRp?.lord || '';
      const isPlayable = activeVassal ? Boolean(replacingVassalRp?.playable) : Boolean(primaryRp?.playable);
      const motto = activeVassal
        ? replacingVassalRp?.motto || ''
        : primaryRp
          ? primaryRp.motto || ''
          : rpLoaded || isDisputedRegion
            ? ''
            : house?.motto || '';
      const crestUrl = activeVassal ? replacingVassalRp?.crestUrl || activeVassal.crestUrl || '' : primaryRp?.crestUrl || '';
      const color = house ? house.color : essosRegion.color;

      const rpCardsHtml =
        regionRpHouses.length > 0
          ? `
          <div class="detail-rp-houses">
            <h4>Casas do RP (${regionRpHouses.length})</h4>
            <div class="detail-rp-list">
              ${regionRpHouses
                .map(
                  (rh) => `
                <div class="detail-rp-card">
                  ${rh.crestUrl ? `<img src="${rh.crestUrl}" alt="" class="detail-rp-crest" />` : `<span class="detail-rp-crest-fallback" style="background:${color}">⚔</span>`}
                  <div class="detail-rp-text">
                    <strong>${rh.name} ${rh.isRoyal ? '<span class="rp-sovereign-badge">Casa Real</span>' : ''} ${rh.sovereign ? '<span class="rp-sovereign-badge">Soberana</span>' : ''} ${rh.playable ? '<span class="rp-playable-badge">Jogável</span>' : ''} ${rh.noLord ? '<span class="rp-sovereign-badge">Sem Lorde</span>' : ''}</strong>
                    ${rh.noLord ? '<small>Sem Lorde (somente membros)</small>' : rh.lord ? `<small>${rh.isRoyal ? 'Rei/Rainha atual' : 'Lorde atual'}: ${rh.lord}</small>` : ''}
                    ${rh.seat ? `<small>${rh.seat}</small>` : ''}
                    ${rh.motto ? `<em>"${rh.motto}"</em>` : ''}
                  </div>
                </div>
              `,
                )
                .join('')}
            </div>
          </div>`
          : '';

      detailPanel.innerHTML = `
        <div class="detail-head">
          <div class="detail-head-title-row">
            ${crestUrl ? `<img src="${crestUrl}" alt="" class="detail-crest-img" />` : `<span class="detail-swatch" style="background: ${color}"></span>`}
            <div>
              <h3>${title} ${isRoyal ? '<span class="rp-sovereign-badge">Casa Real</span>' : ''} ${isPlayable ? '<span class="rp-playable-badge">Jogável</span>' : ''}</h3>
              <p class="detail-lord">${isRoyal ? 'Rei/Rainha atual' : 'Lorde atual'}: <strong>${lord || 'Não definido'}</strong></p>
              <p class="detail-subtitle">${subtitle}</p>
            </div>
          </div>
          <button type="button" class="detail-close" id="detail-close-btn" aria-label="Fechar">&times;</button>
        </div>
        <div class="detail-meta">
          <span><strong>Localidade / Sede:</strong> ${seat}</span>
          ${motto ? `<span><strong>Lema:</strong> "${motto}"</span>` : ''}
        </div>
        ${rpCardsHtml}
        ${
          vassals.length > 0
            ? `
        <div class="detail-vassals">
          <h4>Localidades &amp; Vassalos (${vassals.length})</h4>
          <div class="detail-vassal-chips">
            ${vassals
              .map((v) => {
                const rep = rpByLocation.get(v.id);
                const chipLabel = rep?.seat || v.seat;
                return `
              <button type="button" class="vassal-chip ${v.id === mapState.selectedVassalId ? 'is-active' : ''}" data-pick-vassal="${v.id}" title="${rep ? rep.name : v.name}">
                ${chipLabel}
              </button>
            `;
              })
              .join('')}
          </div>
        </div>`
            : ''
        }
      `;

      detailPanel.classList.remove('hidden');

      detailPanel.querySelector('#detail-close-btn')?.addEventListener('click', () => {
        mapState.selectedRegionId = null;
        mapState.selectedVassalId = null;
        syncVisualState();
        renderDetailPanel();
      });

      detailPanel.querySelectorAll('[data-pick-vassal]').forEach((chip) => {
        chip.addEventListener('click', () => selectVassal(chip.dataset.pickVassal, true));
      });
    }

    // Mode & Layer controls
    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        mapState.mode = btn.dataset.mapMode === 'vassals' ? 'vassals' : 'dominant';
        modeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        syncVisualState();
      });
    });

    toggleCities?.addEventListener('change', () => {
      mapState.showCities = toggleCities.checked;
      syncVisualState();
    });

    toggleRoads?.addEventListener('change', () => {
      mapState.showRoads = toggleRoads.checked;
      syncVisualState();
    });

    toggleNonPlayable?.addEventListener('change', () => {
      mapState.showNonPlayable = toggleNonPlayable.checked;
      if (!mapState.showNonPlayable && mapState.selectedVassalId && !isVassalPlayable(mapState.selectedVassalId)) {
        mapState.selectedVassalId = null;
      }
      syncRpOverrides();
      renderDetailPanel();
    });

    legendToggleBtn?.addEventListener('click', () => {
      if (!legendPanel) return;
      const collapsed = legendPanel.classList.toggle('is-collapsed');
      legendToggleBtn.setAttribute('aria-expanded', String(!collapsed));
      if (!collapsed && isMobileViewport() && mapState.selectedRegionId) {
        mapState.selectedRegionId = null;
        mapState.selectedVassalId = null;
        syncVisualState();
        renderDetailPanel();
      }
    });

    // Quick search
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const q = searchInput.value.trim().toLowerCase();
      if (!q) return;

      const house = data.greatHouses.find(
        (h) =>
          h.houseName.toLowerCase().includes(q) ||
          h.regionName.toLowerCase().includes(q) ||
          h.seat.toLowerCase().includes(q),
      );
      if (house) {
        selectRegion(house.id, true);
        return;
      }

      const vassal = data.vassalHouses.find((v) => {
        if (!isVassalPlayable(v.id) && !mapState.showNonPlayable) return false;
        const rep = rpByLocation.get(v.id);
        return (
          v.name.toLowerCase().includes(q) ||
          v.seat.toLowerCase().includes(q) ||
          (rep?.name || '').toLowerCase().includes(q) ||
          (rep?.seat || '').toLowerCase().includes(q)
        );
      });
      if (vassal) {
        mapState.mode = 'vassals';
        modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.mapMode === 'vassals'));
        selectVassal(vassal.id, true);
      }
    });

    renderLegendList();
    syncVisualState();
    syncRpOverrides();
    resetView(false);
  }

  window.initWesterosMap = initWesterosMap;
})();
