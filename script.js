// ==========================================
// 1. CREDENCIALES Y SESIÓN
// ==========================================
const VALID_USER = "pasprueba";
const VALID_PASS = "paspororo";

const DEFAULT_COMPANIES = ["San Cristóbal", "Sancor", "Mercantil Andina"];

const RAMOS_LISTA = [
    "Automotor",
    "Motovehículo",
    "Combinado familiar",
    "Integral de comercio",
    "Incendio",
    "Accidentes personales",
    "Seguro técnico",
    "Responsabilidad Civil",
    "ART",
    "Flota",
    "Seguro de vida",
    "Robo"
];

const SINIESTRO_ESTADOS = {
    CLEAS: { label: "Cleas", badge: "badge-info", closed: false },
    RECLAMO_TERCERO: { label: "Reclamo de tercero", badge: "badge-warn", closed: false },
    ABIERTO: { label: "Abierto", badge: "badge-manual", closed: false },
    PENDIENTE_PAGO: { label: "Pendiente de pago", badge: "badge-warn", closed: false },
    PENDIENTE_RECEPCION: { label: "Pendiente de recepción", badge: "badge-other-company", closed: false },
    CERRADO_RESUELTO: { label: "Cerrado resuelto", badge: "badge-auto", closed: true },
    CERRADO_RECHAZADO: { label: "Cerrado rechazado", badge: "badge-rejected", closed: true }
};

const MESES_NOMBRE = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const loginForm = document.getElementById("login-form");
const loginScreen = document.getElementById("login-screen");
const appContainer = document.getElementById("app-container");
const loginError = document.getElementById("login-error");

if (sessionStorage.getItem("mundopas_auth") === "true") {
    showApp();
}

loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("username").value.trim();
    const pass = document.getElementById("password").value.trim();

    if (user === VALID_USER && pass === VALID_PASS) {
        sessionStorage.setItem("mundopas_auth", "true");
        loginError.textContent = "";
        showApp();
    } else {
        loginError.textContent = "Usuario o contraseña incorrectos.";
    }
});

document.getElementById("btn-logout").addEventListener("click", () => {
    sessionStorage.removeItem("mundopas_auth");
    location.reload();
});

document.addEventListener("click", () => {
    const dd = document.getElementById("notif-dropdown");
    if (dd && !dd.classList.contains("hidden")) {
        dd.classList.add("hidden");
    }
});

function showApp() {
    loginScreen.classList.add("hidden");
    appContainer.classList.remove("hidden");
    initApp();
}

// ==========================================
// 2. CAPA DE BASE DE DATOS (LocalStorage)
// ==========================================
let idCounter = 0;
function nextUid(prefix) {
    idCounter += 1;
    return `${prefix}-${Date.now()}-${idCounter}-${Math.floor(Math.random() * 10000)}`;
}

function defaultCompanyMeta(name) {
    return {
        name,
        cuit: "",
        codigoPas: "",
        portalUsuario: "",
        portalPassword: "",
        portalLink: "",
        linksInteres: [],   // [{ id, titulo, url }]
        notasRankeadas: [], // [{ id, texto }]
        materiales: []      // [{ id, nombre, tipo, tamano, fecha, dataUrl }]
    };
}

const DB = {
    getClientes() {
        try {
            return JSON.parse(localStorage.getItem("mp_clientes")) || [];
        } catch {
            return [];
        }
    },
    saveAllClientes(clientes) {
        localStorage.setItem("mp_clientes", JSON.stringify(clientes));
    },
    upsertCliente(cliente) {
        const clientes = this.getClientes();
        const idx = clientes.findIndex(c => c.id === cliente.id);
        if (idx >= 0) clientes[idx] = cliente;
        else clientes.push(cliente);
        this.saveAllClientes(clientes);
    },
    deleteClientesByIds(ids) {
        const idSet = new Set(ids);
        const remainingClientes = this.getClientes().filter(c => !idSet.has(c.id));
        const remainingPolizas = this.getPolizas().filter(p => !idSet.has(p.clienteId));
        this.saveAllClientes(remainingClientes);
        this.saveAllPolizas(remainingPolizas);
    },
    getPolizas() {
        try {
            return JSON.parse(localStorage.getItem("mp_polizas")) || [];
        } catch {
            return [];
        }
    },
    saveAllPolizas(polizas) {
        localStorage.setItem("mp_polizas", JSON.stringify(polizas));
    },
    upsertPoliza(poliza) {
        const polizas = this.getPolizas();
        const idx = polizas.findIndex(p => p.id === poliza.id);
        if (idx >= 0) polizas[idx] = poliza;
        else polizas.push(poliza);
        this.saveAllPolizas(polizas);
    },
    deletePoliza(id) {
        const polizas = this.getPolizas().filter(p => p.id !== id);
        this.saveAllPolizas(polizas);
    },
    deletePolizasByIds(ids) {
        const idSet = new Set(ids);
        const remaining = this.getPolizas().filter(p => !idSet.has(p.id));
        this.saveAllPolizas(remaining);
    },
    getCompanias() {
        try {
            const raw = localStorage.getItem("mp_companias");
            if (!raw) {
                localStorage.setItem("mp_companias", JSON.stringify(DEFAULT_COMPANIES));
                return [...DEFAULT_COMPANIES];
            }
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_COMPANIES];
        } catch {
            return [...DEFAULT_COMPANIES];
        }
    },
    saveAllCompanias(companias) {
        localStorage.setItem("mp_companias", JSON.stringify(companias));
    },
    getCompaniasMetaMap() {
        const names = this.getCompanias();
        let stored = {};
        try {
            stored = JSON.parse(localStorage.getItem("mp_companias_meta")) || {};
        } catch {
            stored = {};
        }
        const map = {};
        names.forEach(name => {
            const base = defaultCompanyMeta(name);
            const item = stored[name] || {};
            map[name] = {
                ...base,
                ...item,
                name,
                linksInteres: Array.isArray(item.linksInteres) ? item.linksInteres : [],
                notasRankeadas: Array.isArray(item.notasRankeadas) ? item.notasRankeadas : [],
                materiales: Array.isArray(item.materiales) ? item.materiales : []
            };
        });
        return map;
    },
    saveCompaniaMeta(name, metaObj) {
        let stored = {};
        try {
            stored = JSON.parse(localStorage.getItem("mp_companias_meta")) || {};
        } catch {
            stored = {};
        }
        stored[name] = {
            ...defaultCompanyMeta(name),
            ...metaObj,
            name
        };
        localStorage.setItem("mp_companias_meta", JSON.stringify(stored));
    },
    removeCompaniaMeta(name) {
        let stored = {};
        try {
            stored = JSON.parse(localStorage.getItem("mp_companias_meta")) || {};
        } catch {
            stored = {};
        }
        delete stored[name];
        localStorage.setItem("mp_companias_meta", JSON.stringify(stored));
    },
    getComisiones() {
        try {
            return JSON.parse(localStorage.getItem("mp_comisiones")) || {};
        } catch {
            return {};
        }
    },
    saveAllComisiones(data) {
        localStorage.setItem("mp_comisiones", JSON.stringify(data));
    },
    getSiniestros() {
        try {
            return JSON.parse(localStorage.getItem("mp_siniestros")) || [];
        } catch {
            return [];
        }
    },
    saveAllSiniestros(siniestros) {
        localStorage.setItem("mp_siniestros", JSON.stringify(siniestros));
    },
    upsertSiniestro(siniestro) {
        const list = this.getSiniestros();
        const idx = list.findIndex(s => s.id === siniestro.id);
        if (idx >= 0) list[idx] = siniestro;
        else list.push(siniestro);
        this.saveAllSiniestros(list);
    },
    deleteSiniestro(id) {
        const list = this.getSiniestros().filter(s => s.id !== id);
        this.saveAllSiniestros(list);
    },
    getNotificaciones() {
        try {
            return JSON.parse(localStorage.getItem("mp_notificaciones")) || [];
        } catch {
            return [];
        }
    },
    saveAllNotificaciones(notifs) {
        localStorage.setItem("mp_notificaciones", JSON.stringify(notifs));
    }
};

// ==========================================
// 3. NAVEGACIÓN, COMPAÑÍAS Y MODALES
// ==========================================
let currentCompanyFilter = "TODAS";
let currentQuickFilter = "TODAS";
let currentSiniestroStatusFilter = "TODOS";
let selectedCompaniaView = null;

let selectedPolizaIds = new Set();
let selectedClienteIds = new Set();

let tempPolizaAdjuntos = [];
let tempSiniestroDocs = [];

function switchMainTab(tab) {
    document.querySelectorAll(".nav-tab").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    document.getElementById("view-polizas").classList.toggle("hidden", tab !== "polizas");
    document.getElementById("view-clientes").classList.toggle("hidden", tab !== "clientes");
    document.getElementById("view-companias").classList.toggle("hidden", tab !== "companias");
    document.getElementById("view-comisiones").classList.toggle("hidden", tab !== "comisiones");
    document.getElementById("view-siniestros").classList.toggle("hidden", tab !== "siniestros");

    if (tab === "siniestros") {
        populateSiniestroCompanyFilter();
        renderSiniestros();
    } else if (tab === "clientes") {
        renderClientesPage();
    } else if (tab === "companias") {
        renderCompaniasWorkspace();
    } else if (tab === "comisiones") {
        populateComisionesSelectors();
        renderComisionesView();
    } else {
        renderPolizas();
    }
}

function initApp() {
    const comps = DB.getCompanias();
    if (!selectedCompaniaView || !comps.includes(selectedCompaniaView)) {
        selectedCompaniaView = comps[0] || null;
    }
    renderCompanyFiltersAndSelects();
    populateClientesSelect();
    populateRamoSelect();
    renderPolizas();
    renderClientesPage();
    renderCompaniasWorkspace();
    populateComisionesSelectors();
    renderComisionesView();
    renderSiniestros();
    syncSystemNotifications();
    checkRenovaciones();
    checkCobranzaEfectivo();
    checkSiniestrosAvisos();
    checkIncompleteClientes();
}

function openModal(id) {
    if (id === "modal-masiva") {
        renderCompanyFiltersAndSelects();
    }
    document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
}

// ==========================================
// 3A. SISTEMA DE NOTIFICACIONES (CAMPANITA + HISTORIAL)
// ==========================================
function pushNotification({ eventKey, tipo, mensaje, fechaHora = null, onClickAction = null }) {
    const list = DB.getNotificaciones();
    if (eventKey && list.some(n => n.eventKey === eventKey)) {
        return;
    }
    const nowStr = fechaHora || formatNowDateTime();
    list.unshift({
        id: nextUid("NOTIF"),
        eventKey: eventKey || nextUid("EV"),
        tipo: tipo || "Aviso",
        mensaje,
        fechaHora: nowStr,
        leida: false
    });
    DB.saveAllNotificaciones(list.slice(0, 300));
}

function formatNowDateTime() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function syncSystemNotifications() {
    const todayKey = new Date().toISOString().slice(0, 10);

    // 1. Pólizas en efectivo que vencen hoy
    DB.getPolizas().forEach(p => {
        if (isCobranzaVenceHoy(p)) {
            pushNotification({
                eventKey: `COB_HOY_${todayKey}_${p.id}`,
                tipo: "Cobranza Efectivo",
                mensaje: `Póliza #${p.numero} de ${p.clienteNombre} (${p.compania}) en efectivo vence hoy — ver pagos.`
            });
        }
    });

    // 2. Siniestros con aviso / reclamo pendiente
    DB.getSiniestros().forEach(s => {
        const stInfo = SINIESTRO_ESTADOS[s.estado] || { closed: false };
        if (!stInfo.closed && s.avisoTexto && !s.avisoResuelto) {
            const avisoKey = s.avisoFecha || todayKey;
            pushNotification({
                eventKey: `SIN_AVISO_${s.id}_${avisoKey}_${s.avisoTexto}`,
                tipo: "Siniestro / Reclamo",
                mensaje: `Sin. #${s.numero} (${s.clienteNombre}): ${s.avisoTexto}${s.avisoFecha ? ` (Fecha: ${formatDate(s.avisoFecha)})` : ""}.`
            });
        }
    });

    // 3. Renovaciones próximas (hasta 15 días, no automáticas)
    DB.getPolizas().forEach(p => {
        if (p.estado === "ANULADA" || !p.noRenovacionAuto || !p.finVigencia) return;
        const days = getDaysUntilDate(p.finVigencia);
        if (days !== null && days >= 0 && days <= 15) {
            pushNotification({
                eventKey: `REN_${todayKey}_${p.id}_${days}`,
                tipo: "Renovación",
                mensaje: `Póliza #${p.numero} de ${p.clienteNombre} (${p.compania}) vence en ${days} día(s) (${formatDate(p.finVigencia)}).`
            });
        }
    });

    renderNotificationBell();
}

function renderNotificationBell() {
    const list = DB.getNotificaciones();
    const unread = list.filter(n => !n.leida);
    const badge = document.getElementById("notif-unread-badge");
    const ddList = document.getElementById("notif-dropdown-list");

    if (badge) {
        if (unread.length > 0) {
            badge.textContent = unread.length > 99 ? "99+" : unread.length;
            badge.classList.remove("hidden");
        } else {
            badge.classList.add("hidden");
        }
    }

    if (ddList) {
        if (list.length === 0) {
            ddList.innerHTML = `<div class="notif-dropdown-item"><span class="muted-text">No hay notificaciones registradas todavía.</span></div>`;
        } else {
            ddList.innerHTML = list.slice(0, 8).map(n => `
                <div class="notif-dropdown-item ${n.leida ? "" : "unread"}" onclick="markSingleNotifRead('${n.id}')">
                    <div style="display:flex; justify-content:space-between; gap:0.4rem;">
                        <strong>${escapeHtml(n.tipo)}</strong>
                        <span class="muted-text" style="font-size:0.7rem;">${escapeHtml(n.fechaHora)}</span>
                    </div>
                    <div>${escapeHtml(n.mensaje)}</div>
                </div>
            `).join("");
        }
    }
}

function toggleNotifDropdown(ev) {
    ev.stopPropagation();
    const dd = document.getElementById("notif-dropdown");
    if (!dd) return;
    renderNotificationBell();
    dd.classList.toggle("hidden");
}

function markSingleNotifRead(id) {
    const list = DB.getNotificaciones().map(n => n.id === id ? { ...n, leida: true } : n);
    DB.saveAllNotificaciones(list);
    renderNotificationBell();
    renderAllNotificationsModal();
}

function markAllNotifRead() {
    const list = DB.getNotificaciones().map(n => ({ ...n, leida: true }));
    DB.saveAllNotificaciones(list);
    renderNotificationBell();
    renderAllNotificationsModal();
}

function clearNotifHistory() {
    if (!confirm("¿Desea borrar todo el historial de notificaciones?")) return;
    DB.saveAllNotificaciones([]);
    renderNotificationBell();
    renderAllNotificationsModal();
}

function openAllNotificationsModal() {
    const dd = document.getElementById("notif-dropdown");
    if (dd) dd.classList.add("hidden");
    renderAllNotificationsModal();
    openModal("modal-notificaciones");
}

function renderAllNotificationsModal() {
    const tbody = document.getElementById("all-notifications-tbody");
    const counter = document.getElementById("notif-total-counter");
    if (!tbody) return;

    const list = DB.getNotificaciones();
    if (counter) counter.textContent = `${list.length} notificación(es) registrada(s)`;

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:1.5rem; color:#6b7280;">No hay notificaciones en el historial.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(n => `
        <tr style="${n.leida ? "" : "background:#eff6ff;"}">
            <td><strong>${escapeHtml(n.fechaHora)}</strong></td>
            <td><span class="badge badge-info">${escapeHtml(n.tipo)}</span></td>
            <td>${escapeHtml(n.mensaje)}</td>
            <td>${n.leida ? `<span class="badge badge-rejected">Leída</span>` : `<span class="badge badge-warn">Nueva</span>`}</td>
            <td>
                ${n.leida
                    ? `<span class="muted-text">—</span>`
                    : `<button type="button" class="btn-outline-dark btn-xs" onclick="markSingleNotifRead('${n.id}')">Marcar leída</button>`}
            </td>
        </tr>
    `).join("");
}

function renderCompanyFiltersAndSelects() {
    const companias = DB.getCompanias();
    if (currentCompanyFilter !== "TODAS" && !companias.includes(currentCompanyFilter)) {
        currentCompanyFilter = "TODAS";
    }

    const filterContainer = document.getElementById("company-filters");
    filterContainer.innerHTML = "";

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `filter-btn ${currentCompanyFilter === "TODAS" ? "active" : ""}`;
    allBtn.dataset.company = "TODAS";
    allBtn.textContent = "Todas";
    allBtn.addEventListener("click", () => selectCompanyFilter("TODAS"));
    filterContainer.appendChild(allBtn);

    companias.forEach(comp => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `filter-btn ${currentCompanyFilter === comp ? "active" : ""}`;
        btn.dataset.company = comp;
        btn.textContent = comp;
        btn.addEventListener("click", () => selectCompanyFilter(comp));
        filterContainer.appendChild(btn);
    });

    fillCompanySelect("pol-compania", companias);
    fillCompanySelect("masiva-compania", companias);
    populateSiniestroCompanyFilter();
    populateComisionesSelectors();
}

function selectCompanyFilter(company) {
    currentCompanyFilter = company;
    document.querySelectorAll("#company-filters .filter-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.company === company);
    });
    renderPolizas();
}

function fillCompanySelect(selectId, companias, selectedVal = "") {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const prev = selectedVal || sel.value;
    sel.innerHTML = "";
    if (companias.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Sin compañías (agregue una)";
        sel.appendChild(opt);
        return;
    }
    companias.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        if (c === prev) opt.selected = true;
        sel.appendChild(opt);
    });
}

// ==========================================
// 3B. COMPAÑÍAS: CUIT, PORTAL PAS (OJITO), LINKS, MATERIAL Y ESTADÍSTICAS
// ==========================================
document.getElementById("form-nueva-compania").addEventListener("submit", (e) => {
    e.preventDefault();
    const inputNombre = document.getElementById("nueva-compania-nombre");
    const inputCuit = document.getElementById("nueva-compania-cuit");
    const inputCodigo = document.getElementById("nueva-compania-codigo");

    const nombre = inputNombre.value.trim();
    const cuit = inputCuit.value.trim();
    const codigoPas = inputCodigo.value.trim();
    if (!nombre) return;

    const companias = DB.getCompanias();
    if (companias.some(c => c.toLowerCase() === nombre.toLowerCase())) {
        alert("Esa compañía ya existe.");
        return;
    }

    companias.push(nombre);
    DB.saveAllCompanias(companias);
    DB.saveCompaniaMeta(nombre, {
        ...defaultCompanyMeta(nombre),
        cuit,
        codigoPas
    });

    selectedCompaniaView = nombre;
    inputNombre.value = "";
    inputCuit.value = "";
    inputCodigo.value = "";
    renderCompanyFiltersAndSelects();
    renderCompaniasWorkspace();
});

function eliminarCompania(nombre) {
    if (!confirm(`¿Seguro que desea eliminar la compañía "${nombre}"?`)) return;
    const updated = DB.getCompanias().filter(c => c !== nombre);
    DB.saveAllCompanias(updated);
    DB.removeCompaniaMeta(nombre);
    if (currentCompanyFilter === nombre) currentCompanyFilter = "TODAS";
    if (selectedCompaniaView === nombre) selectedCompaniaView = updated[0] || null;
    renderCompanyFiltersAndSelects();
    renderCompaniasWorkspace();
    renderPolizas();
}

function getPolizaVigenciaStatus(p) {
    if (p.estado === "ANULADA") return "ANULADA";
    const days = getDaysUntilDate(p.finVigencia);
    if (days !== null && days < 0) return "VENCIDA";
    return "VIGENTE";
}

function getCompaniaStats(companiaName) {
    const polizas = DB.getPolizas().filter(p => p.compania === companiaName);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const hace30Dias = new Date(hoy);
    hace30Dias.setDate(hace30Dias.getDate() - 30);

    let vigentes = 0;
    let anuladasUltimos30 = 0;
    let anuladasTotal = 0;

    polizas.forEach(p => {
        const st = getPolizaVigenciaStatus(p);
        if (st === "ANULADA") {
            anuladasTotal++;
            const fAnul = p.fechaAnulacion || p.finVigencia || "";
            if (fAnul) {
                const parts = fAnul.split("-").map(Number);
                if (parts.length === 3) {
                    const dAnul = new Date(parts[0], parts[1] - 1, parts[2]);
                    if (dAnul >= hace30Dias && dAnul <= new Date(hoy.getTime() + 86400000)) {
                        anuladasUltimos30++;
                    }
                }
            }
        } else if (st === "VIGENTE") {
            vigentes++;
        }
    });

    return { vigentes, anuladasUltimos30, anuladasTotal, totalCargadas: polizas.length };
}

function toggleSecretInputVisibility(inputId, btnEl) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    if (btnEl) {
        btnEl.innerHTML = show ? `<i class="fa-solid fa-eye-slash"></i>` : `<i class="fa-solid fa-eye"></i>`;
    }
}

function normalizeUrl(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    return `https://${u}`;
}

function renderCompaniasWorkspace() {
    const listEl = document.getElementById("companias-cards-list");
    const panelEl = document.getElementById("compania-detail-panel");
    if (!listEl || !panelEl) return;

    const companias = DB.getCompanias();
    const metaMap = DB.getCompaniasMetaMap();

    if (!selectedCompaniaView || !companias.includes(selectedCompaniaView)) {
        selectedCompaniaView = companias[0] || null;
    }

    listEl.innerHTML = "";
    if (companias.length === 0) {
        listEl.innerHTML = `<p class="muted-text">No hay compañías registradas.</p>`;
        panelEl.innerHTML = `<p class="muted-text">Agregá una compañía para comenzar.</p>`;
        return;
    }

    companias.forEach(comp => {
        const stats = getCompaniaStats(comp);
        const meta = metaMap[comp];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `compania-card-btn ${selectedCompaniaView === comp ? "active" : ""}`;
        btn.onclick = () => {
            selectedCompaniaView = comp;
            renderCompaniasWorkspace();
        };
        btn.innerHTML = `
            <div>
                <div style="font-weight:700; font-size:0.86rem;">${escapeHtml(comp)}</div>
                <div class="muted-text" style="font-size:0.72rem;">
                    CUIT: ${meta.cuit ? `<strong>${escapeHtml(meta.cuit)}</strong>` : "Sin CUIT"} • PAS: ${meta.codigoPas ? `<strong>${escapeHtml(meta.codigoPas)}</strong>` : "S/C"}
                </div>
            </div>
            <span class="badge badge-auto">${stats.vigentes} vig.</span>
        `;
        listEl.appendChild(btn);
    });

    const activeComp = selectedCompaniaView;
    const meta = metaMap[activeComp];
    const stats = getCompaniaStats(activeComp);
    const portalHref = normalizeUrl(meta.portalLink);

    const linksHtml = meta.linksInteres.length > 0
        ? meta.linksInteres.map(l => {
            const href = normalizeUrl(l.url);
            return `
                <div class="link-item-row">
                    <div>
                        <strong><i class="fa-solid fa-link"></i> ${escapeHtml(l.titulo)}</strong>
                        <div class="muted-text" style="font-size:0.72rem; word-break:break-all;">${escapeHtml(href)}</div>
                    </div>
                    <div class="actions-cell">
                        <a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" class="btn-primary btn-xs" style="text-decoration:none;">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir
                        </a>
                        <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarLinkInteres('${escapeAttr(activeComp)}', '${l.id}')">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join("")
        : `<p class="muted-text">Todavía no agregaste links de interés (ej: Portal Cobranzas, Mesa de Ayuda, Siniestros).</p>`;

    const notasHtml = meta.notasRankeadas.length > 0
        ? meta.notasRankeadas.map((n, idx) => `
            <div class="ranked-note-item">
                <div>
                    <span class="rank-pos">#${idx + 1}</span>
                    <span>${escapeHtml(n.texto)}</span>
                </div>
                <div class="actions-cell">
                    <button type="button" class="btn-outline-dark btn-xs" onclick="moverNotaRank('${escapeAttr(activeComp)}', '${n.id}', -1)" ${idx === 0 ? "disabled" : ""}>
                        <i class="fa-solid fa-arrow-up"></i>
                    </button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="moverNotaRank('${escapeAttr(activeComp)}', '${n.id}', 1)" ${idx === meta.notasRankeadas.length - 1 ? "disabled" : ""}>
                        <i class="fa-solid fa-arrow-down"></i>
                    </button>
                    <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarNotaRank('${escapeAttr(activeComp)}', '${n.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join("")
        : `<p class="muted-text">Aún no cargaste notas para rankear.</p>`;

    const materialesHtml = meta.materiales.length > 0
        ? meta.materiales.map(m => `
            <div class="material-item">
                <div>
                    <strong><i class="fa-regular fa-file-lines"></i> ${escapeHtml(m.nombre)}</strong>
                    <div class="muted-text" style="font-size:0.72rem;">Subido: ${formatDate(m.fecha)} ${m.tamano ? `• ${escapeHtml(m.tamano)}` : ""}</div>
                </div>
                <div class="actions-cell">
                    ${m.dataUrl ? `<a class="btn-primary btn-xs" style="text-decoration:none;" href="${m.dataUrl}" download="${escapeAttr(m.nombre)}"><i class="fa-solid fa-download"></i> Bajar</a>` : ""}
                    <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarMaterialCompania('${escapeAttr(activeComp)}', '${m.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join("")
        : `<p class="muted-text">No hay formularios o manuales de suscripción subidos para esta compañía.</p>`;

    panelEl.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <div>
                <h3 style="font-size:1.1rem; color:var(--primary);">${escapeHtml(activeComp)}</h3>
                <span class="muted-text">
                    CUIT para facturar: <strong>${meta.cuit ? escapeHtml(meta.cuit) : "No cargado"}</strong> • Código PAS: <strong>${meta.codigoPas ? escapeHtml(meta.codigoPas) : "No cargado"}</strong>
                </span>
            </div>
            <div class="actions-cell">
                <button type="button" class="btn-secondary btn-xs" onclick="openComisionesForCompany('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-coins"></i> Comisiones
                </button>
                <button type="button" class="btn-outline-dark btn-xs" onclick="currentCompanyFilter='${escapeAttr(activeComp)}'; switchMainTab('polizas'); renderCompanyFiltersAndSelects(); renderPolizas();">
                    <i class="fa-solid fa-filter"></i> Ver pólizas
                </button>
                ${companias.length > 1 ? `<button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarCompania('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-trash"></i> Eliminar
                </button>` : ""}
            </div>
        </div>

        <div class="stats-row">
            <div class="stat-box">
                <div class="stat-num">${stats.vigentes}</div>
                <div class="stat-label">Pólizas vigentes en la compañía</div>
            </div>
            <div class="stat-box stat-danger">
                <div class="stat-num">${stats.anuladasUltimos30}</div>
                <div class="stat-label">Anuladas en los últimos 30 días</div>
            </div>
            <div class="stat-box">
                <div class="stat-num">${stats.anuladasTotal}</div>
                <div class="stat-label">Anuladas históricas registradas</div>
            </div>
        </div>

        <!-- Datos de Facturación y Acceso al Portal PAS -->
        <div class="comp-section-block" style="margin-top:0.4rem; padding-top:0.6rem;">
            <h4><i class="fa-solid fa-key"></i> Datos de Facturación y Credenciales del Portal PAS</h4>
            <div class="form-grid">
                <div class="input-group">
                    <label>CUIT de la Compañía (para facturar)</label>
                    <input type="text" id="comp-cuit-input" value="${escapeAttr(meta.cuit || "")}" placeholder="Ej: 30-50000000-7">
                </div>
                <div class="input-group">
                    <label>Código de PAS</label>
                    <input type="text" id="comp-codigo-pas-input" value="${escapeAttr(meta.codigoPas || "")}" placeholder="Código de productor / organizador">
                </div>
                <div class="input-group">
                    <label>Usuario del Portal PAS</label>
                    <div class="secret-field-row">
                        <input type="password" id="comp-portal-user-input" value="${escapeAttr(meta.portalUsuario || "")}" placeholder="Usuario del portal">
                        <button type="button" class="eye-btn" onclick="toggleSecretInputVisibility('comp-portal-user-input', this)" title="Mostrar / ocultar usuario">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                    </div>
                </div>
                <div class="input-group">
                    <label>Contraseña del Portal PAS</label>
                    <div class="secret-field-row">
                        <input type="password" id="comp-portal-pass-input" value="${escapeAttr(meta.portalPassword || "")}" placeholder="Contraseña del portal">
                        <button type="button" class="eye-btn" onclick="toggleSecretInputVisibility('comp-portal-pass-input', this)" title="Mostrar / ocultar contraseña">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                    </div>
                </div>
                <div class="input-group full-col">
                    <label>Link de acceso directo al Portal de Productores</label>
                    <div class="inline-form">
                        <input type="text" id="comp-portal-link-input" value="${escapeAttr(meta.portalLink || "")}" placeholder="https://portalproductores.compania.com">
                        ${portalHref ? `<a href="${escapeAttr(portalHref)}" target="_blank" rel="noopener noreferrer" class="btn-secondary btn-xs" style="text-decoration:none; align-items:center;">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i> Ir al Portal
                        </a>` : ""}
                    </div>
                </div>
            </div>
            <div style="margin-top:0.5rem;">
                <button type="button" class="btn-primary btn-xs" onclick="guardarDatosCompania('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-floppy-disk"></i> Guardar Datos de Compañía
                </button>
            </div>
        </div>

        <!-- Links de Interés (Portal Cobranzas, Mesa de Ayuda, etc.) -->
        <div class="comp-section-block">
            <h4><i class="fa-solid fa-link"></i> Links de Interés (Portal Cobranzas, Mesa de Ayuda, etc.)</h4>
            <div class="inline-form" style="margin-bottom:0.6rem;">
                <input type="text" id="comp-link-titulo-input" placeholder="Ej: Portal Cobranzas / Mesa de Ayuda">
                <input type="text" id="comp-link-url-input" placeholder="https://...">
                <button type="button" class="btn-secondary btn-xs" onclick="agregarLinkInteres('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-plus"></i> Agregar Link
                </button>
            </div>
            <div>${linksHtml}</div>
        </div>

        <!-- Ranking de Notas -->
        <div class="comp-section-block">
            <h4><i class="fa-solid fa-ranking-star"></i> Notas y Preferencias</h4>
            <div class="inline-form" style="margin-bottom:0.6rem;">
                <input type="text" id="comp-nueva-nota-input" placeholder='Ej: "Mejor costo en autos" o "Toma fuera de pautas"...'>
                <button type="button" class="btn-secondary btn-xs" onclick="agregarNotaRank('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-plus"></i> Agregar Nota
                </button>
            </div>
            <div>${notasHtml}</div>
        </div>

        <!-- Material -->
        <div class="comp-section-block">
            <h4><i class="fa-solid fa-folder-open"></i> Material de la Compañía (Formularios, Manuales de Suscripción, etc.)</h4>
            <div class="inline-form" style="margin-bottom:0.6rem;">
                <input type="file" id="comp-material-file" style="font-size:0.78rem;">
                <button type="button" class="btn-primary btn-xs" onclick="subirMaterialCompania('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-upload"></i> Subir Material
                </button>
            </div>
            <div>${materialesHtml}</div>
        </div>
    `;
}

function guardarDatosCompania(compName) {
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.cuit = document.getElementById("comp-cuit-input")?.value.trim() || "";
    meta.codigoPas = document.getElementById("comp-codigo-pas-input")?.value.trim() || "";
    meta.portalUsuario = document.getElementById("comp-portal-user-input")?.value || "";
    meta.portalPassword = document.getElementById("comp-portal-pass-input")?.value || "";
    meta.portalLink = document.getElementById("comp-portal-link-input")?.value.trim() || "";

    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
    renderComisionesView();
    alert("Datos de la compañía guardados.");
}

function agregarLinkInteres(compName) {
    const tituloEl = document.getElementById("comp-link-titulo-input");
    const urlEl = document.getElementById("comp-link-url-input");
    const titulo = tituloEl?.value.trim() || "";
    const url = urlEl?.value.trim() || "";
    if (!titulo || !url) {
        alert("Completá el nombre del link y la URL.");
        return;
    }
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.linksInteres.push({
        id: nextUid("LINK"),
        titulo,
        url: normalizeUrl(url)
    });
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

function eliminarLinkInteres(compName, linkId) {
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.linksInteres = meta.linksInteres.filter(l => l.id !== linkId);
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

function agregarNotaRank(compName) {
    const input = document.getElementById("comp-nueva-nota-input");
    if (!input) return;
    const texto = input.value.trim();
    if (!texto) return;
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.notasRankeadas.push({
        id: nextUid("NOTE"),
        texto
    });
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

function moverNotaRank(compName, noteId, delta) {
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    const idx = meta.notasRankeadas.findIndex(n => n.id === noteId);
    if (idx < 0) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= meta.notasRankeadas.length) return;
    const temp = meta.notasRankeadas[idx];
    meta.notasRankeadas[idx] = meta.notasRankeadas[targetIdx];
    meta.notasRankeadas[targetIdx] = temp;
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

function eliminarNotaRank(compName, noteId) {
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.notasRankeadas = meta.notasRankeadas.filter(n => n.id !== noteId);
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

function subirMaterialCompania(compName) {
    const fileInput = document.getElementById("comp-material-file");
    if (!fileInput || !fileInput.files.length) {
        alert("Seleccioná un archivo (formulario, manual de suscripción, PDF, Excel, etc.).");
        return;
    }
    const file = fileInput.files[0];
    const maxBytes = 2.5 * 1024 * 1024;
    const todayStr = new Date().toISOString().slice(0, 10);
    const sizeLabel = file.size < 1024 * 1024
        ? `${Math.max(1, Math.round(file.size / 1024))} KB`
        : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);

    if (file.size <= maxBytes) {
        const reader = new FileReader();
        reader.onload = function (evt) {
            meta.materiales.unshift({
                id: nextUid("MAT"),
                nombre: file.name,
                tipo: file.type || "archivo",
                tamano: sizeLabel,
                fecha: todayStr,
                dataUrl: evt.target.result
            });
            DB.saveCompaniaMeta(compName, meta);
            renderCompaniasWorkspace();
        };
        reader.readAsDataURL(file);
    } else {
        meta.materiales.unshift({
            id: nextUid("MAT"),
            nombre: file.name,
            tipo: file.type || "archivo",
            tamano: `${sizeLabel} (referencia)`,
            fecha: todayStr,
            dataUrl: ""
        });
        DB.saveCompaniaMeta(compName, meta);
        alert("El archivo supera 2.5 MB para almacenamiento local directo; se guardó el registro de referencia en la compañía.");
        renderCompaniasWorkspace();
    }
}

function eliminarMaterialCompania(compName, matId) {
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.materiales = meta.materiales.filter(m => m.id !== matId);
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

// ==========================================
// 3C. COMISIONES MENSUALES Y COMPARATIVA DE FACTURACIÓN
// ==========================================
function openComisionesForCompany(compName) {
    switchMainTab("comisiones");
    const sel = document.getElementById("comision-compania-select");
    if (sel && compName) {
        sel.value = compName;
        renderComisionesView();
    }
}

function populateComisionesSelectors() {
    const compSel = document.getElementById("comision-compania-select");
    const yearSel = document.getElementById("comision-anio-select");
    if (!compSel || !yearSel) return;

    const comps = DB.getCompanias();
    const prevComp = compSel.value;
    compSel.innerHTML = "";
    comps.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        if (c === prevComp) opt.selected = true;
        compSel.appendChild(opt);
    });

    const currentYear = new Date().getFullYear();
    const prevYear = yearSel.value || String(currentYear);
    const years = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
    yearSel.innerHTML = "";
    years.forEach(y => {
        const opt = document.createElement("option");
        opt.value = String(y);
        opt.textContent = String(y);
        if (String(y) === prevYear) opt.selected = true;
        yearSel.appendChild(opt);
    });
}

function formatMoneyARS(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num === 0 && (val === "" || val === null || val === undefined)) return "-";
    return num.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 2 });
}

function renderComisionesView() {
    const tbody = document.getElementById("comisiones-tbody");
    const compSel = document.getElementById("comision-compania-select");
    const yearSel = document.getElementById("comision-anio-select");
    const banner = document.getElementById("comision-cuit-banner");
    const summaryRow = document.getElementById("comisiones-summary-row");
    if (!tbody || !compSel || !yearSel) return;

    const comp = compSel.value || DB.getCompanias()[0] || "";
    const year = yearSel.value || String(new Date().getFullYear());
    const meta = DB.getCompaniasMetaMap()[comp];

    if (banner) {
        banner.innerHTML = meta && meta.cuit
            ? `Facturar a <strong>${escapeHtml(comp)}</strong> — CUIT: <strong>${escapeHtml(meta.cuit)}</strong>`
            : `Compañía: <strong>${escapeHtml(comp)}</strong> — <span style="color:#d97706;">Sin CUIT cargado</span>`;
    }

    const allComs = DB.getComisiones();
    if (!allComs[comp]) allComs[comp] = {};
    if (!allComs[comp][year]) allComs[comp][year] = {};
    const yearData = allComs[comp][year];

    let totalAnual = 0;
    let mesesFacturados = 0;

    for (let m = 0; m < 12; m++) {
        const entry = yearData[m] || {};
        const monto = parseFloat(entry.monto);
        if (Number.isFinite(monto) && monto > 0) {
            totalAnual += monto;
        }
        if (entry.enviada) mesesFacturados++;
    }

    if (summaryRow) {
        summaryRow.innerHTML = `
            <div class="stat-box">
                <div class="stat-num">${mesesFacturados} / 12</div>
                <div class="stat-label">Meses con "Mandé factura" en ${year}</div>
            </div>
            <div class="stat-box">
                <div class="stat-num" style="font-size:1.15rem;">${formatMoneyARS(totalAnual)}</div>
                <div class="stat-label">Total facturado acumulado en ${year}</div>
            </div>
            <div class="stat-box">
                <div class="stat-num" style="font-size:1.05rem;">${meta && meta.cuit ? escapeHtml(meta.cuit) : "Sin CUIT"}</div>
                <div class="stat-label">CUIT de facturación (${escapeHtml(comp)})</div>
            </div>
        `;
    }

    tbody.innerHTML = "";
    for (let m = 0; m < 12; m++) {
        const entry = yearData[m] || { enviada: false, fechaEnvio: "", monto: "", nota: "" };
        const montoActual = entry.monto !== "" && entry.monto !== undefined ? parseFloat(entry.monto) : null;

        // Mes anterior (si es enero, toma diciembre del año anterior)
        let prevEntry = null;
        if (m > 0) {
            prevEntry = (yearData[m - 1]) || null;
        } else {
            const prevYear = String(Number(year) - 1);
            prevEntry = (allComs[comp] && allComs[comp][prevYear] && allComs[comp][prevYear][11]) || null;
        }
        const montoPrev = prevEntry && prevEntry.monto !== "" && prevEntry.monto !== undefined ? parseFloat(prevEntry.monto) : null;

        let compHtml = `<span class="muted-text">Sin dato anterior</span>`;
        if (montoActual !== null && Number.isFinite(montoActual) && montoPrev !== null && Number.isFinite(montoPrev) && montoPrev > 0) {
            const diff = montoActual - montoPrev;
            const pct = ((diff / montoPrev) * 100).toFixed(1);
            if (diff >= 0) {
                compHtml = `<span class="badge badge-auto"><i class="fa-solid fa-arrow-trend-up"></i> +${formatMoneyARS(diff)} (+${pct}%)</span>`;
            } else {
                compHtml = `<span class="badge badge-manual"><i class="fa-solid fa-arrow-trend-down"></i> ${formatMoneyARS(diff)} (${pct}%)</span>`;
            }
        } else if (montoActual !== null && Number.isFinite(montoActual)) {
            compHtml = `<span class="muted-text">Primer registro</span>`;
        }

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${MESES_NOMBRE[m]} ${year}</strong></td>
            <td>
                ${entry.enviada
                    ? `<span class="badge badge-auto"><i class="fa-solid fa-check"></i> Mandé factura</span>`
                    : `<span class="badge badge-warn">Pendiente</span>`}
            </td>
            <td>${entry.fechaEnvio ? `<strong>${escapeHtml(entry.fechaEnvio)}</strong>` : `<span class="muted-text">-</span>`}</td>
            <td>
                <input type="number" step="0.01" min="0" id="com-monto-${m}" value="${escapeAttr(entry.monto ?? "")}" placeholder="0.00" style="width:125px; padding:0.35rem 0.5rem; border:1px solid #cbd5e1; border-radius:6px; font-size:0.8rem;">
            </td>
            <td>${compHtml}</td>
            <td>
                <input type="text" id="com-nota-${m}" value="${escapeAttr(entry.nota || "")}" placeholder="Nota / N° factura..." style="width:150px; padding:0.35rem 0.5rem; border:1px solid #cbd5e1; border-radius:6px; font-size:0.8rem;">
            </td>
            <td>
                <div class="actions-cell">
                    <button type="button" class="btn-secondary btn-xs" onclick="marcarMandeFactura('${escapeAttr(comp)}', '${year}', ${m})">
                        <i class="fa-solid fa-paper-plane"></i> Mandé factura
                    </button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="guardarFilaComision('${escapeAttr(comp)}', '${year}', ${m})">
                        <i class="fa-solid fa-floppy-disk"></i> Guardar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    }
}

function guardarFilaComision(comp, year, monthIdx, forceEnviada = null) {
    const montoVal = document.getElementById(`com-monto-${monthIdx}`)?.value ?? "";
    const notaVal = document.getElementById(`com-nota-${monthIdx}`)?.value.trim() ?? "";

    const allComs = DB.getComisiones();
    if (!allComs[comp]) allComs[comp] = {};
    if (!allComs[comp][year]) allComs[comp][year] = {};

    const prev = allComs[comp][year][monthIdx] || {};
    const enviada = forceEnviada !== null ? forceEnviada : !!prev.enviada;
    let fechaEnvio = prev.fechaEnvio || "";
    if (forceEnviada === true) {
        fechaEnvio = formatNowDateTime();
    }

    allComs[comp][year][monthIdx] = {
        enviada,
        fechaEnvio,
        monto: montoVal,
        nota: notaVal
    };

    DB.saveAllComisiones(allComs);
    renderComisionesView();
}

function marcarMandeFactura(comp, year, monthIdx) {
    guardarFilaComision(comp, year, monthIdx, true);
    pushNotification({
        eventKey: `COM_ENV_${comp}_${year}_${monthIdx}_${Date.now()}`,
        tipo: "Comisiones",
        mensaje: `Marcó "Mandé factura" de comisiones para ${comp} (${MESES_NOMBRE[monthIdx]} ${year}).`
    });
    renderNotificationBell();
}

// ==========================================
// 4. GESTIÓN DE CLIENTES (VIGENTES, ANULADAS Y VENCIDAS)
// ==========================================
function isClienteIncompleto(c) {
    return !c.domicilio || !c.domicilio.trim() ||
           !c.telefono || !c.telefono.trim() ||
           !c.mail || !c.mail.trim();
}

function getFaltantesCliente(c) {
    const faltan = [];
    if (!c.domicilio || !c.domicilio.trim()) faltan.push("Domicilio");
    if (!c.telefono || !c.telefono.trim()) faltan.push("Teléfono");
    if (!c.mail || !c.mail.trim()) faltan.push("Email");
    return faltan;
}

function checkIncompleteClientes() {
    const clientes = DB.getClientes();
    const incompletos = clientes.filter(isClienteIncompleto);
    const panel = document.getElementById("incomplete-clients-panel");
    const countSpan = document.getElementById("incomplete-count");
    const navBadge = document.getElementById("clientes-incomplete-badge");

    if (incompletos.length > 0) {
        countSpan.textContent = incompletos.length;
        panel.classList.remove("hidden");
        if (navBadge) {
            navBadge.textContent = incompletos.length;
            navBadge.classList.remove("hidden");
        }
    } else {
        panel.classList.add("hidden");
        if (navBadge) navBadge.classList.add("hidden");
    }
}

function setClientIncompleteFilter(checked) {
    const cb = document.getElementById("filter-only-incomplete-page");
    if (cb) {
        cb.checked = checked;
        renderClientesPage();
    }
}

const searchClientesPageEl = document.getElementById("search-clientes-page");
if (searchClientesPageEl) {
    searchClientesPageEl.addEventListener("input", renderClientesPage);
}

function getFilteredClientesPage() {
    const onlyIncomplete = document.getElementById("filter-only-incomplete-page")?.checked || false;
    const term = (document.getElementById("search-clientes-page")?.value || "").toLowerCase().trim();

    let clientes = DB.getClientes().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    if (onlyIncomplete) clientes = clientes.filter(isClienteIncompleto);
    if (term) {
        clientes = clientes.filter(c =>
            String(c.nombre || "").toLowerCase().includes(term) ||
            String(c.dni || "").toLowerCase().includes(term) ||
            String(c.nota || "").toLowerCase().includes(term)
        );
    }
    return clientes;
}

function getClientePolizasResumenHtml(clienteId) {
    const polizas = DB.getPolizas().filter(p => p.clienteId === clienteId);
    if (polizas.length === 0) {
        return `<span class="muted-text">Sin pólizas cargadas</span>`;
    }

    const vigentes = polizas.filter(p => getPolizaVigenciaStatus(p) === "VIGENTE");
    const anuladas = polizas.filter(p => getPolizaVigenciaStatus(p) === "ANULADA");
    const vencidas = polizas.filter(p => getPolizaVigenciaStatus(p) === "VENCIDA");

    const renderGroup = (title, list, badgeHtml) => {
        if (list.length === 0) return "";
        const rows = list.map(p => {
            const ramoLabel = p.ramo || (p.bien && p.bien.tipo) || "Riesgo";
            const extraRiesgo = p.bien && p.bien.patente ? ` (${p.bien.patente})` : "";
            return `
                <div class="client-poliza-pill">
                    <span>
                        <strong>#${escapeHtml(p.numero)}</strong> • ${escapeHtml(p.compania)} • ${escapeHtml(ramoLabel)}${escapeHtml(extraRiesgo)}
                        <small class="muted-text">(${formatDate(p.inicioVigencia)} → ${formatDate(p.finVigencia)})</small>
                    </span>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="verDetalle('${p.id}')">Ver</button>
                </div>
            `;
        }).join("");

        return `
            <div class="client-status-group">
                <div class="client-status-title">
                    <span>${title}</span>
                    ${badgeHtml}
                </div>
                ${rows}
            </div>
        `;
    };

    return `
        ${renderGroup("Vigentes", vigentes, `<span class="badge badge-auto">${vigentes.length}</span>`)}
        ${renderGroup("Anuladas", anuladas, `<span class="badge badge-anulada">${anuladas.length}</span>`)}
        ${renderGroup("Vencidas", vencidas, `<span class="badge badge-vencida">${vencidas.length}</span>`)}
    `;
}

function updateClientesSelectedCount() {
    const el = document.getElementById("clientes-selected-count");
    if (el) el.textContent = `${selectedClienteIds.size} seleccionado(s)`;
}

function toggleClienteSelection(id, checked) {
    if (checked) selectedClienteIds.add(id);
    else selectedClienteIds.delete(id);
    updateClientesSelectedCount();
    syncSelectAllClientesPageCheckbox();
}

function toggleSelectAllClientesPage(checked) {
    const visible = getFilteredClientesPage();
    visible.forEach(c => {
        if (checked) selectedClienteIds.add(c.id);
        else selectedClienteIds.delete(c.id);
    });
    updateClientesSelectedCount();
    renderClientesPage();
}

function seleccionarClientesConFaltantes() {
    const incompletos = DB.getClientes().filter(isClienteIncompleto);
    if (incompletos.length === 0) {
        alert("No hay clientes con datos faltantes.");
        return;
    }
    incompletos.forEach(c => selectedClienteIds.add(c.id));
    updateClientesSelectedCount();
    renderClientesPage();
}

function syncSelectAllClientesPageCheckbox() {
    const cb = document.getElementById("select-all-clientes-page");
    if (!cb) return;
    const visible = getFilteredClientesPage();
    cb.checked = visible.length > 0 && visible.every(c => selectedClienteIds.has(c.id));
}

function eliminarClientesSeleccionados() {
    if (selectedClienteIds.size === 0) {
        alert("Seleccione al menos un cliente para eliminar.");
        return;
    }
    const count = selectedClienteIds.size;
    if (!confirm(`¿Seguro que desea eliminar ${count} cliente(s) seleccionado(s)? También se eliminarán sus pólizas asociadas.`)) {
        return;
    }

    DB.deleteClientesByIds(Array.from(selectedClienteIds));
    selectedClienteIds.clear();
    updateClientesSelectedCount();
    populateClientesSelect();
    renderClientesPage();
    renderPolizas();
    renderSiniestros();
    renderCompaniasWorkspace();
    checkIncompleteClientes();
    checkRenovaciones();
    checkCobranzaEfectivo();
}

function renderClientesPage() {
    const tbody = document.getElementById("clientes-page-tbody");
    if (!tbody) return;
    const clientes = getFilteredClientesPage();

    tbody.innerHTML = "";
    if (clientes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 1.5rem; color:#6b7280;">No hay clientes para mostrar con este filtro.</td></tr>`;
        syncSelectAllClientesPageCheckbox();
        return;
    }

    clientes.forEach(c => {
        const faltantes = getFaltantesCliente(c);
        const estadoHtml = faltantes.length > 0
            ? `<div style="margin-top:0.2rem;"><span class="badge badge-warn"><i class="fa-solid fa-triangle-exclamation"></i> Falta: ${faltantes.join(", ")}</span></div>`
            : `<div style="margin-top:0.2rem;"><span class="badge badge-auto"><i class="fa-solid fa-check"></i> Datos completos</span></div>`;

        const notaHtml = c.nota ? `<div class="note-preview"><i class="fa-regular fa-note-sticky"></i> ${escapeHtml(c.nota)}</div>` : "";
        const checked = selectedClienteIds.has(c.id) ? "checked" : "";
        const polizasHtml = getClientePolizasResumenHtml(c.id);

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="col-check">
                <input type="checkbox" ${checked} onchange="toggleClienteSelection('${c.id}', this.checked)">
            </td>
            <td>
                <strong>${escapeHtml(c.nombre)}</strong>
                ${estadoHtml}
                ${notaHtml}
            </td>
            <td>${escapeHtml(c.dni)}</td>
            <td>
                <div><i class="fa-solid fa-phone" style="color:#6b7280;"></i> ${c.telefono ? escapeHtml(c.telefono) : "<span class='muted-text'>Sin tel.</span>"}</div>
                <div><i class="fa-solid fa-envelope" style="color:#6b7280;"></i> ${c.mail ? escapeHtml(c.mail) : "<span class='muted-text'>Sin mail</span>"}</div>
                <div><i class="fa-solid fa-location-dot" style="color:#6b7280;"></i> ${c.domicilio ? escapeHtml(c.domicilio) : "<span class='muted-text'>Sin domicilio</span>"}</div>
            </td>
            <td style="min-width:290px;">${polizasHtml}</td>
            <td>
                <div class="actions-cell">
                    <button class="btn-primary btn-xs" onclick="openClienteModal('${c.id}')">
                        <i class="fa-solid fa-pen"></i> Editar
                    </button>
                    <button class="btn-secondary btn-xs" onclick="openPolizaModal(null, '${c.id}')">
                        <i class="fa-solid fa-plus"></i> Póliza
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    syncSelectAllClientesPageCheckbox();
}

function openClienteModal(clienteId = null) {
    const form = document.getElementById("form-cliente");
    form.reset();
    document.getElementById("cli-id").value = "";
    const polSection = document.getElementById("cliente-polizas-section");
    const polList = document.getElementById("cliente-polizas-list");

    if (clienteId) {
        const c = DB.getClientes().find(item => item.id === clienteId);
        if (c) {
            document.getElementById("modal-cliente-title").innerHTML = `<i class="fa-solid fa-user-pen"></i> Editar Cliente`;
            document.getElementById("cli-id").value = c.id;
            document.getElementById("cli-nombre").value = c.nombre || "";
            document.getElementById("cli-dni").value = c.dni || "";
            document.getElementById("cli-domicilio").value = c.domicilio || "";
            document.getElementById("cli-telefono").value = c.telefono || "";
            document.getElementById("cli-mail").value = c.mail || "";
            document.getElementById("cli-nota").value = c.nota || "";

            polSection.classList.remove("hidden");
            polList.innerHTML = getClientePolizasResumenHtml(c.id);
            document.getElementById("btn-nueva-poliza-cliente").onclick = () => {
                closeModal("modal-cliente");
                openPolizaModal(null, c.id);
            };
        }
    } else {
        document.getElementById("modal-cliente-title").innerHTML = `<i class="fa-solid fa-user-plus"></i> Nuevo Cliente`;
        polSection.classList.add("hidden");
    }

    openModal("modal-cliente");
}

document.getElementById("form-cliente").addEventListener("submit", (e) => {
    e.preventDefault();
    const existingId = document.getElementById("cli-id").value;
    const clienteData = {
        id: existingId || nextUid("CLI"),
        nombre: document.getElementById("cli-nombre").value.trim(),
        dni: document.getElementById("cli-dni").value.trim(),
        domicilio: document.getElementById("cli-domicilio").value.trim(),
        telefono: document.getElementById("cli-telefono").value.trim(),
        mail: document.getElementById("cli-mail").value.trim(),
        nota: document.getElementById("cli-nota").value.trim()
    };

    DB.upsertCliente(clienteData);

    const polizas = DB.getPolizas().map(p => {
        if (p.clienteId === clienteData.id) {
            return {
                ...p,
                clienteNombre: clienteData.nombre,
                clienteDni: clienteData.dni,
                clienteDomicilio: clienteData.domicilio,
                clienteTelefono: clienteData.telefono,
                clienteMail: clienteData.mail,
                clienteNota: clienteData.nota
            };
        }
        return p;
    });
    DB.saveAllPolizas(polizas);

    closeModal("modal-cliente");
    populateClientesSelect(clienteData.id);
    renderPolizas();
    renderClientesPage();
    checkIncompleteClientes();
});

// ==========================================
// 5. GESTIÓN DE PÓLIZAS (RAMOS, HILOS, ADJUNTOS Y FILTRO AL ESCRIBIR)
// ==========================================
function populateRamoSelect(selectedRamo = "Automotor") {
    const sel = document.getElementById("pol-ramo");
    if (!sel) return;
    sel.innerHTML = "";
    RAMOS_LISTA.forEach(r => {
        const opt = document.createElement("option");
        opt.value = r;
        opt.textContent = r;
        if (r === selectedRamo) opt.selected = true;
        sel.appendChild(opt);
    });
}

function populateRenuevaDeSelect(clienteId, currentPolizaId = "", selectedRenuevaId = "") {
    const sel = document.getElementById("pol-renueva-de");
    if (!sel) return;
    const candidatos = DB.getPolizas().filter(p =>
        p.id !== currentPolizaId && (!clienteId || p.clienteId === clienteId)
    );
    sel.innerHTML = `<option value="">No (Póliza nueva / sin hilo)</option>`;
    candidatos.forEach(p => {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = `Renueva Póliza #${p.numero} (${p.compania} • ${p.ramo || "Riesgo"} • Vto ${formatDate(p.finVigencia)})`;
        if (p.id === selectedRenuevaId) opt.selected = true;
        sel.appendChild(opt);
    });
}

function onRamoChange() {
    const ramo = document.getElementById("pol-ramo").value;
    const isVehiculo = ["Automotor", "Motovehículo", "Flota"].includes(ramo);
    const isInmueble = ["Combinado familiar", "Integral de comercio", "Incendio"].includes(ramo);

    document.getElementById("fields-vehiculo").classList.toggle("hidden", !isVehiculo);
    document.getElementById("fields-inmueble").classList.toggle("hidden", !isInmueble);
    document.getElementById("fields-otro-ramo").classList.toggle("hidden", isVehiculo || isInmueble);
}

function toggleEfectivoCobranzaBox() {
    const pago = document.getElementById("pol-pago").value;
    const isEfectivo = String(pago).toLowerCase().includes("efectivo");
    document.getElementById("box-efectivo-cobranza").classList.toggle("hidden", !isEfectivo);
}

function toggleAnulacionFields() {
    const estado = document.getElementById("pol-estado").value;
    const isAnulada = estado === "ANULADA";
    document.getElementById("anulacion-motivo-group").classList.toggle("hidden", !isAnulada);
    const fechaInput = document.getElementById("pol-fecha-anulacion");
    fechaInput.classList.toggle("hidden", !isAnulada);
    if (isAnulada && !fechaInput.value) {
        fechaInput.value = new Date().toISOString().slice(0, 10);
    }
}

// Buscador de cliente: oculto hasta que escriba nombre o DNI/CUIT
function populateClientesSelect(selectedId = "") {
    const select = document.getElementById("pol-cliente");
    const searchInput = document.getElementById("pol-cliente-search");
    const hint = document.getElementById("pol-cliente-hint");
    const clientes = DB.getClientes().sort((a, b) => a.nombre.localeCompare(b.nombre));

    select.innerHTML = "";
    clientes.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.nombre} — DNI/CUIT: ${c.dni}`;
        opt.dataset.search = `${c.nombre} ${c.dni}`.toLowerCase();
        if (c.id === selectedId) {
            opt.selected = true;
            searchInput.value = c.nombre;
        }
        select.appendChild(opt);
    });

    if (selectedId) {
        select.classList.remove("hidden");
        if (hint) hint.classList.add("hidden");
        filterPolizaClienteOptions(false);
    } else {
        searchInput.value = "";
        select.value = "";
        select.classList.add("hidden");
        if (hint) {
            hint.textContent = "Escriba el nombre o DNI/CUIT del cliente para mostrar y filtrar coincidencias.";
            hint.classList.remove("hidden");
        }
    }
}

function filterPolizaClienteOptions(autoSelectFirst = true) {
    const term = document.getElementById("pol-cliente-search").value.toLowerCase().trim();
    const select = document.getElementById("pol-cliente");
    const hint = document.getElementById("pol-cliente-hint");

    if (!term) {
        select.classList.add("hidden");
        select.value = "";
        if (hint) {
            hint.textContent = "Escriba el nombre o DNI/CUIT del cliente para mostrar y filtrar coincidencias.";
            hint.classList.remove("hidden");
        }
        return;
    }

    select.classList.remove("hidden");
    let firstVisible = null;
    let visibleCount = 0;

    Array.from(select.options).forEach(opt => {
        const match = (opt.dataset.search || opt.textContent.toLowerCase()).includes(term);
        opt.hidden = !match;
        if (match) {
            visibleCount++;
            if (!firstVisible) firstVisible = opt;
        }
    });

    if (hint) {
        if (visibleCount === 0) {
            hint.textContent = "No se encontraron clientes con ese nombre o DNI.";
            hint.classList.remove("hidden");
        } else {
            hint.classList.add("hidden");
        }
    }

    if (autoSelectFirst && firstVisible && (!select.value || select.options[select.selectedIndex]?.hidden)) {
        firstVisible.selected = true;
        populateRenuevaDeSelect(firstVisible.value, document.getElementById("pol-id").value);
    }
}

function syncClienteSearchFromSelect() {
    const select = document.getElementById("pol-cliente");
    const opt = select.options[select.selectedIndex];
    if (opt && !opt.hidden) {
        const cliente = DB.getClientes().find(c => c.id === opt.value);
        if (cliente) {
            document.getElementById("pol-cliente-search").value = cliente.nombre;
            populateRenuevaDeSelect(cliente.id, document.getElementById("pol-id").value);
        }
    }
}

function readFilesAsAttachments(fileList, targetArray, renderCallback) {
    const maxBytes = 2.5 * 1024 * 1024;
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    files.forEach(file => {
        const sizeLabel = file.size < 1024 * 1024
            ? `${Math.max(1, Math.round(file.size / 1024))} KB`
            : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

        if (file.size <= maxBytes) {
            const reader = new FileReader();
            reader.onload = function (evt) {
                targetArray.push({
                    id: nextUid("ATT"),
                    nombre: file.name,
                    tipo: file.type || "archivo",
                    tamano: sizeLabel,
                    dataUrl: evt.target.result
                });
                renderCallback();
            };
            reader.readAsDataURL(file);
        } else {
            targetArray.push({
                id: nextUid("ATT"),
                nombre: file.name,
                tipo: file.type || "archivo",
                tamano: `${sizeLabel} (sin vista previa)`,
                dataUrl: ""
            });
            renderCallback();
        }
    });
}

function agregarAdjuntosPolizaTemp() {
    const inp = document.getElementById("pol-adjuntos-input");
    if (!inp || !inp.files.length) {
        alert("Seleccioná uno o más archivos (fotos del auto, factura de bici, etc.).");
        return;
    }
    readFilesAsAttachments(inp.files, tempPolizaAdjuntos, renderTempPolizaAdjuntos);
    inp.value = "";
}

function eliminarAdjuntoPolizaTemp(id) {
    tempPolizaAdjuntos = tempPolizaAdjuntos.filter(a => a.id !== id);
    renderTempPolizaAdjuntos();
}

function renderTempPolizaAdjuntos() {
    const box = document.getElementById("pol-adjuntos-list");
    if (!box) return;
    if (tempPolizaAdjuntos.length === 0) {
        box.innerHTML = `<span class="muted-text">Sin archivos adjuntos cargados.</span>`;
        return;
    }
    box.innerHTML = tempPolizaAdjuntos.map(a => {
        const isImg = String(a.tipo || "").startsWith("image/") && a.dataUrl;
        return `
            <div class="attachment-row">
                <div style="display:flex; align-items:center; gap:0.5rem;">
                    ${isImg ? `<img src="${a.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file"></i>`}
                    <div>
                        <strong>${escapeHtml(a.nombre)}</strong>
                        <div class="muted-text" style="font-size:0.7rem;">${escapeHtml(a.tamano || "")}</div>
                    </div>
                </div>
                <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarAdjuntoPolizaTemp('${a.id}')">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
    }).join("");
}

function openPolizaModal(polizaId = null, prefillClienteId = "") {
    renderCompanyFiltersAndSelects();
    const form = document.getElementById("form-poliza");
    form.reset();
    document.getElementById("pol-id").value = "";
    tempPolizaAdjuntos = [];

    if (polizaId) {
        const p = DB.getPolizas().find(item => item.id === polizaId);
        if (!p) return;

        document.getElementById("modal-poliza-title").innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Editar Póliza N° ${escapeHtml(p.numero)}`;
        document.getElementById("pol-id").value = p.id;
        populateClientesSelect(p.clienteId);
        fillCompanySelect("pol-compania", DB.getCompanias(), p.compania);
        document.getElementById("pol-numero").value = p.numero;

        const ramoVal = p.ramo || (p.bien && p.bien.tipo) || "Automotor";
        populateRamoSelect(RAMOS_LISTA.includes(ramoVal) ? ramoVal : "Automotor");
        populateRenuevaDeSelect(p.clienteId, p.id, p.renuevaDeId || "");

        document.getElementById("pol-pago").value = p.pago;
        document.getElementById("pol-nota").value = p.nota || "";
        document.getElementById("pol-inicio").value = p.inicioVigencia;
        document.getElementById("pol-fin").value = p.finVigencia;
        document.getElementById("pol-no-auto").checked = !!p.noRenovacionAuto;

        document.getElementById("pol-vencimiento-efectivo").value = p.vencimientoEfectivo || "";
        document.getElementById("pol-aviso-efectivo").checked = p.avisoCobranzaActivo !== false;
        document.getElementById("pol-nota-cobranza").value = p.notaCobranza || "";

        document.getElementById("pol-estado").value = p.estado || "VIGENTE";
        document.getElementById("pol-motivo-anulacion").value = p.motivoAnulacion || "Falta de pago";
        document.getElementById("pol-fecha-anulacion").value = p.fechaAnulacion || "";

        tempPolizaAdjuntos = Array.isArray(p.adjuntos) ? [...p.adjuntos] : [];
        onRamoChange();

        if (p.bien) {
            document.getElementById("auto-marca").value = p.bien.marca || "";
            document.getElementById("auto-modelo").value = p.bien.modelo || "";
            document.getElementById("auto-anio").value = p.bien.anio || "";
            document.getElementById("auto-patente").value = p.bien.patente || "";
            document.getElementById("auto-motor").value = p.bien.motor || "";
            document.getElementById("auto-chasis").value = p.bien.chasis || "";
            document.getElementById("auto-cobertura").value = p.bien.cobertura || "";

            document.getElementById("inm-rubro").value = p.bien.rubro || "";
            document.getElementById("inm-domicilio").value = p.bien.domicilio || "";
            document.getElementById("otro-ramo-detalle").value = p.bien.detalle || "";
        }
    } else {
        document.getElementById("modal-poliza-title").innerHTML = `<i class="fa-solid fa-file-shield"></i> Cargar Nueva Póliza`;
        populateClientesSelect(prefillClienteId);
        fillCompanySelect("pol-compania", DB.getCompanias());
        populateRamoSelect("Automotor");
        populateRenuevaDeSelect(prefillClienteId, "", "");
        document.getElementById("pol-estado").value = "VIGENTE";
        document.getElementById("pol-aviso-efectivo").checked = true;
        onRamoChange();
    }

    renderTempPolizaAdjuntos();
    toggleEfectivoCobranzaBox();
    toggleAnulacionFields();
    openModal("modal-poliza");
}

document.getElementById("form-poliza").addEventListener("submit", (e) => {
    e.preventDefault();
    const clienteId = document.getElementById("pol-cliente").value;
    const cliente = DB.getClientes().find(c => c.id === clienteId);

    if (!cliente) {
        alert("Escriba el nombre o DNI del cliente y selecciónelo en la lista desplegable.");
        return;
    }

    const compania = document.getElementById("pol-compania").value;
    if (!compania) {
        alert("Seleccione una compañía aseguradora.");
        return;
    }

    const ramo = document.getElementById("pol-ramo").value || "Automotor";
    const isVehiculo = ["Automotor", "Motovehículo", "Flota"].includes(ramo);
    const isInmueble = ["Combinado familiar", "Integral de comercio", "Incendio"].includes(ramo);

    let datosBien = {};
    if (isVehiculo) {
        datosBien = {
            tipoKey: "auto",
            tipo: ramo,
            marca: document.getElementById("auto-marca").value.trim(),
            modelo: document.getElementById("auto-modelo").value.trim(),
            anio: document.getElementById("auto-anio").value.trim(),
            patente: document.getElementById("auto-patente").value.trim().toUpperCase(),
            motor: document.getElementById("auto-motor").value.trim(),
            chasis: document.getElementById("auto-chasis").value.trim(),
            cobertura: document.getElementById("auto-cobertura").value.trim()
        };
    } else if (isInmueble) {
        datosBien = {
            tipoKey: "casa",
            tipo: ramo,
            rubro: document.getElementById("inm-rubro").value.trim(),
            domicilio: document.getElementById("inm-domicilio").value.trim()
        };
    } else {
        datosBien = {
            tipoKey: "otro",
            tipo: ramo,
            detalle: document.getElementById("otro-ramo-detalle").value.trim()
        };
    }

    const estado = document.getElementById("pol-estado").value || "VIGENTE";
    const motivoAnulacion = estado === "ANULADA" ? document.getElementById("pol-motivo-anulacion").value : "";
    const fechaAnulacion = estado === "ANULADA"
        ? (document.getElementById("pol-fecha-anulacion").value || new Date().toISOString().slice(0, 10))
        : "";

    const existingPolId = document.getElementById("pol-id").value;
    const polizaData = {
        id: existingPolId || nextUid("POL"),
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        clienteDni: cliente.dni,
        clienteTelefono: cliente.telefono,
        clienteMail: cliente.mail,
        clienteDomicilio: cliente.domicilio,
        clienteNota: cliente.nota || "",
        compania,
        ramo,
        renuevaDeId: document.getElementById("pol-renueva-de").value || "",
        numero: document.getElementById("pol-numero").value.trim(),
        pago: document.getElementById("pol-pago").value,
        vencimientoEfectivo: document.getElementById("pol-vencimiento-efectivo").value,
        avisoCobranzaActivo: document.getElementById("pol-aviso-efectivo").checked,
        notaCobranza: document.getElementById("pol-nota-cobranza").value.trim(),
        estado,
        motivoAnulacion,
        fechaAnulacion,
        nota: document.getElementById("pol-nota").value.trim(),
        inicioVigencia: document.getElementById("pol-inicio").value,
        finVigencia: document.getElementById("pol-fin").value,
        bien: datosBien,
        adjuntos: [...tempPolizaAdjuntos],
        noRenovacionAuto: document.getElementById("pol-no-auto").checked
    };

    DB.upsertPoliza(polizaData);
    closeModal("modal-poliza");
    renderPolizas();
    renderClientesPage();
    renderCompaniasWorkspace();
    syncSystemNotifications();
    checkRenovaciones();
    checkCobranzaEfectivo();
});

function getPolizaHilo(polizaId) {
    const all = DB.getPolizas();
    const mapById = new Map(all.map(p => [p.id, p]));
    const current = mapById.get(polizaId);
    if (!current) return [];

    // Encontrar raíz del hilo
    let root = current;
    const visitedUp = new Set([root.id]);
    while (root.renuevaDeId && mapById.has(root.renuevaDeId) && !visitedUp.has(root.renuevaDeId)) {
        root = mapById.get(root.renuevaDeId);
        visitedUp.add(root.id);
    }

    // Recorrer cadena desde raíz
    const chain = [root];
    const visitedDown = new Set([root.id]);
    let foundNext = true;
    while (foundNext) {
        foundNext = false;
        const tail = chain[chain.length - 1];
        const nextPol = all.find(p => p.renuevaDeId === tail.id && !visitedDown.has(p.id));
        if (nextPol) {
            chain.push(nextPol);
            visitedDown.add(nextPol.id);
            foundNext = true;
        }
    }
    return chain.length > 1 ? chain : [];
}

function openAnularPolizaModal(polizaId) {
    const p = DB.getPolizas().find(item => item.id === polizaId);
    if (!p) return;
    document.getElementById("anular-pol-id").value = p.id;
    document.getElementById("anular-pol-resumen").innerHTML = `Póliza <strong>#${escapeHtml(p.numero)}</strong> de <strong>${escapeHtml(p.clienteNombre)}</strong> (${escapeHtml(p.compania)}).`;
    document.getElementById("anular-motivo").value = p.motivoAnulacion || "Falta de pago";
    document.getElementById("anular-fecha").value = p.fechaAnulacion || new Date().toISOString().slice(0, 10);
    openModal("modal-anular-poliza");
}

document.getElementById("form-anular-poliza").addEventListener("submit", (e) => {
    e.preventDefault();
    const polId = document.getElementById("anular-pol-id").value;
    const motivo = document.getElementById("anular-motivo").value;
    const fecha = document.getElementById("anular-fecha").value || new Date().toISOString().slice(0, 10);

    const polizas = DB.getPolizas().map(p => {
        if (p.id === polId) {
            return { ...p, estado: "ANULADA", motivoAnulacion: motivo, fechaAnulacion: fecha };
        }
        return p;
    });

    DB.saveAllPolizas(polizas);
    closeModal("modal-anular-poliza");
    renderPolizas();
    renderClientesPage();
    renderCompaniasWorkspace();
    checkRenovaciones();
    checkCobranzaEfectivo();
});

function reactivarPoliza(polizaId) {
    if (!confirm("¿Desea volver a marcar esta póliza como Vigente?")) return;
    const polizas = DB.getPolizas().map(p => {
        if (p.id === polizaId) {
            return { ...p, estado: "VIGENTE", motivoAnulacion: "", fechaAnulacion: "" };
        }
        return p;
    });
    DB.saveAllPolizas(polizas);
    renderPolizas();
    renderClientesPage();
    renderCompaniasWorkspace();
    checkRenovaciones();
    checkCobranzaEfectivo();
}

function updatePolizasBulkBar() {
    const bar = document.getElementById("polizas-bulk-bar");
    const countSpan = document.getElementById("polizas-selected-count");
    countSpan.textContent = selectedPolizaIds.size;
    bar.classList.toggle("hidden", selectedPolizaIds.size === 0);
}

function togglePolizaSelection(id, checked) {
    if (checked) selectedPolizaIds.add(id);
    else selectedPolizaIds.delete(id);
    updatePolizasBulkBar();
    syncSelectAllPolizasCheckbox();
}

function toggleSelectAllPolizas(checked) {
    const visible = getFilteredAndSortedPolizas();
    visible.forEach(p => {
        if (checked) selectedPolizaIds.add(p.id);
        else selectedPolizaIds.delete(p.id);
    });
    updatePolizasBulkBar();
    renderPolizas();
}

function syncSelectAllPolizasCheckbox() {
    const cb = document.getElementById("select-all-polizas");
    if (!cb) return;
    const visible = getFilteredAndSortedPolizas();
    cb.checked = visible.length > 0 && visible.every(p => selectedPolizaIds.has(p.id));
}

function eliminarPolizasSeleccionadas() {
    if (selectedPolizaIds.size === 0) return;
    const count = selectedPolizaIds.size;
    if (!confirm(`¿Seguro que desea eliminar ${count} póliza(s) seleccionada(s)?`)) return;

    DB.deletePolizasByIds(Array.from(selectedPolizaIds));
    selectedPolizaIds.clear();
    updatePolizasBulkBar();
    renderPolizas();
    renderClientesPage();
    renderCompaniasWorkspace();
    checkRenovaciones();
    checkCobranzaEfectivo();
}

// ==========================================
// 6. CARGA MASIVA DESDE EXCEL
// ==========================================
function normalizeHeader(val) {
    return String(val || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z0-9]+/gi, " ")
        .trim()
        .toUpperCase();
}

function findHeaderRow(rows) {
    let bestRow = -1;
    let bestScore = 0;

    const policyKeys = ["POLIZA", "NRO POLIZA", "NUMERO POLIZA", "NO POLIZA", "REFERENCIA"];
    const clientKeys = ["CLIENTE", "DENOMINACION", "ASEGURADO", "TOMADOR", "NOMBRE", "NOMBRE Y APELLIDO", "RAZON SOCIAL"];

    const limit = Math.min(rows.length, 30);
    for (let i = 0; i < limit; i++) {
        const normCells = (rows[i] || []).map(normalizeHeader).filter(Boolean);
        if (normCells.length < 2) continue;

        let score = 0;
        const hasPolicy = normCells.some(h => policyKeys.some(k => h === k || h.includes("POLIZA")));
        const hasClient = normCells.some(h => clientKeys.some(k => h === k || h.includes("DENOMINACION") || h.includes("ASEGURADO") || h.includes("CLIENTE") || h.includes("NOMBRE")));
        const hasDates = normCells.some(h => h.includes("VIGENCIA") || h.includes("INICIO") || h.includes("FIN") || h.includes("VENCIMIENTO"));

        if (hasPolicy) score += 3;
        if (hasClient) score += 2;
        if (hasDates) score += 1;

        if (score > bestScore && hasPolicy) {
            bestScore = score;
            bestRow = i;
        }
    }
    return bestRow;
}

function getColumnIndex(headers, candidates) {
    for (const cand of candidates) {
        const normCand = normalizeHeader(cand);
        const exactIdx = headers.findIndex(h => h === normCand);
        if (exactIdx !== -1) return exactIdx;
    }
    for (const cand of candidates) {
        const normCand = normalizeHeader(cand);
        const partialIdx = headers.findIndex(h => h.includes(normCand));
        if (partialIdx !== -1) return partialIdx;
    }
    return -1;
}

function resolveRamoLabel(rawRamo, rawProducto) {
    const r = String(rawRamo || "").trim();
    const p = String(rawProducto || "").trim();
    const rLower = r.toLowerCase();

    if (!r) return p ? `Producto ${p}` : "Automotor";
    if (r === "200") return "Automotor";
    if (r === "3100") return "Motovehículo";
    if (r === "2100") return "Integral de comercio";
    if (r === "600") return "Seguro de vida";
    if (r === "1720" || r === "1730") return "Accidentes personales";

    if (rLower.includes("moto")) return "Motovehículo";
    if (rLower.includes("auto") || rLower.includes("vehiculo")) return "Automotor";
    if (rLower.includes("hogar") || rLower.includes("casa") || rLower.includes("combinado")) return "Combinado familiar";
    if (rLower.includes("incendio")) return "Incendio";
    if (rLower.includes("comercio") || rLower.includes("negocio") || rLower.includes("integral")) return "Integral de comercio";
    if (rLower.includes("vida")) return "Seguro de vida";
    if (rLower.includes("robo")) return "Robo";
    if (rLower.includes("art")) return "ART";
    return RAMOS_LISTA.includes(r) ? r : (p ? `${r} - ${p}` : r);
}

function buildBienFromRow(ramoLabel, riesgoDesc, patente, producto, rawRamo) {
    const combined = `${ramoLabel} ${rawRamo || ""} ${riesgoDesc || ""}`.toLowerCase();

    if (["Automotor", "Motovehículo", "Flota"].includes(ramoLabel) || combined.includes("automotor") || combined.includes("moto") || patente) {
        const cleanDesc = String(riesgoDesc || "").trim();
        const partes = cleanDesc ? cleanDesc.split(/\s+/) : [];
        const marca = partes[0] || ramoLabel;
        const modelo = partes.slice(1).join(" ") || cleanDesc;
        return {
            tipoKey: "auto",
            tipo: ramoLabel,
            marca,
            modelo,
            anio: "",
            patente: String(patente || "").trim().toUpperCase(),
            motor: "",
            chasis: "",
            cobertura: producto ? `${ramoLabel} - Plan ${producto}` : ramoLabel
        };
    }

    if (["Combinado familiar", "Integral de comercio", "Incendio"].includes(ramoLabel)) {
        return {
            tipoKey: "casa",
            tipo: ramoLabel,
            rubro: ramoLabel,
            domicilio: String(riesgoDesc || "").trim() || "Domicilio a completar"
        };
    }

    return {
        tipoKey: "otro",
        tipo: ramoLabel,
        detalle: `${ramoLabel}${riesgoDesc ? " - " + String(riesgoDesc).trim() : ""}`
    };
}

document.getElementById("form-masiva").addEventListener("submit", (e) => {
    e.preventDefault();
    const fileInput = document.getElementById("masiva-file");
    const compania = document.getElementById("masiva-compania").value;
    const pagoDefault = document.getElementById("masiva-pago").value;

    if (!compania) {
        alert("Seleccione una compañía aseguradora.");
        return;
    }
    if (!fileInput.files.length) return;

    const file = fileInput.files[0];
    const reader = new FileReader();

    reader.onload = function (evt) {
        try {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: "array", cellDates: true });

            let rows = null;
            let headerIdx = -1;
            for (const sheetName of workbook.SheetNames) {
                const candidateRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "" });
                const idx = findHeaderRow(candidateRows);
                if (idx !== -1) {
                    rows = candidateRows;
                    headerIdx = idx;
                    break;
                }
            }

            if (!rows || headerIdx === -1) {
                alert("No se encontró una fila de encabezados con columna de Póliza en el archivo.");
                return;
            }

            const headers = (rows[headerIdx] || []).map(normalizeHeader);

            const idxNombreAp = getColumnIndex(headers, ["NOMBRE Y APELLIDO", "APELLIDO Y NOMBRE", "DENOMINACION", "RAZON SOCIAL", "ASEGURADO", "TOMADOR"]);
            const idxClienteCol = getColumnIndex(headers, ["CLIENTE", "NOMBRE CLIENTE", "NOMBRE"]);
            const idxDniCol = getColumnIndex(headers, ["DNI CUIT", "DNI", "CUIT", "CUIL", "DOCUMENTO"]);
            const idxDomicilioCol = getColumnIndex(headers, ["DOMICILIO", "DIRECCION", "CALLE", "UBICACION"]);

            let idxNombreCliente = idxNombreAp !== -1 ? idxNombreAp : idxClienteCol;
            let idxDniCliente = idxDniCol;
            if (idxDniCliente === -1 && idxNombreAp !== -1 && idxClienteCol !== -1) {
                idxDniCliente = idxClienteCol;
            }

            const idxPoliza = getColumnIndex(headers, ["N DE POLIZA", "NRO DE POLIZA", "NUMERO DE POLIZA", "POLIZA", "NRO POLIZA", "REFERENCIA"]);
            const idxCertificado = getColumnIndex(headers, ["CERTIFICADO", "NRO CERTIFICADO", "CERT"]);
            const idxRamo = getColumnIndex(headers, ["RAMO", "COD RAMO", "CODIGO RAMO"]);
            const idxProducto = getColumnIndex(headers, ["PRODUCTO", "PLAN", "COBERTURA"]);
            const idxPatente = getColumnIndex(headers, ["PATENTE", "DOMINIO"]);
            const idxRiesgo = getColumnIndex(headers, ["RIESGO", "DATOS DEL RIESGO", "VEHICULO", "BIEN ASEGURADO", "DESCRIPCION"]);
            const idxInicio = getColumnIndex(headers, ["FECHA INICIO VIGENCIA", "INICIO VIGENCIA", "FECHA INICIO", "INICIO", "DESDE"]);
            const idxFin = getColumnIndex(headers, ["FECHA FIN VIGENCIA", "FIN VIGENCIA", "FECHA FIN", "FIN", "VENCIMIENTO", "HASTA"]);

            let clientesActuales = DB.getClientes();
            let polizasActuales = DB.getPolizas();
            let polizasNuevas = 0;
            let clientesNuevos = 0;

            for (let i = headerIdx + 1; i < rows.length; i++) {
                const r = rows[i];
                if (!Array.isArray(r) || r.every(cell => String(cell || "").trim() === "")) continue;

                const rawPoliza = idxPoliza !== -1 ? String(r[idxPoliza] || "").trim() : "";
                if (!rawPoliza || /^total/i.test(rawPoliza)) continue;

                const rawCert = idxCertificado !== -1 ? String(r[idxCertificado] || "").trim() : "";
                const numPoliza = rawCert && rawCert !== "0" && rawCert !== "1"
                    ? `${rawPoliza} (Cert. ${rawCert})`
                    : rawPoliza;

                let nombreCli = idxNombreCliente !== -1 ? String(r[idxNombreCliente] || "").trim() : "";
                let dniCli = idxDniCliente !== -1 ? String(r[idxDniCliente] || "").trim() : "";
                const domicilioCli = idxDomicilioCol !== -1 ? String(r[idxDomicilioCol] || "").trim() : "";

                if (!nombreCli && dniCli) nombreCli = `Cliente ${dniCli}`;
                if (!nombreCli) continue;

                const rawRamo = idxRamo !== -1 ? r[idxRamo] : "";
                const producto = idxProducto !== -1 ? String(r[idxProducto] || "").trim() : "";
                const patente = idxPatente !== -1 ? String(r[idxPatente] || "").trim() : "";
                const riesgoDesc = idxRiesgo !== -1 ? String(r[idxRiesgo] || "").trim() : "";
                const inicioVig = idxInicio !== -1 ? parseExcelDate(r[idxInicio]) : "";
                const finVig = idxFin !== -1 ? parseExcelDate(r[idxFin]) : "";

                const normDni = dniCli.replace(/[^0-9A-Z]/gi, "").toUpperCase();
                let cliente = clientesActuales.find(c => {
                    const cNormDni = String(c.dni || "").replace(/[^0-9A-Z]/gi, "").toUpperCase();
                    return (normDni && normDni !== "SINDNI" && cNormDni === normDni) ||
                           String(c.nombre || "").trim().toUpperCase() === nombreCli.toUpperCase();
                });

                if (!cliente) {
                    cliente = {
                        id: nextUid("CLI"),
                        nombre: nombreCli,
                        dni: dniCli || "Sin DNI",
                        domicilio: domicilioCli,
                        telefono: "",
                        mail: "",
                        nota: ""
                    };
                    clientesActuales.push(cliente);
                    clientesNuevos++;
                } else if (domicilioCli && !cliente.domicilio) {
                    cliente.domicilio = domicilioCli;
                }

                const uniquePolKey = `${compania.toUpperCase()}|${numPoliza.toUpperCase()}`;
                const yaExiste = polizasActuales.some(p =>
                    `${String(p.compania || "").toUpperCase()}|${String(p.numero || "").toUpperCase()}` === uniquePolKey
                );
                if (yaExiste) continue;

                const ramoLabel = resolveRamoLabel(rawRamo, producto);
                const datosBien = buildBienFromRow(ramoLabel, riesgoDesc, patente, producto, rawRamo);

                polizasActuales.push({
                    id: nextUid("POL"),
                    clienteId: cliente.id,
                    clienteNombre: cliente.nombre,
                    clienteDni: cliente.dni,
                    clienteTelefono: cliente.telefono,
                    clienteMail: cliente.mail,
                    clienteDomicilio: cliente.domicilio,
                    clienteNota: cliente.nota || "",
                    compania,
                    ramo: ramoLabel,
                    renuevaDeId: "",
                    numero: numPoliza,
                    pago: pagoDefault,
                    vencimientoEfectivo: "",
                    avisoCobranzaActivo: true,
                    notaCobranza: "",
                    estado: "VIGENTE",
                    motivoAnulacion: "",
                    fechaAnulacion: "",
                    nota: "",
                    inicioVigencia: inicioVig,
                    finVigencia: finVig,
                    bien: datosBien,
                    adjuntos: [],
                    noRenovacionAuto: false
                });
                polizasNuevas++;
            }

            DB.saveAllClientes(clientesActuales);
            DB.saveAllPolizas(polizasActuales);

            e.target.reset();
            closeModal("modal-masiva");
            initApp();

            const incompletosCount = clientesActuales.filter(isClienteIncompleto).length;
            let msg = `Importación finalizada:\n• ${polizasNuevas} póliza(s) cargada(s).\n• ${clientesNuevos} cliente(s) nuevo(s) creado(s).`;
            if (incompletosCount > 0) {
                msg += `\n\nATENCIÓN: Hay ${incompletosCount} cliente(s) con datos faltantes (domicilio, teléfono o mail). Usa el aviso superior para completarlos o eliminarlos.`;
            }
            alert(msg);
        } catch (err) {
            console.error(err);
            alert("Hubo un error al procesar el archivo Excel. Verifica que sea un archivo .xlsx o .xls válido.");
        }
    };

    reader.readAsArrayBuffer(file);
});

function parseExcelDate(val) {
    if (!val) return "";
    if (val instanceof Date && !isNaN(val)) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, "0");
        const d = String(val.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    if (typeof val === "number") {
        const utcDays = Math.floor(val - 25569);
        const date = new Date(utcDays * 86400 * 1000);
        const y = date.getUTCFullYear();
        const m = String(date.getUTCMonth() + 1).padStart(2, "0");
        const d = String(date.getUTCDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    const str = String(val).trim();
    if (str.includes("/")) {
        const parts = str.split(" ")[0].split("/");
        if (parts.length === 3) {
            const [d, m, y] = parts;
            return `${y.length === 2 ? "20" + y : y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
        }
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    return "";
}


function escapeHtml(str) { 
return String(str || "") 
.replace(/&/g, "&amp;") 
.replace(/</g, "&lt;") 
.replace(/>/g, "&gt;") 
.replace(/"/g, "&quot;") 
.replace(/'/g, "&#39;"); 
}

function escapeAttr(str) {
    return String(str || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function escapeAttr(str) {
    return String(str || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

// ==========================================
// 7. RENDERIZADO, BUSCADOR, FILTROS Y ORDEN DE PÓLIZAS
// ==========================================
document.getElementById("search-input").addEventListener("input", renderPolizas);

function setQuickFilter(filterKey, btnEl) {
    currentQuickFilter = filterKey;
    document.querySelectorAll("#view-polizas .quick-filters .chip-btn").forEach(b => b.classList.remove("active"));
    if (btnEl) btnEl.classList.add("active");
    renderPolizas();
}

function goToCobranzaEfectivo() {
    switchMainTab("polizas");
    const chip = document.querySelector('#view-polizas .chip-btn[data-quick="EFECTIVO"]');
    setQuickFilter("EFECTIVO", chip);
}

function getDaysUntilDate(dateStr) {
    if (!dateStr) return null;
    const parts = dateStr.split("-");
    if (parts.length !== 3) return null;
    const [y, m, d] = parts.map(Number);
    const target = new Date(y, m - 1, d);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.ceil((target - hoy) / (1000 * 60 * 60 * 24));
}

function getEffectiveCobranzaDate(p) {
    return p.vencimientoEfectivo || p.finVigencia || "";
}

function isCobranzaVenceHoy(p) {
    if (p.estado === "ANULADA") return false;
    if (!String(p.pago || "").toLowerCase().includes("efectivo")) return false;
    const targetDate = getEffectiveCobranzaDate(p);
    if (!targetDate) return false;
    return getDaysUntilDate(targetDate) === 0;
}

function getFilteredAndSortedPolizas() {
    const searchTerm = document.getElementById("search-input").value.toLowerCase().trim();
    const sortMode = document.getElementById("sort-polizas").value;
    const polizas = DB.getPolizas();

    const filtradas = polizas.filter(p => {
        const matchCompania = currentCompanyFilter === "TODAS" || p.compania === currentCompanyFilter;
        const patente = p.bien && p.bien.patente ? p.bien.patente.toLowerCase() : "";
        const ramo = String(p.ramo || "").toLowerCase();
        const notaPol = String(p.nota || "").toLowerCase();
        const notaCli = String(p.clienteNota || "").toLowerCase();
        const notaCob = String(p.notaCobranza || "").toLowerCase();

        const matchTexto =
            String(p.numero || "").toLowerCase().includes(searchTerm) ||
            String(p.clienteDni || "").toLowerCase().includes(searchTerm) ||
            String(p.clienteNombre || "").toLowerCase().includes(searchTerm) ||
            patente.includes(searchTerm) ||
            ramo.includes(searchTerm) ||
            notaPol.includes(searchTerm) ||
            notaCli.includes(searchTerm) ||
            notaCob.includes(searchTerm);

        if (!matchCompania || !matchTexto) return false;

        const vigStatus = getPolizaVigenciaStatus(p);

        if (currentQuickFilter === "VIGENTES") return vigStatus === "VIGENTE";
        if (currentQuickFilter === "ANULADAS") return vigStatus === "ANULADA";
        if (currentQuickFilter === "VENCIDAS") return vigStatus === "VENCIDA";
        if (currentQuickFilter === "PROXIMAS") {
            if (vigStatus !== "VIGENTE") return false;
            const days = getDaysUntilDate(p.finVigencia);
            return days !== null && days >= 0 && days <= 30;
        }
        if (currentQuickFilter === "EFECTIVO") {
            return String(p.pago || "").toLowerCase().includes("efectivo");
        }
        if (currentQuickFilter === "VENCE_HOY_EFECTIVO") {
            return isCobranzaVenceHoy(p);
        }

        return true;
    });

    if (sortMode === "ALFABETICO_ASC") {
        filtradas.sort((a, b) => String(a.clienteNombre || "").localeCompare(String(b.clienteNombre || ""), "es"));
    } else if (sortMode === "ALFABETICO_DESC") {
        filtradas.sort((a, b) => String(b.clienteNombre || "").localeCompare(String(a.clienteNombre || ""), "es"));
    } else if (sortMode === "VENCIMIENTO_ASC") {
        filtradas.sort((a, b) => {
            if (!a.finVigencia && !b.finVigencia) return 0;
            if (!a.finVigencia) return 1;
            if (!b.finVigencia) return -1;
            return a.finVigencia.localeCompare(b.finVigencia);
        });
    }

    return filtradas;
}

function getPolizaSiniestroBadgeHtml(polizaId) {
    const siniestros = DB.getSiniestros().filter(s => s.polizaId === polizaId);
    if (siniestros.length === 0) return "";

    const hasActive = siniestros.some(s => !(SINIESTRO_ESTADOS[s.estado]?.closed));
    if (hasActive) {
        return `<span class="siniestro-flag siniestro-flag-active" title="Tiene siniestro en gestión"><i class="fa-solid fa-car-burst"></i> Siniestro activo</span>`;
    }

    return `<span class="siniestro-flag siniestro-flag-resolved" title="Siniestro cerrado"><i class="fa-solid fa-circle-check"></i> Siniestro cerrado</span>`;
}

function renderPolizas() {
    const tbody = document.getElementById("policies-tbody");
    const filtradas = getFilteredAndSortedPolizas();
    const clientesMap = new Map(DB.getClientes().map(c => [c.id, c]));

    tbody.innerHTML = "";

    if (filtradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 2rem; color: #6b7280;">No se encontraron pólizas registradas con esos criterios.</td></tr>`;
        updatePolizasBulkBar();
        syncSelectAllPolizasCheckbox();
        return;
    }

    filtradas.forEach(p => {
        let badgeClass = "badge-other-company";
        if (p.compania === "San Cristóbal") badgeClass = "badge-sc";
        if (p.compania === "Sancor") badgeClass = "badge-sancor";
        if (p.compania === "Mercantil Andina") badgeClass = "badge-ma";

        const ramoDisplay = p.ramo || (p.bien && p.bien.tipo) || "Riesgo";
        let resumenBien = `<div><span class="badge badge-info">${escapeHtml(ramoDisplay)}</span></div>`;

        if (p.bien && p.bien.tipoKey === "auto") {
            const vehiculo = `${p.bien.marca || ""} ${p.bien.modelo || ""}`.trim() || "Vehículo";
            resumenBien += `<strong>${escapeHtml(vehiculo)}</strong> ${p.bien.anio ? `(${escapeHtml(p.bien.anio)})` : ""}<br><small>Patente: ${escapeHtml(p.bien.patente || "S/D")}</small>`;
        } else if (p.bien && p.bien.tipoKey === "casa") {
            resumenBien += `<strong>${escapeHtml(p.bien.rubro || ramoDisplay)}</strong><br><small>${escapeHtml(p.bien.domicilio || "-")}</small>`;
        } else {
            resumenBien += `<strong>${escapeHtml((p.bien && p.bien.detalle) || "-")}</strong>`;
        }

        const adjCount = Array.isArray(p.adjuntos) ? p.adjuntos.length : 0;
        if (adjCount > 0) {
            resumenBien += `<br><small class="muted-text"><i class="fa-solid fa-paperclip"></i> ${adjCount} adjunto(s)</small>`;
        }

        const cliObj = clientesMap.get(p.clienteId);
        const faltaDatoIcon = cliObj && isClienteIncompleto(cliObj)
            ? ` <i class="fa-solid fa-circle-exclamation" style="color:#f59e0b; cursor:pointer;" title="Cliente con datos faltantes (clic para editar)" onclick="openClienteModal('${cliObj.id}')"></i>`
            : "";

        const notaCombined = p.nota || (cliObj && cliObj.nota) || p.clienteNota || "";
        const notaHtml = notaCombined
            ? `<div class="note-preview"><i class="fa-regular fa-note-sticky"></i> ${escapeHtml(notaCombined)}</div>`
            : "";

        const siniestroFlagHtml = getPolizaSiniestroBadgeHtml(p.id);
        const hilo = getPolizaHilo(p.id);
        const hiloHtml = hilo.length > 1
            ? `<div class="muted-text" style="font-size:0.7rem; margin-top:0.2rem;"><i class="fa-solid fa-link"></i> Hilo de renovación (${hilo.length})</div>`
            : "";

        const daysLeft = getDaysUntilDate(p.finVigencia);
        let finClass = "fin-vigencia-tag";
        if (daysLeft !== null) {
            if (daysLeft < 0) finClass += " fin-vigencia-expired";
            else if (daysLeft <= 30) finClass += " fin-vigencia-soon";
        }

        const isEfectivo = String(p.pago || "").toLowerCase().includes("efectivo");
        const venceHoyCob = isCobranzaVenceHoy(p);
        const cobDate = getEffectiveCobranzaDate(p);
        let pagoExtraHtml = "";
        if (isEfectivo) {
            if (venceHoyCob) {
                pagoExtraHtml = `<div class="cobranza-today-tag"><i class="fa-solid fa-bell"></i> Esta póliza vence hoy, ver pagos</div>`;
            } else if (cobDate) {
                pagoExtraHtml = `<div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;">Vto. pago: ${formatDate(cobDate)}</div>`;
            }
            if (p.notaCobranza) {
                pagoExtraHtml += `<div class="note-preview">${escapeHtml(p.notaCobranza)}</div>`;
            }
        }

        const vigStatus = getPolizaVigenciaStatus(p);
        let estadoAvisoHtml = "";
        if (vigStatus === "ANULADA") {
            estadoAvisoHtml = `
                <span class="badge badge-anulada"><i class="fa-solid fa-ban"></i> Anulada</span>
                <div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;">${escapeHtml(p.motivoAnulacion || "Sin motivo")} (${formatDate(p.fechaAnulacion)})</div>
            `;
        } else if (vigStatus === "VENCIDA") {
            estadoAvisoHtml = `
                <span class="badge badge-vencida"><i class="fa-solid fa-calendar-xmark"></i> Vencida</span>
                <div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;">Venció ${formatDate(p.finVigencia)}</div>
            `;
        } else {
            estadoAvisoHtml = p.noRenovacionAuto
                ? `<span class="badge badge-manual"><i class="fa-solid fa-clock"></i> Vigente • Manual (15d)</span>`
                : `<span class="badge badge-auto">Vigente • Auto</span>`;
        }

        const checked = selectedPolizaIds.has(p.id) ? "checked" : "";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="col-check">
                <input type="checkbox" ${checked} onchange="togglePolizaSelection('${p.id}', this.checked)">
            </td>
            <td><span class="badge ${badgeClass}">${escapeHtml(p.compania)}</span></td>
            <td>
                <strong>${escapeHtml(p.numero)}</strong>
                ${siniestroFlagHtml ? `<br>${siniestroFlagHtml}` : ""}
                ${hiloHtml}
            </td>
            <td>
                ${escapeHtml(p.clienteNombre)}${faltaDatoIcon}<br>
                <small>DNI/CUIT: ${escapeHtml(p.clienteDni)}</small>
                ${notaHtml ? `<br>${notaHtml}` : ""}
            </td>
            <td>${resumenBien}</td>
            <td>
                <small>Inicio: ${formatDate(p.inicioVigencia)}</small><br>
                <span class="${finClass}" title="Fecha de fin de vigencia"><i class="fa-regular fa-calendar-xmark"></i> Fin: ${formatDate(p.finVigencia)}</span>
            </td>
            <td>
                ${escapeHtml(p.pago)}
                ${pagoExtraHtml}
            </td>
            <td>${estadoAvisoHtml}</td>
            <td>
                <div class="actions-cell">
                    <button class="btn-primary btn-xs" onclick="verDetalle('${p.id}')" title="Ver ficha completa">
                        <i class="fa-solid fa-eye"></i>
                    </button>
                    <button class="btn-outline-dark btn-xs" onclick="openPolizaModal('${p.id}')" title="Editar póliza">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    ${p.estado === "ANULADA"
                        ? `<button class="btn-secondary btn-xs" onclick="reactivarPoliza('${p.id}')" title="Marcar como Vigente"><i class="fa-solid fa-rotate-left"></i></button>`
                        : `<button class="btn-outline btn-xs" onclick="openAnularPolizaModal('${p.id}')" title="Marcar como Anulada" style="color:#d97706; border-color:#fde68a;"><i class="fa-solid fa-ban"></i></button>`
                    }
                    <button class="btn-outline btn-xs" onclick="eliminarPoliza('${p.id}')" title="Eliminar" style="color:#ef4444; border-color:#fecaca;">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    updatePolizasBulkBar();
    syncSelectAllPolizasCheckbox();
}

// ==========================================
// 8. AVISOS DE COBRANZA EN EFECTIVO Y RENOVACIÓN
// ==========================================
function checkCobranzaEfectivo() {
    const polizas = DB.getPolizas();
    const panel = document.getElementById("cobranza-alerts-panel");
    const list = document.getElementById("cobranza-alerts-list");
    if (!panel || !list) return;

    const items = polizas.filter(p => {
        if (p.estado === "ANULADA") return false;
        if (!String(p.pago || "").toLowerCase().includes("efectivo")) return false;
        if (p.avisoCobranzaActivo === false) return false;
        const targetDate = getEffectiveCobranzaDate(p);
        const days = getDaysUntilDate(targetDate);
        return days !== null && days >= -2 && days <= 5;
    });

    if (items.length === 0) {
        panel.classList.add("hidden");
        return;
    }

    panel.classList.remove("hidden");
    list.innerHTML = "";

    items.forEach(p => {
        const targetDate = getEffectiveCobranzaDate(p);
        const days = getDaysUntilDate(targetDate);
        const isToday = days === 0;
        const msgEstado = isToday
            ? `<strong style="color:#047857;">Esta póliza vence hoy, ver pagos</strong>`
            : days < 0
                ? `<strong style="color:#dc2626;">Venció hace ${Math.abs(days)} día(s) — Ver pagos</strong>`
                : `Vence en <strong>${days} día(s)</strong> (${formatDate(targetDate)})`;

        const card = document.createElement("div");
        card.className = `alert-card ${isToday ? "alert-card-today" : ""}`;
        card.innerHTML = `
            <div>
                <strong>${escapeHtml(p.clienteNombre)}</strong> (${escapeHtml(p.compania)})<br>
                <small>Póliza #${escapeHtml(p.numero)} • Efectivo</small><br>
                <span>${msgEstado}</span>
                ${p.notaCobranza ? `<div class="muted-text" style="font-size:0.72rem;">${escapeHtml(p.notaCobranza)}</div>` : ""}
            </div>
            <button class="btn-secondary btn-xs" onclick="verDetalle('${p.id}')">Ver pagos</button>
        `;
        list.appendChild(card);
    });
}

function checkRenovaciones() {
    const polizas = DB.getPolizas();
    const alertsPanel = document.getElementById("alerts-panel");
    const alertsList = document.getElementById("alerts-list");

    const proximasAVencer = polizas.filter(p => {
        if (p.estado === "ANULADA") return false;
        if (!p.noRenovacionAuto || !p.finVigencia) return false;
        const diffDays = getDaysUntilDate(p.finVigencia);
        return diffDays !== null && diffDays <= 15 && diffDays >= -5;
    });

    if (proximasAVencer.length === 0) {
        alertsPanel.classList.add("hidden");
        return;
    }

    alertsPanel.classList.remove("hidden");
    alertsList.innerHTML = "";

    proximasAVencer.forEach(p => {
        const diffDays = getDaysUntilDate(p.finVigencia);
        const textoDias = diffDays < 0
            ? `<strong style="color:#dc2626;">Venció hace ${Math.abs(diffDays)} día(s)</strong>`
            : diffDays === 0
                ? `<strong style="color:#dc2626;">¡Vence HOY!</strong>`
                : `Faltan <strong>${diffDays} día(s)</strong>`;

        const card = document.createElement("div");
        card.className = "alert-card";
        card.innerHTML = `
            <div>
                <strong>${escapeHtml(p.clienteNombre)}</strong> (${escapeHtml(p.compania)})<br>
                <small>Póliza: ${escapeHtml(p.numero)} | Vence: ${formatDate(p.finVigencia)}</small><br>
                <span>${textoDias} — Pedir renovación</span>
            </div>
            <button class="btn-primary btn-xs" onclick="verDetalle('${p.id}')">Ver</button>
        `;
        alertsList.appendChild(card);
    });
}

// ==========================================
// 9. DETALLE (CON HILO Y ADJUNTOS) Y ELIMINACIÓN DE PÓLIZAS
// ==========================================
function verDetalle(id) {
    const p = DB.getPolizas().find(item => item.id === id);
    if (!p) return;

    const cliObj = DB.getClientes().find(c => c.id === p.clienteId);
    const notaCli = (cliObj && cliObj.nota) || p.clienteNota || "";
    const ramoDisplay = p.ramo || (p.bien && p.bien.tipo) || "Riesgo";

    let bienHtml = `<p><strong>Ramo:</strong> ${escapeHtml(ramoDisplay)}</p>`;
    if (p.bien && p.bien.tipoKey === "auto") {
        bienHtml += `
            <p><strong>Vehículo:</strong> ${escapeHtml(p.bien.marca || "")} ${escapeHtml(p.bien.modelo || "")} ${p.bien.anio ? `(${escapeHtml(p.bien.anio)})` : ""}</p>
            <p><strong>Patente:</strong> ${escapeHtml(p.bien.patente || "Sin informar")}</p>
            <p><strong>Motor:</strong> ${escapeHtml(p.bien.motor || "-")} | <strong>Chasis:</strong> ${escapeHtml(p.bien.chasis || "-")}</p>
            <p><strong>Cobertura:</strong> ${escapeHtml(p.bien.cobertura || "-")}</p>
        `;
    } else if (p.bien && p.bien.tipoKey === "casa") {
        bienHtml += `
            <p><strong>Rubro / Uso:</strong> ${escapeHtml(p.bien.rubro || "-")}</p>
            <p><strong>Domicilio Asegurado:</strong> ${escapeHtml(p.bien.domicilio || "-")}</p>
        `;
    } else {
        bienHtml += `
            <p><strong>Detalle:</strong> ${escapeHtml((p.bien && p.bien.detalle) || "-")}</p>
        `;
    }

    const vigStatus = getPolizaVigenciaStatus(p);
    let estadoDetalle = `<span class="badge badge-auto">Vigente</span>`;
    if (vigStatus === "ANULADA") {
        estadoDetalle = `<span class="badge badge-anulada">Anulada — ${escapeHtml(p.motivoAnulacion || "Sin motivo")} (${formatDate(p.fechaAnulacion)})</span>`;
    } else if (vigStatus === "VENCIDA") {
        estadoDetalle = `<span class="badge badge-vencida">Vencida (${formatDate(p.finVigencia)})</span>`;
    }

    const cobDate = getEffectiveCobranzaDate(p);
    const efectivoDetalle = String(p.pago || "").toLowerCase().includes("efectivo")
        ? `<p><strong>Vencimiento / Cobranza Efectivo:</strong> ${formatDate(cobDate)} ${isCobranzaVenceHoy(p) ? "<span class='cobranza-today-tag'>Esta póliza vence hoy, ver pagos</span>" : ""} ${p.notaCobranza ? `— <em>${escapeHtml(p.notaCobranza)}</em>` : ""}</p>`
        : "";

    // Hilo de renovación
    const hilo = getPolizaHilo(p.id);
    let hiloHtml = "";
    if (hilo.length > 1) {
        hiloHtml = `
            <hr>
            <h4><i class="fa-solid fa-link"></i> Hilo de Renovación</h4>
            ${hilo.map((item, idx) => {
                const st = getPolizaVigenciaStatus(item);
                const stTag = st === "VIGENTE"
                    ? `<span class="badge badge-auto">Vigente (cuenta activa)</span>`
                    : st === "ANULADA"
                        ? `<span class="badge badge-anulada">Anulada</span>`
                        : `<span class="badge badge-vencida">Vencida</span>`;
                return `
                    <div class="client-poliza-pill">
                        <span>#${idx + 1} • Póliza <strong>#${escapeHtml(item.numero)}</strong> (${escapeHtml(item.compania)}) — ${formatDate(item.inicioVigencia)} al ${formatDate(item.finVigencia)} ${stTag}</span>
                        <button type="button" class="btn-outline-dark btn-xs" onclick="verDetalle('${item.id}')">Abrir</button>
                    </div>
                `;
            }).join("")}
        `;
    }

    // Adjuntos
    const adjList = Array.isArray(p.adjuntos) ? p.adjuntos : [];
    const adjHtml = `
        <hr>
        <h4><i class="fa-solid fa-paperclip"></i> Adjuntos de la Póliza (${adjList.length})</h4>
        ${adjList.length === 0
            ? `<p class="muted-text">No hay archivos adjuntos en esta póliza.</p>`
            : adjList.map(a => {
                const isImg = String(a.tipo || "").startsWith("image/") && a.dataUrl;
                return `
                    <div class="attachment-row">
                        <div style="display:flex; align-items:center; gap:0.5rem;">
                            ${isImg ? `<img src="${a.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file"></i>`}
                            <div>
                                <strong>${escapeHtml(a.nombre)}</strong>
                                <div class="muted-text" style="font-size:0.7rem;">${escapeHtml(a.tamano || "")}</div>
                            </div>
                        </div>
                        ${a.dataUrl ? `<a class="btn-primary btn-xs" style="text-decoration:none;" href="${a.dataUrl}" download="${escapeAttr(a.nombre)}"><i class="fa-solid fa-download"></i> Bajar</a>` : ""}
                    </div>
                `;
            }).join("")}
    `;

    document.getElementById("detalle-body").innerHTML = `
        <p><strong>Compañía:</strong> ${escapeHtml(p.compania)} ${estadoDetalle}</p>
        <p><strong>Número de Póliza:</strong> ${escapeHtml(p.numero)}</p>
        <p><strong>Ramo:</strong> ${escapeHtml(ramoDisplay)}</p>
        <p><strong>Vigencia:</strong> Del ${formatDate(p.inicioVigencia)} al <strong>${formatDate(p.finVigencia)}</strong></p>
        <p><strong>Forma de Pago:</strong> ${escapeHtml(p.pago)}</p>
        ${efectivoDetalle}
        <p><strong>Renovación:</strong> ${p.noRenovacionAuto ? "NO Automática (Aviso 15 días antes)" : "Automática"}</p>
        <p><strong>Nota de Póliza:</strong> ${p.nota ? escapeHtml(p.nota) : "<span class='muted-text'>Sin nota</span>"}</p>
        <hr>
        <div style="display:flex; justify-content:space-between; align-items:center;">
            <h4>Datos del Asegurado</h4>
            <button class="btn-outline-dark btn-xs" onclick="closeModal('modal-detalle'); openClienteModal('${p.clienteId}')">
                <i class="fa-solid fa-user-pen"></i> Editar Cliente
            </button>
        </div>
        <p><strong>Nombre y Apellido:</strong> ${escapeHtml(p.clienteNombre)}</p>
        <p><strong>DNI / CUIT:</strong> ${escapeHtml(p.clienteDni)}</p>
        <p><strong>Teléfono:</strong> ${p.clienteTelefono ? escapeHtml(p.clienteTelefono) : "<span style='color:#d97706;'>Falta cargar</span>"}</p>
        <p><strong>Email:</strong> ${p.clienteMail ? escapeHtml(p.clienteMail) : "<span style='color:#d97706;'>Falta cargar</span>"}</p>
        <p><strong>Domicilio:</strong> ${p.clienteDomicilio ? escapeHtml(p.clienteDomicilio) : "<span style='color:#d97706;'>Falta cargar</span>"}</p>
        <p><strong>Nota de Cliente:</strong> ${notaCli ? escapeHtml(notaCli) : "<span class='muted-text'>Sin nota</span>"}</p>
        <hr>
        <h4>Datos del Riesgo Asegurado</h4>
        ${bienHtml}
        ${hiloHtml}
        ${adjHtml}
    `;

    document.getElementById("btn-detalle-editar").onclick = () => {
        closeModal("modal-detalle");
        openPolizaModal(p.id);
    };

    document.getElementById("btn-detalle-anular").onclick = () => {
        closeModal("modal-detalle");
        if (p.estado === "ANULADA") reactivarPoliza(p.id);
        else openAnularPolizaModal(p.id);
    };
    document.getElementById("btn-detalle-anular").innerHTML = p.estado === "ANULADA"
        ? `<i class="fa-solid fa-rotate-left"></i> Reactivar`
        : `<i class="fa-solid fa-ban"></i> Anular`;

    document.getElementById("btn-detalle-siniestro").onclick = () => {
        closeModal("modal-detalle");
        openSiniestroModal(null, p.id);
    };

    openModal("modal-detalle");
}

function eliminarPoliza(id) {
    if (confirm("¿Seguro que desea eliminar esta póliza?")) {
        selectedPolizaIds.delete(id);
        DB.deletePoliza(id);
        renderPolizas();
        renderClientesPage();
        renderCompaniasWorkspace();
        checkRenovaciones();
        checkCobranzaEfectivo();
    }
}

function formatDate(dateStr) {
    if (!dateStr) return "-";
    const [y, m, d] = dateStr.split("-");
    if (!y || !m || !d) return dateStr;
    return `${d}/${m}/${y}`;
}

// ==========================================
// 10. GESTIÓN DE SINIESTROS, ESTADOS Y DOCUMENTACIÓN
// ==========================================
document.getElementById("search-siniestros").addEventListener("input", renderSiniestros);

function setSiniestroStatusFilter(status, btnEl) {
    currentSiniestroStatusFilter = status;
    document.querySelectorAll("[data-siniestro-status]").forEach(b => {
        b.classList.toggle("active", b.dataset.siniestroStatus === status);
    });
    renderSiniestros();
}

function populateSiniestroCompanyFilter() {
    const sel = document.getElementById("filter-siniestro-compania");
    if (!sel) return;
    const prev = sel.value || "TODAS";
    const allCompanias = new Set([
        ...DB.getCompanias(),
        ...DB.getPolizas().map(p => p.compania).filter(Boolean),
        ...DB.getSiniestros().map(s => s.compania).filter(Boolean)
    ]);

    sel.innerHTML = `<option value="TODAS">Todas las compañías</option>`;
    Array.from(allCompanias).forEach(comp => {
        const opt = document.createElement("option");
        opt.value = comp;
        opt.textContent = comp;
        if (comp === prev) opt.selected = true;
        sel.appendChild(opt);
    });
}

function updateSiniestrosBadge() {
    const badge = document.getElementById("siniestros-open-badge");
    const openCount = DB.getSiniestros().filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed)).length;
    if (openCount > 0) {
        badge.textContent = openCount;
        badge.classList.remove("hidden");
    } else {
        badge.classList.add("hidden");
    }
}

function checkSiniestrosAvisos() {
    const panel = document.getElementById("siniestros-alerts-panel");
    const list = document.getElementById("siniestros-alerts-list");
    if (!panel || !list) return;

    const pendientes = DB.getSiniestros().filter(s =>
        !(SINIESTRO_ESTADOS[s.estado]?.closed) &&
        s.avisoTexto &&
        String(s.avisoTexto).trim() !== "" &&
        !s.avisoResuelto
    );

    if (pendientes.length === 0) {
        panel.classList.add("hidden");
        return;
    }

    panel.classList.remove("hidden");
    list.innerHTML = "";

    pendientes.forEach(s => {
        const days = getDaysUntilDate(s.avisoFecha);
        const fechaLabel = s.avisoFecha
            ? (days === 0 ? `<strong style="color:#dc2626;">Hoy (${formatDate(s.avisoFecha)})</strong>` : days < 0 ? `<strong style="color:#dc2626;">Vencido (${formatDate(s.avisoFecha)})</strong>` : `Para el ${formatDate(s.avisoFecha)}`)
            : "Seguimiento pendiente";

        const card = document.createElement("div");
        card.className = "alert-card";
        card.innerHTML = `
            <div>
                <strong><i class="fa-solid fa-bell" style="color:#d97706;"></i> ${escapeHtml(s.avisoTexto)}</strong><br>
                <small>Sin. #${escapeHtml(s.numero)} • ${escapeHtml(s.clienteNombre)} (${escapeHtml(s.compania)})</small><br>
                <span>${fechaLabel}</span>
            </div>
            <div class="actions-cell">
                <button class="btn-outline-dark btn-xs" onclick="openSiniestroModal('${s.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-secondary btn-xs" onclick="marcarAvisoSiniestroResuelto('${s.id}')" title="Marcar hecho"><i class="fa-solid fa-check"></i></button>
            </div>
        `;
        list.appendChild(card);
    });
}

function marcarAvisoSiniestroResuelto(siniestroId) {
    const updated = DB.getSiniestros().map(s => {
        if (s.id === siniestroId) return { ...s, avisoResuelto: true };
        return s;
    });
    DB.saveAllSiniestros(updated);
    renderSiniestros();
    checkSiniestrosAvisos();
}

function agregarDocsSiniestroTemp() {
    const inp = document.getElementById("sin-docs-input");
    if (!inp || !inp.files.length) {
        alert("Seleccioná uno o más documentos (denuncia, fotos, etc.).");
        return;
    }
    readFilesAsAttachments(inp.files, tempSiniestroDocs, renderTempSiniestroDocs);
    inp.value = "";
}

function eliminarDocSiniestroTemp(id) {
    tempSiniestroDocs = tempSiniestroDocs.filter(d => d.id !== id);
    renderTempSiniestroDocs();
}

function renderTempSiniestroDocs() {
    const box = document.getElementById("sin-docs-list");
    if (!box) return;
    if (tempSiniestroDocs.length === 0) {
        box.innerHTML = `<span class="muted-text">Sin documentación adjunta cargada.</span>`;
        return;
    }
    box.innerHTML = tempSiniestroDocs.map(d => {
        const isImg = String(d.tipo || "").startsWith("image/") && d.dataUrl;
        return `
            <div class="attachment-row">
                <div style="display:flex; align-items:center; gap:0.5rem;">
                    ${isImg ? `<img src="${d.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file-lines"></i>`}
                    <div>
                        <strong>${escapeHtml(d.nombre)}</strong>
                        <div class="muted-text" style="font-size:0.7rem;">${escapeHtml(d.tamano || "")}</div>
                    </div>
                </div>
                <div class="actions-cell">
                    ${d.dataUrl ? `<a class="btn-primary btn-xs" style="text-decoration:none;" href="${d.dataUrl}" download="${escapeAttr(d.nombre)}"><i class="fa-solid fa-download"></i></a>` : ""}
                    <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarDocSiniestroTemp('${d.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

function openSiniestroModal(siniestroId = null, prefillPolizaId = "") {
    const form = document.getElementById("form-siniestro");
    form.reset();
    document.getElementById("sin-id").value = "";
    tempSiniestroDocs = [];

    const clientes = DB.getClientes().sort((a, b) => a.nombre.localeCompare(b.nombre));
    const sinCliSel = document.getElementById("sin-cliente");
    sinCliSel.innerHTML = `<option value="">Seleccione un cliente...</option>`;
    clientes.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.nombre} (${c.dni})`;
        sinCliSel.appendChild(opt);
    });

    const companias = new Set([...DB.getCompanias(), ...DB.getPolizas().map(p => p.compania).filter(Boolean)]);
    const sinCompSel = document.getElementById("sin-compania");
    sinCompSel.innerHTML = `<option value="">Seleccione compañía...</option>`;
    Array.from(companias).forEach(comp => {
        const opt = document.createElement("option");
        opt.value = comp;
        opt.textContent = comp;
        sinCompSel.appendChild(opt);
    });

    if (siniestroId) {
        const s = DB.getSiniestros().find(item => item.id === siniestroId);
        if (!s) return;
        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-pen"></i> Editar Siniestro N° ${escapeHtml(s.numero)}`;
        document.getElementById("sin-id").value = s.id;
        sinCliSel.value = s.clienteId;
        sinCompSel.value = s.compania;
        populateSiniestroPolizaOptions(s.clienteId, s.compania, s.polizaId);
        document.getElementById("sin-numero").value = s.numero;
        document.getElementById("sin-fecha").value = s.fecha;
        document.getElementById("sin-estado").value = SINIESTRO_ESTADOS[s.estado] ? s.estado : "ABIERTO";
        document.getElementById("sin-detalle").value = s.detalle || "";
        document.getElementById("sin-aviso-texto").value = s.avisoTexto || "";
        document.getElementById("sin-aviso-fecha").value = s.avisoFecha || "";
        document.getElementById("sin-aviso-resuelto").checked = !!s.avisoResuelto;
        tempSiniestroDocs = Array.isArray(s.documentos) ? [...s.documentos] : [];
    } else {
        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-car-burst"></i> Nuevo Siniestro`;
        document.getElementById("sin-fecha").value = new Date().toISOString().slice(0, 10);
        document.getElementById("sin-estado").value = "ABIERTO";
        document.getElementById("sin-aviso-resuelto").checked = false;

        if (prefillPolizaId) {
            const pol = DB.getPolizas().find(p => p.id === prefillPolizaId);
            if (pol) {
                sinCliSel.value = pol.clienteId;
                sinCompSel.value = pol.compania;
                populateSiniestroPolizaOptions(pol.clienteId, pol.compania, pol.id);
            } else {
                populateSiniestroPolizaOptions("", "");
            }
        } else {
            populateSiniestroPolizaOptions("", "");
        }
    }

    renderTempSiniestroDocs();
    openModal("modal-siniestro");
}

function onSiniestroClienteChange() {
    const cliId = document.getElementById("sin-cliente").value;
    const comp = document.getElementById("sin-compania").value;
    populateSiniestroPolizaOptions(cliId, comp);
}

function onSiniestroCompaniaChange() {
    const cliId = document.getElementById("sin-cliente").value;
    const comp = document.getElementById("sin-compania").value;
    populateSiniestroPolizaOptions(cliId, comp);
}

function populateSiniestroPolizaOptions(clienteId, compania, selectedPolizaId = "") {
    const sel = document.getElementById("sin-poliza");
    const polizas = DB.getPolizas().filter(p => {
        const matchCli = !clienteId || p.clienteId === clienteId;
        const matchComp = !compania || p.compania === compania;
        return matchCli && matchComp;
    });

    sel.innerHTML = `<option value="">Seleccione una póliza...</option>`;
    polizas.forEach(p => {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = `Póliza ${p.numero} — ${p.compania} (${p.clienteNombre})`;
        if (p.id === selectedPolizaId) opt.selected = true;
        sel.appendChild(opt);
    });
}

document.getElementById("form-siniestro").addEventListener("submit", (e) => {
    e.preventDefault();
    const clienteId = document.getElementById("sin-cliente").value;
    const compania = document.getElementById("sin-compania").value;
    const polizaId = document.getElementById("sin-poliza").value;

    const cliente = DB.getClientes().find(c => c.id === clienteId);
    const poliza = DB.getPolizas().find(p => p.id === polizaId);

    if (!cliente || !compania || !poliza) {
        alert("Seleccione cliente, compañía y póliza.");
        return;
    }

    const existingId = document.getElementById("sin-id").value;
    const siniestroData = {
        id: existingId || nextUid("SIN"),
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        compania,
        polizaId: poliza.id,
        polizaNumero: poliza.numero,
        numero: document.getElementById("sin-numero").value.trim(),
        fecha: document.getElementById("sin-fecha").value,
        estado: document.getElementById("sin-estado").value,
        detalle: document.getElementById("sin-detalle").value.trim(),
        documentos: [...tempSiniestroDocs],
        avisoTexto: document.getElementById("sin-aviso-texto").value.trim(),
        avisoFecha: document.getElementById("sin-aviso-fecha").value,
        avisoResuelto: document.getElementById("sin-aviso-resuelto").checked
    };

    DB.upsertSiniestro(siniestroData);
    closeModal("modal-siniestro");
    renderSiniestros();
    renderPolizas();
    syncSystemNotifications();
    checkSiniestrosAvisos();
});

function renderSiniestros() {
    updateSiniestrosBadge();
    checkSiniestrosAvisos();
    const tbody = document.getElementById("siniestros-tbody");
    if (!tbody) return;

    const term = document.getElementById("search-siniestros").value.toLowerCase().trim();
    const compFilter = document.getElementById("filter-siniestro-compania").value || "TODAS";

    const lista = DB.getSiniestros().filter(s => {
        const stInfo = SINIESTRO_ESTADOS[s.estado] || { label: s.estado, closed: false };
        let matchStatus = true;
        if (currentSiniestroStatusFilter === "ACTIVOS") matchStatus = !stInfo.closed;
        else if (currentSiniestroStatusFilter === "CERRADO_RESUELTO") matchStatus = s.estado === "CERRADO_RESUELTO";
        else if (currentSiniestroStatusFilter === "CERRADO_RECHAZADO") matchStatus = s.estado === "CERRADO_RECHAZADO";

        const matchComp = compFilter === "TODAS" || s.compania === compFilter;
        const matchText =
            String(s.numero || "").toLowerCase().includes(term) ||
            String(s.polizaNumero || "").toLowerCase().includes(term) ||
            String(s.clienteNombre || "").toLowerCase().includes(term) ||
            String(stInfo.label || "").toLowerCase().includes(term) ||
            String(s.detalle || "").toLowerCase().includes(term) ||
            String(s.avisoTexto || "").toLowerCase().includes(term);

        return matchStatus && matchComp && matchText;
    });

    tbody.innerHTML = "";
    if (lista.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 2rem; color: #6b7280;">No hay siniestros para mostrar con estos filtros.</td></tr>`;
        return;
    }

    lista.forEach(s => {
        const stInfo = SINIESTRO_ESTADOS[s.estado] || { label: s.estado || "Abierto", badge: "badge-manual" };
        const estadoBadge = `<span class="badge ${stInfo.badge}">${escapeHtml(stInfo.label)}</span>`;

        const docs = Array.isArray(s.documentos) ? s.documentos : [];
        let docsHtml = "";
        if (docs.length > 0) {
            docsHtml = `
                <div style="margin-top:0.3rem; display:flex; flex-wrap:wrap; gap:0.25rem;">
                    ${docs.map(d => d.dataUrl
                        ? `<a class="btn-outline-dark btn-xs" style="text-decoration:none;" href="${d.dataUrl}" download="${escapeAttr(d.nombre)}" title="Descargar ${escapeAttr(d.nombre)}"><i class="fa-solid fa-paperclip"></i> ${escapeHtml(d.nombre)}</a>`
                        : `<span class="badge badge-rejected"><i class="fa-solid fa-paperclip"></i> ${escapeHtml(d.nombre)}</span>`
                    ).join("")}
                </div>
            `;
        }

        let avisoHtml = "";
        if (s.avisoTexto) {
            const avisoBadge = s.avisoResuelto
                ? `<span class="badge badge-auto"><i class="fa-solid fa-check"></i> Aviso hecho: ${escapeHtml(s.avisoTexto)}</span>`
                : `<span class="badge badge-warn"><i class="fa-solid fa-bell"></i> Aviso: ${escapeHtml(s.avisoTexto)}${s.avisoFecha ? ` (${formatDate(s.avisoFecha)})` : ""}</span>`;
            avisoHtml = `<div style="margin-top:0.3rem;">${avisoBadge}</div>`;
        }

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${escapeHtml(s.numero)}</strong></td>
            <td>${formatDate(s.fecha)}</td>
            <td>${escapeHtml(s.clienteNombre)}</td>
            <td>
                <strong>${escapeHtml(s.compania)}</strong><br>
                <small>Póliza #${escapeHtml(s.polizaNumero)}</small>
            </td>
            <td>
                ${s.detalle ? escapeHtml(s.detalle) : "<span class='muted-text'>-</span>"}
                ${docsHtml}
                ${avisoHtml}
            </td>
            <td>${estadoBadge}</td>
            <td>
                <div class="actions-cell">
                    <button class="btn-outline-dark btn-xs" onclick="openSiniestroModal('${s.id}')" title="Editar siniestro, docs y aviso">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn-outline btn-xs" onclick="eliminarSiniestro('${s.id}')" title="Eliminar siniestro" style="color:#ef4444; border-color:#fecaca;">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function eliminarSiniestro(id) {
    if (!confirm("¿Seguro que desea eliminar este siniestro?")) return;
    DB.deleteSiniestro(id);
    renderSiniestros();
    renderPolizas();
    checkSiniestrosAvisos();
}