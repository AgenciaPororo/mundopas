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

function toggleSidebarMobile() {
    const sb = document.getElementById("main-sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    if (!sb || !bd) return;
    sb.classList.toggle("open");
    bd.classList.toggle("open");
    bd.classList.toggle("hidden", !sb.classList.contains("open"));
}

function closeSidebarMobile() {
    const sb = document.getElementById("main-sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    if (!sb || !bd) return;
    sb.classList.remove("open");
    bd.classList.remove("open");
    bd.classList.add("hidden");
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
        linksInteres: [],
        notasRankeadas: [],
        materiales: []
    };
}

function defaultPasProfile() {
    return {
        matricula: "",
        mail: "",
        cbus: [{ id: nextUid("CBU"), banco: "", cbu: "" }],
        carpeta: []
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
    },
    getDismissedInicioNotices() {
        try {
            return JSON.parse(sessionStorage.getItem("mp_dismissed_inicio_notices")) || [];
        } catch {
            return [];
        }
    },
    saveDismissedInicioNotices(list) {
        sessionStorage.setItem("mp_dismissed_inicio_notices", JSON.stringify(list));
    }
};

// ==========================================
// 3. NAVEGACIÓN, COMPAÑÍAS Y MODALES
// ==========================================
let currentCompanyFilter = "TODAS";
let currentQuickFilter = "TODAS";
let currentSiniestroStatusFilter = "TODOS";
let selectedCompaniaView = null;

let expandedClienteHistorialIds = new Set();
let selectedPolizaIds = new Set();
let selectedClienteIds = new Set();

let tempPolizaAdjuntos = [];
let tempSiniestroDocs = [];
let tempSiniestroGestiones = [];
let draftCbusPerfil = [];
let draftExtraLinksCompania = [];
let draggedStickyNoteId = null;

let chartCompaniasInstance = null;
let chartRiesgosInstance = null;

function switchMainTab(tab) {
    document.querySelectorAll(".nav-tab").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    document.getElementById("view-inicio").classList.toggle("hidden", tab !== "inicio");
    document.getElementById("view-polizas").classList.toggle("hidden", tab !== "polizas");
    document.getElementById("view-clientes").classList.toggle("hidden", tab !== "clientes");
    document.getElementById("view-companias").classList.toggle("hidden", tab !== "companias");
    document.getElementById("view-comisiones").classList.toggle("hidden", tab !== "comisiones");
    document.getElementById("view-siniestros").classList.toggle("hidden", tab !== "siniestros");
    document.getElementById("view-perfil").classList.toggle("hidden", tab !== "perfil");

    closeSidebarMobile();

    if (tab === "inicio") {
        renderHomeNotes();
        renderInicioClosableNotices();
        renderInicioCharts();
    } else if (tab === "siniestros") {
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
    renderInicioClosableNotices();
    renderInicioCharts();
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
// 3A. EXPORTACIÓN A EXCEL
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
            "Asegurado": p.clienteNombre || "",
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
            "Asegurado": c.nombre || "",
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
    downloadWorkbookRows(rows, "Asegurados", "MundoPas_Asegurados");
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
// 3B. SISTEMA DE NOTIFICACIONES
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
                mensaje: `Póliza #${p.numero} de ${p.clienteNombre} (${p.compania}) en efectivo — Vence hoy.`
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

    const incompletos = DB.getClientes().filter(isClienteIncompleto);
    const navBadge = document.getElementById("clientes-incomplete-badge");
    if (navBadge) {
        if (incompletos.length > 0) {
            navBadge.textContent = incompletos.length;
            navBadge.classList.remove("hidden");
        } else {
            navBadge.classList.add("hidden");
        }
    }

    renderNotificationBell();
}

function dismissInicioNotice(noticeKey) {
    const dismissed = new Set(DB.getDismissedInicioNotices());
    dismissed.add(noticeKey);
    DB.saveDismissedInicioNotices(Array.from(dismissed));
    renderInicioClosableNotices();
}

function renderInicioClosableNotices() {
    const container = document.getElementById("inicio-closable-notices");
    if (!container) return;

    const dismissed = new Set(DB.getDismissedInicioNotices());
    const polizas = DB.getPolizas();
    const siniestros = DB.getSiniestros();
    const incompletos = DB.getClientes().filter(isClienteIncompleto);

    const cobranzas = polizas.filter(p => {
        if (getPolizaVigenciaStatus(p) !== "VIGENTE") return false;
        if (!normalizeSearchText(p.pago).includes("efectivo")) return false;
        if (p.avisoCobranzaActivo === false) return false;
        const days = getDaysUntilDate(getEffectiveCobranzaDate(p));
        return days !== null && days >= -2 && days <= 5;
    });

    const sinAvisos = siniestros.filter(s =>
        !(SINIESTRO_ESTADOS[s.estado]?.closed) && s.avisoTexto && !s.avisoResuelto
    );

    const renovaciones = polizas.filter(p => {
        if (p.estado === "ANULADA" || !p.noRenovacionAuto || !p.finVigencia) return false;
        const days = getDaysUntilDate(p.finVigencia);
        return days !== null && days <= 15 && days >= -5;
    });

    const cards = [];

    if (incompletos.length > 0 && !dismissed.has("incomplete_clients")) {
        cards.push(`
            <div class="closable-notice-card notice-info">
                <div>
                    <div class="closable-notice-title" style="color:#1d4ed8;">
                        <i class="fa-solid fa-user-pen"></i> Asegurados con datos faltantes (${incompletos.length})
                    </div>
                    <div class="closable-notice-items">
                        Hay asegurados a los que les falta domicilio, teléfono o correo electrónico. Podés cerrar este aviso y consultarlo en la campanita.
                    </div>
                </div>
                <div class="actions-cell">
                    <button type="button" class="btn-warning btn-xs" onclick="switchMainTab('clientes'); setClientIncompleteFilter(true);">
                        Revisar
                    </button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="dismissInicioNotice('incomplete_clients')" title="Cerrar aviso">
                        <i class="fa-solid fa-xmark"></i> Cerrar
                    </button>
                </div>
            </div>
        `);
    }

    if (cobranzas.length > 0 && !dismissed.has("cobranza_efectivo")) {
        cards.push(`
            <div class="closable-notice-card notice-cobranza">
                <div>
                    <div class="closable-notice-title" style="color:#047857;">
                        <i class="fa-solid fa-money-bill-transfer"></i> Avisos de Cobranza en Efectivo (${cobranzas.length})
                    </div>
                    <div class="closable-notice-items">
                        ${cobranzas.map(p => `• <strong>${escapeHtml(p.clienteNombre)}</strong> — Póliza #${escapeHtml(p.numero)} (${escapeHtml(p.compania)}) • Vto: ${formatDate(getEffectiveCobranzaDate(p))}`).join("<br>")}
                    </div>
                </div>
                <div class="actions-cell">
                    <button type="button" class="btn-secondary btn-xs" onclick="goToCobranzaEfectivo()">Ver en Pólizas</button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="dismissInicioNotice('cobranza_efectivo')" title="Cerrar aviso">
                        <i class="fa-solid fa-xmark"></i> Cerrar
                    </button>
                </div>
            </div>
        `);
    }

    if (sinAvisos.length > 0 && !dismissed.has("siniestros_avisos")) {
        cards.push(`
            <div class="closable-notice-card notice-siniestro">
                <div>
                    <div class="closable-notice-title" style="color:#b91c1c;">
                        <i class="fa-solid fa-clipboard-list"></i> Recordatorios de Siniestros (${sinAvisos.length})
                    </div>
                    <div class="closable-notice-items">
                        ${sinAvisos.map(s => `• <strong>Sin. #${escapeHtml(s.numero)}</strong> (${escapeHtml(s.clienteNombre)}): ${escapeHtml(s.avisoTexto)}`).join("<br>")}
                    </div>
                </div>
                <div class="actions-cell">
                    <button type="button" class="btn-danger btn-xs" onclick="switchMainTab('siniestros')">Ir a Siniestros</button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="dismissInicioNotice('siniestros_avisos')" title="Cerrar aviso">
                        <i class="fa-solid fa-xmark"></i> Cerrar
                    </button>
                </div>
            </div>
        `);
    }

    if (renovaciones.length > 0 && !dismissed.has("renovaciones_15d")) {
        cards.push(`
            <div class="closable-notice-card">
                <div>
                    <div class="closable-notice-title" style="color:#b45309;">
                        <i class="fa-solid fa-bell"></i> Renovaciones próximas (15 días - No automáticas: ${renovaciones.length})
                    </div>
                    <div class="closable-notice-items">
                        ${renovaciones.map(p => `• <strong>${escapeHtml(p.clienteNombre)}</strong> — Póliza #${escapeHtml(p.numero)} (${escapeHtml(p.compania)}) vence el ${formatDate(p.finVigencia)}`).join("<br>")}
                    </div>
                </div>
                <div class="actions-cell">
                    <button type="button" class="btn-primary btn-xs" onclick="switchMainTab('polizas')">Ver Pólizas</button>
                    <button type="button" class="btn-outline-dark btn-xs" onclick="dismissInicioNotice('renovaciones_15d')" title="Cerrar aviso">
                        <i class="fa-solid fa-xmark"></i> Cerrar
                    </button>
                </div>
            </div>
        `);
    }

    container.innerHTML = cards.join("");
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

// ==========================================
// 3B-2. GRÁFICOS DE TORTA EN INICIO
// ==========================================
function renderInicioCharts() {
    const polizas = DB.getPolizas();
    const companias = DB.getCompanias();

    const totalBadge = document.getElementById("chart-total-polizas-badge");
    if (totalBadge) totalBadge.textContent = `${polizas.length} póliza(s)`;

    const compCountsMap = new Map();
    companias.forEach(c => compCountsMap.set(c, 0));
    polizas.forEach(p => {
        const comp = p.compania || "Sin compañía";
        compCountsMap.set(comp, (compCountsMap.get(comp) || 0) + 1);
    });

    const compEntries = Array.from(compCountsMap.entries());
    const hasCompData = compEntries.some(([, cnt]) => cnt > 0);
    const compLabels = hasCompData
        ? compEntries.filter(([, cnt]) => cnt > 0).map(([lbl]) => lbl)
        : ["Sin pólizas"];
    const compValues = hasCompData
        ? compEntries.filter(([, cnt]) => cnt > 0).map(([, cnt]) => cnt)
        : [1];

    const riesgoCountsMap = new Map();
    polizas.forEach(p => {
        const riesgo = (p.ramo || (p.bien && p.bien.tipo) || "Sin especificar").trim();
        riesgoCountsMap.set(riesgo, (riesgoCountsMap.get(riesgo) || 0) + 1);
    });

    const sortedRiesgos = Array.from(riesgoCountsMap.entries()).sort((a, b) => b[1] - a[1]);
    const riesgoLabels = sortedRiesgos.length > 0 ? sortedRiesgos.map(r => r[0]) : ["Sin pólizas"];
    const riesgoValues = sortedRiesgos.length > 0 ? sortedRiesgos.map(r => r[1]) : [1];

    const palette = ["#0f4c81", "#10b981", "#f59e0b", "#6366f1", "#ec4899", "#06b6d4", "#84cc16", "#f97316"];

    const compSummaryEl = document.getElementById("chart-companias-summary");
    if (compSummaryEl) {
        compSummaryEl.innerHTML = compEntries.map(([lbl, cnt]) =>
            `<span class="chart-pill">${escapeHtml(lbl)}: <strong>${cnt}</strong></span>`
        ).join("");
    }

    const riesgoSummaryEl = document.getElementById("chart-riesgos-summary");
    if (riesgoSummaryEl) {
        riesgoSummaryEl.innerHTML = sortedRiesgos.length > 0
            ? sortedRiesgos.map(([lbl, cnt]) =>
                `<span class="chart-pill">${escapeHtml(lbl)}: <strong>${cnt}</strong></span>`
            ).join("")
            : `<span class="muted-text">Cargá pólizas para ver la distribución por riesgo.</span>`;
    }

    if (typeof Chart === "undefined") return;

    const ctxComp = document.getElementById("chart-polizas-companias");
    if (ctxComp) {
        if (chartCompaniasInstance) chartCompaniasInstance.destroy();
        chartCompaniasInstance = new Chart(ctxComp, {
            type: "pie",
            data: {
                labels: compLabels,
                datasets: [{
                    label: "Cantidad de pólizas",
                    data: compValues,
                    backgroundColor: hasCompData
                        ? compLabels.map((_, i) => palette[i % palette.length])
                        : ["#e2e8f0"]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "right",
                        labels: { boxWidth: 12, font: { size: 11 } }
                    }
                }
            }
        });
    }

    const ctxRiesgo = document.getElementById("chart-riesgos-polizas");
    if (ctxRiesgo) {
        if (chartRiesgosInstance) chartRiesgosInstance.destroy();
        chartRiesgosInstance = new Chart(ctxRiesgo, {
            type: "pie",
            data: {
                labels: riesgoLabels,
                datasets: [{
                    label: "Pólizas por riesgo",
                    data: riesgoValues,
                    backgroundColor: sortedRiesgos.length > 0
                        ? riesgoLabels.map((_, i) => palette[i % palette.length])
                        : ["#e2e8f0"]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "right",
                        labels: { boxWidth: 12, font: { size: 11 } }
                    }
                }
            }
        });
    }
}

function renderCompanyFiltersAndSelects() {
    const companias = DB.getCompanias();
    if (currentCompanyFilter !== "TODAS" && !companias.includes(currentCompanyFilter)) {
        currentCompanyFilter = "TODAS";
    }

    const filterSelect = document.getElementById("filter-pol-compania");
    if (filterSelect) {
        filterSelect.innerHTML = `<option value="TODAS">Todas</option>`;
        companias.forEach(comp => {
            const opt = document.createElement("option");
            opt.value = comp;
            opt.textContent = comp;
            if (currentCompanyFilter === comp) opt.selected = true;
            filterSelect.appendChild(opt);
        });
    }

    const ramoSelect = document.getElementById("filter-pol-ramo");
    if (ramoSelect) {
        const prevRamo = ramoSelect.value || "TODOS";
        const polizasRamos = DB.getPolizas().map(p => (p.ramo || (p.bien && p.bien.tipo) || "").trim()).filter(Boolean);
        const allRamos = Array.from(new Set([...RAMOS_LISTA, ...polizasRamos])).sort((a, b) => a.localeCompare(b, "es"));
        ramoSelect.innerHTML = `<option value="TODOS">Todos</option>`;
        allRamos.forEach(r => {
            const opt = document.createElement("option");
            opt.value = r;
            opt.textContent = r;
            if (r === prevRamo) opt.selected = true;
            ramoSelect.appendChild(opt);
        });
    }

    fillCompanySelect("pol-compania", companias);
    fillCompanySelect("masiva-compania", companias);
    populateSiniestroCompanyFilter();
    populateComisionesSelectors();
}

function onSelectFilterCompania() {
    const sel = document.getElementById("filter-pol-compania");
    currentCompanyFilter = sel ? sel.value : "TODAS";
    renderPolizas();
}

function selectCompanyFilter(company) {
    currentCompanyFilter = company;
    const sel = document.getElementById("filter-pol-compania");
    if (sel) sel.value = company;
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
// 3C. COMPAÑÍAS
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
    renderInicioCharts();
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
    renderInicioCharts();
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
                <button type="button" class="btn-outline-dark btn-xs" onclick="selectCompanyFilter('${escapeAttr(activeComp)}'); switchMainTab('polizas');">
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

        <div class="comp-section-block" style="margin-top:0.4rem; padding-top:0.6rem;">
            <h4><i class="fa-solid fa-phone-volume"></i> Teléfonos 0800 de la Compañía</h4>
            <div class="form-grid" style="grid-template-columns: repeat(3, 1fr);">
                <div class="input-group">
                    <label>0800 Atención al Asegurado</label>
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

        <div class="comp-section-block">
            <h4><i class="fa-solid fa-link"></i> Accesos y Referencias Guardadas</h4>
            <div>${savedLinksHtml}</div>
        </div>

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
// 3D. COMISIONES MENSUALES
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
// 4. GESTIÓN DE ASEGURADOS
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
    if (el) el.textContent = `${selectedClienteIds.size} asegurado(s) seleccionado(s)`;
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
        alert("No hay asegurados con datos faltantes.");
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
        alert("Seleccione al menos un asegurado para eliminar.");
        return;
    }
    const count = selectedClienteIds.size;
    if (!confirm(`¿Seguro que desea eliminar ${count} asegurado(s) seleccionado(s)? También se eliminarán sus pólizas asociadas.`)) {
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
    syncSystemNotifications();
    renderInicioClosableNotices();
    renderInicioCharts();
}

function renderClientesPage() {
    const tbody = document.getElementById("clientes-page-tbody");
    if (!tbody) return;
    const clientes = getFilteredClientesPage();

    tbody.innerHTML = "";
    if (clientes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 1.5rem; color:#6b7280;">No hay asegurados para mostrar con este filtro.</td></tr>`;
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
                    <button class="btn-primary btn-xs" onclick="openClienteModal('${c.id}')" title="Editar asegurado">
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
            document.getElementById("modal-cliente-title").innerHTML = `<i class="fa-solid fa-user-pen"></i> Editar Asegurado`;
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
        document.getElementById("modal-cliente-title").innerHTML = `<i class="fa-solid fa-user-plus"></i> Nuevo Asegurado`;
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
    syncSystemNotifications();
    renderInicioClosableNotices();
});

// ==========================================
// 5. GESTIÓN DE PÓLIZAS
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
            hint.textContent = "Escriba el nombre o DNI/CUIT del asegurado para mostrar coincidencias.";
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
            hint.textContent = "Escriba el nombre o DNI/CUIT del asegurado para mostrar coincidencias.";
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
            hint.textContent = "No se encontraron asegurados con ese nombre o DNI.";
            hint.classList.remove("hidden");
        } else {
            hint.textContent = "Haga clic sobre el asegurado en la lista para seleccionarlo.";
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
        alert("Escriba el nombre o DNI del asegurado y selecciónelo en la lista desplegable.");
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
    renderInicioClosableNotices();
    renderInicioCharts();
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
    document.getElementById("anular-pol-resumen").innerHTML = `Póliza <strong>#${escapeHtml(p.numero)}</strong> del asegurado <strong>${escapeHtml(p.clienteNombre)}</strong> (${escapeHtml(p.compania)}).`;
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
    renderInicioClosableNotices();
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
    renderInicioClosableNotices();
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
    renderInicioClosableNotices();
    renderInicioCharts();
}

// ==========================================
// 6. CARGA MASIVA UNIVERSAL DESDE EXCEL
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
    const clientKeys = ["ASEGURADO", "CLIENTE", "DENOMINACION", "TOMADOR", "NOMBRE", "NOMBRE Y APELLIDO", "APELLIDO", "RAZON SOCIAL", "DNI", "CUIT"];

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
                alert("No se encontró una fila de encabezados con datos de asegurados o pólizas en el archivo.");
                return;
            }

            const headers = (rows[headerIdx] || []).map(normalizeHeader);

            const idxNombreAp = getColumnIndex(headers, ["NOMBRE Y APELLIDO", "APELLIDO Y NOMBRE", "DENOMINACION", "RAZON SOCIAL", "ASEGURADO", "TOMADOR"]);
            const idxApellidoCol = getColumnIndex(headers, ["APELLIDO", "APELLIDOS"]);
            const idxNombreSoloCol = getColumnIndex(headers, ["NOMBRE", "NOMBRES", "PRIMER NOMBRE"]);
            const idxClienteCol = getColumnIndex(headers, ["ASEGURADO", "CLIENTE", "NOMBRE ASEGURADO"]);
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

                if (!nombreCli && dniCli) nombreCli = `ASEGURADO ${dniCli.toUpperCase()}`;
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
                        nombre: nombreCli || `ASEGURADO ${dniCli}`,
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

            DB.saveDismissedInicioNotices([]);
            e.target.reset();
            closeModal("modal-masiva");
            initApp();

            const incompletosCount = clientesActuales.filter(isClienteIncompleto).length;
            let msg = `Importación finalizada:\n• ${clientesNuevos} asegurado(s) nuevo(s) procesado(s).\n• ${polizasNuevas} póliza(s) nueva(s) cargada(s).`;
            if (incompletosCount > 0) {
                msg += `\n\nATENCIÓN: Hay ${incompletosCount} asegurado(s) con datos faltantes (domicilio, teléfono o mail). Podés verlo en Inicio o en la campanita de notificaciones.`;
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
// 7. RENDERIZADO, BUSCADOR, KPIs, DISTRIBUCIÓN Y FILTROS DE PÓLIZAS
// ==========================================
document.getElementById("search-input").addEventListener("input", () => {
    const inp = document.getElementById("search-input");
    const clr = document.getElementById("btn-clear-search");
    if (clr && inp) clr.classList.toggle("hidden", !inp.value.trim());
    renderPolizas();
});

function clearPolizasSearch() {
    const inp = document.getElementById("search-input");
    const clr = document.getElementById("btn-clear-search");
    if (inp) inp.value = "";
    if (clr) clr.classList.add("hidden");
    renderPolizas();
}

function limpiarTodosFiltrosPolizas() {
    currentCompanyFilter = "TODAS";
    currentQuickFilter = "TODAS";

    const selComp = document.getElementById("filter-pol-compania");
    const selRamo = document.getElementById("filter-pol-ramo");
    const selEstado = document.getElementById("filter-pol-estado");
    const chkEf = document.getElementById("filter-pol-efectivo");
    const inpSearch = document.getElementById("search-input");
    const clrSearch = document.getElementById("btn-clear-search");
    const selSort = document.getElementById("sort-polizas");

    if (selComp) selComp.value = "TODAS";
    if (selRamo) selRamo.value = "TODOS";
    if (selEstado) selEstado.value = "TODOS";
    if (chkEf) chkEf.checked = false;
    if (inpSearch) inpSearch.value = "";
    if (clrSearch) clrSearch.classList.add("hidden");
    if (selSort) selSort.value = "DEFAULT";

    document.querySelectorAll("#view-polizas .quick-filters .chip-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.quick === "TODAS");
    });

    renderPolizas();
}

function applyEstadoQuickFilter(estadoVal) {
    const selEstado = document.getElementById("filter-pol-estado");
    if (selEstado) selEstado.value = estadoVal;
    currentQuickFilter = "TODAS";
    document.querySelectorAll("#view-polizas .quick-filters .chip-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.quick === "TODAS");
    });
    renderPolizas();
}

function applyQuickFilterFromPanel(quickKey) {
    if (quickKey === "EFECTIVO") {
        const chkEf = document.getElementById("filter-pol-efectivo");
        if (chkEf) chkEf.checked = true;
        renderPolizas();
        return;
    }
    currentQuickFilter = quickKey;
    document.querySelectorAll("#view-polizas .quick-filters .chip-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.quick === quickKey);
    });
    renderPolizas();
}

function setQuickFilter(filterKey, btnEl) {
    currentQuickFilter = filterKey;
    document.querySelectorAll("#view-polizas .quick-filters .chip-btn").forEach(b => b.classList.remove("active"));
    if (btnEl) btnEl.classList.add("active");
    renderPolizas();
}

function goToCobranzaEfectivo() {
    switchMainTab("polizas");
    const chkEf = document.getElementById("filter-pol-efectivo");
    if (chkEf) chkEf.checked = true;
    renderPolizas();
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
    if (getPolizaVigenciaStatus(p) !== "VIGENTE") return false;
    if (!normalizeSearchText(p.pago).includes("efectivo")) return false;
    const targetDate = getEffectiveCobranzaDate(p);
    if (!targetDate) return false;
    return getDaysUntilDate(targetDate) === 0;
}

function renderPolizasSummaryAndDistribution(allPolizas) {
    const carteraPill = document.getElementById("polizas-cartera-pill");
    if (carteraPill) carteraPill.textContent = `${allPolizas.length} en cartera`;

    let vigentes = 0;
    let proximas = 0;
    let efectivo = 0;
    let cobranzasHoy = 0;
    let anuladas = 0;
    let vencidas = 0;

    allPolizas.forEach(p => {
        const st = getPolizaVigenciaStatus(p);
        if (st === "VIGENTE") vigentes++;
        if (st === "ANULADA") anuladas++;
        if (st === "VENCIDA") vencidas++;

        if (st === "VIGENTE") {
            const days = getDaysUntilDate(p.finVigencia);
            if (days !== null && days >= 0 && days <= 30) proximas++;
            if (normalizeSearchText(p.pago).includes("efectivo")) efectivo++;
            if (isCobranzaVenceHoy(p)) cobranzasHoy++;
        }
    });

    const setEl = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val);
    };
    const setArrowEl = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = `${val} ›`;
    };

    setEl("kpi-vigentes-count", vigentes);
    const subEl = document.getElementById("kpi-vigentes-sub");
    if (subEl) subEl.textContent = `${vigentes} activa(s) de ${allPolizas.length} registrada(s)`;

    setArrowEl("kpi-proximas-count", proximas);
    setArrowEl("kpi-efectivo-count", efectivo);
    setArrowEl("kpi-cobranzas-hoy-count", cobranzasHoy);
    setArrowEl("kpi-anuladas-count", anuladas);
    setArrowEl("kpi-vencidas-count", vencidas);

    const distList = document.getElementById("distribucion-companias-list");
    const distLabel = document.getElementById("distribucion-total-label");
    if (!distList) return;

    const comps = DB.getCompanias();
    const countsByComp = new Map();
    comps.forEach(c => countsByComp.set(c, 0));
    allPolizas.forEach(p => {
        const c = p.compania || "Sin compañía";
        countsByComp.set(c, (countsByComp.get(c) || 0) + 1);
    });

    const total = allPolizas.length;
    if (distLabel) distLabel.textContent = `${total} total`;

    distList.innerHTML = Array.from(countsByComp.entries()).map(([comp, cnt]) => {
        const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
        return `
            <div class="distribucion-item" onclick="selectCompanyFilter('${escapeAttr(comp)}')" style="cursor:pointer;" title="Filtrar por ${escapeAttr(comp)}">
                <span class="distribucion-name">${escapeHtml(comp)}</span>
                <div class="distribucion-track">
                    <div class="distribucion-fill" style="width:${pct}%;"></div>
                </div>
                <span class="distribucion-count">${cnt}</span>
            </div>
        `;
    }).join("");
}

function getFilteredAndSortedPolizas() {
    const searchTerm = normalizeSearchText(document.getElementById("search-input").value);
    const compFilter = document.getElementById("filter-pol-compania")?.value || currentCompanyFilter || "TODAS";
    const ramoFilter = document.getElementById("filter-pol-ramo")?.value || "TODOS";
    const estadoFilter = document.getElementById("filter-pol-estado")?.value || "TODOS";
    const soloEfectivo = !!document.getElementById("filter-pol-efectivo")?.checked;
    const sortMode = document.getElementById("sort-polizas").value;
    const polizas = DB.getPolizas();

    const filtradas = polizas.filter(p => {
        const matchCompania = compFilter === "TODAS" || p.compania === compFilter;
        const ramoRaw = (p.ramo || (p.bien && p.bien.tipo) || "").trim();
        const matchRamo = ramoFilter === "TODOS" || normalizeSearchText(ramoRaw) === normalizeSearchText(ramoFilter);

        const vigStatus = getPolizaVigenciaStatus(p);
        const matchEstado = estadoFilter === "TODOS" || vigStatus === estadoFilter;

        const isEfectivo = normalizeSearchText(p.pago).includes("efectivo");
        const matchEfectivo = !soloEfectivo || isEfectivo;

        const patente = p.bien && p.bien.patente ? normalizeSearchText(p.bien.patente) : "";
        const notaPol = normalizeSearchText(p.nota);
        const notaCli = normalizeSearchText(p.clienteNota);
        const notaCob = normalizeSearchText(p.notaCobranza);

        const matchTexto =
            !searchTerm ||
            normalizeSearchText(p.numero).includes(searchTerm) ||
            normalizeSearchText(p.clienteDni).includes(searchTerm) ||
            normalizeSearchText(p.clienteNombre).includes(searchTerm) ||
            normalizeSearchText(p.compania).includes(searchTerm) ||
            patente.includes(searchTerm) ||
            normalizeSearchText(ramoRaw).includes(searchTerm) ||
            notaPol.includes(searchTerm) ||
            notaCli.includes(searchTerm) ||
            notaCob.includes(searchTerm);

        if (!matchCompania || !matchRamo || !matchEstado || !matchEfectivo || !matchTexto) return false;

        if (currentQuickFilter === "PROXIMAS") {
            if (vigStatus !== "VIGENTE") return false;
            const days = getDaysUntilDate(p.finVigencia);
            return days !== null && days >= 0 && days <= 30;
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
    const allPolizas = DB.getPolizas();
    renderPolizasSummaryAndDistribution(allPolizas);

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
            ? ` <i class="fa-solid fa-circle-exclamation" style="color:#f59e0b; cursor:pointer;" title="Asegurado con datos faltantes (clic para editar)" onclick="openClienteModal('${cliObj.id}')"></i>`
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
                pagoExtraHtml = `<div class="cobranza-today-tag"><i class="fa-solid fa-bell"></i> Vence hoy</div>`;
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
            estadoAvisoHtml = `<span class="badge badge-auto">Vigente</span>`;
        }

        const checked = selectedPolizaIds.has(p.id) ? "checked" : "";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="col-check">
                <input type="checkbox" ${checked} onchange="togglePolizaSelection('${p.id}', this.checked)">
            </td>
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
            <td><span class="badge ${badgeClass}">${escapeHtml(p.compania)}</span></td>
            <td>
                <span class="${finClass}" title="Fecha de fin de vigencia"><i class="fa-regular fa-calendar-xmark"></i> ${formatDate(p.finVigencia)}</span><br>
                <small class="muted-text">Inicio: ${formatDate(p.inicioVigencia)}</small>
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
// 7B. RECORDATORIOS Y PEDIDOS A COMPAÑÍAS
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
                    <small class="muted-text">(${escapeHtml(p.fecha || "")})</small>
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
// 8. DETALLE Y ELIMINACIÓN DE PÓLIZAS
// ==========================================
function verDetalle(id) {
    const p = DB.getPolizas().find(item => item.id === id);
    if (!p) return;

    const b = p.bien || {};
    let bienHtml = "";
    if (b.tipoKey === "auto") {
        bienHtml = `
            <p><strong>Ramo:</strong> ${escapeHtml(p.ramo || b.tipo || "Automotor")}</p>
            <p><strong>Vehículo:</strong> ${escapeHtml(b.marca || "-")} ${escapeHtml(b.modelo || "")} ${escapeHtml(b.anio || "")}</p>
            <p><strong>Patente:</strong> ${escapeHtml(b.patente || "-")}</p>
            <p><strong>Motor:</strong> ${escapeHtml(b.motor || "-")} | <strong>Chasis:</strong> ${escapeHtml(b.chasis || "-")}</p>
            <p><strong>Cobertura:</strong> ${escapeHtml(b.cobertura || "-")}</p>
        `;
    } else if (b.tipoKey === "casa") {
        bienHtml = `
            <p><strong>Ramo:</strong> ${escapeHtml(p.ramo || b.tipo || "Combinado familiar")}</p>
            <p><strong>Rubro / Uso:</strong> ${escapeHtml(b.rubro || "-")}</p>
            <p><strong>Domicilio:</strong> ${escapeHtml(b.domicilio || "-")}</p>
        `;
    } else {
        bienHtml = `
            <p><strong>Ramo:</strong> ${escapeHtml(p.ramo || b.tipo || "-")}</p>
            <p><strong>Detalle:</strong> ${escapeHtml(b.detalle || "-")}</p>
        `;
    }

    const adjuntos = Array.isArray(p.adjuntos) ? p.adjuntos : [];
    const adjHtml = adjuntos.length > 0
        ? adjuntos.map(a => `
            <div class="attachment-row">
                <span><i class="fa-solid fa-paperclip"></i> <strong>${escapeHtml(a.nombre)}</strong> <small class="muted-text">(${escapeHtml(a.tamano || "")})</small></span>
                <div class="actions-cell">
                    ${a.dataUrl ? `
                        <button type="button" class="btn-outline-dark btn-xs" onclick="openFilePreview('${escapeAttr(a.nombre)}', '${escapeAttr(a.dataUrl)}', '${escapeAttr(a.tipo || "")}', '${escapeAttr(a.nombre)}')">
                            <i class="fa-solid fa-eye"></i> Ver
                        </button>
                        <a class="btn-primary btn-xs" style="text-decoration:none;" href="${a.dataUrl}" download="${escapeAttr(a.nombre)}">
                            <i class="fa-solid fa-download"></i> Bajar
                        </a>
                    ` : ""}
                </div>
            </div>
        `).join("")
        : `<p class="muted-text">Sin adjuntos cargados en esta póliza.</p>`;

    const hilo = getPolizaHilo(p.id);
    const hiloHtml = hilo.length > 1
        ? `<hr><p><strong>Hilo de Renovación (solo la vigente computa en la cartera activa):</strong></p>` +
          hilo.map(h => `<div class="client-poliza-pill"><span>${h.id === p.id ? "👉 " : ""}<strong>#${escapeHtml(h.numero)}</strong> (${escapeHtml(h.compania)}) • ${formatDate(h.inicioVigencia)} → ${formatDate(h.finVigencia)}</span><span class="badge badge-info">${getPolizaVigenciaStatus(h)}</span></div>`).join("")
        : "";

    const vigStatus = getPolizaVigenciaStatus(p);
    const estadoTexto = vigStatus === "ANULADA"
        ? `Anulada (${escapeHtml(p.motivoAnulacion || "Sin motivo")} el ${formatDate(p.fechaAnulacion)})`
        : (vigStatus === "VENCIDA" ? "Vencida" : "Vigente");

    document.getElementById("detalle-body").innerHTML = `
        <p><strong>Compañía:</strong> ${escapeHtml(p.compania)} | <strong>Póliza N°:</strong> ${escapeHtml(p.numero)}</p>
        <p><strong>Estado:</strong> ${estadoTexto}</p>
        <p><strong>Asegurado:</strong> ${escapeHtml(p.clienteNombre)} (DNI/CUIT: ${escapeHtml(p.clienteDni)})</p>
        <p><strong>Contacto:</strong> Tel: ${escapeHtml(p.clienteTelefono || "-")} | Mail: ${escapeHtml(p.clienteMail || "-")}</p>
        <p><strong>Domicilio:</strong> ${escapeHtml(p.clienteDomicilio || "-")}</p>
        ${p.nota ? `<p><strong>Nota de póliza:</strong> ${escapeHtml(p.nota)}</p>` : ""}
        ${p.clienteNota ? `<p><strong>Nota del asegurado:</strong> ${escapeHtml(p.clienteNota)}</p>` : ""}
        <hr>
        ${bienHtml}
        <hr>
        <p><strong>Vigencia:</strong> ${formatDate(p.inicioVigencia)} al ${formatDate(p.finVigencia)}</p>
        <p><strong>Forma de Pago:</strong> ${escapeHtml(p.pago)}</p>
        ${normalizeSearchText(p.pago).includes("efectivo") ? `<p><strong>Vencimiento Cobranza Efectivo:</strong> ${formatDate(getEffectiveCobranzaDate(p))} ${p.notaCobranza ? `• ${escapeHtml(p.notaCobranza)}` : ""}</p>` : ""}
        <p><strong>Renovación:</strong> ${p.noRenovacionAuto ? "NO automática (Aviso 15 días antes)" : "Automática"}</p>
        <hr>
        <p><strong>Adjuntos:</strong></p>
        ${adjHtml}
        ${hiloHtml}
    `;

    document.getElementById("btn-detalle-editar").onclick = () => {
        closeModal("modal-detalle");
        openPolizaModal(p.id);
    };
    document.getElementById("btn-detalle-anular").onclick = () => {
        closeModal("modal-detalle");
        openAnularPolizaModal(p.id);
    };
    document.getElementById("btn-detalle-siniestro").onclick = () => {
        closeModal("modal-detalle");
        openSiniestroModal(null, p.id);
    };

    openModal("modal-detalle");
}

function eliminarPoliza(id) {
    if (!confirm("¿Seguro que desea eliminar esta póliza?")) return;
    selectedPolizaIds.delete(id);
    DB.deletePoliza(id);
    renderPolizas();
    renderClientesPage();
    renderCompaniasWorkspace();
    renderInicioClosableNotices();
    renderInicioCharts();
}

function formatDate(dateStr) {
    if (!dateStr) return "-";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// ==========================================
// 9. SINIESTROS
// ==========================================
function populateSiniestroCompanyFilter() {
    const sel = document.getElementById("filter-siniestro-compania");
    if (!sel) return;
    const prev = sel.value;
    const comps = DB.getCompanias();
    sel.innerHTML = `<option value="TODAS">Todas las compañías</option>`;
    comps.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        sel.appendChild(opt);
    });
    if (comps.includes(prev)) sel.value = prev;
}

function setSiniestroStatusFilter(statusKey, btnEl) {
    currentSiniestroStatusFilter = statusKey;
    document.querySelectorAll("#view-siniestros .quick-filters .chip-btn").forEach(b => b.classList.remove("active"));
    if (btnEl) btnEl.classList.add("active");
    renderSiniestros();
}

document.getElementById("search-siniestros").addEventListener("input", renderSiniestros);

function populateSiniestroClienteSelect(selectedClienteId = "") {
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
        if (hint) {
            const c = clientes.find(item => item.id === selectedClienteId);
            hint.textContent = c ? `Seleccionado: ${c.nombre} (${c.dni})` : "";
            hint.classList.remove("hidden");
        }
    } else {
        searchInput.value = "";
        select.value = "";
        select.classList.add("hidden");
        if (hint) {
            hint.textContent = "Escriba nombre o DNI/CUIT para mostrar coincidencias.";
            hint.classList.remove("hidden");
        }
    }
}

function filterSiniestroClienteOptions() {
    const term = normalizeSearchText(document.getElementById("sin-cliente-search").value);
    const select = document.getElementById("sin-cliente");
    const hint = document.getElementById("sin-cliente-hint");

    if (!term) {
        select.classList.add("hidden");
        select.value = "";
        if (hint) {
            hint.textContent = "Escriba nombre o DNI/CUIT para mostrar coincidencias.";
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
        hint.textContent = visibleCount === 0
            ? "No se encontraron asegurados con ese nombre o DNI."
            : "Haga clic sobre el asegurado en la lista para seleccionarlo.";
        hint.classList.remove("hidden");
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
    if (hint) {
        hint.textContent = `Seleccionado: ${cliente.nombre} (${cliente.dni})`;
        hint.classList.remove("hidden");
    }
    populateSiniestroPolizas(cliente.id, "");
}

function onSiniestroCompaniaChange() {
    const clienteId = document.getElementById("sin-cliente").value;
    const currentPol = document.getElementById("sin-poliza").value;
    populateSiniestroPolizas(clienteId, currentPol);
}

function populateSiniestroPolizas(clienteId, selectedPolizaId = "") {
    const sel = document.getElementById("sin-poliza");
    const compSel = document.getElementById("sin-compania");
    const compFilter = compSel ? compSel.value : "";

    let polizas = DB.getPolizas().filter(p => getPolizaVigenciaStatus(p) === "VIGENTE");
    if (clienteId) polizas = polizas.filter(p => p.clienteId === clienteId);
    if (compFilter) polizas = polizas.filter(p => p.compania === compFilter);

    sel.innerHTML = "";
    if (polizas.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = clienteId
            ? "Este asegurado no tiene pólizas vigentes para la compañía seleccionada"
            : "Seleccione primero un asegurado...";
        sel.appendChild(opt);
        return;
    }

    polizas.forEach(p => {
        const opt = document.createElement("option");
        opt.value = p.id;
        const pat = p.bien && p.bien.patente ? ` • Pat. ${p.bien.patente}` : "";
        opt.textContent = `Póliza #${p.numero} (${p.compania} • ${p.ramo || "Riesgo"}${pat})`;
        if (p.id === selectedPolizaId) opt.selected = true;
        sel.appendChild(opt);
    });
}

function agregarGestionSiniestroTemp() {
    const txtInp = document.getElementById("sin-nueva-gestion-texto");
    const dtInp = document.getElementById("sin-nueva-gestion-fechahora");
    const texto = txtInp?.value.trim() || "";
    if (!texto) {
        alert("Escriba el detalle de la gestión realizada.");
        return;
    }

    const fechaHoraStr = dtInp && dtInp.value
        ? formatDateTimeFromInput(dtInp.value)
        : formatNowDateTime();

    tempSiniestroGestiones.unshift({
        id: nextUid("GES"),
        fechaHora: fechaHoraStr,
        texto
    });

    txtInp.value = "";
    if (dtInp) dtInp.value = formatDateTimeInputValue();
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
        box.innerHTML = `<span class="muted-text">Sin documentos cargados todavía.</span>`;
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
                <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarDocSiniestroTemp('${d.id}')">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
    }).join("");
}

function openSiniestroModal(siniestroId = null, prefillPolizaId = "") {
    const form = document.getElementById("form-siniestro");
    form.reset();
    document.getElementById("sin-id").value = "";
    tempSiniestroDocs = [];
    tempSiniestroGestiones = [];

    const dtInp = document.getElementById("sin-nueva-gestion-fechahora");
    if (dtInp) dtInp.value = formatDateTimeInputValue();

    const comps = DB.getCompanias();
    fillCompanySelect("sin-compania", comps);

    if (siniestroId) {
        const s = DB.getSiniestros().find(item => item.id === siniestroId);
        if (!s) return;

        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-pen"></i> Editar Siniestro #${escapeHtml(s.numero)}`;
        document.getElementById("sin-id").value = s.id;
        populateSiniestroClienteSelect(s.clienteId);
        fillCompanySelect("sin-compania", comps, s.compania);
        populateSiniestroPolizas(s.clienteId, s.polizaId);
        document.getElementById("sin-numero").value = s.numero;
        document.getElementById("sin-fecha").value = s.fecha;
        document.getElementById("sin-estado").value = s.estado;
        document.getElementById("sin-detalle").value = s.detalle || "";
        document.getElementById("sin-aviso-texto").value = s.avisoTexto || "";
        document.getElementById("sin-aviso-fecha").value = s.avisoFecha || "";
        document.getElementById("sin-aviso-resuelto").checked = !!s.avisoResuelto;
        tempSiniestroDocs = Array.isArray(s.documentos) ? [...s.documentos] : [];
        tempSiniestroGestiones = Array.isArray(s.gestiones) ? [...s.gestiones] : [];
    } else {
        document.getElementById("modal-siniestro-title").innerHTML = `<i class="fa-solid fa-car-burst"></i> Nuevo Siniestro`;
        document.getElementById("sin-fecha").value = new Date().toISOString().slice(0, 10);
        if (prefillPolizaId) {
            const pol = DB.getPolizas().find(p => p.id === prefillPolizaId);
            if (pol) {
                populateSiniestroClienteSelect(pol.clienteId);
                fillCompanySelect("sin-compania", comps, pol.compania);
                populateSiniestroPolizas(pol.clienteId, pol.id);
            } else {
                populateSiniestroClienteSelect("");
                populateSiniestroPolizas("", "");
            }
        } else {
            populateSiniestroClienteSelect("");
            populateSiniestroPolizas("", "");
        }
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

    if (!cliente || !poliza) {
        alert("Escriba el nombre o DNI del asegurado, selecciónelo y elija una póliza vigente asociada.");
        return;
    }

    const pendingGestText = document.getElementById("sin-nueva-gestion-texto")?.value.trim() || "";
    const pendingGestDt = document.getElementById("sin-nueva-gestion-fechahora")?.value || "";
    if (pendingGestText) {
        tempSiniestroGestiones.unshift({
            id: nextUid("GES"),
            fechaHora: pendingGestDt ? formatDateTimeFromInput(pendingGestDt) : formatNowDateTime(),
            texto: pendingGestText
        });
    }

    const existingId = document.getElementById("sin-id").value;
    const siniestroData = {
        id: existingId || nextUid("SIN"),
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        clienteDni: cliente.dni,
        compania: compania || poliza.compania,
        polizaId: poliza.id,
        polizaNumero: poliza.numero,
        numero: document.getElementById("sin-numero").value.trim(),
        fecha: document.getElementById("sin-fecha").value,
        estado: document.getElementById("sin-estado").value,
        detalle: document.getElementById("sin-detalle").value.trim(),
        gestiones: [...tempSiniestroGestiones],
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
    renderInicioClosableNotices();
});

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
                    <div class="gestion-meta"><i class="fa-regular fa-clock"></i> ${escapeHtml(g.fechaHora)}</div>
                    <div>${escapeHtml(g.texto)}</div>
                </div>
            </div>
        `).join("")}</div>`
        : `<p class="muted-text">No hay gestiones registradas en este siniestro.</p>`;

    const docsHtml = docs.length > 0
        ? docs.map(d => `
            <div class="attachment-row">
                <span><i class="fa-regular fa-file-lines"></i> <strong>${escapeHtml(d.nombre)}</strong> <small class="muted-text">(${escapeHtml(d.tamano || "")})</small></span>
                <div class="actions-cell">
                    ${d.dataUrl ? `
                        <button type="button" class="btn-outline-dark btn-xs" onclick="openFilePreview('${escapeAttr(d.nombre)}', '${escapeAttr(d.dataUrl)}', '${escapeAttr(d.tipo || "")}', '${escapeAttr(d.nombre)}')">
                            <i class="fa-solid fa-eye"></i> Ver
                        </button>
                        <a class="btn-primary btn-xs" style="text-decoration:none;" href="${d.dataUrl}" download="${escapeAttr(d.nombre)}">
                            <i class="fa-solid fa-download"></i> Bajar
                        </a>
                    ` : ""}
                </div>
            </div>
        `).join("")
        : `<p class="muted-text">Sin documentación adjunta.</p>`;

    document.getElementById("historial-siniestro-titulo").innerHTML = `<i class="fa-solid fa-eye"></i> Historial del Siniestro #${escapeHtml(s.numero)}`;
    document.getElementById("historial-siniestro-body").innerHTML = `
        <p><strong>Siniestro N°:</strong> ${escapeHtml(s.numero)} | <strong>Fecha:</strong> ${formatDate(s.fecha)} | <span class="badge ${stInfo.badge}">${escapeHtml(stInfo.label)}</span></p>
        <p><strong>Asegurado:</strong> ${escapeHtml(s.clienteNombre)} (DNI/CUIT: ${escapeHtml(s.clienteDni)})</p>
        <p><strong>Compañía / Póliza:</strong> ${escapeHtml(s.compania)} • Póliza #${escapeHtml(s.polizaNumero)}</p>
        ${s.detalle ? `<p><strong>Detalle inicial:</strong> ${escapeHtml(s.detalle)}</p>` : ""}
        ${s.avisoTexto ? `<p><strong>Aviso programado:</strong> ${escapeHtml(s.avisoTexto)} ${s.avisoFecha ? `(${formatDate(s.avisoFecha)})` : ""} ${s.avisoResuelto ? "• <em>Realizado</em>" : "• <em>Pendiente</em>"}</p>` : ""}
        <hr>
        <p><strong>Historial de gestiones realizadas (fecha y hora):</strong></p>
        ${gestionesHtml}
        <hr>
        <p><strong>Documentación adjunta:</strong></p>
        ${docsHtml}
    `;

    document.getElementById("btn-historial-editar-sin").onclick = () => {
        closeModal("modal-historial-siniestro");
        openSiniestroModal(s.id);
    };

    openModal("modal-historial-siniestro");
}

function renderSiniestros() {
    const tbody = document.getElementById("siniestros-tbody");
    const badge = document.getElementById("siniestros-open-badge");
    const allSiniestros = DB.getSiniestros();

    const openCount = allSiniestros.filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed)).length;
    if (badge) {
        if (openCount > 0) {
            badge.textContent = openCount;
            badge.classList.remove("hidden");
        } else {
            badge.classList.add("hidden");
        }
    }

    const searchTerm = normalizeSearchText(document.getElementById("search-siniestros").value);
    const compFilter = document.getElementById("filter-siniestro-compania").value;

    const filtrados = allSiniestros.filter(s => {
        const matchComp = compFilter === "TODAS" || s.compania === compFilter;
        const stInfo = SINIESTRO_ESTADOS[s.estado] || { label: s.estado, closed: false };

        let matchStatus = true;
        if (currentSiniestroStatusFilter === "ACTIVOS") matchStatus = !stInfo.closed;
        else if (currentSiniestroStatusFilter !== "TODOS") matchStatus = s.estado === currentSiniestroStatusFilter;

        const gestionesTexto = Array.isArray(s.gestiones)
            ? s.gestiones.map(g => `${g.fechaHora} ${g.texto}`).join(" ")
            : "";

        const matchTexto =
            normalizeSearchText(s.numero).includes(searchTerm) ||
            normalizeSearchText(s.polizaNumero).includes(searchTerm) ||
            normalizeSearchText(s.clienteNombre).includes(searchTerm) ||
            normalizeSearchText(s.clienteDni).includes(searchTerm) ||
            normalizeSearchText(s.detalle).includes(searchTerm) ||
            normalizeSearchText(gestionesTexto).includes(searchTerm) ||
            normalizeSearchText(stInfo.label).includes(searchTerm);

        return matchComp && matchStatus && matchTexto;
    });

    tbody.innerHTML = "";
    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 2rem; color: #6b7280;">No se encontraron siniestros con los filtros seleccionados.</td></tr>`;
        return;
    }

    filtrados.forEach(s => {
        const stInfo = SINIESTRO_ESTADOS[s.estado] || { label: s.estado, badge: "badge-info" };
        const docsCount = Array.isArray(s.documentos) ? s.documentos.length : 0;
        const gestionesCount = Array.isArray(s.gestiones) ? s.gestiones.length : 0;
        const ultimaGestion = gestionesCount > 0 ? s.gestiones[0] : null;

        const avisoHtml = s.avisoTexto
            ? `<div class="note-preview" style="${s.avisoResuelto ? "" : "background:#fef3c7; color:#92400e; font-weight:600;"}">
                <i class="fa-solid fa-bell"></i> ${escapeHtml(s.avisoTexto)} ${s.avisoFecha ? `(${formatDate(s.avisoFecha)})` : ""} ${s.avisoResuelto ? "✓" : ""}
               </div>`
            : "";

        const ultimaGestHtml = ultimaGestion
            ? `<div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;"><i class="fa-regular fa-clock"></i> Última gestión (${escapeHtml(ultimaGestion.fechaHora)}): ${escapeHtml(ultimaGestion.texto)}</div>`
            : "";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>#${escapeHtml(s.numero)}</strong></td>
            <td>${formatDate(s.fecha)}</td>
            <td>
                <strong>${escapeHtml(s.clienteNombre)}</strong><br>
                <small>DNI/CUIT: ${escapeHtml(s.clienteDni)}</small>
            </td>
            <td>
                <span class="badge badge-info">${escapeHtml(s.compania)}</span><br>
                <small>Póliza #${escapeHtml(s.polizaNumero)}</small>
            </td>
            <td>
                <div>${escapeHtml(s.detalle || "-")}</div>
                ${ultimaGestHtml}
                ${docsCount > 0 ? `<div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;"><i class="fa-solid fa-paperclip"></i> ${docsCount} doc(s) • ${gestionesCount} gestión(es)</div>` : `<div class="muted-text" style="font-size:0.72rem; margin-top:0.2rem;">${gestionesCount} gestión(es)</div>`}
                ${avisoHtml}
            </td>
            <td><span class="badge ${stInfo.badge}">${escapeHtml(stInfo.label)}</span></td>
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

function eliminarSiniestro(id) {
    if (!confirm("¿Seguro que desea eliminar este siniestro?")) return;
    DB.deleteSiniestro(id);
    renderSiniestros();
    renderPolizas();
    syncSystemNotifications();
    renderInicioClosableNotices();
}

// ==========================================
// 10. PERFIL DEL PAS Y MI CARPETA
// ==========================================
function getPasProfile() {
    return DB.getPasProfile();
}

function copyTextValue(text, btnEl) {
    const val = String(text || "").trim();
    if (!val || val === "-") {
        alert("No hay dato cargado para copiar.");
        return;
    }
    const onCopied = () => {
        if (!btnEl) return;
        const prevHtml = btnEl.innerHTML;
        btnEl.innerHTML = `<i class="fa-solid fa-check"></i> Copiado`;
        setTimeout(() => {
            btnEl.innerHTML = prevHtml;
        }, 1400);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(onCopied).catch(() => fallbackCopy(val, onCopied));
    } else {
        fallbackCopy(val, onCopied);
    }
}

function fallbackCopy(val, cb) {
    const ta = document.createElement("textarea");
    ta.value = val;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    cb();
}

function syncDraftCbusFromDom() {
    draftCbusPerfil = draftCbusPerfil.map((item, idx) => ({
        ...item,
        banco: document.getElementById(`pas-cbu-banco-${idx}`)?.value.trim() ?? item.banco ?? "",
        cbu: document.getElementById(`pas-cbu-num-${idx}`)?.value.trim() ?? item.cbu ?? ""
    }));
}

function agregarFilaCbuPerfil() {
    syncDraftCbusFromDom();
    draftCbusPerfil.push({ id: nextUid("CBU"), banco: "", cbu: "" });
    renderPasCbuList();
}

function eliminarFilaCbuPerfil(idx) {
    syncDraftCbusFromDom();
    if (draftCbusPerfil.length <= 1) {
        draftCbusPerfil = [{ id: nextUid("CBU"), banco: "", cbu: "" }];
    } else {
        draftCbusPerfil.splice(idx, 1);
    }
    renderPasCbuList();
}

function renderPasCbuList() {
    const box = document.getElementById("pas-cbu-list");
    if (!box) return;

    box.innerHTML = draftCbusPerfil.map((item, idx) => `
        <div class="copy-row-box" style="flex-wrap:wrap;">
            <div class="inline-form" style="flex:1; min-width:240px;">
                <input type="text" id="pas-cbu-banco-${idx}" value="${escapeAttr(item.banco || "")}" placeholder="Banco / Alias (Ej: Banco Nación)">
                <input type="text" id="pas-cbu-num-${idx}" value="${escapeAttr(item.cbu || "")}" placeholder="CBU de 22 dígitos">
            </div>
            <div class="actions-cell">
                <button type="button" class="btn-outline-dark btn-xs" onclick="copyTextValue(document.getElementById('pas-cbu-num-${idx}')?.value || '', this)">
                    <i class="fa-regular fa-copy"></i> Copiar CBU
                </button>
                <button type="button" class="btn-outline btn-xs" style="color:#ef4444; border-color:#fecaca;" onclick="eliminarFilaCbuPerfil(${idx})" title="Quitar CBU">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        </div>
    `).join("");
}

document.getElementById("form-pas-perfil").addEventListener("submit", (e) => {
    e.preventDefault();
    syncDraftCbusFromDom();
    const current = DB.getPasProfile();
    const updated = {
        ...current,
        matricula: document.getElementById("pas-matricula-input").value.trim(),
        mail: document.getElementById("pas-mail-input").value.trim(),
        cbus: draftCbusPerfil.length > 0 ? draftCbusPerfil : [{ id: nextUid("CBU"), banco: "", cbu: "" }]
    };
    DB.savePasProfile(updated);
    renderPerfilView();
    alert("Datos de perfil guardados.");
});

function subirArchivoMiCarpeta() {
    const fileInp = document.getElementById("mi-carpeta-file");
    const etqInp = document.getElementById("mi-carpeta-etiqueta");
    if (!fileInp || !fileInp.files.length) {
        alert("Seleccioná una imagen o PDF para subir a Mi Carpeta.");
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
            tamano: `${sizeLabel} (sin vista previa)`,
            fecha: todayStr,
            dataUrl: ""
        });
        DB.savePasProfile(profile);
        if (etqInp) etqInp.value = "";
        fileInp.value = "";
        alert("El archivo supera 2.5 MB para almacenamiento local directo; se guardó su registro en Mi Carpeta.");
        renderMiCarpetaList();
    }
}

function eliminarArchivoMiCarpeta(id) {
    const profile = DB.getPasProfile();
    profile.carpeta = profile.carpeta.filter(item => item.id !== id);
    DB.savePasProfile(profile);
    renderMiCarpetaList();
}

function renderMiCarpetaList() {
    const box = document.getElementById("mi-carpeta-list");
    if (!box) return;
    const profile = DB.getPasProfile();

    if (!profile.carpeta || profile.carpeta.length === 0) {
        box.innerHTML = `<p class="muted-text">Aún no subiste documentos a Mi Carpeta.</p>`;
        return;
    }

    box.innerHTML = profile.carpeta.map(item => {
        const isImg = String(item.tipo || "").startsWith("image/") && item.dataUrl;
        return `
            <div class="material-item">
                <div style="display:flex; align-items:center; gap:0.6rem;">
                    ${isImg ? `<img src="${item.dataUrl}" class="attachment-thumb" alt="">` : `<i class="fa-regular fa-file-pdf" style="font-size:1.25rem; color:#dc2626;"></i>`}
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
                            <i class="fa-solid fa-download"></i> Bajar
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

function renderPerfilView() {
    const profile = DB.getPasProfile();
    draftCbusPerfil = profile.cbus.map(c => ({ ...c }));

    const dispMat = document.getElementById("display-pas-matricula");
    const dispMail = document.getElementById("display-pas-mail");
    if (dispMat) dispMat.textContent = profile.matricula || "-";
    if (dispMail) dispMail.textContent = profile.mail || "-";

    const inpMat = document.getElementById("pas-matricula-input");
    const inpMail = document.getElementById("pas-mail-input");
    if (inpMat) inpMat.value = profile.matricula || "";
    if (inpMail) inpMail.value = profile.mail || "";

    renderPasCbuList();
    renderMiCarpetaList();
}

// ==========================================
// 11. ASISTENTE VIRTUAL POLI (BOT CON BUSCADOR Y MEMORIA DE CHAT)
// ==========================================
const POLI_STORAGE_KEY = "mp_poli_chat_history";
let poliGreetedOnce = false;

function getPoliHistory() {
    try {
        const raw = JSON.parse(sessionStorage.getItem(POLI_STORAGE_KEY));
        return Array.isArray(raw) ? raw : [];
    } catch {
        return [];
    }
}

function savePoliHistory(messages) {
    sessionStorage.setItem(POLI_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
}

function renderPoliHistory() {
    const container = document.getElementById("poli-chat-messages");
    if (!container) return;
    const history = getPoliHistory();
    container.innerHTML = "";
    history.forEach(m => {
        const div = document.createElement("div");
        div.className = `poli-msg ${m.sender === "user" ? "poli-msg-user" : "poli-msg-bot"}`;
        div.innerHTML = m.html;
        container.appendChild(div);
    });
    container.scrollTop = container.scrollHeight;
}

function appendPoliMessage(sender, htmlContent, persist = true) {
    const container = document.getElementById("poli-chat-messages");
    if (!container) return;
    const div = document.createElement("div");
    div.className = `poli-msg ${sender === "user" ? "poli-msg-user" : "poli-msg-bot"}`;
    div.innerHTML = htmlContent;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;

    if (persist) {
        const history = getPoliHistory();
        history.push({ sender, html: htmlContent });
        savePoliHistory(history);
    }
}

function initPoliGreeting() {
    const history = getPoliHistory();
    if (history.length > 0) {
        renderPoliHistory();
        poliGreetedOnce = true;
        return;
    }
    if (poliGreetedOnce) return;
    poliGreetedOnce = true;
    appendPoliMessage(
        "bot",
        "¡Hola! Soy <strong>Poli</strong>. Busco en todo el portal: asegurados, patentes, pólizas, 0800, CUITs de compañías, links, notas de compañías y siniestros.",
        true
    );
}

function clearPoliChat() {
    sessionStorage.removeItem(POLI_STORAGE_KEY);
    const container = document.getElementById("poli-chat-messages");
    if (container) container.innerHTML = "";
    poliGreetedOnce = false;
    initPoliGreeting();
}

function togglePoliChat() {
    const win = document.getElementById("poli-chat-window");
    if (!win) return;
    const isOpening = win.classList.contains("hidden");
    win.classList.toggle("hidden");
    if (isOpening) {
        initPoliGreeting();
        renderPoliHistory();
        document.getElementById("poli-input")?.focus();
    }
}

function sendPoliQuick(topic) {
    const win = document.getElementById("poli-chat-window");
    if (win && win.classList.contains("hidden")) {
        win.classList.remove("hidden");
    }
    initPoliGreeting();
    if (topic === "resumen") {
        appendPoliMessage("user", "Resumen general");
        appendPoliMessage("bot", buildPoliGeneralSummary());
    } else if (topic === "siniestros") {
        appendPoliMessage("user", "Siniestros activos");
        appendPoliMessage("bot", buildPoliSiniestrosSummary());
    } else if (topic === "vencimientos") {
        appendPoliMessage("user", "Pólizas próximas a vencer");
        appendPoliMessage("bot", buildPoliVencimientosSummary());
    }
}

function handlePoliSubmit(e) {
    e.preventDefault();
    const inp = document.getElementById("poli-input");
    const text = inp.value.trim();
    if (!text) return;
    inp.value = "";
    initPoliGreeting();
    appendPoliMessage("user", escapeHtml(text));
    const reply = answerPoliQuery(text);
    appendPoliMessage("bot", reply);
}

function buildPoliGeneralSummary() {
    const polizas = DB.getPolizas();
    const asegurados = DB.getClientes();
    const siniestros = DB.getSiniestros();
    const companias = DB.getCompanias();
    const vigentes = polizas.filter(p => getPolizaVigenciaStatus(p) === "VIGENTE").length;
    const abiertos = siniestros.filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed)).length;
    const incompletos = asegurados.filter(isClienteIncompleto).length;

    return `<strong>Resumen de Mundo Pas:</strong><br>` +
           `• Asegurados: <strong>${asegurados.length}</strong> (${incompletos} con datos faltantes)<br>` +
           `• Pólizas: <strong>${polizas.length}</strong> (<strong>${vigentes}</strong> vigentes)<br>` +
           `• Compañías: <strong>${companias.length}</strong> (${companias.map(c => escapeHtml(c)).join(", ")})<br>` +
           `• Siniestros en gestión: <strong>${abiertos}</strong> de ${siniestros.length} registrados.`;
}

function buildPoliSiniestrosSummary() {
    const activos = DB.getSiniestros().filter(s => !(SINIESTRO_ESTADOS[s.estado]?.closed));
    if (activos.length === 0) {
        return "No hay siniestros abiertos o en gestión en este momento.";
    }
    return `<strong>Siniestros en gestión (${activos.length}):</strong><br>` +
           activos.slice(0, 8).map(s => {
               const st = SINIESTRO_ESTADOS[s.estado]?.label || s.estado;
               return `• <strong>#${escapeHtml(s.numero)}</strong> (${escapeHtml(s.clienteNombre)} • ${escapeHtml(s.compania)}) — <em>${escapeHtml(st)}</em>`;
           }).join("<br>");
}

function buildPoliVencimientosSummary() {
    const prox = DB.getPolizas().filter(p => {
        if (getPolizaVigenciaStatus(p) !== "VIGENTE") return false;
        const d = getDaysUntilDate(p.finVigencia);
        return d !== null && d >= 0 && d <= 30;
    });
    if (prox.length === 0) {
        return "No hay pólizas vigentes con vencimiento en los próximos 30 días.";
    }
    return `<strong>Pólizas próximas a vencer (≤ 30 días: ${prox.length}):</strong><br>` +
           prox.slice(0, 8).map(p => {
               const d = getDaysUntilDate(p.finVigencia);
               return `• <strong>#${escapeHtml(p.numero)}</strong> (${escapeHtml(p.clienteNombre)}) — vence el <strong>${formatDate(p.finVigencia)}</strong> (${d} día(s))`;
           }).join("<br>");
}

function answerPoliQuery(rawQuery) {
    const q = normalizeSearchText(rawQuery);
    const words = q.split(/\s+/).filter(w => w.length >= 2);

    if (q.includes("resumen") || q.includes("cuantas polizas") || q.includes("cuantos asegurados") || q.includes("cuantos clientes")) {
        return buildPoliGeneralSummary();
    }
    if (q.includes("siniestro")) {
        return buildPoliSiniestrosSummary();
    }
    if (q.includes("vencer") || q.includes("vencimiento") || q.includes("renovar")) {
        return buildPoliVencimientosSummary();
    }

    const matches = [];
    const companias = DB.getCompanias();
    const metaMap = DB.getCompaniasMetaMap();

    companias.forEach(comp => {
        const m = metaMap[comp] || defaultCompanyMeta(comp);
        const notasStr = (m.notasRankeadas || []).map(n => n.texto).join(" ");
        const linksStr = (m.linksInteres || []).map(l => `${l.titulo} ${l.url}`).join(" ");
        const matsStr = (m.materiales || []).map(mt => mt.nombre).join(" ");
        const blob = normalizeSearchText(`${comp} ${m.cuit} ${m.codigoPas} ${m.telAtencion} ${m.telSiniestros} ${m.telGrua} ${m.portalUsuario} ${m.portalLink} ${notasStr} ${linksStr} ${matsStr}`);

        if (blob.includes(q) || (words.length > 0 && words.every(w => blob.includes(w)))) {
            const parts = [`<strong>Compañía: ${escapeHtml(comp)}</strong>`];
            if (m.cuit) parts.push(`CUIT: <strong>${escapeHtml(m.cuit)}</strong>`);
            if (m.codigoPas) parts.push(`Cód. PAS: <strong>${escapeHtml(m.codigoPas)}</strong>`);
            if (m.telAtencion) parts.push(`0800 Atención: <strong>${escapeHtml(m.telAtencion)}</strong>`);
            if (m.telSiniestros) parts.push(`0800 Siniestros: <strong>${escapeHtml(m.telSiniestros)}</strong>`);
            if (m.telGrua) parts.push(`0800 Grúa: <strong>${escapeHtml(m.telGrua)}</strong>`);
            if (m.portalLink) parts.push(`Portal: ${escapeHtml(m.portalLink)}`);
            if (notasStr) parts.push(`Notas: ${escapeHtml(notasStr)}`);
            if (linksStr) parts.push(`Links: ${escapeHtml(linksStr)}`);
            if (matsStr) parts.push(`Materiales: ${escapeHtml(matsStr)}`);
            matches.push(parts.join(" • "));
        }
    });

    DB.getClientes().forEach(c => {
        const blob = normalizeSearchText(`${c.nombre} ${c.dni} ${c.domicilio} ${c.telefono} ${c.mail} ${c.nota}`);
        if (blob.includes(q) || (words.length > 0 && words.every(w => blob.includes(w)))) {
            matches.push(
                `<strong>Asegurado: ${escapeHtml(c.nombre)}</strong> (DNI/CUIT: ${escapeHtml(c.dni)})` +
                `${c.telefono ? ` • Tel: ${escapeHtml(c.telefono)}` : ""}` +
                `${c.mail ? ` • Mail: ${escapeHtml(c.mail)}` : ""}` +
                `${c.domicilio ? ` • Dom: ${escapeHtml(c.domicilio)}` : ""}` +
                `${c.nota ? ` • Nota: <em>${escapeHtml(c.nota)}</em>` : ""}`
            );
        }
    });

    DB.getPolizas().forEach(p => {
        const b = p.bien || {};
        const blob = normalizeSearchText(
            `${p.numero} ${p.compania} ${p.ramo} ${p.clienteNombre} ${p.clienteDni} ${p.pago} ${p.nota} ${p.notaCobranza} ` +
            `${b.patente || ""} ${b.marca || ""} ${b.modelo || ""} ${b.domicilio || ""} ${b.detalle || ""}`
        );
        if (blob.includes(q) || (words.length > 0 && words.every(w => blob.includes(w)))) {
            const pat = b.patente ? ` • Patente: <strong>${escapeHtml(b.patente)}</strong>` : "";
            const veh = (b.marca || b.modelo) ? ` (${escapeHtml(`${b.marca || ""} ${b.modelo || ""}`.trim())})` : "";
            matches.push(
                `<strong>Póliza #${escapeHtml(p.numero)}</strong> — ${escapeHtml(p.compania)} • ${escapeHtml(p.ramo || "Riesgo")}${veh}${pat}` +
                ` • Asegurado: <strong>${escapeHtml(p.clienteNombre)}</strong> • Vto: ${formatDate(p.finVigencia)} • Estado: ${getPolizaVigenciaStatus(p)}`
            );
        }
    });

    DB.getSiniestros().forEach(s => {
        const gestStr = Array.isArray(s.gestiones) ? s.gestiones.map(g => `${g.fechaHora} ${g.texto}`).join(" ") : "";
        const blob = normalizeSearchText(`${s.numero} ${s.polizaNumero} ${s.compania} ${s.clienteNombre} ${s.clienteDni} ${s.detalle} ${s.avisoTexto} ${gestStr}`);
        if (blob.includes(q) || (words.length > 0 && words.every(w => blob.includes(w)))) {
            const st = SINIESTRO_ESTADOS[s.estado]?.label || s.estado;
            matches.push(
                `<strong>Siniestro #${escapeHtml(s.numero)}</strong> (${escapeHtml(st)}) — ${escapeHtml(s.clienteNombre)} • Póliza #${escapeHtml(s.polizaNumero)} (${escapeHtml(s.compania)})` +
                `${s.detalle ? ` • ${escapeHtml(s.detalle)}` : ""}`
            );
        }
    });

    const homeNotes = DB.getHomeNotes();
    (homeNotes.recordatorios || []).forEach(r => {
        if (normalizeSearchText(r.texto).includes(q)) {
            matches.push(`<strong>Recordatorio:</strong> ${escapeHtml(r.texto)} (${r.hecho ? "Finalizado" : "Pendiente"})`);
        }
    });
    (homeNotes.pedidosCompanias || []).forEach(ped => {
        const txt = `${ped.compania} ${ped.detalle}`;
        if (normalizeSearchText(txt).includes(q)) {
            matches.push(`<strong>Pedido a compañía:</strong> ${ped.compania ? `[${escapeHtml(ped.compania)}] ` : ""}${escapeHtml(ped.detalle)}`);
        }
    });

    if (matches.length === 0) {
        return `No encontré coincidencias para "<strong>${escapeHtml(rawQuery)}</strong>" en asegurados, pólizas, patentes, compañías, notas ni siniestros. Probá con otro nombre, DNI, patente, 0800 o palabra clave.`;
    }

    const limited = matches.slice(0, 8);
    const moreNote = matches.length > 8 ? `<br><em class="muted-text">Mostrando los primeros 8 de ${matches.length} resultados.</em>` : "";
    return limited.map(m => `• ${m}`).join("<br>") + moreNote;
}