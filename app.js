const STORAGE_KEY = "car-maintenance-records";
const VEHICLE_KEY = "car-maintenance-vehicle";
const LOGO_KEY = "car-maintenance-logo";
const LOGOS = ["car-logo.png", "opel-logo.png"];
// Un aviso se marca como "cercano" si faltan estos días o kilómetros, o menos.
const SOON_DAYS = 30;
const SOON_KM = 1000;

const form = document.querySelector("#maintenanceForm");
const recordId = document.querySelector("#recordId");
const vehicleName = document.querySelector("#vehicleName");
const carLogo = document.querySelector("#carLogo");
const carLogoImage = document.querySelector("#carLogoImage");
const carLogoButton = document.querySelector("#carLogoButton");
const carLogoField = document.querySelector("#carLogoField");
const dateInput = document.querySelector("#date");
const kilometersInput = document.querySelector("#kilometers");
const typeInput = document.querySelector("#type");
const placeInput = document.querySelector("#place");
const costInput = document.querySelector("#cost");
const nextDateInput = document.querySelector("#nextDate");
const nextKmInput = document.querySelector("#nextKm");
const notesInput = document.querySelector("#notes");
const alertsSection = document.querySelector("#alerts");
const alertsHint = document.querySelector("#alertsHint");
const alertList = document.querySelector("#alertList");
const tableBody = document.querySelector("#recordsTable");
const searchInput = document.querySelector("#search");
const typeFilter = document.querySelector("#typeFilter");
const clearFormButton = document.querySelector("#clearForm");
const workspace = document.querySelector("#workspace");
const formPanel = document.querySelector("#formPanel");
const openFormButton = document.querySelector("#openForm");
const closeFormButton = document.querySelector("#closeForm");
const exportDataButton = document.querySelector("#exportData");
const importDataButton = document.querySelector("#importData");
const importFileInput = document.querySelector("#importFile");

const totalCost = document.querySelector("#totalCost");
const lastService = document.querySelector("#lastService");
const nextReminder = document.querySelector("#nextReminder");
const recordCount = document.querySelector("#recordCount");
const emptyHint = document.querySelector("#emptyHint");

let records = loadRecords();
const expandedIds = new Set();

dateInput.value = toInputDate(new Date());
vehicleName.value = localStorage.getItem(VEHICLE_KEY) || "";
setLogo(localStorage.getItem(LOGO_KEY));
render();

carLogo.addEventListener("change", () => {
  setLogo(carLogo.value);
  localStorage.setItem(LOGO_KEY, carLogo.value);
  showLogoPicker(false);
});

carLogoButton.addEventListener("click", () => {
  showLogoPicker(carLogoField.hidden);
});

function showLogoPicker(show) {
  carLogoField.hidden = !show;
  carLogoButton.setAttribute("aria-expanded", String(show));
  if (show) carLogo.focus();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const record = {
    id: recordId.value || crypto.randomUUID(),
    date: dateInput.value,
    kilometers: Number(kilometersInput.value || 0),
    type: typeInput.value,
    place: placeInput.value.trim(),
    cost: Number(costInput.value || 0),
    nextDate: nextDateInput.value,
    nextKm: Number(nextKmInput.value || 0),
    notes: notesInput.value.trim(),
  };

  const kmWarning = findKmInconsistency(record);
  if (kmWarning && !confirm(`${kmWarning}\n\n¿Guardar igualmente?`)) {
    kilometersInput.focus();
    return;
  }

  records = recordId.value
    ? records.map((item) => (item.id === record.id ? record : item))
    : [record, ...records];

  saveRecords();
  resetForm();
  closeForm();
  render();
});

vehicleName.addEventListener("input", () => {
  localStorage.setItem(VEHICLE_KEY, vehicleName.value.trim());
});

searchInput.addEventListener("input", render);
typeFilter.addEventListener("change", render);
clearFormButton.addEventListener("click", resetForm);
openFormButton.addEventListener("click", () => {
  resetForm();
  openForm();
});
closeFormButton.addEventListener("click", () => {
  resetForm();
  closeForm();
});
exportDataButton.addEventListener("click", exportDataFile);
importDataButton.addEventListener("click", () => importFileInput.click());
importFileInput.addEventListener("change", importDataFile);

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("service-worker.js").catch(() => {});
}

alertList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-type]");
  if (!button) return;
  resetForm();
  typeInput.value = button.dataset.type;
  openForm();
});

tableBody.addEventListener("keydown", (event) => {
  if (event.target.matches("tr.record-row") && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    toggleDetails(event.target.dataset.id);
  }
});

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    const row = event.target.closest("tr.record-row");
    if (row) toggleDetails(row.dataset.id);
    return;
  }

  const item = records.find((record) => record.id === button.dataset.id);
  if (!item) return;

  if (button.dataset.action === "edit") {
    fillForm(item);
  }

  if (button.dataset.action === "delete") {
    const label = `${item.type} del ${formatDate(item.date)}`;
    if (!confirm(`¿Borrar el mantenimiento "${label}"? No se puede deshacer.`)) return;
    records = records.filter((record) => record.id !== item.id);
    saveRecords();
    render();
  }
});

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function exportDataFile() {
  const data = {
    version: 1,
    exportedAt: new Date().toISOString(),
    vehicleName: vehicleName.value.trim(),
    logo: carLogo.value,
    records,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const today = toInputDate(new Date());
  const cleanVehicleName = (data.vehicleName || "mi-coche").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  link.href = URL.createObjectURL(blob);
  link.download = `mantenimiento-${cleanVehicleName}-${today}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

async function importDataFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const data = JSON.parse(await readFileAsText(file));
    const importedRecords = Array.isArray(data.records) ? data.records.map(normalizeRecord).filter(Boolean) : null;

    if (!importedRecords) {
      throw new Error("El archivo no tiene el formato esperado.");
    }

    if (records.length && !confirm("Cargar este archivo reemplazará los datos guardados en este navegador.")) {
      importFileInput.value = "";
      return;
    }

    records = importedRecords;
    vehicleName.value = typeof data.vehicleName === "string" ? data.vehicleName : "";
    localStorage.setItem(VEHICLE_KEY, vehicleName.value.trim());
    if (LOGOS.includes(data.logo)) {
      setLogo(data.logo);
      localStorage.setItem(LOGO_KEY, data.logo);
    }
    saveRecords();
    resetForm();
    render();
    alert("Archivo cargado correctamente.");
  } catch (error) {
    alert(error.message || "No se pudo cargar el archivo.");
  } finally {
    importFileInput.value = "";
  }
}

function readFileAsText(file) {
  if (file.text) {
    return file.text();
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("No se pudo leer el archivo.")));
    reader.readAsText(file);
  });
}

function normalizeRecord(record) {
  if (!record || typeof record !== "object" || !record.date || !record.type) return null;

  return {
    id: typeof record.id === "string" ? record.id : crypto.randomUUID(),
    date: String(record.date),
    kilometers: Number(record.kilometers || 0),
    type: String(record.type),
    place: String(record.place || ""),
    cost: Number(record.cost || 0),
    nextDate: String(record.nextDate || ""),
    nextKm: Number(record.nextKm || 0),
    notes: String(record.notes || ""),
  };
}

function resetForm() {
  form.reset();
  recordId.value = "";
  dateInput.value = toInputDate(new Date());
  document.querySelector("#formTitle").textContent = "Nuevo mantenimiento";
}

function fillForm(item) {
  recordId.value = item.id;
  dateInput.value = item.date;
  kilometersInput.value = item.kilometers;
  typeInput.value = item.type;
  placeInput.value = item.place;
  costInput.value = item.cost || "";
  nextDateInput.value = item.nextDate || "";
  nextKmInput.value = item.nextKm || "";
  notesInput.value = item.notes;
  document.querySelector("#formTitle").textContent = "Editar mantenimiento";
  openForm();
}

function openForm() {
  formPanel.hidden = false;
  workspace.classList.add("form-open");
  openFormButton.hidden = true;
  openFormButton.setAttribute("aria-expanded", "true");
  formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  dateInput.focus({ preventScroll: true });
}

function closeForm() {
  formPanel.hidden = true;
  workspace.classList.remove("form-open");
  openFormButton.hidden = false;
  openFormButton.setAttribute("aria-expanded", "false");
}

function toggleDetails(id) {
  if (expandedIds.has(id)) expandedIds.delete(id);
  else expandedIds.add(id);
  renderTable();
  tableBody.querySelector(`tr.record-row[data-id="${CSS.escape(id)}"]`)?.focus();
}

// Devuelve un mensaje si los km no encajan con los de otros mantenimientos
// (menos km que uno anterior, o más que uno posterior).
function findKmInconsistency(record) {
  const others = records.filter((item) => item.id !== record.id && item.kilometers);
  const before = others
    .filter((item) => item.date <= record.date && item.kilometers > record.kilometers)
    .sort((a, b) => b.kilometers - a.kilometers)[0];
  if (before) {
    return `Los kilómetros (${formatNumber(record.kilometers)} km) son menos que los de un mantenimiento anterior: ${before.type} del ${formatDate(before.date)}, con ${formatNumber(before.kilometers)} km.`;
  }

  const after = others
    .filter((item) => item.date > record.date && item.kilometers < record.kilometers)
    .sort((a, b) => a.kilometers - b.kilometers)[0];
  if (after) {
    return `Los kilómetros (${formatNumber(record.kilometers)} km) son más que los de un mantenimiento posterior: ${after.type} del ${formatDate(after.date)}, con ${formatNumber(after.kilometers)} km.`;
  }

  return "";
}

function currentKilometers() {
  return records.reduce((max, record) => Math.max(max, Number(record.kilometers || 0)), 0);
}

// Avisos pendientes: solo cuenta el mantenimiento más reciente de cada tipo,
// porque si se hizo uno nuevo el aviso del anterior ya está atendido.
function getReminders() {
  const latestByType = new Map();
  records.forEach((record) => {
    if (!latestByType.has(record.type)) latestByType.set(record.type, record);
  });

  const today = toInputDate(new Date());
  const km = currentKilometers();
  const rank = { overdue: 0, soon: 1, ok: 2 };

  return [...latestByType.values()]
    .filter((record) => record.nextDate || record.nextKm)
    .map((record) => {
      const daysLeft = record.nextDate ? daysBetween(today, record.nextDate) : null;
      const kmLeft = record.nextKm ? record.nextKm - km : null;
      const dateStatus = daysLeft === null ? "ok" : daysLeft < 0 ? "overdue" : daysLeft <= SOON_DAYS ? "soon" : "ok";
      const kmStatus = kmLeft === null ? "ok" : kmLeft <= 0 ? "overdue" : kmLeft <= SOON_KM ? "soon" : "ok";
      const byKm = kmLeft !== null && (daysLeft === null || rank[kmStatus] < rank[dateStatus]);
      return { record, daysLeft, kmLeft, status: byKm ? kmStatus : dateStatus, byKm };
    })
    .sort(
      (a, b) =>
        rank[a.status] - rank[b.status] ||
        (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity) ||
        (a.kmLeft ?? Infinity) - (b.kmLeft ?? Infinity),
    );
}

function describeReminder({ record, daysLeft, kmLeft }) {
  const parts = [];
  if (daysLeft !== null) {
    const date = formatDate(record.nextDate);
    if (daysLeft < 0) parts.push(`venció el ${date} (hace ${plural(-daysLeft, "día", "días")})`);
    else if (daysLeft === 0) parts.push(`vence hoy`);
    else parts.push(`el ${date} (en ${plural(daysLeft, "día", "días")})`);
  }
  if (kmLeft !== null) {
    const target = `${formatNumber(record.nextKm)} km`;
    if (kmLeft < 0) parts.push(`a los ${target} (pasado por ${formatNumber(-kmLeft)} km)`);
    else if (kmLeft === 0) parts.push(`a los ${target} (toca ya)`);
    else parts.push(`a los ${target} (faltan ${formatNumber(kmLeft)} km)`);
  }
  return parts.join(" · ");
}

function render() {
  records.sort((a, b) => b.date.localeCompare(a.date) || b.kilometers - a.kilometers);
  renderTypeFilter();
  renderSummary();
  renderAlerts();
  renderTable();
}

function renderAlerts() {
  const pending = getReminders().filter((item) => item.status !== "ok");
  alertsSection.hidden = !pending.length;
  if (!pending.length) return;

  alertsHint.textContent = `Según los últimos kilómetros registrados: ${formatNumber(currentKilometers())} km.`;
  alertList.innerHTML = pending
    .map(
      (item) => `
        <li class="alert-item ${item.status}">
          <div>
            <strong>${escapeHtml(item.record.type)}</strong>
            <span class="alert-status">${item.status === "overdue" ? "Vencido" : "Próximo"}</span>
            <p>${escapeHtml(describeReminder(item))}</p>
          </div>
          <button class="secondary-button" type="button" data-type="${escapeHtml(item.record.type)}">Registrar</button>
        </li>
      `,
    )
    .join("");
}

function renderTypeFilter() {
  const current = typeFilter.value;
  const types = ["Todos", ...new Set(records.map((record) => record.type))];
  typeFilter.innerHTML = types.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join("");
  typeFilter.value = types.includes(current) ? current : "Todos";
}

function renderSummary() {
  const total = records.reduce((sum, record) => sum + Number(record.cost || 0), 0);
  const latest = records[0];
  const next = getReminders()[0];

  totalCost.textContent = formatCurrency(total);
  lastService.textContent = latest ? formatDate(latest.date) : "Sin datos";
  if (next) {
    const when = next.byKm ? `${formatNumber(next.record.nextKm)} km` : formatDate(next.record.nextDate);
    nextReminder.textContent = `${when} · ${next.record.type}${next.status === "overdue" ? " (vencido)" : ""}`;
  } else {
    nextReminder.textContent = "Sin datos";
  }
  nextReminder.classList.toggle("overdue", next?.status === "overdue");
  nextReminder.classList.toggle("soon", next?.status === "soon");
  recordCount.textContent = records.length;
}

function renderTable() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedType = typeFilter.value;
  const filtered = records.filter((record) => {
    const searchable = [record.type, record.place, record.notes, record.kilometers].join(" ").toLowerCase();
    const matchesQuery = !query || searchable.includes(query);
    const matchesType = selectedType === "Todos" || record.type === selectedType;
    return matchesQuery && matchesType;
  });

  emptyHint.textContent = records.length
    ? `${filtered.length} mantenimiento${filtered.length === 1 ? "" : "s"} en pantalla.`
    : "Guarda tu primer mantenimiento para verlo aquí.";

  if (!filtered.length) {
    tableBody.innerHTML = `<tr><td class="empty-state" colspan="5">No hay registros que coincidan.</td></tr>`;
    return;
  }

  tableBody.innerHTML = filtered.map(rowTemplate).join("");
}

function rowTemplate(record) {
  const id = escapeHtml(record.id);
  const expanded = expandedIds.has(record.id);
  return `
    <tr class="record-row${expanded ? " expanded" : ""}" data-id="${id}" tabindex="0" aria-expanded="${expanded}" title="Ver detalle">
      <td class="cell-date" data-label="Fecha">${formatDate(record.date)}</td>
      <td class="cell-type">
        <span class="expand-icon" aria-hidden="true">▸</span>
        <span class="type-pill">${escapeHtml(record.type)}</span>
      </td>
      <td class="cell-km" data-label="Km">${formatNumber(record.kilometers)} km</td>
      <td class="cell-cost" data-label="Coste">${formatCurrency(record.cost || 0)}</td>
      <td class="cell-actions">
        <div class="row-actions">
          <button class="row-button" type="button" data-action="edit" data-id="${id}" title="Editar" aria-label="Editar">✎</button>
          <button class="row-button delete" type="button" data-action="delete" data-id="${id}" title="Borrar" aria-label="Borrar">×</button>
        </div>
      </td>
    </tr>
    ${expanded ? detailTemplate(record) : ""}
  `;
}

function detailTemplate(record) {
  const items = [];
  if (record.place) items.push(["Taller o lugar", escapeHtml(record.place)]);
  if (record.nextDate) items.push(["Próximo aviso (fecha)", formatDate(record.nextDate)]);
  if (record.nextKm) items.push(["Próximo aviso (km)", `${formatNumber(record.nextKm)} km`]);
  if (record.notes) items.push(["Notas", `<span class="notes">${escapeHtml(record.notes)}</span>`]);

  const content = items.length
    ? `<dl>${items.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`
    : `<p class="detail-empty">Sin taller, avisos ni notas. Pulsa ✎ para añadirlos.</p>`;

  return `<tr class="detail-row"><td colspan="5">${content}</td></tr>`;
}

// Días desde la fecha "from" hasta "to" (ambas en formato AAAA-MM-DD).
function daysBetween(from, to) {
  return Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000);
}

function plural(count, singular, pluralForm) {
  return `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`;
}

function formatDate(dateValue) {
  if (!dateValue) return "";
  return new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(`${dateValue}T00:00:00`),
  );
}

function formatCurrency(value) {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(value || 0));
}

function formatNumber(value) {
  return new Intl.NumberFormat("es-ES").format(Number(value || 0));
}

function setLogo(file) {
  const fallback = typeof DEFAULT_LOGO !== "undefined" && LOGOS.includes(DEFAULT_LOGO) ? DEFAULT_LOGO : LOGOS[0];
  const logo = LOGOS.includes(file) ? file : fallback;
  carLogo.value = logo;
  carLogoImage.src = `assets/${logo}`;
}

// Fecha local en formato AAAA-MM-DD (toISOString usaría UTC y podría dar el día anterior).
function toInputDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
