document.addEventListener("DOMContentLoaded", () => {
  /* ========================================================================
     1. Utilidades Generales (Toast, Navegación entre 3 Vistas, Buscador)
     ======================================================================== */
  const toastEl = document.getElementById("live-toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  function appendChatMessage(container, senderLabel, text, type = "bot") {
    const p = document.createElement("p");
    p.className = `ai-msg ${type}`;
    const strong = document.createElement("strong");
    strong.textContent = `${senderLabel}: `;
    p.appendChild(strong);
    p.appendChild(document.createTextNode(text));
    container.appendChild(p);
    container.scrollTop = container.scrollHeight;
  }

  // Cambio fluido entre las 3 vistas principales
  const navButtons = document.querySelectorAll(".nav-btn");
  const viewSections = document.querySelectorAll(".view-section");

  function switchView(targetId) {
    navButtons.forEach((btn) => {
      const isSelected = btn.dataset.target === targetId;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });

    viewSections.forEach((section) => {
      const isTarget = section.id === targetId;
      section.hidden = !isTarget;
      section.classList.toggle("active", isTarget);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.target));
  });

  // Botón central inferior de Inicio (Casa)
  const btnHome = document.getElementById("btn-home");
  if (btnHome) {
    btnHome.addEventListener("click", () => {
      switchView("vista-estudiantes");
      showToast("Inicio principal: Vista de Estudiantes activa.");
    });
  }

  // Buscador global superior derecho
  const searchForm = document.getElementById("global-search-form");
  const searchInput = document.getElementById("global-search");

  if (searchForm && searchInput) {
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const query = searchInput.value.trim().toLowerCase();
      const allCards = document.querySelectorAll(".preview-card");

      allCards.forEach((card) => card.classList.remove("search-highlight"));

      if (!query) {
        showToast("Escribe una palabra clave para buscar acciones.");
        return;
      }

      let matches = 0;
      allCards.forEach((card) => {
        if (card.textContent.toLowerCase().includes(query)) {
          card.hidden = false;
          card.classList.add("search-highlight");
          matches++;
        }
      });

      showToast(
        matches > 0
          ? `Se encontraron ${matches} acción(es) relacionadas con "${searchInput.value.trim()}".`
          : `Sin coincidencias directas para "${searchInput.value.trim()}".`
      );
    });
  }

  // Revelación progresiva: Botones "Ver acciones" (2 anticipación -> 4 completas)
  document.querySelectorAll(".btn-toggle-actions").forEach((btn) => {
    btn.addEventListener("click", () => {
      const grid = document.getElementById(btn.dataset.targetGrid);
      const counter = document.getElementById(btn.dataset.counter);
      const total = btn.dataset.total;
      const isExpanded = btn.getAttribute("aria-expanded") === "true";
      const nextState = !isExpanded;

      grid.querySelectorAll(".extra-action").forEach((card) => {
        card.hidden = !nextState;
      });

      btn.setAttribute("aria-expanded", String(nextState));
      btn.textContent = nextState ? "Mostrar menos ↑" : `Ver acciones (${total}) →`;
      if (counter) {
        counter.textContent = nextState
          ? `Mostrando todas (${total} de ${total} disponibles)`
          : `Vista previa (2 de ${total} disponibles)`;
      }
    });
  });

  // Clasificación múltiple (Chips de filtro por vista)
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const view = chip.dataset.view;
      const filter = chip.dataset.filter;

      document.querySelectorAll(`.chip[data-view="${view}"]`).forEach((c) => {
        c.classList.remove("active");
      });
      chip.classList.add("active");

      const section = document.getElementById(`vista-${view}`);
      const cards = section.querySelectorAll(".preview-card");

      cards.forEach((card) => {
        if (filter === "all") {
          card.hidden = card.classList.contains("extra-action");
        } else {
          const cats = card.dataset.category || "";
          card.hidden = !cats.includes(filter);
        }
      });

      // Filtrar también filas de la tabla comparativa en Vista 3
      if (view === "personal") {
        document.querySelectorAll("#comparison-table-body tr").forEach((row) => {
          const cats = row.dataset.category || "";
          row.hidden = filter !== "all" && !cats.includes(filter);
        });
      }
    });
  });

  /* ========================================================================
     2. VISTA 1 (Estudiantes): GPS Simulado + Chat IA dentro del Mapa
     ======================================================================== */
  const btnGps = document.getElementById("btn-activar-ubicacion");
  const gpsStatusPill = document.getElementById("gps-status-pill");
  const gpsStatusText = document.getElementById("gps-status-text");
  const locationHintText = document.getElementById("location-hint-text");
  const mapOriginLabel = document.getElementById("map-origin-label");
  const mapRouteSubtitle = document.getElementById("map-route-subtitle");
  const mapRouteTag = document.getElementById("map-route-tag");
  const mapAiMessages = document.getElementById("map-ai-messages");

  let gpsActive = false;
  let currentMode = "pie";

  const routeConfigs = {
    pie: {
      tag: "Camino más seguro a pie · 12 min · Corredor iluminado (-0.8 kg CO₂)",
      safety: "Ruta Segura 98%"
    },
    bici: {
      tag: "Ciclovía Universitaria · 5 min · Segregada con vigilancia (-1.4 kg CO₂)",
      safety: "Ciclovía Segura 96%"
    },
    bus: {
      tag: "Bus Alimentador Eco · 7 min · Paradero vigilado Puerta 2 (-1.1 kg CO₂)",
      safety: "Ruta Transitada 95%"
    }
  };

  if (btnGps) {
    btnGps.addEventListener("click", () => {
      gpsActive = !gpsActive;
      btnGps.setAttribute("aria-pressed", String(gpsActive));

      if (gpsActive) {
        btnGps.textContent = "📡 Ubicación activa";
        btnGps.classList.add("active-gps");
        gpsStatusPill.className = "status-pill status-ok";
        gpsStatusText.textContent = "GPS conectado";
        locationHintText.textContent =
          "Ubicación detectada en tiempo real: Cruce Av. Brasil con Av. Universitaria.";
        mapOriginLabel.textContent = "Tu ubicación GPS (Av. Brasil / Universitaria)";
        mapRouteSubtitle.textContent =
          "GPS activo · Trazando camino más seguro hacia Puerta Principal";
        appendChatMessage(
          mapAiMessages,
          "EcoBot Mapa",
          "Ubicación GPS sincronizada. Estás a 950 m del campus; el tramo por Av. Universitaria tiene iluminación LED y serenazgo activo.",
          "bot"
        );
        showToast("Ubicación GPS activada y vinculada al mapa.");
      } else {
        btnGps.textContent = "📍 Activar ubicación";
        btnGps.classList.remove("active-gps");
        gpsStatusPill.className = "status-pill status-warning";
        gpsStatusText.textContent = "GPS en espera";
        locationHintText.textContent =
          "Activa tu GPS para calcular el camino más seguro y con menor huella de carbono.";
        mapOriginLabel.textContent = "Origen referencial (Av. Brasil cdra. 18)";
        mapRouteSubtitle.textContent =
          "Ubicación referencial · Ruta recomendada: Av. Universitaria (Iluminada)";
        showToast("Ubicación GPS pausada.");
      }
    });
  }

  // Selector de modo de ruta dentro del mapa
  document.querySelectorAll(".mini-pill-btn").forEach((modeBtn) => {
    modeBtn.addEventListener("click", () => {
      document.querySelectorAll(".mini-pill-btn").forEach((b) => b.classList.remove("active"));
      modeBtn.classList.add("active");
      currentMode = modeBtn.dataset.routeMode;

      const cfg = routeConfigs[currentMode];
      mapRouteTag.textContent = cfg.tag;
      document.getElementById("map-safety-badge").textContent = cfg.safety;
    });
  });

  // Simulación IA de ruta segura dentro del mapa
  function generateMapAiReply(prompt) {
    const q = prompt.toLowerCase();
    if (q.includes("puerta 2") || q.includes("trafico") || q.includes("tráfico")) {
      return "En Puerta 2 el flujo peatonal es fluido y hay control de acceso activo. Si vienes en bicicleta, te conviene ingresar por el acceso norte a 80 metros.";
    }
    if (q.includes("ciclo") || q.includes("bici")) {
      return "La ciclovía segregada de Av. Universitaria está despejada (5 min al campus) y ahorra ~1.4 kg de CO₂ frente al transporte motorizado.";
    }
    if (q.includes("noche") || q.includes("ilumin") || q.includes("segur")) {
      return "Para horario nocturno recomiendo el corredor central de Av. Universitaria: cuenta con 100% de luminarias operativas y módulo de vigilancia cada 2 cuadras.";
    }
    return gpsActive
      ? `Con tu GPS activo (${currentMode === "bici" ? "modo bicicleta" : "ruta segura"}), el trayecto óptimo tarda ${currentMode === "bici" ? "5" : "12"} min por vía principal iluminada.`
      : "Te sugiero activar tu ubicación arriba para ajustar el punto exacto de partida. Mientras tanto, la ruta por Av. Universitaria es la más segura.";
  }

  const mapAiForm = document.getElementById("map-ai-form");
  const mapAiInput = document.getElementById("map-ai-input");

  function handleMapAiQuery(text) {
    if (!text.trim()) return;
    appendChatMessage(mapAiMessages, "Tú", text.trim(), "user");
    setTimeout(() => {
      const reply = generateMapAiReply(text);
      appendChatMessage(mapAiMessages, "EcoBot Mapa", reply, "bot");
    }, 320);
  }

  if (mapAiForm) {
    mapAiForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleMapAiQuery(mapAiInput.value);
      mapAiInput.value = "";
    });
  }

  /* ========================================================================
     3. VISTA 2 (Profesores): Rutina Diaria + Calendario Flotante IA
     ======================================================================== */
  const routineForm = document.getElementById("routine-form");
  const calendarList = document.getElementById("calendar-agenda-list");
  const calendarInsight = document.getElementById("calendar-ai-insight");
  const profStatusText = document.getElementById("prof-status-text");
  const routineResultBox = document.getElementById("rutina-acciones-resultado");
  const btnAccionesRutina = document.getElementById("btn-acciones-rutina");

  const teacherRoutines = [
    { bloque: "08:00 - 11:00", actividad: "Clase HCI (Pab. C)", eco: "Guía digital QR activa" },
    { bloque: "11:30 - 13:00", actividad: "Asesoría (Sala Docentes)", eco: "Apagar proyector al salir" },
    { bloque: "14:00 - 15:00", actividad: "Retorno", eco: "Bus institucional sugerido" }
  ];

  function inferEcoActionForBlock(actividad) {
    const text = actividad.toLowerCase();
    if (text.includes("lab") || text.includes("física") || text.includes("comput")) {
      return "Apagar equipos y fuentes al cierre de práctica";
    }
    if (text.includes("virtual") || text.includes("online") || text.includes("asesor")) {
      return "Sesión remota sin desplazamiento (-1.8 kg CO₂)";
    }
    if (text.includes("clase") || text.includes("pab")) {
      return "Material y asistencia por código QR (0 hojas)";
    }
    return "Ventilación natural y traslado compartido";
  }

  function renderCalendarAgenda() {
    calendarList.innerHTML = "";
    teacherRoutines.forEach((item) => {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${item.bloque}</strong> ${item.actividad} · <span class="highlight-text">${item.eco}</span>`;
      calendarList.appendChild(li);
    });
    profStatusText.textContent = `${teacherRoutines.length} bloques en rutina`;
  }

  if (routineForm) {
    routineForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const bloque = document.getElementById("prof-bloque").value.trim();
      const actividad = document.getElementById("prof-actividad").value.trim();
      if (!bloque || !actividad) return;

      const suggestedEco = inferEcoActionForBlock(actividad);
      teacherRoutines.push({ bloque, actividad, eco: suggestedEco });
      renderCalendarAgenda();

      calendarInsight.innerHTML = `<strong>IA Agenda:</strong> Nuevo bloque "${actividad}" integrado. Acción asignada: <em>${suggestedEco}</em>.`;
      routineForm.reset();
      showToast("Bloque guardado y sincronizado en el calendario flotante IA.");
    });
  }

  if (btnAccionesRutina) {
    btnAccionesRutina.addEventListener("click", () => {
      const itemsHtml = teacherRoutines
        .map((r) => `<li><strong>${r.bloque} (${r.actividad}):</strong> ${r.eco}</li>`)
        .join("");

      routineResultBox.innerHTML = `
        <h4>Acciones recomendadas según tu rutina actual (${teacherRoutines.length} bloques):</h4>
        <ul>${itemsHtml}</ul>
      `;
      routineResultBox.hidden = false;
      showToast("Recomendaciones generadas conforme a tu rutina docente.");
    });
  }

  // Controles del Calendario Flotante IA (Minimizar / Optimizar IA)
  const btnToggleCalendar = document.getElementById("btn-toggle-calendar");
  const calendarWidgetBody = document.getElementById("calendar-widget-body");
  const btnAiSyncCalendar = document.getElementById("btn-ai-sync-calendar");

  if (btnToggleCalendar && calendarWidgetBody) {
    btnToggleCalendar.addEventListener("click", () => {
      const isExpanded = btnToggleCalendar.getAttribute("aria-expanded") === "true";
      calendarWidgetBody.hidden = isExpanded;
      btnToggleCalendar.setAttribute("aria-expanded", String(!isExpanded));
      btnToggleCalendar.textContent = isExpanded ? "+" : "—";
    });
  }

  if (btnAiSyncCalendar) {
    btnAiSyncCalendar.addEventListener("click", () => {
      const savedCO2 = (teacherRoutines.length * 0.75).toFixed(2);
      calendarInsight.innerHTML = `<strong>IA Agenda Optimizada:</strong> Se agruparon ${teacherRoutines.length} actividades con ahorro estimado de <strong>~${savedCO2} kg CO₂</strong> y ~140 hojas hoy.`;
      showToast("Calendario IA recalculado con éxito.");
    });
  }

  /* ========================================================================
     4. VISTA 3 (Personal): Wiki Flotante + Chatbot IA Operativo
     ======================================================================== */
  const wikiTopics = {
    residuos:
      "<strong>Norma ISO 14001 Campus:</strong> Los residuos electrónicos (tóner, cables, baterías) se depositan únicamente en el punto naranja de Almacén Central con ficha de inventario.",
    energia:
      "<strong>Protocolo de Ahorro Eléctrico:</strong> Los pabellones A, B y C reducen hasta ~22% de consumo apagando proyectores, dispensadores y aire acondicionado 15 minutos antes del cierre.",
    emergencias:
      "<strong>Atención de Fugas y Riesgos:</strong> Ante fuga de agua o derrame químico en laboratorio, cerrar llave de paso sectorial y notificar al anexo operativo #401."
  };

  const wikiContentBox = document.getElementById("wiki-content-box");
  document.querySelectorAll(".wiki-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".wiki-pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      const topic = pill.dataset.wikiTopic;
      if (wikiContentBox && wikiTopics[topic]) {
        wikiContentBox.innerHTML = `<p>${wikiTopics[topic]}</p>`;
      }
    });
  });

  // Chatbot IA Operativo (Vista 3)
  const staffAiMessages = document.getElementById("staff-ai-messages");
  const staffAiForm = document.getElementById("staff-ai-form");
  const staffAiInput = document.getElementById("staff-ai-input");

  function generateStaffAiReply(prompt) {
    const q = prompt.toLowerCase();
    if (q.includes("fuga") || q.includes("agua") || q.includes("grifo")) {
      return "Para reportar una fuga de agua: 1) Cierra la válvula de corte del piso correspondiente, 2) Registra el pabellón en Mantenimiento (#401). Cada hora sin atender pierde ~180 litros.";
    }
    if (q.includes("led") || q.includes("luz") || q.includes("ahorro") || q.includes("energ")) {
      return "En Pabellón A, la iluminación LED con sensores de presencia genera un ahorro estimado de ~320 kWh/mes. Puedes verificar su estado en la tabla comparativa superior.";
    }
    if (q.includes("raee") || q.includes("toner") || q.includes("tóner") || q.includes("electr")) {
      return "Según la guía ISO 14001 de la Wiki, los tóner y cables deben llevarse al contenedor naranja de Almacén Central antes del viernes a las 16:00.";
    }
    return "Puedo asistirte con protocolos de residuos ISO 14001, reportes de fugas de agua o estimaciones de ahorro energético por pabellón. ¿Qué área deseas revisar?";
  }

  function handleStaffAiQuery(text) {
    if (!text.trim()) return;
    appendChatMessage(staffAiMessages, "Personal", text.trim(), "user");
    setTimeout(() => {
      const reply = generateStaffAiReply(text);
      appendChatMessage(staffAiMessages, "EcoBot Gestión", reply, "bot");
    }, 320);
  }

  if (staffAiForm) {
    staffAiForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleStaffAiQuery(staffAiInput.value);
      staffAiInput.value = "";
    });
  }

  // Botones de consultas rápidas compartidos por ambos chats IA
  document.querySelectorAll(".quick-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const chatTarget = chip.dataset.chat;
      const promptText = chip.dataset.prompt;
      if (chatTarget === "map") {
        handleMapAiQuery(promptText);
      } else if (chatTarget === "staff") {
        handleStaffAiQuery(promptText);
      }
    });
  });

  /* ========================================================================
     5. Modal Barra Inferior ("Sobre nosotros" y "Términos legales")
     ======================================================================== */
  const infoModal = document.getElementById("info-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const btnCloseModal = document.getElementById("btn-close-modal");

  function openModal(title, content) {
    modalTitle.textContent = title;
    modalBody.textContent = content;
    infoModal.hidden = false;
    btnCloseModal.focus();
  }

  document.getElementById("btn-about")?.addEventListener("click", () => {
    openModal(
      "Sobre nosotros · EcoHuella",
      "EcoHuella es una iniciativa universitaria orientada a reducir la huella ecológica del campus mediante movilidad segura para estudiantes, planificación docente sin papel y gestión operativa eficiente."
    );
  });

  document.getElementById("btn-terms")?.addEventListener("click", () => {
    openModal(
      "Términos legales y Privacidad",
      "Los datos de ubicación GPS y rutinas horarias se procesan localmente en tu navegador con fines de simulación académica y recomendación ambiental, respetando la privacidad de la comunidad universitaria."
    );
  });

  btnCloseModal?.addEventListener("click", () => {
    infoModal.hidden = true;
  });

  infoModal?.addEventListener("click", (e) => {
    if (e.target === infoModal) {
      infoModal.hidden = true;
    }
  });
});