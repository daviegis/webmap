const map = L.map('map').setView([0.0, 36.8], 13);

const satellite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  { attribution: 'Tiles &copy; Esri' } 
).addTo(map);

const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
});

const layerConfigs = [
  { name: 'Boundary extent', file: 'data/boundary.geojson', color: '#d4e157', style: { color: '#d4e157', weight: 2.5, fillOpacity: 0.05 } },
  { name: 'Runway', file: 'data/runway.geojson', color: '#78909c', style: { color: '#78909c', weight: 2, fillOpacity: 0.6 } },
  { name: 'Main route', file: 'data/main_route.geojson', color: '#6a1b9a', style: { color: '#6a1b9a', weight: 2.5 } },
  { name: 'FEEDER', file: 'data/feeder.geojson', color: '#fdd835', style: { color: '#fdd835', weight: 1.8 } },
  { name: 'River', file: 'data/river.geojson', color: '#0288d1', style: { color: '#0288d1', weight: 2 } },
  { name: 'Main house', file: 'data/main_house.geojson', color: '#4e342e', isPoint: true },
  { name: 'Airstrip', file: 'data/airstrip.geojson', color: '#212121', isPoint: true },
  { name: 'Hotel', file: 'data/hotel.geojson', color: '#1565c0', isPoint: true }
];

const overlays = {};
const allFeatures = [];
let initialBounds = null;

const legendList = document.getElementById('legend-list');
const selectEl = document.getElementById('feature-select');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const infoBox = document.getElementById('info-box');
const resetBtn = document.getElementById('reset-view');
const collapseBtn = document.getElementById('collapse-btn');
const sidebar = document.getElementById('sidebar');

layerConfigs.forEach((cfg) => {
  overlays[cfg.name] = L.layerGroup().addTo(map);

  const li = document.createElement('li');
  li.className = 'legend-item';
  li.innerHTML = `<span class="legend-swatch" style="background:${cfg.color}"></span><span>${cfg.name}</span>`;
  legendList.appendChild(li);

  fetch(cfg.file)
    .then((res) => res.json())
    .then((geojson) => {
      const layer = L.geoJSON(geojson, {
        style: cfg.style || {},
        pointToLayer: (feature, latlng) =>
          L.circleMarker(latlng, {
            radius: 7,
            fillColor: cfg.color,
            color: '#ffffff',
            weight: 1.5,
            fillOpacity: 0.9
          }),
        onEachFeature: (feature, leafletLayer) => {
          const props = feature.properties || {};
          const title = props.name || props.Name || props.estate || cfg.name;

          leafletLayer.on('click', () => {
            const entries = Object.entries(props);
            infoBox.innerHTML = entries.length
              ? `<strong>${title}</strong> (${cfg.name})<br>` +
                entries.map(([k, v]) => `<b>${k}:</b> ${v}`).join('<br>')
              : `<strong>${title}</strong> (${cfg.name})`;
          });

          const center = leafletLayer.getBounds
            ? leafletLayer.getBounds().getCenter()
            : leafletLayer.getLatLng();

          allFeatures.push({ title, theme: cfg.name, layer: leafletLayer, center });
        }
      }).addTo(overlays[cfg.name]);

      if (cfg.name === 'Boundary extent' && layer.getBounds().isValid()) {
        initialBounds = layer.getBounds();
        map.fitBounds(initialBounds);
      }

      refreshSelect();
    })
    .catch((err) => console.error(`Failed to load ${cfg.file}:`, err));
});

L.control.layers({ 'Satellite': satellite, 'OpenStreetMap': osm }, overlays, { collapsed: false }).addTo(map);

function refreshSelect() {
  selectEl.innerHTML = '<option value="">— named estate —</option>';
  allFeatures.forEach((item, index) => {
    const opt = document.createElement('option');
    opt.value = index;
    opt.textContent = `${item.title} — ${item.theme}`;
    selectEl.appendChild(opt);
  });
}

function focusItem(item) {
  if (!item) return;
  if (!map.hasLayer(overlays[item.theme])) {
    map.addLayer(overlays[item.theme]);
  }
  if (item.layer.getBounds && item.layer.getBounds().isValid()) {
    map.fitBounds(item.layer.getBounds().pad(0.2));
  } else {
    map.setView(item.center, 16);
  }
  item.layer.fire('click');
}

function runSearch() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return;
  const match = allFeatures.find((f) => f.title.toLowerCase().includes(q));
  focusItem(match);
}

selectEl.addEventListener('change', (e) => {
  if (e.target.value !== '') {
    focusItem(allFeatures[Number(e.target.value)]);
  }
});

searchBtn.addEventListener('click', runSearch);
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runSearch();
});

resetBtn.addEventListener('click', () => {
  if (initialBounds) {
    map.fitBounds(initialBounds);
  } else {
    map.setView([0.0, 36.8], 13);
  }
});

collapseBtn.addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
  setTimeout(() => map.invalidateSize(), 220);
});
