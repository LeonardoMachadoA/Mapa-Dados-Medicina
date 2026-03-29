const STATES = [
  { code: "AC", name: "Acre", region: "Norte", lat: -9.97499, lng: -67.8243 },
  { code: "AP", name: "Amapa", region: "Norte", lat: 0.03493, lng: -51.0694 },
  { code: "AM", name: "Amazonas", region: "Norte", lat: -3.10194, lng: -60.025 },
  { code: "PA", name: "Para", region: "Norte", lat: -1.45583, lng: -48.5039 },
  { code: "RO", name: "Rondonia", region: "Norte", lat: -8.76077, lng: -63.8999 },
  { code: "RR", name: "Roraima", region: "Norte", lat: 2.82384, lng: -60.6753 },
  { code: "TO", name: "Tocantins", region: "Norte", lat: -10.184, lng: -48.3336 },

  { code: "AL", name: "Alagoas", region: "Nordeste", lat: -9.66599, lng: -35.735 },
  { code: "BA", name: "Bahia", region: "Nordeste", lat: -12.9714, lng: -38.5014 },
  { code: "CE", name: "Ceara", region: "Nordeste", lat: -3.73186, lng: -38.5267 },
  { code: "MA", name: "Maranhao", region: "Nordeste", lat: -2.53911, lng: -44.2829 },
  { code: "PB", name: "Paraiba", region: "Nordeste", lat: -7.1195, lng: -34.845 },
  { code: "PE", name: "Pernambuco", region: "Nordeste", lat: -8.04756, lng: -34.877 },
  { code: "PI", name: "Piaui", region: "Nordeste", lat: -5.08921, lng: -42.8016 },
  { code: "RN", name: "Rio Grande do Norte", region: "Nordeste", lat: -5.79448, lng: -35.211 },
  { code: "SE", name: "Sergipe", region: "Nordeste", lat: -10.9472, lng: -37.0731 },

  { code: "DF", name: "Distrito Federal", region: "Centro-Oeste", lat: -15.7939, lng: -47.8828 },
  { code: "GO", name: "Goias", region: "Centro-Oeste", lat: -16.6869, lng: -49.2648 },
  { code: "MT", name: "Mato Grosso", region: "Centro-Oeste", lat: -15.601, lng: -56.0974 },
  { code: "MS", name: "Mato Grosso do Sul", region: "Centro-Oeste", lat: -20.4697, lng: -54.6201 },

  { code: "ES", name: "Espirito Santo", region: "Sudeste", lat: -20.2976, lng: -40.2958 },
  { code: "MG", name: "Minas Gerais", region: "Sudeste", lat: -19.9167, lng: -43.9345 },
  { code: "RJ", name: "Rio de Janeiro", region: "Sudeste", lat: -22.9068, lng: -43.1729 },
  { code: "SP", name: "Sao Paulo", region: "Sudeste", lat: -23.5505, lng: -46.6333 },

  { code: "PR", name: "Parana", region: "Sul", lat: -25.4284, lng: -49.2733 },
  { code: "RS", name: "Rio Grande do Sul", region: "Sul", lat: -30.0346, lng: -51.2177 },
  { code: "SC", name: "Santa Catarina", region: "Sul", lat: -27.5954, lng: -48.548 },
];

const REGION_LIST = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"];
const REGION_COLORS = {
  Norte: "#2f855a",
  Nordeste: "#dd6b20",
  "Centro-Oeste": "#c53030",
  Sudeste: "#2b6cb0",
  Sul: "#6b46c1",
};

const STATE_META = new Map();
const STATE_BY_NORMALIZED = new Map();

STATES.forEach((state) => {
  STATE_META.set(state.code, state);
  STATE_BY_NORMALIZED.set(normalize(state.code), state.code);
  STATE_BY_NORMALIZED.set(normalize(state.name), state.code);
});

const elements = {
  regionBar: document.getElementById("region-bar"),
  fileInput: document.getElementById("file-input"),
  resetView: document.getElementById("reset-view"),
  selectionTitle: document.getElementById("selection-title"),
  selectionCopy: document.getElementById("selection-copy"),
  statusPill: document.getElementById("status-pill"),
  metricsGrid: document.getElementById("metrics-grid"),
  detailsHead: document.getElementById("details-head"),
  detailsTable: document.getElementById("details-table"),
};

let map;
let mapReady = false;
let currentRegion = null;
let currentState = null;
let markerIndex = new Map();

let stateData = buildEmptyStateData();
let numericFields = [];
let fieldDisplayByNormalized = new Map();

renderRegionButtons();
bindEvents();
updateUI();
initializeMap();

function bindEvents() {
  elements.resetView.addEventListener("click", () => {
    clearDataset();
    fitBrazil();
  });

  elements.fileInput.addEventListener("change", async (event) => {
    const [file] = event.target.files || [];
    if (!file) return;

    try {
      const rows = await parseFile(file);
      applyRows(rows);
    } catch (error) {
      console.error(error);
      alert("Falha ao ler a planilha. O dataset precisa ter pelo menos o campo Estado (UF).");
    } finally {
      event.target.value = "";
    }
  });
}

function renderRegionButtons() {
  elements.regionBar.innerHTML = "";

  const allButton = document.createElement("button");
  allButton.type = "button";
  allButton.className = "region-button active";
  allButton.dataset.region = "";
  allButton.textContent = "Brasil";
  allButton.addEventListener("click", () => {
    currentRegion = null;
    currentState = null;
    updateUI();
    fitBrazil();
  });
  elements.regionBar.appendChild(allButton);

  REGION_LIST.forEach((region) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "region-button";
    button.dataset.region = region;
    button.textContent = region;
    button.addEventListener("click", () => {
      currentRegion = region;
      currentState = null;
      updateUI();
      fitRegion(region);
    });
    elements.regionBar.appendChild(button);
  });
}

function initializeMap() {
  map = L.map("map", {
    zoomControl: true,
    minZoom: 3,
  }).setView([-14.5, -52], 4);

  const isFileProtocol = window.location.protocol === "file:";
  if (!isFileProtocol) {
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);
    elements.statusPill.textContent = "Mapa pronto";
  } else {
    elements.statusPill.textContent = "Modo local sem tiles";
  }

  mountMarkers();
  mapReady = true;
  updateMapStyles();
  fitBrazil();
}

function mountMarkers() {
  markerIndex = new Map();

  STATES.forEach((state) => {
    const marker = L.circleMarker([state.lat, state.lng], {
      radius: 10,
      color: "#ffffff",
      weight: 2,
      fillColor: REGION_COLORS[state.region],
      fillOpacity: 0.55,
    }).addTo(map);

    marker.on("click", () => {
      currentRegion = state.region;
      currentState = state.code;
      updateUI();
      fitState(state.code);
    });

    markerIndex.set(state.code, marker);
  });
}

function clearDataset() {
  stateData = buildEmptyStateData();
  numericFields = [];
  fieldDisplayByNormalized = new Map();
  currentRegion = null;
  currentState = null;
  updateUI();
}

function applyRows(rows) {
  clearDataset();

  const hasEstadoColumn = rows.some((row) => {
    return Object.keys(row).some((key) => isEstadoKey(key));
  });
  if (!hasEstadoColumn) {
    alert("Coluna Estado (UF) nao encontrada.");
    return;
  }

  rows.forEach((row) => {
    const stateRaw = pickValue(row, ["estado", "uf", "sigla", "estado_uf", "estado_nome", "state"]);
    const stateCode = STATE_BY_NORMALIZED.get(normalize(stateRaw));
    if (!stateCode) return;

    const stateBucket = stateData[stateCode];
    stateBucket.entries += 1;

    Object.entries(row).forEach(([rawKey, rawValue]) => {
      if (isEstadoKey(rawKey) || isRegiaoKey(rawKey)) return;

      const parsed = parseNumericValue(rawValue);
      if (parsed === null) return;

      const fieldKey = normalize(rawKey);
      if (!fieldDisplayByNormalized.has(fieldKey)) {
        fieldDisplayByNormalized.set(fieldKey, String(rawKey).trim() || rawKey);
      }
      if (!numericFields.includes(fieldKey)) {
        numericFields.push(fieldKey);
      }

      stateBucket.metrics[fieldKey] = (stateBucket.metrics[fieldKey] || 0) + parsed;
    });
  });

  updateUI();
}

function updateUI() {
  updateRegionButtons();
  updateMapStyles();

  const scope = computeScope();
  elements.selectionTitle.textContent = scope.title;
  elements.selectionCopy.textContent = scope.description;

  renderMetrics(scope.totals);
  renderTable(scope.rows);
}

function updateRegionButtons() {
  document.querySelectorAll(".region-button").forEach((button) => {
    const region = button.dataset.region || null;
    const isActive = currentState ? false : region === currentRegion;
    const isBrazil = !currentState && currentRegion === null && !region;
    button.classList.toggle("active", isActive || isBrazil);
  });
}

function updateMapStyles() {
  markerIndex.forEach((marker, stateCode) => {
    marker.setStyle(markerStyle(stateCode));
    marker.bindPopup(buildPopupHtml(stateCode));
    marker.bindTooltip(stateCode, { direction: "top", offset: [0, -8] });
  });
}

function markerStyle(stateCode) {
  const meta = STATE_META.get(stateCode);
  const hasData = stateData[stateCode].entries > 0;
  const isRegionVisible = !currentRegion || meta.region === currentRegion;
  const isSelected = currentState === stateCode;

  return {
    radius: isSelected ? 13 : 10,
    color: isSelected ? "#111827" : "#ffffff",
    weight: isSelected ? 3 : 2,
    fillColor: REGION_COLORS[meta.region],
    fillOpacity: isSelected ? 0.95 : hasData ? (isRegionVisible ? 0.72 : 0.2) : isRegionVisible ? 0.45 : 0.16,
  };
}

function buildPopupHtml(stateCode) {
  const meta = STATE_META.get(stateCode);
  const totals = stateData[stateCode];
  const metricLines = numericFields.slice(0, 4).map((fieldKey) => {
    const label = getFieldDisplayName(fieldKey);
    const value = totals.metrics[fieldKey] || 0;
    return `<div class="popup-line">${label}: ${formatNumber(value)}</div>`;
  });

  return `
    <span class="popup-title">${meta.name} (${stateCode})</span>
    <div class="popup-line">Regiao: ${meta.region}</div>
    <div class="popup-line">Registros: ${formatNumber(totals.entries)}</div>
    ${metricLines.join("")}
  `;
}

function computeScope() {
  if (currentState) {
    const meta = STATE_META.get(currentState);
    const totals = buildTotals([currentState]);
    return {
      title: `${meta.name} (${currentState})`,
      description: "Dados consolidados do estado selecionado.",
      totals,
      rows: [
        {
          scope: "Estado",
          label: `${meta.name} (${currentState})`,
          entries: totals.entries,
          metrics: totals.metrics,
        },
      ],
    };
  }

  if (currentRegion) {
    const stateCodes = STATES.filter((state) => state.region === currentRegion).map((state) => state.code);
    const totals = buildTotals(stateCodes);
    return {
      title: currentRegion,
      description: `Dados consolidados da regiao ${currentRegion}. Clique em um estado no mapa para detalhar.`,
      totals,
      rows: stateCodes.map((stateCode) => {
        const meta = STATE_META.get(stateCode);
        const bucket = stateData[stateCode];
        return {
          scope: "Estado",
          label: `${meta.name} (${stateCode})`,
          entries: bucket.entries,
          metrics: bucket.metrics,
        };
      }),
    };
  }

  const totals = buildTotals(STATES.map((state) => state.code));
  return {
    title: "Brasil",
    description: "Visao consolidada do pais. Use os botoes das regioes ou clique nos estados no mapa.",
    totals,
    rows: REGION_LIST.map((region) => {
      const codes = STATES.filter((state) => state.region === region).map((state) => state.code);
      const regionTotals = buildTotals(codes);
      return {
        scope: "Regiao",
        label: region,
        entries: regionTotals.entries,
        metrics: regionTotals.metrics,
      };
    }),
  };
}

function buildTotals(stateCodes) {
  const totals = {
    entries: 0,
    estadosComDados: 0,
    metrics: Object.fromEntries(numericFields.map((key) => [key, 0])),
  };

  stateCodes.forEach((stateCode) => {
    const bucket = stateData[stateCode];
    totals.entries += bucket.entries;
    if (bucket.entries > 0) totals.estadosComDados += 1;

    numericFields.forEach((fieldKey) => {
      totals.metrics[fieldKey] += bucket.metrics[fieldKey] || 0;
    });
  });

  return totals;
}

function renderMetrics(totals) {
  const cards = [
    { label: "Registros", value: totals.entries },
    { label: "Estados com dados", value: totals.estadosComDados },
    ...numericFields.map((fieldKey) => ({
      label: getFieldDisplayName(fieldKey),
      value: totals.metrics[fieldKey] || 0,
    })),
  ];

  elements.metricsGrid.innerHTML = "";

  cards.forEach((card) => {
    const article = document.createElement("article");
    article.innerHTML = `
      <span>${card.label}</span>
      <strong>${formatNumber(card.value)}</strong>
    `;
    elements.metricsGrid.appendChild(article);
  });
}

function renderTable(rows) {
  const headerCells = ["Escopo", "Local", "Registros", ...numericFields.map((key) => getFieldDisplayName(key))];

  elements.detailsHead.innerHTML = `<tr>${headerCells.map((cell) => `<th>${cell}</th>`).join("")}</tr>`;
  elements.detailsTable.innerHTML = "";

  rows.forEach((row) => {
    const metricCells = numericFields.map((fieldKey) => `<td>${formatNumber(row.metrics[fieldKey] || 0)}</td>`).join("");
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.scope}</td>
      <td>${row.label}</td>
      <td>${formatNumber(row.entries || 0)}</td>
      ${metricCells}
    `;
    elements.detailsTable.appendChild(tr);
  });
}

async function parseFile(file) {
  const extension = file.name.split(".").pop().toLowerCase();

  if (extension === "csv" || extension === "tsv" || extension === "txt") {
    const text = await file.text();
    return parseDelimitedText(text);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json(firstSheet, { defval: "" });
}

function parseDelimitedText(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const delimiter = trimmed.includes("\t") ? "\t" : ",";
  const [headerLine, ...lines] = trimmed.split(/\r?\n/);
  const headers = headerLine.split(delimiter).map((item) => item.trim());

  return lines.filter(Boolean).map((line) => {
    const values = line.split(delimiter);
    return headers.reduce((acc, header, index) => {
      acc[header] = values[index]?.trim() ?? "";
      return acc;
    }, {});
  });
}

function pickValue(row, acceptedKeys) {
  for (const [key, value] of Object.entries(row)) {
    if (acceptedKeys.includes(normalize(key))) return value;
  }
  return "";
}

function isEstadoKey(key) {
  const normalized = normalize(key);
  return normalized === "estado" || normalized === "uf" || normalized === "sigla" || normalized === "state" || normalized === "estado_uf";
}

function isRegiaoKey(key) {
  const normalized = normalize(key);
  return normalized === "regiao" || normalized === "regiao_nome" || normalized === "regiao_uf" || normalized === "region";
}

function parseNumericValue(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  const raw = String(value ?? "").trim();
  if (!raw || !/[0-9]/.test(raw)) return null;

  let sanitized = raw.replace(/\s/g, "");
  const hasComma = sanitized.includes(",");
  const hasDot = sanitized.includes(".");

  if (hasComma && hasDot) {
    const lastComma = sanitized.lastIndexOf(",");
    const lastDot = sanitized.lastIndexOf(".");
    if (lastComma > lastDot) {
      sanitized = sanitized.replace(/\./g, "").replace(/,/g, ".");
    } else {
      sanitized = sanitized.replace(/,/g, "");
    }
  } else if (hasComma) {
    sanitized = sanitized.replace(/,/g, ".");
  }

  sanitized = sanitized.replace(/[^\d.-]/g, "");
  if (!sanitized || sanitized === "-" || sanitized === "." || sanitized === "-.") return null;

  const numeric = Number(sanitized);
  return Number.isFinite(numeric) ? numeric : null;
}

function buildEmptyStateData() {
  return STATES.reduce((acc, state) => {
    acc[state.code] = { entries: 0, metrics: {} };
    return acc;
  }, {});
}

function getFieldDisplayName(fieldKey) {
  return fieldDisplayByNormalized.get(fieldKey) || fieldKey;
}

function fitBrazil() {
  if (!mapReady) return;
  const bounds = mergeBounds(STATES.map((state) => markerIndex.get(state.code)).filter(Boolean));
  if (bounds) map.fitBounds(bounds, { padding: [30, 30] });
}

function fitRegion(region) {
  if (!mapReady) return;
  const layers = STATES
    .filter((state) => state.region === region)
    .map((state) => markerIndex.get(state.code))
    .filter(Boolean);

  const bounds = mergeBounds(layers);
  if (bounds) map.fitBounds(bounds, { padding: [20, 20] });
}

function fitState(stateCode) {
  if (!mapReady) return;
  const marker = markerIndex.get(stateCode);
  if (marker) {
    map.setView(marker.getLatLng(), 6);
    marker.openPopup();
  }
}

function mergeBounds(layers) {
  if (!layers.length) return null;
  return layers.reduce((bounds, layer) => (bounds ? bounds.extend(layer.getBounds()) : layer.getBounds()), null);
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatNumber(value) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value || 0);
}
