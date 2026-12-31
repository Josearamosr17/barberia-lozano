/**
 * Lógica de la página pública de turnos (index.html).
 * Soporta selección de múltiples servicios con lógica inteligente de combos
 * y exclusión de servicios repetidos (ej. Corte + Barba ya incluye Perfilado de Barba).
 */
(function () {
  const API = window.BarberiaAPI;
  const U = window.BarberiaUtils;

  const state = {
    mode: "demo",
    config: null,
    services: [],
    selectedServices: [],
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
    selectedServicesBar: document.getElementById("selectedServicesBar"),
    datePicker: document.getElementById("datePicker"),
    dateStrip: document.getElementById("dateStrip"),
    selectedDateLabel: document.getElementById("selectedDateLabel"),
    dateUnavailableBadge: document.getElementById("dateUnavailableBadge"),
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

  // ---------- Lógica inteligente de servicios y combos ----------
  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  /**
   * Identifica los componentes base que cubre cada servicio:
   * - "corte": cortes de cabello (clásico, fade, niño, etc.)
   * - "barba": barba / perfilado de barba / afeitado / bigote
   * - "cejas": perfilado de cejas
   * - cualquier servicio extra personalizado conserva su propio ID y se puede combinar libremente.
   */
  function getServiceComponents(srv) {
    if (Array.isArray(srv.components) && srv.components.length) {
      return srv.components;
    }
    const text = normalizeText(`${srv.name || ""} ${srv.id || ""}`);
    const comps = [];

    const hasCejas = /\b(ceja|cejas)\b/.test(text);
    const hasCorte = /\b(corte|fade|degradado|cabello|pelo|rapado)\b/.test(text);
    const hasBarba =
      /\b(barba|afeitado|rasurado|bigote)\b/.test(text) ||
      (/\bperfilado\b/.test(text) && !hasCejas && !hasCorte);

    if (hasCorte) comps.push("corte");
    if (hasBarba) comps.push("barba");
    if (hasCejas) comps.push("cejas");

    if (!comps.length) {
      comps.push(`custom:${srv.id}`);
    }
    return comps;
  }

  function isSubset(subArr, superArr) {
    return subArr.every((item) => superArr.includes(item));
  }

  function hasOverlap(arrA, arrB) {
    return arrA.some((item) => arrB.includes(item));
  }

  /**
   * Devuelve el servicio seleccionado que ya cubre completamente a `srv`
   * (por ejemplo, si "Corte + Barba Completa" está elegido, cubre "Perfilado de Barba" y "Corte Clásico").
   */
  function findCoveringSelectedService(srv) {
    const targetComps = getServiceComponents(srv);
    return state.selectedServices.find((sel) => {
      if (sel.id === srv.id) return false;
      const selComps = getServiceComponents(sel);
      return selComps.length > targetComps.length && isSubset(targetComps, selComps);
    }) || null;
  }

  function getSelectionTotals() {
    const count = state.selectedServices.length;
    const totalPrice = state.selectedServices.reduce((acc, s) => acc + (Number(s.price) || 0), 0);
    const totalDuration = state.selectedServices.reduce((acc, s) => acc + (Number(s.duration) || 30), 0);
    const combinedName = state.selectedServices.map((s) => s.name).join(" + ");
    return { count, totalPrice, totalDuration, combinedName };
  }

  function getServiceIcon(srv) {
    const iconMap = (state.config && state.config.serviceIcons) || {};
    const iconId = iconMap[srv.id] || srv.icon || "";
    return U.renderBarberIcon(iconId, srv.name);
  }

  async function init() {
    try {
      const data = await API.getPublicData();
      state.mode = data.mode;
      state.config = data.config;
      state.services = (data.services || []).filter((s) => s.active !== false);

      renderHeaderAndLocation();
      initDates();

      if (state.services.length > 0) {
        state.selectedServices = [state.services[0]];
      }
      renderServices();
      updateSummary();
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
        '<span>⚠️ <strong>Modo Demo Local:</strong> las citas se guardan solo en este navegador.</span>';
      els.modeBanner.classList.remove("hidden");
    } else {
      els.modeBanner.classList.add("hidden");
    }

    const now = new Date();
    const todayIso = U.formatDateISO(now);
    const blockedToday = U.getBlockedDateInfo(todayIso, cfg);
    const todayCfg = (cfg.hours || {})[String(now.getDay())];
    if (blockedToday) {
      els.openStatusPill.classList.add("closed");
      els.openStatusText.textContent = `Cerrado hoy (${blockedToday.reason}) · Puedes reservar otro día`;
    } else if (todayCfg && todayCfg.open) {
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
    els.servicesCount.textContent = `${state.services.length} servicios`;
    if (!state.services.length) {
      els.servicesGrid.innerHTML = '<div class="empty-state">No hay servicios activos por el momento.</div>';
      els.selectedServicesBar.classList.add("hidden");
      return;
    }

    els.servicesGrid.innerHTML = state.services
      .map((srv) => {
        const isSelected = state.selectedServices.some((s) => s.id === srv.id);
        const covering = !isSelected ? findCoveringSelectedService(srv) : null;
        const rowClass = isSelected
          ? "selected"
          : covering
            ? "included-in-combo"
            : "";
        const pillText = isSelected
          ? "✓ Elegido"
          : covering
            ? "✓ Ya incluido"
            : "+ Agregar";

        return `
          <button type="button" class="service-row ${rowClass}" data-service-id="${U.escapeHtml(srv.id)}">
            <div class="service-icon-box" aria-hidden="true">${getServiceIcon(srv)}</div>
            <div class="service-body">
              <div class="service-top-line">
                <span class="service-name">${U.escapeHtml(srv.name)}</span>
                <span class="service-dots" aria-hidden="true"></span>
                <span class="service-price">${U.escapeHtml(U.formatMoney(srv.price, state.config))}</span>
              </div>
              <div class="service-bottom-line">
                <span class="service-desc">
                  ${covering
                    ? `Incluido en <strong>${U.escapeHtml(covering.name)}</strong>`
                    : U.escapeHtml(srv.description || "")}
                </span>
                <span class="service-badges">
                  <span class="service-duration">⏱ ${U.escapeHtml(U.formatDuration(srv.duration || 30))}</span>
                  <span class="service-check-pill">${pillText}</span>
                </span>
              </div>
            </div>
          </button>
        `;
      })
      .join("");

    els.servicesGrid.querySelectorAll(".service-row").forEach((btn) => {
      btn.addEventListener("click", () => toggleService(btn.dataset.serviceId));
    });

    renderSelectedServicesBar();
  }

  function renderSelectedServicesBar() {
    const totals = getSelectionTotals();
    if (!totals.count) {
      els.selectedServicesBar.classList.add("hidden");
      return;
    }

    const chips = state.selectedServices
      .map(
        (s) => `
        <span class="selected-chip">
          ${U.escapeHtml(s.name)}
          <button type="button" class="selected-chip-remove" data-remove-srv="${U.escapeHtml(s.id)}" aria-label="Quitar ${U.escapeHtml(s.name)}">✕</button>
        </span>
      `
      )
      .join("");

    els.selectedServicesBar.innerHTML = `
      <div class="selected-chips">${chips}</div>
      <div class="selected-totals">
        Total: ${U.escapeHtml(U.formatMoney(totals.totalPrice, state.config))} · ⏱ ${U.escapeHtml(U.formatDuration(totals.totalDuration))}
      </div>
    `;
    els.selectedServicesBar.classList.remove("hidden");

    els.selectedServicesBar.querySelectorAll("[data-remove-srv]").forEach((btn) => {
      btn.addEventListener("click", () => toggleService(btn.dataset.removeSrv));
    });
  }

  /**
   * Intenta combinar automáticamente servicios individuales en un combo del menú
   * si el combo cubre exactamente esas partes y sale igual o más económico
   * (ej. Corte Clásico $25k + Barba $18k -> Corte + Barba Completa $40k).
   */
  function tryAutoUpgradeToCombo() {
    if (state.selectedServices.length < 2) return null;

    const combos = state.services.filter((s) => getServiceComponents(s).length >= 2);
    for (const combo of combos) {
      if (state.selectedServices.some((s) => s.id === combo.id)) continue;
      const comboComps = getServiceComponents(combo);

      // Buscar servicios seleccionados cuyas piezas formen exactamente el combo
      const matching = state.selectedServices.filter((sel) => {
        const sc = getServiceComponents(sel);
        return sc.length < comboComps.length && isSubset(sc, comboComps);
      });

      const unionComps = Array.from(
        new Set(matching.reduce((acc, s) => acc.concat(getServiceComponents(s)), []))
      );

      if (matching.length >= 2 && isSubset(comboComps, unionComps)) {
        const sumParts = matching.reduce((acc, s) => acc + (Number(s.price) || 0), 0);
        if ((Number(combo.price) || 0) <= sumParts) {
          const remaining = state.selectedServices.filter(
            (sel) => !matching.some((m) => m.id === sel.id)
          );
          state.selectedServices = [combo, ...remaining];
          return combo;
        }
      }
    }
    return null;
  }

  async function toggleService(serviceId) {
    const srv = state.services.find((s) => s.id === serviceId);
    if (!srv) return;

    const alreadyIdx = state.selectedServices.findIndex((s) => s.id === srv.id);

    // 1) Si ya estaba elegido -> quitarlo
    if (alreadyIdx >= 0) {
      state.selectedServices.splice(alreadyIdx, 1);
      state.selectedTime = "";
      renderServices();
      updateSummary();
      await loadSlotsForCurrentSelection();
      return;
    }

    const newComps = getServiceComponents(srv);

    // 2) Si ya está cubierto por un combo seleccionado (ej. Corte+Barba ya incluye Barba/Corte)
    const covering = findCoveringSelectedService(srv);
    if (covering) {
      U.showToast(`«${srv.name}» ya está incluido en «${covering.name}».`, "info");
      return;
    }

    // 3) Si el nuevo servicio reemplaza a otro(s) del mismo tipo o es un combo que engloba partes elegidas
    const conflicting = state.selectedServices.filter((sel) =>
      hasOverlap(newComps, getServiceComponents(sel))
    );

    if (conflicting.length > 0) {
      state.selectedServices = state.selectedServices.filter(
        (sel) => !conflicting.some((c) => c.id === sel.id)
      );
      state.selectedServices.push(srv);

      if (newComps.length > 1) {
        U.showToast(`Actualizado a «${srv.name}» (ya incluye ${newComps.join(" y ")}).`, "info");
      } else {
        U.showToast(`Cambiado de «${conflicting[0].name}» a «${srv.name}».`, "info");
      }
    } else {
      // 4) Compatible: se suma a los servicios seleccionados
      state.selectedServices.push(srv);

      // 5) Si al combinar forman un combo del menú más económico, aplicarlo automáticamente
      const upgraded = tryAutoUpgradeToCombo();
      if (upgraded) {
        U.showToast(`✨ Aplicamos el combo «${upgraded.name}» (mejor precio).`, "success");
      }
    }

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

    let firstOpen = minStr;
    for (let i = 0; i <= maxDays; i++) {
      const d = U.addDays(today, i);
      const iso = U.formatDateISO(d);
      const dayCfg = (state.config.hours || {})[String(d.getDay())];
      const blocked = U.getBlockedDateInfo(iso, state.config);
      if (dayCfg && dayCfg.open && !blocked) {
        firstOpen = iso;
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
      const blocked = U.getBlockedDateInfo(iso, state.config);
      const closed = !dayCfg || !dayCfg.open || Boolean(blocked);
      const selected = iso === state.selectedDate;
      const topLabel = i === 0 ? "Hoy" : i === 1 ? "Mañana" : U.DAY_SHORT[d.getDay()];
      const bottomLabel = blocked
        ? "No disp."
        : !dayCfg || !dayCfg.open
          ? "Cerrado"
          : U.MONTH_SHORT[d.getMonth()];
      const titleAttr = blocked ? ` title="${U.escapeHtml(blocked.reason)}"` : "";

      html.push(`
        <button type="button" class="date-chip ${selected ? "selected" : ""}" data-date="${iso}"${titleAttr} ${closed ? "disabled" : ""}>
          <div class="date-chip-day">${topLabel}</div>
          <div class="date-chip-num">${d.getDate()}</div>
          <div class="date-chip-mon">${bottomLabel}</div>
        </button>
      `);
    }

    els.dateStrip.innerHTML = html.join("");
    els.dateStrip.querySelectorAll(".date-chip").forEach((chip) => {
      chip.addEventListener("click", () => selectDate(chip.dataset.date));
    });
  }

  function getDateUnavailableReason(dateStr) {
    if (!dateStr || !state.config) return null;
    const blocked = U.getBlockedDateInfo(dateStr, state.config);
    if (blocked) {
      return { type: "blocked", detail: blocked.reason || "Vacaciones / No disponible" };
    }
    const d = U.parseDateISO(dateStr);
    const dayCfg = (state.config.hours || {})[String(d.getDay())];
    if (!dayCfg || !dayCfg.open) {
      const dayLabel = U.DAY_NAMES[d.getDay()].toLowerCase();
      const pluralDay = dayLabel.endsWith("s") ? dayLabel : `${dayLabel}s`;
      return { type: "closed", detail: `No atendemos los ${pluralDay}` };
    }
    return null;
  }

  function updateDateAvailabilityBadge() {
    const unavail = getDateUnavailableReason(state.selectedDate);
    if (unavail) {
      els.dateUnavailableBadge.textContent =
        unavail.type === "blocked"
          ? `⛔ FECHA NO DISPONIBLE PARA SELECCIONAR (${unavail.detail})`
          : "⛔ FECHA NO DISPONIBLE PARA SELECCIONAR";
      els.dateUnavailableBadge.classList.remove("hidden");
      els.datePicker.classList.add("input-error");
    } else {
      els.dateUnavailableBadge.classList.add("hidden");
      els.datePicker.classList.remove("input-error");
    }
    return unavail;
  }

  async function selectDate(dateStr) {
    if (!dateStr) return;
    state.selectedDate = dateStr;
    state.selectedTime = "";
    els.datePicker.value = dateStr;
    els.selectedDateLabel.textContent = U.formatDatePretty(dateStr);
    updateDateAvailabilityBadge();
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
    if (!state.selectedDate) return;

    const unavail = updateDateAvailabilityBadge();
    if (unavail) {
      state.slots = [];
      els.slotsStatus.textContent = unavail.detail;
      els.slotsGrid.innerHTML = `<div class="empty-state unavailable">⛔ <strong>Fecha no disponible para seleccionar:</strong> ${U.escapeHtml(unavail.detail)}. Por favor elige otro día.</div>`;
      return;
    }

    const totals = getSelectionTotals();
    if (!totals.count) {
      els.slotsStatus.textContent = "Elige al menos un servicio";
      els.slotsGrid.innerHTML = '<div class="empty-state">Selecciona arriba uno o varios servicios para ver los horarios disponibles.</div>';
      return;
    }

    state.loadingSlots = true;
    els.slotsStatus.textContent = `Consultando cupos (${U.formatDuration(totals.totalDuration)})...`;
    els.slotsGrid.innerHTML = '<div class="empty-state">Buscando horarios libres...</div>';

    try {
      const res = await API.getSlots(state.selectedDate, totals.totalDuration);
      state.slots = res.slots || [];
      if (res.closed) {
        els.slotsStatus.textContent = "Cerrado este día";
        els.slotsGrid.innerHTML = '<div class="empty-state">La barbería no atiende este día. Elige otra fecha.</div>';
        return;
      }

      const freeCount = state.slots.filter((s) => s.available).length;
      els.slotsStatus.textContent = freeCount
        ? `${freeCount} turnos libres (${U.formatDuration(totals.totalDuration)})`
        : "Sin cupos libres para esa duración";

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
    const totals = getSelectionTotals();
    els.sumService.textContent = totals.count ? totals.combinedName : "Sin seleccionar";
    els.sumDuration.textContent = totals.count ? U.formatDuration(totals.totalDuration) : "—";
    els.sumPrice.textContent = totals.count ? U.formatMoney(totals.totalPrice, state.config) : "—";

    const unavail = getDateUnavailableReason(state.selectedDate);
    if (unavail) {
      els.sumDateTime.textContent = "Fecha no disponible — elige otro día";
      els.sumDateTime.style.color = "#ff7b7b";
    } else if (state.selectedDate && state.selectedTime) {
      els.sumDateTime.textContent = `${U.formatDatePretty(state.selectedDate)} · ${U.formatTime12h(state.selectedTime)}`;
      els.sumDateTime.style.color = "";
    } else if (state.selectedDate) {
      els.sumDateTime.textContent = `${U.formatDatePretty(state.selectedDate)} (elige hora)`;
      els.sumDateTime.style.color = "";
    } else {
      els.sumDateTime.textContent = "Sin seleccionar";
      els.sumDateTime.style.color = "";
    }

    const ready = Boolean(totals.count > 0 && !unavail && state.selectedDate && state.selectedTime);
    els.submitBookingBtn.disabled = !ready;

    // Sticky Bar
    const confirming = !els.confirmationView.classList.contains("hidden");
    if (totals.count > 0 && !confirming) {
      els.stickyBar.classList.remove("hidden");
      const labelCount = totals.count > 1 ? `(${totals.count} servicios) ` : "";
      els.stickyTitle.textContent = `${labelCount}${U.formatMoney(totals.totalPrice, state.config)} · ${U.formatDuration(totals.totalDuration)}`;
      if (ready) {
        els.stickySub.textContent = `${U.formatDatePretty(state.selectedDate)} · ${U.formatTime12h(state.selectedTime)}`;
        els.stickyActionBtn.textContent = "Ir a confirmar →";
      } else {
        els.stickySub.textContent = totals.combinedName;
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
    const totals = getSelectionTotals();
    if (!totals.count || !state.selectedDate || !state.selectedTime) {
      U.showToast("Selecciona al menos un servicio, fecha y hora primero.", "error");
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
        serviceId: state.selectedServices[0].id,
        serviceIds: state.selectedServices.map((s) => s.id),
        serviceName: totals.combinedName,
        price: totals.totalPrice,
        duration: totals.totalDuration,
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
    els.confService.textContent = `${booking.serviceName} (${U.formatDuration(booking.duration)})`;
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
        `• Servicio(s): ${booking.serviceName} (${U.formatMoney(booking.price, cfg)})`,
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
