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
          config: res.config,
          services: res.services
        };
      }
      const cfg = loadLocalConfig();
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
          config: res.config,
          services: res.services || [],
          bookings: res.bookings || []
        };
      }
      const cfg = loadLocalConfig();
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
        return res.config;
      }
      await this.verifyAdminPin(pin);
      const current = loadLocalConfig();
      const merged = { ...current, ...config };
      saveLocalConfig(merged);
      return merged;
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

  window.BarberiaAPI = API;
  window.BarberiaUtils = {
    DAY_NAMES,
    DAY_SHORT,
    MONTH_SHORT,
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
