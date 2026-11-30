const STATE_KEY = "car-maintenance-state";
// Claves de la versión anterior (un solo coche); se leen una vez para migrar.
const LEGACY_RECORDS_KEY = "car-maintenance-records";
const LEGACY_VEHICLE_KEY = "car-maintenance-vehicle";
const LEGACY_LOGO_KEY = "car-maintenance-logo";

const LOGOS = ["car-logo.png", "opel-logo.png", "fiat-logo.jpg"];
// Un aviso se marca como "cercano" si faltan estos días o kilómetros, o menos.
const SOON_DAYS = 30;
const SOON_KM = 1000;
// Se recomienda guardar archivo si hay cambios sin copia desde hace estos días.
const BACKUP_DAYS = 14;

const form = document.querySelector("#maintenanceForm");
const recordId = document.querySelector("#recordId");
const vehicleName = document.querySelector("#vehicleName");
const vehicleNameLabel = document.querySelector("#vehicleNameLabel");
const carSelect = document.querySelector("#carSelect");
const carSelectField = document.querySelector("#carSelectField");
const carLogo = document.querySelector("#carLogo");
const carLogoImage = document.querySelector("#carLogoImage");
const carLogoButton = document.querySelector("#carLogoButton");
const carSettings = document.querySelector("#carSettings");
const addCarButton = document.querySelector("#addCar");
const deleteCarButton = document.querySelector("#deleteCar");
const dateInput = document.querySelector("#date");
const kilometersInput = document.querySelector("#kilometers");
const typeInput = document.querySelector("#type");
const placeInput = document.querySelector("#place");
const costInput = document.querySelector("#cost");
const nextDateInput = document.querySelector("#nextDate");
const clearNextDateButton = document.querySelector("#clearNextDate");
// Km que deben pasar desde este mantenimiento; se guarda como km absoluto (nextKm).
const kmIntervalInput = document.querySelector("#kmInterval");
const kmIntervalHint = document.querySelector("#kmIntervalHint");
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
const spendingHint = document.querySelector("#spendingHint");
const spendingBody = document.querySelector("#spendingBody");
const backupStatus = document.querySelector("#backupStatus");
const exportDataButton = document.querySelector("#exportData");
const exportCsvButton = document.querySelector("#exportCsv");
const importDataButton = document.querySelector("#importData");
const importFileInput = document.querySelector("#importFile");

const totalCost = document.querySelector("#totalCost");
const lastService = document.querySelector("#lastService");
const nextReminder = document.querySelector("#nextReminder");
const recordCount = document.querySelector("#recordCount");
const emptyHint = document.querySelector("#emptyHint");

const state = loadState();
let records = activeCar().records;
const expandedIds = new Set();

dateInput.value = toInputDate(new Date());
renderCar();
render();

// ---------- Ayuda ----------

const helpDialog = document.querySelector("#helpDialog");

document.querySelector("#openHelp").addEventListener("click", () => {
  helpDialog.showModal();
  helpDialog.querySelector(".help-body").scrollTop = 0;
});

document.querySelector("#closeHelp").addEventListener("click", () => helpDialog.close());

// Cierra al pulsar fuera de la ventana (en el fondo oscurecido).
helpDialog.addEventListener("click", (event) => {
  if (event.target === helpDialog) helpDialog.close();
});

// Los enlaces del índice desplazan dentro de la ayuda sin cambiar la dirección de la página.
helpDialog.querySelectorAll('a[href^="#help-"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const body = helpDialog.querySelector(".help-body");
    const section = helpDialog.querySelector(link.getAttribute("href"));
    if (!section) return;
    const top = section.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 8;
    body.scrollTo({ top, behavior: "smooth" });
  });
});

// ---------- Coches ----------

carLogoButton.addEventListener("click", () => {
  showCarSettings(carSettings.hidden);
});

carLogo.addEventListener("change", () => {
  activeCar().logo = carLogo.value;
  saveState();
  renderCar();
  showCarSettings(false);
});

vehicleName.addEventListener("input", () => {
  activeCar().name = vehicleName.value.trim();
  saveState();
  renderCarSelect();
});

carSelect.addEventListener("change", () => switchCar(carSelect.value));

addCarButton.addEventListener("click", () => {
  const car = { id: crypto.randomUUID(), name: "", logo: defaultLogo(), records: [] };
  state.cars.push(car);
  switchCar(car.id);
  showCarSettings(false);
  vehicleName.focus();
});

deleteCarButton.addEventListener("click", () => {
  if (state.cars.length < 2) return;
  const car = activeCar();
  const count = car.records.length;
  const detail = count === 1 ? " y su mantenimiento" : count ? ` y sus ${formatNumber(count)} mantenimientos` : "";
  if (!confirm(`¿Borrar "${carLabel(car)}"${detail}? No se puede deshacer.`)) return;
  state.cars = state.cars.filter((item) => item.id !== car.id);
  showCarSettings(false);
  switchCar(state.cars[0].id);
});

function showCarSettings(show) {
  carSettings.hidden = !show;
  carLogoButton.setAttribute("aria-expanded", String(show));
  if (show) carLogo.focus();
}

function switchCar(id) {
  state.activeId = id;
  records = activeCar().records;
  saveState();
  expandedIds.clear();
  searchInput.value = "";
  typeFilter.value = "Todos";
  resetForm();
  closeForm();
  renderCar();
  render();
}

function activeCar() {
  return state.cars.find((car) => car.id === state.activeId) || state.cars[0];
}

function carLabel(car) {
  return car.name || "Coche sin nombre";
}

function defaultLogo() {
  return typeof DEFAULT_LOGO !== "undefined" && LOGOS.includes(DEFAULT_LOGO) ? DEFAULT_LOGO : LOGOS[0];
}

function renderCar() {
  const car = activeCar();
  vehicleName.value = car.name;
  carLogo.value = car.logo;
  carLogoImage.src = `assets/${car.logo}`;
  const several = state.cars.length > 1;
  carSelectField.hidden = !several;
  deleteCarButton.hidden = !several;
  vehicleNameLabel.textContent = several ? "Nombre" : "Coche";
  renderCarSelect();
}

function renderCarSelect() {
  carSelect.innerHTML = state.cars
    .map((car) => `<option value="${escapeHtml(car.id)}">${escapeHtml(carLabel(car))}</option>`)
    .join("");
  carSelect.value = activeCar().id;
}

// ---------- Mantenimientos ----------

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
    nextKm: targetKm(),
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

  saveState();
  resetForm();
  closeForm();
  render();
});

kilometersInput.addEventListener("input", updateKmIntervalHint);
kmIntervalInput.addEventListener("input", updateKmIntervalHint);
nextDateInput.addEventListener("input", updateClearNextDate);
nextDateInput.addEventListener("change", updateClearNextDate);
clearNextDateButton.addEventListener("click", (event) => {
  event.preventDefault();
  nextDateInput.value = "";
  updateClearNextDate();
  nextDateInput.focus();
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
exportCsvButton.addEventListener("click", exportCsvFile);
importDataButton.addEventListener("click", () => importFileInput.click());
importFileInput.addEventListener("change", importDataFile);

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("service-worker.js").catch(() => {});
}

alertList.addEventListener("click", (event) => {
  if (event.target.closest("button[data-backup]")) {
    exportDataFile();
    return;
  }
  const button = event.target.closest("button[data-type]");
  if (!button) return;
  resetForm();
  typeInput.value = button.dataset.type;
  // Propone el mismo intervalo de km que el último mantenimiento de ese tipo.
  const previous = records.find((record) => record.type === button.dataset.type);
  if (previous?.nextKm > previous?.kilometers) kmIntervalInput.value = previous.nextKm - previous.kilometers;
  updateKmIntervalHint();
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
    saveState();
    render();
  }
});

// ---------- Guardado en el navegador ----------

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATE_KEY));
    const cars = Array.isArray(saved?.cars) ? saved.cars.map(normalizeCar).filter(Boolean) : [];
    if (cars.length) {
      return {
        activeId: cars.some((car) => car.id === saved.activeId) ? saved.activeId : cars[0].id,
        cars,
        lastExportAt: saved.lastExportAt || null,
        dirtySince: saved.dirtySince || null,
      };
    }
  } catch {
    // Datos dañados: se empieza de cero (o desde la versión anterior).
  }
  return migrateLegacyState();
}

// Convierte los datos de la versión de un solo coche en el primer coche.
function migrateLegacyState() {
  let legacyRecords = [];
  try {
    legacyRecords = (JSON.parse(localStorage.getItem(LEGACY_RECORDS_KEY)) || []).map(normalizeRecord).filter(Boolean);
  } catch {
    legacyRecords = [];
  }
  const car = normalizeCar({
    id: crypto.randomUUID(),
    name: localStorage.getItem(LEGACY_VEHICLE_KEY) || "",
    logo: localStorage.getItem(LEGACY_LOGO_KEY),
    records: legacyRecords,
  });
  const migrated = {
    activeId: car.id,
    cars: [car],
    lastExportAt: null,
    dirtySince: legacyRecords.length ? new Date().toISOString() : null,
  };
  localStorage.setItem(STATE_KEY, JSON.stringify(migrated));
  return migrated;
}

// Guarda todo. "changed" indica que hay datos nuevos que aún no están en un archivo.
function saveState(changed = true) {
  activeCar().records = records;
  if (changed && !state.dirtySince) state.dirtySince = new Date().toISOString();
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

// ---------- Archivos ----------

function exportDataFile() {
  saveState(false);
  const data = {
    version: 2,
    exportedAt: new Date().toISOString(),
    activeId: state.activeId,
    cars: state.cars,
  };
  downloadFile(`${exportBaseName()}.json`, JSON.stringify(data, null, 2), "application/json");
  state.lastExportAt = data.exportedAt;
  state.dirtySince = null;
  saveState(false);
  render();
}

function exportCsvFile() {
  const header = ["Coche", "Fecha", "Tipo", "Kilómetros", "Taller o lugar", "Coste (€)", "Próximo aviso (fecha)", "Próximo aviso (km)", "Notas"];
  const rows = state.cars.flatMap((car) =>
    [...car.records]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((record) => [
        carLabel(car),
        record.date,
        record.type,
        record.kilometers || "",
        record.place,
        Number(record.cost || 0).toFixed(2).replace(".", ","),
        record.nextDate,
        record.nextKm || "",
        record.notes,
      ]),
  );
  // Punto y coma y coma decimal, como espera Excel en español; BOM para los acentos.
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  downloadFile(`${exportBaseName()}.csv`, `﻿${csv}`, "text/csv;charset=utf-8");
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function exportBaseName() {
  const name = state.cars.length === 1 ? state.cars[0].name || "mi-coche" : "coches";
  const clean = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `mantenimiento-${clean || "mi-coche"}-${toInputDate(new Date())}`;
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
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

    if (Array.isArray(data.cars)) {
      // Archivo con todos los coches: reemplaza todo.
      const cars = data.cars.map(normalizeCar).filter(Boolean);
      if (!cars.length) throw new Error("El archivo no contiene ningún coche.");
      const hasData = state.cars.some((car) => car.records.length);
      if (hasData && !confirm("Cargar este archivo reemplazará todos los coches y mantenimientos guardados en este navegador.")) return;
      state.cars = cars;
      state.activeId = cars.some((car) => car.id === data.activeId) ? data.activeId : cars[0].id;
      state.dirtySince = null;
    } else if (Array.isArray(data.records)) {
      // Archivo de la versión anterior (un solo coche): reemplaza el coche actual.
      const car = activeCar();
      if (car.records.length && !confirm(`Este archivo es de un solo coche. Cargarlo reemplazará los mantenimientos de "${carLabel(car)}".`)) return;
      car.records = data.records.map(normalizeRecord).filter(Boolean);
      if (typeof data.vehicleName === "string") car.name = data.vehicleName;
      if (LOGOS.includes(data.logo)) car.logo = data.logo;
    } else {
      throw new Error("El archivo no tiene el formato esperado.");
    }

    records = activeCar().records;
    saveState(false);
    expandedIds.clear();
    resetForm();
    closeForm();
    renderCar();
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

function normalizeCar(car) {
  if (!car || typeof car !== "object") return null;
  return {
    id: typeof car.id === "string" && car.id ? car.id : crypto.randomUUID(),
    name: typeof car.name === "string" ? car.name : "",
    logo: LOGOS.includes(car.logo) ? car.logo : defaultLogo(),
    records: Array.isArray(car.records) ? car.records.map(normalizeRecord).filter(Boolean) : [],
  };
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

// ---------- Formulario ----------

function resetForm() {
  form.reset();
  recordId.value = "";
  dateInput.value = toInputDate(new Date());
  document.querySelector("#formTitle").textContent = "Nuevo mantenimiento";
  updateKmIntervalHint();
  updateClearNextDate();
}

// El botón "Quitar" solo se muestra si hay fecha de próximo aviso.
function updateClearNextDate() {
  clearNextDateButton.hidden = !nextDateInput.value;
}

// Km absolutos a los que avisar: km del mantenimiento + km indicados (0 = sin aviso por km).
function targetKm() {
  const interval = Number(kmIntervalInput.value || 0);
  return interval > 0 ? Number(kilometersInput.value || 0) + interval : 0;
}

function updateKmIntervalHint() {
  const interval = Number(kmIntervalInput.value || 0);
  const km = Number(kilometersInput.value || 0);
  kmIntervalHint.hidden = !(interval > 0 && km > 0);
  kmIntervalHint.textContent = kmIntervalHint.hidden ? "" : `Avisará al llegar a ${formatNumber(km + interval)} km.`;
}

function fillForm(item) {
  recordId.value = item.id;
  dateInput.value = item.date;
  kilometersInput.value = item.kilometers;
  typeInput.value = item.type;
  placeInput.value = item.place;
  costInput.value = item.cost || "";
  nextDateInput.value = item.nextDate || "";
  updateClearNextDate();
  kmIntervalInput.value = item.nextKm > item.kilometers ? item.nextKm - item.kilometers : "";
  updateKmIntervalHint();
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

// ---------- Avisos ----------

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

// Días que llevan los cambios sin guardarse en un archivo (null si no hay cambios pendientes).
function unsavedDays() {
  if (!state.dirtySince || !state.cars.some((car) => car.records.length)) return null;
  return daysBetween(toInputDate(new Date(state.dirtySince)), toInputDate(new Date()));
}

// ---------- Pintado ----------

function render() {
  records.sort((a, b) => b.date.localeCompare(a.date) || b.kilometers - a.kilometers);
  renderTypeFilter();
  renderSummary();
  renderAlerts();
  renderTable();
  renderSpending();
  renderBackupStatus();
}

function renderAlerts() {
  const pending = getReminders().filter((item) => item.status !== "ok");
  const days = unsavedDays();
  const backupDue = days !== null && days >= BACKUP_DAYS;
  alertsSection.hidden = !pending.length && !backupDue;
  if (alertsSection.hidden) return;

  alertsHint.hidden = !pending.length;
  alertsHint.textContent = `Según los últimos kilómetros registrados: ${formatNumber(currentKilometers())} km.`;
  const items = pending.map(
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
  );
  if (backupDue) {
    items.push(`
      <li class="alert-item soon">
        <div>
          <strong>Copia de seguridad</strong>
          <span class="alert-status">Recomendado</span>
          <p>Tienes cambios sin guardar en archivo desde hace ${plural(days, "día", "días")}. Si se borran los datos del navegador, se perderían.</p>
        </div>
        <button class="secondary-button" type="button" data-backup>Guardar archivo</button>
      </li>
    `);
  }
  alertList.innerHTML = items.join("");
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
  if (record.nextKm) {
    const interval = record.nextKm - record.kilometers;
    const after = interval > 0 ? ` (${formatNumber(interval)} km después de este)` : "";
    items.push(["Próximo aviso (km)", `a los ${formatNumber(record.nextKm)} km${after}`]);
  }
  if (record.notes) items.push(["Notas", `<span class="notes">${escapeHtml(record.notes)}</span>`]);

  const content = items.length
    ? `<dl>${items.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`
    : `<p class="detail-empty">Sin taller, avisos ni notas. Pulsa ✎ para añadirlos.</p>`;

  return `<tr class="detail-row"><td colspan="5">${content}</td></tr>`;
}

// Resumen de gastos del coche actual: barras por año y por tipo.
function renderSpending() {
  const withCost = records.filter((record) => Number(record.cost) > 0);
  const total = withCost.reduce((sum, record) => sum + Number(record.cost), 0);

  if (!withCost.length) {
    spendingHint.textContent = "Sin gastos registrados";
    spendingBody.innerHTML = `<p class="detail-empty">Cuando guardes mantenimientos con coste verás aquí el gasto por año y por tipo.</p>`;
    return;
  }

  const years = withCost.map((record) => Number(record.date.slice(0, 4)));
  const span = Math.max(new Date().getFullYear(), ...years) - Math.min(...years) + 1;
  spendingHint.textContent = `${formatCurrency(total)} en total · media de ${formatCurrency(total / span)} al año`;

  const byYear = groupCosts(withCost, (record) => record.date.slice(0, 4)).sort((a, b) => b.key.localeCompare(a.key));
  const byType = groupCosts(withCost, (record) => record.type).sort((a, b) => b.total - a.total);

  spendingBody.innerHTML = `
    <div class="spending-block">
      <h3>Por año</h3>
      ${barList(byYear)}
    </div>
    <div class="spending-block">
      <h3>Por tipo</h3>
      ${barList(byType)}
    </div>
  `;
}

function groupCosts(list, keyOf) {
  const groups = new Map();
  list.forEach((record) => {
    const key = keyOf(record);
    const group = groups.get(key) || { key, total: 0, count: 0 };
    group.total += Number(record.cost);
    group.count += 1;
    groups.set(key, group);
  });
  return [...groups.values()];
}

function barList(groups) {
  const max = Math.max(...groups.map((group) => group.total));
  return `
    <ul class="bar-list">
      ${groups
        .map((group) => {
          const detail = `${group.key}: ${formatCurrency(group.total)} en ${plural(group.count, "mantenimiento", "mantenimientos")}`;
          return `
            <li class="bar-row" title="${escapeHtml(detail)}">
              <span class="bar-label">${escapeHtml(group.key)}</span>
              <span class="bar-track"><span class="bar" style="width: ${Math.max((group.total / max) * 100, 2)}%"></span></span>
              <span class="bar-value">${formatCurrency(group.total)}</span>
            </li>
          `;
        })
        .join("")}
    </ul>
  `;
}

function renderBackupStatus() {
  const last = state.lastExportAt ? `Última copia: ${formatDate(toInputDate(new Date(state.lastExportAt)))}.` : "Aún no has guardado ninguna copia.";
  const days = unsavedDays();
  const pending = days === null ? "" : " Hay cambios que todavía no están en el archivo.";
  backupStatus.textContent = last + pending;
  backupStatus.classList.toggle("warn", days !== null && days >= BACKUP_DAYS);
}

// ---------- Utilidades ----------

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
