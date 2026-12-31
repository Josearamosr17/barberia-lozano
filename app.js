/**
 * Lógica de la página pública de turnos (index.html).
 * Carta de barbería, horarios agrupados por Mañana/Tarde/Noche,
 * ticket de reserva y barra inferior rápida para móvil.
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
    ticketShopName: document.getElementById("ticketShopName"),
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
    footerName: document.getElementById("footerName"),
    stickyBar: document.getElementById("stickyBar"),
    stickyTitle: document.getElementById("stickyTitle"),
    stickySub: document.getElementById("stickySub"),
    stickyActionBtn: document.getElementById("stickyActionBtn")
  };

  function getServiceIcon(name) {
    const n = String(name || "").toLowerCase();
    // Corte + Barba: Máquina + Navaja
    if (n.includes("barba") && n.includes("corte")) {
      return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="14" rx="3"/><path d="M8 7V4h8v3"/><line x1="10" y1="4" x2="10" y2="2"/><line x1="14" y1="4" x2="14" y2="2"/><circle cx="12" cy="13" r="1.5"/></svg>';
    }
    // Solo Barba: Navaja clásica
    if (n.includes("barba")) {
      return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13 L18 5 L20 9 L7 16 Z"/><path d="M7 16 L19 20"/></svg>';
    }
    // Cejas: Hoja / Perfilado
    if (n.includes("ceja")) {
      return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="7" width="16" height="10" rx="2"/><circle cx="12" cy="12" r="2"/><line x1="8" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="16" y2="12"/></svg>';
    }
    // Niño: Peine
    if (n.includes("niñ") || n.includes("nino") || n.includes("kid")) {
      return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="4" rx="1.5"/><line x1="6" y1="11" x2="6" y2="17"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/><line x1="18" y1="11" x2="18" y2="17"/></svg>';
    }
    // Corte clásico / Fade: Tijeras de barbero
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>';
  }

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
        selectService(state.services[0].id, false);
      }
      await selectDate(state.selectedDate);
    } catch (err) {
      console.error(err);
      U.showToast("Error cargando datos: " + err.message, "error");
    }
  }

  function renderHeaderAndLocation() {
    const cfg = state.config;
    document.title = `Agenda tu Turno | ${cfg.businessName}`;
    els.topBrandName.textContent = cfg.businessName;
    els.ticketShopName.textContent = cfg.businessName;
    els.heroTitle.textContent = cfg.businessName;
    els.heroTagline.textContent = cfg.tagline || "";
    els.heroAddress.textContent = [cfg.address, cfg.city].filter(Boolean).join(" · ");
    els.heroBarber.textContent = cfg.barberName || cfg.businessName;
    els.footerName.textContent = cfg.businessName;

    if (state.mode === "demo") {
      els.modeBanner.className = "mode-banner demo";
      els.modeBanner.innerHTML =
        '<span>⚠️ <strong>Modo Demo Local:</strong> conecta Google Calendar en <a href="admin.html">Panel Barbero</a>.</span>';
      els.modeBanner.classList.remove("hidden");
    } else {
      els.modeBanner.classList.add("hidden");
    }

    const now = new Date();
    const todayCfg = (cfg.hours || {})[String(now.getDay())];
    if (todayCfg && todayCfg.open) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const openMin = U.timeToMinutes(todayCfg.start);
      const closeMin = U.timeToMinutes(todayCfg.end);
      const isOpenNow = nowMin >= openMin && nowMin < closeMin;
      els.openStatusPill.classList.toggle("closed", !isOpenNow);
      els.openStatusText.textContent = isOpenNow
        ? `Abierto ahora · Hoy hasta ${U.formatTime12h(todayCfg.end)}`
        : `Hoy atendemos ${U.formatTime12h(todayCfg.start)} – ${U.formatTime12h(todayCfg.end)}`;
    } else {
      els.openStatusPill.classList.add("closed");
      els.openStatusText.textContent = "Cerrado hoy · Puedes reservar para otro día";
    }

    const mapsHref = cfg.mapsUrl || `https://maps.google.com/?q=${encodeURIComponent(cfg.address + " " + cfg.city)}`;
    els.heroMapsBtn.href = mapsHref;
    els.locMapsBtn.href = mapsHref;

    const waHref = U.buildWhatsAppUrl(
      cfg.phone,
      `Hola ${cfg.businessName}, quiero consultar sobre un turno.`
    );
    els.heroWhatsappBtn.href = waHref;
    els.locWhatsappBtn.href = waHref;
    if (!U.cleanPhone(cfg.phone)) {
      els.heroWhatsappBtn.classList.add("hidden");
      els.locWhatsappBtn.classList.add("hidden");
    }

    els.locAddress.textContent = cfg.address || "Dirección por definir";
    els.locCity.textContent = cfg.city || "";
    const embedSrc = U.extractMapsEmbedSrc(cfg.mapsEmbedUrl);
    if (embedSrc) {
      els.mapEmbed.src = embedSrc;
      els.mapEmbed.classList.remove("hidden");
    } else {
      els.mapEmbed.classList.add("hidden");
    }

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
    els.servicesCount.textContent = `${state.services.length} servicios disponibles`;
    if (!state.services.length) {
      els.servicesGrid.innerHTML = '<div class="empty-state">No hay servicios activos por el momento.</div>';
      return;
    }

    els.servicesGrid.innerHTML = state.services
      .map((srv) => {
        const selected = state.selectedService && state.selectedService.id === srv.id;
        return `
          <button type="button" class="service-row ${selected ? "selected" : ""}" data-service-id="${U.escapeHtml(srv.id)}">
            <div class="service-icon-box" aria-hidden="true">${getServiceIcon(srv.name)}</div>
            <div class="service-body">
              <div class="service-top-line">
                <span class="service-name">${U.escapeHtml(srv.name)}</span>
                <span class="service-dots" aria-hidden="true"></span>
                <span class="service-price">${U.escapeHtml(U.formatMoney(srv.price, state.config))}</span>
              </div>
              <div class="service-bottom-line">
                <span class="service-desc">${U.escapeHtml(srv.description || "")}</span>
                <span class="service-badges">
                  <span class="service-duration">⏱ ${Number(srv.duration) || 30} min</span>
                  <span class="service-check-pill">${selected ? "✓ Elegido" : "Elegir"}</span>
                </span>
              </div>
            </div>
          </button>
        `;
      })
      .join("");

    els.servicesGrid.querySelectorAll(".service-row").forEach((btn) => {
      btn.addEventListener("click", () => selectService(btn.dataset.serviceId, true));
    });
  }

  async function selectService(serviceId, userTriggered = false) {
    const srv = state.services.find((s) => s.id === serviceId);
    if (!srv) return;
    state.selectedService = srv;
    state.selectedTime = "";
    renderServices();
    updateSummary();
    if (state.selectedDate) {
      await loadSlotsForCurrentSelection();
    }
    if (userTriggered) {
      document.getElementById("paso-horario").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function initDates() {
    const today = new Date();
    const maxDays = Math.max(7, Number(state.config.advanceDays) || 21);
    const minStr = U.formatDateISO(today);
    const maxStr = U.formatDateISO(U.addDays(today, maxDays));

    els.datePicker.min = minStr;
    els.datePicker.max = maxStr;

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

  function renderGroupedSlots(slots) {
    const groups = [
      { label: "☀️ Mañana", items: [] },
      { label: "🌤️ Tarde", items: [] },
      { label: "🌙 Noche", items: [] }
    ];

    slots.forEach((slot) => {
      const mins = U.timeToMinutes(slot.time);
      if (mins < 12 * 60) groups[0].items.push(slot);
      else if (mins < 18 * 60) groups[1].items.push(slot);
      else groups[2].items.push(slot);
    });

    const html = groups
      .filter((g) => g.items.length > 0)
      .map((g) => {
        const buttons = g.items
          .map((slot) => {
            const isSel = slot.time === state.selectedTime;
            return `
              <button type="button" class="slot-btn ${isSel ? "selected" : ""}" data-time="${slot.time}" ${slot.available ? "" : "disabled"}>
                ${U.formatTime12h(slot.time)}
              </button>
            `;
          })
          .join("");
        return `
          <div class="slot-period-group">
            <div class="slot-period-label">${g.label}</div>
            <div class="slots-grid">${buttons}</div>
          </div>
        `;
      })
      .join("");

    els.slotsGrid.innerHTML = html;
    els.slotsGrid.querySelectorAll(".slot-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedTime = btn.dataset.time;
        els.slotsGrid.querySelectorAll(".slot-btn").forEach((b) => {
          b.classList.toggle("selected", b.dataset.time === state.selectedTime);
        });
        updateSummary();
      });
    });
  }

  async function loadSlotsForCurrentSelection() {
    if (!state.selectedDate || !state.selectedService) return;
    state.loadingSlots = true;
    els.slotsStatus.textContent = "Consultando agenda...";
    els.slotsGrid.innerHTML = '<div class="empty-state">Buscando horarios libres...</div>';

    try {
      const res = await API.getSlots(state.selectedDate, state.selectedService.duration);
      state.slots = res.slots || [];
      if (res.closed) {
        els.slotsStatus.textContent = "Cerrado este día";
        els.slotsGrid.innerHTML = '<div class="empty-state">La barbería no atiende este día. Elige otra fecha.</div>';
        return;
      }

      const freeCount = state.slots.filter((s) => s.available).length;
      els.slotsStatus.textContent = freeCount
        ? `${freeCount} turnos disponibles`
        : "Sin cupos libres este día";

      if (!state.slots.length) {
        els.slotsGrid.innerHTML = '<div class="empty-state">No hay horarios disponibles para este día.</div>';
        return;
      }

      renderGroupedSlots(state.slots);
    } catch (err) {
      els.slotsStatus.textContent = "Error al consultar";
      els.slotsGrid.innerHTML = `<div class="empty-state">No se pudieron cargar los horarios: ${U.escapeHtml(err.message)}</div>`;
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

    // Sticky Bar
    const confirming = !els.confirmationView.classList.contains("hidden");
    if (srv && !confirming) {
      els.stickyBar.classList.remove("hidden");
      els.stickyTitle.textContent = `${srv.name} · ${U.formatMoney(srv.price, state.config)}`;
      if (ready) {
        els.stickySub.textContent = `${U.formatDatePretty(state.selectedDate)} · ${U.formatTime12h(state.selectedTime)}`;
        els.stickyActionBtn.textContent = "Ir a confirmar →";
      } else {
        els.stickySub.textContent = "Ahora elige tu fecha y hora";
        els.stickyActionBtn.textContent = "Elegir hora →";
      }
    } else {
      els.stickyBar.classList.add("hidden");
    }
  }

  // Events
  els.stickyActionBtn.addEventListener("click", () => {
    const targetId = state.selectedTime ? "paso-confirmar" : "paso-horario";
    document.getElementById(targetId).scrollIntoView({ behavior: "smooth", block: "start" });
    if (state.selectedTime) {
      setTimeout(() => els.clientName.focus(), 350);
    }
  });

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
    els.submitBookingBtn.textContent = "Agendando turno...";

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
      U.showToast("¡Turno agendado correctamente!", "success");
    } catch (err) {
      U.showToast(err.message || "No se pudo agendar el turno.", "error");
      await loadSlotsForCurrentSelection();
    } finally {
      els.submitBookingBtn.textContent = "✓ Confirmar mi turno";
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
        `Hola ${cfg.businessName}, acabo de reservar mi turno:`,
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
    els.stickyBar.classList.add("hidden");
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
