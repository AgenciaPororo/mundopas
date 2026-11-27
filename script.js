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
// 2. UTILIDADES DE TEXTO (SIN TILDES) Y BASE DE DATOS
// ==========================================
let idCounter = 0;
function nextUid(prefix) {
    idCounter += 1;
    return `${prefix}-${Date.now()}-${idCounter}-${Math.floor(Math.random() * 10000)}`;
}

function normalizeSearchText(str) {
    return String(str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function defaultCompanyMeta(name) {
    return {
        name,
        cuit: "",
        codigoPas: "",
        telAtencion: "",
        telSiniestros: "",
        telGrua: "",
        portalUsuario: "",
        portalPassword: "",
        portalLink: "",
        linksInteres: [],   // [{ id, titulo, url }]
        notasRankeadas: [], // [{ id, texto, colorIdx }] (papelitos sticky de colores)
        materiales: []      // [{ id, nombre, tipo, tamano, fecha, dataUrl }]
    };
}

function defaultPasProfile() {
    return {
        matricula: "",
        mail: "",
        cbus: [{ id: nextUid("CBU"), banco: "", cbu: "" }],
        carpeta: [] // [{ id, etiqueta, nombre, tipo, tamano, fecha, dataUrl }]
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
            let list = [...DEFAULT_COMPANIES];
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) list = parsed;
            }
            return [...list].sort((a, b) => String(a).localeCompare(String(b), "es", { sensitivity: "base" }));
        } catch {
            return [...DEFAULT_COMPANIES].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
        }
    },
    saveAllCompanias(companias) {
        const sorted = [...companias].sort((a, b) => String(a).localeCompare(String(b), "es", { sensitivity: "base" }));
        localStorage.setItem("mp_companias", JSON.stringify(sorted));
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
            const list = JSON.parse(localStorage.getItem("mp_siniestros")) || [];
            return list.map(s => ({
                ...s,
                gestiones: Array.isArray(s.gestiones) ? s.gestiones : []
            }));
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
    },
    getPasProfile() {
        try {
            const raw = JSON.parse(localStorage.getItem("mp_pas_profile"));
            if (!raw) return defaultPasProfile();
            return {
                ...defaultPasProfile(),
                ...raw,
                cbus: Array.isArray(raw.cbus) && raw.cbus.length > 0 ? raw.cbus : [{ id: nextUid("CBU"), banco: "", cbu: "" }],
                carpeta: Array.isArray(raw.carpeta) ? raw.carpeta : []
            };
        } catch {
            return defaultPasProfile();
        }
    },
    savePasProfile(profile) {
        localStorage.setItem("mp_pas_profile", JSON.stringify(profile));
    },
    getHomeNotes() {
        try {
            const raw = JSON.parse(localStorage.getItem("mp_home_notes"));
            if (!raw) return { recordatorios: [], pedidosCompanias: [] };
            return {
                recordatorios: Array.isArray(raw.recordatorios) ? raw.recordatorios : [],
                pedidosCompanias: Array.isArray(raw.pedidosCompanias) ? raw.pedidosCompanias : []
            };
        } catch {
            return { recordatorios: [], pedidosCompanias: [] };
        }
    },
    saveHomeNotes(notes) {
        localStorage.setItem("mp_home_notes", JSON.stringify(notes));
    }
};

// ==========================================
// 3. NAVEGACIÓN, COMPAÑÍAS Y MODALES
// ==========================================
let currentCompanyFilter = "TODAS";
let currentQuickFilter = "TODAS";
let currentSiniestroStatusFilter = "TODOS";
let selectedCompaniaView = null;
let incompleteBannerDismissed = false;

let expandedClienteHistorialIds = new Set();
let selectedPolizaIds = new Set();
let selectedClienteIds = new Set();

let tempPolizaAdjuntos = [];
let tempSiniestroDocs = [];
let tempSiniestroGestiones = [];
let draftCbusPerfil = [];
let draftExtraLinksCompania = []; // [{ id, titulo, url }]
let draggedStickyNoteId = null;

function switchMainTab(tab) {
    document.querySelectorAll(".nav-tab").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    document.getElementById("view-polizas").classList.toggle("hidden", tab !== "polizas");
    document.getElementById("view-clientes").classList.toggle("hidden", tab !== "clientes");
    document.getElementById("view-companias").classList.toggle("hidden", tab !== "companias");
    document.getElementById("view-comisiones").classList.toggle("hidden", tab !== "comisiones");
    document.getElementById("view-siniestros").classList.toggle("hidden", tab !== "siniestros");
    document.getElementById("view-perfil").classList.toggle("hidden", tab !== "perfil");

    if (tab === "siniestros") {
        populateSiniestroCompanyFilter();
        renderSiniestros();
    } else if (tab === "clientes") {
        renderClientesPage();
    } else if (tab === "companias") {
        draftExtraLinksCompania = [];
        renderCompaniasWorkspace();
    } else if (tab === "comisiones") {
        populateComisionesSelectors();
        renderComisionesView();
    } else if (tab === "perfil") {
        renderPerfilView();
    } else {
        renderPolizas();
        renderHomeNotes();
    }
}

function initApp() {
    const comps = DB.getCompanias();
    if (!selectedCompaniaView || !comps.includes(selectedCompaniaView)) {
        selectedCompaniaView = comps[0] || null;
    }
    draftCbusPerfil = DB.getPasProfile().cbus.map(c => ({ ...c }));
    renderCompanyFiltersAndSelects();
    populateClientesSelect();
    populateRamoSelect();
    renderPolizas();
    renderHomeNotes();
    renderClientesPage();
    renderCompaniasWorkspace();
    populateComisionesSelectors();
    renderComisionesView();
    renderSiniestros();
    renderPerfilView();
    syncSystemNotifications();
    checkRenovaciones();
    checkCobranzaEfectivo();
    checkSiniestrosAvisos();
    checkIncompleteClientes();
    initPoliGreeting();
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

function openFilePreview(titulo, dataUrl, tipo, nombre) {
    if (!dataUrl) {
        alert("Este archivo no tiene vista previa almacenada.");
        return;
    }
    const titleEl = document.getElementById("preview-archivo-titulo");
    const bodyEl = document.getElementById("preview-archivo-body");
    const dlEl = document.getElementById("preview-archivo-download");

    if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-eye"></i> ${escapeHtml(titulo || nombre)}`;
    if (dlEl) {
        dlEl.href = dataUrl;
        dlEl.download = nombre || "archivo";
    }

    const lowerTipo = String(tipo || "").toLowerCase();
    const lowerName = String(nombre || "").toLowerCase();
    const isImage = lowerTipo.startsWith("image/") || dataUrl.startsWith("data:image/") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(lowerName);
    const isPdf = lowerTipo.includes("pdf") || dataUrl.startsWith("data:application/pdf") || /\.pdf$/i.test(lowerName);

    if (isImage) {
        bodyEl.innerHTML = `<img src="${dataUrl}" alt="${escapeAttr(nombre)}">`;
    } else if (isPdf) {
        bodyEl.innerHTML = `<iframe src="${dataUrl}" title="${escapeAttr(nombre)}"></iframe>`;
    } else {
        bodyEl.innerHTML = `<div style="text-align:center;"><p class="muted-text">Vista previa directa disponible para imágenes y PDF. Podés descargar el archivo con el botón inferior.</p></div>`;
    }

    openModal("modal-preview-archivo");
}

// ==========================================
// 3A. EXPORTACIÓN A EXCEL (PÓLIZAS POR SELECCIÓN, CLIENTES, COMISIONES DE COMPAÑÍA)
// ==========================================
function downloadWorkbookRows(rows, sheetName, fileNamePrefix) {
    if (typeof XLSX === "undefined") {
        alert("No se pudo cargar la librería de Excel.");
        return;
    }
    if (!Array.isArray(rows) || rows.length === 0) {
        alert("No hay datos disponibles para exportar a Excel.");
        return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `${fileNamePrefix}_${dateStamp}.xlsx`);
}

function exportPolizasExcel() {
    const allPolizas = DB.getPolizas();
    const polizas = currentCompanyFilter === "TODAS"
        ? allPolizas
        : allPolizas.filter(p => p.compania === currentCompanyFilter);

    if (polizas.length === 0) {
        alert(currentCompanyFilter === "TODAS"
            ? "No hay pólizas en la cartera para exportar."
            : `No hay pólizas cargadas para la compañía "${currentCompanyFilter}".`);
        return;
    }

    const rows = polizas.map(p => {
        const b = p.bien || {};
        const bienResumen = b.tipoKey === "auto"
            ? `${b.marca || ""} ${b.modelo || ""} ${b.anio || ""}`.trim()
            : b.tipoKey === "casa"
                ? `${b.rubro || ""} - ${b.domicilio || ""}`.trim()
                : (b.detalle || "");
        return {
            "Compañía": p.compania || "",
            "N° Póliza": p.numero || "",
            "Cliente": p.clienteNombre || "",
            "DNI / CUIT": p.clienteDni || "",
            "Teléfono": p.clienteTelefono || "",
            "Email": p.clienteMail || "",
            "Domicilio": p.clienteDomicilio || "",
            "Ramo": p.ramo || b.tipo || "",
            "Cobertura": b.cobertura || "",
            "Patente": b.patente || "",
            "Bien / Riesgo": bienResumen,
            "Inicio Vigencia": formatDate(p.inicioVigencia),
            "Fin Vigencia": formatDate(p.finVigencia),
            "Forma de Pago": p.pago || "",
            "Estado": getPolizaVigenciaStatus(p),
            "Motivo Anulación": p.motivoAnulacion || "",
            "Renovación Automática": p.noRenovacionAuto ? "No" : "Sí",
            "Nota": p.nota || ""
        };
    });

    const slugComp = currentCompanyFilter === "TODAS"
        ? "Toda_Cartera"
        : currentCompanyFilter.replace(/[^a-zA-Z0-9]+/g, "_");
    downloadWorkbookRows(rows, "Polizas", `MundoPas_Polizas_${slugComp}`);
}

function exportClientesExcel() {
    const clientes = DB.getClientes();
    const polizas = DB.getPolizas();
    const rows = clientes.map(c => {
        const cliPolizas = polizas.filter(p => p.clienteId === c.id);
        const vigentes = cliPolizas.filter(p => getPolizaVigenciaStatus(p) === "VIGENTE").map(p => `#${p.numero} (${p.compania})`).join(" | ");
        return {
            "Tipo": c.tipoCliente || "PERSONA",
            "Nombre / Razón Social": c.nombre || "",
            "DNI / CUIT": c.dni || "",
            "Domicilio": c.domicilio || "",
            "Teléfono": c.telefono || "",
            "Email": c.mail || "",
            "Datos Faltantes": getFaltantesCliente(c).join(", ") || "Ninguno",
            "Cantidad Pólizas": cliPolizas.length,
            "Pólizas Vigentes": vigentes,
            "Nota": c.nota || ""
        };
    });
    downloadWorkbookRows(rows, "Clientes", "MundoPas_Clientes");
}

function exportComisionesExcel() {
    const allComs = DB.getComisiones();
    const metaMap = DB.getCompaniasMetaMap();
    const compSel = document.getElementById("comision-compania-select")?.value || DB.getCompanias()[0] || "";
    const yearSel = document.getElementById("comision-anio-select")?.value || "2026";

    if (!compSel) {
        alert("Seleccione una compañía para descargar su Excel de comisiones.");
        return;
    }

    const cuit = (metaMap[compSel] && metaMap[compSel].cuit) || "";
    const yearsObj = allComs[compSel] || {};
    const rows = [];

    const yearsToExport = Object.keys(yearsObj).length > 0 ? Object.keys(yearsObj).sort() : [yearSel];
    yearsToExport.forEach(yr => {
        const monthsObj = yearsObj[yr] || {};
        for (let m = 0; m < 12; m++) {
            const entry = monthsObj[m] || {};
            rows.push({
                "Compañía": compSel,
                "CUIT Compañía": cuit,
                "Año": yr,
                "Mes": MESES_NOMBRE[m],
                "Estado Factura": entry.enviada ? "Enviada" : "Pendiente",
                "Fecha y Hora Envío": entry.fechaEnvio || "",
                "Monto Facturado ($)": entry.monto !== "" && entry.monto !== undefined && entry.monto !== null ? Number(entry.monto) : 0,
                "Nota": entry.nota || ""
            });
        }
    });

    const slugComp = compSel.replace(/[^a-zA-Z0-9]+/g, "_");
    downloadWorkbookRows(rows, `Comisiones_${compSel}`, `MundoPas_Comisiones_${slugComp}`);
}

// ==========================================
// 3B. SISTEMA DE NOTIFICACIONES (CAMPANITA + HISTORIAL)
// ==========================================
function pushNotification({ eventKey, tipo, mensaje, fechaHora = null }) {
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

function formatDateTimeInputValue(dateObj = new Date()) {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getDate()).padStart(2, "0");
    const hh = String(dateObj.getHours()).padStart(2, "0");
    const min = String(dateObj.getMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function formatDateTimeFromInput(isoLocal) {
    if (!isoLocal) return formatNowDateTime();
    const [datePart, timePart] = String(isoLocal).split("T");
    if (!datePart) return formatNowDateTime();
    const [y, m, d] = datePart.split("-");
    const hm = (timePart || "00:00").slice(0, 5);
    if (!y || !m || !d) return formatNowDateTime();
    return `${d}/${m}/${y} ${hm}`;
}

function syncSystemNotifications() {
    const todayKey = new Date().toISOString().slice(0, 10);

    DB.getPolizas().forEach(p => {
        if (isCobranzaVenceHoy(p)) {
            pushNotification({
                eventKey: `COB_HOY_${todayKey}_${p.id}`,
                tipo: "Cobranza Efectivo",
                mensaje: `Póliza #${p.numero} de ${p.clienteNombre} (${p.compania}) en efectivo vence hoy — ver pagos.`
            });
        }
    });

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
// 3C. COMPAÑÍAS: PAPELITOS STICKY CHICOS/MOVIBLES, 0800, LINKS Y ESTADÍSTICAS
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
    if (companias.some(c => normalizeSearchText(c) === normalizeSearchText(nombre))) {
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
    draftExtraLinksCompania = [];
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
    draftExtraLinksCompania = [];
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

function onStickyDragStart(ev, noteId) {
    draggedStickyNoteId = noteId;
    if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setData("text/plain", noteId);
    }
    ev.currentTarget.classList.add("dragging");
}

function onStickyDragOver(ev) {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
    ev.currentTarget.classList.add("drag-over");
}

function onStickyDragLeave(ev) {
    ev.currentTarget.classList.remove("drag-over");
}

function onStickyDrop(ev, compName, targetNoteId) {
    ev.preventDefault();
    ev.currentTarget.classList.remove("drag-over");
    const sourceId = draggedStickyNoteId || (ev.dataTransfer && ev.dataTransfer.getData("text/plain"));
    draggedStickyNoteId = null;
    if (!sourceId || sourceId === targetNoteId) return;

    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    const notas = [...meta.notasRankeadas];
    const fromIdx = notas.findIndex(n => n.id === sourceId);
    const toIdx = notas.findIndex(n => n.id === targetNoteId);
    if (fromIdx === -1 || toIdx === -1) return;

    const temp = notas[fromIdx];
    notas[fromIdx] = notas[toIdx];
    notas[toIdx] = temp;

    meta.notasRankeadas = notas;
    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
}

function onStickyDragEnd(ev) {
    draggedStickyNoteId = null;
    ev.currentTarget.classList.remove("dragging");
    document.querySelectorAll(".sticky-note-card.drag-over").forEach(el => el.classList.remove("drag-over"));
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
            draftExtraLinksCompania = [];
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

    const savedLinksHtml = meta.linksInteres.length > 0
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
        : `<p class="muted-text">No hay links adicionales guardados todavía.</p>`;

    const extraDraftHtml = draftExtraLinksCompania.map((item, idx) => `
        <div class="inline-form" style="margin-bottom:0.45rem;">
            <input type="text" id="extra-link-url-${idx}" value="${escapeAttr(item.url)}" placeholder="Pegar link aquí (https://...)" oninput="syncDraftExtraLink(${idx})">
            <input type="text" id="extra-link-ref-${idx}" value="${escapeAttr(item.titulo)}" placeholder="Referencia (Ej: Cobranzas, mesa de ayuda, etc.)" oninput="syncDraftExtraLink(${idx})">
            <button type="button" class="btn-secondary btn-xs" onclick="guardarDraftExtraLink('${escapeAttr(activeComp)}', ${idx})">
                <i class="fa-solid fa-check"></i> Guardar link
            </button>
            <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="quitarDraftExtraLink(${idx})">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `).join("");

    const notasHtml = meta.notasRankeadas.length > 0
        ? `<div class="sticky-notes-grid">${meta.notasRankeadas.map((n, idx) => {
            const cIdx = typeof n.colorIdx === "number" ? (n.colorIdx % 5) : (idx % 5);
            return `
                <div class="sticky-note-card sticky-color-${cIdx}"
                     draggable="true"
                     ondragstart="onStickyDragStart(event, '${n.id}')"
                     ondragover="onStickyDragOver(event)"
                     ondragleave="onStickyDragLeave(event)"
                     ondrop="onStickyDrop(event, '${escapeAttr(activeComp)}', '${n.id}')"
                     ondragend="onStickyDragEnd(event)"
                     title="Arrastrá para intercambiar lugar">
                    <i class="fa-solid fa-grip-vertical sticky-drag-grip"></i>
                    <span class="sticky-note-text">${escapeHtml(n.texto)}</span>
                    <button type="button" class="sticky-close-x" onclick="event.stopPropagation(); eliminarNotaRank('${escapeAttr(activeComp)}', '${n.id}')" title="Eliminar">×</button>
                </div>
            `;
        }).join("")}</div>`
        : `<p class="muted-text">Aún no pegaste papelitos de notas para esta compañía.</p>`;

    const materialesHtml = meta.materiales.length > 0
        ? meta.materiales.map(m => `
            <div class="material-item">
                <div>
                    <strong><i class="fa-regular fa-file-lines"></i> ${escapeHtml(m.nombre)}</strong>
                    <div class="muted-text" style="font-size:0.72rem;">Subido: ${formatDate(m.fecha)} ${m.tamano ? `• ${escapeHtml(m.tamano)}` : ""}</div>
                </div>
                <div class="actions-cell">
                    ${m.dataUrl ? `
                        <button type="button" class="btn-outline-dark btn-xs" onclick="openFilePreview('${escapeAttr(m.nombre)}', '${escapeAttr(m.dataUrl)}', '${escapeAttr(m.tipo || "")}', '${escapeAttr(m.nombre)}')">
                            <i class="fa-solid fa-eye"></i> Ver
                        </button>
                        <a class="btn-primary btn-xs" style="text-decoration:none;" href="${m.dataUrl}" download="${escapeAttr(m.nombre)}">
                            <i class="fa-solid fa-download"></i> Bajar
                        </a>
                    ` : ""}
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

        <!-- Teléfonos 0800 de la Compañía -->
        <div class="comp-section-block" style="margin-top:0.4rem; padding-top:0.6rem;">
            <h4><i class="fa-solid fa-phone-volume"></i> Teléfonos 0800 de la Compañía</h4>
            <div class="form-grid" style="grid-template-columns: repeat(3, 1fr);">
                <div class="input-group">
                    <label>0800 Atención al Cliente</label>
                    <input type="text" id="comp-0800-atencion-input" value="${escapeAttr(meta.telAtencion || "")}" placeholder="Ej: 0800-...">
                </div>
                <div class="input-group">
                    <label>0800 Siniestros</label>
                    <input type="text" id="comp-0800-siniestros-input" value="${escapeAttr(meta.telSiniestros || "")}" placeholder="Ej: 0800-...">
                </div>
                <div class="input-group">
                    <label>0800 Grúa</label>
                    <input type="text" id="comp-0800-grua-input" value="${escapeAttr(meta.telGrua || "")}" placeholder="Ej: 0800-...">
                </div>
            </div>
        </div>

        <!-- Datos de Facturación y Acceso al Portal PAS -->
        <div class="comp-section-block">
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
                    <div style="margin-top:0.45rem;">
                        <button type="button" class="btn-outline-dark btn-xs" onclick="agregarSlotLinkCompania()">
                            <i class="fa-solid fa-plus"></i> Agregar otro link
                        </button>
                    </div>
                </div>
            </div>

            ${extraDraftHtml ? `<div style="margin-top:0.5rem;">${extraDraftHtml}</div>` : ""}

            <div style="margin-top:0.6rem;">
                <button type="button" class="btn-primary btn-xs" onclick="guardarDatosCompania('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-floppy-disk"></i> Guardar Datos de Compañía
                </button>
            </div>
        </div>

        <!-- Links guardados (Cobranzas, mesa de ayuda, etc.) -->
        <div class="comp-section-block">
            <h4><i class="fa-solid fa-link"></i> Accesos y Referencias Guardadas</h4>
            <div>${savedLinksHtml}</div>
        </div>

        <!-- Papelitos de Notas en la Compañía -->
        <div class="comp-section-block">
            <h4><i class="fa-solid fa-note-sticky"></i> Papelitos de Notas <span class="muted-text" style="font-weight:400;">(Arrastrá para intercambiar lugar)</span></h4>
            <div class="inline-form" style="margin-bottom:0.65rem;">
                <input type="text" id="comp-nueva-nota-input" placeholder='Pegar un papelito: ej. "Uber" o "Mejor costo en autos"...'>
                <button type="button" class="btn-secondary btn-xs" onclick="agregarNotaRank('${escapeAttr(activeComp)}')">
                    <i class="fa-solid fa-plus"></i> Pegar Nota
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

function agregarSlotLinkCompania() {
    draftExtraLinksCompania.push({ id: nextUid("DLK"), titulo: "", url: "" });
    renderCompaniasWorkspace();
}

function syncDraftExtraLink(idx) {
    if (!draftExtraLinksCompania[idx]) return;
    draftExtraLinksCompania[idx].url = document.getElementById(`extra-link-url-${idx}`)?.value || "";
    draftExtraLinksCompania[idx].titulo = document.getElementById(`extra-link-ref-${idx}`)?.value || "";
}

function quitarDraftExtraLink(idx) {
    draftExtraLinksCompania.splice(idx, 1);
    renderCompaniasWorkspace();
}

function guardarDraftExtraLink(compName, idx) {
    syncDraftExtraLink(idx);
    const item = draftExtraLinksCompania[idx];
    if (!item || !item.url.trim()) {
        alert("Pegá un link antes de guardar.");
        return;
    }
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.linksInteres.push({
        id: nextUid("LINK"),
        titulo: item.titulo.trim() || "Acceso directo",
        url: normalizeUrl(item.url.trim())
    });
    DB.saveCompaniaMeta(compName, meta);
    draftExtraLinksCompania.splice(idx, 1);
    renderCompaniasWorkspace();
}

function guardarDatosCompania(compName) {
    const meta = DB.getCompaniasMetaMap()[compName] || defaultCompanyMeta(compName);
    meta.cuit = document.getElementById("comp-cuit-input")?.value.trim() || "";
    meta.codigoPas = document.getElementById("comp-codigo-pas-input")?.value.trim() || "";
    meta.telAtencion = document.getElementById("comp-0800-atencion-input")?.value.trim() || "";
    meta.telSiniestros = document.getElementById("comp-0800-siniestros-input")?.value.trim() || "";
    meta.telGrua = document.getElementById("comp-0800-grua-input")?.value.trim() || "";
    meta.portalUsuario = document.getElementById("comp-portal-user-input")?.value || "";
    meta.portalPassword = document.getElementById("comp-portal-pass-input")?.value || "";
    meta.portalLink = document.getElementById("comp-portal-link-input")?.value.trim() || "";

    draftExtraLinksCompania.forEach((d, idx) => {
        const u = (document.getElementById(`extra-link-url-${idx}`)?.value || d.url || "").trim();
        const r = (document.getElementById(`extra-link-ref-${idx}`)?.value || d.titulo || "").trim();
        if (u) {
            meta.linksInteres.push({
                id: nextUid("LINK"),
                titulo: r || "Acceso directo",
                url: normalizeUrl(u)
            });
        }
    });
    draftExtraLinksCompania = [];

    DB.saveCompaniaMeta(compName, meta);
    renderCompaniasWorkspace();
    renderComisionesView();
    alert("Datos de la compañía guardados.");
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
    const colorIdx = meta.notasRankeadas.length % 5;
    meta.notasRankeadas.push({
        id: nextUid("NOTE"),
        texto,
        colorIdx
    });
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
// 3D. COMISIONES MENSUALES (2026, 2027, 2028...)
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

    const maxYear = Math.max(2027, new Date().getFullYear());
    const years = [];
    for (let y = 2026; y <= maxYear; y++) {
        years.push(y);
    }

    const prevYear = yearSel.value;
    yearSel.innerHTML = "";
    years.forEach(y => {
        const opt = document.createElement("option");
        opt.value = String(y);
        opt.textContent = String(y);
        if (String(y) === prevYear) opt.selected = true;
        yearSel.appendChild(opt);
    });
    if (!yearSel.value && years.length > 0) {
        yearSel.value = String(years[0]);
    }
}

function formatMoneyARS(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || (num === 0 && (val === "" || val === null || val === undefined))) return "-";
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
    const year = yearSel.value || "2026";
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
    let mesesEnviados = 0;

    for (let m = 0; m < 12; m++) {
        const entry = yearData[m] || {};
        const monto = parseFloat(entry.monto);
        if (Number.isFinite(monto) && monto > 0) {
            totalAnual += monto;
        }
        if (entry.enviada) mesesEnviados++;
    }

    if (summaryRow) {
        summaryRow.innerHTML = `
            <div class="stat-box">
                <div class="stat-num">${mesesEnviados} / 12</div>
                <div class="stat-label">Meses marcados como "Enviada" en ${year}</div>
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
                    ? `<span class="badge badge-auto"><i class="fa-solid fa-check"></i> Enviada</span>`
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
                    <button type="button" class="btn-secondary btn-xs" onclick="marcarEnviadaComision('${escapeAttr(comp)}', '${year}', ${m})">
                        <i class="fa-solid fa-paper-plane"></i> Enviada
                    </button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="guardarFilaComision('${escapeAttr(comp)}', '${year}', ${m})" title="Guardar">
                        <i class="fa-solid fa-floppy-disk"></i>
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

function marcarEnviadaComision(comp, year, monthIdx) {
    guardarFilaComision(comp, year, monthIdx, true);
    pushNotification({
        eventKey: `COM_ENV_${comp}_${year}_${monthIdx}_${Date.now()}`,
        tipo: "Comisiones",
        mensaje: `Marcó como "Enviada" la comisión de ${comp} (${MESES_NOMBRE[monthIdx]} ${year}).`
    });
    renderNotificationBell();
}

// ==========================================
// 4. GESTIÓN DE CLIENTES (PERSONA / EMPRESA, VIGENTES + HISTORIAL)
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

function dismissIncompleteClientsBanner() {
    incompleteBannerDismissed = true;
    checkIncompleteClientes();
}

function checkIncompleteClientes() {
    const clientes = DB.getClientes();
    const incompletos = clientes.filter(isClienteIncompleto);
    const panel = document.getElementById("incomplete-clients-panel");
    const countSpan = document.getElementById("incomplete-count");
    const navBadge = document.getElementById("clientes-incomplete-badge");

    if (incompletos.length > 0) {
        countSpan.textContent = incompletos.length;
        if (!incompleteBannerDismissed) {
            panel.classList.remove("hidden");
        } else {
            panel.classList.add("hidden");
        }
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
    const term = normalizeSearchText(document.getElementById("search-clientes-page")?.value || "");

    let clientes = DB.getClientes().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    if (onlyIncomplete) clientes = clientes.filter(isClienteIncompleto);
    if (term) {
        clientes = clientes.filter(c =>
            normalizeSearchText(c.nombre).includes(term) ||
            normalizeSearchText(c.dni).includes(term) ||
            normalizeSearchText(c.nota).includes(term)
        );
    }
    return clientes;
}

function toggleClienteHistorial(clienteId) {
    if (expandedClienteHistorialIds.has(clienteId)) {
        expandedClienteHistorialIds.delete(clienteId);
    } else {
        expandedClienteHistorialIds.add(clienteId);
    }
    renderClientesPage();
}

function getClienteVigentesYHistorialHtml(clienteId) {
    const polizas = DB.getPolizas().filter(p => p.clienteId === clienteId);
    if (polizas.length === 0) {
        return `<span class="muted-text">Sin pólizas cargadas</span>`;
    }

    const vigentes = polizas.filter(p => getPolizaVigenciaStatus(p) === "VIGENTE");
    const historial = polizas.filter(p => getPolizaVigenciaStatus(p) !== "VIGENTE");

    const vigentesHtml = vigentes.length > 0
        ? vigentes.map(p => {
            const ramoLabel = p.ramo || (p.bien && p.bien.tipo) || "Riesgo";
            const extraRiesgo = p.bien && p.bien.patente ? ` (${p.bien.patente})` : "";
            return `
                <div class="client-poliza-pill">
                    <span>
                        <span class="badge badge-auto">Vigente</span>
                        <strong>#${escapeHtml(p.numero)}</strong> • ${escapeHtml(p.compania)} • ${escapeHtml(ramoLabel)}${escapeHtml(extraRiesgo)}
                        <small class="muted-text">(${formatDate(p.inicioVigencia)} → ${formatDate(p.finVigencia)})</small>
                    </span>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="verDetalle('${p.id}')">Ver</button>
                </div>
            `;
        }).join("")
        : `<div class="muted-text" style="font-size:0.75rem;">Sin pólizas vigentes actualmente.</div>`;

    const isExpanded = expandedClienteHistorialIds.has(clienteId);
    const historialBtnHtml = historial.length > 0
        ? `<div style="margin-top:0.35rem;">
            <button type="button" class="btn-outline-dark btn-xs" onclick="toggleClienteHistorial('${clienteId}')">
                <i class="fa-solid fa-clock-rotate-left"></i> ${isExpanded ? "Ocultar historial" : `Ver historial (${historial.length})`}
            </button>
           </div>`
        : "";

    let historialDetalleHtml = "";
    if (isExpanded && historial.length > 0) {
        historialDetalleHtml = `
            <div class="client-status-group">
                <div class="client-status-title">
                    <span>Historial (Vencidas y Anuladas)</span>
                    <span class="badge badge-vencida">${historial.length}</span>
                </div>
                ${historial.map(p => {
                    const st = getPolizaVigenciaStatus(p);
                    const ramoLabel = p.ramo || (p.bien && p.bien.tipo) || "Riesgo";
                    const stBadge = st === "ANULADA"
                        ? `<span class="badge badge-anulada">Anulada${p.motivoAnulacion ? `: ${escapeHtml(p.motivoAnulacion)}` : ""}</span>`
                        : `<span class="badge badge-vencida">Vencida</span>`;
                    return `
                        <div class="client-poliza-pill">
                            <span>
                                ${stBadge}
                                <strong>#${escapeHtml(p.numero)}</strong> • ${escapeHtml(p.compania)} • ${escapeHtml(ramoLabel)}
                                <small class="muted-text">(${formatDate(p.inicioVigencia)} → ${formatDate(p.finVigencia)})</small>
                            </span>
                            <button type="button" class="btn-outline-dark btn-xs" onclick="verDetalle('${p.id}')">Ver</button>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    }

    return `${vigentesHtml}${historialBtnHtml}${historialDetalleHtml}`;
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
        const tipoBadge = c.tipoCliente === "EMPRESA"
            ? ` <span class="badge badge-info">Empresa</span>`
            : "";
        const estadoHtml = faltantes.length > 0
            ? `<div style="margin-top:0.2rem;"><span class="badge badge-warn"><i class="fa-solid fa-triangle-exclamation"></i> Falta: ${faltantes.join(", ")}</span></div>`
            : `<div style="margin-top:0.2rem;"><span class="badge badge-auto"><i class="fa-solid fa-check"></i> Datos completos</span></div>`;

        const notaHtml = c.nota ? `<div class="note-preview"><i class="fa-regular fa-note-sticky"></i> ${escapeHtml(c.nota)}</div>` : "";
        const checked = selectedClienteIds.has(c.id) ? "checked" : "";
        const polizasHtml = getClienteVigentesYHistorialHtml(c.id);

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="col-check">
                <input type="checkbox" ${checked} onchange="toggleClienteSelection('${c.id}', this.checked)">
            </td>
            <td>
                <strong>${escapeHtml(c.nombre)}</strong>${tipoBadge}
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
                    <button class="btn-primary btn-xs" onclick="openClienteModal('${c.id}')" title="Editar">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn-secondary btn-xs" onclick="openPolizaModal(null, '${c.id}')" title="Agregar póliza">
                        <i class="fa-solid fa-plus"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    syncSelectAllClientesPageCheckbox();
}

function toggleClienteTipoFields() {
    const tipo = document.getElementById("cli-tipo")?.value || "PERSONA";
    const isEmpresa = tipo === "EMPRESA";
    document.getElementById("cli-persona-fields").classList.toggle("hidden", isEmpresa);
    document.getElementById("cli-empresa-fields").classList.toggle("hidden", !isEmpresa);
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
            const tipo = c.tipoCliente === "EMPRESA" ? "EMPRESA" : "PERSONA";
            document.getElementById("cli-tipo").value = tipo;
            toggleClienteTipoFields();

            if (tipo === "EMPRESA") {
                document.getElementById("cli-razon-social").value = c.razonSocial || c.nombre || "";
                document.getElementById("cli-cuit").value = c.dni || "";
            } else {
                let ape = c.apellido || "";
                let nom = c.primerNombre || "";
                if (!ape && !nom && c.nombre) {
                    if (c.nombre.includes(",")) {
                        const parts = c.nombre.split(",");
                        ape = parts[0].trim();
                        nom = parts.slice(1).join(",").trim();
                    } else {
                        const parts = c.nombre.trim().split(/\s+/);
                        ape = parts[0] || "";
                        nom = parts.slice(1).join(" ") || "";
                    }
                }
                document.getElementById("cli-apellido").value = ape;
                document.getElementById("cli-primer-nombre").value = nom;
                document.getElementById("cli-dni").value = c.dni || "";
            }

            document.getElementById("cli-domicilio").value = c.domicilio || "";
            document.getElementById("cli-telefono").value = c.telefono || "";
            document.getElementById("cli-mail").value = c.mail || "";
            document.getElementById("cli-nota").value = c.nota || "";

            polSection.classList.remove("hidden");
            polList.innerHTML = getClienteVigentesYHistorialHtml(c.id);
            document.getElementById("btn-nueva-poliza-cliente").onclick = () => {
                closeModal("modal-cliente");
                openPolizaModal(null, c.id);
            };
        }
    } else {
        document.getElementById("modal-cliente-title").innerHTML = `<i class="fa-solid fa-user-plus"></i> Nuevo Cliente`;
        document.getElementById("cli-tipo").value = "PERSONA";
        toggleClienteTipoFields();
        polSection.classList.add("hidden");
    }

    openModal("modal-cliente");
}

document.getElementById("form-cliente").addEventListener("submit", (e) => {
    e.preventDefault();
    const existingId = document.getElementById("cli-id").value;
    const tipo = document.getElementById("cli-tipo").value || "PERSONA";

    let nombreFormateado = "";
    let dniCuit = "";
    let apellido = "";
    let primerNombre = "";
    let razonSocial = "";

    if (tipo === "EMPRESA") {
        razonSocial = document.getElementById("cli-razon-social").value.trim().toUpperCase();
        dniCuit = document.getElementById("cli-cuit").value.trim();
        if (!razonSocial || !dniCuit) {
            alert("Completá la Razón Social y el CUIT de la empresa.");
            return;
        }
        nombreFormateado = razonSocial;
    } else {
        apellido = document.getElementById("cli-apellido").value.trim().toUpperCase();
        primerNombre = document.getElementById("cli-primer-nombre").value.trim().toUpperCase();
        dniCuit = document.getElementById("cli-dni").value.trim();
        if (!apellido || !primerNombre || !dniCuit) {
            alert("Completá Apellido, Nombre y DNI/CUIT.");
            return;
        }
        nombreFormateado = `${apellido}, ${primerNombre}`;
    }

    const clienteData = {
        id: existingId || nextUid("CLI"),
        tipoCliente: tipo,
        apellido,
        primerNombre,
        razonSocial,
        nombre: nombreFormateado,
        dni: dniCuit,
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
// 5. GESTIÓN DE PÓLIZAS (RAMOS, HILOS, ADJUNTOS Y DESPLEGABLE CERRABLE)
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
    const isEfectivo = normalizeSearchText(pago).includes("efectivo");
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

function populateClientesSelect(selectedId = "") {
    const select = document.getElementById("pol-cliente");
    const searchInput = document.getElementById("pol-cliente-search");
    const hint = document.getElementById("pol-cliente-hint");
    const clientes = DB.getClientes().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    select.innerHTML = "";
    clientes.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.nombre} — DNI/CUIT: ${c.dni}`;
        opt.dataset.search = normalizeSearchText(`${c.nombre} ${c.dni}`);
        if (c.id === selectedId) {
            opt.selected = true;
            searchInput.value = c.nombre;
        }
        select.appendChild(opt);
    });

    if (selectedId) {
        select.classList.add("hidden");
        if (hint) {
            const c = clientes.find(item => item.id === selectedId);
            hint.textContent = c ? `Seleccionado: ${c.nombre} (${c.dni})` : "";
            hint.classList.remove("hidden");
        }
        populateRenuevaDeSelect(selectedId, document.getElementById("pol-id").value);
    } else {
        searchInput.value = "";
        select.value = "";
        select.classList.add("hidden");
        if (hint) {
            hint.textContent = "Escriba el nombre o DNI/CUIT del cliente para mostrar coincidencias.";
            hint.classList.remove("hidden");
        }
    }
}

function filterPolizaClienteOptions() {
    const term = normalizeSearchText(document.getElementById("pol-cliente-search").value);
    const select = document.getElementById("pol-cliente");
    const hint = document.getElementById("pol-cliente-hint");

    if (!term) {
        select.classList.add("hidden");
        select.value = "";
        if (hint) {
            hint.textContent = "Escriba el nombre o DNI/CUIT del cliente para mostrar coincidencias.";
            hint.classList.remove("hidden");
        }
        return;
    }

    select.classList.remove("hidden");
    let visibleCount = 0;

    Array.from(select.options).forEach(opt => {
        const match = (opt.dataset.search || normalizeSearchText(opt.textContent)).includes(term);
        opt.hidden = !match;
        if (match) visibleCount++;
    });

    if (hint) {
        if (visibleCount === 0) {
            hint.textContent = "No se encontraron clientes con ese nombre o DNI.";
            hint.classList.remove("hidden");
        } else {
            hint.textContent = "Haga clic sobre el cliente en la lista para seleccionarlo.";
            hint.classList.remove("hidden");
        }
    }
}

function onSelectPolizaCliente() {
    const select = document.getElementById("pol-cliente");
    const opt = select.options[select.selectedIndex];
    if (!opt || opt.hidden || !opt.value) return;
    const cliente = DB.getClientes().find(c => c.id === opt.value);
    if (!cliente) return;

    document.getElementById("pol-cliente-search").value = cliente.nombre;
    populateRenuevaDeSelect(cliente.id, document.getElementById("pol-id").value);

    select.classList.add("hidden");
    const hint = document.getElementById("pol-cliente-hint");
    if (hint) {
        hint.textContent = `Seleccionado: ${cliente.nombre} (${cliente.dni})`;
        hint.classList.remove("hidden");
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

    let root = current;
    const visitedUp = new Set([root.id]);
    while (root.renuevaDeId && mapById.has(root.renuevaDeId) && !visitedUp.has(root.renuevaDeId)) {
        root = mapById.get(root.renuevaDeId);
        visitedUp.add(root.id);
    }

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
// 6. CARGA MASIVA UNIVERSAL DESDE EXCEL (CLIENTES + PÓLIZAS)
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
    const clientKeys = ["CLIENTE", "DENOMINACION", "ASEGURADO", "TOMADOR", "NOMBRE", "NOMBRE Y APELLIDO", "APELLIDO", "RAZON SOCIAL", "DNI", "CUIT"];

    const limit = Math.min(rows.length, 35);
    for (let i = 0; i < limit; i++) {
        const normCells = (rows[i] || []).map(normalizeHeader).filter(Boolean);
        if (normCells.length < 2) continue;

        let score = 0;
        const hasPolicy = normCells.some(h => policyKeys.some(k => h === k || h.includes("POLIZA")));
        const hasClient = normCells.some(h => clientKeys.some(k => h === k || h.includes("DENOMINACION") || h.includes("ASEGURADO") || h.includes("CLIENTE") || h.includes("NOMBRE") || h.includes("APELLIDO") || h.includes("RAZON SOCIAL") || h.includes("DNI") || h.includes("CUIT")));
        const hasDates = normCells.some(h => h.includes("VIGENCIA") || h.includes("INICIO") || h.includes("FIN") || h.includes("VENCIMIENTO"));

        if (hasPolicy) score += 3;
        if (hasClient) score += 2;
        if (hasDates) score += 1;

        if (score > bestScore && (hasPolicy || hasClient)) {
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
            cobertura: producto ? `${ramoLabel} - ${producto}` : ramoLabel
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
                alert("No se encontró una fila de encabezados con datos de clientes o pólizas en el archivo.");
                return;
            }

            const headers = (rows[headerIdx] || []).map(normalizeHeader);

            const idxNombreAp = getColumnIndex(headers, ["NOMBRE Y APELLIDO", "APELLIDO Y NOMBRE", "DENOMINACION", "RAZON SOCIAL", "ASEGURADO", "TOMADOR"]);
            const idxApellidoCol = getColumnIndex(headers, ["APELLIDO", "APELLIDOS"]);
            const idxNombreSoloCol = getColumnIndex(headers, ["NOMBRE", "NOMBRES", "PRIMER NOMBRE"]);
            const idxClienteCol = getColumnIndex(headers, ["CLIENTE", "NOMBRE CLIENTE"]);
            const idxDniCol = getColumnIndex(headers, ["DNI CUIT", "DNI", "CUIT", "CUIL", "DOCUMENTO", "NRO DOC"]);
            const idxDomicilioCol = getColumnIndex(headers, ["DOMICILIO", "DIRECCION", "CALLE", "UBICACION", "LOCALIDAD"]);
            const idxTelefonoCol = getColumnIndex(headers, ["TELEFONO", "TEL", "CELULAR", "WHATSAPP", "MOVIL"]);
            const idxMailCol = getColumnIndex(headers, ["MAIL", "EMAIL", "CORREO", "CORREO ELECTRONICO", "E MAIL"]);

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

                let nombreCli = "";
                if (idxNombreAp !== -1 && String(r[idxNombreAp] || "").trim()) {
                    nombreCli = String(r[idxNombreAp] || "").trim().toUpperCase();
                } else if (idxApellidoCol !== -1 || idxNombreSoloCol !== -1) {
                    const ape = idxApellidoCol !== -1 ? String(r[idxApellidoCol] || "").trim().toUpperCase() : "";
                    const nom = idxNombreSoloCol !== -1 ? String(r[idxNombreSoloCol] || "").trim().toUpperCase() : "";
                    nombreCli = ape && nom ? `${ape}, ${nom}` : (ape || nom);
                } else if (idxClienteCol !== -1 && String(r[idxClienteCol] || "").trim()) {
                    nombreCli = String(r[idxClienteCol] || "").trim().toUpperCase();
                }

                const dniCli = idxDniCol !== -1 ? String(r[idxDniCol] || "").trim() : "";
                const domicilioCli = idxDomicilioCol !== -1 ? String(r[idxDomicilioCol] || "").trim() : "";
                const telefonoCli = idxTelefonoCol !== -1 ? String(r[idxTelefonoCol] || "").trim() : "";
                const mailCli = idxMailCol !== -1 ? String(r[idxMailCol] || "").trim() : "";

                if (!nombreCli && dniCli) nombreCli = `CLIENTE ${dniCli.toUpperCase()}`;
                if (!nombreCli && !dniCli) continue;
                if (/^total/i.test(nombreCli)) continue;

                const normDni = dniCli.replace(/[^0-9A-Z]/gi, "").toUpperCase();
                let cliente = clientesActuales.find(c => {
                    const cNormDni = String(c.dni || "").replace(/[^0-9A-Z]/gi, "").toUpperCase();
                    return (normDni && normDni !== "SINDNI" && cNormDni === normDni) ||
                           (nombreCli && String(c.nombre || "").trim().toUpperCase() === nombreCli);
                });

                if (!cliente) {
                    cliente = {
                        id: nextUid("CLI"),
                        tipoCliente: "PERSONA",
                        nombre: nombreCli || `CLIENTE ${dniCli}`,
                        dni: dniCli || "Sin DNI",
                        domicilio: domicilioCli,
                        telefono: telefonoCli,
                        mail: mailCli,
                        nota: ""
                    };
                    clientesActuales.push(cliente);
                    clientesNuevos++;
                } else {
                    if (domicilioCli && !cliente.domicilio) cliente.domicilio = domicilioCli;
                    if (telefonoCli && !cliente.telefono) cliente.telefono = telefonoCli;
                    if (mailCli && !cliente.mail) cliente.mail = mailCli;
                    if (dniCli && (!cliente.dni || cliente.dni === "Sin DNI")) cliente.dni = dniCli;
                }

                const rawPoliza = idxPoliza !== -1 ? String(r[idxPoliza] || "").trim() : "";
                if (!rawPoliza || /^total/i.test(rawPoliza)) continue;

                const rawCert = idxCertificado !== -1 ? String(r[idxCertificado] || "").trim() : "";
                const numPoliza = rawCert && rawCert !== "0" && rawCert !== "1"
                    ? `${rawPoliza} (Cert. ${rawCert})`
                    : rawPoliza;

                const rawRamo = idxRamo !== -1 ? r[idxRamo] : "";
                const producto = idxProducto !== -1 ? String(r[idxProducto] || "").trim() : "";
                const patente = idxPatente !== -1 ? String(r[idxPatente] || "").trim() : "";
                const riesgoDesc = idxRiesgo !== -1 ? String(r[idxRiesgo] || "").trim() : "";
                const inicioVig = idxInicio !== -1 ? parseExcelDate(r[idxInicio]) : "";
                const finVig = idxFin !== -1 ? parseExcelDate(r[idxFin]) : "";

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

            incompleteBannerDismissed = false;
            e.target.reset();
            closeModal("modal-masiva");
            initApp();

            const incompletosCount = clientesActuales.filter(isClienteIncompleto).length;
            let msg = `Importación finalizada:\n• ${clientesNuevos} cliente(s) nuevo(s) procesado(s).\n• ${polizasNuevas} póliza(s) nueva(s) cargada(s).`;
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

// ==========================================
// 7. RENDERIZADO, BUSCADOR (SIN TILDES), FILTROS Y ORDEN DE PÓLIZAS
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
    if (!normalizeSearchText(p.pago).includes("efectivo")) return false;
    const targetDate = getEffectiveCobranzaDate(p);
    if (!targetDate) return false;
    return getDaysUntilDate(targetDate) === 0;
}

function getFilteredAndSortedPolizas() {
    const searchTerm = normalizeSearchText(document.getElementById("search-input").value);
    const sortMode = document.getElementById("sort-polizas").value;
    const polizas = DB.getPolizas();

    const filtradas = polizas.filter(p => {
        const matchCompania = currentCompanyFilter === "TODAS" || p.compania === currentCompanyFilter;
        const patente = p.bien && p.bien.patente ? normalizeSearchText(p.bien.patente) : "";
        const ramo = normalizeSearchText(p.ramo);
        const notaPol = normalizeSearchText(p.nota);
        const notaCli = normalizeSearchText(p.clienteNota);
        const notaCob = normalizeSearchText(p.notaCobranza);

        const matchTexto =
            normalizeSearchText(p.numero).includes(searchTerm) ||
            normalizeSearchText(p.clienteDni).includes(searchTerm) ||
            normalizeSearchText(p.clienteNombre).includes(searchTerm) ||
            patente.includes(searchTerm) ||
            ramo.includes(searchTerm) ||
            notaPol.includes(searchTerm) ||
            notaCli.includes(searchTerm) ||
            notaCob.includes(searchTerm);

        if (!matchCompania || !matchTexto) return false;

        const vigStatus = getPolizaVigenciaStatus(p);

        if (currentQuickFilter === "VIGENTES") return vigStatus === "VIGENTE";
        if (currentQuickFilter === "ANULADAS") return vigStatus === "ANULADA";
        if (currentQuickFilter === "PROXIMAS") {
            if (vigStatus !== "VIGENTE") return false;
            const days = getDaysUntilDate(p.finVigencia);
            return days !== null && days >= 0 && days <= 30;
        }
        if (currentQuickFilter === "EFECTIVO") {
            return normalizeSearchText(p.pago).includes("efectivo");
        }
        if (currentQuickFilter === "COBRANZAS_HOY") {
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

        const isEfectivo = normalizeSearchText(p.pago).includes("efectivo");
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
// 7B. SECCIONES EN INICIO: RECORDATORIOS Y PEDIDOS A COMPAÑÍAS (FINALIZAR EN VERDE / ELIMINAR)
// ==========================================
function agregarRecordatorioHome() {
    const inp = document.getElementById("home-recordatorio-input");
    const texto = inp?.value.trim() || "";
    if (!texto) return;

    const notes = DB.getHomeNotes();
    notes.recordatorios.unshift({
        id: nextUid("REC"),
        texto,
        hecho: false
    });
    DB.saveHomeNotes(notes);
    inp.value = "";
    renderHomeNotes();
}

function toggleRecordatorioHome(id) {
    const notes = DB.getHomeNotes();
    notes.recordatorios = notes.recordatorios.map(r => r.id === id ? { ...r, hecho: !r.hecho } : r);
    DB.saveHomeNotes(notes);
    renderHomeNotes();
}

function eliminarRecordatorioHome(id) {
    const notes = DB.getHomeNotes();
    notes.recordatorios = notes.recordatorios.filter(r => r.id !== id);
    DB.saveHomeNotes(notes);
    renderHomeNotes();
}

function agregarPedidoCompaniaHome() {
    const compInp = document.getElementById("home-pedido-comp");
    const detInp = document.getElementById("home-pedido-input");
    const compania = compInp?.value.trim() || "";
    const detalle = detInp?.value.trim() || "";
    if (!detalle) return;

    const notes = DB.getHomeNotes();
    notes.pedidosCompanias.unshift({
        id: nextUid("PED"),
        compania,
        detalle,
        fecha: formatNowDateTime(),
        hecho: false
    });
    DB.saveHomeNotes(notes);
    if (compInp) compInp.value = "";
    if (detInp) detInp.value = "";
    renderHomeNotes();
}

function togglePedidoCompaniaHome(id) {
    const notes = DB.getHomeNotes();
    notes.pedidosCompanias = notes.pedidosCompanias.map(p => p.id === id ? { ...p, hecho: !p.hecho } : p);
    DB.saveHomeNotes(notes);
    renderHomeNotes();
}

function eliminarPedidoCompaniaHome(id) {
    const notes = DB.getHomeNotes();
    notes.pedidosCompanias = notes.pedidosCompanias.filter(p => p.id !== id);
    DB.saveHomeNotes(notes);
    renderHomeNotes();
}

function renderHomeNotes() {
    const recBox = document.getElementById("home-recordatorios-list");
    const pedBox = document.getElementById("home-pedidos-list");
    if (!recBox || !pedBox) return;

    const notes = DB.getHomeNotes();

    if (notes.recordatorios.length === 0) {
        recBox.innerHTML = `<p class="muted-text">Sin recordatorios cargados.</p>`;
    } else {
        recBox.innerHTML = notes.recordatorios.map(r => `
            <div class="home-note-row ${r.hecho ? "done" : ""}">
                <span style="flex:1;">
                    ${r.hecho ? `<span class="badge badge-auto" style="margin-right:0.35rem;"><i class="fa-solid fa-check"></i> Finalizado</span>` : ""}
                    ${escapeHtml(r.texto)}
                </span>
                <div class="actions-cell">
                    <button type="button" class="${r.hecho ? "btn-outline-dark" : "btn-secondary"} btn-xs" onclick="toggleRecordatorioHome('${r.id}')" title="${r.hecho ? "Reabrir" : "Marcar como finalizado"}">
                        <i class="fa-solid ${r.hecho ? "fa-rotate-left" : "fa-check"}"></i> ${r.hecho ? "Reabrir" : "Finalizar"}
                    </button>
                    <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarRecordatorioHome('${r.id}')" title="Eliminar">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join("");
    }

    if (notes.pedidosCompanias.length === 0) {
        pedBox.innerHTML = `<p class="muted-text">Sin pedidos realizados a compañías registrados.</p>`;
    } else {
        pedBox.innerHTML = notes.pedidosCompanias.map(p => `
            <div class="home-note-row ${p.hecho ? "done" : ""}">
                <span style="flex:1;">
                    ${p.hecho ? `<span class="badge badge-auto" style="margin-right:0.35rem;"><i class="fa-solid fa-check"></i> Finalizado</span>` : ""}
                    ${p.compania ? `<strong>[${escapeHtml(p.compania)}]</strong> ` : ""}${escapeHtml(p.detalle)}
                    ${p.fecha ? `<small class="muted-text">(${escapeHtml(p.fecha)})</small>` : ""}
                </span>
                <div class="actions-cell">
                    <button type="button" class="${p.hecho ? "btn-outline-dark" : "btn-secondary"} btn-xs" onclick="togglePedidoCompaniaHome('${p.id}')" title="${p.hecho ? "Reabrir" : "Marcar como finalizado"}">
                        <i class="fa-solid ${p.hecho ? "fa-rotate-left" : "fa-check"}"></i> ${p.hecho ? "Reabrir" : "Finalizar"}
                    </button>
                    <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarPedidoCompaniaHome('${p.id}')" title="Eliminar">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join("");
    }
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
        if (!normalizeSearchText(p.pago).includes("efectivo")) return false;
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
    const efectivoDetalle = normalizeSearchText(p.pago).includes("efectivo")
        ? `<p><strong>Vencimiento / Cobranza Efectivo:</strong> ${formatDate(cobDate)} ${isCobranzaVenceHoy(p) ? "<span class='cobranza-today-tag'>Esta póliza vence hoy, ver pagos</span>" : ""} ${p.notaCobranza ? `— <em>${escapeHtml(p.notaCobranza)}</em>` : ""}</p>`
        : "";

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
        <p><strong>Nombre y Apellido / Razón Social:</strong> ${escapeHtml(p.clienteNombre)}</p>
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
// 10. GESTIÓN DE SINIESTROS + HISTORIAL DESDE OJITO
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
        !(SINIESTRO_ESTADOS[s.estado]?.closed) && s.avisoTexto && !s.avisoResuelto
    );

    updateSiniestrosBadge();

    if (pendientes.length === 0) {
        panel.classList.add("hidden");
        return;
    }

    panel.classList.remove("hidden");
    list.innerHTML = "";

    pendientes.forEach(s => {
        const card = document.createElement("div");
        card.className = "alert-card";
        card.innerHTML = `
            <div>
                <strong>${escapeHtml(s.clienteNombre)}</strong> — Sin. #${escapeHtml(s.numero)} (${escapeHtml(s.compania)})<br>
                <span><i class="fa-solid fa-bell" style="color:#d97706;"></i> ${escapeHtml(s.avisoTexto)}</span>
                ${s.avisoFecha ? `<br><small>Fecha aviso: ${formatDate(s.avisoFecha)}</small>` : ""}
            </div>
            <button class="btn-primary btn-xs" onclick="switchMainTab('siniestros'); openSiniestroModal('${s.id}');">Gestionar</button>
        `;
        list.appendChild(card);
    });
}

function verHistorialSiniestro(siniestroId) {
    const s = DB.getSiniestros().find(item => item.id === siniestroId);
    if (!s) return;

    const stInfo = SINIESTRO_ESTADOS[s.estado] || { label: s.estado, badge: "badge-info" };
    const gestiones = Array.isArray(s.gestiones) ? s.gestiones : [];
    const docs = Array.isArray(s.documentos) ? s.documentos : [];

    const gestionesHtml = gestiones.length > 0
        ? `<div class="gestiones-timeline">${gestiones.map(g => `
            <div class="gestion-item-card">
                <div>
                    <div class="gestion-meta"><i class="fa-regular fa-clock"></i> ${escapeHtml(g.fechaHora || "")}</div>
                    <div>${escapeHtml(g.texto || "")}</div>
                </div>
            </div>
        `).join("")}</div>`
        : `<p class="muted-text">No hay gestiones cargadas en el historial de este siniestro.</p>`;

    const docsHtml = docs.length > 0
        ? docs.map(d => {
            const isImg = String(d.tipo || "").startsWith("image/") && d.dataUrl;
            return `
                <div class="attachment-row">
                    <div style="display:flex; align-items:center; gap:0.5rem;">
                        ${isImg ? `<img src="${d.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file"></i>`}
                        <div>
                            <strong>${escapeHtml(d.nombre)}</strong>
                            <div class="muted-text" style="font-size:0.7rem;">${escapeHtml(d.tamano || "")}</div>
                        </div>
                    </div>
                    ${d.dataUrl ? `<a class="btn-primary btn-xs" style="text-decoration:none;" href="${d.dataUrl}" download="${escapeAttr(d.nombre)}"><i class="fa-solid fa-download"></i> Bajar</a>` : ""}
                </div>
            `;
        }).join("")
        : `<p class="muted-text">Sin documentación adjunta.</p>`;

    const avisoHtml = s.avisoTexto
        ? `<p><strong>Aviso programado:</strong> ${escapeHtml(s.avisoTexto)} ${s.avisoFecha ? `(Fecha: ${formatDate(s.avisoFecha)})` : ""} ${s.avisoResuelto ? `<span class="badge badge-auto">Realizado</span>` : `<span class="badge badge-warn">Pendiente</span>`}</p>`
        : `<p class="muted-text">Sin aviso programado.</p>`;

    document.getElementById("historial-siniestro-titulo").innerHTML = `<i class="fa-solid fa-eye"></i> Historial del Siniestro #${escapeHtml(s.numero)}`;
    document.getElementById("historial-siniestro-body").innerHTML = `
        <p><strong>Cliente:</strong> ${escapeHtml(s.clienteNombre)} (DNI/CUIT: ${escapeHtml(s.clienteDni || "-")})</p>
        <p><strong>Compañía / Póliza:</strong> ${escapeHtml(s.compania)} • Póliza #${escapeHtml(s.polizaNumero)}</p>
        <p><strong>Fecha del siniestro:</strong> ${formatDate(s.fecha)} • <strong>Estado:</strong> <span class="badge ${stInfo.badge}">${escapeHtml(stInfo.label)}</span></p>
        <hr>
        <h4><i class="fa-solid fa-file-lines"></i> Relato / Detalle del Siniestro</h4>
        <p>${s.detalle ? escapeHtml(s.detalle) : "<span class='muted-text'>Sin relato cargado.</span>"}</p>
        <hr>
        <h4><i class="fa-solid fa-timeline"></i> Historial de Gestiones (${gestiones.length})</h4>
        ${gestionesHtml}
        <hr>
        <h4><i class="fa-solid fa-bell"></i> Seguimiento y Aviso</h4>
        ${avisoHtml}
        <hr>
        <h4><i class="fa-solid fa-folder-open"></i> Documentación (${docs.length})</h4>
        ${docsHtml}
    `;

    const btnEdit = document.getElementById("btn-historial-editar-sin");
    if (btnEdit) {
        btnEdit.onclick = () => {
            closeModal("modal-historial-siniestro");
            openSiniestroModal(s.id);
        };
    }

    openModal("modal-historial-siniestro");
}

function agregarGestionSiniestroTemp() {
    const txtInp = document.getElementById("sin-nueva-gestion-texto");
    const fhInp = document.getElementById("sin-nueva-gestion-fechahora");
    const texto = txtInp?.value.trim() || "";
    if (!texto) {
        alert("Escribí el detalle de la gestión (ej: 'Reclamé pago', 'Consulté con perito', 'Le pido al cliente').");
        return;
    }
    const fechaHora = formatDateTimeFromInput(fhInp?.value || "");
    tempSiniestroGestiones.unshift({
        id: nextUid("GES"),
        texto,
        fechaHora
    });
    if (txtInp) txtInp.value = "";
    if (fhInp) fhInp.value = formatDateTimeInputValue();
    renderTempSiniestroGestiones();
}

function eliminarGestionSiniestroTemp(id) {
    tempSiniestroGestiones = tempSiniestroGestiones.filter(g => g.id !== id);
    renderTempSiniestroGestiones();
}

function renderTempSiniestroGestiones() {
    const box = document.getElementById("sin-gestiones-list");
    if (!box) return;
    if (tempSiniestroGestiones.length === 0) {
        box.innerHTML = `<span class="muted-text">No hay gestiones cargadas todavía.</span>`;
        return;
    }
    box.innerHTML = tempSiniestroGestiones.map(g => `
        <div class="gestion-item-card">
            <div>
                <div class="gestion-meta"><i class="fa-regular fa-clock"></i> ${escapeHtml(g.fechaHora)}</div>
                <div>${escapeHtml(g.texto)}</div>
            </div>
            <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarGestionSiniestroTemp('${g.id}')">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `).join("");
}

function agregarDocsSiniestroTemp() {
    const inp = document.getElementById("sin-docs-input");
    if (!inp || !inp.files.length) {
        alert("Seleccioná uno o más documentos (denuncia, fotos, presupuestos, etc.).");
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
        box.innerHTML = `<span class="muted-text">Sin documentación adjunta.</span>`;
        return;
    }
    box.innerHTML = tempSiniestroDocs.map(d => {
        const isImg = String(d.tipo || "").startsWith("image/") && d.dataUrl;
        return `
            <div class="attachment-row">
                <div style="display:flex; align-items:center; gap:0.5rem;">
                    ${isImg ? `<img src="${d.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file"></i>`}
                    <div>
                        <strong>${escapeHtml(d.nombre)}</strong>
                        <div class="muted-text" style="font-size:0.7rem;">${escapeHtml(d.tamano || "")}</div>
                    </div>
                </div>
                <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarDocSiniestroTemp('${d.id}')">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
    }).join("");
}

function populateSiniestroClientes(selectedClienteId = "") {
    const select = document.getElementById("sin-cliente");
    const searchInput = document.getElementById("sin-cliente-search");
    const hint = document.getElementById("sin-cliente-hint");
    const clientes = DB.getClientes().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    select.innerHTML = "";
    clientes.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.nombre} — DNI/CUIT: ${c.dni}`;
        opt.dataset.search = normalizeSearchText(`${c.nombre} ${c.dni}`);
        if (c.id === selectedClienteId) {
            opt.selected = true;
            searchInput.value = c.nombre;
        }
        select.appendChild(opt);
    });

    if (selectedClienteId) {
        select.classList.add("hidden");
        const c = clientes.find(item => item.id === selectedClienteId);
        if (hint && c) hint.textContent = `Seleccionado: ${c.nombre} (${c.dni})`;
    } else {
        searchInput.value = "";
        select.value = "";
        select.classList.add("hidden");
        if (hint) hint.textContent = "Escriba nombre o DNI/CUIT para mostrar coincidencias.";
    }
}

function filterSiniestroClienteOptions() {
    const term = normalizeSearchText(document.getElementById("sin-cliente-search").value);
    const select = document.getElementById("sin-cliente");
    const hint = document.getElementById("sin-cliente-hint");

    if (!term) {
        select.classList.add("hidden");
        select.value = "";
        populateSiniestroPolizas("", "");
        if (hint) hint.textContent = "Escriba nombre o DNI/CUIT para mostrar coincidencias.";
        return;
    }

    select.classList.remove("hidden");
    let count = 0;
    Array.from(select.options).forEach(opt => {
        const match = (opt.dataset.search || normalizeSearchText(opt.textContent)).includes(term);
        opt.hidden = !match;
        if (match) count++;
    });

    if (hint) {
        hint.textContent = count === 0
            ? "No se encontraron clientes con ese nombre o DNI."
            : "Haga clic sobre el cliente en la lista para seleccionarlo.";
    }
}

function onSelectSiniestroCliente() {
    const select = document.getElementById("sin-cliente");
    const opt = select.options[select.selectedIndex];
    if (!opt || opt.hidden || !opt.value) return;

    const cliente = DB.getClientes().find(c => c.id === opt.value);
    if (!cliente) return;

    document.getElementById("sin-cliente-search").value = cliente.nombre;
    select.classList.add("hidden");
    const hint = document.getElementById("sin-cliente-hint");
    if (hint) hint.textContent = `Seleccionado: ${cliente.nombre} (${cliente.dni})`;

    populateSiniestroPolizas(cliente.id, "");
}

function populateSiniestroCompanias(selectedComp = "") {
    const sel = document.getElementById("sin-compania");
    const allComps = Array.from(new Set([
        ...DB.getCompanias(),
        ...DB.getPolizas().map(p => p.compania).filter(Boolean)
    ]));
    sel.innerHTML = `<option value="">Seleccione compañía...</option>`;
    allComps.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        if (c === selectedComp) opt.selected = true;
        sel.appendChild(opt);
    });
}

function populateSiniestroPolizas(clienteId, selectedPolizaId = "", includePolizaId = "") {
    const sel = document.getElementById("sin-poliza");
    const compFilter = document.getElementById("sin-compania").value;

    if (!clienteId) {
        sel.innerHTML = `<option value="">Seleccione primero un cliente...</option>`;
        return;
    }

    const polizasCliente = DB.getPolizas().filter(p => {
        if (p.clienteId !== clienteId) return false;
        const isVigente = getPolizaVigenciaStatus(p) === "VIGENTE";
        if (!isVigente && p.id !== includePolizaId) return false;
        if (compFilter && p.compania !== compFilter && p.id !== includePolizaId) return false;
        return true;
    });

    if (polizasCliente.length === 0) {
        sel.innerHTML = `<option value="">Este cliente no tiene pólizas vigentes para la compañía elegida</option>`;
        return;
    }

    sel.innerHTML = `<option value="">Seleccione póliza vigente...</option>`;
    polizasCliente.forEach(p => {
        const opt = document.createElement("option");
        opt.value = p.id;
        const bienTxt = p.bien?.patente ? `Patente ${p.bien.patente}` : (p.ramo || p.bien?.tipo || "Riesgo");
        const stLabel = getPolizaVigenciaStatus(p) === "VIGENTE" ? "Vigente" : getPolizaVigenciaStatus(p);
        opt.textContent = `#${p.numero} (${p.compania}) - ${bienTxt} [${stLabel}]`;
        if (p.id === selectedPolizaId) opt.selected = true;
        sel.appendChild(opt);
    });
}

function onSiniestroCompaniaChange() {
    const clienteId = document.getElementById("sin-cliente").value;
    const currentPolId = document.getElementById("sin-poliza").value;
    populateSiniestroPolizas(clienteId, currentPolId);
}

function openSiniestroModal(siniestroId = null, prefillPolizaId = "") {
    const form = document.getElementById("form-siniestro");
    form.reset();
    document.getElementById("sin-id").value = "";
    tempSiniestroDocs = [];
    tempSiniestroGestiones = [];
    const fhInp = document.getElementById("sin-nueva-gestion-fechahora");
    if (fhInp) fhInp.value = formatDateTimeInputValue();

    if (siniestroId) {
        const s = DB.getSiniestros().find(item => item.id === siniestroId);
        if (!s) return;
        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-pen"></i> Editar Siniestro #${escapeHtml(s.numero)}`;
        document.getElementById("sin-id").value = s.id;
        populateSiniestroClientes(s.clienteId);
        populateSiniestroCompanias(s.compania);
        populateSiniestroPolizas(s.clienteId, s.polizaId, s.polizaId);

        document.getElementById("sin-numero").value = s.numero;
        document.getElementById("sin-fecha").value = s.fecha;
        document.getElementById("sin-estado").value = SINIESTRO_ESTADOS[s.estado] ? s.estado : "ABIERTO";
        document.getElementById("sin-detalle").value = s.detalle || "";
        document.getElementById("sin-aviso-texto").value = s.avisoTexto || "";
        document.getElementById("sin-aviso-fecha").value = s.avisoFecha || "";
        document.getElementById("sin-aviso-resuelto").checked = !!s.avisoResuelto;

        tempSiniestroDocs = Array.isArray(s.documentos) ? [...s.documentos] : [];
        tempSiniestroGestiones = Array.isArray(s.gestiones) ? [...s.gestiones] : [];
    } else if (prefillPolizaId) {
        const p = DB.getPolizas().find(item => item.id === prefillPolizaId);
        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-car-burst"></i> Nuevo Siniestro`;
        if (p) {
            populateSiniestroClientes(p.clienteId);
            populateSiniestroCompanias(p.compania);
            populateSiniestroPolizas(p.clienteId, p.id, p.id);
        } else {
            populateSiniestroClientes("");
            populateSiniestroCompanias("");
            populateSiniestroPolizas("", "");
        }
        document.getElementById("sin-estado").value = "ABIERTO";
    } else {
        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-car-burst"></i> Nuevo Siniestro`;
        populateSiniestroClientes("");
        populateSiniestroCompanias("");
        populateSiniestroPolizas("", "");
        document.getElementById("sin-estado").value = "ABIERTO";
    }

    renderTempSiniestroGestiones();
    renderTempSiniestroDocs();
    openModal("modal-siniestro");
}

document.getElementById("form-siniestro").addEventListener("submit", (e) => {
    e.preventDefault();
    const clienteId = document.getElementById("sin-cliente").value;
    const polizaId = document.getElementById("sin-poliza").value;
    const compania = document.getElementById("sin-compania").value;

    const cliente = DB.getClientes().find(c => c.id === clienteId);
    const poliza = DB.getPolizas().find(p => p.id === polizaId);

    if (!cliente) {
        alert("Busque y seleccione un cliente de la lista.");
        return;
    }
    if (!poliza) {
        alert("Seleccione una póliza vigente asociada al cliente.");
        return;
    }

    const pendingGesTxt = document.getElementById("sin-nueva-gestion-texto")?.value.trim() || "";
    if (pendingGesTxt) {
        const pendingFh = formatDateTimeFromInput(document.getElementById("sin-nueva-gestion-fechahora")?.value || "");
        tempSiniestroGestiones.unshift({
            id: nextUid("GES"),
            texto: pendingGesTxt,
            fechaHora: pendingFh
        });
    }

    const existingId = document.getElementById("sin-id").value;
    const prevSin = existingId ? DB.getSiniestros().find(item => item.id === existingId) : null;

    const avisoTexto = document.getElementById("sin-aviso-texto").value.trim();
    const avisoFecha = document.getElementById("sin-aviso-fecha").value;
    const avisoResuelto = document.getElementById("sin-aviso-resuelto").checked;
    const numeroSin = document.getElementById("sin-numero").value.trim();

    const siniestroObj = {
        id: existingId || nextUid("SIN"),
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        clienteDni: cliente.dni,
        compania: compania || poliza.compania,
        polizaId: poliza.id,
        polizaNumero: poliza.numero,
        numero: numeroSin,
        fecha: document.getElementById("sin-fecha").value,
        estado: document.getElementById("sin-estado").value,
        detalle: document.getElementById("sin-detalle").value.trim(),
        gestiones: [...tempSiniestroGestiones],
        documentos: [...tempSiniestroDocs],
        avisoTexto,
        avisoFecha,
        avisoResuelto
    };

    DB.upsertSiniestro(siniestroObj);

    const avisoChanged = avisoTexto && !avisoResuelto && (
        !prevSin ||
        prevSin.avisoTexto !== avisoTexto ||
        prevSin.avisoFecha !== avisoFecha ||
        prevSin.avisoResuelto
    );
    if (avisoChanged) {
        pushNotification({
            eventKey: `SIN_PROG_${siniestroObj.id}_${avisoFecha || "NOW"}_${avisoTexto}`,
            tipo: "Seguimiento Siniestro",
            mensaje: `Aviso programado en Sin. #${numeroSin} (${cliente.nombre}): ${avisoTexto}${avisoFecha ? ` (${formatDate(avisoFecha)})` : ""}.`
        });
    }

    closeModal("modal-siniestro");
    renderSiniestros();
    renderPolizas();
    syncSystemNotifications();
    checkSiniestrosAvisos();
});

function cambiarEstadoSiniestro(siniestroId, nuevoEstado) {
    const list = DB.getSiniestros().map(s => s.id === siniestroId ? { ...s, estado: nuevoEstado } : s);
    DB.saveAllSiniestros(list);
    renderSiniestros();
    renderPolizas();
    checkSiniestrosAvisos();
}

function eliminarSiniestro(siniestroId) {
    if (!confirm("¿Seguro que desea eliminar este siniestro?")) return;
    DB.deleteSiniestro(siniestroId);
    renderSiniestros();
    renderPolizas();
    checkSiniestrosAvisos();
}

function renderSiniestros() {
    const tbody = document.getElementById("siniestros-tbody");
    if (!tbody) return;

    updateSiniestrosBadge();
    const term = normalizeSearchText(document.getElementById("search-siniestros")?.value || "");
    const compFilter = document.getElementById("filter-siniestro-compania")?.value || "TODAS";

    let list = DB.getSiniestros();

    if (compFilter !== "TODAS") {
        list = list.filter(s => s.compania === compFilter);
    }

    if (currentSiniestroStatusFilter === "ACTIVOS") {
        list = list.filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed));
    } else if (currentSiniestroStatusFilter !== "TODOS") {
        list = list.filter(s => s.estado === currentSiniestroStatusFilter);
    }

    if (term) {
        list = list.filter(s => {
            const stLabel = SINIESTRO_ESTADOS[s.estado]?.label || s.estado || "";
            const gesText = Array.isArray(s.gestiones)
                ? s.gestiones.map(g => `${g.texto || ""} ${g.fechaHora || ""}`).join(" ")
                : "";
            return normalizeSearchText(s.numero).includes(term) ||
                   normalizeSearchText(s.polizaNumero).includes(term) ||
                   normalizeSearchText(s.clienteNombre).includes(term) ||
                   normalizeSearchText(s.detalle).includes(term) ||
                   normalizeSearchText(gesText).includes(term) ||
                   normalizeSearchText(s.avisoTexto).includes(term) ||
                   normalizeSearchText(stLabel).includes(term);
        });
    }

    tbody.innerHTML = "";
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:1.5rem; color:#6b7280;">No hay siniestros que coincidan con el filtro.</td></tr>`;
        return;
    }

    list.forEach(s => {
        const stInfo = SINIESTRO_ESTADOS[s.estado] || { label: s.estado, badge: "badge-info", closed: false };
        const docsCount = Array.isArray(s.documentos) ? s.documentos.length : 0;
        const gesCount = Array.isArray(s.gestiones) ? s.gestiones.length : 0;

        const avisoHtml = s.avisoTexto
            ? `<div class="note-preview" style="${s.avisoResuelto ? "opacity:0.65; text-decoration:line-through;" : "background:#fef3c7; color:#92400e;"}">
                 <i class="fa-solid fa-bell"></i> ${escapeHtml(s.avisoTexto)} ${s.avisoFecha ? `(${formatDate(s.avisoFecha)})` : ""}
               </div>`
            : "";

        const docsHtml = docsCount > 0
            ? `<div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;"><i class="fa-solid fa-paperclip"></i> ${docsCount} doc(s) • ${gesCount} gestión(es)</div>`
            : `<div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;">${gesCount} gestión(es)</div>`;

        const optionsHtml = Object.entries(SINIESTRO_ESTADOS).map(([key, cfg]) =>
            `<option value="${key}" ${s.estado === key ? "selected" : ""}>${cfg.label}</option>`
        ).join("");

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>#${escapeHtml(s.numero)}</strong></td>
            <td>${formatDate(s.fecha)}</td>
            <td>
                <strong>${escapeHtml(s.clienteNombre)}</strong><br>
                <small>DNI/CUIT: ${escapeHtml(s.clienteDni || "-")}</small>
            </td>
            <td>
                <span class="badge badge-other-company">${escapeHtml(s.compania)}</span><br>
                <small>Póliza #${escapeHtml(s.polizaNumero)}</small>
            </td>
            <td style="max-width:300px;">
                <div>${s.detalle ? escapeHtml(s.detalle) : "<span class='muted-text'>Sin detalle</span>"}</div>
                ${docsHtml}
                ${avisoHtml}
            </td>
            <td>
                <span class="badge ${stInfo.badge}" style="margin-bottom:0.3rem;">${escapeHtml(stInfo.label)}</span><br>
                <select onchange="cambiarEstadoSiniestro('${s.id}', this.value)" style="font-size:0.74rem; padding:0.24rem 0.4rem; border:1px solid #cbd5e1; border-radius:5px;">
                    ${optionsHtml}
                </select>
            </td>
            <td>
                <div class="actions-cell">
                    <button class="btn-primary btn-xs" onclick="verHistorialSiniestro('${s.id}')" title="Ver historial completo del siniestro">
                        <i class="fa-solid fa-eye"></i>
                    </button>
                    <button class="btn-outline-dark btn-xs" onclick="openSiniestroModal('${s.id}')" title="Editar">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn-outline btn-xs" onclick="eliminarSiniestro('${s.id}')" title="Eliminar" style="color:#ef4444; border-color:#fecaca;">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ==========================================
// 10B. PERFIL DEL PAS Y MI CARPETA
// ==========================================
function getPasProfile() {
    return DB.getPasProfile();
}

function copyTextValue(text, btnEl) {
    const val = String(text || "").trim();
    if (!val) {
        alert("No hay ningún dato cargado para copiar.");
        return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).catch(() => {});
    }
    if (btnEl) {
        const prevHtml = btnEl.innerHTML;
        btnEl.innerHTML = `<i class="fa-solid fa-check"></i> Copiado`;
        setTimeout(() => {
            btnEl.innerHTML = prevHtml;
        }, 1400);
    }
}

function agregarFilaCbuPerfil() {
    draftCbusPerfil.push({ id: nextUid("CBU"), banco: "", cbu: "" });
    renderPerfilCbusList();
}

function eliminarFilaCbuPerfil(cbuId) {
    if (draftCbusPerfil.length <= 1) {
        draftCbusPerfil = [{ id: nextUid("CBU"), banco: "", cbu: "" }];
    } else {
        draftCbusPerfil = draftCbusPerfil.filter(c => c.id !== cbuId);
    }
    renderPerfilCbusList();
}

function syncDraftCbusFromInputs() {
    draftCbusPerfil = draftCbusPerfil.map(item => {
        const bancoEl = document.getElementById(`cbu-banco-${item.id}`);
        const cbuEl = document.getElementById(`cbu-numero-${item.id}`);
        return {
            ...item,
            banco: bancoEl ? bancoEl.value.trim() : item.banco,
            cbu: cbuEl ? cbuEl.value.trim() : item.cbu
        };
    });
}

function renderPerfilCbusList() {
    const box = document.getElementById("pas-cbu-list");
    if (!box) return;
    if (!Array.isArray(draftCbusPerfil) || draftCbusPerfil.length === 0) {
        draftCbusPerfil = [{ id: nextUid("CBU"), banco: "", cbu: "" }];
    }

    box.innerHTML = draftCbusPerfil.map((item, idx) => `
        <div class="copy-row-box" style="flex-wrap:wrap;">
            <div style="display:flex; gap:0.45rem; flex:1; min-width:220px; flex-wrap:wrap;">
                <input type="text" id="cbu-banco-${item.id}" value="${escapeAttr(item.banco || "")}" placeholder="Banco / Alias (Ej: Banco Nación)" style="max-width:190px; padding:0.38rem 0.55rem; border:1px solid #cbd5e1; border-radius:6px; font-size:0.8rem;">
                <input type="text" id="cbu-numero-${item.id}" value="${escapeAttr(item.cbu || "")}" placeholder="CBU de 22 dígitos" style="flex:1; min-width:200px; padding:0.38rem 0.55rem; border:1px solid #cbd5e1; border-radius:6px; font-size:0.8rem;">
            </div>
            <div class="actions-cell">
                <button type="button" class="btn-outline-dark btn-xs" onclick="copyTextValue(document.getElementById('cbu-numero-${item.id}')?.value || '', this)">
                    <i class="fa-regular fa-copy"></i> Copiar CBU ${idx + 1}
                </button>
                ${draftCbusPerfil.length > 1 ? `<button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarFilaCbuPerfil('${item.id}')">
                    <i class="fa-solid fa-trash"></i>
                </button>` : ""}
            </div>
        </div>
    `).join("");
}

function renderPerfilView() {
    const profile = DB.getPasProfile();
    draftCbusPerfil = profile.cbus.map(c => ({ ...c }));

    const dispMat = document.getElementById("display-pas-matricula");
    const dispMail = document.getElementById("display-pas-mail");
    if (dispMat) dispMat.textContent = profile.matricula || "Sin cargar";
    if (dispMail) dispMail.textContent = profile.mail || "Sin cargar";

    const inpMat = document.getElementById("pas-matricula-input");
    const inpMail = document.getElementById("pas-mail-input");
    if (inpMat) inpMat.value = profile.matricula || "";
    if (inpMail) inpMail.value = profile.mail || "";

    renderPerfilCbusList();
    renderMiCarpetaList();
}

const formPasPerfilEl = document.getElementById("form-pas-perfil");
if (formPasPerfilEl) {
    formPasPerfilEl.addEventListener("submit", (e) => {
        e.preventDefault();
        syncDraftCbusFromInputs();
        const current = DB.getPasProfile();
        const updated = {
            ...current,
            matricula: document.getElementById("pas-matricula-input")?.value.trim() || "",
            mail: document.getElementById("pas-mail-input")?.value.trim() || "",
            cbus: draftCbusPerfil.length > 0 ? draftCbusPerfil : [{ id: nextUid("CBU"), banco: "", cbu: "" }]
        };
        DB.savePasProfile(updated);
        renderPerfilView();
        alert("Datos del perfil del PAS guardados.");
    });
}

function subirArchivoMiCarpeta() {
    const etqInp = document.getElementById("mi-carpeta-etiqueta");
    const fileInp = document.getElementById("mi-carpeta-file");
    if (!fileInp || !fileInp.files.length) {
        alert("Seleccioná un archivo (foto o PDF) para subir a Mi carpeta.");
        return;
    }

    const file = fileInp.files[0];
    const etiqueta = etqInp?.value.trim() || file.name;
    const maxBytes = 2.5 * 1024 * 1024;
    const todayStr = new Date().toISOString().slice(0, 10);
    const sizeLabel = file.size < 1024 * 1024
        ? `${Math.max(1, Math.round(file.size / 1024))} KB`
        : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

    const profile = DB.getPasProfile();

    if (file.size <= maxBytes) {
        const reader = new FileReader();
        reader.onload = function (evt) {
            profile.carpeta.unshift({
                id: nextUid("CARP"),
                etiqueta,
                nombre: file.name,
                tipo: file.type || "archivo",
                tamano: sizeLabel,
                fecha: todayStr,
                dataUrl: evt.target.result
            });
            DB.savePasProfile(profile);
            if (etqInp) etqInp.value = "";
            fileInp.value = "";
            renderMiCarpetaList();
        };
        reader.readAsDataURL(file);
    } else {
        profile.carpeta.unshift({
            id: nextUid("CARP"),
            etiqueta,
            nombre: file.name,
            tipo: file.type || "archivo",
            tamano: `${sizeLabel} (referencia)`,
            fecha: todayStr,
            dataUrl: ""
        });
        DB.savePasProfile(profile);
        if (etqInp) etqInp.value = "";
        fileInp.value = "";
        alert("El archivo supera 2.5 MB; se guardó la referencia en Mi carpeta.");
        renderMiCarpetaList();
    }
}

function eliminarArchivoMiCarpeta(fileId) {
    const profile = DB.getPasProfile();
    profile.carpeta = profile.carpeta.filter(item => item.id !== fileId);
    DB.savePasProfile(profile);
    renderMiCarpetaList();
}

function renderMiCarpetaList() {
    const box = document.getElementById("mi-carpeta-list");
    if (!box) return;
    const profile = DB.getPasProfile();
    const list = Array.isArray(profile.carpeta) ? profile.carpeta : [];

    if (list.length === 0) {
        box.innerHTML = `<p class="muted-text">Aún no subiste documentos a Mi carpeta.</p>`;
        return;
    }

    box.innerHTML = list.map(item => {
        const isImg = String(item.tipo || "").startsWith("image/") && item.dataUrl;
        return `
            <div class="material-item">
                <div style="display:flex; align-items:center; gap:0.55rem;">
                    ${isImg ? `<img src="${item.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file-pdf" style="font-size:1.1rem; color:#dc2626;"></i>`}
                    <div>
                        <strong>${escapeHtml(item.etiqueta)}</strong>
                        <div class="muted-text" style="font-size:0.72rem;">${escapeHtml(item.nombre)} • ${formatDate(item.fecha)} ${item.tamano ? `• ${escapeHtml(item.tamano)}` : ""}</div>
                    </div>
                </div>
                <div class="actions-cell">
                    ${item.dataUrl ? `
                        <button type="button" class="btn-outline-dark btn-xs" onclick="openFilePreview('${escapeAttr(item.etiqueta)}', '${escapeAttr(item.dataUrl)}', '${escapeAttr(item.tipo || "")}', '${escapeAttr(item.nombre)}')">
                            <i class="fa-solid fa-eye"></i> Ver
                        </button>
                        <a class="btn-primary btn-xs" style="text-decoration:none;" href="${item.dataUrl}" download="${escapeAttr(item.nombre)}">
                            <i class="fa-solid fa-download"></i> Descargar
                        </a>
                    ` : ""}
                    <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarArchivoMiCarpeta('${item.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

// ==========================================
// 11. ASISTENTE VIRTUAL POLI (CONOCE TODO EL PORTAL, PAPELITOS, 0800, CUIT, FACTURACIÓN, CLIENTES, AUTOS Y SINIESTROS)
// ==========================================
let poliGreetingInitialized = false;

function initPoliGreeting() {
    const box = document.getElementById("poli-chat-messages");
    if (!box || poliGreetingInitialized) return;
    poliGreetingInitialized = true;
    appendPoliMessage("¡Hola! Soy Poli. Conozco todo lo que hay en el portal: papelitos de compañías, 0800, CUITs, facturación/comisiones, datos de clientes y autos, recordatorios, pedidos y relatos/gestiones de siniestros.", "bot");
}

function togglePoliChat() {
    initPoliGreeting();
    const win = document.getElementById("poli-chat-window");
    if (!win) return;
    win.classList.toggle("hidden");
    if (!win.classList.contains("hidden")) {
        document.getElementById("poli-input")?.focus();
    }
}

function appendPoliMessage(text, sender = "bot") {
    const box = document.getElementById("poli-chat-messages");
    if (!box) return;
    const div = document.createElement("div");
    div.className = `poli-msg ${sender === "user" ? "poli-msg-user" : "poli-msg-bot"}`;
    div.innerHTML = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

function sendPoliQuick(topic) {
    initPoliGreeting();
    const win = document.getElementById("poli-chat-window");
    if (win && win.classList.contains("hidden")) {
        win.classList.remove("hidden");
    }
    if (topic === "resumen") {
        processPoliQuery("resumen general");
    } else if (topic === "siniestros") {
        processPoliQuery("siniestros activos");
    } else if (topic === "vencimientos") {
        processPoliQuery("polizas por vencer");
    }
}

function handlePoliSubmit(e) {
    e.preventDefault();
    const inp = document.getElementById("poli-input");
    const q = inp?.value.trim() || "";
    if (!q) return;
    inp.value = "";
    processPoliQuery(q);
}

function buildPoliAnswer(rawQuery) {
    const qNorm = normalizeSearchText(rawQuery);
    const clientes = DB.getClientes();
    const polizas = DB.getPolizas();
    const siniestros = DB.getSiniestros();
    const companias = DB.getCompanias();
    const metaMap = DB.getCompaniasMetaMap();
    const comisiones = DB.getComisiones();
    const homeNotes = DB.getHomeNotes();

    const stopWords = new Set(["el", "la", "los", "las", "un", "una", "de", "del", "en", "por", "para", "con", "que", "qué", "quien", "quién", "cual", "cuál", "toma", "tienen", "tiene", "hay", "tuvo", "siniestro", "poliza", "póliza", "seguro", "seguros", "compania", "compañía", "datos", "info", "sobre", "mi", "mis", "deje", "dejé", "notita", "papelito", "diciendo", "dice"]);
    const tokens = qNorm
        .replace(/[^a-z0-9\s]+/g, " ")
        .split(/\s+/)
        .filter(t => t.length >= 2 && !stopWords.has(t));

    // 1. Coincidencia directa en papelitos (notasRankeadas) de compañías
    const stickyMatches = [];
    companias.forEach(comp => {
        const meta = metaMap[comp] || {};
        (meta.notasRankeadas || []).forEach(n => {
            const nNorm = normalizeSearchText(n.texto);
            const hit = tokens.some(t => nNorm.includes(t)) || (qNorm.length >= 2 && nNorm.includes(qNorm));
            if (hit) {
                stickyMatches.push({ compania: comp, nota: n.texto });
            }
        });
    });

    if (stickyMatches.length > 0 && (qNorm.includes("nota") || qNorm.includes("papel") || qNorm.includes("uber") || qNorm.includes("toma") || tokens.length > 0)) {
        const listTxt = stickyMatches.map(m => `• <strong>${escapeHtml(m.compania)}</strong>: dejaste una notita que dice <em>"${escapeHtml(m.nota)}"</em>.`).join("<br>");
        if (tokens.some(t => ["uber", "grua", "grúa", "moto", "flota", "pauta", "pautas"].includes(t))) {
            return `Revisé los papelitos de las compañías:<br>${listTxt}`;
        }
    }

    // 2. Consulta de 0800 / teléfonos de compañías
    if (qNorm.includes("0800") || qNorm.includes("telefono") || qNorm.includes("teléfono") || qNorm.includes("grua") || qNorm.includes("grúa")) {
        const targetComps = companias.filter(c => qNorm.includes(normalizeSearchText(c)));
        const listComps = targetComps.length > 0 ? targetComps : companias;
        const lines = listComps.map(c => {
            const m = metaMap[c] || {};
            const partes = [];
            if (m.telAtencion) partes.push(`Atención: <strong>${escapeHtml(m.telAtencion)}</strong>`);
            if (m.telSiniestros) partes.push(`Siniestros: <strong>${escapeHtml(m.telSiniestros)}</strong>`);
            if (m.telGrua) partes.push(`Grúa: <strong>${escapeHtml(m.telGrua)}</strong>`);
            return partes.length > 0
                ? `• <strong>${escapeHtml(c)}</strong>: ${partes.join(" | ")}`
                : `• <strong>${escapeHtml(c)}</strong>: sin 0800 cargados aún.`;
        });
        return `Teléfonos 0800 registrados en Compañías:<br>${lines.join("<br>")}`;
    }

    // 3. Consulta de CUITs de compañías
    if (qNorm.includes("cuit")) {
        const lines = companias.map(c => {
            const cuit = metaMap[c]?.cuit;
            return `• <strong>${escapeHtml(c)}</strong>: ${cuit ? `CUIT <strong>${escapeHtml(cuit)}</strong>` : "sin CUIT cargado"}`;
        });
        return `CUITs de compañías en el portal:<br>${lines.join("<br>")}`;
    }

    // 4. Consulta de facturación / comisiones
    if (qNorm.includes("factur") || qNorm.includes("comision") || qNorm.includes("comisión") || qNorm.includes("enviada") || qNorm.includes("monto")) {
        const lines = [];
        Object.keys(comisiones).sort().forEach(comp => {
            const yrs = comisiones[comp] || {};
            Object.keys(yrs).sort().forEach(yr => {
                const months = yrs[yr] || {};
                for (let m = 0; m < 12; m++) {
                    const entry = months[m];
                    if (!entry) continue;
                    const hasVal = entry.enviada || entry.fechaEnvio || (entry.monto !== "" && entry.monto !== undefined && entry.monto !== null) || entry.nota;
                    if (!hasVal) continue;
                    lines.push(`• <strong>${escapeHtml(comp)}</strong> (${MESES_NOMBRE[m]} ${yr}): ${entry.enviada ? "Enviada" : "Pendiente"} • Monto: <strong>${escapeHtml(formatMoneyARS(entry.monto))}</strong>${entry.nota ? ` • <em>${escapeHtml(entry.nota)}</em>` : ""}`);
                }
            });
        });
        if (lines.length > 0) {
            return `Facturación y comisiones cargadas:<br>${lines.slice(-12).join("<br>")}`;
        }
        return `Todavía no hay registros de comisiones o montos facturados cargados en el portal.`;
    }

    // 5. Resumen general
    if (qNorm.includes("resumen")) {
        const vigentes = polizas.filter(p => getPolizaVigenciaStatus(p) === "VIGENTE").length;
        const sinActivos = siniestros.filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed)).length;
        const incompletos = clientes.filter(isClienteIncompleto).length;
        return `Resumen actual del portal:<br>• Clientes: <strong>${clientes.length}</strong> (${incompletos} con datos faltantes)<br>• Pólizas: <strong>${polizas.length}</strong> (${vigentes} vigentes)<br>• Siniestros activos: <strong>${sinActivos}</strong> (total: ${siniestros.length})<br>• Compañías: <strong>${companias.length}</strong>`;
    }

    // 6. Siniestros activos o búsqueda en relatos/gestiones de siniestros
    const sinMatches = siniestros.filter(s => {
        const gesTxt = Array.isArray(s.gestiones) ? s.gestiones.map(g => `${g.texto || ""} ${g.fechaHora || ""}`).join(" ") : "";
        const hay = normalizeSearchText(`${s.numero} ${s.polizaNumero} ${s.clienteNombre} ${s.clienteDni} ${s.compania} ${s.detalle} ${gesTxt} ${s.avisoTexto}`);
        return tokens.length > 0
            ? tokens.some(t => hay.includes(t))
            : hay.includes(qNorm);
    });

    if (qNorm.includes("siniestro") || sinMatches.length > 0) {
        if (qNorm.includes("activos") && tokens.filter(t => t !== "activos").length === 0) {
            const activos = siniestros.filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed));
            if (activos.length === 0) return "No hay siniestros activos en gestión en este momento.";
            return `Siniestros en gestión (${activos.length}):<br>` + activos.map(s =>
                `• <strong>Sin. #${escapeHtml(s.numero)}</strong> (${escapeHtml(s.clienteNombre)} • ${escapeHtml(s.compania)}): ${escapeHtml(s.detalle || "Sin relato")}`
            ).join("<br>");
        }
        if (sinMatches.length > 0) {
            return `Encontré en siniestros:<br>` + sinMatches.slice(0, 6).map(s => {
                const stLabel = SINIESTRO_ESTADOS[s.estado]?.label || s.estado;
                const gesStr = Array.isArray(s.gestiones) && s.gestiones.length > 0
                    ? ` | Gestiones: ${s.gestiones.map(g => `${g.texto} (${g.fechaHora})`).join(" / ")}`
                    : "";
                return `• <strong>Sin. #${escapeHtml(s.numero)}</strong> (${escapeHtml(s.clienteNombre)} • ${escapeHtml(s.compania)} • ${escapeHtml(stLabel)}): <em>"${escapeHtml(s.detalle || "Sin relato")}"</em>${escapeHtml(gesStr)}`;
            }).join("<br>");
        }
        if (qNorm.includes("siniestro")) {
            return "No encontré ningún siniestro que coincida con esa búsqueda.";
        }
    }

    // 7. Vencimientos
    if (qNorm.includes("vencer") || qNorm.includes("vencimiento") || qNorm.includes("renovar")) {
        const porVencer = polizas.filter(p => {
            if (getPolizaVigenciaStatus(p) !== "VIGENTE") return false;
            const d = getDaysUntilDate(p.finVigencia);
            return d !== null && d >= 0 && d <= 30;
        });
        if (porVencer.length === 0) return "No hay pólizas vigentes por vencer en los próximos 30 días.";
        return `Pólizas vigentes próximas a vencer:<br>` + porVencer.map(p =>
            `• <strong>#${escapeHtml(p.numero)}</strong> - ${escapeHtml(p.clienteNombre)} (${escapeHtml(p.compania)}) vence el <strong>${formatDate(p.finVigencia)}</strong>`
        ).join("<br>");
    }

    // 8. Búsqueda amplia en clientes y pólizas (DNI, nombre, tel, mail, domicilio, patente, auto, notas)
    const cliMatches = clientes.filter(c => {
        const hay = normalizeSearchText(`${c.nombre} ${c.dni} ${c.telefono} ${c.mail} ${c.domicilio} ${c.nota}`);
        return tokens.length > 0 ? tokens.every(t => hay.includes(t)) : hay.includes(qNorm);
    });

    const polMatches = polizas.filter(p => {
        const b = p.bien || {};
        const hay = normalizeSearchText(`${p.numero} ${p.compania} ${p.ramo} ${p.pago} ${p.nota} ${p.clienteNombre} ${p.clienteDni} ${p.clienteTelefono} ${p.clienteMail} ${p.clienteDomicilio} ${b.marca} ${b.modelo} ${b.anio} ${b.patente} ${b.motor} ${b.chasis} ${b.cobertura} ${b.domicilio} ${b.detalle}`);
        return tokens.length > 0 ? tokens.every(t => hay.includes(t)) : hay.includes(qNorm);
    });

    if (cliMatches.length > 0 || polMatches.length > 0) {
        const parts = [];
        cliMatches.slice(0, 4).forEach(c => {
            parts.push(`• <strong>Cliente: ${escapeHtml(c.nombre)}</strong> — DNI/CUIT: <strong>${escapeHtml(c.dni)}</strong> | Tel: ${escapeHtml(c.telefono || "-")} | Mail: ${escapeHtml(c.mail || "-")} | Domicilio: ${escapeHtml(c.domicilio || "-")}${c.nota ? ` | Nota: <em>${escapeHtml(c.nota)}</em>` : ""}`);
        });
        polMatches.slice(0, 5).forEach(p => {
            const b = p.bien || {};
            const bienDesc = b.tipoKey === "auto"
                ? `${b.marca || ""} ${b.modelo || ""} ${b.anio || ""} (Patente: ${b.patente || "S/D"}, Cob: ${b.cobertura || "-"})`.trim()
                : (b.domicilio || b.detalle || p.ramo || "");
            parts.push(`• <strong>Póliza #${escapeHtml(p.numero)}</strong> (${escapeHtml(p.compania)} • ${escapeHtml(getPolizaVigenciaStatus(p))}) — ${escapeHtml(p.clienteNombre)} | ${escapeHtml(bienDesc)} | Vto: <strong>${formatDate(p.finVigencia)}</strong>${p.nota ? ` | Nota: <em>${escapeHtml(p.nota)}</em>` : ""}`);
        });
        return `Esto encontré en clientes y pólizas:<br>${parts.join("<br>")}`;
    }

    // 9. Búsqueda en recordatorios y pedidos de inicio
    const noteMatches = [
        ...(homeNotes.recordatorios || []).filter(r => tokens.some(t => normalizeSearchText(r.texto).includes(t))),
        ...(homeNotes.pedidosCompanias || []).filter(p => tokens.some(t => normalizeSearchText(`${p.compania} ${p.detalle}`).includes(t)))
    ];
    if (noteMatches.length > 0) {
        return `Encontré en recordatorios / pedidos:<br>` + noteMatches.map(item =>
            `• ${item.compania ? `<strong>[${escapeHtml(item.compania)}]</strong> ` : ""}${escapeHtml(item.detalle || item.texto)} (${item.hecho ? "Finalizado" : "Pendiente"})`
        ).join("<br>");
    }

    // 10. Si quedó algún match parcial con sticky notes
    if (stickyMatches.length > 0) {
        return `Encontré en papelitos de compañías:<br>` + stickyMatches.map(m =>
            `• <strong>${escapeHtml(m.compania)}</strong>: <em>"${escapeHtml(m.nota)}"</em>`
        ).join("<br>");
    }

    return "No encontré coincidencias exactas para esa consulta. Probá preguntar por nombre o DNI del cliente, patente, número o relato de siniestro, 0800, CUIT, comisiones o lo que anotaste en los papelitos de una compañía.";
}

function processPoliQuery(queryText) {
    initPoliGreeting();
    appendPoliMessage(escapeHtml(queryText), "user");
    const reply = buildPoliAnswer(queryText);
    appendPoliMessage(reply, "bot");
}