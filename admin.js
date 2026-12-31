/**
 * Lógica del Panel del Barbero (admin.html).
 * Incluye agendamiento rápido de citas recibidas por WhatsApp o presencial,
 * consulta en vivo de horarios disponibles en Google Calendar y envío rápido de confirmación.
 */
(function () {
  const API = window.BarberiaAPI;
  const U = window.BarberiaUtils;

  const SESSION_PIN_KEY = "barberia_admin_session_pin";

  const state = {
    pin: "",
    mode: "demo",
    config: null,
    services: [],
    bookings: [],
    filterRange: "upcoming",
    filterDate: "",
    filterSearch: ""
  };

  const els = {
    adminBrandName: document.getElementById("adminBrandName"),
    logoutBtn: document.getElementById("logoutBtn"),
    pinGate: document.getElementById("pinGate"),
    pinForm: document.getElementById("pinForm"),
    pinInput: document.getElementById("pinInput"),
    pinSubmitBtn: document.getElementById("pinSubmitBtn"),
    adminApp: document.getElementById("adminApp"),
    adminModeBanner: document.getElementById("adminModeBanner"),
    quickWhatsappBookingBtn: document.getElementById("quickWhatsappBookingBtn"),
    fabNewBooking: document.getElementById("fabNewBooking"),
    statToday: document.getElementById("statToday"),
    statUpcoming: document.getElementById("statUpcoming"),
    statRevenueToday: document.getElementById("statRevenueToday"),
    statSync: document.getElementById("statSync"),
    filterDate: document.getElementById("filterDate"),
    filterSearch: document.getElementById("filterSearch"),
    refreshBtn: document.getElementById("refreshBtn"),
    newBookingBtn: document.getElementById("newBookingBtn"),
    bookingsList: document.getElementById("bookingsList"),
    addServiceBtn: document.getElementById("addServiceBtn"),
    saveServicesBtn: document.getElementById("saveServicesBtn"),
    servicesEditorList: document.getElementById("servicesEditorList"),
    businessForm: document.getElementById("businessForm"),
    hoursEditor: document.getElementById("hoursEditor"),
    blkStart: document.getElementById("blkStart"),
    blkEnd: document.getElementById("blkEnd"),
    blkReason: document.getElementById("blkReason"),
    addBlockedDateBtn: document.getElementById("addBlockedDateBtn"),
    blockedDatesList: document.getElementById("blockedDatesList"),
    scriptUrlInput: document.getElementById("scriptUrlInput"),
    testScriptBtn: document.getElementById("testScriptBtn"),
    saveScriptBtn: document.getElementById("saveScriptBtn"),
    clearScriptBtn: document.getElementById("clearScriptBtn"),
    changePinForm: document.getElementById("changePinForm"),
    newPinInput: document.getElementById("newPinInput"),
    modalBackdrop: document.getElementById("bookingModalBackdrop"),
    modalTitle: document.getElementById("bookingModalTitle"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    cancelModalBtn: document.getElementById("cancelModalBtn"),
    modalBookingForm: document.getElementById("modalBookingForm"),
    saveModalBookingBtn: document.getElementById("saveModalBookingBtn"),
    mQuickSlots: document.getElementById("mQuickSlots"),
    mSlotsStatus: document.getElementById("mSlotsStatus"),
    waConfirmBackdrop: document.getElementById("waConfirmBackdrop"),
    waConfirmSummary: document.getElementById("waConfirmSummary"),
    waSendClientBtn: document.getElementById("waSendClientBtn"),
    waCloseBtn: document.getElementById("waCloseBtn")
  };

  // ---------- Auth ----------
  async function tryAutoLogin() {
    const savedPin = sessionStorage.getItem(SESSION_PIN_KEY);
    if (!savedPin) return;
    try {
      await loginWithPin(savedPin, true);
    } catch {
      sessionStorage.removeItem(SESSION_PIN_KEY);
    }
  }

  async function loginWithPin(pin, silent = false) {
    els.pinSubmitBtn.disabled = true;
    els.pinSubmitBtn.textContent = "Verificando...";
    try {
      const data = await API.getAdminData(pin);
      state.pin = pin;
      state.mode = data.mode;
      state.config = data.config;
      state.services = data.services || [];
      state.bookings = data.bookings || [];
      sessionStorage.setItem(SESSION_PIN_KEY, pin);

      els.pinGate.classList.add("hidden");
      els.adminApp.classList.remove("hidden");
      els.logoutBtn.classList.remove("hidden");
      els.fabNewBooking.classList.remove("hidden");

      renderAll();
      if (window.location.hash === "#nueva") {
        openBookingModal(null);
      }
      if (!silent) U.showToast("Bienvenido al Panel del Barbero", "success");
    } catch (err) {
      if (!silent) U.showToast(err.message || "PIN incorrecto", "error");
      throw err;
    } finally {
      els.pinSubmitBtn.disabled = false;
      els.pinSubmitBtn.textContent = "Entrar al Panel";
    }
  }

  async function refreshData() {
    if (!state.pin) return;
    els.refreshBtn.disabled = true;
    try {
      const data = await API.getAdminData(state.pin);
      state.mode = data.mode;
      state.config = data.config;
      state.services = data.services || [];
      state.bookings = data.bookings || [];
      renderAll();
      U.showToast("Agenda actualizada", "success");
    } catch (err) {
      U.showToast("Error al actualizar: " + err.message, "error");
    } finally {
      els.refreshBtn.disabled = false;
    }
  }

  // ---------- Render All ----------
  function renderAll() {
    const cfg = state.config;
    els.adminBrandName.textContent = `Panel Barbero · ${cfg.businessName}`;

    if (state.mode === "live") {
      els.adminModeBanner.className = "mode-banner live";
      els.adminModeBanner.innerHTML =
        '<span>✅ <strong>Conectado a Google Calendar y Google Sheets:</strong> cualquier cita que agregues o modifiques aquí se sincroniza automáticamente.</span>';
      els.statSync.textContent = "Conectado ✓";
    } else {
      els.adminModeBanner.className = "mode-banner demo";
      els.adminModeBanner.innerHTML =
        '<span>⚠️ <strong>Modo Demo Local:</strong> conecta tu Google Apps Script en la pestaña <strong>Google Calendar y PIN</strong>.</span>';
      els.statSync.textContent = "Modo Demo";
    }

    renderStats();
    renderBookings();
    renderServicesEditor();
    renderBusinessForm();
    els.scriptUrlInput.value = API.getScriptUrl();
  }

  function renderStats() {
    const today = U.formatDateISO(new Date());
    const todayActive = state.bookings.filter(
      (b) => b.date === today && b.status !== "cancelada"
    );
    const upcoming = state.bookings.filter(
      (b) => b.date >= today && b.status === "confirmada"
    );
    const revenueToday = todayActive.reduce((acc, b) => acc + (Number(b.price) || 0), 0);

    els.statToday.textContent = String(todayActive.length);
    els.statUpcoming.textContent = String(upcoming.length);
    els.statRevenueToday.textContent = U.formatMoney(revenueToday, state.config);
  }

  function formatClientPhoneForWa(phone) {
    const digits = U.cleanPhone(phone);
    if (!digits) return "";
    // Si es un celular colombiano de 10 dígitos empezando en 3, anteponer 57
    if (digits.length === 10 && digits.startsWith("3")) {
      return "57" + digits;
    }
    return digits;
  }

  function buildBarberConfirmMessage(booking) {
    const cfg = state.config;
    const maps = cfg.mapsUrl ? `\n📍 Ubicación: ${cfg.mapsUrl}` : "";
    return [
      `Hola ${booking.clientName} 👋, te confirmamos tu turno en *${cfg.businessName}*:`,
      `✂️ Servicio: ${booking.serviceName} (${U.formatMoney(booking.price, cfg)})`,
      `📅 Fecha: ${U.formatDatePretty(booking.date)}`,
      `🕒 Hora: ${U.formatTime12h(booking.time)}`,
      `🏠 Dirección: ${[cfg.address, cfg.city].filter(Boolean).join(", ")}${maps}`,
      `\n¡Te esperamos puntual! 💈`
    ].join("\n");
  }

  // ---------- Bookings List ----------
  function getFilteredBookings() {
    const today = U.formatDateISO(new Date());
    const q = state.filterSearch.trim().toLowerCase();

    return state.bookings
      .filter((b) => {
        if (state.filterDate) {
          if (b.date !== state.filterDate) return false;
        } else if (state.filterRange === "today") {
          if (b.date !== today) return false;
        } else if (state.filterRange === "upcoming") {
          if (b.date < today) return false;
        }

        if (q) {
          const hay = `${b.clientName} ${b.clientPhone} ${b.serviceName} ${b.id} ${b.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }

  function renderBookings() {
    document.querySelectorAll(".filter-range-btn").forEach((btn) => {
      const active = !state.filterDate && btn.dataset.range === state.filterRange;
      btn.classList.toggle("btn-primary", active);
      btn.classList.toggle("btn-secondary", !active);
    });

    const list = getFilteredBookings();
    if (!list.length) {
      els.bookingsList.innerHTML =
        '<div class="empty-state">No hay citas para este filtro. Usa <strong>"+ Agendar Cita WhatsApp"</strong> para agregar una manualmente.</div>';
      return;
    }

    els.bookingsList.innerHTML = list
      .map((b) => {
        const waUrl = U.buildWhatsAppUrl(
          formatClientPhoneForWa(b.clientPhone),
          buildBarberConfirmMessage(b)
        );
        const calTag = b.calendarEventId ? " · 📅 En Calendar" : "";

        return `
          <article class="booking-item">
            <div class="booking-main">
              <div class="booking-time-badge">
                <span>${U.formatDatePretty(b.date)}</span>
                <span>•</span>
                <span>${U.formatTime12h(b.time)} (${b.duration} min)</span>
                <span class="badge badge-${U.escapeHtml(b.status)}">${U.escapeHtml(b.status)}</span>
              </div>
              <div class="booking-client">${U.escapeHtml(b.clientName)} <span class="muted" style="font-weight:500; font-size:14px;">· ${U.escapeHtml(b.clientPhone)}</span></div>
              <div class="booking-meta">
                ✂️ ${U.escapeHtml(b.serviceName)} · <strong>${U.escapeHtml(U.formatMoney(b.price, state.config))}</strong> · Código ${U.escapeHtml(b.id)}${calTag}
                ${b.notes ? `<br/>📝 ${U.escapeHtml(b.notes)}` : ""}
              </div>
            </div>
            <div class="booking-actions">
              <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-success btn-sm" title="Enviar confirmación por WhatsApp">💬 Confirmar WA</a>
              <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${U.escapeHtml(b.id)}">Editar</button>
              ${b.status !== "completada" ? `<button type="button" class="btn btn-ghost btn-sm" data-status-id="${U.escapeHtml(b.id)}" data-next-status="completada">✓ Hecha</button>` : ""}
              ${b.status !== "cancelada" ? `<button type="button" class="btn btn-danger btn-sm" data-status-id="${U.escapeHtml(b.id)}" data-next-status="cancelada">Cancelar</button>` : ""}
              <button type="button" class="btn btn-ghost btn-sm" data-delete-id="${U.escapeHtml(b.id)}" title="Eliminar">🗑</button>
            </div>
          </article>
        `;
      })
      .join("");

    els.bookingsList.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = state.bookings.find((x) => x.id === btn.dataset.editId);
        if (b) openBookingModal(b);
      });
    });

    els.bookingsList.querySelectorAll("[data-status-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const b = state.bookings.find((x) => x.id === btn.dataset.statusId);
        if (!b) return;
        const nextStatus = btn.dataset.nextStatus;
        btn.disabled = true;
        try {
          const updated = await API.adminSaveBooking(state.pin, { ...b, status: nextStatus });
          const idx = state.bookings.findIndex((x) => x.id === b.id);
          if (idx >= 0) state.bookings[idx] = updated;
          renderStats();
          renderBookings();
          U.showToast(`Cita marcada como ${nextStatus}`, "success");
        } catch (err) {
          U.showToast("Error: " + err.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    els.bookingsList.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.deleteId;
        if (!confirm("¿Eliminar esta cita permanentemente (también se borrará de Google Calendar)?")) return;
        btn.disabled = true;
        try {
          await API.adminDeleteBooking(state.pin, id);
          state.bookings = state.bookings.filter((x) => x.id !== id);
          renderStats();
          renderBookings();
          U.showToast("Cita eliminada", "success");
        } catch (err) {
          U.showToast("Error al eliminar: " + err.message, "error");
        }
      });
    });
  }

  // ---------- Booking Modal with Live Free Slots ----------
  function populateModalServices(selectedId) {
    const select = document.getElementById("mService");
    select.innerHTML = state.services
      .map(
        (s) =>
          `<option value="${U.escapeHtml(s.id)}">${U.escapeHtml(s.name)} (${U.formatMoney(s.price, state.config)} · ${s.duration} min)</option>`
      )
      .join("");
    if (selectedId && state.services.some((s) => s.id === selectedId)) {
      select.value = selectedId;
    }
  }

  async function loadModalQuickSlots() {
    const dateStr = document.getElementById("mDate").value;
    const duration = Number(document.getElementById("mDuration").value) || 30;
    const currentTime = document.getElementById("mTime").value;
    if (!dateStr) return;

    els.mSlotsStatus.textContent = "Consultando...";
    els.mQuickSlots.innerHTML = '<div class="muted" style="grid-column:1/-1; font-size:13px;">Buscando espacios libres...</div>';

    try {
      const res = await API.getSlots(dateStr, duration);
      if (res.closed) {
        els.mSlotsStatus.textContent = "Día cerrado (igual puedes forzar hora manual abajo)";
        els.mQuickSlots.innerHTML = '<div class="muted" style="grid-column:1/-1; font-size:13px;">Este día aparece cerrado en horarios. Si deseas agendar igual, escribe la hora exacta abajo.</div>';
        return;
      }

      const slots = res.slots || [];
      const freeCount = slots.filter((s) => s.available).length;
      els.mSlotsStatus.textContent = `${freeCount} libres`;

      els.mQuickSlots.innerHTML = slots
        .map((s) => {
          const isSel = s.time === currentTime;
          return `
            <button type="button" class="slot-btn ${isSel ? "selected" : ""}" data-modal-time="${s.time}" ${s.available ? "" : "disabled"}>
              ${U.formatTime12h(s.time)}
            </button>
          `;
        })
        .join("");

      els.mQuickSlots.querySelectorAll("[data-modal-time]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.getElementById("mTime").value = btn.dataset.modalTime;
          els.mQuickSlots.querySelectorAll("[data-modal-time]").forEach((b) => {
            b.classList.toggle("selected", b === btn);
          });
        });
      });

      // Si es cita nueva y no hay hora válida aún, preseleccionar la primera libre
      if (!document.getElementById("mBookingId").value) {
        const firstFree = slots.find((s) => s.available);
        if (firstFree) {
          document.getElementById("mTime").value = firstFree.time;
          els.mQuickSlots.querySelectorAll("[data-modal-time]").forEach((b) => {
            b.classList.toggle("selected", b.dataset.modalTime === firstFree.time);
          });
        }
      }
    } catch (err) {
      els.mSlotsStatus.textContent = "Error al consultar";
      els.mQuickSlots.innerHTML = `<div class="muted" style="grid-column:1/-1; font-size:13px;">${U.escapeHtml(err.message)}</div>`;
    }
  }

  function openBookingModal(booking = null) {
    const isEdit = Boolean(booking);
    els.modalTitle.textContent = isEdit
      ? `Editar Cita (${booking.id})`
      : "Nueva Cita Manual (WhatsApp / Local)";
    populateModalServices(booking ? booking.serviceId : (state.services[0] && state.services[0].id));

    document.getElementById("mBookingId").value = isEdit ? booking.id : "";
    document.getElementById("mCalendarEventId").value = isEdit ? booking.calendarEventId || "" : "";
    document.getElementById("mClientName").value = isEdit ? booking.clientName : "";
    document.getElementById("mClientPhone").value = isEdit ? booking.clientPhone : "";
    document.getElementById("mDate").value = isEdit ? booking.date : U.formatDateISO(new Date());
    document.getElementById("mTime").value = isEdit ? booking.time : "10:00";
    document.getElementById("mStatus").value = isEdit ? booking.status : "confirmada";
    document.getElementById("mSource").value = isEdit ? "Web" : "WhatsApp";
    document.getElementById("mNotes").value = isEdit ? booking.notes || "" : "";

    const srv = state.services.find((s) => s.id === document.getElementById("mService").value);
    document.getElementById("mPrice").value = isEdit ? booking.price : (srv ? srv.price : 25000);
    document.getElementById("mDuration").value = isEdit ? booking.duration : (srv ? srv.duration : 30);

    els.modalBackdrop.classList.remove("hidden");
    loadModalQuickSlots();
  }

  function closeBookingModal() {
    els.modalBackdrop.classList.add("hidden");
  }

  function showWaConfirmationModal(booking) {
    els.waConfirmSummary.innerHTML = `
      <strong>${U.escapeHtml(booking.clientName)}</strong> · ${U.escapeHtml(booking.serviceName)}<br/>
      ${U.escapeHtml(U.formatDatePretty(booking.date))} a las <strong>${U.escapeHtml(U.formatTime12h(booking.time))}</strong>
    `;
    const waPhone = formatClientPhoneForWa(booking.clientPhone);
    if (waPhone) {
      els.waSendClientBtn.href = U.buildWhatsAppUrl(waPhone, buildBarberConfirmMessage(booking));
      els.waSendClientBtn.classList.remove("hidden");
    } else {
      els.waSendClientBtn.classList.add("hidden");
    }
    els.waConfirmBackdrop.classList.remove("hidden");
  }

  document.getElementById("mService").addEventListener("change", (e) => {
    const srv = state.services.find((s) => s.id === e.target.value);
    if (srv) {
      document.getElementById("mPrice").value = srv.price;
      document.getElementById("mDuration").value = srv.duration;
      loadModalQuickSlots();
    }
  });

  document.getElementById("mDate").addEventListener("change", loadModalQuickSlots);
  document.getElementById("mDuration").addEventListener("change", loadModalQuickSlots);

  document.querySelectorAll(".quick-day-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const offset = Number(btn.dataset.dayOffset) || 0;
      document.getElementById("mDate").value = U.formatDateISO(U.addDays(new Date(), offset));
      loadModalQuickSlots();
    });
  });

  els.modalBookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const isNew = !document.getElementById("mBookingId").value;
    const serviceId = document.getElementById("mService").value;
    const srv = state.services.find((s) => s.id === serviceId);
    const source = document.getElementById("mSource").value;
    let notes = document.getElementById("mNotes").value.trim();
    if (isNew && source && !notes.toLowerCase().includes(source.toLowerCase())) {
      notes = notes ? `[${source}] ${notes}` : `[Agendado vía ${source}]`;
    }

    const payload = {
      id: document.getElementById("mBookingId").value || "",
      calendarEventId: document.getElementById("mCalendarEventId").value || "",
      clientName: document.getElementById("mClientName").value.trim(),
      clientPhone: document.getElementById("mClientPhone").value.trim(),
      serviceId,
      serviceName: srv ? srv.name : "Servicio",
      date: document.getElementById("mDate").value,
      time: document.getElementById("mTime").value,
      price: U.parsePriceInput(document.getElementById("mPrice").value),
      duration: Number(document.getElementById("mDuration").value) || 30,
      status: document.getElementById("mStatus").value,
      notes
    };

    els.saveModalBookingBtn.disabled = true;
    els.saveModalBookingBtn.textContent = "Guardando en Calendar...";
    try {
      const saved = await API.adminSaveBooking(state.pin, payload);
      const idx = state.bookings.findIndex((b) => b.id === saved.id);
      if (idx >= 0) {
        state.bookings[idx] = saved;
      } else {
        state.bookings.push(saved);
      }
      renderStats();
      renderBookings();
      closeBookingModal();
      if (isNew && saved.status !== "cancelada") {
        showWaConfirmationModal(saved);
      } else {
        U.showToast("Cita actualizada y sincronizada", "success");
      }
    } catch (err) {
      U.showToast("Error: " + err.message, "error");
    } finally {
      els.saveModalBookingBtn.disabled = false;
      els.saveModalBookingBtn.textContent = "Guardar en Calendar";
    }
  });

  // ---------- Services Editor (with 14 Barber Icons Picker) ----------
  function renderServicesEditor() {
    if (!state.services.length) {
      els.servicesEditorList.innerHTML = '<div class="empty-state">No hay servicios. Agrega uno nuevo.</div>';
      return;
    }

    const iconMap = (state.config && state.config.serviceIcons) || {};

    els.servicesEditorList.innerHTML = state.services
      .map((s, idx) => {
        const selectedIcon = s.icon || iconMap[s.id] || U.inferIconId(s.name);
        const pickerButtons = U.BARBER_ICONS.map(
          (ic) => `
            <button type="button" class="icon-pick-btn ${ic.id === selectedIcon ? "selected" : ""}" data-icon-id="${ic.id}" title="${U.escapeHtml(ic.label)}">
              ${ic.svg}
              <span>${U.escapeHtml(ic.label)}</span>
            </button>
          `
        ).join("");

        return `
        <div class="booking-item" data-srv-idx="${idx}" data-selected-icon="${U.escapeHtml(selectedIcon)}" style="display:block;">
          <div class="form-grid">
            <div class="form-field">
              <label>Nombre del servicio</label>
              <input type="text" class="input srv-name" value="${U.escapeHtml(s.name)}" />
            </div>
            <div class="form-field">
              <label>Descripción corta</label>
              <input type="text" class="input srv-desc" value="${U.escapeHtml(s.description || "")}" />
            </div>
            <div class="form-field">
              <label>Precio (ej. 18000 o 18.000)</label>
              <input type="text" inputmode="numeric" class="input srv-price" value="${Number(s.price) || 0}" placeholder="18000" />
            </div>
            <div class="form-field">
              <label>Duración (minutos)</label>
              <input type="number" min="10" max="240" step="5" class="input srv-duration" value="${Number(s.duration) || 30}" />
            </div>
          </div>

          <span class="icon-picker-label">Ícono de barbería para este servicio</span>
          <div class="icon-picker-grid">${pickerButtons}</div>

          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:12px;">
            <label style="display:inline-flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
              <input type="checkbox" class="srv-active" ${s.active !== false ? "checked" : ""} />
              Visible para clientes
            </label>
            <button type="button" class="btn btn-danger btn-sm srv-remove">Eliminar</button>
          </div>
        </div>
      `;
      })
      .join("");

    els.servicesEditorList.querySelectorAll(".icon-pick-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest("[data-srv-idx]");
        const idx = Number(card.dataset.srvIdx);
        const iconId = btn.dataset.iconId;
        card.dataset.selectedIcon = iconId;
        if (state.services[idx]) state.services[idx].icon = iconId;
        card.querySelectorAll(".icon-pick-btn").forEach((b) => {
          b.classList.toggle("selected", b === btn);
        });
      });
    });

    els.servicesEditorList.querySelectorAll(".srv-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.closest("[data-srv-idx]").dataset.srvIdx);
        state.services.splice(idx, 1);
        renderServicesEditor();
      });
    });
  }

  function collectServicesFromDom() {
    const rows = els.servicesEditorList.querySelectorAll("[data-srv-idx]");
    return Array.from(rows).map((row, idx) => {
      const prev = state.services[idx] || {};
      const name = row.querySelector(".srv-name").value.trim() || "Servicio";
      return {
        id: prev.id || "srv-" + Date.now() + "-" + idx,
        name,
        description: row.querySelector(".srv-desc").value.trim(),
        price: U.parsePriceInput(row.querySelector(".srv-price").value),
        duration: Number(row.querySelector(".srv-duration").value) || 30,
        active: row.querySelector(".srv-active").checked,
        icon: row.dataset.selectedIcon || U.inferIconId(name)
      };
    });
  }

  els.addServiceBtn.addEventListener("click", () => {
    state.services = collectServicesFromDom();
    state.services.push({
      id: "srv-" + Date.now(),
      name: "Nuevo servicio",
      description: "",
      price: 18000,
      duration: 60,
      active: true,
      icon: "scissors"
    });
    renderServicesEditor();
  });

  async function saveServicesHandler() {
    const updated = collectServicesFromDom();
    const btns = [els.saveServicesBtn, document.getElementById("saveServicesBtnBottom")].filter(Boolean);
    btns.forEach((b) => {
      b.disabled = true;
      b.textContent = "Guardando...";
    });
    try {
      const saved = await API.adminSaveServices(state.pin, updated);
      // Guardar también el mapa de íconos en Config para persistencia garantizada en Google Sheets
      const serviceIcons = {};
      updated.forEach((s, i) => {
        const realId = (saved[i] && saved[i].id) || s.id;
        if (s.icon) serviceIcons[realId] = s.icon;
      });
      state.config = await API.adminSaveConfig(state.pin, { serviceIcons });
      state.services = saved.map((s) => ({ ...s, icon: serviceIcons[s.id] || U.inferIconId(s.name) }));
      renderServicesEditor();
      U.showToast("✅ Servicios, precios e íconos guardados en vivo", "success");
    } catch (err) {
      U.showToast("Error al guardar servicios: " + err.message, "error");
    } finally {
      btns.forEach((b) => {
        b.disabled = false;
        b.textContent = "Guardar servicios";
      });
    }
  }

  els.saveServicesBtn.addEventListener("click", saveServicesHandler);
  const saveServicesBtnBottom = document.getElementById("saveServicesBtnBottom");
  if (saveServicesBtnBottom) {
    saveServicesBtnBottom.addEventListener("click", saveServicesHandler);
  }

  // ---------- Business Config & Hours ----------
  function renderBusinessForm() {
    const cfg = state.config;
    document.getElementById("cfgBusinessName").value = cfg.businessName || "";
    document.getElementById("cfgBarberName").value = cfg.barberName || "";
    document.getElementById("cfgTagline").value = cfg.tagline || "";
    document.getElementById("cfgPhone").value = cfg.phone || "";
    document.getElementById("cfgCurrency").value = cfg.currency || "$";
    document.getElementById("cfgAddress").value = cfg.address || "";
    document.getElementById("cfgCity").value = cfg.city || "";
    document.getElementById("cfgMapsUrl").value = cfg.mapsUrl || "";
    document.getElementById("cfgMapsEmbedUrl").value = cfg.mapsEmbedUrl || "";
    document.getElementById("cfgSlotInterval").value = String(cfg.slotInterval || 30);
    document.getElementById("cfgAdvanceDays").value = String(cfg.advanceDays || 21);

    const order = [1, 2, 3, 4, 5, 6, 0];
    els.hoursEditor.innerHTML = order
      .map((dow) => {
        const h = (cfg.hours || {})[String(dow)] || { open: false, start: "10:00", end: "20:00" };
        return `
          <div class="hours-editor-row" data-dow="${dow}">
            <strong>${U.DAY_NAMES[dow]}</strong>
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:13px;">
              <input type="checkbox" class="hr-open" ${h.open ? "checked" : ""} /> Abierto
            </label>
            <input type="time" class="input hr-start" value="${h.start || "10:00"}" style="padding:7px 9px;" />
            <input type="time" class="input hr-end" value="${h.end || "20:00"}" style="padding:7px 9px;" />
          </div>
        `;
      })
      .join("");

    renderBlockedDatesList();
  }

  function renderBlockedDatesList() {
    const list = Array.isArray(state.config && state.config.blockedDates)
      ? state.config.blockedDates
      : [];

    if (!list.length) {
      els.blockedDatesList.innerHTML =
        '<div class="muted" style="font-size:13px;">No tienes vacaciones ni días bloqueados configurados.</div>';
      return;
    }

    const sorted = [...list].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    els.blockedDatesList.innerHTML = sorted
      .map((item) => {
        const rangeLabel =
          item.end && item.end !== item.start
            ? `${U.formatDatePretty(item.start)} → ${U.formatDatePretty(item.end)}`
            : U.formatDatePretty(item.start);
        return `
          <div class="blocked-item">
            <div>
              <strong>🏖️ ${U.escapeHtml(rangeLabel)}</strong>
              <div class="muted" style="font-size:12.5px;">${U.escapeHtml(item.reason || "No disponible")}</div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" data-remove-blk="${U.escapeHtml(item.id)}">Quitar</button>
          </div>
        `;
      })
      .join("");

    els.blockedDatesList.querySelectorAll("[data-remove-blk]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.removeBlk;
        const nextList = (state.config.blockedDates || []).filter((x) => x.id !== id);
        btn.disabled = true;
        try {
          state.config = await API.adminSaveConfig(state.pin, { blockedDates: nextList });
          renderBlockedDatesList();
          U.showToast("Fecha desbloqueada", "success");
        } catch (err) {
          U.showToast("Error: " + err.message, "error");
          btn.disabled = false;
        }
      });
    });
  }

  els.addBlockedDateBtn.addEventListener("click", async () => {
    const start = els.blkStart.value;
    const end = els.blkEnd.value || start;
    const reason = (els.blkReason.value || "").trim() || "Vacaciones / No disponible";

    if (!start) {
      U.showToast("Elige al menos la fecha «Desde».", "error");
      return;
    }
    if (end < start) {
      U.showToast("La fecha «Hasta» no puede ser anterior a «Desde».", "error");
      return;
    }

    const nextList = [
      ...(Array.isArray(state.config.blockedDates) ? state.config.blockedDates : []),
      { id: "blk-" + Date.now(), start, end, reason }
    ];

    els.addBlockedDateBtn.disabled = true;
    els.addBlockedDateBtn.textContent = "Guardando...";
    try {
      state.config = await API.adminSaveConfig(state.pin, { blockedDates: nextList });
      els.blkStart.value = "";
      els.blkEnd.value = "";
      els.blkReason.value = "";
      renderBlockedDatesList();
      U.showToast("✅ Días bloqueados guardados en vivo", "success");
    } catch (err) {
      U.showToast("Error: " + err.message, "error");
    } finally {
      els.addBlockedDateBtn.disabled = false;
      els.addBlockedDateBtn.textContent = "+ Agregar días bloqueados";
    }
  });

  els.businessForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const hours = {};
    els.hoursEditor.querySelectorAll("[data-dow]").forEach((row) => {
      hours[row.dataset.dow] = {
        open: row.querySelector(".hr-open").checked,
        start: row.querySelector(".hr-start").value || "10:00",
        end: row.querySelector(".hr-end").value || "20:00"
      };
    });

    const newCfg = {
      businessName: document.getElementById("cfgBusinessName").value.trim(),
      barberName: document.getElementById("cfgBarberName").value.trim(),
      tagline: document.getElementById("cfgTagline").value.trim(),
      phone: document.getElementById("cfgPhone").value.trim(),
      currency: document.getElementById("cfgCurrency").value.trim() || "$",
      currencyLocale: state.config.currencyLocale || "es-CO",
      address: document.getElementById("cfgAddress").value.trim(),
      city: document.getElementById("cfgCity").value.trim(),
      mapsUrl: document.getElementById("cfgMapsUrl").value.trim(),
      mapsEmbedUrl: U.extractMapsEmbedSrc(document.getElementById("cfgMapsEmbedUrl").value),
      slotInterval: Number(document.getElementById("cfgSlotInterval").value) || 30,
      advanceDays: Number(document.getElementById("cfgAdvanceDays").value) || 21,
      hours
    };

    const btn = document.getElementById("saveBusinessBtn");
    btn.disabled = true;
    btn.textContent = "Guardando...";
    try {
      state.config = await API.adminSaveConfig(state.pin, newCfg);
      renderAll();
      U.showToast("Datos del negocio y horarios guardados", "success");
    } catch (err) {
      U.showToast("Error: " + err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar configuración";
    }
  });

  // ---------- Calendar Connection & PIN ----------
  els.testScriptBtn.addEventListener("click", async () => {
    els.testScriptBtn.disabled = true;
    try {
      const res = await API.testConnection(els.scriptUrlInput.value);
      U.showToast(`¡Conexión exitosa! Calendario: ${res.calendarName || "Principal"}`, "success");
    } catch (err) {
      U.showToast("No se pudo conectar: " + err.message, "error");
    } finally {
      els.testScriptBtn.disabled = false;
    }
  });

  els.saveScriptBtn.addEventListener("click", async () => {
    const url = els.scriptUrlInput.value.trim();
    if (!url) {
      U.showToast("Pega primero la URL del Google Apps Script.", "error");
      return;
    }
    try {
      await API.testConnection(url);
      API.setScriptUrlOverride(url);
      U.showToast("URL guardada. Recargando datos en vivo...", "success");
      await refreshData();
    } catch (err) {
      U.showToast("URL inválida o sin permisos: " + err.message, "error");
    }
  });

  els.clearScriptBtn.addEventListener("click", async () => {
    API.setScriptUrlOverride("");
    els.scriptUrlInput.value = API.getScriptUrl();
    await refreshData();
    U.showToast("Cambiado a Modo Demo Local", "info");
  });

  els.changePinForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const newPin = els.newPinInput.value.trim();
    if (newPin.length < 4) {
      U.showToast("El PIN debe tener al menos 4 caracteres.", "error");
      return;
    }
    try {
      await API.adminChangePin(state.pin, newPin);
      state.pin = newPin;
      sessionStorage.setItem(SESSION_PIN_KEY, newPin);
      els.newPinInput.value = "";
      U.showToast("PIN actualizado correctamente", "success");
    } catch (err) {
      U.showToast("Error al cambiar PIN: " + err.message, "error");
    }
  });

  // ---------- UI Events ----------
  els.pinForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await loginWithPin(els.pinInput.value.trim());
  });

  els.logoutBtn.addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_PIN_KEY);
    state.pin = "";
    els.pinInput.value = "";
    els.adminApp.classList.add("hidden");
    els.logoutBtn.classList.add("hidden");
    els.fabNewBooking.classList.add("hidden");
    els.pinGate.classList.remove("hidden");
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      ["bookings", "services", "business", "calendar"].forEach((id) => {
        document.getElementById(`tab-${id}`).classList.toggle("hidden", id !== target);
      });
    });
  });

  document.querySelectorAll(".filter-range-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filterDate = "";
      els.filterDate.value = "";
      state.filterRange = btn.dataset.range;
      renderBookings();
    });
  });

  els.filterDate.addEventListener("change", (e) => {
    state.filterDate = e.target.value;
    renderBookings();
  });

  els.filterSearch.addEventListener("input", (e) => {
    state.filterSearch = e.target.value;
    renderBookings();
  });

  els.refreshBtn.addEventListener("click", refreshData);
  els.newBookingBtn.addEventListener("click", () => openBookingModal(null));
  els.quickWhatsappBookingBtn.addEventListener("click", () => openBookingModal(null));
  els.fabNewBooking.addEventListener("click", () => openBookingModal(null));
  els.closeModalBtn.addEventListener("click", closeBookingModal);
  els.cancelModalBtn.addEventListener("click", closeBookingModal);
  els.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeBookingModal();
  });
  els.waCloseBtn.addEventListener("click", () => els.waConfirmBackdrop.classList.add("hidden"));
  els.waConfirmBackdrop.addEventListener("click", (e) => {
    if (e.target === els.waConfirmBackdrop) els.waConfirmBackdrop.classList.add("hidden");
  });

  tryAutoLogin();
})();
