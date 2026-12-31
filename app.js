/**
 * Lógica de la página pública de agendamiento (index.html).
 */
(function () {
  const API = window.BarberiaAPI;
  const U = window.BarberiaUtils;

  const state = {
    mode: "demo",
    config: null,
    services: [],
    selectedService: null,
    selectedDate: "",
    selectedTime: "",
    slots: [],
    loadingSlots: false
  };

  const els = {
    topBrandName: document.getElementById("topBrandName"),
    modeBanner: document.getElementById("modeBanner"),
    openStatusPill: document.getElementById("openStatusPill"),
    openStatusText: document.getElementById("openStatusText"),
    heroTitle: document.getElementById("heroTitle"),
    heroTagline: document.getElementById("heroTagline"),
    heroAddress: document.getElementById("heroAddress"),
    heroBarber: document.getElementById("heroBarber"),
    heroMapsBtn: document.getElementById("heroMapsBtn"),
    heroWhatsappBtn: document.getElementById("heroWhatsappBtn"),
    servicesCount: document.getElementById("servicesCount"),
    servicesGrid: document.getElementById("servicesGrid"),
    datePicker: document.getElementById("datePicker"),
    dateStrip: document.getElementById("dateStrip"),
    selectedDateLabel: document.getElementById("selectedDateLabel"),
    slotsStatus: document.getElementById("slotsStatus"),
    slotsGrid: document.getElementById("slotsGrid"),
    bookingFlow: document.getElementById("bookingFlow"),
    bookingForm: document.getElementById("bookingForm"),
    clientName: document.getElementById("clientName"),
    clientPhone: document.getElementById("clientPhone"),
    clientNotes: document.getElementById("clientNotes"),
    sumService: document.getElementById("sumService"),
    sumDateTime: document.getElementById("sumDateTime"),
    sumDuration: document.getElementById("sumDuration"),
    sumPrice: document.getElementById("sumPrice"),
    submitBookingBtn: document.getElementById("submitBookingBtn"),
    confirmationView: document.getElementById("confirmationView"),
    confId: document.getElementById("confId"),
    confClient: document.getElementById("confClient"),
    confService: document.getElementById("confService"),
    confDate: document.getElementById("confDate"),
    confTime: document.getElementById("confTime"),
    confPrice: document.getElementById("confPrice"),
    confAddress: document.getElementById("confAddress"),
    addToGcalBtn: document.getElementById("addToGcalBtn"),
    sendWhatsappConfirmBtn: document.getElementById("sendWhatsappConfirmBtn"),
    bookAnotherBtn: document.getElementById("bookAnotherBtn"),
    locAddress: document.getElementById("locAddress"),
    locCity: document.getElementById("locCity"),
    locMapsBtn: document.getElementById("locMapsBtn"),
    locWhatsappBtn: document.getElementById("locWhatsappBtn"),
    mapEmbed: document.getElementById("mapEmbed"),
    hoursList: document.getElementById("hoursList"),
    footerName: document.getElementById("footerName")
  };

  async function init() {
    try {
      const data = await API.getPublicData();
      state.mode = data.mode;
      state.config = data.config;
      state.services = (data.services || []).filter((s) => s.active !== false);

      renderHeaderAndLocation();
      renderServices();
      initDates();

      if (state.services.length > 0) {
        selectService(state.services[0].id);
      }
      await selectDate(state.selectedDate);
    } catch (err) {
      console.error(err);
      U.showToast("Error cargando datos: " + err.message, "error");
    }
  }

  function renderHeaderAndLocation() {
    const cfg = state.config;
    document.title = `Agenda tu Cita | ${cfg.businessName}`;
    els.topBrandName.textContent = cfg.businessName;
    els.heroTitle.textContent = cfg.businessName;
    els.heroTagline.textContent = cfg.tagline || "";
    els.heroAddress.textContent = [cfg.address, cfg.city].filter(Boolean).join(" · ");
    els.heroBarber.textContent = cfg.barberName || cfg.businessName;
    els.footerName.textContent = cfg.businessName;

    // Banner de modo solo si está en modo demo
    if (state.mode === "demo") {
      els.modeBanner.className = "mode-banner demo";
      els.modeBanner.innerHTML =
        '<span>⚠️ <strong>Modo Demo Local:</strong> las citas se guardan solo en este navegador. Conecta Google Calendar en <a href="admin.html">Admin → Google Calendar</a>.</span>';
      els.modeBanner.classList.remove("hidden");
    } else {
      els.modeBanner.classList.add("hidden");
    }

    // Estado abierto / cerrado hoy
    const now = new Date();
    const todayCfg = (cfg.hours || {})[String(now.getDay())];
    if (todayCfg && todayCfg.open) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const openMin = U.timeToMinutes(todayCfg.start);
      const closeMin = U.timeToMinutes(todayCfg.end);
      const isOpenNow = nowMin >= openMin && nowMin < closeMin;
      els.openStatusPill.classList.toggle("closed", !isOpenNow);
      els.openStatusText.textContent = isOpenNow
        ? `Abierto ahora · Hoy ${U.formatTime12h(todayCfg.start)} – ${U.formatTime12h(todayCfg.end)}`
        : `Hoy atendemos ${U.formatTime12h(todayCfg.start)} – ${U.formatTime12h(todayCfg.end)}`;
    } else {
      els.openStatusPill.classList.add("closed");
      els.openStatusText.textContent = "Cerrado hoy · Puedes agendar para otro día";
    }

    // Enlaces Maps & WhatsApp
    const mapsHref = cfg.mapsUrl || `https://maps.google.com/?q=${encodeURIComponent(cfg.address + " " + cfg.city)}`;
    els.heroMapsBtn.href = mapsHref;
    els.locMapsBtn.href = mapsHref;

    const waHref = U.buildWhatsAppUrl(
      cfg.phone,
      `Hola ${cfg.businessName}, tengo una consulta sobre las citas.`
    );
    els.heroWhatsappBtn.href = waHref;
    els.locWhatsappBtn.href = waHref;
    if (!U.cleanPhone(cfg.phone)) {
      els.heroWhatsappBtn.classList.add("hidden");
      els.locWhatsappBtn.classList.add("hidden");
    }

    // Ubicación & Mapa embebido
    els.locAddress.textContent = cfg.address || "Dirección por definir";
    els.locCity.textContent = cfg.city || "";
    const embedSrc = U.extractMapsEmbedSrc(cfg.mapsEmbedUrl);
    if (embedSrc) {
      els.mapEmbed.src = embedSrc;
      els.mapEmbed.classList.remove("hidden");
    } else {
      els.mapEmbed.classList.add("hidden");
    }

    // Lista de horarios (Lunes a Domingo)
    const order = [1, 2, 3, 4, 5, 6, 0];
    const todayDow = now.getDay();
    els.hoursList.innerHTML = order
      .map((dow) => {
        const h = (cfg.hours || {})[String(dow)];
        const label = h && h.open
          ? `${U.formatTime12h(h.start)} – ${U.formatTime12h(h.end)}`
          : "Cerrado";
        return `<li class="${dow === todayDow ? "today" : ""}">
          <span>${U.DAY_NAMES[dow]}</span>
          <span>${label}</span>
        </li>`;
      })
      .join("");
  }

  function renderServices() {
    els.servicesCount.textContent = `${state.services.length} servicios`;
    if (!state.services.length) {
      els.servicesGrid.innerHTML = '<div class="empty-state">No hay servicios activos por el momento.</div>';
      return;
    }

    els.servicesGrid.innerHTML = state.services
      .map((srv) => {
        const selected = state.selectedService && state.selectedService.id === srv.id;
        return `
          <button type="button" class="service-card ${selected ? "selected" : ""}" data-service-id="${U.escapeHtml(srv.id)}">
            <div>
              <div class="service-name">${U.escapeHtml(srv.name)}</div>
              <div class="service-desc">${U.escapeHtml(srv.description || "")}</div>
            </div>
            <div class="service-footer">
              <span class="service-price">${U.escapeHtml(U.formatMoney(srv.price, state.config))}</span>
              <span class="service-duration">⏱ ${Number(srv.duration) || 30} min</span>
            </div>
          </button>
        `;
      })
      .join("");

    els.servicesGrid.querySelectorAll(".service-card").forEach((btn) => {
      btn.addEventListener("click", () => selectService(btn.dataset.serviceId));
    });
  }

  async function selectService(serviceId) {
    const srv = state.services.find((s) => s.id === serviceId);
    if (!srv) return;
    state.selectedService = srv;
    state.selectedTime = "";
    renderServices();
    updateSummary();
    if (state.selectedDate) {
      await loadSlotsForCurrentSelection();
    }
  }

  function initDates() {
    const today = new Date();
    const maxDays = Math.max(7, Number(state.config.advanceDays) || 21);
    const minStr = U.formatDateISO(today);
    const maxStr = U.formatDateISO(U.addDays(today, maxDays));

    els.datePicker.min = minStr;
    els.datePicker.max = maxStr;

    // Buscar primer día abierto desde hoy
    let firstOpen = minStr;
    for (let i = 0; i <= 7; i++) {
      const d = U.addDays(today, i);
      const dayCfg = (state.config.hours || {})[String(d.getDay())];
      if (dayCfg && dayCfg.open) {
        firstOpen = U.formatDateISO(d);
        break;
      }
    }
    state.selectedDate = firstOpen;
    els.datePicker.value = firstOpen;
    renderDateStrip();
  }

  function renderDateStrip() {
    const today = new Date();
    const daysToShow = Math.min(14, Number(state.config.advanceDays) || 14);
    const html = [];

    for (let i = 0; i < daysToShow; i++) {
      const d = U.addDays(today, i);
      const iso = U.formatDateISO(d);
      const dayCfg = (state.config.hours || {})[String(d.getDay())];
      const closed = !dayCfg || !dayCfg.open;
      const selected = iso === state.selectedDate;
      const topLabel = i === 0 ? "Hoy" : i === 1 ? "Mañana" : U.DAY_SHORT[d.getDay()];

      html.push(`
        <button type="button" class="date-chip ${selected ? "selected" : ""}" data-date="${iso}" ${closed ? "disabled" : ""}>
          <div class="date-chip-day">${topLabel}</div>
          <div class="date-chip-num">${d.getDate()}</div>
          <div class="date-chip-mon">${closed ? "Cerrado" : U.MONTH_SHORT[d.getMonth()]}</div>
        </button>
      `);
    }

    els.dateStrip.innerHTML = html.join("");
    els.dateStrip.querySelectorAll(".date-chip").forEach((chip) => {
      chip.addEventListener("click", () => selectDate(chip.dataset.date));
    });
  }

  async function selectDate(dateStr) {
    if (!dateStr) return;
    state.selectedDate = dateStr;
    state.selectedTime = "";
    els.datePicker.value = dateStr;
    els.selectedDateLabel.textContent = U.formatDatePretty(dateStr);
    renderDateStrip();
    updateSummary();
    await loadSlotsForCurrentSelection();
  }

  async function loadSlotsForCurrentSelection() {
    if (!state.selectedDate || !state.selectedService) return;
    state.loadingSlots = true;
    els.slotsStatus.textContent = "Consultando disponibilidad...";
    els.slotsGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">Buscando horarios libres...</div>';

    try {
      const res = await API.getSlots(state.selectedDate, state.selectedService.duration);
      state.slots = res.slots || [];
      if (res.closed) {
        els.slotsStatus.textContent = "Cerrado este día";
        els.slotsGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">La barbería no atiende este día. Elige otra fecha.</div>';
        return;
      }

      const freeCount = state.slots.filter((s) => s.available).length;
      els.slotsStatus.textContent = freeCount
        ? `${freeCount} horarios disponibles`
        : "Sin cupos libres este día";

      if (!state.slots.length) {
        els.slotsGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No hay horarios disponibles para este día.</div>';
        return;
      }

      els.slotsGrid.innerHTML = state.slots
        .map((slot) => {
          const isSel = slot.time === state.selectedTime;
          return `
            <button type="button" class="slot-btn ${isSel ? "selected" : ""}" data-time="${slot.time}" ${slot.available ? "" : "disabled"}>
              ${U.formatTime12h(slot.time)}
            </button>
          `;
        })
        .join("");

      els.slotsGrid.querySelectorAll(".slot-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedTime = btn.dataset.time;
          els.slotsGrid.querySelectorAll(".slot-btn").forEach((b) => {
            b.classList.toggle("selected", b.dataset.time === state.selectedTime);
          });
          updateSummary();
        });
      });
    } catch (err) {
      els.slotsStatus.textContent = "Error al consultar";
      els.slotsGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No se pudieron cargar los horarios: ${U.escapeHtml(err.message)}</div>`;
    } finally {
      state.loadingSlots = false;
    }
  }

  function updateSummary() {
    const srv = state.selectedService;
    els.sumService.textContent = srv ? srv.name : "Sin seleccionar";
    els.sumDuration.textContent = srv ? `${srv.duration} min` : "—";
    els.sumPrice.textContent = srv ? U.formatMoney(srv.price, state.config) : "—";

    if (state.selectedDate && state.selectedTime) {
      els.sumDateTime.textContent = `${U.formatDatePretty(state.selectedDate)} · ${U.formatTime12h(state.selectedTime)}`;
    } else if (state.selectedDate) {
      els.sumDateTime.textContent = `${U.formatDatePretty(state.selectedDate)} (elige hora)`;
    } else {
      els.sumDateTime.textContent = "Sin seleccionar";
    }

    const ready = Boolean(srv && state.selectedDate && state.selectedTime);
    els.submitBookingBtn.disabled = !ready;
  }

  // Events
  els.datePicker.addEventListener("change", (e) => {
    selectDate(e.target.value);
  });

  els.bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.selectedService || !state.selectedDate || !state.selectedTime) {
      U.showToast("Selecciona servicio, fecha y hora primero.", "error");
      return;
    }

    const name = els.clientName.value.trim();
    const phone = els.clientPhone.value.trim();
    if (!name || !phone) {
      U.showToast("Ingresa tu nombre y número de celular.", "error");
      return;
    }

    els.submitBookingBtn.disabled = true;
    els.submitBookingBtn.textContent = "Agendando cita...";

    try {
      const booking = await API.createBooking({
        serviceId: state.selectedService.id,
        date: state.selectedDate,
        time: state.selectedTime,
        clientName: name,
        clientPhone: phone,
        notes: els.clientNotes.value.trim()
      });

      showConfirmation(booking);
      U.showToast("¡Cita agendada correctamente!", "success");
    } catch (err) {
      U.showToast(err.message || "No se pudo agendar la cita.", "error");
      await loadSlotsForCurrentSelection();
    } finally {
      els.submitBookingBtn.textContent = "Confirmar mi cita";
      updateSummary();
    }
  });

  function showConfirmation(booking) {
    const cfg = state.config;
    els.confId.textContent = booking.id;
    els.confClient.textContent = `${booking.clientName} (${booking.clientPhone})`;
    els.confService.textContent = `${booking.serviceName} (${booking.duration} min)`;
    els.confDate.textContent = U.formatDatePretty(booking.date);
    els.confTime.textContent = U.formatTime12h(booking.time);
    els.confPrice.textContent = U.formatMoney(booking.price, cfg);
    els.confAddress.textContent = [cfg.address, cfg.city].filter(Boolean).join(", ");

    els.addToGcalBtn.href = U.buildGoogleCalendarClientUrl(booking, cfg);

    if (U.cleanPhone(cfg.phone)) {
      const msg = [
        `Hola ${cfg.businessName}, acabo de agendar mi cita:`,
        `• Código: ${booking.id}`,
        `• Nombre: ${booking.clientName}`,
        `• Servicio: ${booking.serviceName} (${U.formatMoney(booking.price, cfg)})`,
        `• Fecha: ${U.formatDatePretty(booking.date)}`,
        `• Hora: ${U.formatTime12h(booking.time)}`
      ].join("\n");
      els.sendWhatsappConfirmBtn.href = U.buildWhatsAppUrl(cfg.phone, msg);
      els.sendWhatsappConfirmBtn.classList.remove("hidden");
    } else {
      els.sendWhatsappConfirmBtn.classList.add("hidden");
    }

    els.bookingFlow.classList.add("hidden");
    els.confirmationView.classList.remove("hidden");
    els.confirmationView.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  els.bookAnotherBtn.addEventListener("click", async () => {
    els.bookingForm.reset();
    state.selectedTime = "";
    els.confirmationView.classList.add("hidden");
    els.bookingFlow.classList.remove("hidden");
    updateSummary();
    await loadSlotsForCurrentSelection();
  });

  init();
})();
