/**
 * Capa de datos y utilidades compartidas para Barbería Lozano.
 * Soporta dos modos de forma transparente:
 * 1) MODO CONECTADO (Google Apps Script -> Google Sheets + Google Calendar)
 * 2) MODO LOCAL / DEMO (localStorage, funciona al instante sin configurar servidor)
 */
(function () {
  const STORAGE_KEYS = {
    CONFIG: "barberia_lozano_config_v1",
    SERVICES: "barberia_lozano_services_v1",
    BOOKINGS: "barberia_lozano_bookings_v1",
    SCRIPT_URL: "barberia_lozano_script_url_v1"
  };

  const DAY_NAMES = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado"
  ];

  const DAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const MONTH_SHORT = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  // Biblioteca de 14 íconos vectoriales de barbería para servicios
  const BARBER_ICONS = [
    {
      id: "scissors",
      label: "Tijeras",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>'
    },
    {
      id: "clipper",
      label: "Máquina",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="14" rx="3"/><path d="M8 7V4h8v3"/><line x1="10" y1="4" x2="10" y2="2"/><line x1="12" y1="4" x2="12" y2="2"/><line x1="14" y1="4" x2="14" y2="2"/><circle cx="12" cy="13" r="1.5"/><line x1="10" y1="17" x2="14" y2="17"/></svg>'
    },
    {
      id: "razor",
      label: "Navaja",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13 L18 5 L20 9 L7 16 Z"/><path d="M7 16 L19 20"/><circle cx="6.5" cy="14.5" r="0.8" fill="currentColor"/></svg>'
    },
    {
      id: "beard",
      label: "Barba",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10c0 6 3.5 11 8 11s8-5 8-11"/><path d="M4 10c2 0 3 1.5 5 1.5S11 10 12 10s1 1.5 3 1.5S18 10 20 10"/><path d="M8.5 14.5c1 .8 2.2 1.2 3.5 1.2s2.5-.4 3.5-1.2"/></svg>'
    },
    {
      id: "pole",
      label: "Poste Combo",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="5" width="8" height="14" rx="1"/><path d="M7 5h10M7 19h10M10 3h4M10 21h4"/><line x1="8" y1="9" x2="16" y2="6"/><line x1="8" y1="14" x2="16" y2="11"/><line x1="8" y1="18" x2="16" y2="15"/></svg>'
    },
    {
      id: "mustache",
      label: "Bigote",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 11c-1.5-2.5-5-2.5-6.5 0-1 1.7-2.5 2-3.5 1.2.6 3 3.4 4.3 6.2 3 1.4-.6 2.6-.6 3.8 0 1.2-.6 2.4-.6 3.8 0 2.8 1.3 5.6 0 6.2-3-1 .8-2.5.5-3.5-1.2-1.5-2.5-5-2.5-6.5 0Z"/></svg>'
    },
    {
      id: "comb",
      label: "Peine",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="4" rx="1.5"/><line x1="6" y1="11" x2="6" y2="17"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/><line x1="18" y1="11" x2="18" y2="17"/></svg>'
    },
    {
      id: "blade",
      label: "Cuchilla / Cejas",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2"/><line x1="7" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="17" y2="12"/></svg>'
    },
    {
      id: "brush",
      label: "Brocha",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 11c-1-3-1-6 4-6s5 3 4 6"/><path d="M7 11h10l-1 4H8l-1-4Z"/><path d="M9 15h6l1 5H8l1-5Z"/></svg>'
    },
    {
      id: "mask",
      label: "Mascarilla",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10a7 7 0 0 1 14 0v3a7 7 0 0 1-14 0v-3Z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/><path d="M9.5 15.5c1.5 1 3.5 1 5 0"/></svg>'
    },
    {
      id: "towel",
      label: "Toalla Spa",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12h12v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7Z"/><path d="M9 8c0-1.5 1-2.5 1-4M12 8c0-1.5 1-2.5 1-4M15 8c0-1.5 1-2.5 1-4"/><line x1="6" y1="16" x2="18" y2="16"/></svg>'
    },
    {
      id: "spray",
      label: "Loción / Tinte",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7h5v3H9z"/><path d="M8 10h7l2 3v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7l2-3Z"/><path d="M14 5h4M16 5v2"/><line x1="5" y1="6" x2="7" y2="6"/></svg>'
    },
    {
      id: "crown",
      label: "VIP",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l2-9 5 4 2-6 2 6 5-4 2 9H3Z"/><line x1="4" y1="20" x2="20" y2="20"/></svg>'
    },
    {
      id: "star",
      label: "Diseño / Líneas",
      svg: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
    }
  ];

  function inferIconId(serviceName) {
    const n = String(serviceName || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (n.includes("barba") && n.includes("corte")) return "pole";
    if (n.includes("barba") || n.includes("afeit")) return "razor";
    if (n.includes("ceja")) return "blade";
    if (n.includes("nino") || n.includes("kid")) return "comb";
    if (n.includes("mascar") || n.includes("facial")) return "mask";
    if (n.includes("tinte") || n.includes("color") || n.includes("hidrat")) return "spray";
    if (n.includes("vip") || n.includes("premium")) return "crown";
    if (n.includes("fade") || n.includes("degrad")) return "clipper";
    return "scissors";
  }

  function renderBarberIcon(iconId, fallbackName) {
    const targetId = iconId || inferIconId(fallbackName);
    const found = BARBER_ICONS.find((i) => i.id === targetId) || BARBER_ICONS[0];
    return found.svg;
  }

  function getBlockedDateInfo(dateStr, config) {
    if (!dateStr || !config || !Array.isArray(config.blockedDates)) return null;
    for (const item of config.blockedDates) {
      if (!item || !item.start) continue;
      const start = String(item.start).slice(0, 10);
      const end = String(item.end || item.start).slice(0, 10);
      if (dateStr >= start && dateStr <= end) {
        return { start, end, reason: item.reason || "Vacaciones / No disponible" };
      }
    }
    return null;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getScriptUrl() {
    const override = (localStorage.getItem(STORAGE_KEYS.SCRIPT_URL) || "").trim();
    if (override) return override;
    return ((window.BARBERIA_APP_CONFIG && window.BARBERIA_APP_CONFIG.SCRIPT_URL) || "").trim();
  }

  function setScriptUrlOverride(url) {
    const clean = (url || "").trim();
    if (clean) {
      localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, clean);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SCRIPT_URL);
    }
  }

  function isLiveMode() {
    return Boolean(getScriptUrl());
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function formatDateISO(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDateISO(dateStr) {
    const [y, m, d] = String(dateStr).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function timeToMinutes(hhmm) {
    const [h, m] = String(hhmm || "00:00").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function minutesToTime(totalMin) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${pad(h)}:${pad(m)}`;
  }

  function formatTime12h(hhmm) {
    const [hRaw, mRaw] = String(hhmm || "00:00").split(":").map(Number);
    const h = hRaw || 0;
    const m = mRaw || 0;
    const suffix = h >= 12 ? "p. m." : "a. m.";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${pad(m)} ${suffix}`;
  }

  function formatDatePretty(dateStr) {
    if (!dateStr) return "";
    const d = parseDateISO(dateStr);
    return `${DAY_NAMES[d.getDay()]} ${d.getDate()} de ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatDuration(minutes) {
    const m = Math.max(0, Number(minutes) || 0);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h} h ${rem} min` : `${h} h`;
  }

  function parsePriceInput(val) {
    if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, Math.round(val));
    const raw = String(val || "").trim();
    if (!raw) return 0;
    // Soporta "18.000", "18,000", "$18.000", "18000"
    const digitsOnly = raw.replace(/[^\d]/g, "");
    return Number(digitsOnly) || 0;
  }

  function formatMoney(amount, config) {
    const cur = (config && config.currency) || "$";
    const locale = (config && config.currencyLocale) || "es-CO";
    const num = Number(amount) || 0;
    try {
      return `${cur}${num.toLocaleString(locale)}`;
    } catch {
      return `${cur}${num}`;
    }
  }

  function cleanPhone(phone) {
    return String(phone || "").replace(/[^\d]/g, "");
  }

  function buildWhatsAppUrl(phone, message) {
    const digits = cleanPhone(phone);
    if (!digits) return "#";
    return `https://wa.me/${digits}?text=${encodeURIComponent(message || "")}`;
  }

  function buildGoogleCalendarClientUrl(booking, config) {
    const [y, m, d] = String(booking.date).split("-");
    const startMin = timeToMinutes(booking.time);
    const endMin = startMin + (Number(booking.duration) || 30);
    const startHHMM = minutesToTime(startMin).replace(":", "");
    const endHHMM = minutesToTime(endMin).replace(":", "");
    const dates = `${y}${m}${d}T${startHHMM}00/${y}${m}${d}T${endHHMM}00`;
    const title = `Cita: ${booking.serviceName} - ${config.businessName}`;
    const details = [
      `Servicio: ${booking.serviceName}`,
      `Valor: ${formatMoney(booking.price, config)}`,
      `Barbero: ${config.barberName || config.businessName}`,
      `Código de reserva: ${booking.id}`,
      booking.notes ? `Nota: ${booking.notes}` : ""
    ].filter(Boolean).join("\n");
    const location = [config.address, config.city].filter(Boolean).join(", ");

    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: title,
      dates,
      details,
      location
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function extractMapsEmbedSrc(input) {
    const raw = (input || "").trim();
    if (!raw) return "";
    const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
    const candidate = iframeMatch ? iframeMatch[1] : raw;
    if (/^https:\/\/(www\.|maps\.)?google\.com\/maps(\/embed|\?[^"'<>]*output=embed)/i.test(candidate)) {
      return candidate;
    }
    return "";
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "info") {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.className = `toast ${type}`;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.classList.add("hidden");
    }, 3600);
  }

  // ---------- Local (Demo) Storage Layer ----------
  function loadLocalConfig() {
    const defaults = deepClone(window.BARBERIA_APP_CONFIG.DEFAULT_CONFIG);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG) || "null");
      if (!saved) return defaults;
      return {
        ...defaults,
        ...saved,
        hours: { ...defaults.hours, ...(saved.hours || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function saveLocalConfig(cfg) {
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(cfg));
  }

  function loadLocalServices() {
    const defaults = deepClone(window.BARBERIA_APP_CONFIG.DEFAULT_SERVICES);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.SERVICES) || "null");
      return Array.isArray(saved) && saved.length ? saved : defaults;
    } catch {
      return defaults;
    }
  }

  function saveLocalServices(services) {
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
  }

  function loadLocalBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    // Sembrar 2 citas de ejemplo la primera vez para facilitar la vista previa
    const today = formatDateISO(new Date());
    const tomorrow = formatDateISO(addDays(new Date(), 1));
    const demo = [
      {
        id: "BL-1001",
        date: today,
        time: "10:00",
        duration: 30,
        serviceId: "srv-corte",
        serviceName: "Corte Clásico / Fade",
        price: 25000,
        clientName: "Andrés Felipe Gómez",
        clientPhone: "3124567890",
        notes: "Fade bajo con tijera arriba",
        status: "confirmada",
        calendarEventId: "",
        createdAt: new Date().toISOString()
      },
      {
        id: "BL-1002",
        date: tomorrow,
        time: "15:00",
        duration: 60,
        serviceId: "srv-corte-barba",
        serviceName: "Corte + Barba Completa",
        price: 40000,
        clientName: "Mateo Restrepo",
        clientPhone: "3189876543",
        notes: "Cita de ejemplo (puedes editarla o borrarla)",
        status: "confirmada",
        calendarEventId: "",
        createdAt: new Date().toISOString()
      }
    ];
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(demo));
    return demo;
  }

  function saveLocalBookings(bookings) {
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
  }

  function computeAvailableSlots(dateStr, durationMin, config, busyIntervals) {
    const d = parseDateISO(dateStr);
    const dayCfg = (config.hours || {})[String(d.getDay())];
    if (!dayCfg || !dayCfg.open) {
      return { closed: true, slots: [] };
    }

    const startMin = timeToMinutes(dayCfg.start);
    const endMin = timeToMinutes(dayCfg.end);
    const step = Math.max(15, Number(config.slotInterval) || 30);
    const dur = Math.max(15, Number(durationMin) || 30);

    const now = new Date();
    const isToday = dateStr === formatDateISO(now);
    const minLeadTime = now.getHours() * 60 + now.getMinutes() + 15;

    const slots = [];
    for (let t = startMin; t + dur <= endMin; t += step) {
      const timeStr = minutesToTime(t);
      const slotEnd = t + dur;
      let available = true;

      if (isToday && t < minLeadTime) {
        available = false;
      }

      if (available && Array.isArray(busyIntervals)) {
        for (const b of busyIntervals) {
          if (t < b.end && slotEnd > b.start) {
            available = false;
            break;
          }
        }
      }

      slots.push({ time: timeStr, available });
    }

    return { closed: false, slots };
  }

  // ---------- Network Layer (Google Apps Script) ----------
  async function callGas(action, payload = {}, method = "POST") {
    const url = getScriptUrl();
    if (!url) throw new Error("No hay URL de Google Apps Script configurada.");

    if (method === "GET") {
      const params = new URLSearchParams({ action, _t: String(Date.now()) });
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined && v !== null) params.set(k, String(v));
      });
      const res = await fetch(`${url}?${params.toString()}`, { method: "GET", cache: "no-store" });
      if (!res.ok) throw new Error(`Error de red (${res.status})`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error en Google Apps Script.");
      return data;
    }

    // text/plain evita preflight CORS con Google Apps Script Web Apps
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload })
    });
    if (!res.ok) throw new Error(`Error de red (${res.status})`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Error en Google Apps Script.");
    return data;
  }

  function normalizeLegacyBranding(cfg) {
    if (!cfg || typeof cfg !== "object") return cfg;
    const out = { ...cfg };
    const normName = String(out.businessName || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (!normName || normName === "barberia lozano") {
      out.businessName = "The Guetto House";
    }
    const normBarber = String(out.barberName || "").trim().toLowerCase();
    if (!normBarber || normBarber === "barbero principal") {
      out.barberName = "Emmanuel Lozano";
    }
    return out;
  }

  // ---------- Unified API ----------
  const API = {
    isLiveMode,
    getScriptUrl,
    setScriptUrlOverride,

    async getPublicData() {
      if (isLiveMode()) {
        const res = await callGas("getPublicData", {}, "GET");
        return {
          mode: "live",
          config: normalizeLegacyBranding(res.config),
          services: res.services
        };
      }
      const cfg = normalizeLegacyBranding(loadLocalConfig());
      const { adminPin, ...publicCfg } = cfg;
      return {
        mode: "demo",
        config: publicCfg,
        services: loadLocalServices().filter((s) => s.active !== false)
      };
    },

    async getSlots(dateStr, durationMin) {
      if (isLiveMode()) {
        const res = await callGas("getSlots", { date: dateStr, duration: durationMin }, "GET");
        return { closed: Boolean(res.closed), slots: res.slots || [] };
      }
      const cfg = loadLocalConfig();
      const bookings = loadLocalBookings().filter(
        (b) => b.date === dateStr && b.status !== "cancelada"
      );
      const busy = bookings.map((b) => {
        const s = timeToMinutes(b.time);
        return { start: s, end: s + (Number(b.duration) || 30) };
      });
      return computeAvailableSlots(dateStr, durationMin, cfg, busy);
    },

    async createBooking(input) {
      if (isLiveMode()) {
        const res = await callGas("createBooking", { booking: input }, "POST");
        return res.booking;
      }

      const cfg = loadLocalConfig();
      const services = loadLocalServices();
      const srv = services.find((s) => s.id === input.serviceId);
      if (!srv) throw new Error("Servicio no encontrado.");

      const duration = Number(input.duration || srv.duration || 30);
      const price = Number(input.price != null ? input.price : srv.price || 0);
      const serviceName = input.serviceName || srv.name;

      const bookings = loadLocalBookings();
      const reqStart = timeToMinutes(input.time);
      const reqEnd = reqStart + duration;

      const conflict = bookings.find((b) => {
        if (b.date !== input.date || b.status === "cancelada") return false;
        const bStart = timeToMinutes(b.time);
        const bEnd = bStart + (Number(b.duration) || 30);
        return reqStart < bEnd && reqEnd > bStart;
      });
      if (conflict) {
        throw new Error("Ese horario acaba de ser reservado. Por favor elige otra hora.");
      }

      const created = {
        id: "BL-" + Math.floor(1000 + Math.random() * 9000),
        date: input.date,
        time: input.time,
        duration,
        serviceId: srv.id,
        serviceName,
        price,
        clientName: input.clientName.trim(),
        clientPhone: input.clientPhone.trim(),
        notes: (input.notes || "").trim(),
        status: "confirmada",
        calendarEventId: "",
        createdAt: new Date().toISOString()
      };
      bookings.push(created);
      saveLocalBookings(bookings);
      return created;
    },

    // --- Admin Actions ---
    async verifyAdminPin(pin) {
      if (isLiveMode()) {
        await callGas("verifyPin", { pin }, "POST");
        return true;
      }
      const cfg = loadLocalConfig();
      if (String(pin) !== String(cfg.adminPin || "1234")) {
        throw new Error("PIN incorrecto.");
      }
      return true;
    },

    async getAdminData(pin) {
      if (isLiveMode()) {
        const res = await callGas("getAdminData", { pin }, "POST");
        return {
          mode: "live",
          config: normalizeLegacyBranding(res.config),
          services: res.services || [],
          bookings: res.bookings || []
        };
      }
      const cfg = normalizeLegacyBranding(loadLocalConfig());
      if (String(pin) !== String(cfg.adminPin || "1234")) {
        throw new Error("PIN incorrecto.");
      }
      return {
        mode: "demo",
        config: cfg,
        services: loadLocalServices(),
        bookings: loadLocalBookings()
      };
    },

    async adminSaveBooking(pin, booking) {
      if (isLiveMode()) {
        const action = booking.id ? "adminUpdateBooking" : "adminCreateBooking";
        const res = await callGas(action, { pin, booking }, "POST");
        return res.booking;
      }
      await this.verifyAdminPin(pin);
      const bookings = loadLocalBookings();
      const services = loadLocalServices();
      const srv = services.find((s) => s.id === booking.serviceId);

      const record = {
        id: booking.id || "BL-" + Math.floor(1000 + Math.random() * 9000),
        date: booking.date,
        time: booking.time,
        duration: Number(booking.duration || (srv && srv.duration) || 30),
        serviceId: booking.serviceId || (srv && srv.id) || "",
        serviceName: booking.serviceName || (srv && srv.name) || "Servicio",
        price: Number(booking.price != null ? booking.price : (srv && srv.price) || 0),
        clientName: String(booking.clientName || "").trim(),
        clientPhone: String(booking.clientPhone || "").trim(),
        notes: String(booking.notes || "").trim(),
        status: booking.status || "confirmada",
        calendarEventId: booking.calendarEventId || "",
        createdAt: booking.createdAt || new Date().toISOString()
      };

      const idx = bookings.findIndex((b) => b.id === record.id);
      if (idx >= 0) {
        bookings[idx] = record;
      } else {
        bookings.push(record);
      }
      saveLocalBookings(bookings);
      return record;
    },

    async adminDeleteBooking(pin, id) {
      if (isLiveMode()) {
        await callGas("adminDeleteBooking", { pin, id }, "POST");
        return true;
      }
      await this.verifyAdminPin(pin);
      const bookings = loadLocalBookings().filter((b) => b.id !== id);
      saveLocalBookings(bookings);
      return true;
    },

    async adminSaveServices(pin, services) {
      if (isLiveMode()) {
        const res = await callGas("saveServices", { pin, services }, "POST");
        return res.services;
      }
      await this.verifyAdminPin(pin);
      saveLocalServices(services);
      return services;
    },

    async adminSaveConfig(pin, config) {
      if (isLiveMode()) {
        const res = await callGas("saveConfig", { pin, config }, "POST");
        return normalizeLegacyBranding(res.config);
      }
      await this.verifyAdminPin(pin);
      const current = loadLocalConfig();
      const merged = { ...current, ...config };
      saveLocalConfig(merged);
      return normalizeLegacyBranding(merged);
    },

    async adminChangePin(pin, newPin) {
      if (isLiveMode()) {
        await callGas("changePin", { pin, newPin }, "POST");
        return true;
      }
      await this.verifyAdminPin(pin);
      const current = loadLocalConfig();
      current.adminPin = String(newPin);
      saveLocalConfig(current);
      return true;
    },

    async testConnection(url) {
      const clean = (url || "").trim();
      if (!clean) throw new Error("Ingresa la URL del Web App primero.");
      const res = await fetch(`${clean}?action=ping`, { method: "GET" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Respuesta inválida.");
      return data;
    }
  };

  window.BarberiaIcons = BARBER_ICONS;
  window.BarberiaAPI = API;
  window.BarberiaUtils = {
    DAY_NAMES,
    DAY_SHORT,
    MONTH_SHORT,
    BARBER_ICONS,
    inferIconId,
    renderBarberIcon,
    getBlockedDateInfo,
    formatDateISO,
    parseDateISO,
    addDays,
    timeToMinutes,
    minutesToTime,
    formatTime12h,
    formatDatePretty,
    formatDuration,
    parsePriceInput,
    formatMoney,
    cleanPhone,
    buildWhatsAppUrl,
    buildGoogleCalendarClientUrl,
    extractMapsEmbedSrc,
    escapeHtml,
    showToast
  };
})();
