/**
 * BACKEND GRATUITO PARA BARBERÍA LOZANO
 * Google Sheets (Base de datos) + Google Calendar (Sincronización automática)
 *
 * Cómo instalarlo (2 minutos):
 * 1. Inicia sesión en el Gmail de la barbería.
 * 2. Entra a https://script.google.com y haz clic en "Nuevo proyecto".
 * 3. Borra el código que aparece y pega TODO este archivo.
 * 4. Guarda (Ctrl+S) con el nombre "Barberia Lozano API".
 * 5. Haz clic en "Implementar" -> "Nueva implementación" -> Tipo: "Aplicación web".
 *    - Ejecutar como: "Yo"
 *    - Quién tiene acceso: "Cualquier persona"
 * 6. Autoriza los permisos de Google Calendar y Google Sheets.
 * 7. Copia la URL de la aplicación web y pégala en config.js (SCRIPT_URL)
 *    y/o en el Panel Admin -> Google Calendar.
 */

var DEFAULT_PIN = "1234";

var DEFAULT_CONFIG = {
  businessName: "The Ghetto House",
  tagline: "Cortes clásicos, fades precisos y barba impecable.",
  barberName: "Emmanuel Lozano",
  phone: "573234562313",
  address: "Cra. 24d #42a-136, Asturias",
  city: "Cali, Valle del Cauca",
  mapsUrl: "https://maps.app.goo.gl/Zawr9DG6FraCbkmYA?g_st=aw",
  mapsEmbedUrl: "https://maps.google.com/maps?q=Cra.+24d+%2342a-136,+Asturias,+Cali,+Valle+del+Cauca&t=&z=16&ie=UTF8&iwloc=&output=embed",
  currency: "$",
  currencyLocale: "es-CO",
  slotInterval: 60,
  advanceDays: 21,
  hours: {
    "0": { open: false, start: "09:00", end: "15:00" },
    "1": { open: true,  start: "09:00", end: "19:30" },
    "2": { open: true,  start: "09:00", end: "19:30" },
    "3": { open: true,  start: "09:00", end: "19:30" },
    "4": { open: true,  start: "09:00", end: "19:30" },
    "5": { open: true,  start: "09:00", end: "20:00" },
    "6": { open: true,  start: "08:30", end: "20:00" }
  }
};

var DEFAULT_SERVICES = [
  { id: "srv-corte", name: "Corte Clásico / Fade", description: "Asesoría, corte a tijera o máquina, perfilado y lavado.", price: 25000, duration: 30, active: true },
  { id: "srv-corte-barba", name: "Corte + Barba Completa", description: "Corte personalizado + diseño de barba con toalla caliente.", price: 40000, duration: 60, active: true },
  { id: "srv-barba", name: "Perfilado y Diseño de Barba", description: "Afeitado con navaja, hidratación y bálsamo.", price: 18000, duration: 30, active: true },
  { id: "srv-nino", name: "Corte Niño", description: "Corte cómodo y rápido para menores de 12 años.", price: 20000, duration: 30, active: true },
  { id: "srv-cejas", name: "Perfilado de Cejas", description: "Limpieza natural con navaja o cuchilla.", price: 8000, duration: 15, active: true }
];

// ---------- HTTP Entrypoints ----------
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = params.action || "ping";

    if (action === "ping") {
      var cal = CalendarApp.getDefaultCalendar();
      return jsonResponse({
        ok: true,
        message: "API Barbería Lozano activa",
        calendarName: cal ? cal.getName() : "Principal",
        timezone: Session.getScriptTimeZone()
      });
    }

    if (action === "getPublicData") {
      return jsonResponse({
        ok: true,
        config: getPublicConfig_(),
        services: getServices_().filter(function (s) { return s.active !== false; })
      });
    }

    if (action === "getSlots") {
      var dateStr = params.date;
      var duration = Number(params.duration) || 30;
      if (!dateStr) return jsonResponse({ ok: false, error: "Falta parámetro date." });
      var result = computeSlots_(dateStr, duration);
      return jsonResponse({ ok: true, closed: result.closed, slots: result.slots });
    }

    return jsonResponse({ ok: false, error: "Acción GET no reconocida: " + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var body = JSON.parse(raw);
    var action = body.action || "";

    if (action === "createBooking") {
      var created = createPublicBooking_(body.booking || {});
      return jsonResponse({ ok: true, booking: created });
    }

    if (action === "verifyPin") {
      assertAdminPin_(body.pin);
      return jsonResponse({ ok: true });
    }

    if (action === "getAdminData") {
      assertAdminPin_(body.pin);
      return jsonResponse({
        ok: true,
        config: getPublicConfig_(),
        services: getServices_(),
        bookings: getBookings_()
      });
    }

    if (action === "adminCreateBooking") {
      assertAdminPin_(body.pin);
      var bCreated = createBookingInternal_(body.booking || {}, true);
      return jsonResponse({ ok: true, booking: bCreated });
    }

    if (action === "adminUpdateBooking") {
      assertAdminPin_(body.pin);
      var bUpdated = updateBookingInternal_(body.booking || {});
      return jsonResponse({ ok: true, booking: bUpdated });
    }

    if (action === "adminDeleteBooking") {
      assertAdminPin_(body.pin);
      deleteBookingInternal_(body.id);
      return jsonResponse({ ok: true });
    }

    if (action === "saveServices") {
      assertAdminPin_(body.pin);
      var savedServices = saveServices_(body.services || []);
      return jsonResponse({ ok: true, services: savedServices });
    }

    if (action === "saveConfig") {
      assertAdminPin_(body.pin);
      var savedCfg = saveConfig_(body.config || {});
      return jsonResponse({ ok: true, config: savedCfg });
    }

    if (action === "changePin") {
      assertAdminPin_(body.pin);
      var newPin = String(body.newPin || "").trim();
      if (newPin.length < 4) throw new Error("El PIN debe tener al menos 4 dígitos.");
      setConfigKey_("adminPin", newPin);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: "Acción POST no reconocida: " + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err.message || err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------- Spreadsheet Bootstrap ----------
function getSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    ensureSheets_(active);
    return active;
  }

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty("SPREADSHEET_ID");
  if (savedId) {
    try {
      var ss = SpreadsheetApp.openById(savedId);
      ensureSheets_(ss);
      return ss;
    } catch (e) {
      // Si fue borrado, se crea uno nuevo abajo
    }
  }

  var created = SpreadsheetApp.create("Barbería Lozano - Agenda y Citas");
  props.setProperty("SPREADSHEET_ID", created.getId());
  ensureSheets_(created);
  return created;
}

function ensureSheets_(ss) {
  var citas = ss.getSheetByName("Citas");
  if (!citas) {
    citas = ss.insertSheet("Citas");
    citas.appendRow([
      "id", "date", "time", "duration", "serviceId", "serviceName",
      "price", "clientName", "clientPhone", "notes", "status",
      "calendarEventId", "createdAt"
    ]);
    citas.setFrozenRows(1);
  }

  var servicios = ss.getSheetByName("Servicios");
  if (!servicios) {
    servicios = ss.insertSheet("Servicios");
    servicios.appendRow(["id", "name", "description", "price", "duration", "active"]);
    servicios.setFrozenRows(1);
    DEFAULT_SERVICES.forEach(function (s) {
      servicios.appendRow([s.id, s.name, s.description, s.price, s.duration, s.active]);
    });
  }

  var configSheet = ss.getSheetByName("Config");
  if (!configSheet) {
    configSheet = ss.insertSheet("Config");
    configSheet.appendRow(["key", "value"]);
    configSheet.setFrozenRows(1);
    configSheet.appendRow(["config", JSON.stringify(DEFAULT_CONFIG)]);
    configSheet.appendRow(["adminPin", DEFAULT_PIN]);
  }
}

// ---------- Config & PIN ----------
function getConfigMap_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Config");
  var values = sheet.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < values.length; i++) {
    if (values[i][0]) map[String(values[i][0])] = String(values[i][1] || "");
  }
  return map;
}

function setConfigKey_(key, value) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Config");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(key)) {
      sheet.getRange(i + 1, 2).setValue(String(value));
      return;
    }
  }
  sheet.appendRow([String(key), String(value)]);
}

function getPublicConfig_() {
  var map = getConfigMap_();
  try {
    var parsed = JSON.parse(map.config || "{}");
    var merged = Object.assign({}, DEFAULT_CONFIG, parsed);
    merged.hours = Object.assign({}, DEFAULT_CONFIG.hours, parsed.hours || {});
    return merged;
  } catch (e) {
    return DEFAULT_CONFIG;
  }
}

function saveConfig_(newCfg) {
  var current = getPublicConfig_();
  var merged = Object.assign({}, current, newCfg);
  if (newCfg.hours) {
    merged.hours = Object.assign({}, current.hours, newCfg.hours);
  }
  setConfigKey_("config", JSON.stringify(merged));
  return merged;
}

function assertAdminPin_(pin) {
  var map = getConfigMap_();
  var expected = map.adminPin || DEFAULT_PIN;
  if (String(pin || "") !== String(expected)) {
    throw new Error("PIN de administrador incorrecto.");
  }
}

// ---------- Services ----------
function getServices_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Servicios");
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[0]) continue;
    list.push({
      id: String(r[0]),
      name: String(r[1] || ""),
      description: String(r[2] || ""),
      price: Number(r[3]) || 0,
      duration: Number(r[4]) || 30,
      active: r[5] !== false && String(r[5]).toLowerCase() !== "false"
    });
  }
  return list;
}

function saveServices_(services) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Servicios");
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.deleteRows(2, lastRow - 1);
  }
  services.forEach(function (s, idx) {
    sheet.appendRow([
      s.id || ("srv-" + Date.now() + "-" + idx),
      String(s.name || "Servicio"),
      String(s.description || ""),
      Number(s.price) || 0,
      Number(s.duration) || 30,
      s.active !== false
    ]);
  });
  return getServices_();
}

// ---------- Bookings & Google Calendar ----------
function getBookings_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Citas");
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[0]) continue;
    list.push({
      id: String(r[0]),
      date: formatCellDate_(r[1]),
      time: formatCellTime_(r[2]),
      duration: Number(r[3]) || 30,
      serviceId: String(r[4] || ""),
      serviceName: String(r[5] || ""),
      price: Number(r[6]) || 0,
      clientName: String(r[7] || ""),
      clientPhone: String(r[8] || ""),
      notes: String(r[9] || ""),
      status: String(r[10] || "confirmada"),
      calendarEventId: String(r[11] || ""),
      createdAt: String(r[12] || "")
    });
  }
  return list;
}

function formatCellDate_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(val || "").slice(0, 10);
}

function formatCellTime_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "HH:mm");
  }
  var s = String(val || "");
  if (/^\d{1,2}:\d{2}/.test(s)) {
    var parts = s.split(":");
    return ("0" + parts[0]).slice(-2) + ":" + ("0" + parts[1]).slice(-2);
  }
  return "09:00";
}

function parseDateTime_(dateStr, timeStr) {
  var d = String(dateStr).split("-").map(Number);
  var t = String(timeStr).split(":").map(Number);
  return new Date(d[0], d[1] - 1, d[2], t[0] || 0, t[1] || 0, 0, 0);
}

function timeToMin_(hhmm) {
  var p = String(hhmm || "00:00").split(":").map(Number);
  return (p[0] || 0) * 60 + (p[1] || 0);
}

function minToTime_(mins) {
  var h = Math.floor(mins / 60);
  var m = mins % 60;
  return ("0" + h).slice(-2) + ":" + ("0" + m).slice(-2);
}

function getBusyIntervalsForDate_(dateStr) {
  var busy = [];

  // 1) Citas guardadas en la hoja
  var bookings = getBookings_();
  bookings.forEach(function (b) {
    if (b.date === dateStr && b.status !== "cancelada") {
      var s = timeToMin_(b.time);
      busy.push({ start: s, end: s + (Number(b.duration) || 30) });
    }
  });

  // 2) Eventos del Google Calendar del barbero (bloqueo automático)
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var parts = dateStr.split("-").map(Number);
    var dayDate = new Date(parts[0], parts[1] - 1, parts[2]);
    var events = cal.getEventsForDay(dayDate);
    events.forEach(function (ev) {
      if (ev.isAllDayEvent()) {
        var titleUp = String(ev.getTitle() || "").toUpperCase();
        if (titleUp.indexOf("CERRADO") !== -1 || titleUp.indexOf("BLOQUEADO") !== -1) {
          busy.push({ start: 0, end: 24 * 60 });
        }
        return;
      }
      var st = ev.getStartTime();
      var en = ev.getEndTime();
      var sMin = st.getHours() * 60 + st.getMinutes();
      var eMin = en.getHours() * 60 + en.getMinutes();
      if (eMin <= sMin) eMin = 24 * 60;
      busy.push({ start: sMin, end: eMin });
    });
  } catch (e) {
    // Si falla lectura de calendario, sigue usando las citas de la hoja
  }

  return busy;
}

function computeSlots_(dateStr, durationMin) {
  var cfg = getPublicConfig_();
  var parts = dateStr.split("-").map(Number);
  var dayObj = new Date(parts[0], parts[1] - 1, parts[2]);
  var dayCfg = (cfg.hours || {})[String(dayObj.getDay())];

  if (!dayCfg || !dayCfg.open) {
    return { closed: true, slots: [] };
  }

  var startMin = timeToMin_(dayCfg.start);
  var endMin = timeToMin_(dayCfg.end);
  var step = Math.max(15, Number(cfg.slotInterval) || 30);
  var dur = Math.max(15, Number(durationMin) || 30);
  var busy = getBusyIntervalsForDate_(dateStr);

  var now = new Date();
  var todayStr = Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyy-MM-dd");
  var isToday = dateStr === todayStr;
  var minLead = now.getHours() * 60 + now.getMinutes() + 15;

  var slots = [];
  for (var t = startMin; t + dur <= endMin; t += step) {
    var slotEnd = t + dur;
    var available = true;
    if (isToday && t < minLead) available = false;
    if (available) {
      for (var i = 0; i < busy.length; i++) {
        if (t < busy[i].end && slotEnd > busy[i].start) {
          available = false;
          break;
        }
      }
    }
    slots.push({ time: minToTime_(t), available: available });
  }

  return { closed: false, slots: slots };
}

function createPublicBooking_(input) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return createBookingInternal_(input, false);
  } finally {
    lock.releaseLock();
  }
}

function createBookingInternal_(input, isAdmin) {
  if (!input.date || !input.time || !input.clientName || !input.clientPhone) {
    throw new Error("Faltan datos obligatorios (fecha, hora, nombre o celular).");
  }

  var services = getServices_();
  var srv = null;
  for (var i = 0; i < services.length; i++) {
    if (services[i].id === input.serviceId) {
      srv = services[i];
      break;
    }
  }
  if (!srv && !isAdmin) throw new Error("Servicio no válido.");

  var duration = Number(input.duration || (srv && srv.duration) || 30);
  var price = Number(input.price != null ? input.price : (srv ? srv.price : 0));
  var serviceName = input.serviceName || (srv ? srv.name : "Servicio");

  if (!isAdmin) {
    var busy = getBusyIntervalsForDate_(input.date);
    var reqStart = timeToMin_(input.time);
    var reqEnd = reqStart + duration;
    for (var j = 0; j < busy.length; j++) {
      if (reqStart < busy[j].end && reqEnd > busy[j].start) {
        throw new Error("Ese horario acaba de ocuparse. Por favor selecciona otra hora.");
      }
    }
  }

  var booking = {
    id: "BL-" + Math.floor(1000 + Math.random() * 9000),
    date: String(input.date),
    time: formatCellTime_(input.time),
    duration: duration,
    serviceId: input.serviceId || (srv ? srv.id : ""),
    serviceName: serviceName,
    price: price,
    clientName: String(input.clientName).trim(),
    clientPhone: String(input.clientPhone).trim(),
    notes: String(input.notes || "").trim(),
    status: input.status || "confirmada",
    calendarEventId: "",
    createdAt: new Date().toISOString()
  };

  if (booking.status !== "cancelada") {
    booking.calendarEventId = syncCalendarEvent_(booking, null);
  }

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Citas");
  sheet.appendRow([
    booking.id,
    "'" + booking.date,
    "'" + booking.time,
    booking.duration,
    booking.serviceId,
    booking.serviceName,
    booking.price,
    booking.clientName,
    "'" + booking.clientPhone,
    booking.notes,
    booking.status,
    booking.calendarEventId,
    booking.createdAt
  ]);

  return booking;
}

function updateBookingInternal_(input) {
  if (!input.id) throw new Error("Falta el ID de la cita.");
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Citas");
  var rows = sheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(input.id)) {
      var prevEventId = String(rows[i][11] || "");
      var createdAt = String(rows[i][12] || new Date().toISOString());
      var updated = {
        id: String(input.id),
        date: String(input.date),
        time: formatCellTime_(input.time),
        duration: Number(input.duration) || 30,
        serviceId: String(input.serviceId || ""),
        serviceName: String(input.serviceName || "Servicio"),
        price: Number(input.price) || 0,
        clientName: String(input.clientName || "").trim(),
        clientPhone: String(input.clientPhone || "").trim(),
        notes: String(input.notes || "").trim(),
        status: String(input.status || "confirmada"),
        calendarEventId: prevEventId,
        createdAt: createdAt
      };

      if (updated.status === "cancelada") {
        deleteCalendarEvent_(prevEventId);
        updated.calendarEventId = "";
      } else {
        updated.calendarEventId = syncCalendarEvent_(updated, prevEventId);
      }

      sheet.getRange(i + 1, 1, 1, 13).setValues([[
        updated.id,
        "'" + updated.date,
        "'" + updated.time,
        updated.duration,
        updated.serviceId,
        updated.serviceName,
        updated.price,
        updated.clientName,
        "'" + updated.clientPhone,
        updated.notes,
        updated.status,
        updated.calendarEventId,
        updated.createdAt
      ]]);

      return updated;
    }
  }
  throw new Error("No se encontró la cita con ID " + input.id);
}

function deleteBookingInternal_(id) {
  if (!id) throw new Error("Falta el ID de la cita.");
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName("Citas");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(id)) {
      var eventId = String(rows[i][11] || "");
      deleteCalendarEvent_(eventId);
      sheet.deleteRow(i + 1);
      return;
    }
  }
}

function syncCalendarEvent_(booking, existingEventId) {
  var cfg = getPublicConfig_();
  var cal = CalendarApp.getDefaultCalendar();
  var start = parseDateTime_(booking.date, booking.time);
  var end = new Date(start.getTime() + (Number(booking.duration) || 30) * 60000);
  var title = "💈 " + booking.serviceName + " - " + booking.clientName;
  var description = [
    "Código: " + booking.id,
    "Cliente: " + booking.clientName,
    "Teléfono / WhatsApp: " + booking.clientPhone,
    "Servicio: " + booking.serviceName,
    "Valor: " + (cfg.currency || "$") + booking.price,
    "Estado: " + booking.status,
    booking.notes ? "Notas: " + booking.notes : ""
  ].filter(Boolean).join("\n");
  var location = [cfg.address, cfg.city].filter(Boolean).join(", ");

  if (existingEventId) {
    try {
      var ev = cal.getEventById(existingEventId);
      if (ev) {
        ev.setTime(start, end);
        ev.setTitle(title);
        ev.setDescription(description);
        ev.setLocation(location);
        return ev.getId();
      }
    } catch (e) {
      // Si el evento fue borrado manualmente del calendario, se crea de nuevo abajo
    }
  }

  var created = cal.createEvent(title, start, end, {
    description: description,
    location: location
  });
  return created.getId();
}

function deleteCalendarEvent_(eventId) {
  if (!eventId) return;
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var ev = cal.getEventById(eventId);
    if (ev) ev.deleteEvent();
  } catch (e) {
    // Ya estaba eliminado
  }
}
