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
    const vassalsByRegion = new Map();
    for (const h of data.greatHouses) vassalsByRegion.set(h.id, []);
    for (const r of data.essosRegions || []) vassalsByRegion.set(r.id, []);
    for (const v of data.vassalHouses) {
      if (vassalsByRegion.has(v.regionId)) vassalsByRegion.get(v.regionId).push(v);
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

    function updateCrestBesideLabel(group, labelEl, crestUrl, size, yOffset) {
      const crestEl = group.querySelector('.map-crest-img');
      if (!crestEl || !labelEl) return;
      if (!crestUrl) {
        crestEl.classList.add('hidden');
        crestEl.removeAttribute('href');
        return;
      }
      const lx = Number(labelEl.getAttribute('x')) || 0;
      const ly = Number(labelEl.getAttribute('y')) || 0;
      let tw = 0;
      try {
        tw = labelEl.getComputedTextLength();
      } catch {
        tw = (labelEl.textContent || '').length * size * 0.36;
      }
      if (!tw) tw = (labelEl.textContent || '').length * size * 0.36;
      crestEl.setAttribute('href', crestUrl);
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
          const base = data.vassalHouses.find((v) => v.id === id);
          const rep = rpByLocation.get(id);
          const lbl = g.querySelector('.vassal-label');
          if (lbl && base) {
            lbl.textContent = rep?.seat || base.seat;
            lbl.classList.toggle('is-playable-label', Boolean(rep?.playable));
            updateCrestBesideLabel(g, lbl, rep?.crestUrl || base.crestUrl || '', 13, 2);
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

    // SVG Filters for antique cartographic terrain relief & coastline shadow
    const defs = createSvgEl('defs');
    defs.innerHTML = `
      <filter id="land-relief" x="-8%" y="-8%" width="116%" height="116%">
        <feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#1b262e" flood-opacity="0.55" result="shadow" />
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="4" seed="7" result="noise" />
        <feDiffuseLighting in="noise" lighting-color="#fff6e0" surfaceScale="1.6" result="light">
          <feDistantLight azimuth="315" elevation="52" />
        </feDiffuseLighting>
        <feComposite in="light" in2="SourceAlpha" operator="in" result="clippedLight" />
        <feBlend in="SourceGraphic" in2="clippedLight" mode="multiply" result="textured" />
        <feMerge>
          <feMergeNode in="shadow" />
          <feMergeNode in="textured" />
        </feMerge>
      </filter>
      <filter id="ice-relief" x="-4%" y="-4%" width="108%" height="108%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#22323d" flood-opacity="0.45" />
      </filter>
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
    const beyondGroup = createSvgEl('g', { class: 'layer-beyond', filter: 'url(#ice-relief)' });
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
    const essosGroup = createSvgEl('g', { class: 'layer-essos', filter: 'url(#land-relief)' });
    const essosGroups = new Map();
    const regionLabelsGroup = createSvgEl('g', { class: 'layer-region-labels' });
    const regionLabelGroups = new Map();
    const essosLabelGroups = new Map();

    for (const region of data.essosRegions || []) {
      const g = createSvgEl('g', {
        class: 'essos-region',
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

      g.addEventListener('mouseenter', (e) => {
        const count = rpHouses.filter((h) => h.regionId === region.id && isHouseVisibleOnMap(h)).length;
        showTooltip(e, region.name, count > 0 ? `Essos · ${count} casa(s) no RP` : 'Essos · Clique para ver detalhes');
      });
      g.addEventListener('mousemove', moveTooltip);
      g.addEventListener('mouseleave', hideTooltip);
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        selectRegion(region.id);
      });
      essosGroups.set(region.id, g);
      essosGroup.appendChild(g);
    }
    viewport.appendChild(essosGroup);

    // Layer 3: Great House Regions
    const regionsGroup = createSvgEl('g', { class: 'layer-regions', filter: 'url(#land-relief)' });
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

      g.addEventListener('mouseenter', (e) => {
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
        showTooltip(e, house.regionName, `${houseText} · Sede: ${(visibleSov && sov.house?.seat) || house.seat}`);
      });
      g.addEventListener('mousemove', moveTooltip);
      g.addEventListener('mouseleave', hideTooltip);
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        selectRegion(house.id);
      });

      regionGroups.set(house.id, g);
      regionsGroup.appendChild(g);
    }
    viewport.appendChild(regionsGroup);

    // Layer 3.5: Terrain Relief (Hand-drawn ink Forests, Rivers, Mountains — with tooltips)
    const terrainGroup = createSvgEl('g', { class: 'layer-terrain' });
    const pineOffsets = [
      [-18, -10, 0.85], [-4, -14, 0.95], [12, -9, 0.85],
      [-22, 4, 0.9], [-8, 0, 1.05], [7, 3, 1.0], [20, 5, 0.85],
      [-14, 15, 0.9], [2, 14, 0.95], [15, 16, 0.85],
    ];
    for (const f of data.forests || []) {
      const fg = createSvgEl('g', { class: 'terrain-forest-cluster' });
      const isPine = /assombrada|lobos|qohor/i.test(f.name || '');
      const sym = isPine ? '#sym-pine' : '#sym-canopy';
      const scaleX = (f.rx || 32) / 34;
      const scaleY = (f.ry || 24) / 24;
      for (const [ox, oy, ts] of pineOffsets) {
        const use = createSvgEl('use', {
          href: sym,
          transform: `translate(${(f.cx + ox * scaleX).toFixed(1)} ${(f.cy + oy * scaleY).toFixed(1)}) scale(${ts})`,
        });
        fg.appendChild(use);
      }
      if (f.name) {
        fg.addEventListener('mouseenter', (e) => showTooltip(e, f.name, 'Floresta / Pântano'));
        fg.addEventListener('mousemove', moveTooltip);
        fg.addEventListener('mouseleave', hideTooltip);
      }
      terrainGroup.appendChild(fg);
    }
    for (const r of data.rivers || []) {
      const d = typeof r === 'string' ? r : r.path;
      const el = createSvgEl('path', { d, class: 'terrain-river' });
      if (r.name) {
        el.addEventListener('mouseenter', (e) => showTooltip(e, r.name, 'Rio'));
        el.addEventListener('mousemove', moveTooltip);
        el.addEventListener('mouseleave', hideTooltip);
      }
      terrainGroup.appendChild(el);
    }
    for (const lake of data.lakes || []) {
      const lg = createSvgEl('g', { class: 'terrain-lake-group' });
      lg.appendChild(createSvgEl('path', { d: lake.path, class: 'terrain-lake' }));
      if (lake.island) {
        lg.appendChild(createSvgEl('path', { d: lake.island, class: 'terrain-lake-island' }));
      }
      if (lake.name) {
        lg.addEventListener('mouseenter', (e) => showTooltip(e, lake.name, 'Lago'));
        lg.addEventListener('mousemove', moveTooltip);
        lg.addEventListener('mouseleave', hideTooltip);
      }
      terrainGroup.appendChild(lg);
    }
    for (const m of data.mountains || []) {
      const s = (m.s || 1) * 1.05;
      const mg = createSvgEl('g', { transform: `translate(${m.x} ${m.y}) scale(${s})`, class: 'terrain-mountain' });
      mg.appendChild(createSvgEl('use', { href: '#sym-mountain' }));
      if (m.name) {
        mg.addEventListener('mouseenter', (e) => showTooltip(e, m.name, 'Cordilheira / Montanhas'));
        mg.addEventListener('mousemove', moveTooltip);
        mg.addEventListener('mouseleave', hideTooltip);
      }
      terrainGroup.appendChild(mg);
    }
    viewport.appendChild(terrainGroup);

    // Layer 4: Royal Roads
    const roadsGroup = createSvgEl('g', { class: 'layer-roads' });
    for (const road of data.roads) {
      const path = createSvgEl('path', { d: road.path, class: 'road-path' });
      path.addEventListener('mouseenter', (e) => showTooltip(e, road.name, 'Estrada Real'));
      path.addEventListener('mousemove', moveTooltip);
      path.addEventListener('mouseleave', hideTooltip);
      roadsGroup.appendChild(path);
    }
    viewport.appendChild(roadsGroup);

    // Layer 5: Cities & Castles
    const citiesGroup = createSvgEl('g', { class: 'layer-cities' });
    for (const city of data.cities) {
      const g = createSvgEl('g', { class: `city-node ${city.major ? 'is-major' : ''}` });
      g.appendChild(createSvgEl('circle', { cx: city.x, cy: city.y, r: city.major ? 3.8 : 2.6, class: 'city-dot' }));
      const label = createSvgEl('text', { x: city.x + 6, y: city.y + 3, class: 'city-label' });
      label.textContent = city.name;
      g.appendChild(label);
      g.addEventListener('mouseenter', (e) => showTooltip(e, city.name, city.major ? 'Cidade / Fortaleza Principal' : 'Castelo'));
      g.addEventListener('mousemove', moveTooltip);
      g.addEventListener('mouseleave', hideTooltip);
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

      g.addEventListener('mouseenter', (e) => {
        const rep = rpByLocation.get(vassal.id);
        const houseTitle = rep ? rep.name : vassal.name;
        const seatTitle = rep?.seat || vassal.seat;
        showTooltip(e, seatTitle, `${houseTitle}${rep?.lord ? ` · Lorde: ${rep.lord}` : ''}`);
      });
      g.addEventListener('mousemove', moveTooltip);
      g.addEventListener('mouseleave', hideTooltip);
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        selectVassal(vassal.id);
      });

      vassalNodes.set(vassal.id, g);
      vassalsGroup.appendChild(g);
    }
    viewport.appendChild(vassalsGroup);
    viewport.appendChild(regionLabelsGroup);

    stage.innerHTML = '';
    stage.appendChild(svg);

    // Tooltip helpers
    function showTooltip(event, title, subtitle) {
      if (!tooltip) return;
      tooltip.innerHTML = `<strong>${title}</strong><span>${subtitle}</span>`;
      tooltip.classList.remove('hidden');
      moveTooltip(event);
    }

    function moveTooltip(event) {
      if (!tooltip || tooltip.classList.contains('hidden')) return;
      const offset = 14;
      const maxX = window.innerWidth - tooltip.offsetWidth - 12;
      const maxY = window.innerHeight - tooltip.offsetHeight - 12;
      tooltip.style.left = `${Math.min(event.clientX + offset, maxX)}px`;
      tooltip.style.top = `${Math.min(event.clientY + offset, maxY)}px`;
    }

    function hideTooltip() {
      tooltip?.classList.add('hidden');
    }

    // Transform & Pan/Zoom (strictly clamped to the Known World viewBox bounds)
    let animTimer = null;
    function clampTransform() {
      mapState.scale = Math.min(3.8, Math.max(1, mapState.scale));
      const minTy = data.viewBox.height * (1 - mapState.scale) - 240 * mapState.scale;
      const maxTy = 0;
      mapState.ty = Math.min(maxTy, Math.max(minTy, mapState.ty));
      const minTx = data.viewBox.width * (1 - mapState.scale);
      const maxTx = 140 * mapState.scale;
      mapState.tx = Math.min(maxTx, Math.max(minTx, mapState.tx));
    }

    function applyTransform(animate = false) {
      clampTransform();
      if (animate) {
        viewport.classList.add('is-animating');
        clearTimeout(animTimer);
        animTimer = setTimeout(() => viewport.classList.remove('is-animating'), 340);
      } else {
        viewport.classList.remove('is-animating');
      }
      viewport.setAttribute('transform', `translate(${mapState.tx} ${mapState.ty}) scale(${mapState.scale})`);
    }

    function resetView() {
      mapState.scale = 1;
      mapState.tx = 0;
      mapState.ty = 0;
      applyTransform(true);
    }

    function zoomBy(factor, cx = data.viewBox.width / 2, cy = data.viewBox.height / 2, animate = false) {
      const next = Math.min(3.8, Math.max(1, mapState.scale * factor));
      const ratio = next / mapState.scale;
      mapState.tx = cx - (cx - mapState.tx) * ratio;
      mapState.ty = cy - (cy - mapState.ty) * ratio;
      mapState.scale = next;
      applyTransform(animate);
    }

    function focusPoint(x, y, targetScale = 2.1) {
      mapState.scale = targetScale;
      mapState.tx = data.viewBox.width / 2 - x * targetScale;
      mapState.ty = data.viewBox.height / 2 - y * targetScale;
      applyTransform(true);
    }

    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = svg.getBoundingClientRect();
        const svgX = ((e.clientX - rect.left) / rect.width) * data.viewBox.width;
        const svgY = ((e.clientY - rect.top) / rect.height) * data.viewBox.height;
        zoomBy(e.deltaY < 0 ? 1.18 : 0.85, svgX, svgY);
      },
      { passive: false },
    );

    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      mapState.dragging = true;
      mapState.dragStartX = e.clientX;
      mapState.dragStartY = e.clientY;
      mapState.dragOriginTx = mapState.tx;
      mapState.dragOriginTy = mapState.ty;
      svg.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!mapState.dragging) return;
      const rect = svg.getBoundingClientRect();
      const dx = ((e.clientX - mapState.dragStartX) / rect.width) * data.viewBox.width;
      const dy = ((e.clientY - mapState.dragStartY) / rect.height) * data.viewBox.height;
      mapState.tx = mapState.dragOriginTx + dx;
      mapState.ty = mapState.dragOriginTy + dy;
      applyTransform();
    });

    window.addEventListener('pointerup', () => {
      mapState.dragging = false;
      svg.classList.remove('is-dragging');
    });

    svg.addEventListener('click', () => {
      mapState.selectedRegionId = null;
      mapState.selectedVassalId = null;
      syncVisualState();
      renderDetailPanel();
    });

    zoomInBtn?.addEventListener('click', () => zoomBy(1.25, data.viewBox.width / 2, data.viewBox.height / 2, true));
    zoomOutBtn?.addEventListener('click', () => zoomBy(0.8, data.viewBox.width / 2, data.viewBox.height / 2, true));
    zoomResetBtn?.addEventListener('click', resetView);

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
      syncVisualState();
      renderDetailPanel();
      if (shouldFocus) {
        const region = regionsById.get(regionId) || essosById.get(regionId);
        if (region) focusPoint(region.labelPos.x, region.labelPos.y, 1.75);
      }
    }

    function selectVassal(vassalId, shouldFocus = false) {
      const vassal = data.vassalHouses.find((v) => v.id === vassalId);
      if (!vassal) return;
      mapState.selectedRegionId = vassal.regionId;
      mapState.selectedVassalId = vassal.id;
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
      const lord = activeVassal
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
                    <strong>${rh.name} ${rh.sovereign ? '<span class="rp-sovereign-badge">Soberana</span>' : ''} ${rh.playable ? '<span class="rp-playable-badge">Jogável</span>' : ''}</strong>
                    ${rh.lord ? `<small>Lorde atual: ${rh.lord}</small>` : ''}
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
              <h3>${title} ${isPlayable ? '<span class="rp-playable-badge">Jogável</span>' : ''}</h3>
              <p class="detail-lord">Lorde atual: <strong>${lord || 'Não definido'}</strong></p>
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
      legendPanel?.classList.toggle('is-collapsed');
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
  }

  window.initWesterosMap = initWesterosMap;
})();
