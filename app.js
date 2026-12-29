/* ============================================================================
						   BORDSTYRING · HESTKØBGAARD
						   ============================================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { get, getDatabase, onValue, push, ref, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
	apiKey: "AIzaSyDbJPv3shtCSQ4ncWeVv8mt005_v6kSpfY",
	authDomain: "hkgaard-service-app.firebaseapp.com",
	databaseURL: "https://hkgaard-service-app-default-rtdb.europe-west1.firebasedatabase.app",
	projectId: "hkgaard-service-app",
	storageBucket: "hkgaard-service-app.firebasestorage.app",
	messagingSenderId: "835254363556",
	appId: "1:835254363556:web:63da290addf0481c334d31",
};

/* ----------------------------------------------------------------------------
						   KONSTANTER
						---------------------------------------------------------------------------- */

let timeSlots = [];
let viewGroups = [];
let hasSavedViewGroups = false;
let tables = {};
let tableNumbers = {};
let tableRooms = {};
let settingsRooms = [];
const defaultMenuFeatures = {
	pescetarian: true,
	vegetarian: true,
	children: true,
	welcomeDrink: true,
	wine: true,
	pescetarianWine: true,
	tilvalg1: true,
	tilvalg2: true,
	tilvalg3: true,
};
let menuFeatures = { ...defaultMenuFeatures };

const menuFeatureLabels = {
	pescetarian: "Pescetar menu",
	vegetarian: "Vegetar menu",
	children: "Børnemenu",
	welcomeDrink: "Velkomstdrink",
	wine: "Vinmenu",
	pescetarianWine: "Vinmenu til pescetar",
	tilvalg1: "Tilvalg 1",
	tilvalg2: "Tilvalg 2",
	tilvalg3: "Tilvalg 3",
};

const menuFeatureDescriptions = {
	pescetarian: "Vises på bordkort og tælles med i køkkenets menuoversigt.",
	vegetarian: "Vises på bordkort og tælles med i køkkenets menuoversigt.",
	children: "Vises på bordkort og tælles med i køkkenets menuoversigt.",
	welcomeDrink: "Vises som badge og felt ved booking og walk-in.",
	wine: "Vises som badge og felt ved booking og walk-in.",
	pescetarianWine: "Vises som badge og felt ved booking og walk-in.",
	tilvalg1: "Vises som badge og felt ved booking og walk-in.",
	tilvalg2: "Vises som badge og felt ved booking og walk-in.",
	tilvalg3: "Vises som badge og felt ved booking og walk-in.",
};

function isFeatureEnabled(key) {
	return menuFeatures[key] !== false;
}

const roomColors = {
	rose: { label: "Rød", accent: "text-rose-700", line: "bg-rose-600", nav: "bg-rose-100 text-rose-800" },
	sky: { label: "Blå", accent: "text-sky-700", line: "bg-sky-600", nav: "bg-sky-100 text-sky-800" },
	amber: { label: "Gul", accent: "text-amber-700", line: "bg-amber-500", nav: "bg-amber-100 text-amber-800" },
	emerald: { label: "Grøn", accent: "text-emerald-600", line: "bg-emerald-600", nav: "bg-emerald-100 text-emerald-800" },
	violet: { label: "Lilla", accent: "text-violet-700", line: "bg-violet-600", nav: "bg-violet-100 text-violet-800" },
	slate: { label: "Grå", accent: "text-slate-700", line: "bg-slate-500", nav: "bg-slate-200 text-slate-700" },
};

function slotKey(label) {
	return String(label || "")
		.replace(":", "")
		.trim();
}

function autoViewGroups(slots) {
	return (slots || []).map((label) => ({ key: slotKey(label), label: String(label), slots: [slotKey(label)] }));
}

const statuses = {
	empty: { label: "Ikke ankommet", card: "border-slate-300 bg-slate-200", badge: "bg-slate-200 text-slate-700", dot: "bg-slate-400" },
	arrived: { label: "Ankommet", card: "border-rose-200 bg-rose-50", badge: "bg-rose-100 text-rose-800", dot: "bg-rose-500" },
	drinks_served: {
		label: "Drikkevarer serveret - kør forret",
		card: "border-rose-200 bg-rose-50",
		badge: "bg-rose-100 text-rose-800",
		dot: "bg-rose-500",
	},
	starter_served: {
		label: "Forret serveret",
		card: "border-amber-200 bg-amber-50",
		badge: "bg-amber-100 text-amber-800",
		dot: "bg-amber-500",
	},
	main_ordered: { label: "Hovedret bestilt", card: "border-sky-200 bg-sky-50", badge: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
	main_ready: { label: "Hovedret klar", card: "border-sky-200 bg-sky-50", badge: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
	main_served: {
		label: "Hovedret serveret",
		card: "border-sky-200 bg-sky-50",
		badge: "bg-sky-100 text-sky-800",
		dot: "bg-sky-500",
	},
	dessert_ordered: {
		label: "Dessert bestilt",
		card: "border-emerald-200 bg-emerald-50",
		badge: "bg-emerald-100 text-emerald-800",
		dot: "bg-emerald-500",
	},
	dessert_ready: {
		label: "Dessert klar",
		card: "border-emerald-200 bg-emerald-50",
		badge: "bg-emerald-100 text-emerald-800",
		dot: "bg-emerald-500",
	},
	dessert_served: {
		label: "Dessert serveret",
		card: "border-emerald-200 bg-emerald-50",
		badge: "bg-emerald-100 text-emerald-800",
		dot: "bg-emerald-500",
	},
};

const nextStatusByStatus = {
	empty: "arrived",
	arrived: "drinks_served",
	drinks_served: "starter_served",
	starter_served: "main_ordered",
	main_ordered: null,
	main_ready: "main_served",
	main_served: "dessert_ordered",
	dessert_ordered: null,
	dessert_ready: "dessert_served",
	dessert_served: "empty",
};

const waitingTextByStatus = {
	empty: "Marker bordet ankommet via reservationslisten (📅), eller klik 'Drikkevarer serveret', når gæsterne er ankommet.",
	arrived: "Server velkomstdrinken og klik 'Drikkevarer serveret'.",
	drinks_served: "Forretten ligger i Runner-køen. En tjener henter og serverer den og markerer den som serveret.",
	starter_served: "Bestil hovedretten, når bordet er klar til det.",
	main_ordered: "Hovedretten er sendt til køkkenet. Vent på at køkkenet trykker den ud.",
	main_ready: "Hovedretten er klar i køkkenet. En tjener henter og serverer den; brug Runner-køen til at markere den som afleveret.",
	main_served: "Bestil desserten, når bordet er klar til det.",
	dessert_ordered: "Desserten er sendt til køkkenet. Vent på at køkkenet trykker den ud.",
	dessert_ready: "Desserten er klar i køkkenet. En tjener henter og serverer den; brug Runner-køen til at markere den som afleveret.",
	dessert_served: "Bordet har fået alle retter. Gør bordet ledigt, når gæsterne er gået.",
};

const courseByStatus = {
	main_ordered: { course: "Hovedret", readyStatus: "main_ready" },
	dessert_ordered: { course: "Dessert", readyStatus: "dessert_ready" },
};

const servedStatusByCourse = {
	starter: "starter_served",
	main: "main_served",
	dessert: "dessert_served",
};
const courseKeyByServedStatus = {
	starter_served: "starter",
	main_served: "main",
	dessert_served: "dessert",
};

const DEFAULT_DRINK_CATEGORIES = [
	{ id: "soda", name: "Sodavand" },
	{ id: "lemonade", name: "Lemonade" },
	{ id: "juice", name: "Juice" },
	{ id: "noda", name: "Noda" },
	{ id: "beer", name: "Øl" },
	{ id: "water", name: "Vand/Danskvand" },
	{ id: "wine", name: "Vin" },
];
const SELF_ITEM_ID = "_self";

const emptyTable = {
	status: "empty",
	guests: 0,
	name: "",
	phone: "",
	note: "",
	extras: {
		pescetarianQuantity: 0,
		vegetarianQuantity: 0,
		childrenQuantity: 0,
		tilvalg1Quantity: 0,
		tilvalg2Quantity: 0,
		tilvalg3Quantity: 0,
		wineQuantity: 0,
		pescetarianWineQuantity: 0,
		welcomeDrinkQuantity: 0,
		drinks: {},
	},
	seatedAt: null,
	readySince: null,
	completedAt: null,
};

/* ----------------------------------------------------------------------------
						   APPENS TILSTAND
						---------------------------------------------------------------------------- */
let kitchenOrders = {};
let barOrders = {};
let runnerOrders = {};
let barPickerSnapshot = null;
let isFlushingDrinkOrders = false;
let activeTableId = null;
let activeTableSlotKey = null;
let activeView = "tables";
let selectedSlotKey = "";
let hasAutoSelectedSlot = false;
let runnerFilter = "all"; // "all" | "food" | "drinks"

let drinkCategories = DEFAULT_DRINK_CATEGORIES.map((category) => ({ ...category }));
let drinkCatalog = {};
let expandedDrinkCategory = null;

let currentRoomGroups = [];
const collapsedRooms = new Set();

let reservationsSlotFilter = null;

let roomReservations = {};
let activeSettingsTab = "borde";
let editingRoomReservationId = null;

/* ----------------------------------------------------------------------------
						   DOM-REFERENCER
						---------------------------------------------------------------------------- */

const connectionDot = document.querySelector("#connectionDot");
const connectionLabel = document.querySelector("#connectionLabel");
const tableCount = document.querySelector("#tableCount");
const timeSlotTabs = document.querySelector("#timeSlotTabs");
const statusLegend = document.querySelector("#statusLegend");
const welcomeDrinkTotal = document.querySelector("#welcomeDrinkTotal");
const tablesGrid = document.querySelector("#tablesGrid");
const roomHotbar = document.querySelector("#roomHotbar");
const hotbarButtons = document.querySelector("#roomHotbarButtons");

const kitchenView = document.querySelector("#kitchenView");
const kitchenToggle = document.querySelector("#kitchenToggle");
const kitchenOrdersElement = document.querySelector("#kitchenOrders");
const kitchenCount = document.querySelector("#kitchenCount");
const kitchenSummary = document.querySelector("#kitchenSummary");
const emptyKitchen = document.querySelector("#emptyKitchen");
const starterMissing = document.querySelector("#starterMissing");
const mainMissingClassic = document.querySelector("#mainMissingClassic");
const mainMissingPescetarian = document.querySelector("#mainMissingPescetarian");
const mainMissingVegetarian = document.querySelector("#mainMissingVegetarian");
const mainMissingChildren = document.querySelector("#mainMissingChildren");
const mainMissingPescetarianWrap = document.querySelector("#mainMissingPescetarianWrap");
const mainMissingVegetarianWrap = document.querySelector("#mainMissingVegetarianWrap");
const mainMissingChildrenWrap = document.querySelector("#mainMissingChildrenWrap");
const mainMissingTilvalg1 = document.querySelector("#mainMissingTilvalg1");
const mainMissingTilvalg2 = document.querySelector("#mainMissingTilvalg2");
const mainMissingTilvalg3 = document.querySelector("#mainMissingTilvalg3");
const mainMissingTilvalg1Wrap = document.querySelector("#mainMissingTilvalg1Wrap");
const mainMissingTilvalg2Wrap = document.querySelector("#mainMissingTilvalg2Wrap");
const mainMissingTilvalg3Wrap = document.querySelector("#mainMissingTilvalg3Wrap");
const kitchenTilvalgSummary = document.querySelector("#kitchenTilvalgSummary");
const dessertMissing = document.querySelector("#dessertMissing");
const dayTotalPax = document.querySelector("#dayTotalPax");
const menuPaxWarning = document.querySelector("#menuPaxWarning");

const barView = document.querySelector("#barView");
const barToggle = document.querySelector("#barToggle");
const barOrdersElement = document.querySelector("#barOrders");
const barCount = document.querySelector("#barCount");
const emptyBar = document.querySelector("#emptyBar");
const barSummary = document.querySelector("#barSummary");
const barInfo = document.querySelector("#barInfo");

const runnerView = document.querySelector("#runnerView");
const runnerToggle = document.querySelector("#runnerToggle");
const runnerOrdersElement = document.querySelector("#runnerOrders");
const runnerCount = document.querySelector("#runnerCount");
const emptyRunner = document.querySelector("#emptyRunner");

const modal = document.querySelector("#tableModal");
const modalTitle = document.querySelector("#modalTitle");
const editTableNumberBtn = document.querySelector("#editTableNumber");
const tableNumberInput = document.querySelector("#tableNumberInput");
const tableRoomInput = document.querySelector("#tableRoomInput");
const modalStatus = document.querySelector("#modalStatus");
const statusHint = document.querySelector("#statusHint");
const bookingInfo = document.querySelector("#bookingInfo");
const bookingEditForm = document.querySelector("#bookingEditForm");
const bookingEditActions = document.querySelector("#bookingEditActions");
const bookingEditMessage = document.querySelector("#bookingEditMessage");
const editBookingToggle = document.querySelector("#editBookingToggle");
const drinksSummary = document.querySelector("#drinksSummary");
const drinksPickerModal = document.querySelector("#drinksPickerModal");
const drinksPickerBody = document.querySelector("#drinksPickerBody");
const drinksPickerMessage = document.querySelector("#drinksPickerMessage");
const closeDrinksPickerButtons = document.querySelectorAll("#closeDrinksPicker, #closeDrinksPickerBottom");
const drinkCatalogModal = document.querySelector("#drinkCatalogModal");
const drinkCatalogSections = document.querySelector("#drinkCatalogSections");
const reservationsToggle = document.querySelector("#reservationsToggle");
const reservationsModal = document.querySelector("#reservationsModal");
const reservationsSearch = document.querySelector("#reservationsSearch");
const reservationsMessage = document.querySelector("#reservationsMessage");
const reservationsList = document.querySelector("#reservationsList");
const reservationsSlotFilterBar = document.querySelector("#reservationsSlotFilter");
const tableNote = document.querySelector("#tableNote");
const saveNoteButton = document.querySelector("#saveNote");
const saveMessage = document.querySelector("#saveMessage");
const deleteWalkInBtn = document.querySelector("#deleteWalkInBtn");

const settingsModal = document.querySelector("#settingsModal");
const settingsMessage = document.querySelector("#settingsMessage");
const settingsTabs = document.querySelector("#settingsTabs");
const settingsRows = document.querySelector("#roomSettingsRows");
const settingsTableRows = document.querySelector("#settingsTableRows");
const tablePaxSummary = document.querySelector("#tablePaxSummary");
const settingsTabBorde = document.querySelector("#settingsTabBorde");
const settingsTabTider = document.querySelector("#settingsTabTider");
const settingsTabPax = document.querySelector("#settingsTabPax");
const settingsTabDrikkekort = document.querySelector("#settingsTabDrikkekort");
const settingsTabSelskaber = document.querySelector("#settingsTabSelskaber");
const settingsTabMenu = document.querySelector("#settingsTabMenu");
const settingsMenuFeatures = document.querySelector("#settingsMenuFeatures");
const settingsRoomReservationsList = document.querySelector("#settingsRoomReservationsList");

const roomReservationModal = document.querySelector("#roomReservationModal");
const roomReservationTitle = document.querySelector("#roomReservationTitle");
const roomReservationRoom = document.querySelector("#roomReservationRoom");
const roomReservationDate = document.querySelector("#roomReservationDate");
const roomReservationStartHour = document.querySelector("#roomReservationStartHour");
const roomReservationStartMinute = document.querySelector("#roomReservationStartMinute");
const roomReservationEndHour = document.querySelector("#roomReservationEndHour");
const roomReservationEndMinute = document.querySelector("#roomReservationEndMinute");
const roomReservationTitleInput = document.querySelector("#roomReservationTitleInput");
const roomReservationGuests = document.querySelector("#roomReservationGuests");
const roomReservationNote = document.querySelector("#roomReservationNote");
const roomReservationMessage = document.querySelector("#roomReservationMessage");
const deleteRoomReservationBtn = document.querySelector("#deleteRoomReservation");
const todayReservationsBadge = document.querySelector("#todayReservationsBadge");
const todayReservationsCount = document.querySelector("#todayReservationsCount");

const importModal = document.querySelector("#importModal");
const importJson = document.querySelector("#importJson");
const importMessage = document.querySelector("#importMessage");

const guideModal = document.querySelector("#guideModal");
const guideTabs = document.querySelector("#guideTabs");
const guideBody = document.querySelector("#guideBody");

const walkInModal = document.querySelector("#walkInModal");
const walkInSlot = document.querySelector("#walkInSlot");
const walkInTable = document.querySelector("#walkInTable");
const walkInNewTableNumber = document.querySelector("#walkInNewTableNumber");
const walkInRoom = document.querySelector("#walkInRoom");
const walkInPax = document.querySelector("#walkInPax");
const walkInPescetar = document.querySelector("#walkInPescetar");
const walkInVegetarian = document.querySelector("#walkInVegetarian");
const walkInChildren = document.querySelector("#walkInChildren");
const walkInTilvalg1 = document.querySelector("#walkInTilvalg1");
const walkInTilvalg2 = document.querySelector("#walkInTilvalg2");
const walkInTilvalg3 = document.querySelector("#walkInTilvalg3");
const walkInWelcomeDrink = document.querySelector("#walkInWelcomeDrink");
const walkInWine = document.querySelector("#walkInWine");
const walkInPescWine = document.querySelector("#walkInPescWine");
const walkInName = document.querySelector("#walkInName");
const walkInNote = document.querySelector("#walkInNote");
const walkInMessage = document.querySelector("#walkInMessage");

/* ----------------------------------------------------------------------------
						   HJÆLPEFUNKTIONER
						---------------------------------------------------------------------------- */

function escapeHtml(value) {
	return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character]);
}

function toQuantity(value) {
	return Math.max(0, Number(value) || 0);
}

function todayIsoDate() {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function formatDanishDate(isoDate) {
	const [year, month, day] = String(isoDate).split("-");
	return day && month && year ? `${day}.${month}.${year}` : String(isoDate);
}

function timeToMinutes(time) {
	const [hours, minutes] = String(time).split(":").map(Number);
	return (hours || 0) * 60 + (minutes || 0);
}

function getDrinks(table) {
	return (table.extras && table.extras.drinks) || {};
}
function getDrinksTotal(table) {
	const drinks = getDrinks(table);
	return Object.values(drinks).reduce((sum, items) => sum + Object.values(items || {}).reduce((itemSum, count) => itemSum + toQuantity(count), 0), 0);
}
function getDrinkEntries(table) {
	const drinks = getDrinks(table);
	const entries = [];
	drinkCategories.forEach((category) => {
		Object.entries(drinks[category.id] || {}).forEach(([itemId, count]) => {
			const quantity = toQuantity(count);
			if (quantity <= 0) return;
			const name =
				itemId === SELF_ITEM_ID
					? category.name
					: (drinkCatalog[category.id] || []).find((candidate) => candidate.id === itemId)?.name || "Fjernet vare";
			entries.push({ categoryId: category.id, categoryLabel: category.name, itemId, name, quantity });
		});
	});
	return entries;
}
function getCategoryTotal(table, categoryId) {
	return Object.values(getDrinks(table)[categoryId] || {}).reduce((sum, count) => sum + toQuantity(count), 0);
}
function generateCatalogItemId() {
	return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function getActiveTable() {
	const slot = activeTableSlotKey || selectedSlotKey;
	return (tables[slot] && tables[slot][activeTableId]) || emptyTable;
}

function getRoomName(tableId) {
	return tableRooms[String(tableId)] || "";
}

function getDisplayNumber(tableId) {
	const num = tableNumbers[String(tableId)];
	return num && String(num).length ? String(num) : "Intet bordnr.";
}

function formatTableLabel(tableId) {
	const display = getDisplayNumber(tableId);
	return display === "Intet bordnr." ? display : `Bord ${display}`;
}

/* ----------------------------------------------------------------------------
						   RESERVATIONSLISTE
						---------------------------------------------------------------------------- */

function getAllReservations({ slotFilter = null } = {}) {
	const allowedSlots = slotFilter ? getSlotsForView(slotFilter) : null;
	const entries = [];
	timeSlots.forEach((slot) => {
		const key = slotKey(slot);
		if (allowedSlots && !allowedSlots.includes(key)) return;
		Object.entries(tables[key] || {}).forEach(([tableId, table]) => {
			if (!table || !table.name) return;
			entries.push({
				slot: key,
				slotLabel: slot,
				tableId,
				displayNumber: getDisplayNumber(tableId),
				roomName: getRoomName(tableId),
				name: table.name,
				guests: table.guests,
				status: table.status || "empty",
				completedAt: table.completedAt || null,
			});
		});
	});
	entries.sort((a, b) => a.name.localeCompare(b.name, "da"));
	return entries;
}

function openReservations() {
	reservationsSearch.value = "";
	reservationsMessage.textContent = "";
	reservationsSlotFilter = selectedSlotKey;
	renderReservationsSlotFilter();
	renderReservationsList();
	reservationsModal.classList.remove("hidden");
	reservationsModal.classList.add("flex");
}
function closeReservations() {
	reservationsModal.classList.add("hidden");
	reservationsModal.classList.remove("flex");
}

function renderReservationsSlotFilter() {
	const buttons = [{ key: "", label: "Alle hold" }, ...viewGroups.map((group) => ({ key: group.key, label: getViewLabel(group.key) }))];
	reservationsSlotFilterBar.innerHTML = buttons
		.map(({ key, label }) => {
			const isActive = (reservationsSlotFilter || "") === key;
			return `<button type="button" data-slot-filter="${key}" class="rounded-lg px-3 py-1.5 text-xs font-bold transition ${
				isActive ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
			}">${label}</button>`;
		})
		.join("");
	reservationsSlotFilterBar.querySelectorAll("[data-slot-filter]").forEach((button) =>
		button.addEventListener("click", () => {
			reservationsSlotFilter = button.dataset.slotFilter || null;
			renderReservationsSlotFilter();
			renderReservationsList();
		}),
	);
}

function renderReservationsList() {
	const query = reservationsSearch.value.trim().toLowerCase();
	const isSearching = query.length > 0;
	const effectiveFilter = isSearching ? null : reservationsSlotFilter;

	const entries = getAllReservations({ slotFilter: effectiveFilter }).filter((entry) => !query || entry.name.toLowerCase().includes(query));
	const activeEntries = entries.filter((entry) => !entry.completedAt);
	const finishedEntries = entries.filter((entry) => entry.completedAt);

	if (!activeEntries.length && !finishedEntries.length) {
		reservationsList.innerHTML = `<p class="py-6 text-center text-sm text-slate-400">${
			query ? "Ingen reservationer matcher søgningen." : "Ingen reservationer importeret endnu for dette hold."
		}</p>`;
		return;
	}

	let html = "";
	if (activeEntries.length) {
		html += activeEntries.map((entry) => renderReservationRow(entry)).join("");
	} else {
		html += `<p class="py-3 text-center text-xs text-slate-400">Ingen aktive reservationer.</p>`;
	}

	if (finishedEntries.length) {
		html += `<div class="mt-3 border-t border-slate-200 pt-3">
						<p class="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">Afsluttede borde (${finishedEntries.length})</p>
						<div class="space-y-1.5">${finishedEntries.map((entry) => renderReservationRow(entry, true)).join("")}</div>
					</div>`;
	}

	reservationsList.innerHTML = html;
	reservationsList
		.querySelectorAll("[data-mark-arrived]")
		.forEach((button) => button.addEventListener("click", () => markReservationArrived(button.dataset.markArrived)));
	reservationsList
		.querySelectorAll("[data-open-table]")
		.forEach((button) => button.addEventListener("click", () => openReservationTable(button.dataset.openTable)));
	reservationsList
		.querySelectorAll("[data-reopen-reservation]")
		.forEach((button) => button.addEventListener("click", () => reopenReservation(button.dataset.reopenReservation)));
}

function renderReservationRow(entry, isFinished = false) {
	const status = statuses[entry.status] || statuses.empty;
	let action;
	if (isFinished) {
		action = `<button type="button" data-reopen-reservation="${entry.slot}:${entry.tableId}" class="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50">Genåbn</button>`;
	} else if (entry.status === "empty") {
		action = `<button type="button" data-mark-arrived="${entry.slot}:${entry.tableId}" class="shrink-0 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700">Ankommet</button>`;
	} else {
		action = `<span class="shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${status.badge}">${status.label}</span>`;
	}
	return /*html*/ `<div class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 ${
		isFinished ? "bg-slate-50 opacity-75" : ""
	}">
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-bold text-slate-800">${escapeHtml(entry.name)}</p>
						<p class="truncate text-xs text-slate-500">${escapeHtml(entry.slotLabel)} · ${escapeHtml(entry.roomName || "Intet lokale")} · ${escapeHtml(entry.displayNumber === "Intet bordnr." ? entry.displayNumber : `Bord ${entry.displayNumber}`)} · ${toQuantity(entry.guests)} pax</p>
					</div>
					<div class="flex shrink-0 items-center gap-1.5">
						${action}
						<button type="button" data-open-table="${entry.slot}:${entry.tableId}" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-sm transition hover:bg-slate-50" aria-label="Åbn bord ${escapeHtml(String(entry.displayNumber))}" title="Åbn bord">🧾</button>
					</div>
				</div>`;
}

async function reopenReservation(key) {
	const [slot, tableId] = key.split(":");
	const table = tables[slot] && tables[slot][tableId];
	if (!table) return;
	tables[slot] = { ...tables[slot], [tableId]: { ...table, completedAt: null } };
	if (window.database) await update(ref(window.database), { [`tables/${slot}/${tableId}/completedAt`]: null });
	if (getSlotsForView(selectedSlotKey).includes(slot)) renderTables();
	renderTimeSlotTabs();
	renderReservationsList();
}

async function markReservationArrived(key) {
	const [slot, tableId] = key.split(":");
	const table = (tables[slot] && tables[slot][tableId]) || emptyTable;
	if (toQuantity(table.guests) < 1) {
		reservationsMessage.textContent = "Bordet har 0 gæster registreret – ret antallet i bookingen først.";
		return;
	}
	reservationsMessage.textContent = "";
	await applyTableStatus(tableId, "arrived", { guests: table.guests, note: table.note, extras: table.extras }, slot);
	renderReservationsList();
}

function openReservationTable(key) {
	const [slot, tableId] = key.split(":");
	closeReservations();
	if (activeView !== "tables") setView("tables");
	const targetView = slot;
	if (targetView !== selectedSlotKey) {
		selectedSlotKey = targetView;
		renderTimeSlotTabs();
		renderSettingsMenuFeatures();
		renderTables();
	}
	openModal(tableId, slot);
}

function compareByDisplayNumber(a, b) {
	const displayA = getDisplayNumber(a);
	const displayB = getDisplayNumber(b);
	const numericA = Number(displayA);
	const numericB = Number(displayB);
	if (!Number.isNaN(numericA) && !Number.isNaN(numericB)) return numericA - numericB;
	return String(displayA).localeCompare(String(displayB), "da");
}

function getCourseKey(course) {
	const normalizedCourse = String(course).toLowerCase();
	if (normalizedCourse.startsWith("forret") || normalizedCourse.startsWith("starter")) return "starter";
	if (normalizedCourse.startsWith("hovedret")) return "main";
	if (normalizedCourse.startsWith("drikkevare") || normalizedCourse.startsWith("drink")) return "drink";
	return "dessert";
}

function minutesSince(timestamp) {
	if (!timestamp) return 0;
	return Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
}

function secondsSince(timestamp) {
	if (!timestamp) return 0;
	return Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
}

function formatDuration(minutes) {
	if (minutes < 60) return `${minutes} min`;
	return `${Math.floor(minutes / 60)}t ${minutes % 60}m`;
}

function formatDurationWithSeconds(seconds) {
	const minutes = Math.floor(seconds / 60);
	const remainingSeconds = seconds % 60;
	if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
	const hours = Math.floor(minutes / 60);
	const remainingMinutes = minutes % 60;
	return `${hours}t ${remainingMinutes}m ${remainingSeconds}s`;
}

function getMainMenuType(course) {
	const normalizedCourse = String(course).toLowerCase();
	if (normalizedCourse.includes("pescetar")) return "pescetarian";
	if (normalizedCourse.includes("vegetar")) return "vegetarian";
	if (normalizedCourse.includes("børnemenu")) return "children";
	return "classic";
}

function getMainOrderQuantities(courseOrders) {
	return courseOrders.reduce(
		(totals, [, order]) => {
			totals[getMainMenuType(order.course)] += toQuantity(order.quantity);
			return totals;
		},
		{ classic: 0, pescetarian: 0, vegetarian: 0, children: 0 },
	);
}

function mainCourseDisplayName(course) {
	return String(course).replace(/ · (?:pescetarisk|vegetarisk|børnemenu)$/i, "");
}

function getNextStatus(currentStatus) {
	return currentStatus in nextStatusByStatus ? nextStatusByStatus[currentStatus] : "arrived";
}

function getConfirmMessage(status, currentStatus) {
	if (status === "empty") return "Er du sikker på, at bordet skal afsluttes? (regning skal være betalt)";
	if (status === currentStatus) {
		const course = courseByStatus[status]?.course;
		return course ? `${course} er allerede sendt til køkkenet. Vil du sende den igen?` : "Bordet står allerede i denne status. Vil du fortsætte?";
	}
	return "Dette følger ikke den normale rækkefølge. Er du sikker på, at du vil fortsætte?";
}

function getCurrentSlotKey() {
	const now = new Date();
	const nowMinutes = now.getHours() * 60 + now.getMinutes();
	let current = slotKey(timeSlots[0]);
	timeSlots.forEach((slot) => {
		const [hours, minutes] = String(slot).split(":").map(Number);
		if (hours * 60 + minutes <= nowMinutes) current = slotKey(slot);
	});
	return current;
}

function getCurrentViewGroupKey() {
	const now = new Date();
	const nowMinutes = now.getHours() * 60 + now.getMinutes();

	const intervalGroup = viewGroups.find((group) => {
		if (!group?.fromTime || !group?.toTime) return false;
		const fromMinutes = timeToMinutes(group.fromTime);
		const toMinutes = timeToMinutes(group.toTime);
		return fromMinutes <= toMinutes
			? nowMinutes >= fromMinutes && nowMinutes < toMinutes
			: nowMinutes >= fromMinutes || nowMinutes < toMinutes;
	});
	if (intervalGroup) return intervalGroup.key;

	const currentSlotKey = getCurrentSlotKey();
	return viewGroups.find((group) => getSlotsForView(group.key).includes(currentSlotKey))?.key || "";
}

function getSlotsForView(key) {
	const group = viewGroups.find((candidate) => candidate.key === key);
	if (group?.fromTime && group?.toTime) {
		const fromMinutes = timeToMinutes(group.fromTime);
		const toMinutes = timeToMinutes(group.toTime);
		return timeSlots
			.filter((slot) => {
				const minutes = timeToMinutes(slot);
				return minutes >= fromMinutes && minutes < toMinutes;
			})
			.map(slotKey);
	}
	if (group?.slots?.length) return group.slots.map(slotKey);
	return [];
}

function orderMatchesSelectedView(order, viewSlots = getSlotsForView(selectedSlotKey)) {
	const orderSlot = String(order.slot ?? "");
	return viewSlots.some((slot) => String(slot) === orderSlot) || orderSlot === selectedSlotKey;
}

function resolveOrderSlot(order) {
	const storedSlot = String(order.slot || "");
	if (timeSlots.some((slot) => slotKey(slot) === storedSlot) || tables[storedSlot]) return storedSlot;
	if (storedSlot === selectedSlotKey) {
		const viewSlots = getSlotsForView(selectedSlotKey);
		const tableId = String(order.tableId ?? "");
		return viewSlots.find((slot) => tables[slot]?.[tableId]) || viewSlots[0] || storedSlot;
	}
	return storedSlot || activeTableSlotKey || selectedSlotKey;
}

function orderMatchesTableInSlot(order, tableId, slot) {
	const orderSlot = String(order.slot ?? "");
	const sameSlot = orderSlot === String(slot) || (orderSlot === selectedSlotKey && getSlotsForView(selectedSlotKey).includes(slot));
	return sameSlot && String(order.tableId ?? "") === String(tableId ?? "");
}

function getViewLabel(key) {
	const group = viewGroups.find((candidate) => candidate.key === key);
	return group?.label || timeSlots.find((slot) => slotKey(slot) === key) || key;
}

function getSlotLabel(slotKeyValue) {
	return timeSlots.find((slot) => slotKey(slot) === slotKeyValue) || slotKeyValue;
}

function slotHasPendingOrders(key) {
	return Object.values(kitchenOrders).some((order) => order.status === "pending" && order.slot === key);
}
function slotHasPendingRunnerOrders(key) {
	return Object.values(runnerOrders).some((order) => order.slot === key);
}
function slotHasPendingBarOrders(key) {
	return Object.values(barOrders).some((order) => order.slot === key);
}

/* ----------------------------------------------------------------------------
						   HOLD + LOKALER
						---------------------------------------------------------------------------- */

function renderTimeSlotTabs() {
	const currentViewKey = getCurrentViewGroupKey();

	timeSlotTabs.innerHTML = viewGroups
		.map((group) => {
			const key = group.key;
			const slots = getSlotsForView(key);
			const count = slots.reduce((sum, slotK) => sum + Object.keys(tables[slotK] || {}).length, 0);
			const isActive = key === selectedSlotKey;
			const isCurrent = key === currentViewKey;
			const needsAttention = !isActive && slots.some((s) => slotHasPendingOrders(s) || slotHasPendingRunnerOrders(s) || slotHasPendingBarOrders(s));

			const colorClasses = isActive
				? "bg-slate-900 text-white hover:bg-slate-700 active:bg-slate-950"
				: "bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100";
			const ringClasses = isCurrent ? "ring-2 ring-offset-1 ring-emerald-500" : isActive ? "" : "ring-1 ring-slate-200";
			const nowBadge = isCurrent
				? `<span class="rounded-full ml-1 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
						isActive
							? "bg-emerald-400 text-emerald-950 group-hover:bg-emerald-300 group-active:bg-emerald-200"
							: "bg-emerald-100 text-emerald-700 group-hover:bg-emerald-100 group-active:bg-emerald-200"
					}">Nu</span>`
				: "";

			return `<button data-slot="${escapeHtml(key)}" class="group flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-sm font-bold transition ${colorClasses} ${ringClasses} ${needsAttention ? "time-slot-tab-alert" : ""}"><span>${escapeHtml(getViewLabel(key))}${nowBadge}${count ? ` · ${count} borde` : ""}</span></button>`;
		})
		.join("");
	timeSlotTabs.querySelectorAll("[data-slot]").forEach((button) =>
		button.addEventListener("click", () => {
			if (button.dataset.slot === selectedSlotKey) return;
			selectedSlotKey = button.dataset.slot;
			collapsedRooms.clear();
			renderTimeSlotTabs();
			renderTables();
			renderTablePaxSummary();
			if (activeView === "kitchen") renderKitchen();
			if (activeView === "bar") renderBar();
			if (activeView === "runner") renderRunner();
		}),
	);
}

function selectedSlotLabel() {
	const matchingSlots = getSlotsForView(selectedSlotKey);
	if (matchingSlots.length) return getSlotLabel(matchingSlots[0]);
	const group = viewGroups.find((candidate) => candidate.key === selectedSlotKey);
	if (group?.slots?.length) {
		return timeSlots.find((slot) => slotKey(slot) === slotKey(group.slots[0])) || String(group.slots[0]);
	}
	return timeSlots[0] || "";
}

function computeRoomGroups() {
	const slots = getSlotsForView(selectedSlotKey);
	const entries = [];
	slots.forEach((slotK) => {
		Object.keys(tables[slotK] || {}).forEach((tableId) => entries.push({ slotKey: slotK, tableId }));
	});

	const grouped = new Map();
	const addRoom = (roomName) => {
		if (grouped.has(roomName)) return grouped.get(roomName);
		const configuredRoom = settingsRooms.find((room) => room.name === roomName);
		const group = {
			id: `room_${roomName.toLowerCase().replace(/\s+/g, "_")}`,
			name: roomName,
			accent: configuredRoom?.accent || "text-slate-700",
			line: configuredRoom?.line || "bg-slate-500",
			nav: configuredRoom?.nav || "bg-slate-200 text-slate-700",
			entries: [],
		};
		grouped.set(roomName, group);
		return group;
	};
	entries.forEach((entry) => addRoom(tableRooms[String(entry.tableId)] || "Ikke tildelt").entries.push(entry));
	const slotLabel = selectedSlotLabel();
	settingsRooms.forEach((room) => {
		if (hasReservationForRoomAndSlot(room.name, slotLabel)) addRoom(room.name);
	});
	Object.values(roomReservations).forEach((reservation) => {
		if (!reservation) return;
		const roomName = reservation.roomName ?? reservation.roomId ?? "";
		if (roomName && hasReservationForRoomAndSlot(roomName, slotLabel)) addRoom(roomName);
	});

	const roomOrder = new Map(settingsRooms.map((room, index) => [room.name, index]));
	return Array.from(grouped.values()).sort((a, b) => {
		if (a.name === b.name) return 0;
		if (a.name === "Ikke tildelt") return 1;
		if (b.name === "Ikke tildelt") return -1;
		const orderA = roomOrder.get(a.name);
		const orderB = roomOrder.get(b.name);
		if (orderA !== undefined || orderB !== undefined) return (orderA ?? Infinity) - (orderB ?? Infinity);
		return a.name.localeCompare(b.name, "da-DK");
	});
}

function renderRoomHotbar() {
	hotbarButtons.innerHTML = currentRoomGroups
		.map(
			(room) =>
				`<button data-room-target="${escapeHtml(room.id)}" class="room-nav-button rounded-xl px-4 py-2.5 text-sm font-bold transition ${room.nav || "bg-white text-slate-700 ring-1 ring-slate-200"}">${escapeHtml(room.name)}</button>`,
		)
		.join("");
	hotbarButtons.querySelectorAll("[data-room-target]").forEach((button) =>
		button.addEventListener("click", () => {
			const selectedRoom = button.dataset.roomTarget;
			updateRoomHotbar(selectedRoom);
			if (window.matchMedia("(max-width: 639px)").matches) {
				currentRoomGroups.forEach((room) => (room.id === selectedRoom ? collapsedRooms.delete(room.id) : collapsedRooms.add(room.id)));
				renderTables();
			}
			document.getElementById(`room-${selectedRoom}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
		}),
	);
}

function updateRoomHotbar(activeRoomId) {
	document.querySelectorAll("[data-room-target]").forEach((button) => {
		const isActive = button.dataset.roomTarget === activeRoomId;
		const room = currentRoomGroups.find((candidate) => candidate.id === button.dataset.roomTarget);
		button.className = `room-nav-button rounded-xl px-4 py-2.5 text-sm font-bold transition ${isActive ? "bg-slate-900 text-white hover:bg-slate-700" : `${room?.nav || "bg-white text-slate-700 ring-1 ring-slate-200"} hover:brightness-95`}`;
	});
}

/* ----------------------------------------------------------------------------
						   OPSÆTNINGS-MODAL
						---------------------------------------------------------------------------- */

function openSettings() {
	renderSettings();
	renderSettingsTabs();
	settingsMessage.textContent = "";
	settingsModal.classList.remove("hidden");
	settingsModal.classList.add("flex");
}

function closeSettings() {
	settingsModal.classList.add("hidden");
	settingsModal.classList.remove("flex");
}

function getAllKnownTableIds() {
	const ids = new Set([...Object.keys(tableNumbers), ...Object.keys(tableRooms)]);
	Object.values(tables).forEach((slotTables) => Object.keys(slotTables || {}).forEach((id) => ids.add(String(id))));
	return Array.from(ids).sort(compareByDisplayNumber);
}

function getTableSlotHints(tableId) {
	return Object.entries(tables)
		.map(([slot, slotTables]) => {
			const table = slotTables?.[tableId];
			return table ? { slot: getSlotLabel(slot), pax: toQuantity(table.guests) } : null;
		})
		.filter(Boolean);
}

function getTablePaxHint(tableId) {
	return Math.max(0, ...getTableSlotHints(tableId).map((hint) => hint.pax));
}

async function persistTableConfiguration(tableId) {
	if (!window.database) return;
	await update(ref(window.database), {
		[`settings/tableNumbers/${tableId}`]: tableNumbers[tableId] || null,
		[`settings/tableRooms/${tableId}`]: tableRooms[tableId] || null,
	});
}

function renderSettingsTableRows() {
	const ids = getAllKnownTableIds();
	if (!ids.length) {
		settingsTableRows.innerHTML = `<p class="text-sm text-slate-400">Ingen borde importeret endnu.</p>`;
		return;
	}

	settingsTableRows.innerHTML = ids
		.map((tableId) => {
			const hints = getTableSlotHints(tableId)
				.map(
					({ slot, pax }) =>
						`<span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">${escapeHtml(slot)} · ${pax}p</span>`,
				)
				.join("");
			const options = Array.from(new Set([...settingsRooms.map((room) => room.name), ...Object.values(tableRooms)].filter(Boolean)));
			return `<div class="rounded-lg border border-slate-200 px-2 py-1.5">
			<div class="flex items-center gap-1.5">
				<input data-table-number="${escapeHtml(tableId)}" type="text" value="${escapeHtml(tableNumbers[tableId] || "")}" placeholder="${escapeHtml(tableId)}" aria-label="Bordnummer for ${escapeHtml(tableId)}" class="w-20 min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs outline-none focus:border-rose-500" />
				<select data-table-room="${escapeHtml(tableId)}" aria-label="Lokale for bord ${escapeHtml(tableId)}" class="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs">
					<option value="">Ikke tildelt</option>
					${options.map((name) => `<option value="${escapeHtml(name)}" ${tableRooms[tableId] === name ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
				</select>
				<button type="button" data-delete-table="${escapeHtml(tableId)}" class="rounded px-1.5 py-0.5 text-sm font-bold text-rose-600 hover:bg-rose-50" aria-label="Slet bord ${escapeHtml(tableId)}">×</button>
			</div>
			${hints ? `<div class="mt-1 flex flex-wrap gap-1">${hints}</div>` : ""}
		</div>`;
		})
		.join("");

	settingsTableRows.querySelectorAll("[data-table-number]").forEach((input) => {
		input.addEventListener("change", async () => {
			const id = input.dataset.tableNumber;
			const value = input.value.trim();
			if (value) tableNumbers[id] = value;
			else delete tableNumbers[id];
			try {
				await persistTableConfiguration(id);
				renderSettingsTableRows();
				renderTablePaxSummary();
				renderTables();
				renderKitchen();
				renderBar();
				renderRunner();
				if (!settingsModal.classList.contains("hidden")) renderSettings();
				settingsMessage.textContent = "Bordnummer gemt";
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke gemme bordnummeret.";
			}
		});
	});
	settingsTableRows.querySelectorAll("[data-table-room]").forEach((select) => {
		select.addEventListener("change", async () => {
			const id = select.dataset.tableRoom;
			if (select.value) tableRooms[id] = select.value;
			else delete tableRooms[id];
			try {
				await persistTableConfiguration(id);
				renderSettingsTableRows();
				renderTables();
				settingsMessage.textContent = "Bordets lokale gemt";
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke gemme bordets lokale.";
			}
		});
	});
	settingsTableRows.querySelectorAll("[data-delete-table]").forEach((button) => {
		button.addEventListener("click", async () => {
			const id = button.dataset.deleteTable;
			if (!confirm(`Slet bord ${getDisplayNumber(id)} fra alle tider og bordopsætningen?`)) return;
			const changes = {
				[`settings/tableNumbers/${id}`]: null,
				[`settings/tableRooms/${id}`]: null,
			};
			Object.keys(tables).forEach((slot) => {
				if (tables[slot]?.[id]) {
					delete tables[slot][id];
					changes[`tables/${slot}/${id}`] = null;
				}
			});
			[kitchenOrders, barOrders, runnerOrders].forEach((orders, queueIndex) => {
				const queueName = ["kitchenOrders", "barOrders", "runnerOrders"][queueIndex];
				Object.entries(orders).forEach(([orderId, order]) => {
					if (String(order.tableId) === String(id)) {
						delete orders[orderId];
						changes[`${queueName}/${orderId}`] = null;
					}
				});
			});
			delete tableNumbers[id];
			delete tableRooms[id];
			try {
				if (window.database) await update(ref(window.database), changes);
				renderSettingsTableRows();
				renderTablePaxSummary();
				renderTables();
				renderKitchen();
				renderBar();
				renderRunner();
				settingsMessage.textContent = "Bord slettet";
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke slette bordet.";
			}
		});
	});
}

function renderTablePaxSummary() {
	tablePaxSummary.innerHTML =
		timeSlots
			.map((slot) => {
				const paxCounts = {};
				Object.values(tables[slotKey(slot)] || {}).forEach((table) => {
					const pax = toQuantity(table?.guests);
					if (pax > 0) paxCounts[pax] = (paxCounts[pax] || 0) + 1;
				});
				const summary =
					Object.keys(paxCounts)
						.map(Number)
						.sort((a, b) => a - b)
						.map(
							(pax) =>
								`<span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">${pax} pax: ${paxCounts[pax]} borde</span>`,
						)
						.join("") || `<span class="text-xs italic text-slate-400">Ingen bookinger</span>`;
				return `<div><p class="mb-1.5 text-xs font-bold text-slate-700">${escapeHtml(slot)}</p><div class="flex flex-wrap gap-1.5">${summary}</div></div>`;
			})
			.join("") || `<p class="text-sm text-slate-400">Ingen tider importeret endnu.</p>`;
}

async function persistSettingsRooms() {
	if (window.database) {
		const roomsToSave = settingsRooms.map(({ id, name, accent, line, nav }) => ({ id, name, accent, line, nav }));
		await update(ref(window.database), { "settings/rooms": roomsToSave });
	}
	renderTables();
	renderWalkInRoomOptions();
}

function readRoomSettingsInputs() {
	settingsRows.querySelectorAll("[data-room-name]").forEach((input) => {
		const index = Number(input.dataset.roomName);
		if (settingsRooms[index]) settingsRooms[index] = { ...settingsRooms[index], name: input.value.trim() };
	});
	settingsRows.querySelectorAll("[data-room-color]").forEach((select) => {
		const index = Number(select.dataset.roomColor);
		const color = roomColors[select.value];
		if (settingsRooms[index] && color) settingsRooms[index] = { ...settingsRooms[index], ...color };
	});
}

function renderSettingsRows() {
	if (!settingsRooms.length) {
		settingsRooms = Array.from(
			new Set(
				Object.values(tableRooms)
					.map((name) => String(name).trim())
					.filter(Boolean),
			),
		).map((name, index) => ({
			id: `room-${index + 1}`,
			name,
			...roomColors.slate,
		}));
	}

	settingsRows.innerHTML = settingsRooms
		.map((room, index) => {
			const selectedColor = Object.entries(roomColors).find(([, color]) => color.nav === room.nav)?.[0] || "slate";
			return `<div class="flex items-center gap-1">
			<button type="button" data-move-room="${index}:up" ${index === 0 ? "disabled" : ""} class="rounded bg-slate-100 px-1.5 text-xs disabled:opacity-30" aria-label="Flyt lokale op">▲</button>
			<button type="button" data-move-room="${index}:down" ${index === settingsRooms.length - 1 ? "disabled" : ""} class="rounded bg-slate-100 px-1.5 text-xs disabled:opacity-30" aria-label="Flyt lokale ned">▼</button>
			<input data-room-name="${index}" value="${escapeHtml(room.name)}" class="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-semibold" aria-label="Lokalnavn" />
			<select data-room-color="${index}" class="w-20 rounded-lg border border-slate-300 bg-white px-1 py-1.5 text-xs" aria-label="Lokale farve">
				${Object.entries(roomColors)
					.map(([key, color]) => `<option value="${key}" ${key === selectedColor ? "selected" : ""}>${color.label}</option>`)
					.join("")}
			</select>
			<button data-remove-room="${index}" class="rounded-lg p-1 text-base font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-700" aria-label="Fjern lokale">&times;</button>
		</div>`;
		})
		.join("");

	settingsRows.querySelectorAll("[data-room-name]").forEach((input) =>
		input.addEventListener("change", async () => {
			const index = Number(input.dataset.roomName);
			const oldName = settingsRooms[index]?.name || "";
			const newName = input.value.trim();
			if (!newName || oldName === newName) return;
			settingsRooms[index] = { ...settingsRooms[index], name: newName };
			const changes = { "settings/rooms": settingsRooms };
			Object.entries(tableRooms).forEach(([id, name]) => {
				if (name === oldName) {
					tableRooms[id] = newName;
					changes[`settings/tableRooms/${id}`] = newName;
				}
			});
			Object.entries(roomReservations).forEach(([id, reservation]) => {
				if (reservation.roomName === oldName) {
					roomReservations[id] = { ...reservation, roomName: newName };
					changes[`roomReservations/${id}/roomName`] = newName;
				}
			});
			try {
				if (window.database) await update(ref(window.database), changes);
				renderSettingsRows();
				renderSettingsTableRows();
				renderRoomReservationsList();
				renderTables();
				renderWalkInRoomOptions();
				settingsMessage.textContent = "Lokalnavn og tilknyttede reservationer opdateret";
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke omdøbe lokalet.";
			}
		}),
	);
	settingsRows.querySelectorAll("[data-room-color]").forEach((select) =>
		select.addEventListener("change", async () => {
			const index = Number(select.dataset.roomColor);
			settingsRooms[index] = { ...settingsRooms[index], ...roomColors[select.value] };
			try {
				await persistSettingsRooms();
				renderSettingsRows();
				settingsMessage.textContent = "Lokale-farve gemt";
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke gemme lokale-farven.";
			}
		}),
	);
	settingsRows.querySelectorAll("[data-move-room]").forEach((button) =>
		button.addEventListener("click", async () => {
			readRoomSettingsInputs();
			const [indexText, direction] = button.dataset.moveRoom.split(":");
			const index = Number(indexText);
			const target = index + (direction === "up" ? -1 : 1);
			if (target < 0 || target >= settingsRooms.length) return;
			[settingsRooms[index], settingsRooms[target]] = [settingsRooms[target], settingsRooms[index]];
			try {
				await persistSettingsRooms();
				renderSettingsRows();
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke ændre rækkefølgen.";
			}
		}),
	);
	settingsRows.querySelectorAll("[data-remove-room]").forEach((button) =>
		button.addEventListener("click", async () => {
			readRoomSettingsInputs();
			const index = Number(button.dataset.removeRoom);
			const room = settingsRooms[index];
			if (!room) return;
			const hasReservations = Object.values(roomReservations).some((reservation) => reservation.roomName === room.name);
			const warning = hasReservations
				? " Selskaber knyttet til lokalet beholder navnet, men vil ikke længere være knyttet til et eksisterende lokale."
				: "";
			if (!confirm(`Slet lokalet "${room.name}"? Bordene bliver ikke tildelt et lokale.${warning}`)) return;
			const changes = {};
			Object.entries(tableRooms).forEach(([id, name]) => {
				if (name === room.name) {
					delete tableRooms[id];
					changes[`settings/tableRooms/${id}`] = null;
				}
			});
			settingsRooms.splice(index, 1);
			changes["settings/rooms"] = settingsRooms;
			try {
				if (window.database) await update(ref(window.database), changes);
				renderSettingsRows();
				renderSettingsTableRows();
				renderTables();
				renderWalkInRoomOptions();
				settingsMessage.textContent = "Lokale slettet; tilknyttede borde er ikke tildelt";
			} catch (error) {
				console.error(error);
				settingsMessage.textContent = "Kunne ikke slette lokalet.";
			}
		}),
	);
}

function renderSettings() {
	renderSettingsRows();
	renderSettingsTableRows();
	renderTablePaxSummary();
	renderSettingsViewGroups();
}

function getViewGroupSlots(group, slots = timeSlots) {
	if (group?.fromTime && group?.toTime) {
		const fromMinutes = timeToMinutes(group.fromTime);
		const toMinutes = timeToMinutes(group.toTime);
		return slots
			.filter((slot) => {
				const minutes = timeToMinutes(slot);
				return minutes >= fromMinutes && minutes < toMinutes;
			})
			.map(slotKey);
	}
	return group?.slots?.length ? group.slots.map(slotKey) : [];
}

function getViewGroupEditorRange(group) {
	if (group?.fromTime && group?.toTime) return { fromTime: group.fromTime, toTime: group.toTime };
	if (group?.slots?.length === 1) {
		const slotIndex = timeSlots.findIndex((slot) => slotKey(slot) === slotKey(group.slots[0]));
		if (slotIndex >= 0) {
			return {
				fromTime: timeSlots[slotIndex],
				toTime: timeSlots[slotIndex + 1] || "23:59",
			};
		}
	}
	return { fromTime: "", toTime: "" };
}

function renderSettingsViewGroups() {
	const rows = document.querySelector("#settingsViewGroups");
	const warnings = document.querySelector("#settingsViewGroupWarnings");
	if (!rows || !warnings) return;

	rows.innerHTML =
		viewGroups
			.map((group, index) => {
				const coveredSlots = getViewGroupSlots(group);
				const editorRange = getViewGroupEditorRange(group);
				const preview = coveredSlots.length ? coveredSlots.map((slot) => escapeHtml(getSlotLabel(slot))).join(", ") : "ingen tidspunkter";
				return `<div class="rounded-lg border border-slate-200 p-2">
			<div class="flex items-center gap-1.5">
				<button type="button" data-move-view-group="${index}:up" ${index === 0 ? "disabled" : ""} class="rounded bg-slate-100 px-1.5 py-1 text-xs disabled:opacity-30" aria-label="Flyt fane op">▲</button>
				<button type="button" data-move-view-group="${index}:down" ${index === viewGroups.length - 1 ? "disabled" : ""} class="rounded bg-slate-100 px-1.5 py-1 text-xs disabled:opacity-30" aria-label="Flyt fane ned">▼</button>
				<input data-view-group-label="${index}" type="text" value="${escapeHtml(group.label || "")}" aria-label="Fanenavn" class="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-semibold" />
				<button type="button" data-delete-view-group="${index}" class="rounded px-1.5 py-0.5 text-base font-bold text-rose-600 hover:bg-rose-50" aria-label="Slet fane">&times;</button>
			</div>
			<div class="mt-2 grid grid-cols-2 gap-2">
				<label class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Fra
					<input data-view-group-from="${index}" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" value="${escapeHtml(editorRange.fromTime)}" aria-label="Starttid for ${escapeHtml(group.label || "fane")} (24-timers format)" class="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-normal text-slate-800" />
				</label>
				<label class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Til (eksklusiv)
					<input data-view-group-to="${index}" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" value="${escapeHtml(editorRange.toTime)}" aria-label="Sluttid for ${escapeHtml(group.label || "fane")} (24-timers format)" class="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-normal text-slate-800" />
				</label>
			</div>
			<p class="mt-1.5 text-[11px] text-slate-500">Dækker: ${preview}</p>
		</div>`;
			})
			.join("") || `<p class="text-sm text-slate-400">Ingen faner endnu. Tilføj et tidsinterval eller auto-opret fra tidspunkter.</p>`;

	const coverage = new Map(timeSlots.map((slot) => [slotKey(slot), []]));
	const emptyGroups = [];
	viewGroups.forEach((group) => {
		const coveredSlots = getViewGroupSlots(group);
		if (!coveredSlots.length) emptyGroups.push(group.label || "Uden navn");
		coveredSlots.forEach((slot) => {
			if (!coverage.has(slot)) coverage.set(slot, []);
			coverage.get(slot).push(group.label || "Uden navn");
		});
	});

	const uncovered = timeSlots.filter((slot) => !(coverage.get(slotKey(slot)) || []).length);
	const overlapping = Array.from(coverage.entries()).filter(([, labels]) => labels.length > 1);
	const messages = [];
	if (uncovered.length) messages.push(`Disse tidspunkter vises ikke på nogen fane: ${uncovered.map(escapeHtml).join(", ")}`);
	emptyGroups.forEach((label) => messages.push(`Fanen '${escapeHtml(label)}' dækker ingen tidspunkter`));
	if (overlapping.length) {
		messages.push(`${overlapping.map(([slot]) => escapeHtml(getSlotLabel(slot))).join(", ")} vises på flere faner (OK, men dobbelt-tjek)`);
	}
	warnings.innerHTML = messages.length ? messages.map((message) => `<p>${message}</p>`).join("") : "";
	warnings.classList.toggle("hidden", !messages.length);

	rows.querySelectorAll("[data-view-group-label], [data-view-group-from], [data-view-group-to]").forEach((input) => {
		input.addEventListener("change", () => {
			const index = Number(input.dataset.viewGroupLabel ?? input.dataset.viewGroupFrom ?? input.dataset.viewGroupTo);
			if (!viewGroups[index]) return;
			const field = input.hasAttribute("data-view-group-label") ? "label" : input.hasAttribute("data-view-group-from") ? "fromTime" : "toTime";
			const nextGroups = viewGroups.map((group, groupIndex) => {
				if (groupIndex !== index) return group;
				if (field === "label") return { ...group, label: input.value };
				const { slots, ...intervalGroup } = group;
				const range = getViewGroupEditorRange(group);
				const fromInput = rows.querySelector(`[data-view-group-from="${index}"]`);
				const toInput = rows.querySelector(`[data-view-group-to="${index}"]`);
				return {
					...intervalGroup,
					fromTime: fromInput ? fromInput.value : range.fromTime,
					toTime: toInput ? toInput.value : range.toTime,
				};
			});
			const editedGroup = nextGroups[index];
			if (field !== "label") {
				const validTime = (time) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
				if (!validTime(editedGroup.fromTime) || !validTime(editedGroup.toTime)) {
					settingsMessage.classList.remove("text-emerald-700");
					settingsMessage.classList.add("text-rose-700");
					settingsMessage.textContent = "Udfyld både Fra og Til som HH:MM i 24-timers format.";
					return;
				}
				if (timeToMinutes(editedGroup.fromTime) >= timeToMinutes(editedGroup.toTime)) {
					settingsMessage.classList.remove("text-emerald-700");
					settingsMessage.classList.add("text-rose-700");
					settingsMessage.textContent = "Fra-tiden skal være tidligere end Til-tiden.";
					return;
				}
			}
			void saveViewGroups(nextGroups);
		});
	});
	rows.querySelectorAll("[data-move-view-group]").forEach((button) => {
		button.addEventListener("click", () => {
			const [indexText, direction] = button.dataset.moveViewGroup.split(":");
			const index = Number(indexText);
			const target = index + (direction === "up" ? -1 : 1);
			if (target < 0 || target >= viewGroups.length) return;
			const nextGroups = [...viewGroups];
			[nextGroups[index], nextGroups[target]] = [nextGroups[target], nextGroups[index]];
			void saveViewGroups(nextGroups);
		});
	});
	rows.querySelectorAll("[data-delete-view-group]").forEach((button) => {
		button.addEventListener("click", () => {
			const index = Number(button.dataset.deleteViewGroup);
			const group = viewGroups[index];
			if (!group) return;
			const groupSlots = getViewGroupSlots(group);
			const otherSlots = new Set(viewGroups.filter((_, groupIndex) => groupIndex !== index).flatMap((other) => getViewGroupSlots(other)));
			const uncoveredByDelete = groupSlots.filter((slot) => !otherSlots.has(slot));
			const warnings = [];
			if (viewGroups.length === 1) warnings.push("Dette er den eneste fane.");
			if (uncoveredByDelete.length)
				warnings.push(`Disse tidspunkter bliver ikke længere vist på en fane: ${uncoveredByDelete.map(getSlotLabel).join(", ")}.`);
			if (!confirm(`Slet fanen "${group.label || "Uden navn"}"?${warnings.length ? ` ${warnings.join(" ")}` : ""}`)) return;
			void saveViewGroups(viewGroups.filter((_, groupIndex) => groupIndex !== index));
		});
	});
}

async function saveViewGroups(nextGroups) {
	const previousGroups = viewGroups;
	const previousSelectedSlotKey = selectedSlotKey;
	viewGroups = nextGroups;
	if (!viewGroups.some((group) => group.key === selectedSlotKey)) selectedSlotKey = viewGroups[0]?.key || "";

	const renderUpdatedViews = () => {
		renderTimeSlotTabs();
		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		renderSettingsViewGroups();
	};
	renderUpdatedViews();

	try {
		if (window.database) await update(ref(window.database), { "settings/viewGroups": nextGroups });
		hasSavedViewGroups = true;
		settingsMessage.classList.remove("text-rose-700");
		settingsMessage.classList.add("text-emerald-700");
		settingsMessage.textContent = "Gemt";
	} catch (error) {
		console.error("Kunne ikke gemme tidsfaner:", error);
		viewGroups = previousGroups;
		selectedSlotKey = previousSelectedSlotKey;
		renderUpdatedViews();
		settingsMessage.classList.remove("text-emerald-700");
		settingsMessage.classList.add("text-rose-700");
		settingsMessage.textContent = "Kunne ikke gemme tidsfanerne.";
	}
}

function addViewGroup() {
	const label = "Nyt hold";
	const nextGroups = [
		...viewGroups,
		{
			key: slotKey(`${label}${Date.now()}`),
			label,
			fromTime: "11:00",
			toTime: "17:00",
		},
	];
	void saveViewGroups(nextGroups);
}

function autoCreateViewGroups() {
	if (!confirm("Auto-opret faner fra alle importerede tidspunkter? De nuværende faner erstattes.")) return;
	void saveViewGroups(autoViewGroups(timeSlots));
}

function renderWalkInRoomOptions() {
	const names = Array.from(new Set([...settingsRooms.map((room) => room.name), ...Object.values(tableRooms)].filter(Boolean)));
	walkInRoom.innerHTML = `<option value="">Ikke tildelt</option>${names.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}`;
}

async function addSettingsRoom() {
	readRoomSettingsInputs();
	settingsRooms.push({ id: `room-${Date.now()}`, name: "Nyt lokale", ...roomColors.slate });
	try {
		await persistSettingsRooms();
		renderSettingsRows();
	} catch (error) {
		console.error(error);
		settingsMessage.textContent = "Kunne ikke tilføje lokalet.";
	}
}

/* ----------------------------------------------------------------------------
						   SELSKABER (LOKALERESERVATIONER)
---------------------------------------------------------------------------- */

function reservationOverlapsSlot(reservation, slotLabel) {
	if (!reservation || reservation.date !== todayIsoDate()) return false;
	const slotMinutes = timeToMinutes(slotLabel);
	return slotMinutes >= timeToMinutes(reservation.startTime) && slotMinutes <= timeToMinutes(reservation.endTime);
}

function getSelectedViewTimeRange() {
	const group = viewGroups.find((candidate) => candidate.key === selectedSlotKey);
	if (group?.fromTime && group?.toTime) {
		return { fromTime: group.fromTime, toTime: group.toTime };
	}
	const slotLabels = getSlotsForView(selectedSlotKey).map(getSlotLabel).filter(Boolean);
	if (!slotLabels.length) return null;
	const latestSlot = slotLabels.reduce((latest, slot) => (timeToMinutes(slot) > timeToMinutes(latest) ? slot : latest));
	const exclusiveEndMinutes = timeToMinutes(latestSlot) + 1;
	return {
		fromTime: slotLabels.reduce((earliest, slot) => (timeToMinutes(slot) < timeToMinutes(earliest) ? slot : earliest)),
		toTime: `${String(Math.floor(exclusiveEndMinutes / 60)).padStart(2, "0")}:${String(exclusiveEndMinutes % 60).padStart(2, "0")}`,
	};
}

function reservationOverlapsSelectedView(reservation) {
	const range = getSelectedViewTimeRange();
	if (!range) return reservationOverlapsSlot(reservation, selectedSlotLabel());
	return (
		reservation &&
		reservation.date === todayIsoDate() &&
		timeToMinutes(reservation.startTime) < timeToMinutes(range.toTime) &&
		timeToMinutes(reservation.endTime) >= timeToMinutes(range.fromTime)
	);
}

function getReservationForRoomAndSlot(roomName, slotLabel) {
	return (
		Object.values(roomReservations).find(
			(reservation) =>
				reservation &&
				(reservation.roomName ?? reservation.roomId ?? "") === roomName &&
				(slotLabel === selectedSlotLabel() ? reservationOverlapsSelectedView(reservation) : reservationOverlapsSlot(reservation, slotLabel)),
		) || null
	);
}

function getUpcomingReservationForRoom(roomName, slotLabel) {
	if (getReservationForRoomAndSlot(roomName, slotLabel)) return null;
	const range = slotLabel === selectedSlotLabel() ? getSelectedViewTimeRange() : null;
	const slotMinutes = timeToMinutes(range?.toTime || slotLabel);
	return (
		Object.values(roomReservations)
			.filter(
				(reservation) =>
					reservation &&
					(reservation.roomName ?? reservation.roomId ?? "") === roomName &&
					reservation.date === todayIsoDate() &&
					timeToMinutes(reservation.startTime) >= slotMinutes,
			)
			.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))[0] || null
	);
}

function hasReservationForRoomAndSlot(roomName, slotLabel) {
	return Boolean(getReservationForRoomAndSlot(roomName, slotLabel) || getUpcomingReservationForRoom(roomName, slotLabel));
}

function getRoomNameById(roomName) {
	return roomName || "Intet lokale";
}

function renderRoomReservationsList() {
	if (!settingsRoomReservationsList) {
		console.warn("Listen over selskaber findes ikke i DOM'en.");
		return;
	}
	const today = todayIsoDate();
	const upcoming = Object.entries(roomReservations)
		.filter(([, reservation]) => reservation && reservation.date && reservation.date >= today)
		.map(([id, reservation]) => ({ id, ...reservation }))
		.sort((a, b) => (a.date === b.date ? timeToMinutes(a.startTime) - timeToMinutes(b.startTime) : a.date.localeCompare(b.date)));

	if (!upcoming.length) {
		settingsRoomReservationsList.innerHTML = `<p class="text-sm text-slate-400">Ingen kommende selskaber.</p>`;
		return;
	}

	settingsRoomReservationsList.innerHTML = upcoming
		.map(
			(reservation) => `<div class="flex items-start gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2">
				<div class="min-w-0 flex-1">
					<p class="text-sm font-bold text-violet-950">🎉 ${escapeHtml(getRoomNameById(reservation.roomName ?? reservation.roomId ?? ""))} · ${escapeHtml(formatDanishDate(reservation.date))} · ${escapeHtml(reservation.startTime || "–")}–${escapeHtml(reservation.endTime || "–")}${reservation.date === today ? ` <span class="ml-1 rounded-full bg-violet-200 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800">i dag</span>` : ""}</p>
					<p class="text-xs font-semibold text-violet-900">${escapeHtml(reservation.title || "Selskab")} · ${toQuantity(reservation.guests)} pax</p>
					${reservation.note ? `<p class="mt-0.5 truncate text-xs text-violet-800">${escapeHtml(reservation.note)}</p>` : ""}
				</div>
				<button data-edit-reservation="${reservation.id}" class="shrink-0 rounded-lg border border-violet-300 bg-white px-2 py-1 text-xs font-bold text-violet-700 hover:bg-violet-100">Rediger</button>
				<button data-delete-reservation="${reservation.id}" class="shrink-0 rounded-lg border border-rose-200 bg-white px-2 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50">Slet</button>
			</div>`,
		)
		.join("");

	settingsRoomReservationsList
		.querySelectorAll("[data-edit-reservation]")
		.forEach((button) => button.addEventListener("click", () => openRoomReservationForm(button.dataset.editReservation)));
	settingsRoomReservationsList
		.querySelectorAll("[data-delete-reservation]")
		.forEach((button) => button.addEventListener("click", () => deleteRoomReservation(button.dataset.deleteReservation)));
}

function fillTimeSelects(hourSelect, minuteSelect, time) {
	const [hours, minutes] = String(time || "").split(":");
	hourSelect.innerHTML = Array.from({ length: 24 }, (_, h) => {
		const value = String(h).padStart(2, "0");
		return `<option value="${value}" ${value === hours ? "selected" : ""}>${value}</option>`;
	}).join("");
	minuteSelect.innerHTML = Array.from({ length: 12 }, (_, m) => {
		const value = String(m * 5).padStart(2, "0");
		return `<option value="${value}" ${value === minutes ? "selected" : ""}>${value}</option>`;
	}).join("");
}

function readTimeSelects(hourSelect, minuteSelect) {
	return hourSelect.value && minuteSelect.value !== "" ? `${hourSelect.value}:${minuteSelect.value}` : "";
}

function openRoomReservationForm(id = null) {
	editingRoomReservationId = id;
	const reservation = id ? roomReservations[id] : null;

	roomReservationTitle.textContent = reservation ? "Rediger selskab" : "Tilføj selskab";
	const roomNames = Array.from(
		new Set([
			...settingsRooms.map((room) => String(room.name).trim()).filter(Boolean),
			...Object.values(tableRooms)
				.map((name) => String(name).trim())
				.filter(Boolean),
			...(reservation?.roomName || reservation?.roomId ? [String(reservation.roomName ?? reservation.roomId)] : []),
		]),
	);
	const selectedRoomName = reservation?.roomName ?? reservation?.roomId ?? "";
	roomReservationRoom.innerHTML = `<option value="" ${selectedRoomName === "" ? "selected" : ""}>Intet lokale (hele restauranten)</option>${roomNames
		.map((name) => `<option value="${escapeHtml(name)}" ${selectedRoomName === name ? "selected" : ""}>${escapeHtml(name)}</option>`)
		.join("")}`;
	roomReservationDate.value = reservation ? reservation.date : todayIsoDate();
	fillTimeSelects(roomReservationStartHour, roomReservationStartMinute, reservation ? reservation.startTime : "16:00");
	fillTimeSelects(roomReservationEndHour, roomReservationEndMinute, reservation ? reservation.endTime : "23:00");
	roomReservationTitleInput.value = reservation ? reservation.title : "";
	roomReservationGuests.value = reservation ? reservation.guests : "";
	roomReservationNote.value = reservation ? reservation.note || "" : "";
	deleteRoomReservationBtn.classList.toggle("hidden", !reservation);
	roomReservationMessage.textContent = "";

	roomReservationModal.classList.remove("hidden");
	roomReservationModal.classList.add("flex");
}

function closeRoomReservationForm() {
	editingRoomReservationId = null;
	roomReservationModal.classList.add("hidden");
	roomReservationModal.classList.remove("flex");
}

async function saveRoomReservationForm() {
	const roomName = roomReservationRoom.value;
	const date = roomReservationDate.value;
	const startTime = readTimeSelects(roomReservationStartHour, roomReservationStartMinute);
	const endTime = readTimeSelects(roomReservationEndHour, roomReservationEndMinute);
	const title = roomReservationTitleInput.value.trim();
	const guests = toQuantity(roomReservationGuests.value);
	const note = roomReservationNote.value.trim();

	if (!date || !startTime || !endTime || !title || !guests) {
		roomReservationMessage.textContent = "Udfyld dato, start, slut, titel og antal pax.";
		return;
	}
	if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
		roomReservationMessage.textContent = "Sluttidspunktet skal være efter starttidspunktet.";
		return;
	}
	const overlap = Object.entries(roomReservations).find(
		([id, reservation]) =>
			id !== editingRoomReservationId &&
			reservation &&
			(reservation.roomName ?? reservation.roomId ?? "") === roomName &&
			reservation.date === date &&
			timeToMinutes(reservation.startTime) < timeToMinutes(endTime) &&
			timeToMinutes(startTime) < timeToMinutes(reservation.endTime),
	);
	if (overlap) {
		roomReservationMessage.textContent = `Lokalet er allerede reserveret ${overlap[1].startTime}–${overlap[1].endTime} denne dag.`;
		return;
	}

	const id = editingRoomReservationId || (window.database ? push(ref(window.database, "roomReservations")).key : `demo-${Date.now()}`);
	const record = { roomName, date, startTime, endTime, title, guests, note, createdAt: roomReservations[id]?.createdAt || Date.now() };

	roomReservationMessage.textContent = "Gemmer...";
	roomReservations = { ...roomReservations, [id]: record };
	renderTables();
	renderRoomReservationsList();

	try {
		if (window.database) await update(ref(window.database), { [`roomReservations/${id}`]: record });
		roomReservationMessage.textContent = "Gemt";
		setTimeout(closeRoomReservationForm, 400);
	} catch (error) {
		console.error(error);
		roomReservationMessage.textContent = "Kunne ikke gemme selskabet.";
	}
}

async function deleteRoomReservation(id) {
	const reservation = roomReservations[id];
	if (!reservation) return;
	if (
		!confirm(
			`Slet selskabet "${reservation.title}" (${getRoomNameById(reservation.roomName || reservation.roomId)} · ${formatDanishDate(reservation.date)})?`,
		)
	)
		return;

	const { [id]: removed, ...rest } = roomReservations;
	roomReservations = rest;
	renderTables();
	renderRoomReservationsList();
	if (editingRoomReservationId === id) closeRoomReservationForm();

	try {
		if (window.database) await update(ref(window.database), { [`roomReservations/${id}`]: null });
		settingsMessage.textContent = "Selskab slettet";
	} catch (error) {
		console.error(error);
		settingsMessage.textContent = "Kunne ikke slette selskabet.";
	}
}

function renderTodayReservationsBadge() {
	const today = todayIsoDate();
	const count = Object.values(roomReservations).filter((reservation) => reservation.date === today).length;
	todayReservationsCount.textContent = count;
	todayReservationsBadge.classList.toggle("hidden", !count);
	todayReservationsBadge.classList.toggle("flex", Boolean(count));
}

function cleanupExpiredRoomReservations() {
	const today = todayIsoDate();
	const expiredIds = Object.keys(roomReservations).filter((id) => roomReservations[id] && roomReservations[id].date < today);
	if (!expiredIds.length) return;
	expiredIds.forEach((id) => delete roomReservations[id]);
	if (window.database) {
		const removals = Object.fromEntries(expiredIds.map((id) => [`roomReservations/${id}`, null]));
		update(ref(window.database), removals).catch((error) => console.error("Kunne ikke rydde gamle selskaber op:", error));
	}
}

/* ----------------------------------------------------------------------------
						   OPSÆTNING-TABS
---------------------------------------------------------------------------- */

function renderSettingsMenuFeatures() {
	settingsMenuFeatures.innerHTML = Object.entries(menuFeatureLabels)
		.map(
			([
				key,
				label,
			]) => `<label for="menuFeature-${key}" class="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
				<span class="min-w-0">
					<span class="block text-sm font-bold text-slate-800">${escapeHtml(label)}</span>
					<span class="mt-0.5 block text-xs text-slate-500">${escapeHtml(menuFeatureDescriptions[key])}</span>
				</span>
				<input id="menuFeature-${key}" data-menu-feature="${key}" type="checkbox" class="h-5 w-5 shrink-0 accent-rose-600" ${isFeatureEnabled(key) ? "checked" : ""} />
			</label>`,
		)
		.join("");

	settingsMenuFeatures.querySelectorAll("[data-menu-feature]").forEach((input) => {
		input.addEventListener("change", async () => {
			menuFeatures = { ...menuFeatures, [input.dataset.menuFeature]: input.checked };
			settingsMessage.textContent = "";
			renderSettingsMenuFeatures();
			renderTables();
			renderKitchen();
			renderBar();
			renderRunner();
			if (!walkInModal.classList.contains("hidden")) applyMenuFeaturesToWalkIn();
			if (!modal.classList.contains("hidden")) applyMenuFeaturesToTableModal();

			try {
				const persisted = await persistMenuFeatures();
				settingsMessage.textContent = persisted ? "Menuopsætning gemt" : "Menuopsætning ændret (demo)";
			} catch (error) {
				console.error("Kunne ikke gemme menuopsætningen:", error);
				settingsMessage.textContent = "Kunne ikke gemme menuopsætningen.";
			}
		});
	});
}

async function persistMenuFeatures() {
	if (!window.database) return false;
	await update(ref(window.database), { "settings/menuFeatures": menuFeatures });
	return true;
}

function applyMenuFeaturesToWalkIn() {
	const featureElements = {
		pescetarian: ["walkInPescetarWrap", walkInPescetar],
		vegetarian: ["walkInVegetarianWrap", walkInVegetarian],
		children: ["walkInChildrenWrap", walkInChildren],
		welcomeDrink: ["walkInWelcomeDrinkWrap", walkInWelcomeDrink],
		wine: ["walkInWineWrap", walkInWine],
		pescetarianWine: ["walkInPescWineWrap", walkInPescWine],
		tilvalg1: ["walkInTilvalg1Wrap", walkInTilvalg1],
		tilvalg2: ["walkInTilvalg2Wrap", walkInTilvalg2],
		tilvalg3: ["walkInTilvalg3Wrap", walkInTilvalg3],
	};

	Object.entries(featureElements).forEach(([key, [wrapperId, input]]) => {
		document.querySelector(`#${wrapperId}`).classList.toggle("hidden", !isFeatureEnabled(key));
		if (!isFeatureEnabled(key)) input.value = 0;
	});
}

function applyMenuFeaturesToTableModal() {
	Object.keys(menuFeatureLabels).forEach((key) => {
		document.querySelector(`#tableModalInfoFeature-${key}`)?.classList.toggle("hidden", !isFeatureEnabled(key));
		document.querySelector(`#tableModalEditFeature-${key}`)?.classList.toggle("hidden", !isFeatureEnabled(key));
	});
}

function renderSettingsTabs() {
	settingsTabs.querySelectorAll("[data-settings-tab]").forEach((button) => {
		const isActive = button.dataset.settingsTab === activeSettingsTab;
		button.className = `shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
			isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
		}`;
	});
	settingsTabBorde.classList.toggle("hidden", activeSettingsTab !== "borde");
	settingsTabTider.classList.toggle("hidden", activeSettingsTab !== "tider");
	settingsTabPax.classList.toggle("hidden", activeSettingsTab !== "pax");
	settingsTabDrikkekort.classList.toggle("hidden", activeSettingsTab !== "drikkekort");
	settingsTabSelskaber.classList.toggle("hidden", activeSettingsTab !== "selskaber");
	settingsTabMenu.classList.toggle("hidden", activeSettingsTab !== "menu");
	if (activeSettingsTab === "selskaber") renderRoomReservationsList();
}

function switchSettingsTab(tabId) {
	activeSettingsTab = tabId;
	renderSettingsTabs();
	if (tabId === "tider") renderSettingsViewGroups();
	if (tabId === "menu") renderSettingsMenuFeatures();
}

async function resetAllTables() {
	if (
		!confirm(
			"Nulstil status til 'Ikke ankommet' for ALLE borde på ALLE hold? Status, timere, ekstra drikkevarer og alle køer ryddes. Menuvalg og noter på borde bevares.",
		)
	)
		return;
	const nextTables = {};
	Object.entries(tables).forEach(([key, slotTables]) => {
		nextTables[key] = Object.fromEntries(
			Object.entries(slotTables).map(([id, table]) => [
				id,
				{
					...table,
					status: "empty",
					seatedAt: null,
					readySince: null,
					completedAt: null,
					extras: { ...(table.extras || emptyTable.extras), drinks: {} },
				},
			]),
		);
	});
	try {
		tables = nextTables;
		kitchenOrders = {};
		barOrders = {};
		runnerOrders = {};
		if (window.database) await update(ref(window.database), { tables: nextTables, kitchenOrders: {}, barOrders: {}, runnerOrders: {} });
		renderTimeSlotTabs();
		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		settingsMessage.textContent = "Status, drikkevarer og køer nulstillet for alle borde (menuvalg og noter bevaret)";
	} catch (error) {
		console.error(error);
		settingsMessage.textContent = "Kunne ikke nulstille bordene.";
	}
}

/* ----------------------------------------------------------------------------
						   IMPORT-MODAL
						---------------------------------------------------------------------------- */

function normalizeImportPayload(raw) {
	let bookingSource = {};
	if (Array.isArray(raw)) {
		bookingSource = {};
		raw.forEach((booking) => {
			const time = booking.time || booking.tid;
			if (time) (bookingSource[String(time)] ||= []).push(booking);
		});
	} else if (raw && typeof raw === "object") {
		bookingSource =
			raw.bookings && typeof raw.bookings === "object" && !Array.isArray(raw.bookings)
				? raw.bookings
				: Object.fromEntries(Object.entries(raw).filter(([key, value]) => !["timeSlots", "viewGroups"].includes(key) && Array.isArray(value)));
	}

	const timeSlots =
		Array.isArray(raw?.timeSlots) && raw.timeSlots.length
			? raw.timeSlots.map(String)
			: Object.keys(bookingSource)
					.filter((key) => Array.isArray(bookingSource[key]))
					.map(String);

	const bookings = {};
	timeSlots.forEach((slot) => {
		bookings[slotKey(slot)] = Array.isArray(bookingSource[slot]) ? bookingSource[slot] : [];
	});
	Object.entries(bookingSource).forEach(([slot, slotBookings]) => {
		if (Array.isArray(slotBookings)) bookings[slotKey(slot)] = slotBookings;
	});
	return { timeSlots, bookings, warnings: [] };
}

function bookingToTable(booking, existingTable) {
	const guests = toQuantity(booking.pax ?? booking.guests ?? booking.antal);
	const extras = {
		pescetarianQuantity: Math.min(guests, toQuantity(booking.pescetar ?? booking.pescetarian)),
		vegetarianQuantity: Math.min(guests, toQuantity(booking.vegetar ?? booking.vegetarian)),
		childrenQuantity: Math.min(guests, toQuantity(booking.boern ?? booking.children)),
		tilvalg1Quantity: toQuantity(booking.tilvalg1 ?? booking.addon1),
		tilvalg2Quantity: toQuantity(booking.tilvalg2 ?? booking.addon2),
		tilvalg3Quantity: toQuantity(booking.tilvalg3 ?? booking.addon3),
		wineQuantity: toQuantity(booking.vinmenu ?? booking.wine),
		pescetarianWineQuantity: toQuantity(booking.drikmenu ?? booking.pescetarianWine),
		welcomeDrinkQuantity: toQuantity(booking.gt ?? booking.welcomeDrink),
		drinks: existingTable?.extras?.drinks || {},
	};
	return {
		name: booking.name || booking.navn || "",
		phone: String(booking.phone || booking.telefon || ""),
		guests,
		note: booking.note || booking.bemaerkning || booking.bemærkning || "",
		extras,
		status: existingTable?.status || "empty",
		seatedAt: existingTable?.seatedAt || null,
		readySince: existingTable?.readySince || null,
		completedAt: existingTable?.completedAt || null,
	};
}

function openImportModal() {
	importMessage.textContent = "";
	importModal.classList.remove("hidden");
	importModal.classList.add("flex");
}

function closeImportModal() {
	importModal.classList.add("hidden");
	importModal.classList.remove("flex");
}

async function saveImport() {
	importMessage.textContent = "";

	const rawJson = importJson.value.trim();
	if (!rawJson) {
		importMessage.textContent = "Indsæt venligst JSON-data.";
		return;
	}

	let parsedJson;
	try {
		parsedJson = JSON.parse(rawJson);
	} catch (error) {
		importMessage.textContent = "Ugyldig JSON – tjek formatet.";
		return;
	}

	try {
		if (window.database && !hasSavedViewGroups) {
			const viewGroupsSnapshot = await get(ref(window.database, "settings/viewGroups"));
			if (viewGroupsSnapshot.exists()) {
				const savedViewGroups = viewGroupsSnapshot.val();
				if (Array.isArray(savedViewGroups)) viewGroups = savedViewGroups;
				hasSavedViewGroups = true;
			}
		}
		const normalized = normalizeImportPayload(parsedJson);
		const isFirstImport = !hasSavedViewGroups;
		const nextViewGroups = isFirstImport ? autoViewGroups(normalized.timeSlots) : viewGroups;
		const newSlotKeys = new Set(normalized.timeSlots.map(slotKey));
		const groupsPointToRemovedSlots =
			!isFirstImport &&
			viewGroups.some((group) => {
				if (group.slots?.length) return group.slots.some((slot) => !newSlotKeys.has(slotKey(slot)));
				if (group.fromTime && group.toTime) {
					const hadCoveredSlots = getViewGroupSlots(group, timeSlots).length > 0;
					return hadCoveredSlots && getViewGroupSlots(group, normalized.timeSlots).length === 0;
				}
				return false;
			});
		const nextTables = {};
		const nextTableNumbers = {};
		const nextTableRooms = {};
		let missingCount = 0;
		let totalBookings = 0;

		Object.entries(normalized.bookings).forEach(([slotKeyValue, reservations]) => {
			nextTables[slotKeyValue] = {};
			(reservations || []).forEach((reservation, index) => {
				totalBookings++;
				let tableId = String(reservation.table ?? reservation.bord ?? reservation.tableNumber ?? "").trim();
				if (!tableId) {
					tableId = `mangler_${slotKeyValue}_${index}`;
					missingCount++;
				} else {
					nextTableNumbers[tableId] = tableId;
				}

				const roomName = String(reservation.room ?? reservation.lokale ?? "").trim();
				if (roomName) nextTableRooms[tableId] = roomName;

				const existing = (tables[slotKeyValue] && tables[slotKeyValue][tableId]) || null;
				nextTables[slotKeyValue][tableId] = bookingToTable(reservation, existing);
			});
		});

		const nextSelectedSlotKey = nextViewGroups.some((group) => group.key === selectedSlotKey) ? selectedSlotKey : nextViewGroups[0]?.key || "";

		if (window.database) {
			const changes = {
				tables: nextTables,
				"settings/timeSlots": normalized.timeSlots,
				"settings/tableNumbers": nextTableNumbers,
				"settings/tableRooms": nextTableRooms,
			};
			if (isFirstImport) changes["settings/viewGroups"] = nextViewGroups;
			await update(ref(window.database), changes);
		}

		timeSlots = normalized.timeSlots;
		if (isFirstImport) viewGroups = nextViewGroups;
		if (isFirstImport) hasSavedViewGroups = true;
		tables = nextTables;
		tableNumbers = nextTableNumbers;
		tableRooms = nextTableRooms;
		selectedSlotKey = nextSelectedSlotKey;
		collapsedRooms.clear();

		renderTimeSlotTabs();
		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		if (!settingsModal.classList.contains("hidden")) renderSettings();

		if (!totalBookings) {
			importMessage.textContent = "Fandt ingen gyldige reservationer i JSON-teksten.";
			if (groupsPointToRemovedSlots) {
				importMessage.textContent += " Nogle view groups peger på tidspunkter der ikke længere findes — ret dem i Opsætning → Tider.";
			}
			return;
		}

		let message = `${totalBookings} reservationer importeret`;
		if (missingCount) message += ` · ${missingCount} uden bordnr`;
		if (groupsPointToRemovedSlots) {
			message += " · Nogle view groups peger på tidspunkter der ikke længere findes — ret dem i Opsætning → Tider.";
		}
		importMessage.textContent = message;
		importJson.value = "";
		setTimeout(closeImportModal, 600);
	} catch (error) {
		console.error("Fejl ved import/gemning:", error);
		importMessage.textContent = "Der opstod en fejl under gemning i Firebase.";
	}
}

async function clearAllReservations() {
	if (
		!confirm(
			"Ryd ALLE reservationer og importerede tidspunkter? Bordnumre og lokale-tilknytninger ryddes også. Dine opsatte tidsintervaller bevares. Handlingen kan ikke fortrydes.",
		)
	)
		return;

	const nextTables = {};
	timeSlots.forEach((slot) => (nextTables[slotKey(slot)] = {}));

	try {
		if (window.database)
			await update(ref(window.database), {
				tables: nextTables,
				kitchenOrders: {},
				barOrders: {},
				runnerOrders: {},
				"settings/tableNumbers": {},
				"settings/tableRooms": {},
				"settings/timeSlots": [],
			});
		tables = nextTables;
		tableNumbers = {};
		tableRooms = {};
		timeSlots = [];
		if (!hasSavedViewGroups) viewGroups = autoViewGroups(timeSlots);
		if (!viewGroups.some((group) => group.key === selectedSlotKey)) selectedSlotKey = viewGroups[0]?.key || "";
		kitchenOrders = {};
		barOrders = {};
		runnerOrders = {};
		renderTimeSlotTabs();
		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		renderSettingsTableRows();
		renderTablePaxSummary();
		if (!settingsModal.classList.contains("hidden")) renderSettingsViewGroups();
		importMessage.textContent = "Alle reservationer er ryddet";
	} catch (error) {
		console.error(error);
		importMessage.textContent = "Kunne ikke rydde reservationerne.";
	}
}

/* ----------------------------------------------------------------------------
						   BORDOVERSIGT
						---------------------------------------------------------------------------- */

function renderTables() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const allTables = viewSlots.flatMap((slotK) => Object.entries(tables[slotK] || {}).map(([tableId, table]) => ({ slotKey: slotK, tableId, table })));

	const totalPax = allTables.reduce((sum, e) => sum + toQuantity(e.table.guests), 0);
	tableCount.textContent = `${totalPax} pax i alt`;
	welcomeDrinkTotal.textContent = allTables
		.filter((e) => !e.table.completedAt)
		.reduce((sum, e) => sum + toQuantity(e.table.extras?.welcomeDrinkQuantity), 0);
	currentRoomGroups = computeRoomGroups();
	renderRoomHotbar();
	renderStatusLegend();
	renderPaxBreakdown();
	renderTodayReservationsBadge();
	tablesGrid.innerHTML = currentRoomGroups.map((room) => renderRoomSection(room)).join("") + renderFinishedListAcrossSlots(viewSlots);

	tablesGrid
		.querySelectorAll("[data-table-id]")
		.forEach((card) => card.addEventListener("click", () => openModal(card.dataset.tableId, card.dataset.tableSlot)));

	tablesGrid.querySelectorAll("[data-quick-serve]").forEach((dot) => {
		const trigger = (event) => {
			event.stopPropagation();
			markCourseServed(dot.dataset.quickServeTable, dot.dataset.quickServeSlot);
		};
		dot.addEventListener("click", trigger);
		dot.addEventListener("keydown", (event) => {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				trigger(event);
			}
		});
	});
	tablesGrid.querySelectorAll("[data-room-toggle]").forEach((button) =>
		button.addEventListener("click", () => {
			const roomId = button.dataset.roomToggle;
			if (collapsedRooms.has(roomId)) collapsedRooms.delete(roomId);
			else collapsedRooms.add(roomId);
			renderTables();
		}),
	);
	tablesGrid.querySelectorAll("[data-reopen-table]").forEach((button) =>
		button.addEventListener("click", (event) => {
			event.stopPropagation();
			reopenTable(button.dataset.reopenTable, button.dataset.reopenSlot);
		}),
	);
}

function renderStatusLegend() {
	// Statusfordeling (Ledigt/Venter/Forret/Hovedret/Dessert) for det aktuelt valgte view.
	const viewSlots = getSlotsForView(selectedSlotKey);
	const viewTables = viewSlots.flatMap((slotK) => Object.values(tables[slotK] || {}));
	const activeTables = viewTables.filter((t) => !t.completedAt);
	const finishedTables = viewTables.filter((t) => t.completedAt);
	const groups = {
		empty: ["empty"],
		arrived: ["arrived", "drinks_served"],
		starter: ["starter_served"],
		main: ["main_ordered", "main_ready", "main_served"],
		dessert: ["dessert_ordered", "dessert_ready", "dessert_served"],
	};
	const count = (statusList) => activeTables.filter((t) => statusList.includes(t.status || "empty")).length;
	document.querySelector("#legendTotal").textContent = viewTables.length;
	document.querySelector("#legendFinished").textContent = finishedTables.length;
	document.querySelector("#legendEmpty").textContent = count(groups.empty);
	document.querySelector("#legendArrived").textContent = count(groups.arrived);
	document.querySelector("#legendStarter").textContent = count(groups.starter);
	document.querySelector("#legendMain").textContent = count(groups.main);
	document.querySelector("#legendDessert").textContent = count(groups.dessert);
}

function renderPaxBreakdown() {
	const container = document.querySelector("#paxBreakdownGroups");
	if (!container) return;
	container.innerHTML = viewGroups
		.map((group) => {
			const counts = {};
			getSlotsForView(group.key).forEach((slotK) => {
				Object.values(tables[slotK] || {}).forEach((table) => {
					const pax = toQuantity(table.guests);
					if (pax > 0) counts[pax] = (counts[pax] || 0) + 1;
				});
			});
			const keys = Object.keys(counts)
				.map(Number)
				.sort((a, b) => a - b);
			const summary =
				keys
					.map((pax) => {
						const count = counts[pax];
						return `<span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700" title="${count} bord${count === 1 ? "" : "e"} med ${pax} gæster">${pax} pax: <strong>${count}</strong></span>`;
					})
					.join("") || `<span class="text-[11px] italic text-slate-400">Ingen borde</span>`;
			return `<div>
			<p class="mb-1.5 text-xs font-bold text-slate-700">${escapeHtml(group.label)}</p>
			<div class="flex flex-wrap gap-1">${summary}</div>
		</div>`;
		})
		.join("");
}

function renderRoomSection(room) {
	const isCollapsed = collapsedRooms.has(room.id);
	const reservation = getReservationForRoomAndSlot(room.name, selectedSlotLabel());
	const upcomingReservation = reservation ? null : getUpcomingReservationForRoom(room.name, selectedSlotLabel());
	const shownReservation = reservation || upcomingReservation;

	const entries = room.entries || [];
	const activeEntries = entries.filter(({ slotKey: sK, tableId }) => {
		const t = tables[sK]?.[tableId];
		return t && !t.completedAt;
	});

	if (!activeEntries.length && !shownReservation) return "";

	// Gruppér pr. slot, i den rækkefølge slots optræder i viewet.
	const viewSlots = getSlotsForView(selectedSlotKey);
	const bySlot = new Map();
	viewSlots.forEach((slotK) => bySlot.set(slotK, []));
	activeEntries.forEach((e) => {
		if (!bySlot.has(e.slotKey)) bySlot.set(e.slotKey, []);
		bySlot.get(e.slotKey).push(e);
	});

	const showSlotHeaders = viewSlots.length > 1;
	const slotBlocks = Array.from(bySlot.entries())
		.filter(([, list]) => list.length > 0)
		.map(([slotK, list]) => {
			const cards = list
				.sort((a, b) => compareByDisplayNumber(a.tableId, b.tableId))
				.map(({ slotKey: sK, tableId }) => renderTableCard(tableId, tables[sK][tableId], sK))
				.join("");
			const header = showSlotHeaders
				? `<h3 class="mb-2 mt-4 font-display text-xl font-bold text-slate-500 first:mt-0">${escapeHtml(getSlotLabel(slotK))}</h3>`
				: "";
			return `${header}<div class="room-table-grid grid gap-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">${cards}</div>`;
		})
		.join("");

	let countLabel = `<span class="ml-3 text-sm font-bold text-slate-400">${activeEntries.length} borde</span>`;
	if (reservation)
		countLabel = `<span class="ml-3 text-sm font-bold text-violet-500">Reserveret til selskab</span>${activeEntries.length ? `<span class="ml-2 text-xs font-bold text-rose-600">⚠ ${activeEntries.length} borde</span>` : ""}`;
	else if (upcomingReservation)
		countLabel = `<span class="ml-3 text-sm font-bold text-slate-400">${activeEntries.length} borde</span><span class="ml-2 text-xs font-bold text-slate-500">🎉 Kommende selskab</span>`;

	const reservationBlock = shownReservation
		? reservation
			? `<div class="room-reservation-card mb-3 rounded-xl border-2 border-violet-300 bg-violet-50 px-4 py-3 shadow-sm">
									<p class="font-display text-lg font-bold text-violet-950">🎉 Reserveret til selskab</p>
									<p class="mt-0.5 text-sm font-bold text-violet-900">${escapeHtml(reservation.title)} · ${toQuantity(reservation.guests)} pax</p>
									<p class="text-xs font-semibold text-violet-700">${escapeHtml(reservation.startTime)} – ${escapeHtml(reservation.endTime)}</p>
									${reservation.note ? `<p class="mt-2 border-t border-violet-200 pt-2 text-sm text-violet-900">${escapeHtml(reservation.note)}</p>` : ""}
								</div>`
			: `<div class="room-reservation-card mb-3 rounded-xl border-2 border-slate-300 bg-slate-100 px-4 py-3 shadow-sm">
									<p class="font-display text-lg font-bold text-slate-600">🎉 Kommende selskab</p>
									<p class="mt-0.5 text-sm font-bold text-slate-700">${escapeHtml(upcomingReservation.title)} · ${toQuantity(upcomingReservation.guests)} pax</p>
									<p class="text-xs font-semibold text-slate-500">${escapeHtml(upcomingReservation.startTime)} – ${escapeHtml(upcomingReservation.endTime)}</p>
									${upcomingReservation.note ? `<p class="mt-2 border-t border-slate-300 pt-2 text-sm text-slate-600">${escapeHtml(upcomingReservation.note)}</p>` : ""}
								</div>`
		: "";

	return `<section id="room-${escapeHtml(room.id)}" class="room-section" aria-labelledby="room-heading-${escapeHtml(room.id)}">
								<button data-room-toggle="${escapeHtml(room.id)}" aria-expanded="${!isCollapsed}" class="mb-2 flex w-full items-center gap-3 text-left">
									<span class="h-8 w-1.5 rounded-full ${room.line}"></span><span class="flex-1"><span id="room-heading-${escapeHtml(room.id)}" class="font-display text-3xl font-bold ${room.accent}">${escapeHtml(room.name)}</span>${countLabel}</span><span class="text-xl text-slate-400">${isCollapsed ? "▸" : "▾"}</span>
								</button>
								<div class="${isCollapsed ? "hidden" : ""}">${reservationBlock}${slotBlocks}</div>
							</section>`;
}

function renderTableCard(id, table, slotKey) {
	const status = statuses[table.status] || statuses.empty;
	const extras = table.extras || {};
	const isMissingNumber = !tableNumbers[String(id)];
	const numberHtml = isMissingNumber
		? `<span class="font-display text-base font-bold text-amber-700 sm:text-lg">Intet bordnr.</span>`
		: `<span class="font-display text-base font-bold text-slate-900 sm:text-lg">${escapeHtml(formatTableLabel(id))}</span>`;
	const pescetarianQuantity = toQuantity(extras.pescetarianQuantity);
	const vegetarianQuantity = toQuantity(extras.vegetarianQuantity);
	const childrenQuantity = toQuantity(extras.childrenQuantity);
	const drinksTotalForCard = getDrinksTotal(table);

	const isReady = ["main_ready", "dessert_ready"].includes(table.status);
	const readyDotClass = isReady ? "table-card-ready-dot" : "";

	const seatedMinutes = table.seatedAt ? minutesSince(table.seatedAt) : null;
	const seatedTime = table.seatedAt
		? new Date(table.seatedAt).toLocaleTimeString("da-DK", {
				hour: "2-digit",
				minute: "2-digit",
			})
		: null;
	const seatedBadge =
		seatedMinutes !== null
			? `<span class="inline-flex items-center rounded-full bg-white px-1 py-0.5 text-[10px] font-bold text-black sm:text-[11px]" title="Tid siden bordet ankom">🕐${seatedTime} - ${formatDuration(seatedMinutes)}</span>`
			: "";

	const readySeconds = isReady && table.readySince ? secondsSince(table.readySince) : null;
	const readyColor =
		readySeconds === null
			? ""
			: readySeconds >= 180
				? "bg-rose-500 text-white"
				: readySeconds >= 60
					? "bg-yellow-500 text-amber-950"
					: "bg-emerald-100 text-emerald-800";
	const readyBadge =
		readySeconds !== null
			? `<span class="shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${readyColor} sm:text-xs" title="Tid siden maden blev meldt klar">${formatDurationWithSeconds(readySeconds)}</span>`
			: "";

	const extraIcons = [
		isFeatureEnabled("vegetarian") &&
			vegetarianQuantity > 0 &&
			`<span title="Vegetar x${vegetarianQuantity}" aria-label="Vegetar x${vegetarianQuantity}" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">🥬${vegetarianQuantity}</span>`,
		isFeatureEnabled("children") &&
			childrenQuantity > 0 &&
			`<span title="Børnemenu x${childrenQuantity}" aria-label="Børnemenu x${childrenQuantity}" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">🧒${childrenQuantity}</span>`,
		isFeatureEnabled("tilvalg1") &&
			toQuantity(extras.tilvalg1Quantity) > 0 &&
			`<span title="Tilvalg 1 x${toQuantity(extras.tilvalg1Quantity)}" aria-label="Tilvalg 1 x${toQuantity(extras.tilvalg1Quantity)}" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">1➕ ${toQuantity(extras.tilvalg1Quantity)}</span>`,
		isFeatureEnabled("tilvalg2") &&
			toQuantity(extras.tilvalg2Quantity) > 0 &&
			`<span title="Tilvalg 2 x${toQuantity(extras.tilvalg2Quantity)}" aria-label="Tilvalg 2 x${toQuantity(extras.tilvalg2Quantity)}" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">2➕ ${toQuantity(extras.tilvalg2Quantity)}</span>`,
		isFeatureEnabled("tilvalg3") &&
			toQuantity(extras.tilvalg3Quantity) > 0 &&
			`<span title="Tilvalg 3 x${toQuantity(extras.tilvalg3Quantity)}" aria-label="Tilvalg 3 x${toQuantity(extras.tilvalg3Quantity)}" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">3➕ ${toQuantity(extras.tilvalg3Quantity)}</span>`,
		isFeatureEnabled("welcomeDrink") &&
			extras.welcomeDrinkQuantity > 0 &&
			`<span title="Velkomstdrink x${extras.welcomeDrinkQuantity}" aria-label="Velkomstdrink" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">🥂${extras.welcomeDrinkQuantity}</span>`,
		isFeatureEnabled("wine") &&
			extras.wineQuantity > 0 &&
			`<span title="Vinmenu x${extras.wineQuantity}" aria-label="Vinmenu" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">🍷${extras.wineQuantity}</span>`,
		isFeatureEnabled("pescetarianWine") &&
			extras.pescetarianWineQuantity > 0 &&
			`<span title="Vinmenu til pescetar x${extras.pescetarianWineQuantity}" aria-label="Vinmenu til pescetar" class="rounded-full bg-white/80 px-1.5 py-0.5 shadow-sm ring-1 ring-black/10">🐟🍷${extras.pescetarianWineQuantity}</span>`,
	].filter(Boolean);

	const details = `<div class="mt-1 flex items-start justify-between gap-2"><div class="min-w-0 flex-1">${table.name ? `<p class="truncate text-[11px] font-bold text-slate-700 sm:text-xs">${escapeHtml(table.name)}</p>` : ""}${isFeatureEnabled("pescetarian") && pescetarianQuantity ? `<p class="text-[11px] font-bold text-amber-800 sm:text-xs">${pescetarianQuantity} pescetar</p>` : ""}${isFeatureEnabled("vegetarian") && vegetarianQuantity ? `<p class="text-[11px] font-bold text-emerald-700 sm:text-xs">${vegetarianQuantity} vegetar</p>` : ""}${isFeatureEnabled("children") && childrenQuantity ? `<p class="text-[11px] font-bold text-sky-700 sm:text-xs">${childrenQuantity} børn</p>` : ""}${drinksTotalForCard ? `<p class="text-[11px] font-bold text-violet-700 sm:text-xs" title="Ekstra drikkevarer, der mangler at blive slået ind i kassen">🧾 ${drinksTotalForCard} drikkevarer</p>` : ""}${table.note ? `<p class="mt-1 max-w-full truncate text-[11px] font-semibold text-slate-600 sm:text-xs" title="${escapeHtml(table.note)}">${escapeHtml(table.note)}</p>` : ""}</div><div class="flex shrink-0 items-center gap-1.5">${readyBadge}<span class="shrink-0 rounded-full px-2 py-1 text-[10px] font-bold leading-tight ${status.badge} sm:text-xs">${status.label}</span></div></div>`;

	const dot = readyDotClass
		? `<span class="-m-1.5 cursor-pointer rounded-full p-1.5 hover:bg-black/5" data-quick-serve-table="${id}" data-quick-serve-slot="${slotKey}" data-quick-serve="${id}" role="button" tabindex="0" aria-label="Marker ${status.label.toLowerCase()} som serveret"><span class="block h-2.5 w-2.5 rounded-full ${status.dot} ${readyDotClass}"></span></span>`
		: `<span class="h-2.5 w-2.5 shrink-0 rounded-full ${status.dot}" title="${status.label}"></span>`;

	return `<button class="table-card rounded-xl border-2 px-3 py-2 text-left shadow-sm ${status.card}" data-table-id="${id}" data-table-slot="${slotKey}">
								<div class="flex items-center justify-between"><span class="font-display flex flex-wrap items-center gap-1.5">${numberHtml} <span class="font-sans text-xs font-bold text-slate-500 sm:text-sm">· ${toQuantity(table.guests)} pax</span>${table.isWalkIn ? `<span class="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800 ring-1 ring-amber-300 sm:text-[10px]">Walk-in</span>` : ""}</span><div class="flex items-center gap-2"><span class="flex items-center gap-1 text-xs" aria-hidden="true">${extraIcons.join("")}</span>${dot}</div></div>
								${seatedBadge ? `<div>${seatedBadge}</div>` : ""}
								${details}
							</button>`;
}

function renderFinishedListAcrossSlots(slotKeys) {
	const finished = slotKeys
		.flatMap((slotK) => Object.entries(tables[slotK] || {}).map(([tableId, table]) => ({ slotKey: slotK, tableId, table })))
		.filter(({ table }) => table.completedAt)
		.sort((a, b) => b.table.completedAt - a.table.completedAt);
	if (!finished.length) return "";
	const showSlotHeaders = slotKeys.length > 1;
	const cards = finished
		.map(({ slotKey: sK, tableId, table }) => renderFinishedCard(tableId, table, sK, showSlotHeaders ? getSlotLabel(sK) : ""))
		.join("");
	return `<section class="mt-10 border-t border-slate-200 pt-6">
								<h2 class="mb-3 font-display text-2xl font-bold text-slate-400">Afsluttede borde (${finished.length})</h2>
								<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">${cards}</div>
							</section>`;
}

function renderFinishedCard(id, table, slotK = "", slotLabel = "") {
	const time = new Date(table.completedAt).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });
	return `<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
								<div class="min-w-0"><p class="truncate text-sm font-bold text-slate-600">${escapeHtml(formatTableLabel(id))}${slotLabel ? ` <span class="font-normal text-slate-400">· ${escapeHtml(slotLabel)}</span>` : ""}${table.name ? ` · ${escapeHtml(table.name)}` : ""}</p><p class="text-xs text-slate-400">${toQuantity(table.guests)} pax · afsluttet ${time}</p></div>
								<button data-reopen-table="${id}" data-reopen-slot="${slotK}" class="shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50">Genåbn</button>
							</div>`;
}

/* ----------------------------------------------------------------------------
						   KØKKEN / BAR / RUNNER
						---------------------------------------------------------------------------- */

function setView(view) {
	activeView = view;
	const isTables = view === "tables";
	const isKitchen = view === "kitchen";
	const isBar = view === "bar";
	const isRunner = view === "runner";
	const hash = isKitchen ? "#kokken" : isBar ? "#bar" : isRunner ? "#runner" : "#borde";
	if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
	tablesGrid.classList.toggle("hidden", !isTables);
	kitchenView.classList.toggle("hidden", !isKitchen);
	barView.classList.toggle("hidden", !isBar);
	runnerView.classList.toggle("hidden", !isRunner);
	statusLegend.classList.toggle("hidden", !isTables);
	document.querySelector("#paxBreakdown").classList.toggle("hidden", !isTables);
	roomHotbar.classList.toggle("hidden", !isTables);
	reservationsToggle.classList.toggle("hidden", !isTables);
	kitchenSummary.classList.remove("hidden");

	document.querySelectorAll(".view-toggle").forEach((button) => {
		const isActive = button.dataset.view === view;
		button.classList.toggle("bg-white", isActive);
		button.classList.toggle("text-slate-900", isActive);
		button.classList.toggle("shadow-sm", isActive);
		button.classList.toggle("text-slate-500", !isActive);
		button.classList.toggle("hover:text-slate-700", !isActive);
	});

	if (isKitchen) renderKitchen();
	if (isBar) renderBar();
	if (isRunner) renderRunner();
}

/* ---- Køkken ---- */

function groupPendingOrders() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const activeOrders = Object.entries(kitchenOrders)
		.filter(([, order]) => {
			if (order.status !== "pending" || !orderMatchesSelectedView(order, viewSlots)) return false;
			const menuType = getCourseKey(order.course) === "main" ? getMainMenuType(order.course) : "classic";
			return menuType === "classic" || isFeatureEnabled(menuType);
		})
		.sort(([, first], [, second]) => (first.createdAt || 0) - (second.createdAt || 0));

	const groupedOrders = new Map();
	activeOrders.forEach(([id, order]) => {
		const tableKey = String(order.tableId);
		if (!groupedOrders.has(tableKey)) {
			groupedOrders.set(tableKey, { tableId: order.tableId, room: order.room || "", note: order.note || "", courses: new Map() });
		}
		const courses = groupedOrders.get(tableKey).courses;
		const courseKey = getCourseKey(order.course);
		if (!courses.has(courseKey)) courses.set(courseKey, []);
		courses.get(courseKey).push([id, order]);
	});

	return { activeOrders, groupedOrders };
}

const COURSE_PROGRESS = {
	empty: 0,
	arrived: 1,
	drinks_served: 2,
	starter_served: 3,
	main_ordered: 4,
	main_ready: 5,
	main_served: 6,
	dessert_ordered: 7,
	dessert_ready: 8,
	dessert_served: 9,
};

function sumTablePax(tableList, predicate) {
	return tableList.filter(predicate).reduce(
		(totals, table) => {
			const pescetarian = toQuantity(table.extras?.pescetarianQuantity);
			const vegetarian = toQuantity(table.extras?.vegetarianQuantity);
			const children = toQuantity(table.extras?.childrenQuantity);
			totals.pescetarian += pescetarian;
			totals.vegetarian += vegetarian;
			totals.children += children;
			totals.classic += Math.max(0, toQuantity(table.guests) - pescetarian - vegetarian - children);
			return totals;
		},
		{ classic: 0, pescetarian: 0, vegetarian: 0, children: 0 },
	);
}

function sumTableGuests(tableList, predicate) {
	return tableList.filter(predicate).reduce((total, table) => total + toQuantity(table.guests), 0);
}

function getMenuPaxConflicts(tableEntries) {
	return tableEntries
		.map(({ tableId, table }) => {
			const menuQuantity =
				(isFeatureEnabled("pescetarian") ? toQuantity(table.extras?.pescetarianQuantity) : 0) +
				(isFeatureEnabled("vegetarian") ? toQuantity(table.extras?.vegetarianQuantity) : 0) +
				(isFeatureEnabled("children") ? toQuantity(table.extras?.childrenQuantity) : 0);
			return { tableId, table, overBy: menuQuantity - toQuantity(table.guests) };
		})
		.filter(({ overBy }) => overBy > 0);
}

function getEnabledDayPaxSummary(totals, totalGuests) {
	const parts = [`${totals.classic} klassisk`];
	let totalPax = totals.classic;
	if (isFeatureEnabled("pescetarian")) {
		parts.push(`${totals.pescetarian} pescetar`);
		totalPax += totals.pescetarian;
	}
	if (isFeatureEnabled("vegetarian")) {
		parts.push(`${totals.vegetarian} vegetar`);
		totalPax += totals.vegetarian;
	}
	if (isFeatureEnabled("children")) {
		parts.push(`${totals.children} børn`);
		totalPax += totals.children;
	}
	return { totalPax: Math.min(toQuantity(totalGuests), totalPax), parts };
}

function renderKitchenSummary() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const slotTables = viewSlots.flatMap((slotK) => Object.values(tables[slotK] || {})).filter((table) => !table.completedAt);

	const mainTotals = sumTablePax(slotTables, (table) => COURSE_PROGRESS[table.status] < COURSE_PROGRESS.main_ready);

	starterMissing.textContent = `${sumTableGuests(slotTables, (table) => COURSE_PROGRESS[table.status] < COURSE_PROGRESS.starter_served)} pax`;
	mainMissingClassic.textContent = `${mainTotals.classic} klassisk`;
	mainMissingPescetarianWrap.classList.toggle("hidden", !isFeatureEnabled("pescetarian"));
	mainMissingVegetarianWrap.classList.toggle("hidden", !isFeatureEnabled("vegetarian"));
	mainMissingChildrenWrap.classList.toggle("hidden", !isFeatureEnabled("children"));
	mainMissingPescetarian.textContent = isFeatureEnabled("pescetarian") ? `${mainTotals.pescetarian} pescetar` : "";
	mainMissingVegetarian.textContent = isFeatureEnabled("vegetarian") ? `${mainTotals.vegetarian} vegetar` : "";
	mainMissingChildren.textContent = isFeatureEnabled("children") ? `${mainTotals.children} børn` : "";
	const tilvalgTotals = {
		tilvalg1: slotTables.reduce((sum, table) => sum + toQuantity(table.extras?.tilvalg1Quantity), 0),
		tilvalg2: slotTables.reduce((sum, table) => sum + toQuantity(table.extras?.tilvalg2Quantity), 0),
		tilvalg3: slotTables.reduce((sum, table) => sum + toQuantity(table.extras?.tilvalg3Quantity), 0),
	};
	mainMissingTilvalg1.textContent = `${tilvalgTotals.tilvalg1} stk`;
	mainMissingTilvalg2.textContent = `${tilvalgTotals.tilvalg2} stk`;
	mainMissingTilvalg3.textContent = `${tilvalgTotals.tilvalg3} stk`;
	mainMissingTilvalg1Wrap.classList.toggle("hidden", !isFeatureEnabled("tilvalg1"));
	mainMissingTilvalg2Wrap.classList.toggle("hidden", !isFeatureEnabled("tilvalg2"));
	mainMissingTilvalg3Wrap.classList.toggle("hidden", !isFeatureEnabled("tilvalg3"));
	kitchenTilvalgSummary.classList.toggle("hidden", !["tilvalg1", "tilvalg2", "tilvalg3"].some((key) => isFeatureEnabled(key)));
	dessertMissing.textContent = `${sumTableGuests(slotTables, (table) => COURSE_PROGRESS[table.status] < COURSE_PROGRESS.dessert_ready)} pax`;

	const dayTableEntries = timeSlots.flatMap((slot) =>
		Object.entries(tables[slotKey(slot)] || {}).map(([tableId, table]) => ({ tableId, table })),
	);
	const dayTables = dayTableEntries.map(({ table }) => table);
	const dayTotal = sumTablePax(dayTables, () => true);
	const totalGuests = sumTableGuests(dayTables, () => true);
	const { totalPax, parts } = getEnabledDayPaxSummary(dayTotal, totalGuests);
	dayTotalPax.textContent = `${totalPax} pax (${parts.join(" · ")})`;

	const conflicts = getMenuPaxConflicts(dayTableEntries);
	menuPaxWarning.classList.toggle("hidden", conflicts.length === 0);
	if (conflicts.length) {
		const overBy = conflicts.reduce((total, conflict) => total + conflict.overBy, 0);
		const conflictLabels = conflicts.map(({ tableId, table, overBy: tableOverBy }) => {
			const label = formatTableLabel(tableId);
			const detail = label === "Intet bordnr." ? `${label} (${table.name || tableId})` : label;
			return `${detail} +${tableOverBy}`;
		});
		menuPaxWarning.textContent = `Menuvalg overstiger pax på ${conflicts.length} ${conflicts.length === 1 ? "bord" : "borde"} (${overBy} i alt): ${conflictLabels.join(", ")}. Ret menutallene i booking.`;
	} else {
		menuPaxWarning.textContent = "";
	}
}

function renderKitchen() {
	const { activeOrders, groupedOrders } = groupPendingOrders();

	renderKitchenSummary();
	kitchenCount.textContent = `${groupedOrders.size} ${groupedOrders.size === 1 ? "bord" : "borde"}`;
	emptyKitchen.classList.toggle("hidden", activeOrders.length > 0);

	kitchenOrdersElement.innerHTML = Array.from(groupedOrders.values())
		.map((group) => renderKitchenCard(group))
		.join("");

	kitchenOrdersElement
		.querySelectorAll("[data-complete-course]")
		.forEach((button) => button.addEventListener("click", () => completeCourse(button.dataset.completeTable, button.dataset.completeCourse)));
}

function renderKitchenCard(group) {
	const courseBoxes = Array.from(group.courses.entries())
		.map(([courseKey, courseOrders]) => renderKitchenCourse(group, courseKey, courseOrders))
		.join("");

	return `<article class="min-h-[260px] rounded-2xl border-slate-200 bg-white p-6 shadow-sm">
								<div class="flex items-center justify-between gap-3 border-slate-200"><h3 class="font-display text-3xl font-bold text-slate-900">${escapeHtml(formatTableLabel(group.tableId))}</h3>${group.room ? `<span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">${escapeHtml(group.room)}</span>` : ""}</div>
								<div class="mt-5 space-y-4">${courseBoxes}</div>
								${group.note ? `<p class="mt-4 border-t border-slate-200 pt-3 text-sm font-semibold text-slate-600">${escapeHtml(group.note)}</p>` : ""}
							</article>`;
}

function renderKitchenCourse(group, courseKey, courseOrders) {
	const firstOrder = courseOrders[0][1];
	const colors = {
		starter: "border-amber-300 bg-amber-50 text-amber-950",
		main: "border-sky-300 bg-sky-50 text-sky-950",
		dessert: "border-emerald-300 bg-emerald-50 text-emerald-950",
	}[courseKey];

	const isMain = courseKey === "main";
	const totalQuantity = courseOrders.reduce((total, [, order]) => total + toQuantity(order.quantity), 0);
	const mainQuantities = isMain ? getMainOrderQuantities(courseOrders) : null;

	const waitedSeconds = secondsSince(Math.min(...courseOrders.map(([, order]) => order.createdAt || Date.now())));
	const waitedMinutes = Math.floor(waitedSeconds / 60);
	const waitColors = waitedMinutes >= 20 ? "bg-rose-500 text-white" : waitedMinutes >= 10 ? "bg-yellow-500 text-white" : "bg-white/80 text-slate-700";
	const waitBadge = `<span class="rounded-full px-2 py-1 text-xs font-bold ${waitColors}">${formatDurationWithSeconds(waitedSeconds)}</span>`;

	const paxLine = isMain
		? `<p class="mt-1 text-4xl font-bold">${totalQuantity}<span class="ml-2 text-base font-normal">pax</span></p><p class="mt-2 text-base font-bold">${[
				mainQuantities.classic && `${mainQuantities.classic} klassisk`,
				mainQuantities.pescetarian && `${mainQuantities.pescetarian} pescetar`,
				mainQuantities.vegetarian && `${mainQuantities.vegetarian} vegetar`,
				mainQuantities.children && `${mainQuantities.children} børn`,
			]
				.filter(Boolean)
				.join(" · ")}</p>`
		: `<p class="mt-1 text-4xl font-bold">${totalQuantity}<span class="ml-2 text-base font-normal">pax</span></p>`;

	const tilvalgItems = isMain
		? [
					{ key: "tilvalg1", label: "Tilvalg 1", qty: toQuantity(firstOrder.tilvalg1Quantity) },
					{ key: "tilvalg2", label: "Tilvalg 2", qty: toQuantity(firstOrder.tilvalg2Quantity) },
					{ key: "tilvalg3", label: "Tilvalg 3", qty: toQuantity(firstOrder.tilvalg3Quantity) },
				].filter((item) => item.qty > 0 && isFeatureEnabled(item.key))
		: [];
	const tilvalgHtml = tilvalgItems.length
		? `<div class="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 ring-1 ring-amber-200"><p class="text-[10px] font-bold uppercase tracking-wide text-amber-700">Tilvalg</p><div class="mt-1 flex flex-wrap gap-1">${tilvalgItems
					.map(
						(item) =>
							`<span class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">${escapeHtml(item.label)} × ${item.qty}</span>`,
					)
					.join("")}</div></div>`
		: "";

	return `<div class="rounded-xl border-2 p-5 ${colors}"><div class="flex flex-wrap items-center justify-between gap-4"><div><p class="flex items-center gap-2 text-xl font-bold">${escapeHtml(mainCourseDisplayName(firstOrder.course))}${waitBadge}</p>${paxLine}${tilvalgHtml}</div><button data-complete-course="${escapeHtml(courseKey)}" data-complete-table="${escapeHtml(group.tableId)}" class="min-h-14 w-full rounded-xl bg-slate-900 px-5 py-4 text-lg font-bold text-white shadow-sm transition hover:bg-slate-700 sm:w-auto sm:min-w-32">Ready</button></div></div>`;
}

async function completeCourse(tableId, courseKey) {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const orderIds = Object.entries(kitchenOrders)
		.filter(
			([, order]) =>
				order.status === "pending" &&
				orderMatchesSelectedView(order, viewSlots) &&
				String(order.tableId) === String(tableId) &&
				getCourseKey(order.course) === courseKey &&
				(getCourseKey(order.course) !== "main" || getMainMenuType(order.course) === "classic" || isFeatureEnabled(getMainMenuType(order.course))),
		)
		.map(([id]) => id);
	for (const orderId of orderIds) await completeOrder(orderId);
}

async function completeOrder(orderId) {
	const order = kitchenOrders[orderId];
	if (!order) return;
	const slot = resolveOrderSlot(order);

	delete kitchenOrders[orderId];
	renderKitchen();
	renderTimeSlotTabs();

	if (order.readyStatus) {
		const currentTable = (tables[slot] && tables[slot][order.tableId]) || emptyTable;
		const readySince = currentTable.status === order.readyStatus ? currentTable.readySince : Date.now();
		tables[slot][order.tableId] = { ...currentTable, status: order.readyStatus, readySince };
		if (getSlotsForView(selectedSlotKey).includes(slot)) renderTables();
	}

	if (window.database) {
		const changes = { [`kitchenOrders/${orderId}`]: null };
		if (order.readyStatus) {
			changes[`tables/${slot}/${order.tableId}/status`] = order.readyStatus;
			changes[`tables/${slot}/${order.tableId}/readySince`] = tables[slot][order.tableId].readySince;
		}
		await update(ref(window.database), changes);
	}

	if (order.readyStatus) {
		await createRunnerOrder(order.tableId, order.course, order.quantity, order.note, slot);
	}
}

/* ---- Bar ---- */

function groupBarOrders() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const activeOrders = Object.entries(barOrders)
		.filter(([, order]) => orderMatchesSelectedView(order, viewSlots))
		.sort(([, first], [, second]) => (first.createdAt || 0) - (second.createdAt || 0));

	const groupedOrders = new Map();
	activeOrders.forEach(([id, order]) => {
		const tableKey = String(order.tableId);
		if (!groupedOrders.has(tableKey)) {
			groupedOrders.set(tableKey, { tableId: order.tableId, room: order.room || "", note: order.note || "", items: [] });
		}
		groupedOrders.get(tableKey).items.push([id, order]);
	});

	return { activeOrders, groupedOrders };
}

function renderBarSummary() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const activeOrders = Object.values(barOrders).filter((order) => orderMatchesSelectedView(order, viewSlots));
	const byCategory = {};
	activeOrders.forEach((order) => {
		const key = order.categoryId || "ukendt";
		if (!byCategory[key]) byCategory[key] = { name: order.categoryName || "Ukendt", count: 0 };
		byCategory[key].count += toQuantity(order.quantity);
	});
	if (!Object.keys(byCategory).length) {
		barSummary.innerHTML = "";
		return;
	}
	barSummary.innerHTML = Object.values(byCategory)
		.map(
			(entry) =>
				`<span class="rounded-full bg-violet-100 px-3 py-1.5 text-xs font-bold text-violet-900">Mangler · ${escapeHtml(entry.name)}: <strong>${entry.count}</strong></span>`,
		)
		.join("");
}

function renderBarInfo() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const slotTables = viewSlots.flatMap((slotK) => Object.values(tables[slotK] || {})).filter((table) => !table.completedAt);
	const welcomeTotal = slotTables.reduce((sum, t) => sum + toQuantity(t.extras?.welcomeDrinkQuantity), 0);
	const wineTotal = slotTables.reduce((sum, t) => sum + toQuantity(t.extras?.wineQuantity), 0);
	const pescWineTotal = slotTables.reduce((sum, t) => sum + toQuantity(t.extras?.pescetarianWineQuantity), 0);
	const chips = [];
	if (welcomeTotal)
		chips.push(
			`<span class="rounded-full bg-fuchsia-100 px-3 py-1.5 text-xs font-bold text-fuchsia-800">🥂 Velkomstdrinks: <strong>${welcomeTotal}</strong></span>`,
		);
	if (wineTotal)
		chips.push(`<span class="rounded-full bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800">🍷 Vinmenu: <strong>${wineTotal}</strong></span>`);
	if (pescWineTotal)
		chips.push(
			`<span class="rounded-full bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800">🐟🍷 Vin/pescetar: <strong>${pescWineTotal}</strong></span>`,
		);
	barInfo.innerHTML = chips.join("");
	barInfo.classList.toggle("hidden", !chips.length);
}

function renderBar() {
	const { activeOrders, groupedOrders } = groupBarOrders();
	barCount.textContent = `${groupedOrders.size} ${groupedOrders.size === 1 ? "bord" : "borde"}`;
	emptyBar.classList.toggle("hidden", activeOrders.length > 0);
	barOrdersElement.innerHTML = Array.from(groupedOrders.values())
		.map((g) => renderBarCard(g))
		.join("");
	barOrdersElement
		.querySelectorAll("[data-complete-bar-order]")
		.forEach((b) => b.addEventListener("click", () => completeBarOrder(b.dataset.completeBarOrder)));
	renderBarSummary();
	renderBarInfo();
}

function renderBarCard(group) {
	const orderSlot = group.items[0]?.[1]?.slot;
	const table = (orderSlot && tables[orderSlot] && tables[orderSlot][group.tableId]) || emptyTable;
	const extras = table.extras || {};
	const infoChips = [];
	if (toQuantity(extras.welcomeDrinkQuantity) > 0)
		infoChips.push(
			`<span class="rounded-full bg-fuchsia-100 px-2 py-1 text-[11px] font-bold text-fuchsia-800">🥂 ${toQuantity(extras.welcomeDrinkQuantity)}</span>`,
		);
	if (toQuantity(extras.wineQuantity) > 0)
		infoChips.push(
			`<span class="rounded-full bg-rose-100 px-2 py-1 text-[11px] font-bold text-rose-800">🍷 ${toQuantity(extras.wineQuantity)}</span>`,
		);
	if (toQuantity(extras.pescetarianWineQuantity) > 0)
		infoChips.push(
			`<span class="rounded-full bg-rose-100 px-2 py-1 text-[11px] font-bold text-rose-800">🐟🍷 ${toQuantity(extras.pescetarianWineQuantity)}</span>`,
		);

	const itemRows = group.items
		.map(
			([id, order]) => `<div class="flex items-center justify-between gap-2 rounded-lg bg-violet-50 px-3 py-2 ring-1 ring-violet-200">
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-bold text-slate-900">${escapeHtml(order.itemName)}</p>
								<p class="text-xs text-slate-500">${order.quantity} stk${order.categoryName ? ` · ${escapeHtml(order.categoryName)}` : ""}${order.createdAt ? ` · ${formatDurationWithSeconds(secondsSince(order.createdAt))}` : ""}</p>
							</div>
							<div class="flex shrink-0 items-center gap-1.5">
								<button type="button" data-complete-bar-order="${id}" class="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-700">Klar</button>
							</div>
						</div>`,
		)
		.join("");

	return `<article class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
					<div class="flex items-center justify-between gap-3">
						<h3 class="font-display text-3xl font-bold text-slate-900">${escapeHtml(formatTableLabel(group.tableId))}</h3>
						${group.room ? `<span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">${escapeHtml(group.room)}</span>` : ""}
					</div>
					<div class="mt-5 space-y-2">${itemRows}</div>
					${infoChips.length ? `<div class="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-3">${infoChips.join("")}</div>` : ""}
					${group.note ? `<p class="mt-3 text-sm font-semibold text-slate-600">${escapeHtml(group.note)}</p>` : ""}
				</article>`;
}

/* ---- Runner ---- */

function groupRunnerOrders() {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const allOrders = Object.entries(runnerOrders)
		.filter(([, order]) => orderMatchesSelectedView(order, viewSlots))
		.sort(([, first], [, second]) => (first.createdAt || 0) - (second.createdAt || 0));

	const activeOrders = allOrders.filter(([, order]) => {
		if (runnerFilter === "all") return true;
		const category = getCourseKey(order.course);
		if (runnerFilter === "drinks") return category === "drink";
		return category !== "drink"; // "food" = alt andet end drink
	});

	const groupedOrders = new Map();
	activeOrders.forEach(([id, order]) => {
		const tableKey = String(order.tableId);
		if (!groupedOrders.has(tableKey)) {
			groupedOrders.set(tableKey, { tableId: order.tableId, room: order.room || "", note: order.note || "", courses: new Map() });
		}
		const courses = groupedOrders.get(tableKey).courses;
		const category = getCourseKey(order.course);
		const courseKey = category; // både mad og drikke grupperes på kategori; drikkevarer samles alle under "drink"
		if (!courses.has(courseKey)) courses.set(courseKey, []);
		courses.get(courseKey).push([id, order]);
	});

	return { activeOrders, groupedOrders };
}

function renderRunner() {
	const { activeOrders, groupedOrders } = groupRunnerOrders();
	runnerCount.textContent = `${groupedOrders.size} ${groupedOrders.size === 1 ? "bord" : "borde"}`;
	emptyRunner.classList.toggle("hidden", activeOrders.length > 0);

	if (!activeOrders.length) {
		emptyRunner.textContent =
			runnerFilter === "drinks"
				? "Ingen drikkevarer klar til udbæring lige nu."
				: runnerFilter === "food"
					? "Ingen mad klar til udbæring lige nu."
					: "Ingen retter klar lige nu. Er du på den rigtige tid?";
	}

	runnerOrdersElement.innerHTML = Array.from(groupedOrders.values())
		.map((group) => renderRunnerCard(group))
		.join("");
	runnerOrdersElement
		.querySelectorAll("[data-serve-course]")
		.forEach((button) => button.addEventListener("click", () => serveRunnerCourse(button.dataset.serveTable, button.dataset.serveCourse)));

	updateRunnerFilterBar();
}

function updateRunnerFilterBar() {
	document.querySelectorAll("[data-runner-filter]").forEach((button) => {
		const isActive = button.dataset.runnerFilter === runnerFilter;
		button.className = `shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
			isActive ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
		}`;
	});
}

function renderRunnerCard(group) {
	const courseBoxes = Array.from(group.courses.entries())
		.map(([courseKey, courseOrders]) => renderRunnerCourse(group, courseKey, courseOrders))
		.join("");
	return `<article class="min-h-[220px] rounded-2xl border-slate-200 bg-white p-6 shadow-sm">
					<div class="flex items-center justify-between gap-3 border-slate-200"><h3 class="font-display text-3xl font-bold text-slate-900">${escapeHtml(formatTableLabel(group.tableId))}</h3>${group.room ? `<span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">${escapeHtml(group.room)}</span>` : ""}</div>
					<div class="mt-5 space-y-4">${courseBoxes}</div>
					${group.note ? `<p class="mt-4 border-t border-slate-200 pt-3 text-sm font-semibold text-slate-600">${escapeHtml(group.note)}</p>` : ""}
				</article>`;
}

function renderRunnerCourse(group, courseKey, courseOrders) {
	const firstOrder = courseOrders[0][1];
	const category = courseKey; // allerede normaliseret af groupRunnerOrders()
	const colors = {
		starter: "border-amber-300 bg-amber-50 text-amber-950",
		main: "border-sky-300 bg-sky-50 text-sky-950",
		dessert: "border-emerald-300 bg-emerald-50 text-emerald-950",
		drink: "border-violet-300 bg-violet-50 text-violet-950",
	}[category];

	if (category === "drink") return renderRunnerDrinksBox(group, courseOrders, colors);

	const totalQuantity = courseOrders.reduce((total, [, order]) => total + toQuantity(order.quantity), 0);

	const isMain = courseKey === "main";
	const mainQuantities = isMain ? getMainOrderQuantities(courseOrders) : null;
	const paxLine = isMain
		? `<p class="mt-2 text-base font-bold">${[
				mainQuantities.classic && `${mainQuantities.classic} klassisk`,
				mainQuantities.pescetarian && `${mainQuantities.pescetarian} pescetar`,
				mainQuantities.vegetarian && `${mainQuantities.vegetarian} vegetar`,
				mainQuantities.children && `${mainQuantities.children} børn`,
			]
				.filter(Boolean)
				.join(" · ")}</p>`
		: "";

	const waitedSeconds = secondsSince(Math.min(...courseOrders.map(([, order]) => order.createdAt || Date.now())));
	const waitedMinutes = Math.floor(waitedSeconds / 60);
	const waitColors = waitedMinutes >= 10 ? "bg-rose-500 text-white" : waitedMinutes >= 5 ? "bg-yellow-500 text-white" : "bg-white/80 text-slate-700";
	const waitBadge = `<span class="rounded-full px-2 py-1 text-xs font-bold ${waitColors}">${formatDurationWithSeconds(waitedSeconds)}</span>`;

	const unit = category === "drink" ? "stk" : "pax";

	return `<div class="rounded-xl border-2 p-5 ${colors}">
					<div class="flex flex-wrap items-center justify-between gap-4">
						<div>
							<p class="flex items-center gap-2 text-xl font-bold">${escapeHtml(mainCourseDisplayName(firstOrder.course))}${waitBadge}</p>
							<p class="mt-1 text-4xl font-bold">${totalQuantity}<span class="ml-2 text-base font-normal">${unit}</span></p>
							${paxLine}
						</div>
						<button data-serve-course="${escapeHtml(category)}" data-serve-table="${escapeHtml(group.tableId)}" class="min-h-14 w-full rounded-xl bg-slate-900 px-5 py-4 text-lg font-bold text-white shadow-sm transition hover:bg-slate-700 sm:w-auto sm:min-w-32">Kør</button>
					</div>
				</div>`;
}

function renderRunnerDrinksBox(group, courseOrders, colors) {
	// Bygger én samlet boks med alle bordets drikkevarer som en kompakt liste.
	// Hver linje viser "Varenavn · Kategorinavn" til venstre og "×N" til højre.
	// Boksen har ÉN "Kør"-knap der markerer alle bordets drikkevarer som bragt ud.
	const totalQuantity = courseOrders.reduce((total, [, order]) => total + toQuantity(order.quantity), 0);

	const waitedSeconds = secondsSince(Math.min(...courseOrders.map(([, order]) => order.createdAt || Date.now())));
	const waitedMinutes = Math.floor(waitedSeconds / 60);
	const waitColors = waitedMinutes >= 10 ? "bg-rose-500 text-white" : waitedMinutes >= 5 ? "bg-yellow-500 text-white" : "bg-white/80 text-slate-700";
	const waitBadge = `<span class="rounded-full px-2 py-1 text-xs font-bold ${waitColors}">${formatDurationWithSeconds(waitedSeconds)}</span>`;

	// Sorter varerne alfabetisk på varenavnet for konsistent rækkefølge.
	const sortedOrders = [...courseOrders].sort(([, a], [, b]) =>
		String(a.course)
			.replace(/^Drikkevare\s*·\s*/i, "")
			.localeCompare(String(b.course).replace(/^Drikkevare\s*·\s*/i, ""), "da"),
	);

	const rows = sortedOrders
		.map(([, order]) => {
			const itemName = order.course.replace(/^Drikkevare\s*·\s*/i, "");
			return `<div class="flex items-center justify-between gap-2 text-sm">
					<span class="min-w-0 truncate font-semibold text-violet-950">${escapeHtml(itemName)}</span>
					<span class="shrink-0 font-bold text-violet-900">×${toQuantity(order.quantity)}</span>
				</div>`;
		})
		.join("");

	return `<div class="rounded-xl border-2 p-4 ${colors}">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<p class="flex items-center gap-2 text-lg font-bold">🍹 Drikkevarer <span class="text-sm font-semibold opacity-70">${totalQuantity} stk</span>${waitBadge}</p>
			</div>
			<div class="mt-3 space-y-1">${rows}</div>
			<button data-serve-course="drink" data-serve-table="${escapeHtml(group.tableId)}" class="mt-4 min-h-12 w-full rounded-xl bg-slate-900 px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-slate-700 sm:w-auto sm:min-w-32">Kør</button>
		</div>`;
}

async function serveRunnerCourse(tableId, courseKey) {
	const viewSlots = getSlotsForView(selectedSlotKey);
	const orderIds = Object.entries(runnerOrders)
		.filter(
			([, order]) =>
				orderMatchesSelectedView(order, viewSlots) && String(order.tableId) === String(tableId) && getCourseKey(order.course) === courseKey,
		)
		.map(([id]) => id);
	if (!orderIds.length) return;

	const firstOrder = runnerOrders[orderIds[0]];
	const slot = resolveOrderSlot(firstOrder);
	const status = servedStatusByCourse[courseKey];

	if (status) {
		const table = (tables[slot] && tables[slot][firstOrder.tableId]) || emptyTable;
		await applyTableStatus(firstOrder.tableId, status, { guests: table.guests, note: table.note, extras: table.extras }, slot);
	} else {
		await clearRunnerOrdersFor(firstOrder.tableId, slot, courseKey);
	}
}

/* ----------------------------------------------------------------------------
						   ORDRER
						---------------------------------------------------------------------------- */

async function createKitchenOrder(tableId, quantity, note, course, readyStatus = "", slotOverride = null, menuExtras = null) {
	if (!(Number(quantity) > 0)) return;

	const timestamp = Date.now();
	const slot = slotOverride || activeTableSlotKey || selectedSlotKey;
	const order = {
		tableId: String(tableId || ""),
		slot,
		room: getRoomName(tableId),
		course,
		quantity,
		note,
		status: "pending",
		readyStatus,
		createdAt: timestamp,
	};
	if (getCourseKey(course) === "main") {
		order.tilvalg1Quantity = toQuantity(menuExtras?.tilvalg1Quantity);
		order.tilvalg2Quantity = toQuantity(menuExtras?.tilvalg2Quantity);
		order.tilvalg3Quantity = toQuantity(menuExtras?.tilvalg3Quantity);
	}

	if (window.database) {
		const orderId = push(ref(window.database, "kitchenOrders")).key;
		await update(ref(window.database), { [`kitchenOrders/${orderId}`]: order });
	} else {
		kitchenOrders[`demo-${timestamp}`] = order;
		renderKitchen();
		renderTimeSlotTabs();
	}
}

async function createCourseOrders({
	tableId,
	course,
	readyStatus,
	note,
	guests,
	pescetarianQuantity,
	vegetarianQuantity,
	childrenQuantity,
	tilvalg1Quantity,
	tilvalg2Quantity,
	tilvalg3Quantity,
	slot = null,
}) {
	pescetarianQuantity = isFeatureEnabled("pescetarian") ? toQuantity(pescetarianQuantity) : 0;
	vegetarianQuantity = isFeatureEnabled("vegetarian") ? toQuantity(vegetarianQuantity) : 0;
	childrenQuantity = isFeatureEnabled("children") ? toQuantity(childrenQuantity) : 0;
	const regularQuantity = Math.max(0, toQuantity(guests) - pescetarianQuantity - vegetarianQuantity - childrenQuantity);
	const menuExtras = { tilvalg1Quantity, tilvalg2Quantity, tilvalg3Quantity };
	await createKitchenOrder(tableId, regularQuantity, note, course, readyStatus, slot, menuExtras);
	await createKitchenOrder(tableId, pescetarianQuantity, note, `${course} · pescetarisk`, readyStatus, slot, menuExtras);
	await createKitchenOrder(tableId, vegetarianQuantity, note, `${course} · vegetarisk`, readyStatus, slot, menuExtras);
	await createKitchenOrder(tableId, childrenQuantity, note, `${course} · børnemenu`, readyStatus, slot, menuExtras);
}

async function createBarOrder(tableId, itemId, itemName, categoryId, categoryName, quantity, note, slotOverride = null) {
	const slot = slotOverride || activeTableSlotKey || selectedSlotKey;
	if (!(Number(quantity) > 0)) return;

	const timestamp = Date.now();
	const order = {
		tableId: String(tableId || ""),
		slot,
		room: getRoomName(tableId),
		itemId,
		itemName,
		categoryId,
		categoryName,
		quantity,
		note: note || "",
		createdAt: timestamp,
	};

	if (window.database) {
		const orderRef = await push(ref(window.database, "barOrders"), order);
		barOrders[orderRef.key] = order;
		renderTimeSlotTabs();
		if (activeView === "bar") renderBar();
	} else {
		barOrders[`demo-bar-${timestamp}-${Math.random().toString(36).slice(2, 6)}`] = order;
		if (activeView === "bar") renderBar();
	}
}

async function completeBarOrder(orderId) {
	const order = barOrders[orderId];
	if (!order) return;
	const slot = resolveOrderSlot(order);

	delete barOrders[orderId];
	if (activeView === "bar") renderBar();
	renderTimeSlotTabs();

	if (window.database) {
		await update(ref(window.database), { [`barOrders/${orderId}`]: null });
	}

	await createRunnerOrder(order.tableId, `Drikkevare · ${order.itemName}`, order.quantity, order.note, slot);
}

async function createRunnerOrder(tableId, course, quantity, note, slotOverride = null) {
	const slot = slotOverride || activeTableSlotKey || selectedSlotKey;
	if (!(Number(quantity) > 0)) return;

	const timestamp = Date.now();
	const order = {
		tableId: String(tableId || ""),
		slot,
		room: getRoomName(tableId),
		course,
		quantity,
		note,
		createdAt: timestamp,
	};

	if (window.database) {
		const orderId = push(ref(window.database, "runnerOrders")).key;
		await update(ref(window.database), { [`runnerOrders/${orderId}`]: order });
	} else {
		runnerOrders[`demo-runner-${timestamp}-${Math.random().toString(36).slice(2, 6)}`] = order;
		if (activeView === "runner") renderRunner();
	}
}

async function clearRunnerOrdersFor(tableId, slot, courseKey = null) {
	const changes = {};
	Object.entries(runnerOrders).forEach(([orderId, order]) => {
		const matches = orderMatchesTableInSlot(order, tableId, slot) && (!courseKey || getCourseKey(order.course) === courseKey);
		if (matches) {
			delete runnerOrders[orderId];
			changes[`runnerOrders/${orderId}`] = null;
		}
	});
	if (!Object.keys(changes).length) return;
	if (window.database) await update(ref(window.database), changes);
	if (activeView === "runner") renderRunner();
}

async function clearBarOrdersFor(tableId, slot) {
	const changes = {};
	Object.entries(barOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			delete barOrders[orderId];
			changes[`barOrders/${orderId}`] = null;
		}
	});
	if (!Object.keys(changes).length) return;
	if (window.database) await update(ref(window.database), changes);
	if (activeView === "bar") renderBar();
}

/* ----------------------------------------------------------------------------
						   BORD-MODAL + WALK-IN
						---------------------------------------------------------------------------- */

function renderBookingInfo(table) {
	const extras = table.extras || {};
	const cells = [
		["Navn", table.name || "–"],
		["Telefon", table.phone || "–"],
		["Pax", toQuantity(table.guests)],
		["Pescetar", toQuantity(extras.pescetarianQuantity), "pescetarian"],
		["Vegetar", toQuantity(extras.vegetarianQuantity), "vegetarian"],
		["Børn", toQuantity(extras.childrenQuantity), "children"],
		["Tilvalg 1", toQuantity(extras.tilvalg1Quantity), "tilvalg1"],
		["Tilvalg 2", toQuantity(extras.tilvalg2Quantity), "tilvalg2"],
		["Tilvalg 3", toQuantity(extras.tilvalg3Quantity), "tilvalg3"],
		["Vinmenu", toQuantity(extras.wineQuantity), "wine"],
		["Vinmenu/pescetar", toQuantity(extras.pescetarianWineQuantity), "pescetarianWine"],
		["Velkomstdrink", toQuantity(extras.welcomeDrinkQuantity), "welcomeDrink"],
	];
	bookingInfo.innerHTML = cells
		.map(
			([label, value, feature]) =>
				`<div ${feature ? `id="tableModalInfoFeature-${feature}"` : ""} class="${feature && !isFeatureEnabled(feature) ? "hidden" : ""}"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-400">${label}</p><p class="truncate text-sm font-bold text-slate-800" title="${escapeHtml(String(value))}">${escapeHtml(String(value))}</p></div>`,
		)
		.join("");
}

function renderBookingEditForm(table) {
	const extras = table.extras || {};
	const fields = [
		["name", "Navn", table.name || "", "text"],
		["phone", "Telefon", table.phone || "", "text"],
		["guests", "Pax", toQuantity(table.guests), "number"],
		["pescetarianQuantity", "Pescetar", toQuantity(extras.pescetarianQuantity), "number", "pescetarian"],
		["vegetarianQuantity", "Vegetar", toQuantity(extras.vegetarianQuantity), "number", "vegetarian"],
		["childrenQuantity", "Børn", toQuantity(extras.childrenQuantity), "number", "children"],
		["tilvalg1Quantity", "Tilvalg 1", toQuantity(extras.tilvalg1Quantity), "number", "tilvalg1"],
		["tilvalg2Quantity", "Tilvalg 2", toQuantity(extras.tilvalg2Quantity), "number", "tilvalg2"],
		["tilvalg3Quantity", "Tilvalg 3", toQuantity(extras.tilvalg3Quantity), "number", "tilvalg3"],
		["wineQuantity", "Vinmenu", toQuantity(extras.wineQuantity), "number", "wine"],
		["pescetarianWineQuantity", "Vinmenu/pescetar", toQuantity(extras.pescetarianWineQuantity), "number", "pescetarianWine"],
		["welcomeDrinkQuantity", "Velkomstdrink", toQuantity(extras.welcomeDrinkQuantity), "number", "welcomeDrink"],
	];
	bookingEditForm.innerHTML = fields
		.map(
			([field, label, value, type, feature]) =>
				`<div ${feature ? `id="tableModalEditFeature-${feature}"` : ""} class="${feature && !isFeatureEnabled(feature) ? "hidden" : ""}"><label class="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-400">${label}</label><input data-booking-field="${field}" type="${type}" ${type === "number" ? 'min="0" inputmode="numeric"' : ""} value="${escapeHtml(String(value))}" class="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold text-slate-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" /></div>`,
		)
		.join("");
}

function startEditingBooking() {
	renderBookingEditForm(getActiveTable());
	applyMenuFeaturesToTableModal();
	bookingInfo.classList.add("hidden");
	editBookingToggle.classList.add("hidden");
	bookingEditForm.classList.remove("hidden");
	bookingEditActions.classList.remove("hidden");
	bookingEditMessage.textContent = "";
}

function stopEditingBooking() {
	bookingInfo.classList.remove("hidden");
	editBookingToggle.classList.remove("hidden");
	bookingEditForm.classList.add("hidden");
	bookingEditActions.classList.add("hidden");
}

function updatePendingMainOrderTilvalg(tableId, slot, extras) {
	const tilvalg = {
		tilvalg1Quantity: toQuantity(extras?.tilvalg1Quantity),
		tilvalg2Quantity: toQuantity(extras?.tilvalg2Quantity),
		tilvalg3Quantity: toQuantity(extras?.tilvalg3Quantity),
	};
	const changes = {};

	Object.entries(kitchenOrders).forEach(([orderId, order]) => {
		if (order.status !== "pending" || getCourseKey(order.course) !== "main" || !orderMatchesTableInSlot(order, tableId, slot)) return;
		kitchenOrders[orderId] = { ...order, ...tilvalg };
		Object.entries(tilvalg).forEach(([field, quantity]) => {
			changes[`kitchenOrders/${orderId}/${field}`] = quantity;
		});
	});

	return changes;
}

async function saveBookingEdit() {
	if (!activeTableId) return;
	const slot = activeTableSlotKey || selectedSlotKey;
	const id = activeTableId;
	const field = (name) => bookingEditForm.querySelector(`[data-booking-field="${name}"]`)?.value ?? "";

	const guests = toQuantity(field("guests"));
	const extras = {
		pescetarianQuantity: Math.min(guests, toQuantity(field("pescetarianQuantity"))),
		vegetarianQuantity: Math.min(guests, toQuantity(field("vegetarianQuantity"))),
		childrenQuantity: Math.min(guests, toQuantity(field("childrenQuantity"))),
		tilvalg1Quantity: toQuantity(field("tilvalg1Quantity")),
		tilvalg2Quantity: toQuantity(field("tilvalg2Quantity")),
		tilvalg3Quantity: toQuantity(field("tilvalg3Quantity")),
		wineQuantity: toQuantity(field("wineQuantity")),
		pescetarianWineQuantity: toQuantity(field("pescetarianWineQuantity")),
		welcomeDrinkQuantity: toQuantity(field("welcomeDrinkQuantity")),
		drinks: getActiveTable().extras?.drinks || {},
	};
	const name = field("name").trim();
	const phone = field("phone").trim();
	const kitchenOrderChanges = updatePendingMainOrderTilvalg(id, slot, extras);

	const updatedTable = { ...getActiveTable(), name, phone, guests, extras };
	tables[slot] = { ...(tables[slot] || {}), [id]: updatedTable };

	renderBookingInfo(updatedTable);
	stopEditingBooking();
	updateGuestGuard();
	renderTables();
	if (activeView === "kitchen") renderKitchen();
	if (activeView === "bar") renderBar();
	bookingEditMessage.textContent = "Gemmer...";

	try {
		if (window.database) {
			await update(ref(window.database), {
				[`tables/${slot}/${id}/name`]: name,
				[`tables/${slot}/${id}/phone`]: phone,
				[`tables/${slot}/${id}/guests`]: guests,
				[`tables/${slot}/${id}/extras`]: extras,
				...kitchenOrderChanges,
			});
		}
		bookingEditMessage.textContent = "Booking opdateret";
	} catch (error) {
		console.error(error);
		bookingEditMessage.textContent = "Kunne ikke gemme ændringen.";
	}
}

function startEditingTableNumber() {
	if (!activeTableId) return;
	tableNumberInput.value = String(getDisplayNumber(activeTableId));
	modalTitle.classList.add("hidden");
	editTableNumberBtn.classList.add("hidden");
	tableNumberInput.classList.remove("hidden");
	tableNumberInput.focus();
	tableNumberInput.select();
}

function stopEditingTableNumber() {
	modalTitle.classList.remove("hidden");
	editTableNumberBtn.classList.remove("hidden");
	tableNumberInput.classList.add("hidden");
	tableNumberInput.value = "";
}

async function saveTableNumber() {
	if (!activeTableId) return;
	const tableId = activeTableId;
	const raw = tableNumberInput.value.trim();
	const value = raw;
	const display = value || tableId;

	try {
		if (window.database) {
			await update(ref(window.database), {
				[`settings/tableNumbers/${tableId}`]: value || null,
			});
		}
		if (value) tableNumbers[tableId] = value;
		else delete tableNumbers[tableId];
		stopEditingTableNumber();
		modalTitle.textContent = value ? `Bord ${display}` : formatTableLabel(tableId);

		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		if (!reservationsModal.classList.contains("hidden")) renderReservationsList();
		if (!settingsModal.classList.contains("hidden")) renderSettingsTableRows();
	} catch (error) {
		console.error(error);
		saveMessage.textContent = "Kunne ikke gemme bordskilt-nummer.";
	}
}

function openModal(id, slotKey) {
	activeTableId = id;
	activeTableSlotKey = slotKey || selectedSlotKey;
	const table = getActiveTable();

	modalTitle.textContent = formatTableLabel(id);
	stopEditingTableNumber();
	const currentRoom = tableRooms[String(id)] || "";
	const roomOptions = Array.from(
		new Set([...settingsRooms.map((room) => room.name), ...Object.values(tableRooms), ...(currentRoom ? [currentRoom] : [])].filter(Boolean)),
	);
	tableRoomInput.innerHTML = `<option value="" class="bg-white text-slate-900">Ikke tildelt</option>${roomOptions
		.map((room) => `<option value="${escapeHtml(room)}" class="bg-white text-slate-900">${escapeHtml(room)}</option>`)
		.join("")}`;
	tableRoomInput.value = currentRoom;
	tableRoomInput.classList.remove("hidden");

	tableNote.value = table.note || "";
	stopEditingBooking();
	renderBookingInfo(table);
	applyMenuFeaturesToTableModal();
	bookingEditMessage.textContent = "";
	renderDrinksSummary(table);

	updateStatusButtons(table.status);
	saveMessage.textContent = "";

	deleteWalkInBtn.classList.toggle("hidden", !table.isWalkIn);

	modal.classList.remove("hidden");
	modal.classList.add("flex");
}

function renderDrinksSummary(table) {
	const entries = getDrinkEntries(table);
	if (!entries.length) {
		drinksSummary.innerHTML = `<p class="text-xs text-slate-400">Ingen ekstra drikkevarer endnu.</p>`;
		return;
	}
	drinksSummary.innerHTML =
		entries
			.map(
				(entry) =>
					`<div class="flex items-center justify-between gap-2"><span class="min-w-0 truncate font-semibold text-slate-700">${escapeHtml(entry.name)} <span class="text-slate-400">· ${entry.categoryLabel}</span></span><span class="shrink-0 font-bold text-slate-900">×${entry.quantity}</span></div>`,
			)
			.join("") +
		`<div class="mt-1 border-t border-slate-200 pt-1 text-right text-xs font-bold text-slate-500">I alt: ${getDrinksTotal(table)}</div>`;
}

function openDrinksPicker() {
	if (!activeTableId) return;
	drinksPickerMessage.textContent = "";
	const table = getActiveTable();
	const drinks = getDrinks(table);
	barPickerSnapshot = JSON.parse(JSON.stringify(drinks));
	const categoriesWithSelection = drinkCategories
		.filter((category) => (drinkCatalog[category.id] || []).length > 0)
		.map((category) => category.id)
		.filter((id) => Object.values(drinks[id] || {}).some((count) => toQuantity(count) > 0));
	expandedDrinkCategory = categoriesWithSelection.length === 1 ? categoriesWithSelection[0] : null;
	renderDrinksPickerBody(table);
	drinksPickerModal.classList.remove("hidden");
	drinksPickerModal.classList.add("flex");
}
async function closeDrinksPicker() {
	if (isFlushingDrinkOrders) return;
	isFlushingDrinkOrders = true;
	drinksPickerMessage.textContent = "Sender drikkevarer til baren...";
	closeDrinksPickerButtons.forEach((button) => {
		button.disabled = true;
	});

	try {
		await flushDrinkOrdersToBar();
		drinksPickerModal.classList.add("hidden");
		drinksPickerModal.classList.remove("flex");
		drinksPickerMessage.textContent = "";
		renderDrinksSummary(getActiveTable());
	} catch (error) {
		console.error("Kunne ikke sende drikkevarebestillingen til baren:", error);
		drinksPickerMessage.textContent = `Bestillingen kunne ikke sendes: ${error.message || "kontrollér forbindelsen, og prøv igen."}`;
	} finally {
		isFlushingDrinkOrders = false;
		closeDrinksPickerButtons.forEach((button) => {
			button.disabled = false;
		});
	}
}

async function flushDrinkOrdersToBar() {
	if (!activeTableId || !barPickerSnapshot) return;
	const table = getActiveTable();
	const currentDrinks = getDrinks(table);
	const increases = [];
	const decreases = [];
	const seen = new Set();

	Object.entries(currentDrinks).forEach(([categoryId, items]) => {
		Object.entries(items || {}).forEach(([itemId, count]) => {
			seen.add(`${categoryId}:${itemId}`);
			const currentCount = toQuantity(count);
			const oldCount = toQuantity(barPickerSnapshot[categoryId]?.[itemId]);
			const delta = currentCount - oldCount;
			if (delta > 0) {
				const category = drinkCategories.find((c) => c.id === categoryId);
				const categoryName = category?.name || categoryId;
				const itemName =
					itemId === SELF_ITEM_ID ? categoryName : (drinkCatalog[categoryId] || []).find((c) => c.id === itemId)?.name || "Ukendt vare";
				increases.push({ categoryId, categoryName, itemId, itemName, quantity: delta });
			} else if (delta < 0) {
				decreases.push({ categoryId, itemId, quantity: -delta });
			}
		});
	});

	Object.entries(barPickerSnapshot).forEach(([categoryId, items]) => {
		Object.entries(items || {}).forEach(([itemId, oldRaw]) => {
			if (seen.has(`${categoryId}:${itemId}`)) return;
			const oldCount = toQuantity(oldRaw);
			if (oldCount > 0) decreases.push({ categoryId, itemId, quantity: oldCount });
		});
	});

	const slot = activeTableSlotKey || selectedSlotKey;
	const tableId = activeTableId;

	for (const d of decreases) {
		await reduceBarOrdersForItem(slot, tableId, d.categoryId, d.itemId, d.quantity);
	}
	for (const order of increases) {
		await createBarOrder(tableId, order.itemId, order.itemName, order.categoryId, order.categoryName, order.quantity, table.note, slot);
	}
	barPickerSnapshot = null;
}

function renderStepperRow(label, count, decrementKey, incrementKey) {
	return /*html*/ `<div class="flex items-center justify-between gap-1 rounded-md bg-white px-1.5 py-1.5 ring-1 ring-slate-200"><span class="min-w-0 truncate text-sm sm:text-md font-semibold text-slate-700">${escapeHtml(label)}</span><div class="flex shrink-0 items-center gap-1"><button type="button" data-drink-decrement="${decrementKey}" class="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700 transition hover:bg-slate-200" aria-label="Fjern en ${escapeHtml(label)}">−</button><span class="w-7 text-center text-base font-bold text-slate-900">${count}</span><button type="button" data-drink-increment="${incrementKey}" class="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-lg font-bold text-white transition hover:bg-slate-700" aria-label="Tilføj en ${escapeHtml(label)}">+</button></div></div>`;
}

function renderDrinksPickerBody(table) {
	const drinks = getDrinks(table);
	if (!drinkCategories.length) {
		drinksPickerBody.innerHTML = `<p class="text-sm text-slate-400">Ingen kategorier oprettet endnu. Tilføj dem under Opsætning → Drikkekort.</p>`;
		return;
	}
	drinksPickerBody.innerHTML = `
		<div class="grid grid-cols-1 gap-3 ">
			${drinkCategories
				.map((category) => {
					const items = drinkCatalog[category.id] || [];

					if (!items.length) {
						const count = toQuantity((drinks[category.id] || {})[SELF_ITEM_ID]);
						const key = `${category.id}:${SELF_ITEM_ID}`;
						return renderStepperRow(category.name, count, key, key);
					}

					const isExpanded = expandedDrinkCategory === category.id;
					const categoryTotal = getCategoryTotal(table, category.id);
					const rows = items
						.map((item) => {
							const count = toQuantity((drinks[category.id] || {})[item.id]);
							const key = `${category.id}:${item.id}`;
							return renderStepperRow(item.name, count, key, key);
						})
						.join("");

					return /*html*/ `<div class="rounded-lg ${isExpanded ? "bg-slate-50" : ""}">
													<button type="button" data-category-toggle="${category.id}" class="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left rounded-2xl  bg-slate-50">
														<span class="text-md font-bold text-slate-700">${escapeHtml(category.name)}</span>
														<span class="flex shrink-0 items-center gap-1.5">
															${categoryTotal > 0 ? `<span class="rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">${categoryTotal}</span>` : ""}
															<span class="text-xs text-slate-400">${isExpanded ? "▾" : "▸"}</span>
														</span>
													</button>
													${isExpanded ? `<div class="grid grid-cols-1 gap-1 sm:grid-cols-2 px-2 pb-2">${rows}</div>` : ""}
												</div>`;
				})
				.join("")}
		</div>`;

	drinksPickerBody.querySelectorAll("[data-category-toggle]").forEach((button) =>
		button.addEventListener("click", () => {
			const id = button.dataset.categoryToggle;
			expandedDrinkCategory = expandedDrinkCategory === id ? null : id;
			renderDrinksPickerBody(getActiveTable());
		}),
	);
	drinksPickerBody
		.querySelectorAll("[data-drink-increment]")
		.forEach((button) => button.addEventListener("click", () => adjustDrinkItem(...button.dataset.drinkIncrement.split(":"), 1)));
	drinksPickerBody
		.querySelectorAll("[data-drink-decrement]")
		.forEach((button) => button.addEventListener("click", () => adjustDrinkItem(...button.dataset.drinkDecrement.split(":"), -1)));
}

async function adjustDrinkItem(categoryKey, itemId, delta) {
	const table = getActiveTable();
	const current = toQuantity((getDrinks(table)[categoryKey] || {})[itemId]);
	await setDrinkItemCount(categoryKey, itemId, current + delta);
}

async function setDrinkItemCount(categoryKey, itemId, nextCount) {
	if (!activeTableId) return;
	const slot = activeTableSlotKey || selectedSlotKey;
	const id = activeTableId;
	const table = getActiveTable();
	const drinks = { ...getDrinks(table) };
	const categoryItems = { ...(drinks[categoryKey] || {}) };
	const quantity = Math.max(0, toQuantity(nextCount));
	if (quantity > 0) categoryItems[itemId] = quantity;
	else delete categoryItems[itemId];
	drinks[categoryKey] = categoryItems;

	const updatedTable = { ...table, extras: { ...(table.extras || {}), drinks } };
	tables[slot] = { ...(tables[slot] || {}), [id]: updatedTable };

	if (!drinksPickerModal.classList.contains("hidden")) renderDrinksPickerBody(updatedTable);
	renderDrinksSummary(updatedTable);
	renderTables();

	try {
		if (window.database) await update(ref(window.database), { [`tables/${slot}/${id}/extras/drinks/${categoryKey}`]: categoryItems });
	} catch (error) {
		console.error(error);
	}
}

async function reduceBarOrdersForItem(slot, tableId, categoryId, itemId, amount) {
	if (amount <= 0) return;
	let remaining = amount;
	const matching = Object.entries(barOrders)
		.filter(([, o]) => o.slot === slot && String(o.tableId) === String(tableId) && o.categoryId === categoryId && o.itemId === itemId)
		.sort(([, a], [, b]) => (b.createdAt || 0) - (a.createdAt || 0));

	const changes = {};
	for (const [orderId, order] of matching) {
		if (remaining <= 0) break;
		const qty = toQuantity(order.quantity);
		if (qty <= remaining) {
			delete barOrders[orderId];
			changes[`barOrders/${orderId}`] = null;
			remaining -= qty;
		} else {
			const newQty = qty - remaining;
			barOrders[orderId] = { ...order, quantity: newQty };
			changes[`barOrders/${orderId}/quantity`] = newQty;
			remaining = 0;
		}
	}

	if (!Object.keys(changes).length) return;
	if (window.database) await update(ref(window.database), changes);
	if (activeView === "bar") renderBar();
	renderTimeSlotTabs();
}

/* ---- Walk-in hjælpere ---- */

function isTableInUse(slot, tableId) {
	return Boolean((tables[slot] || {})[tableId]);
}

function populateWalkInTableOptions() {
	const options = getAllKnownTableIds()
		.map(
			(id) =>
				`<option value="${escapeHtml(id)}">${escapeHtml(formatTableLabel(id))}${!tableNumbers[id] ? ` · ${escapeHtml(id)}` : ""}${tableRooms[id] ? ` · ${escapeHtml(tableRooms[id])}` : ""}</option>`,
		)
		.join("");
	walkInTable.innerHTML = `<option value="">— Intet bordnr. —</option>${options}<option value="__new_table__">Nyt bord...</option>`;
}

function openWalkIn() {
	walkInSlot.value = selectedSlotLabel() || timeSlots[0] || "";

	populateWalkInTableOptions();
	renderWalkInRoomOptions();
	walkInTable.value = "";
	walkInNewTableNumber.value = "";
	walkInNewTableNumber.classList.add("hidden");
	walkInRoom.value = "";

	walkInName.value = "";
	walkInPax.value = 2;
	walkInPescetar.value = 0;
	walkInVegetarian.value = 0;
	walkInChildren.value = 0;
	walkInTilvalg1.value = 0;
	walkInTilvalg2.value = 0;
	walkInTilvalg3.value = 0;
	walkInWelcomeDrink.value = 0;
	walkInWine.value = 0;
	walkInPescWine.value = 0;
	walkInNote.value = "";
	walkInMessage.textContent = "";
	applyMenuFeaturesToWalkIn();

	walkInModal.classList.remove("hidden");
	walkInModal.classList.add("flex");
	setTimeout(() => walkInTable.focus(), 100);
}

function closeWalkInForm() {
	walkInModal.classList.add("hidden");
	walkInModal.classList.remove("flex");
	walkInMessage.textContent = "";
}

async function saveWalkIn() {
	walkInMessage.textContent = "";

	const time = walkInSlot.value.trim();
	const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
	if (!match) {
		walkInMessage.textContent = "Indtast et gyldigt tidspunkt i 24-timers format, fx 18:15.";
		return;
	}
	const normalizedTime = `${match[1]}:${match[2]}`;
	const slot = slotKey(normalizedTime);
	const nextTimeSlots = Array.from(new Set([...timeSlots, normalizedTime])).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
	const matchingViewGroup = viewGroups.find((group) => {
		if (group.fromTime && group.toTime) {
			const minutes = timeToMinutes(normalizedTime);
			return minutes >= timeToMinutes(group.fromTime) && minutes < timeToMinutes(group.toTime);
		}
		return group.slots?.some((groupSlot) => slotKey(groupSlot) === slot);
	});
	const nextViewGroups = matchingViewGroup ? viewGroups : [...viewGroups, { key: `walkin_${slot}`, label: normalizedTime, slots: [slot] }];
	const targetView = matchingViewGroup?.key || nextViewGroups[nextViewGroups.length - 1]?.key || slot;

	const tableChoice = walkInTable.value;
	const isNewNumber = tableChoice === "__new_table__";
	const rawNewNumber = walkInNewTableNumber.value.trim();
	if (isNewNumber && !rawNewNumber) {
		walkInMessage.textContent = "Indtast et bordnummer eller vælg uden bordnummer.";
		walkInNewTableNumber.focus();
		return;
	}

	const name = walkInName.value.trim();
	if (!name) {
		walkInMessage.textContent = "Indtast et navn — det bruges til at finde bordet ved betaling.";
		walkInName.focus();
		return;
	}

	const guests = toQuantity(walkInPax.value);
	if (guests < 1) {
		walkInMessage.textContent = "Antal gæster skal være mindst 1.";
		return;
	}

	let tableId;
	if (isNewNumber) {
		tableId = rawNewNumber.replace(/[.#$/\[\]]/g, "_");
		if (!tableId) {
			walkInMessage.textContent = "Bordnummeret skal indeholde mindst ét gyldigt tegn.";
			return;
		}
	} else if (tableChoice) {
		tableId = tableChoice;
	} else {
		tableId = `walkin_${slot}_${Date.now()}`;
	}

	if (isTableInUse(slot, tableId) && !confirm("Bordet har allerede en booking i dette tidsrum — overskriv?")) {
		return;
	}

	const pescetar = Math.min(guests, toQuantity(walkInPescetar.value));
	const vegetarian = Math.min(guests, toQuantity(walkInVegetarian.value));
	const children = Math.min(guests, toQuantity(walkInChildren.value));
	const welcomeDrink = toQuantity(walkInWelcomeDrink.value);
	const wine = toQuantity(walkInWine.value);
	const pescWine = toQuantity(walkInPescWine.value);
	const tilvalg1 = toQuantity(walkInTilvalg1.value);
	const tilvalg2 = toQuantity(walkInTilvalg2.value);
	const tilvalg3 = toQuantity(walkInTilvalg3.value);
	const note = walkInNote.value.trim();
	const tableData = {
		name,
		phone: "",
		guests,
		note,
		extras: {
			pescetarianQuantity: pescetar,
			vegetarianQuantity: vegetarian,
			childrenQuantity: children,
			tilvalg1Quantity: tilvalg1,
			tilvalg2Quantity: tilvalg2,
			tilvalg3Quantity: tilvalg3,
			wineQuantity: wine,
			pescetarianWineQuantity: pescWine,
			welcomeDrinkQuantity: welcomeDrink,
			drinks: {},
		},
		status: "empty",
		seatedAt: null,
		readySince: null,
		completedAt: null,
		isWalkIn: true,
	};
	const nextTableNumbers = { ...tableNumbers };
	const nextTableRooms = { ...tableRooms };
	if (isNewNumber) nextTableNumbers[tableId] = rawNewNumber;
	if (walkInRoom.value) nextTableRooms[tableId] = walkInRoom.value;
	else delete nextTableRooms[tableId];
	const nextTables = { ...tables, [slot]: { ...(tables[slot] || {}), [tableId]: tableData } };

	try {
		if (window.database) {
			const changes = {
				[`tables/${slot}/${tableId}`]: tableData,
				[`settings/tableNumbers/${tableId}`]: nextTableNumbers[tableId] || null,
				[`settings/tableRooms/${tableId}`]: nextTableRooms[tableId] || null,
				"settings/timeSlots": nextTimeSlots,
			};
			if (!matchingViewGroup) changes["settings/viewGroups"] = nextViewGroups;
			await update(ref(window.database), changes);
		}

		timeSlots = nextTimeSlots;
		if (!matchingViewGroup) {
			viewGroups = nextViewGroups;
			hasSavedViewGroups = true;
		}
		tables = nextTables;
		tableNumbers = nextTableNumbers;
		tableRooms = nextTableRooms;
		if (activeView !== "tables") setView("tables");
		if (targetView !== selectedSlotKey) {
			selectedSlotKey = targetView;
		}
		renderTimeSlotTabs();
		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		closeWalkInForm();
		closeReservations();
	} catch (error) {
		console.error(error);
		walkInMessage.textContent = "Kunne ikke oprette bordet. Tjek Firebase.";
	}
}

async function deleteWalkInTable() {
	if (!activeTableId) return;
	const table = getActiveTable();
	if (!table.isWalkIn) return;

	if (!window.confirm(`Fjern walk-in bord ${formatTableLabel(activeTableId)}? Data kan ikke gendannes.`)) return;

	const slot = activeTableSlotKey || selectedSlotKey;
	const tableId = activeTableId;
	const changes = {
		[`tables/${slot}/${tableId}`]: null,
	};
	const kitchenOrderIds = [];
	const barOrderIds = [];
	const runnerOrderIds = [];

	Object.entries(kitchenOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			kitchenOrderIds.push(orderId);
			changes[`kitchenOrders/${orderId}`] = null;
		}
	});
	Object.entries(barOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			barOrderIds.push(orderId);
			changes[`barOrders/${orderId}`] = null;
		}
	});
	Object.entries(runnerOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			runnerOrderIds.push(orderId);
			changes[`runnerOrders/${orderId}`] = null;
		}
	});

	const existsInAnotherSlot = Object.entries(tables).some(([slotKeyValue, slotTables]) => slotKeyValue !== slot && Boolean(slotTables?.[tableId]));
	if (!existsInAnotherSlot) {
		changes[`settings/tableNumbers/${tableId}`] = null;
		changes[`settings/tableRooms/${tableId}`] = null;
	}

	try {
		if (window.database) await update(ref(window.database), changes);
		if (tables[slot]) delete tables[slot][tableId];
		kitchenOrderIds.forEach((orderId) => delete kitchenOrders[orderId]);
		barOrderIds.forEach((orderId) => delete barOrders[orderId]);
		runnerOrderIds.forEach((orderId) => delete runnerOrders[orderId]);
		if (!existsInAnotherSlot) {
			delete tableNumbers[tableId];
			delete tableRooms[tableId];
		}
		closeModal();
		renderTables();
		renderKitchen();
		renderBar();
		renderRunner();
		renderTimeSlotTabs();
		if (!existsInAnotherSlot) {
			renderSettingsTableRows();
			renderTablePaxSummary();
		}
	} catch (error) {
		console.error(error);
		saveMessage.textContent = "Kunne ikke slette walk-in bordet.";
	}
}

/* ---- Drikkekort-editor ---- */

function openDrinkCatalogEditor() {
	renderDrinkCatalogEditor();
	drinkCatalogModal.classList.remove("hidden");
	drinkCatalogModal.classList.add("flex");
}
function closeDrinkCatalogEditor() {
	drinkCatalogModal.classList.add("hidden");
	drinkCatalogModal.classList.remove("flex");
}

function renderDrinkCatalogEditor() {
	const categoryRows = drinkCategories
		.map((category, categoryIndex) => {
			const items = drinkCatalog[category.id] || [];
			const itemRows = items.length
				? items
						.map(
							(
								item,
								itemIndex,
							) => /*html*/ `<div class="flex items-center justify-between gap-1 rounded-md bg-slate-50 px-1.5 py-1"><div class="flex min-w-0 items-center gap-1"><div class="flex shrink-0 flex-col gap-0.5">
															<button type="button" data-move-item="${category.id}:${item.id}:up" ${itemIndex === 0 ? "disabled" : ""} class="flex h-3.5 w-4 items-center justify-center rounded-sm bg-slate-200 text-[8px] leading-none text-slate-600 hover:bg-slate-300 disabled:opacity-25 disabled:pointer-events-none" aria-label="Flyt ${escapeHtml(item.name)} op">▲</button>
															<button type="button" data-move-item="${category.id}:${item.id}:down" ${itemIndex === items.length - 1 ? "disabled" : ""} class="flex h-3.5 w-4 items-center justify-center rounded-sm bg-slate-200 text-[8px] leading-none text-slate-600 hover:bg-slate-300 disabled:opacity-25 disabled:pointer-events-none" aria-label="Flyt ${escapeHtml(item.name)} ned">▼</button>
														</div><span class="min-w-0 truncate text-xs text-slate-700">${escapeHtml(item.name)}</span></div><button type="button" data-remove-catalog-item="${category.id}:${item.id}" class="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50">Fjern</button></div>`,
						)
						.join("")
				: /*html*/ `<p class="text-[11px] text-slate-400">Ingen varer – kategorien er selv varen, og tjenerne får en +/- direkte på den.</p>`;
			return /*html*/ `<div class="rounded-lg border border-slate-200 p-2.5" data-category-section="${category.id}">
										<div class="mb-1.5 flex items-center gap-1.5">
											<div class="flex shrink-0 flex-col gap-0.5">
												<button type="button" data-move-category="${category.id}:up" ${categoryIndex === 0 ? "disabled" : ""} class="flex h-4 w-5 items-center justify-center rounded bg-slate-100 text-[9px] leading-none text-slate-600 hover:bg-slate-200 disabled:opacity-25 disabled:pointer-events-none" aria-label="Flyt ${escapeHtml(category.name)} op">▲</button>
												<button type="button" data-move-category="${category.id}:down" ${categoryIndex === drinkCategories.length - 1 ? "disabled" : ""} class="flex h-4 w-5 items-center justify-center rounded bg-slate-100 text-[9px] leading-none text-slate-600 hover:bg-slate-200 disabled:opacity-25 disabled:pointer-events-none" aria-label="Flyt ${escapeHtml(category.name)} ned">▼</button>
											</div>
											<input data-category-name="${category.id}" type="text" value="${escapeHtml(category.name)}" class="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-sm font-bold text-slate-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" aria-label="Kategorinavn" />
											<button type="button" data-remove-category="${category.id}" class="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50">Fjern kategori</button>
										</div>
										<div class="grid grid-cols-2 gap-1">${itemRows}</div>
										<div class="mt-1.5 flex gap-1.5">
											<input data-catalog-input="${category.id}" type="text" placeholder="Fx Coca-Cola 0,33L" class="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" />
											<button type="button" data-catalog-add="${category.id}" class="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-700">Tilføj vare</button>
										</div>
									</div>`;
		})
		.join("");

	drinkCatalogSections.innerHTML = /*html*/ `
								<div class="flex gap-1.5">
									<input id="newCategoryInput" type="text" placeholder="Ny kategori, fx Cocktails" class="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" />
									<button id="addCategoryButton" type="button" class="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-bold text-white hover:bg-slate-700">Tilføj kategori</button>
								</div>
								${categoryRows}
							`;

	const newCategoryInput = document.querySelector("#newCategoryInput");
	const submitNewCategory = () => {
		const name = newCategoryInput.value.trim();
		if (!name) return;
		addCategory(name);
		newCategoryInput.value = "";
	};
	document.querySelector("#addCategoryButton").addEventListener("click", submitNewCategory);
	newCategoryInput.addEventListener("keydown", (event) => {
		if (event.key === "Enter") {
			event.preventDefault();
			submitNewCategory();
		}
	});

	drinkCatalogSections.querySelectorAll("[data-category-name]").forEach((input) => {
		const commit = () => {
			const name = input.value.trim();
			if (name) renameCategory(input.dataset.categoryName, name);
			else input.value = drinkCategories.find((category) => category.id === input.dataset.categoryName)?.name || "";
		};
		input.addEventListener("blur", commit);
		input.addEventListener("keydown", (event) => {
			if (event.key === "Enter") {
				event.preventDefault();
				input.blur();
			}
		});
	});
	drinkCatalogSections.querySelectorAll("[data-remove-category]").forEach((button) =>
		button.addEventListener("click", () => {
			if (confirm("Fjern denne kategori og alle dens varer fra drikkekortet?")) removeCategory(button.dataset.removeCategory);
		}),
	);
	drinkCatalogSections.querySelectorAll("[data-move-category]").forEach((button) =>
		button.addEventListener("click", () => {
			const [categoryId, direction] = button.dataset.moveCategory.split(":");
			moveCategory(categoryId, direction);
		}),
	);
	drinkCatalogSections.querySelectorAll("[data-catalog-add]").forEach((button) => {
		const categoryId = button.dataset.catalogAdd;
		const input = drinkCatalogSections.querySelector(`[data-catalog-input="${categoryId}"]`);
		const submit = () => {
			const name = input.value.trim();
			if (!name) return;
			addCatalogItem(categoryId, name);
			input.value = "";
		};
		button.addEventListener("click", submit);
		input.addEventListener("keydown", (event) => {
			if (event.key === "Enter") {
				event.preventDefault();
				submit();
			}
		});
	});
	drinkCatalogSections.querySelectorAll("[data-remove-catalog-item]").forEach((button) =>
		button.addEventListener("click", () => {
			const [categoryId, itemId] = button.dataset.removeCatalogItem.split(":");
			removeCatalogItem(categoryId, itemId);
		}),
	);
	drinkCatalogSections.querySelectorAll("[data-move-item]").forEach((button) =>
		button.addEventListener("click", () => {
			const [categoryId, itemId, direction] = button.dataset.moveItem.split(":");
			moveCatalogItem(categoryId, itemId, direction);
		}),
	);
}

function moveArrayItem(array, index, direction) {
	const targetIndex = index + (direction === "up" ? -1 : 1);
	if (targetIndex < 0 || targetIndex >= array.length) return array;
	const reordered = [...array];
	[reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
	return reordered;
}
async function moveCategory(categoryId, direction) {
	const index = drinkCategories.findIndex((category) => category.id === categoryId);
	if (index === -1) return;
	drinkCategories = moveArrayItem(drinkCategories, index, direction);
	renderDrinkCatalogEditor();
	await saveDrinkCategories();
}
async function moveCatalogItem(categoryId, itemId, direction) {
	const items = drinkCatalog[categoryId] || [];
	const index = items.findIndex((item) => item.id === itemId);
	if (index === -1) return;
	const reordered = moveArrayItem(items, index, direction);
	drinkCatalog = { ...drinkCatalog, [categoryId]: reordered };
	renderDrinkCatalogEditor();
	try {
		if (window.database) await update(ref(window.database), { [`settings/drinkCatalog/${categoryId}`]: reordered });
	} catch (error) {
		console.error(error);
	}
}

async function saveDrinkCategories() {
	try {
		if (window.database) await update(ref(window.database), { "settings/drinkCategories": drinkCategories });
	} catch (error) {
		console.error(error);
	}
}
async function addCategory(name) {
	drinkCategories = [...drinkCategories, { id: generateCatalogItemId(), name }];
	renderDrinkCatalogEditor();
	await saveDrinkCategories();
}
async function renameCategory(categoryId, name) {
	drinkCategories = drinkCategories.map((category) => (category.id === categoryId ? { ...category, name } : category));
	await saveDrinkCategories();
}
async function removeCategory(categoryId) {
	drinkCategories = drinkCategories.filter((category) => category.id !== categoryId);
	const { [categoryId]: _removed, ...remainingCatalog } = drinkCatalog;
	drinkCatalog = remainingCatalog;
	renderDrinkCatalogEditor();
	try {
		if (window.database)
			await update(ref(window.database), {
				"settings/drinkCategories": drinkCategories,
				[`settings/drinkCatalog/${categoryId}`]: null,
			});
	} catch (error) {
		console.error(error);
	}
}
async function addCatalogItem(categoryId, name) {
	const items = [...(drinkCatalog[categoryId] || []), { id: generateCatalogItemId(), name }];
	drinkCatalog = { ...drinkCatalog, [categoryId]: items };
	renderDrinkCatalogEditor();
	try {
		if (window.database) await update(ref(window.database), { [`settings/drinkCatalog/${categoryId}`]: items });
	} catch (error) {
		console.error(error);
	}
}
async function removeCatalogItem(categoryId, itemId) {
	const items = (drinkCatalog[categoryId] || []).filter((item) => item.id !== itemId);
	drinkCatalog = { ...drinkCatalog, [categoryId]: items };
	renderDrinkCatalogEditor();
	try {
		if (window.database) await update(ref(window.database), { [`settings/drinkCatalog/${categoryId}`]: items });
	} catch (error) {
		console.error(error);
	}
}

/* ---- Guide-modal ---- */

const GUIDE_SECTIONS = [
	{
		id: "hjemmeskaerm",
		label: "📱 Hjemmeskærm",
		html: `
            <div class="space-y-4">
                <h3 class="mb-2 font-display text-xl font-bold text-slate-900">Føj appen til hjemmeskærmen</h3>
                <p class="text-sm text-slate-600">
                    Så åbner appen uden browserens adressefelt — som en rigtig app. Genvejen skal laves på
                    <strong>hver telefon/tablet</strong>, da den ikke følger brugeren.
                </p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800"> iPhone / iPad — Safari</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Åbn <strong>Safari</strong> og gå til appens adresse.</li>
                        <li><strong>2.</strong> Tryk på <strong>Del-ikonet</strong> (firkant med pil op) nederst på skærmen.</li>
                        <li><strong>3.</strong> Scroll ned og vælg <strong>"Føj til hjemmeskærm"</strong>.</li>
                        <li><strong>4.</strong> Giv den et navn (fx <em>Hestkøbgaard</em>) og tryk <strong>Tilføj</strong>.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">🤖 Android — Chrome</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Åbn <strong>Chrome</strong> og gå til appens adresse.</li>
                        <li><strong>2.</strong> Tryk på <strong>de tre prikker</strong> øverst til højre.</li>
                        <li><strong>3.</strong> Vælg <strong>"Føj til startskærm"</strong> (eller <em>"Installér app"</em>).</li>
                        <li><strong>4.</strong> Tryk <strong>Tilføj</strong>.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">🤖 Android — Samsung Internet</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Åbn <strong>Samsung Internet</strong> og gå til appens adresse.</li>
                        <li><strong>2.</strong> Tryk på <strong>menu-ikonet</strong> nederst.</li>
                        <li><strong>3.</strong> Vælg <strong>"Tilføj side til"</strong> → <strong>"Startskærm"</strong>.</li>
                    </ol>
                </div>

                <div class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <p class="font-bold">Godt at vide</p>
                    <ul class="mt-1 space-y-1">
                        <li>• Appen virker <strong>ikke offline</strong> — den henter data fra Firebase, så der skal være internet.</li>
                        <li>• Genvejen skal laves på hver enhed — den følger ikke brugeren.</li>
                    </ul>
                </div>
            </div>`,
	},
	{
		id: "overblik",
		label: "Overblik",
		html: `
            <div class="space-y-5">
                <p class="text-sm text-slate-600">
                    Værten tager imod gæsterne. Derefter hjælper tjenerne i fællesskab med hele bordforløbet. Bar og køkken klargør bestillinger; Runner er appens kø for det, der skal hentes og serveres.
                </p>

                <div class="overflow-x-auto rounded-xl border border-slate-200">
                    <table class="w-full text-left text-xs sm:text-sm">
                        <thead class="bg-slate-100 text-slate-700">
                            <tr>
                                <th class="px-3 py-2 font-bold">Funktion</th>
                                <th class="px-3 py-2 font-bold">Ansvar</th>
                                <th class="px-3 py-2 font-bold">App-visning</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            <tr><td class="px-3 py-2 font-bold">🎩 Vært</td><td class="px-3 py-2">Ved indgangen</td><td class="px-3 py-2">📅 Find en reservation</td></tr>
                            <tr><td class="px-3 py-2 font-bold">🍽️ Tjenerteam</td><td class="px-3 py-2">Bestiller, rydder, henter og serverer i fællesskab</td><td class="px-3 py-2">🍽️ Borde og 🏃 Runner</td></tr>
                            <tr><td class="px-3 py-2 font-bold">🍹 Bar</td><td class="px-3 py-2">I baren</td><td class="px-3 py-2">🍹 Bar</td></tr>
                            <tr><td class="px-3 py-2 font-bold">👨‍🍳 Køkken</td><td class="px-3 py-2">I køkkenet</td><td class="px-3 py-2">👨‍🍳 Køkken</td></tr>
                        </tbody>
                    </table>
                </div>

                <div>
                    <h3 class="mb-2 font-display text-xl font-bold text-slate-900">Det store flow</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Vært byder velkommen, markerer gæsterne <em>Ankommet</em> og viser dem til bordet.</li>
                        <li><strong>2.</strong> Tjenerne åbner bordet, tjekker forudbestilte drikkevarer og bestiller eventuelle ekstra drikkevarer.</li>
                        <li><strong>3.</strong> Baren trykker <em>Klar</em>, når drikkevarerne er klar til afhentning. De sendes automatisk til Runner.</li>
                        <li><strong>4.</strong> Når alle drikkevarer er serveret, trykker en tjener <em>Drikkevarer serveret</em>.</li>
                        <li><strong>5.</strong> Tjenerne serverer brød og smør og derefter forret. Forretten ligger i Runner-køen; den tjener, der afleverer den, trykker <em>Kør</em>.</li>
                        <li><strong>6.</strong> Når en tjener rydder forretten, bestiller vedkommende <em>Bestil hovedret</em>. Køkkenet trykker <em>Ready</em>, når maden er klar; ordren går til Runner-køen.</li>
                        <li><strong>7.</strong> Bordkortet blinker, når maden er klar. Tjek bookingens forudbestillinger: Er der bestilt vinmenu til hovedretten, skal vinen også serveres. En tjener henter og serverer maden og markerer afleveringen med <em>Kør</em> i Runner.</li>
                        <li><strong>8.</strong> Gentag bestilling, tilberedning og udlevering for dessert.</li>
                        <li><strong>9.</strong> Efter betaling trykker tjeneren <em>Afslut bord</em>.</li>
                    </ol>
                </div>

                <div class="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
                    <p class="font-bold">Bordstørrelser til opsætning</p>
                    <p class="mt-1">Under statuslegenden findes en sammenklappet oversigt <strong>🪑 Bordstørrelser til opsætning</strong>. Fold den ud for at se antal borde fordelt på gæsteantal for hvert importeret tidspunkt. Brug den når I sætter borde frem og dækker.</p>
                </div>

                <div class="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
                    <p class="font-bold">Walk-in borde</p>
                    <p class="mt-1">Kommer der gæster uden reservation, åbner værten <strong>📅 Find en reservation</strong> og trykker <strong>+ Tilføj walk-in</strong>. Indtast selv tidspunktet i 24-timers format, fx 18:15, og udfyld bord, navn og antal gæster.</p>
                </div>

                <div class="rounded-xl bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200">
                    <p class="font-bold">Undervejs: Ekstra drikkevarer</p>
                    <p class="mt-1">En tjener tilføjer varer fra bordets modal → baren gør ordren klar → den vises i Runner → en tjener henter og serverer ordren og trykker <em>Kør</em>.</p>
                </div>
            </div>`,
	},
	{
		id: "vaert",
		label: "🎩 Vært",
		html: `
            <div class="space-y-4">
                <p class="text-sm font-bold text-rose-700">Står ved indgangen og tager imod gæsterne.</p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Gæster med reservation</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Åbn <strong>📅 Find en reservation</strong> (den runde knap i højre side).</li>
                        <li><strong>2.</strong> Søg på gæstens navn — søgningen dækker automatisk alle tidsfaner.</li>
                        <li><strong>3.</strong> Tryk <strong>Ankommet</strong> ud for reservationen.</li>
                        <li><strong>4.</strong> Før gæsterne til bordet og sig velkommen.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Gæster uden reservation (walk-in)</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Åbn <strong>📅 Find en reservation</strong>.</li>
                        <li><strong>2.</strong> Tryk <strong>+ Tilføj walk-in</strong> øverst.</li>
                        <li><strong>3.</strong> Indtast tidspunktet frit i 24-timers format, og vælg bord og gæstens navn.</li>
                        <li><strong>4.</strong> Indtast antal pax (og evt. pescetarer, velkomstdrink, vinmenu).</li>
                        <li><strong>5.</strong> Tryk <strong>Opret bord</strong>, og markér derefter gæsterne ankommet i reservationslisten.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Godt at vide</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Kontrollér bordets lokale og nummer, hvis de vises, inden gæsterne føres til bordet.</li>
                        <li>• Walk-in borde kan fjernes igen ved at åbne bordet og trykke "Fjern walk-in bord" nederst.</li>
                        <li>• Under rush: dobbelttjek bordet og tidspunktet med gæsterne.</li>
                    </ul>
                </div>

                <div class="rounded-xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">
                    Du er færdig med din opgave, når bordet står som <strong>RØDT</strong> i oversigten.
                </div>
            </div>`,
	},
	{
		id: "omraade",
		label: "🍽️ Tjenerteam",
		html: `
            <div class="space-y-4">
                <p class="text-sm font-bold text-amber-700">Alle tjenere hjælper med hele bordforløbet: bestillinger, afrydning, afhentning og servering.</p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Når gæsterne ankommer</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Se på bordkortet, om gæsterne er markeret <strong>Ankommet</strong>.</li>
                        <li>• Åbn bordet og tjek bookingoplysningerne for forudbestilte drikkevarer, fx vinmenu.</li>
                        <li>• Server forudbestilte drikkevarer uden at bestille dem igen. Tjenerne kan på skift tilføje ekstra drikkevarer via <strong>+ Tilføj drikkevarer</strong>.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Drikkevarer og forret</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Vælg ekstra varer med <strong>+/−</strong>, og tryk <strong>Færdig (send til bar)</strong>.</li>
                        <li>• Baren trykker <strong>Klar</strong>, når ordren kan hentes; den bliver derefter synlig i Runner.</li>
                        <li>• Når alle drikkevarer er serveret, trykker en tjener <strong>Drikkevarer serveret</strong>.</li>
                        <li>• Tjenerne serverer brød og smør og derefter forretten. Den tjener, der afleverer forretten, markerer den i Runner-køen.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Hovedret og dessert</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Når en af jer rydder forretten, bestiller vedkommende <strong>Bestil hovedret</strong> på vej ud med opvasken.</li>
                        <li>• Køkkenet melder maden klar. Bordkortet blinker; en tjener henter retten, serverer den og markerer afleveringen i Runner. Tjek bookingens forudbestillinger, og husk at servere vin til hovedretten, hvis der er bestilt vinmenu.</li>
                        <li>• Når gæsterne er klar til dessert, bestiller en tjener <strong>Bestil dessert</strong>. Følg samme køkken- og Runner-flow.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Afslutning</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Tryk <strong>Afslut bord (regning skal være betalt)</strong> — først når betalingen er gennemført i baren.</li>
                        <li>• Bordet flyttes til listen over afsluttede borde.</li>
                    </ul>
                </div>

                <div class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <p class="font-bold">Klar mad</p>
                    <p class="mt-1">Den blinkende markering på bordkortet betyder, at en ret er klar til afhentning. Den tjener, der henter og afleverer retten, bruger Runner-køen til at se bord og ret og markere afleveringen.</p>
                </div>
            </div>`,
	},
	{
		id: "ordre",
		label: "🧭 Ordreflow",
		html: `
            <div class="space-y-4">
                <p class="text-sm font-bold text-sky-700">Ordrer sendes videre mellem bord, bar/køkken og Runner direkte i appen.</p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Køkken (👨‍🍳 fanen)</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Køkkenet får automatisk hovedret- og dessert-ordrer, når tjenerne trykker Bestil.</li>
                        <li>• Når en ret er færdig, trykker køkkenet <strong>Ready</strong>. Ordren vises derefter automatisk i Runner.</li>
                        <li>• Øverst i køkkenvisningen kan du se, hvor mange <strong>pax der mangler</strong> af hver ret, og hvor længe hver ordre har ventet (farveskift ved 10 og 20 min).</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Runner (🏃 fanen)</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Her ser I alt, hvad der står klar til at blive hentet og serveret — både fra køkken og bar.</li>
                        <li>• Øverst i Runner-visningen kan du filtrere mellem <strong>Alle</strong>, <strong>🍽️ Mad</strong> og <strong>🍹 Drikkevarer</strong> — så du hurtigt kan se, hvad der mangler at blive båret ud af hver slags.</li>
                        <li>• Runner-kortet viser bord, ret og eventuelle noter. Tjenerne fordeler selv, hvem der tager hver ordre.</li>
                        <li>• Den tjener, der afleverer maden eller drikkevarerne ved bordet, trykker <strong>Kør</strong>. Bordets status opdateres automatisk.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Forret — særligt ansvar</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Når en tjener markerer drikkevarerne serveret, oprettes forretten i Runner.</li>
                        <li>• Tjenerne serverer først brød og smør og derefter forret; den, der afleverer forretten, markerer den i Runner.</li>
                    </ul>
                </div>

                <div class="rounded-xl bg-sky-50 p-3 text-sm text-sky-900 ring-1 ring-sky-200">
                    <p class="font-bold">En person kan dække flere funktioner</p>
                    <p class="mt-1">Hvis bemandingen tillader det, kan en medarbejder stå for baren. Brug fanerne til at følge køerne og undgå, at en ordre bliver overset.</p>
                </div>
            </div>`,
	},
	{
		id: "koekken",
		label: "🍳 Køkken",
		html: `
            <div class="space-y-4">
                <p class="text-sm font-bold text-amber-700">Laver maden. Holder styr på ordrerne på skærmen og melder retter klar.</p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Køkken (👨‍🍳 fanen)</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Hver ordre viser <strong>bord, lokale, antal pax og en eventuel note</strong>.</li>
                        <li>• Klassisk og pescetar står som separate linjer under hovedretten — så I ved, hvor mange af hver der skal laves.</li>
                        <li>• En farvet <strong>ventetids-badge</strong> på hver ret skifter ved 10 min (gul) og 20 min (rød), så I kan se, hvilket bord der har ventet længst.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Sådan melder I en ret færdig</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Find bordets kort i køen.</li>
                        <li><strong>2.</strong> Tryk <strong>Ready</strong> på den ret, der er klar.</li>
                        <li><strong>3.</strong> Ordren flytter automatisk til Runner-fanen, hvor en tjener kan hente den.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Forret</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Forretten sendes til Runner, når tjeneren markerer drikkevarerne serveret.</li>
                        <li>• Tjeneren serverer først brød og smør og derefter forretten. Markér forretten serveret i Runner, når den er afleveret.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Hovedret og dessert</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Hovedret-ordrer kommer ind, når tjeneren trykker "Bestil hovedret".</li>
                        <li>• Dessert-ordrer kommer ind, når tjeneren trykker "Bestil dessert".</li>
                        <li>• Hver ordre kan indeholde klassisk, pescetarisk, vegetarisk og børnemenu — lav hver menuvariant, der vises.</li>
                    </ul>
                </div>

                <div class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <p class="font-bold">Paxoversigt</p>
                    <p class="mt-1">Brug køkkenvisningens ordre- og paxoversigter til at planlægge produktionen for de aktive tidsfaner.</p>
                </div>

                <div class="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
                    <p class="font-bold">Noter</p>
                    <p class="mt-1">Noter fra tjenerne vises nederst på bordets kort. De er typisk skrevet til jer (fx "Køkken: glutenallergi"). Læs dem, før I laver retten.</p>
                </div>
            </div>`,
	},
	{
		id: "runner",
		label: "🏃 Runner-kø",
		html: `
            <div class="space-y-4">
                <p class="text-sm font-bold text-violet-700">Runner er appens fælles kø over mad og drikkevarer, der er klar til at blive hentet. Tjenerne deles om afhentning, servering og opdatering.</p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Brug Runner-køen</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Tjek Runner-fanen, når du eller en kollega skal hente en klar ordre.</li>
                        <li><strong>2.</strong> Den tjener, der tager ordren, henter den i køkkenet eller baren.</li>
                        <li><strong>3.</strong> Kontrollér bord og eventuelle noter, og aflever ordren ved bordet.</li>
                        <li><strong>4.</strong> Tryk <strong>Kør</strong> på Runner-kortet, når ordren er afleveret. Bordets status opdateres automatisk.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Farvekoder på kortene</h3>
                    <div class="space-y-1.5 text-sm">
                        <p><span class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">GUL</span> = forret</p>
                        <p><span class="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">BLÅ</span> = hovedret</p>
                        <p><span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">GRØN</span> = dessert</p>
                        <p><span class="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-800">LILLA</span> = drikkevare</p>
                    </div>
                </div>

                <div class="rounded-xl bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200">
                    <p class="font-bold">Runner er en funktion, ikke en særskilt rolle</p>
                    <p class="mt-1">Alle tjenere kan hente fra køen. Den, der afleverer maden eller drikkevarerne, trykker <strong>Kør</strong>.</p>
                </div>
            </div>`,
	},
	{
		id: "bar",
		label: "🍹 Bar",
		html: `
            <div class="space-y-4">
                <p class="text-sm font-bold text-violet-700">Hvis bemandingen tillader det, kan en medarbejder håndtere barens ordre-kø.</p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Før rush</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Brug oversigten over forudbestilte drikkevarer til at planlægge, og vær opmærksom på vinmenu og eventuelle særlige ønsker.</li>
                        <li>• Undgå at registrere forudbestilte varer igen som ekstra bestillinger.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Under rush — ekstra drikkevarer</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Tjeneren sender en drikkevare-ordre fra bordet.</li>
                        <li><strong>2.</strong> Den lander i <strong>🍹 Bar</strong>-fanen.</li>
                        <li><strong>3.</strong> Tryk <strong>Klar</strong>, når drikkevaren er lavet.</li>
                        <li><strong>4.</strong> Ordren flytter automatisk til Runner-fanen, hvor en tjener kan hente den.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Forudbestilte og ekstra drikkevarer</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Forudbestilte drikkevarer fremgår af bordets bookingoplysninger; de skal tages med i serveringen.</li>
                        <li>• Ekstra drikkevarer, som tjeneren bestiller fra bordet, vises i Bar-køen.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Opstock</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• I toppen af Bar-fanen vises en oversigt over, hvad der i øjeblikket er bestilt på tværs af alle borde (fx "Sodavand: 9 · Øl: 6").</li>
                        <li>• Brug den til at vurdere, om der skal fyldes op i køleskabet.</li>
                    </ul>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Betaling</h3>
                    <ul class="space-y-1.5 text-sm text-slate-700">
                        <li>• Når tjeneren siger, at et bord skal betale, slå reservationen op under <strong>📅 Find en reservation</strong>.</li>
                        <li>• Kontroller: antal pax, vinmenu / drikmenu / velkomstdrink og de ekstra drikkevarer (ses i bordets modal).</li>
                        <li>• Efter betaling siger du til tjeneren, at bordet kan afsluttes.</li>
                    </ul>
                </div>
            </div>`,
	},
	{
		id: "drikke",
		label: "🍹 Drikkevare-flow",
		html: `
            <div class="space-y-4">
                <h3 class="mb-2 font-display text-xl font-bold text-slate-900">Ekstra drikkevarer</h3>
                <ol class="space-y-1.5 text-sm text-slate-700">
                    <li><strong>1.</strong> Tjeneren åbner bordet, vælger <em>+ Tilføj drikkevarer</em>, justerer antal og trykker <em>Færdig (send til bar)</em>.</li>
                    <li><strong>2.</strong> Baren laver ordren og trykker <em>Klar</em>, når den er klar til afhentning.</li>
                    <li><strong>3.</strong> Ordren vises automatisk i Runner.</li>
                    <li><strong>4.</strong> En tjener henter ordren, afleverer den ved bordet og trykker <em>Kør</em> i Runner.</li>
                </ol>

                <div class="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
                    <p class="font-bold">Vigtigt</p>
                    <p class="mt-1">Når baren trykker <strong>Klar</strong>, flyttes ordren automatisk til Runner. Den tjener, der afleverer ordren ved bordet, trykker <strong>Kør</strong>.</p>
                </div>

                <div class="rounded-xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">
                    <p class="font-bold">Særregel — velkomstdrinks og vinmenu</p>
                    <p class="mt-1">Forudbestilte drikkevarer, fx vinmenu, skal fremgå af bordets bookingoplysninger og serveres uden at blive bestilt en gang til. Kun ekstra drikkevarer går gennem bar-køen.</p>
                </div>
            </div>`,
	},
	{
		id: "walkin",
		label: "🚶 Walk-in",
		html: `
            <div class="space-y-4">
                <h3 class="mb-2 font-display text-xl font-bold text-slate-900">Gæster uden reservation</h3>
                <p class="text-sm text-slate-600">
                    Kommer der gæster uden reservation, opretter værten et walk-in fra reservationslisten. Tidspunktet kan indtastes frit og behøver ikke være et af importens tidspunkter.
                </p>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Sådan opretter du et walk-in bord</h3>
                    <ol class="space-y-1.5 text-sm text-slate-700">
                        <li><strong>1.</strong> Åbn <strong>📅 Find en reservation</strong>.</li>
                        <li><strong>2.</strong> Tryk <strong>+ Tilføj walk-in</strong> øverst i modalen.</li>
                        <li><strong>3.</strong> Indtast gæsternes <strong>tidspunkt</strong> i 24-timers format, fx 18:15.</li>
                        <li><strong>4.</strong> Vælg bordet, hvis gæsterne skal knyttes til et bestemt bord.</li>
                        <li><strong>5.</strong> Skriv et <strong>navn</strong> — det bruges til at finde bordet ved betaling.</li>
                        <li><strong>6.</strong> Indtast <strong>antal gæster</strong>, evt. hvor mange der er pescetarer, og forudbestilte drikkevarer (velkomstdrink, vinmenu, vin/pescetar).</li>
                        <li><strong>7.</strong> Skriv evt. en note.</li>
                        <li><strong>8.</strong> Tryk <strong>Opret bord</strong>.</li>
                    </ol>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Efter oprettelse</h3>
                    <p class="text-sm text-slate-700">Markér gæsterne ankommet i reservationslisten, og før dem til bordet. Derefter følger bordet samme drikkevare-, mad- og betalingsflow som øvrige borde.</p>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Hvis I opretter et bord ved en fejl</h3>
                    <p class="text-sm text-slate-700">Åbn bordet i oversigten og tryk <strong>Fjern walk-in bord</strong> nederst i modalen. Bordet fjernes helt — inkl. eventuelle ventende køkken-, bar- og runner-ordrer.</p>
                </div>

                <div>
                    <h3 class="mb-2 text-sm font-bold text-slate-800">Ved import af reservationer</h3>
                    <p class="text-sm text-slate-700">Tjek bord og tidspunkt, inden du gemmer walk-in'en. Borde og standardtider kommer fra dagens import, men walk-in-tidspunktet kan indtastes frit.</p>
                </div>
            </div>`,
	},
	{
		id: "særregler",
		label: "Særregler",
		html: `
            <div class="space-y-4">
                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">1. Forret og drikkevarer</h3>
                    <p class="text-sm text-slate-700">Forudbestilte drikkevarer tjekkes på bordet, så de ikke bestilles dobbelt. Når alle drikkevarer er serveret, trykker tjeneren "Drikkevarer serveret"; derefter serveres brød og smør og så forret. Forretten ligger i Runner.</p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">2. Hvis tjeneren trykker "Afslut bord" for tidligt</h3>
                    <p class="text-sm text-slate-700">Ordren forsvinder fra alle køer, og bordet ryger ned i "Afsluttede borde". Fejlen rettes med <strong>Genåbn</strong> på bordet.</p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">3. Hvis en køkken- eller bar-ordre aldrig bliver trykket</h3>
                    <p class="text-sm text-slate-700">En ordre, der ikke er markeret færdig, bliver liggende i sin kø. Tjek Bar, Køkken og Runner, hvis en bestilling mangler.</p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">4. Hvis tjeneren selv tager drikkevarer</h3>
                    <p class="text-sm text-slate-700">Brug kun <strong>Drikkevarer serveret</strong>, når alle drikkevarer faktisk er serveret. Det afslutter barens ventende ordrer for bordet og starter forret-flowet.</p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">5. Noter</h3>
                    <p class="text-sm text-slate-700">Skriv relevante allergier eller ønsker i noten, og angiv gerne hvem den er til, fx "Køkken: glutenallergi". Noter følger bordets ordrer.</p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">6. Nulstilling af en dag</h3>
                    <p class="text-sm text-slate-700"><strong>Nulstil status (alle borde)</strong> i Opsætning nulstiller bordstatus og køer. Brug funktionen varsomt, fx ved dagens afslutning.</p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-bold text-slate-800">7. Tidsfaner</h3>
                    <p class="text-sm text-slate-700">Tidsfanerne og deres intervaller styres i Opsætning → Tider. En walk-in kan have et selvindtastet tidspunkt, også selvom tidspunktet ikke kom med i dagens import.</p>
                </div>
            </div>`,
	},
	{
		id: "reference",
		label: "📋 Reference",
		html: `
            <div class="space-y-3">
                <h3 class="font-display text-xl font-bold text-slate-900">Hvem trykker hvad</h3>
                <div class="overflow-x-auto rounded-xl border border-slate-200">
                    <table class="w-full text-left text-xs sm:text-sm">
                        <thead class="bg-slate-100 text-slate-700">
                            <tr>
                                <th class="px-3 py-2 font-bold">Handling</th>
                                <th class="px-3 py-2 font-bold">Rolle</th>
                                <th class="px-3 py-2 font-bold">Hvor</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            <tr><td class="px-3 py-2">Markér gæst ankommet</td><td class="px-3 py-2 font-bold">Vært</td><td class="px-3 py-2">📅 Find en reservation</td></tr>
                            <tr><td class="px-3 py-2">Opret walk-in bord</td><td class="px-3 py-2 font-bold">Vært</td><td class="px-3 py-2">📅 Find en reservation → + Tilføj walk-in</td></tr>
                            <tr><td class="px-3 py-2">Kontrollér forudbestilte drikkevarer</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🍽️ Borde → bordet</td></tr>
                            <tr><td class="px-3 py-2">Bestil ekstra drikkevarer</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🍽️ Borde → + Tilføj drikkevarer</td></tr>
                            <tr><td class="px-3 py-2">Markér drikkevarer serveret</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🍽️ Borde → Drikkevarer serveret</td></tr>
                            <tr><td class="px-3 py-2">Lav drikkevare færdig</td><td class="px-3 py-2 font-bold">Bar</td><td class="px-3 py-2">🍹 Bar → Klar</td></tr>
                            <tr><td class="px-3 py-2">Hent og markér forret afleveret</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🏃 Runner → Kør</td></tr>
                            <tr><td class="px-3 py-2">Bestil hovedret</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🍽️ Borde → bordet</td></tr>
                            <tr><td class="px-3 py-2">Lav mad færdig</td><td class="px-3 py-2 font-bold">Køkken</td><td class="px-3 py-2">👨‍🍳 Køkken → Ready</td></tr>
                            <tr><td class="px-3 py-2">Hent og markér ordre afleveret</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🏃 Runner → Kør</td></tr>
                            <tr><td class="px-3 py-2">Bestil dessert</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🍽️ Borde → bordet</td></tr>
                            <tr><td class="px-3 py-2">Afslut bord efter betaling</td><td class="px-3 py-2 font-bold">Tjener</td><td class="px-3 py-2">🍽️ Borde → Afslut bord</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>`,
	},
];

let activeGuideSection = "overblik";

function openGuide() {
	renderGuideTabs();
	renderGuideBody();
	guideModal.classList.remove("hidden");
	guideModal.classList.add("flex");
}

function closeGuide() {
	guideModal.classList.add("hidden");
	guideModal.classList.remove("flex");
}

function renderGuideTabs() {
	guideTabs.innerHTML = GUIDE_SECTIONS.map((section) => {
		const isActive = section.id === activeGuideSection;
		return `<button type="button" data-guide-tab="${section.id}" class="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
			isActive ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
		}">${section.label}</button>`;
	}).join("");
	guideTabs.querySelectorAll("[data-guide-tab]").forEach((button) =>
		button.addEventListener("click", () => {
			activeGuideSection = button.dataset.guideTab;
			renderGuideTabs();
			renderGuideBody();
			guideBody.scrollTop = 0;
		}),
	);
}

function renderGuideBody() {
	const section = GUIDE_SECTIONS.find((s) => s.id === activeGuideSection) || GUIDE_SECTIONS[0];
	guideBody.innerHTML = section.html;
}

function closeModal() {
	stopEditingTableNumber();
	modal.classList.add("hidden");
	modal.classList.remove("flex");
	activeTableId = null;
	activeTableSlotKey = null;
}

function updateGuestGuard() {
	const hasGuests = toQuantity(getActiveTable().guests) > 0;
	document.querySelectorAll(".status-button").forEach((button) => {
		if (button.dataset.status === "empty") return;
		button.disabled = !hasGuests;
		button.classList.toggle("opacity-40", !hasGuests);
		button.classList.toggle("cursor-not-allowed", !hasGuests);
	});
}

function updateStatusButtons(currentStatus) {
	const nextStatus = getNextStatus(currentStatus);
	document.querySelectorAll(".status-button").forEach((button) => {
		const isNext = nextStatus !== null && button.dataset.status === nextStatus;
		button.classList.toggle("status-button-next", isNext);
		button.classList.toggle("status-button-muted", !isNext && button.dataset.status !== "empty");
	});

	modalStatus.textContent = (statuses[currentStatus] || statuses.empty).label;
	const hint = waitingTextByStatus[currentStatus] || "";
	statusHint.textContent = hint;
	statusHint.classList.toggle("hidden", !hint);

	updateGuestGuard();
}

function blockWithoutGuests() {
	saveMessage.textContent = "Denne booking mangler antal gæster – ret det i den daglige import.";
	updateGuestGuard();
}

async function saveNote() {
	if (!activeTableId) return;
	const tableId = activeTableId;
	const slot = activeTableSlotKey || selectedSlotKey;
	const note = tableNote.value.trim();
	const currentTable = getActiveTable();

	tables[slot][tableId] = { ...currentTable, note };
	const changes = { [`tables/${slot}/${tableId}/note`]: note };

	Object.entries(kitchenOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot) && order.status === "pending") {
			kitchenOrders[orderId] = { ...order, note };
			changes[`kitchenOrders/${orderId}/note`] = note;
		}
	});
	Object.entries(barOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			barOrders[orderId] = { ...order, note };
			changes[`barOrders/${orderId}/note`] = note;
		}
	});
	Object.entries(runnerOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			runnerOrders[orderId] = { ...order, note };
			changes[`runnerOrders/${orderId}/note`] = note;
		}
	});

	renderTables();
	renderKitchen();
	renderBar();
	renderRunner();
	saveMessage.textContent = "Gemmer note...";
	try {
		if (window.database) await update(ref(window.database), changes);
		saveMessage.textContent = "Gemt";
		setTimeout(closeModal, 250);
	} catch (error) {
		console.error(error);
		saveMessage.textContent = "Kunne ikke gemme note.";
	}
}

async function clearTable(tableId, slotOverride) {
	const slot = slotOverride || activeTableSlotKey || selectedSlotKey;
	const completedAt = Date.now();
	const changes = {
		[`tables/${slot}/${tableId}/status`]: "empty",
		[`tables/${slot}/${tableId}/seatedAt`]: null,
		[`tables/${slot}/${tableId}/readySince`]: null,
		[`tables/${slot}/${tableId}/completedAt`]: completedAt,
	};

	Object.entries(kitchenOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot) && order.status === "pending") {
			delete kitchenOrders[orderId];
			changes[`kitchenOrders/${orderId}`] = null;
		}
	});

	Object.entries(barOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			delete barOrders[orderId];
			changes[`barOrders/${orderId}`] = null;
		}
	});

	Object.entries(runnerOrders).forEach(([orderId, order]) => {
		if (orderMatchesTableInSlot(order, tableId, slot)) {
			delete runnerOrders[orderId];
			changes[`runnerOrders/${orderId}`] = null;
		}
	});

	tables[slot][tableId] = { ...tables[slot][tableId], status: "empty", seatedAt: null, readySince: null, completedAt };
	if (window.database) await update(ref(window.database), changes);
	renderTables();
	renderKitchen();
	renderBar();
	renderRunner();
}

async function reopenTable(tableId, slotOverride) {
	const slot = slotOverride || selectedSlotKey;
	const current = tables[slot] && tables[slot][tableId];
	if (!current) return;
	tables[slot][tableId] = { ...current, completedAt: null };
	renderTables();
	if (window.database) await update(ref(window.database), { [`tables/${slot}/${tableId}/completedAt`]: null });
}

async function applyTableStatus(tableId, status, { guests, note, extras }, slotOverride) {
	const slot = slotOverride || selectedSlotKey;
	const previousTable = (tables[slot] && tables[slot][tableId]) || emptyTable;
	const values = {
		...previousTable,
		status,
		guests: toQuantity(guests),
		note: note || "",
		extras: { ...(extras || previousTable.extras || {}) },
	};
	if (status === "drinks_served") values.extras.welcomeDrinkQuantity = 0;
	const kitchenOrderChanges = status === "empty" ? {} : updatePendingMainOrderTilvalg(tableId, slot, values.extras);

	values.seatedAt = status === "empty" ? null : previousTable.seatedAt || Date.now();
	values.readySince = null;

	tables[slot][tableId] = values;
	renderTables();

	if (status === "empty") {
		await clearTable(tableId, slot);
		return values;
	}

	if (window.database) {
		await update(ref(window.database), {
			[`tables/${slot}/${tableId}`]: values,
			...kitchenOrderChanges,
		});
	}

	const nextCourse = courseByStatus[status];
	if (nextCourse) {
		const pescetarianQuantity = toQuantity(values.extras.pescetarianQuantity);
		const vegetarianQuantity = toQuantity(values.extras.vegetarianQuantity);
		const childrenQuantity = toQuantity(values.extras.childrenQuantity);
		await createCourseOrders({
			tableId,
			course: nextCourse.course,
			readyStatus: nextCourse.readyStatus,
			note: values.note,
			guests: values.guests,
			pescetarianQuantity,
			vegetarianQuantity,
			childrenQuantity,
			tilvalg1Quantity: toQuantity(values.extras.tilvalg1Quantity),
			tilvalg2Quantity: toQuantity(values.extras.tilvalg2Quantity),
			tilvalg3Quantity: toQuantity(values.extras.tilvalg3Quantity),
			slot,
		});
	}

	if (status === "drinks_served") {
		await clearBarOrdersFor(tableId, slot);
		await createRunnerOrder(tableId, "Forret", values.guests, values.note, slot);
	}

	const servedCourseKey = courseKeyByServedStatus[status];
	if (servedCourseKey) await clearRunnerOrdersFor(tableId, slot, servedCourseKey);

	return values;
}

async function saveTable(status) {
	if (!activeTableId) return;
	const tableId = activeTableId;
	const currentTable = getActiveTable();

	if (status !== "empty" && toQuantity(currentTable.guests) < 1) {
		blockWithoutGuests();
		return;
	}

	saveMessage.textContent = "Gemmer...";
	try {
		await applyTableStatus(
			tableId,
			status,
			{ guests: currentTable.guests, note: tableNote.value.trim(), extras: currentTable.extras },
			activeTableSlotKey || selectedSlotKey,
		);
		saveMessage.textContent = "Gemt";
		setTimeout(closeModal, 350);
	} catch (error) {
		console.error(error);
		saveMessage.textContent = "Kunne ikke gemme. Tjek Firebase-konfigurationen.";
	}
}

async function markCourseServed(tableId, slotKey) {
	const slot = slotKey || selectedSlotKey;
	const table = tables[slot] && tables[slot][tableId];
	const nextStatus = table && nextStatusByStatus[table.status];
	if (!table || !nextStatus) return;
	try {
		await applyTableStatus(tableId, nextStatus, { guests: table.guests, note: table.note, extras: table.extras }, slot);
	} catch (error) {
		console.error(error);
		renderTables();
	}
}

/* ----------------------------------------------------------------------------
						   EVENT-BINDINGER
						---------------------------------------------------------------------------- */

document.querySelectorAll(".status-button").forEach((button) =>
	button.addEventListener("click", () => {
		const status = button.dataset.status;

		if (status !== "empty" && toQuantity(getActiveTable().guests) < 1) {
			blockWithoutGuests();
			return;
		}

		const currentStatus = getActiveTable().status || "empty";
		const needsConfirm = status === "empty" || status !== getNextStatus(currentStatus);
		if (needsConfirm && !window.confirm(getConfirmMessage(status, currentStatus))) return;

		saveTable(status);
	}),
);

document.querySelector("#closeModal").addEventListener("click", closeModal);
document.querySelector("#closeModalBottom").addEventListener("click", closeModal);
saveNoteButton.addEventListener("click", saveNote);
editTableNumberBtn.addEventListener("click", startEditingTableNumber);

tableNumberInput.addEventListener("keydown", (event) => {
	if (event.key === "Enter") {
		event.preventDefault();
		saveTableNumber();
	} else if (event.key === "Escape") {
		event.preventDefault();
		event.stopPropagation(); // ellers når document-lytteren at lukke hele modalen
		stopEditingTableNumber();
	}
});
tableNumberInput.addEventListener("blur", () => {
	// Gem automatisk, når feltet mister fokus — men kun hvis input faktisk er åbent.
	if (!tableNumberInput.classList.contains("hidden")) saveTableNumber();
});
editBookingToggle.addEventListener("click", startEditingBooking);
document.querySelector("#cancelBookingEdit").addEventListener("click", () => {
	stopEditingBooking();
	renderBookingInfo(getActiveTable());
	bookingEditMessage.textContent = "";
});
document.querySelector("#saveBookingEdit").addEventListener("click", saveBookingEdit);
deleteWalkInBtn.addEventListener("click", deleteWalkInTable);
modal.addEventListener("click", (event) => {
	if (event.target === modal) closeModal();
});
document.addEventListener("keydown", (event) => {
	if (event.key !== "Escape") return;
	if (!tableNumberInput.classList.contains("hidden")) {
		stopEditingTableNumber();
		return;
	}
	if (!roomReservationModal.classList.contains("hidden")) closeRoomReservationForm();
	else if (!walkInModal.classList.contains("hidden")) closeWalkInForm();
	else if (!reservationsModal.classList.contains("hidden")) closeReservations();
	else if (!drinksPickerModal.classList.contains("hidden")) closeDrinksPicker();
	else if (!drinkCatalogModal.classList.contains("hidden")) closeDrinkCatalogEditor();
	else if (!guideModal.classList.contains("hidden")) closeGuide();
	else closeModal();
});

const adminMenuToggle = document.querySelector("#adminMenuToggle");
const adminMenu = document.querySelector("#adminMenu");
function closeAdminMenu() {
	adminMenu.classList.add("hidden");
	adminMenu.classList.remove("flex");
	adminMenuToggle.setAttribute("aria-expanded", "false");
}
adminMenuToggle.addEventListener("click", (event) => {
	event.stopPropagation();
	const isOpen = !adminMenu.classList.contains("hidden");
	adminMenu.classList.toggle("hidden", isOpen);
	adminMenu.classList.toggle("flex", !isOpen);
	adminMenuToggle.setAttribute("aria-expanded", String(!isOpen));
});
document.addEventListener("click", (event) => {
	if (!adminMenu.contains(event.target) && event.target !== adminMenuToggle) closeAdminMenu();
});

document.querySelector("#settingsToggle").addEventListener("click", () => {
	closeAdminMenu();
	openSettings();
});
document.querySelector("#closeSettings").addEventListener("click", closeSettings);
document.querySelector("#resetAllTables").addEventListener("click", resetAllTables);
document.querySelector("#addRoom").addEventListener("click", addSettingsRoom);
document.querySelector("#addViewGroup").addEventListener("click", addViewGroup);
document.querySelector("#autoCreateViewGroups").addEventListener("click", autoCreateViewGroups);
document.querySelector("#openDrinkCatalog").addEventListener("click", openDrinkCatalogEditor);
document.querySelector("#closeDrinkCatalog").addEventListener("click", closeDrinkCatalogEditor);
document.querySelector("#openDrinksPicker").addEventListener("click", openDrinksPicker);
document.querySelector("#closeDrinksPicker").addEventListener("click", closeDrinksPicker);
document.querySelector("#closeDrinksPickerBottom").addEventListener("click", closeDrinksPicker);
drinksPickerModal.addEventListener("click", (event) => {
	if (event.target === drinksPickerModal) closeDrinksPicker();
});
drinkCatalogModal.addEventListener("click", (event) => {
	if (event.target === drinkCatalogModal) closeDrinkCatalogEditor();
});
reservationsToggle.addEventListener("click", openReservations);
document.querySelector("#closeReservations").addEventListener("click", closeReservations);
reservationsModal.addEventListener("click", (event) => {
	if (event.target === reservationsModal) closeReservations();
});
reservationsSearch.addEventListener("input", renderReservationsList);

// Opsætning-tabs.
settingsTabs
	.querySelectorAll("[data-settings-tab]")
	.forEach((button) => button.addEventListener("click", () => switchSettingsTab(button.dataset.settingsTab)));

// Selskaber (lokalerservationer).
document.querySelector("#addRoomReservation").addEventListener("click", () => openRoomReservationForm());
document.querySelector("#closeRoomReservation").addEventListener("click", closeRoomReservationForm);
document.querySelector("#cancelRoomReservation").addEventListener("click", closeRoomReservationForm);
document.querySelector("#saveRoomReservation").addEventListener("click", saveRoomReservationForm);
deleteRoomReservationBtn.addEventListener("click", () => deleteRoomReservation(editingRoomReservationId));
roomReservationModal.addEventListener("click", (event) => {
	if (event.target === roomReservationModal) closeRoomReservationForm();
});

// Walk-in.
document.querySelector("#openWalkInForm").addEventListener("click", openWalkIn);
document.querySelector("#closeWalkIn").addEventListener("click", closeWalkInForm);
document.querySelector("#cancelWalkIn").addEventListener("click", closeWalkInForm);
document.querySelector("#saveWalkIn").addEventListener("click", saveWalkIn);
walkInModal.addEventListener("click", (event) => {
	if (event.target === walkInModal) closeWalkInForm();
});
walkInTable.addEventListener("change", () => {
	const isNew = walkInTable.value === "__new_table__";
	walkInNewTableNumber.classList.toggle("hidden", !isNew);
	walkInNewTableNumber.value = "";
	walkInRoom.value = tableRooms[walkInTable.value] || "";
	if (isNew) walkInNewTableNumber.focus();
});
tableRoomInput.addEventListener("change", async () => {
	if (!activeTableId) return;
	const id = String(activeTableId);
	const roomName = tableRoomInput.value;
	try {
		if (window.database) await update(ref(window.database), { [`settings/tableRooms/${id}`]: roomName || null });
		if (roomName) tableRooms[id] = roomName;
		else delete tableRooms[id];
		renderTables();
		if (!settingsModal.classList.contains("hidden")) renderSettingsTableRows();
	} catch (error) {
		console.error(error);
		tableRoomInput.value = tableRooms[id] || "";
		saveMessage.textContent = "Kunne ikke gemme bordets lokale.";
	}
});

// Guide.
document.querySelector("#guideToggle").addEventListener("click", () => {
	closeAdminMenu();
	openGuide();
});
document.querySelector("#closeGuide").addEventListener("click", closeGuide);
document.querySelector("#closeGuideBottom").addEventListener("click", closeGuide);
guideModal.addEventListener("click", (event) => {
	if (event.target === guideModal) closeGuide();
});

// Import.
document.querySelector("#importToggle").addEventListener("click", () => {
	closeAdminMenu();
	openImportModal();
});
document.querySelector("#closeImport").addEventListener("click", closeImportModal);
document.querySelector("#closeImportBottom").addEventListener("click", closeImportModal);
document.querySelector("#saveImport").addEventListener("click", saveImport);
document.querySelector("#clearAllReservations").addEventListener("click", clearAllReservations);

document.querySelector("#tablesToggle").addEventListener("click", () => setView("tables"));
document.querySelector("#kitchenToggle").addEventListener("click", () => setView("kitchen"));
document.querySelector("#barToggle").addEventListener("click", () => setView("bar"));
document.querySelector("#runnerToggle").addEventListener("click", () => setView("runner"));
document.querySelectorAll("[data-runner-filter]").forEach((button) =>
	button.addEventListener("click", () => {
		runnerFilter = button.dataset.runnerFilter;
		if (activeView === "runner") renderRunner();
	}),
);

/* ----------------------------------------------------------------------------
						   OPSTART + FIREBASE-LYTTERE
						---------------------------------------------------------------------------- */

renderTimeSlotTabs();
renderTables();
renderKitchen();
renderBar();
renderRunner();
setView(
	window.location.hash === "#kokken" ? "kitchen" : window.location.hash === "#bar" ? "bar" : window.location.hash === "#runner" ? "runner" : "tables",
);

let lastRenderedDate = todayIsoDate();

const barDate = document.querySelector("#barDate");
const barTime = document.querySelector("#barTime");

function renderDateTimeBar() {
	const now = new Date();
	if (barDate) barDate.textContent = now.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
	if (barTime) barTime.textContent = now.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
renderDateTimeBar();
setInterval(renderDateTimeBar, 1000);

setInterval(() => {
	if (todayIsoDate() !== lastRenderedDate) {
		lastRenderedDate = todayIsoDate();
		cleanupExpiredRoomReservations();
	}
	renderTimeSlotTabs();
	renderTables();
	renderTablePaxSummary();
	if (activeView === "kitchen") renderKitchen();
	if (activeView === "bar") renderBar();
	if (activeView === "runner") renderRunner();
}, 1000);

const hasFirebaseConfig = !firebaseConfig.apiKey.startsWith("INDSAET") && !firebaseConfig.projectId.startsWith("DIT-");

if (hasFirebaseConfig) {
	try {
		const app = initializeApp(firebaseConfig);
		window.database = getDatabase(app);

		onValue(ref(window.database, "tables"), (snapshot) => {
			const value = snapshot.val() || {};
			const tableSlotKeys = Array.from(new Set([...timeSlots.map(slotKey), ...Object.keys(value)]));
			tables = Object.fromEntries(tableSlotKeys.map((key) => [key, value[key] || {}]));
			if (!hasAutoSelectedSlot) {
				hasAutoSelectedSlot = true;
				const firstWithData = timeSlots.map(slotKey).find((k) => Object.keys(tables[k]).length > 0);
				const group = viewGroups.find((candidate) => getSlotsForView(candidate.key).includes(firstWithData));
				selectedSlotKey = group?.key || viewGroups[0]?.key || firstWithData || "";
			}

			renderTimeSlotTabs();
			renderTables();
			if (activeView === "kitchen") renderKitchen();
			if (activeView === "bar") renderBar();
			if (activeView === "runner") renderRunner();
			if (!reservationsModal.classList.contains("hidden")) renderReservationsList();
			connectionDot.className = "status-dot h-3 w-3 rounded-full bg-emerald-500";
			connectionLabel.textContent = "Live";
		});

		onValue(ref(window.database, "settings/timeSlots"), (snapshot) => {
			timeSlots = snapshot.val() || [];
			timeSlots.forEach((slot) => {
				const key = slotKey(slot);
				if (!tables[key]) tables[key] = {};
			});
			if (!hasSavedViewGroups) viewGroups = autoViewGroups(timeSlots);
			renderTimeSlotTabs();
			renderTables();
			renderTablePaxSummary();
			if (!settingsModal.classList.contains("hidden")) renderSettingsViewGroups();
		});

		onValue(ref(window.database, "settings/viewGroups"), (snapshot) => {
			const savedViewGroups = snapshot.val();
			hasSavedViewGroups = snapshot.exists();
			viewGroups = Array.isArray(savedViewGroups) ? savedViewGroups : autoViewGroups(timeSlots);
			if (!viewGroups.some((group) => group.key === selectedSlotKey)) selectedSlotKey = viewGroups[0]?.key || "";
			renderTimeSlotTabs();
			renderTables();
			renderKitchen();
			renderBar();
			renderRunner();
			if (!settingsModal.classList.contains("hidden")) renderSettingsViewGroups();
		});

		onValue(ref(window.database, "settings/rooms"), (snapshot) => {
			const savedRooms = snapshot.val();
			settingsRooms = Array.isArray(savedRooms)
				? savedRooms.map((room, index) => ({
						id: room.id || `room-${index + 1}`,
						name: room.name || `Lokale ${index + 1}`,
						accent: room.accent || "text-slate-700",
						line: room.line || "bg-slate-500",
						nav: room.nav || "bg-slate-200 text-slate-700",
					}))
				: settingsRooms;
			if (!settingsModal.classList.contains("hidden") && activeSettingsTab === "borde") {
				renderSettingsRows();
				renderSettingsTableRows();
			}
			renderTables();
			renderWalkInRoomOptions();
		});

		onValue(ref(window.database, "settings/menuFeatures"), (snapshot) => {
			const savedMenuFeatures = snapshot.val();
			if (savedMenuFeatures && typeof savedMenuFeatures === "object") {
				menuFeatures = { ...defaultMenuFeatures, ...savedMenuFeatures };
			}
			renderSettingsMenuFeatures();
			renderTables();
			renderKitchen();
			renderBar();
			renderRunner();
			if (!walkInModal.classList.contains("hidden")) applyMenuFeaturesToWalkIn();
			if (!modal.classList.contains("hidden")) applyMenuFeaturesToTableModal();
		});

		onValue(ref(window.database, "settings/tableRooms"), (snapshot) => {
			tableRooms = snapshot.val() || {};
			if (!settingsModal.classList.contains("hidden")) renderSettingsTableRows();
			renderTables();
		});

		onValue(ref(window.database, "settings/tableNumbers"), (snapshot) => {
			tableNumbers = snapshot.val() || {};
			if (!settingsModal.classList.contains("hidden")) {
				renderSettingsTableRows();
				renderTablePaxSummary();
			}
			renderTables();
			if (activeView === "kitchen") renderKitchen();
			if (activeView === "bar") renderBar();
			if (activeView === "runner") renderRunner();
			if (!reservationsModal.classList.contains("hidden")) renderReservationsList();
		});

		onValue(ref(window.database, "settings/drinkCategories"), (snapshot) => {
			const savedCategories = snapshot.val();
			if (!Array.isArray(savedCategories) || !savedCategories.length) return;
			drinkCategories = savedCategories.map((category, index) => ({
				id: category.id || `category-${index}`,
				name: category.name || `Kategori ${index + 1}`,
			}));
			if (!drinkCatalogModal.classList.contains("hidden")) renderDrinkCatalogEditor();
			if (activeTableId && !drinksPickerModal.classList.contains("hidden")) renderDrinksPickerBody(getActiveTable());
			if (activeTableId) renderDrinksSummary(getActiveTable());
			renderTables();
		});

		onValue(ref(window.database, "settings/drinkCatalog"), (snapshot) => {
			drinkCatalog = snapshot.val() || {};
			if (!drinkCatalogModal.classList.contains("hidden")) renderDrinkCatalogEditor();
			if (activeTableId && !drinksPickerModal.classList.contains("hidden")) renderDrinksPickerBody(getActiveTable());
			if (activeTableId) renderDrinksSummary(getActiveTable());
		});

		onValue(ref(window.database, "kitchenOrders"), (snapshot) => {
			kitchenOrders = snapshot.val() || {};
			renderTimeSlotTabs();
			if (activeView === "kitchen") renderKitchen();
		});

		onValue(ref(window.database, "barOrders"), (snapshot) => {
			barOrders = snapshot.val() || {};
			renderTimeSlotTabs();
			if (activeView === "bar") renderBar();
		});

		onValue(ref(window.database, "runnerOrders"), (snapshot) => {
			runnerOrders = snapshot.val() || {};
			renderTimeSlotTabs();
			if (activeView === "runner") renderRunner();
		});

		onValue(ref(window.database, "roomReservations"), (snapshot) => {
			roomReservations = snapshot.val() || {};
			cleanupExpiredRoomReservations();
			renderTables();
			if (!settingsModal.classList.contains("hidden")) renderRoomReservationsList();
		});
	} catch (error) {
		console.error(error);
		connectionLabel.textContent = "Demo · Firebase mangler";
	}
} else {
	connectionDot.className = "status-dot h-3 w-3 rounded-full bg-amber-400";
	connectionLabel.textContent = "Demo · indsæt nøgler";
}
