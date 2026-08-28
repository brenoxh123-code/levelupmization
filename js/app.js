/* ==========================================================================
   RPG DA VIDA REAL — app.js
   Persistência 100% local via localStorage. Nenhum backend necessário.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "rpgVidaReal_v1";
  const DAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
  const DAY_LABELS = { domingo: "Dom", segunda: "Seg", terca: "Ter", quarta: "Qua", quinta: "Qui", sexta: "Sex", sabado: "Sáb" };
  const ATTRS = ["forca", "agilidade", "vitalidade", "inteligencia"];
  const ATTR_LABELS = { forca: "Força", agilidade: "Agilidade", vitalidade: "Vitalidade", inteligencia: "Inteligência" };

  // ---------------------------------------------------------------------
  // STATE
  // ---------------------------------------------------------------------
  let state = null;

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function todayWeekday() {
    return DAYS[new Date().getDay()];
  }

  function defaultState() {
    return {
      profile: null, // {name, age, gender, weight, height, activityFactor}
      goals: { calories: 0, protein: 0, carbs: 0, fat: 0 },
      totalXp: 0,
      coins: 0,
      attributes: { forca: 0, agilidade: 0, vitalidade: 0, inteligencia: 0 },
      foods: [],           // {id, name, kcal, protein, carbs, fat}
      mealLog: {},          // { 'YYYY-MM-DD': [{id, foodId, name, servings, kcal, protein, carbs, fat}] }
      workoutPlan: {         // { segunda: [{id,name,note,attr,xp}], ... }
        domingo: [], segunda: [], terca: [], quarta: [], quinta: [], sexta: [], sabado: []
      },
      workoutLog: {},        // { 'YYYY-MM-DD': [exerciseId, ...] }
      tasks: [],             // {id, text, category, attr, xp, recurrence:{type:'diaria'}|{type:'dias',days:[0..6]}, time:"HH:MM"|null}
      taskLog: {},            // { 'YYYY-MM-DD': [taskId, ...] } — conclusões por dia (substitui o antigo "done")
      rewards: [],           // {id, name, cost, icon}
      redeemHistory: [],
      lastActiveDate: todayKey()
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // merge in any new default keys for forward-compat
      const merged = Object.assign(defaultState(), parsed, {
        goals: Object.assign(defaultState().goals, parsed.goals),
        attributes: Object.assign(defaultState().attributes, parsed.attributes),
        workoutPlan: Object.assign(defaultState().workoutPlan, parsed.workoutPlan),
        taskLog: parsed.taskLog || {}
      });
      // migração: tarefas salvas no formato antigo (com "done" boolean e sem recurrence)
      const today = todayKey();
      merged.tasks = (merged.tasks || []).map((t) => {
        const migrated = Object.assign({}, t);
        if (!migrated.recurrence) migrated.recurrence = { type: "diaria" };
        if (migrated.time === undefined) migrated.time = null;
        if (migrated.done === true) {
          if (!merged.taskLog[today]) merged.taskLog[today] = [];
          if (!merged.taskLog[today].includes(migrated.id)) merged.taskLog[today].push(migrated.id);
        }
        delete migrated.done;
        return migrated;
      });
      return merged;
    } catch (e) {
      console.error("Falha ao ler dados salvos:", e);
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error("Falha ao salvar dados:", e);
      showToast("Erro ao salvar. Armazenamento cheio?", "warn");
    }
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function weekdayIndexOf(dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    return new Date(y, m - 1, d).getDay();
  }

  function isTaskScheduledOn(task, dateKey) {
    if (!task.recurrence || task.recurrence.type === "diaria") return true;
    return (task.recurrence.days || []).includes(weekdayIndexOf(dateKey));
  }

  // ---------------------------------------------------------------------
  // DAILY ROLLOVER — ciclo de 24h. Ao virar o dia, as missões "diárias" e
  // as agendadas para os dias específicos se renovam automaticamente
  // (a conclusão é controlada por data em state.taskLog, então não é
  // necessário "zerar" nada manualmente — cada dia já nasce zerado).
  // ---------------------------------------------------------------------
  function rolloverIfNeeded() {
    const today = todayKey();
    if (state.lastActiveDate && state.lastActiveDate !== today) {
      const prevDate = state.lastActiveDate;
      state.lastActiveDate = today;
      saveState();
      showToast("🔄 Novo ciclo de 24h — missões renovadas!", "ok");
      return prevDate;
    }
    state.lastActiveDate = today;
    return null;
  }

  // ---------------------------------------------------------------------
  // HARRIS-BENEDICT ENGINE
  // ---------------------------------------------------------------------
  function calcGoals(profile) {
    const { gender, weight, height, age, activityFactor } = profile;
    let bmr;
    if (gender === "masculino") {
      bmr = 88.362 + 13.397 * weight + 4.799 * height - 5.677 * age;
    } else {
      bmr = 447.593 + 9.247 * weight + 3.098 * height - 4.33 * age;
    }
    const tdee = bmr * activityFactor;
    const calories = Math.round(tdee);
    // split clássico: 30% proteína / 40% carbo / 30% gordura
    const protein = Math.round((calories * 0.3) / 4);
    const carbs = Math.round((calories * 0.4) / 4);
    const fat = Math.round((calories * 0.3) / 9);
    return { calories, protein, carbs, fat };
  }

  // ---------------------------------------------------------------------
  // XP / LEVEL / COINS
  // ---------------------------------------------------------------------
  function xpForLevel(level) {
    return level * 100;
  }

  function getLevelInfo() {
    let level = 1;
    let remaining = state.totalXp;
    while (remaining >= xpForLevel(level)) {
      remaining -= xpForLevel(level);
      level++;
    }
    return { level, xpInLevel: remaining, xpToNext: xpForLevel(level) };
  }

  function grantXp(amount, coinAmount) {
    const before = getLevelInfo().level;
    state.totalXp += amount;
    state.coins += coinAmount != null ? coinAmount : amount;
    saveState();
    const after = getLevelInfo().level;
    if (after > before) {
      showToast(`⬆ NÍVEL ${after} ALCANÇADO!`, "levelup");
    } else {
      showToast(`+${amount} XP  ·  +${coinAmount != null ? coinAmount : amount} ◆`, "ok");
    }
  }

  function bumpAttribute(attr, amount) {
    if (!attr || !ATTRS.includes(attr)) return;
    state.attributes[attr] = (state.attributes[attr] || 0) + amount;
  }

  // ---------------------------------------------------------------------
  // TOASTS
  // ---------------------------------------------------------------------
  function showToast(msg, type) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast" + (type === "warn" ? " warn" : type === "levelup" ? " levelup" : "");
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  // ---------------------------------------------------------------------
  // MODAL SYSTEM
  // ---------------------------------------------------------------------
  const modalBackdrop = () => document.getElementById("modal-backdrop");
  let activeCameraStream = null; // referência global p/ garantir que a câmera sempre desliga

  function openModal(title, bodyHtml, onMount) {
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").innerHTML = bodyHtml;
    modalBackdrop().classList.remove("hidden");
    if (onMount) onMount();
  }
  function closeModal() {
    stopCameraStream();
    modalBackdrop().classList.add("hidden");
    document.getElementById("modal-body").innerHTML = "";
  }
  function stopCameraStream() {
    if (activeCameraStream) {
      activeCameraStream.getTracks().forEach((t) => t.stop());
      activeCameraStream = null;
    }
  }

  // ---------------------------------------------------------------------
  // ONBOARDING
  // ---------------------------------------------------------------------
  function initOnboarding() {
    const activityCards = document.querySelectorAll(".activity-card");
    activityCards.forEach((card) => {
      card.addEventListener("click", () => {
        activityCards.forEach((c) => c.classList.remove("selected"));
        card.classList.add("selected");
        document.getElementById("ob-activity-value").value = card.dataset.value;
      });
    });

    document.getElementById("onboarding-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const activityVal = document.getElementById("ob-activity-value").value;
      if (!activityVal) {
        showToast("Selecione seu fator de atividade", "warn");
        return;
      }
      const profile = {
        name: document.getElementById("ob-name").value.trim() || "Aventureiro",
        age: Number(document.getElementById("ob-age").value),
        gender: document.getElementById("ob-gender").value,
        weight: Number(document.getElementById("ob-weight").value),
        height: Number(document.getElementById("ob-height").value),
        activityFactor: Number(activityVal)
      };
      state = defaultState();
      state.profile = profile;
      state.goals = calcGoals(profile);
      saveState();
      boot();
    });
  }

  // ---------------------------------------------------------------------
  // TAB NAVIGATION
  // ---------------------------------------------------------------------
  function initNav() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
        renderAll();
      });
    });
  }

  // ---------------------------------------------------------------------
  // RENDER: TOPBAR + FICHA
  // ---------------------------------------------------------------------
  function renderTopbar() {
    const info = getLevelInfo();
    document.getElementById("hdr-level").textContent = "LV." + info.level;
    document.getElementById("hdr-name").textContent = state.profile.name;
    document.getElementById("hdr-coins").textContent = state.coins;
  }

  function renderFicha() {
    const info = getLevelInfo();
    document.getElementById("avatar-badge").textContent = state.profile.name.charAt(0).toUpperCase();
    document.getElementById("ficha-name").textContent = state.profile.name;
    document.getElementById("ficha-sub").textContent = `Nível ${info.level} · ${capitalize(state.profile.gender === "feminino" ? "Aventureira" : "Aventureiro")}`;
    document.getElementById("xp-label-val").textContent = `${info.xpInLevel} / ${info.xpToNext}`;
    document.getElementById("xp-fill").style.width = Math.min(100, (info.xpInLevel / info.xpToNext) * 100) + "%";

    ATTRS.forEach((a) => {
      document.getElementById("attr-" + a).textContent = state.attributes[a] || 0;
    });

    // status do dia
    const today = todayKey();
    const meals = state.mealLog[today] || [];
    const calConsumed = meals.reduce((s, m) => s + m.kcal, 0);
    document.getElementById("ds-cal-fill").style.width = Math.min(100, (calConsumed / (state.goals.calories || 1)) * 100) + "%";
    document.getElementById("ds-cal-val").textContent = `${Math.round(calConsumed)} / ${state.goals.calories} kcal`;

    const tasksToday = state.tasks.filter((t) => isTaskScheduledOn(t, today));
    const tasksDoneToday = (state.taskLog[today] || []).filter((id) => tasksToday.some((t) => t.id === id)).length;
    document.getElementById("ds-tasks-fill").style.width = tasksToday.length ? Math.min(100, (tasksDoneToday / tasksToday.length) * 100) + "%" : "0%";
    document.getElementById("ds-tasks-val").textContent = `${tasksDoneToday} / ${tasksToday.length}`;

    const wd = todayWeekday();
    const planToday = state.workoutPlan[wd] || [];
    const doneToday = (state.workoutLog[today] || []).filter((id) => planToday.some((ex) => ex.id === id)).length;
    document.getElementById("ds-workout-fill").style.width = planToday.length ? Math.min(100, (doneToday / planToday.length) * 100) + "%" : "0%";
    document.getElementById("ds-workout-val").textContent = `${doneToday} / ${planToday.length}`;
  }

  function capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  // ---------------------------------------------------------------------
  // RENDER: ALIMENTAÇÃO
  // ---------------------------------------------------------------------
  function renderFood() {
    const today = todayKey();
    const meals = state.mealLog[today] || [];
    const totals = meals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );

    document.getElementById("food-cal-val").textContent = Math.round(totals.kcal);
    document.getElementById("food-cal-goal").textContent = state.goals.calories;
    document.getElementById("food-cal-fill").style.width = Math.min(100, (totals.kcal / (state.goals.calories || 1)) * 100) + "%";
    document.getElementById("food-p-val").textContent = Math.round(totals.protein);
    document.getElementById("food-p-goal").textContent = state.goals.protein;
    document.getElementById("food-c-val").textContent = Math.round(totals.carbs);
    document.getElementById("food-c-goal").textContent = state.goals.carbs;
    document.getElementById("food-f-val").textContent = Math.round(totals.fat);
    document.getElementById("food-f-goal").textContent = state.goals.fat;

    // log de hoje
    const logList = document.getElementById("food-log-list");
    if (!meals.length) {
      logList.innerHTML = `<div class="empty-state">Nenhum alimento registrado hoje. Toque em um item de "Meus Alimentos" para registrar.</div>`;
    } else {
      logList.innerHTML = meals
        .map(
          (m) => `
        <div class="row-card">
          <div class="row-main">
            <div class="row-title">${escapeHtml(m.name)}</div>
            <div class="row-sub">${m.servings}x porção · ${Math.round(m.kcal)} kcal · P${Math.round(m.protein)} C${Math.round(m.carbs)} G${Math.round(m.fat)}</div>
          </div>
          <div class="row-actions">
            <button class="btn-mini danger" data-remove-log="${m.id}">✕</button>
          </div>
        </div>`
        )
        .join("");
      logList.querySelectorAll("[data-remove-log]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.mealLog[today] = state.mealLog[today].filter((m) => m.id !== btn.dataset.removeLog);
          saveState();
          renderAll();
        });
      });
    }

    // catálogo
    const catList = document.getElementById("food-catalog-list");
    if (!state.foods.length) {
      catList.innerHTML = `<div class="empty-state">Você ainda não cadastrou alimentos. Toque em "+ NOVO" para começar.</div>`;
    } else {
      catList.innerHTML = state.foods
        .map(
          (f) => `
        <div class="row-card" data-log-food="${f.id}">
          <div class="row-main">
            <div class="row-title">${escapeHtml(f.name)}</div>
            <div class="row-sub">${f.kcal} kcal · P${f.protein}g C${f.carbs}g G${f.fat}g / porção</div>
          </div>
          <div class="row-actions">
            <button class="btn-mini danger" data-del-food="${f.id}">🗑</button>
          </div>
        </div>`
        )
        .join("");
      catList.querySelectorAll("[data-log-food]").forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target.closest("[data-del-food]")) return;
          openLogFoodModal(row.dataset.logFood);
        });
      });
      catList.querySelectorAll("[data-del-food]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          state.foods = state.foods.filter((f) => f.id !== btn.dataset.delFood);
          saveState();
          renderAll();
        });
      });
    }
  }

  function openAddFoodModal() {
    const hasTaco = Array.isArray(window.TACO_FOODS) && window.TACO_FOODS.length;
    const hasCameraApi = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasBarcodeDetector = "BarcodeDetector" in window;

    openModal(
      "NOVO ALIMENTO",
      `
      <div class="mode-switch" id="mf-mode-switch">
        ${hasTaco ? `<button type="button" class="mode-btn active" data-mode="taco">🔎 Tabela TACO</button>` : ""}
        <button type="button" class="mode-btn ${hasTaco ? "" : "active"}" data-mode="barcode">📷 Código de barras</button>
        <button type="button" class="mode-btn" data-mode="manual">✏️ Manual</button>
      </div>

      ${hasTaco ? `
      <div class="mode-section" id="mf-section-taco">
        <div class="field">
          <span>Buscar na base local (offline)</span>
          <input type="text" id="mf-taco-search" placeholder="Ex: arroz, frango, banana..." autocomplete="off">
          <div id="mf-taco-results" class="taco-results"></div>
        </div>
      </div>
      ` : ""}

      <div class="mode-section" id="mf-section-barcode" style="display:${hasTaco ? "none" : "block"};">
        ${hasCameraApi && hasBarcodeDetector ? `
        <button type="button" class="btn-secondary btn-block" id="mf-cam-toggle">📷 Ativar câmera e escanear</button>
        <div class="camera-wrap hidden" id="mf-cam-wrap">
          <video id="mf-cam-video" autoplay playsinline muted></video>
          <div class="camera-hint">Aponte para o código de barras do produto</div>
        </div>
        <div class="field-divider">— ou digite o código —</div>
        ` : `
        <div class="camera-unsupported">Seu navegador não permite escanear pela câmera aqui. Digite o código de barras manualmente abaixo.</div>
        `}
        <div class="field-row">
          <div class="field" style="flex:2;"><span>Código de barras (EAN/UPC)</span><input type="text" id="mf-barcode-input" inputmode="numeric" placeholder="Ex: 7891000100103"></div>
          <div class="field" style="flex:1; justify-content:flex-end;"><span>&nbsp;</span><button type="button" class="btn-add" id="mf-barcode-lookup" style="height:44px;">BUSCAR</button></div>
        </div>
        <div class="barcode-status" id="mf-barcode-status"></div>
        <div class="camera-unsupported">Busca produtos no banco público Open Food Facts — precisa de internet. Nem todo produto brasileiro está cadastrado lá.</div>
      </div>

      <div class="mode-section" id="mf-section-portion" style="display:none;">
        <div class="field">
          <span>Peso da porção (g)</span>
          <input type="number" id="mf-portion" value="100" min="1">
          <div class="taco-source-note" id="mf-source-note"></div>
        </div>
      </div>

      <div class="field-divider" id="mf-manual-divider">dados do alimento</div>
      <div class="field"><span>Nome</span><input type="text" id="mf-name" placeholder="Ex: Arroz integral (100g)"></div>
      <div class="field-row">
        <div class="field"><span>Kcal / porção</span><input type="number" id="mf-kcal" min="0"></div>
        <div class="field"><span>Proteína (g)</span><input type="number" id="mf-protein" min="0"></div>
      </div>
      <div class="field-row">
        <div class="field"><span>Carboidrato (g)</span><input type="number" id="mf-carbs" min="0"></div>
        <div class="field"><span>Gordura (g)</span><input type="number" id="mf-fat" min="0"></div>
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" id="mf-cancel">Cancelar</button>
        <button class="btn-primary" id="mf-save">Salvar</button>
      </div>
    `
    );

    let selectedSource = null; // {name, kcal, protein, carbs, fat} por 100g, de qualquer origem

    function showPortionSection(sourceLabel) {
      document.getElementById("mf-section-portion").style.display = "block";
      document.getElementById("mf-portion").value = 100;
      document.getElementById("mf-source-note").textContent = sourceLabel;
    }

    function applyPortion() {
      if (!selectedSource) return;
      const grams = Number(document.getElementById("mf-portion").value) || 0;
      const ratio = grams / 100;
      document.getElementById("mf-name").value = `${selectedSource.name} (${grams}g)`;
      document.getElementById("mf-kcal").value = Math.round(selectedSource.kcal * ratio);
      document.getElementById("mf-protein").value = round1(selectedSource.protein * ratio);
      document.getElementById("mf-carbs").value = round1(selectedSource.carbs * ratio);
      document.getElementById("mf-fat").value = round1(selectedSource.fat * ratio);
    }
    document.getElementById("mf-portion").addEventListener("input", applyPortion);

    // ---------------- seletor de modo ----------------
    const modeButtons = document.querySelectorAll("#mf-mode-switch .mode-btn");
    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        modeButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        stopCameraStream();
        const tacoSection = document.getElementById("mf-section-taco");
        const barcodeSection = document.getElementById("mf-section-barcode");
        if (tacoSection) tacoSection.style.display = btn.dataset.mode === "taco" ? "block" : "none";
        barcodeSection.style.display = btn.dataset.mode === "barcode" ? "block" : "none";
        if (btn.dataset.mode === "manual") {
          document.getElementById("mf-section-portion").style.display = "none";
          selectedSource = null;
          document.getElementById("mf-name").focus();
        }
      });
    });

    // ---------------- busca TACO ----------------
    if (hasTaco) {
      const searchInput = document.getElementById("mf-taco-search");
      const resultsBox = document.getElementById("mf-taco-results");
      searchInput.addEventListener("input", () => {
        const q = searchInput.value.trim().toLowerCase();
        if (q.length < 2) { resultsBox.innerHTML = ""; resultsBox.classList.remove("open"); return; }
        const matches = window.TACO_FOODS.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 8);
        resultsBox.innerHTML = matches.length
          ? matches.map((f) => `<button type="button" class="taco-result-item" data-idx="${window.TACO_FOODS.indexOf(f)}">
              <span class="tri-name">${escapeHtml(f.name)}</span>
              <span class="tri-kcal">${f.kcal} kcal/100g</span>
            </button>`).join("")
          : `<div class="taco-result-empty">Nenhum alimento encontrado na base local.</div>`;
        resultsBox.classList.add("open");
        resultsBox.querySelectorAll(".taco-result-item").forEach((btn) => {
          btn.addEventListener("click", () => {
            const f = window.TACO_FOODS[Number(btn.dataset.idx)];
            selectedSource = f;
            searchInput.value = f.name;
            resultsBox.innerHTML = "";
            resultsBox.classList.remove("open");
            showPortionSection(`Base: Tabela TACO · ${f.kcal} kcal / ${f.protein}g P / ${f.carbs}g C / ${f.fat}g G por 100g`);
            applyPortion();
          });
        });
      });
    }

    // ---------------- código de barras ----------------
    const statusEl = document.getElementById("mf-barcode-status");

    async function lookupBarcode(code) {
      code = (code || "").trim();
      if (!code) { showToast("Digite ou escaneie um código", "warn"); return; }
      statusEl.textContent = "Buscando produto...";
      statusEl.className = "barcode-status";
      try {
        const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
        const data = await res.json();
        if (data.status !== 1 || !data.product) {
          statusEl.textContent = "Produto não encontrado nessa base. Tente preencher manualmente.";
          statusEl.className = "barcode-status warn";
          return;
        }
        const p = data.product;
        const n = p.nutriments || {};
        const kcal = n["energy-kcal_100g"] != null ? n["energy-kcal_100g"] : (n["energy-kcal"] || 0);
        const productName = p.product_name_pt || p.product_name || `Produto ${code}`;
        selectedSource = {
          name: productName,
          kcal: Number(kcal) || 0,
          protein: Number(n["proteins_100g"]) || 0,
          carbs: Number(n["carbohydrates_100g"]) || 0,
          fat: Number(n["fat_100g"]) || 0
        };
        statusEl.textContent = `Encontrado: ${productName}`;
        statusEl.className = "barcode-status ok";
        showPortionSection(`Base: Open Food Facts · ${selectedSource.kcal} kcal / ${selectedSource.protein}g P / ${selectedSource.carbs}g C / ${selectedSource.fat}g G por 100g`);
        applyPortion();
      } catch (err) {
        console.error(err);
        statusEl.textContent = "Falha ao consultar. Verifique sua conexão com a internet.";
        statusEl.className = "barcode-status warn";
      }
    }

    document.getElementById("mf-barcode-lookup").addEventListener("click", () => {
      lookupBarcode(document.getElementById("mf-barcode-input").value);
    });
    document.getElementById("mf-barcode-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") lookupBarcode(document.getElementById("mf-barcode-input").value);
    });

    // ---------------- câmera (opcional, quando suportado) ----------------
    const camToggle = document.getElementById("mf-cam-toggle");
    if (camToggle) {
      let scanning = false;
      let scanInterval = null;
      camToggle.addEventListener("click", async () => {
        const camWrap = document.getElementById("mf-cam-wrap");
        if (scanning) {
          scanning = false;
          clearInterval(scanInterval);
          stopCameraStream();
          camWrap.classList.add("hidden");
          camToggle.textContent = "📷 Ativar câmera e escanear";
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
          activeCameraStream = stream;
          const video = document.getElementById("mf-cam-video");
          video.srcObject = stream;
          await video.play();
          camWrap.classList.remove("hidden");
          camToggle.textContent = "✕ Parar câmera";
          scanning = true;
          const detector = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
          scanInterval = setInterval(async () => {
            if (!scanning) return;
            try {
              const codes = await detector.detect(video);
              if (codes && codes.length) {
                scanning = false;
                clearInterval(scanInterval);
                stopCameraStream();
                camWrap.classList.add("hidden");
                camToggle.textContent = "📷 Ativar câmera e escanear";
                document.getElementById("mf-barcode-input").value = codes[0].rawValue;
                lookupBarcode(codes[0].rawValue);
              }
            } catch (e) { /* frame sem leitura, segue tentando */ }
          }, 350);
        } catch (err) {
          showToast("Não foi possível acessar a câmera", "warn");
        }
      });
    }

    // ---------------- ações finais ----------------
    document.getElementById("mf-cancel").addEventListener("click", closeModal);
    document.getElementById("mf-save").addEventListener("click", () => {
      const name = document.getElementById("mf-name").value.trim();
      if (!name) { showToast("Dê um nome ao alimento", "warn"); return; }
      state.foods.push({
        id: uid(),
        name,
        kcal: Number(document.getElementById("mf-kcal").value) || 0,
        protein: Number(document.getElementById("mf-protein").value) || 0,
        carbs: Number(document.getElementById("mf-carbs").value) || 0,
        fat: Number(document.getElementById("mf-fat").value) || 0
      });
      saveState();
      closeModal();
      renderAll();
    });
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function openLogFoodModal(foodId) {
    const food = state.foods.find((f) => f.id === foodId);
    if (!food) return;
    openModal(
      "REGISTRAR · " + food.name,
      `
      <div class="field"><span>Quantidade de porções</span><input type="number" id="lf-servings" value="1" min="0.25" step="0.25"></div>
      <div class="modal-actions">
        <button class="btn-secondary" id="lf-cancel">Cancelar</button>
        <button class="btn-primary" id="lf-save">Registrar</button>
      </div>
    `
    );
    document.getElementById("lf-cancel").addEventListener("click", closeModal);
    document.getElementById("lf-save").addEventListener("click", () => {
      const servings = Number(document.getElementById("lf-servings").value) || 1;
      const today = todayKey();
      if (!state.mealLog[today]) state.mealLog[today] = [];
      state.mealLog[today].push({
        id: uid(),
        foodId: food.id,
        name: food.name,
        servings,
        kcal: food.kcal * servings,
        protein: food.protein * servings,
        carbs: food.carbs * servings,
        fat: food.fat * servings
      });
      saveState();
      closeModal();
      renderAll();
    });
  }

  // ---------------------------------------------------------------------
  // RENDER: TREINOS
  // ---------------------------------------------------------------------
  let selectedWorkoutDay = todayWeekday();

  function renderWorkoutDayTabs() {
    const wrap = document.getElementById("workout-day-tabs");
    wrap.innerHTML = DAYS.map(
      (d) => `<button class="day-tab ${d === selectedWorkoutDay ? "active" : ""}" data-day="${d}">${DAY_LABELS[d]}</button>`
    ).join("");
    wrap.querySelectorAll(".day-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedWorkoutDay = btn.dataset.day;
        renderWorkout();
      });
    });
  }

  function renderWorkout() {
    renderWorkoutDayTabs();
    document.getElementById("workout-day-title").textContent = `[ ${DAY_LABELS[selectedWorkoutDay].toUpperCase()} ]`;
    const list = document.getElementById("workout-list");
    const plan = state.workoutPlan[selectedWorkoutDay] || [];
    const today = todayKey();
    const isToday = selectedWorkoutDay === todayWeekday();
    const doneList = state.workoutLog[today] || [];

    if (!plan.length) {
      list.innerHTML = `<div class="empty-state">Nenhum exercício para ${DAY_LABELS[selectedWorkoutDay]}. Toque em "+ EXERCÍCIO".</div>`;
      return;
    }

    list.innerHTML = plan
      .map((ex) => {
        const checked = isToday && doneList.includes(ex.id);
        return `
        <div class="row-card ${checked ? "done" : ""}">
          <button class="checkbox-btn ${checked ? "checked" : ""}" data-toggle-ex="${ex.id}" ${isToday ? "" : "disabled"}>${checked ? "✓" : ""}</button>
          <div class="row-main">
            <div class="row-title">${escapeHtml(ex.name)}</div>
            <div class="row-sub">${ex.note ? escapeHtml(ex.note) + " · " : ""}${ATTR_LABELS[ex.attr] || ""} · +${ex.xp} XP</div>
          </div>
          <div class="row-actions">
            <button class="btn-mini danger" data-del-ex="${ex.id}">🗑</button>
          </div>
        </div>`;
      })
      .join("");

    list.querySelectorAll("[data-toggle-ex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const exId = btn.dataset.toggleEx;
        const ex = plan.find((e) => e.id === exId);
        if (!state.workoutLog[today]) state.workoutLog[today] = [];
        const idx = state.workoutLog[today].indexOf(exId);
        if (idx >= 0) {
          state.workoutLog[today].splice(idx, 1);
        } else {
          state.workoutLog[today].push(exId);
          bumpAttribute(ex.attr, 1);
          grantXp(ex.xp, ex.xp);
        }
        saveState();
        renderAll();
      });
    });
    list.querySelectorAll("[data-del-ex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.workoutPlan[selectedWorkoutDay] = state.workoutPlan[selectedWorkoutDay].filter((e) => e.id !== btn.dataset.delEx);
        saveState();
        renderAll();
      });
    });
  }

  function openAddExerciseModal() {
    openModal(
      "NOVO EXERCÍCIO · " + DAY_LABELS[selectedWorkoutDay],
      `
      <div class="field"><span>Nome do exercício</span><input type="text" id="mx-name" placeholder="Ex: Supino reto 4x10"></div>
      <div class="field"><span>Observação (opcional)</span><input type="text" id="mx-note" placeholder="Ex: carga leve"></div>
      <div class="field">
        <span>Atributo treinado</span>
        <div class="attr-select" id="mx-attr">
          ${ATTRS.map((a, i) => `<button type="button" class="attr-opt ${i === 0 ? "selected" : ""}" data-attr="${a}">${ATTR_LABELS[a]}</button>`).join("")}
        </div>
      </div>
      <div class="field"><span>XP ao concluir</span><input type="number" id="mx-xp" value="15" min="1"></div>
      <div class="modal-actions">
        <button class="btn-secondary" id="mx-cancel">Cancelar</button>
        <button class="btn-primary" id="mx-save">Salvar</button>
      </div>
    `
    );
    let selectedAttr = ATTRS[0];
    document.getElementById("mx-attr").querySelectorAll(".attr-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#mx-attr .attr-opt").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedAttr = btn.dataset.attr;
      });
    });
    document.getElementById("mx-cancel").addEventListener("click", closeModal);
    document.getElementById("mx-save").addEventListener("click", () => {
      const name = document.getElementById("mx-name").value.trim();
      if (!name) { showToast("Dê um nome ao exercício", "warn"); return; }
      state.workoutPlan[selectedWorkoutDay].push({
        id: uid(),
        name,
        note: document.getElementById("mx-note").value.trim(),
        attr: selectedAttr,
        xp: Number(document.getElementById("mx-xp").value) || 10
      });
      saveState();
      closeModal();
      renderAll();
    });
  }

  // ---------------------------------------------------------------------
  // RENDER: MISSÕES
  // ---------------------------------------------------------------------
  let missionFilter = "todas";

  function initMissionFilter() {
    document.querySelectorAll("#mission-filter .mf-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#mission-filter .mf-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        missionFilter = btn.dataset.filter;
        renderMissions();
      });
    });
  }

  const DAY_LETTERS = { domingo: "D", segunda: "S", terca: "T", quarta: "Q", quinta: "Q", sexta: "S", sabado: "S" };

  function recurrenceLabel(task) {
    if (!task.recurrence || task.recurrence.type === "diaria") return "Diária";
    const days = (task.recurrence.days || []).slice().sort();
    if (days.length === 7) return "Diária";
    return days.map((i) => DAY_LABELS[DAYS[i]]).join(" ");
  }

  function renderMissions() {
    const list = document.getElementById("mission-list");
    const today = todayKey();
    const doneToday = state.taskLog[today] || [];
    const scheduledToday = state.tasks.filter((t) => isTaskScheduledOn(t, today));
    const tasks = scheduledToday
      .filter((t) => missionFilter === "todas" || t.category === missionFilter)
      .slice()
      .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));

    if (!tasks.length) {
      list.innerHTML = `<div class="empty-state">Nenhuma missão agendada para hoje. Toque em "+ MISSÃO" para adicionar.</div>`;
      return;
    }
    list.innerHTML = tasks
      .map((t) => {
        const done = doneToday.includes(t.id);
        return `
      <div class="row-card ${done ? "done" : ""}">
        <button class="checkbox-btn ${done ? "checked" : ""}" data-toggle-task="${t.id}">${done ? "✓" : ""}</button>
        <div class="row-main">
          <div class="row-title">${escapeHtml(t.text)}</div>
          <div class="row-sub">
            <span class="tag ${t.category}">${t.category === "casa" ? "Casa" : "Trabalho"}</span>
            &nbsp;<span class="tag recur">${recurrenceLabel(t)}</span>
            ${t.time ? `&nbsp;<span class="tag time">⏰ ${t.time}</span>` : ""}
            &nbsp;${ATTR_LABELS[t.attr] || ""} &nbsp;<span class="xp-tag">+${t.xp} XP</span>
          </div>
        </div>
        <div class="row-actions">
          <button class="btn-mini danger" data-del-task="${t.id}">🗑</button>
        </div>
      </div>`;
      })
      .join("");

    list.querySelectorAll("[data-toggle-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const taskId = btn.dataset.toggleTask;
        const t = state.tasks.find((x) => x.id === taskId);
        if (!state.taskLog[today]) state.taskLog[today] = [];
        const idx = state.taskLog[today].indexOf(taskId);
        if (idx >= 0) {
          state.taskLog[today].splice(idx, 1);
          saveState();
        } else {
          state.taskLog[today].push(taskId);
          bumpAttribute(t.attr, 1);
          grantXp(t.xp, t.xp);
        }
        renderAll();
      });
    });
    list.querySelectorAll("[data-del-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tasks = state.tasks.filter((t) => t.id !== btn.dataset.delTask);
        saveState();
        renderAll();
      });
    });
  }

  function openAddTaskModal() {
    openModal(
      "NOVA MISSÃO",
      `
      <div class="field"><span>Descrição</span><input type="text" id="mt-text" placeholder="Ex: Lavar a louça"></div>
      <div class="field">
        <span>Categoria</span>
        <div class="chip-select" id="mt-cat">
          <button type="button" class="selected" data-cat="casa">Casa</button>
          <button type="button" data-cat="trabalho">Trabalho</button>
        </div>
      </div>
      <div class="field">
        <span>Repetição</span>
        <label class="daily-toggle">
          <input type="checkbox" id="mt-daily" checked>
          <span>Todos os dias</span>
        </label>
        <div class="day-picker" id="mt-day-picker" style="display:none;">
          ${DAYS.map((d, i) => `<button type="button" class="day-circle" data-day="${i}">${DAY_LETTERS[d]}</button>`).join("")}
        </div>
        <div class="day-picker-hint" id="mt-day-hint"></div>
      </div>
      <div class="field-row">
        <div class="field"><span>Horário (opcional)</span><input type="time" id="mt-time"></div>
        <div class="field"><span>XP ao concluir</span><input type="number" id="mt-xp" value="10" min="1"></div>
      </div>
      <div class="field">
        <span>Atributo treinado</span>
        <div class="attr-select" id="mt-attr">
          ${ATTRS.map((a, i) => `<button type="button" class="attr-opt ${a === "inteligencia" ? "selected" : ""}" data-attr="${a}">${ATTR_LABELS[a]}</button>`).join("")}
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" id="mt-cancel">Cancelar</button>
        <button class="btn-primary" id="mt-save">Salvar</button>
      </div>
    `
    );
    let selectedCat = "casa";
    let selectedAttr = "inteligencia";
    let selectedDays = new Set();

    document.getElementById("mt-cat").querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#mt-cat button").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedCat = btn.dataset.cat;
      });
    });
    document.getElementById("mt-attr").querySelectorAll(".attr-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#mt-attr .attr-opt").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedAttr = btn.dataset.attr;
      });
    });

    const dailyCheckbox = document.getElementById("mt-daily");
    const dayPicker = document.getElementById("mt-day-picker");
    const dayHint = document.getElementById("mt-day-hint");
    function updateDayHint() {
      const n = selectedDays.size;
      dayHint.textContent = n === 0 ? "Selecione ao menos um dia" : n === 1 ? "1x por semana" : `${n}x por semana`;
    }
    dailyCheckbox.addEventListener("change", () => {
      dayPicker.style.display = dailyCheckbox.checked ? "none" : "flex";
      dayHint.style.display = dailyCheckbox.checked ? "none" : "block";
    });
    dayPicker.querySelectorAll(".day-circle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.day);
        if (selectedDays.has(idx)) { selectedDays.delete(idx); btn.classList.remove("selected"); }
        else { selectedDays.add(idx); btn.classList.add("selected"); }
        updateDayHint();
      });
    });

    document.getElementById("mt-cancel").addEventListener("click", closeModal);
    document.getElementById("mt-save").addEventListener("click", () => {
      const text = document.getElementById("mt-text").value.trim();
      if (!text) { showToast("Descreva a missão", "warn"); return; }
      let recurrence;
      if (dailyCheckbox.checked) {
        recurrence = { type: "diaria" };
      } else {
        if (!selectedDays.size) { showToast("Selecione ao menos um dia da semana", "warn"); return; }
        recurrence = { type: "dias", days: Array.from(selectedDays) };
      }
      state.tasks.push({
        id: uid(),
        text,
        category: selectedCat,
        attr: selectedAttr,
        xp: Number(document.getElementById("mt-xp").value) || 10,
        recurrence,
        time: document.getElementById("mt-time").value || null
      });
      saveState();
      closeModal();
      renderAll();
    });
  }

  // ---------------------------------------------------------------------
  // RENDER: LOJA
  // ---------------------------------------------------------------------
  function renderShop() {
    document.getElementById("shop-coins").textContent = state.coins;
    const grid = document.getElementById("shop-list");
    if (!state.rewards.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Nenhuma recompensa cadastrada ainda. Crie seus prêmios!</div>`;
      return;
    }
    grid.innerHTML = state.rewards
      .map(
        (r) => `
      <div class="shop-card">
        <button class="shop-del" data-del-reward="${r.id}">✕</button>
        <div class="shop-icon">${r.icon || "🎁"}</div>
        <div class="shop-name">${escapeHtml(r.name)}</div>
        <div class="shop-cost">◆ ${r.cost}</div>
        <button class="shop-buy" data-buy-reward="${r.id}" ${state.coins < r.cost ? "disabled" : ""}>RESGATAR</button>
      </div>`
      )
      .join("");

    grid.querySelectorAll("[data-buy-reward]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const r = state.rewards.find((x) => x.id === btn.dataset.buyReward);
        if (state.coins < r.cost) return;
        state.coins -= r.cost;
        state.redeemHistory.push({ id: uid(), rewardId: r.id, name: r.name, cost: r.cost, date: todayKey() });
        saveState();
        showToast(`Resgatado: ${r.name}`, "ok");
        renderAll();
      });
    });
    grid.querySelectorAll("[data-del-reward]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rewards = state.rewards.filter((r) => r.id !== btn.dataset.delReward);
        saveState();
        renderAll();
      });
    });
  }

  function openAddRewardModal() {
    openModal(
      "NOVA RECOMPENSA",
      `
      <div class="field"><span>Nome do prêmio</span><input type="text" id="mr-name" placeholder="Ex: Refeição livre"></div>
      <div class="field-row">
        <div class="field"><span>Custo em XP/moedas</span><input type="number" id="mr-cost" value="50" min="1"></div>
        <div class="field"><span>Ícone (emoji, opcional)</span><input type="text" id="mr-icon" placeholder="🍕" maxlength="4"></div>
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" id="mr-cancel">Cancelar</button>
        <button class="btn-primary" id="mr-save">Salvar</button>
      </div>
    `
    );
    document.getElementById("mr-cancel").addEventListener("click", closeModal);
    document.getElementById("mr-save").addEventListener("click", () => {
      const name = document.getElementById("mr-name").value.trim();
      if (!name) { showToast("Dê um nome à recompensa", "warn"); return; }
      state.rewards.push({
        id: uid(),
        name,
        cost: Number(document.getElementById("mr-cost").value) || 10,
        icon: document.getElementById("mr-icon").value.trim()
      });
      saveState();
      closeModal();
      renderAll();
    });
  }

  // ---------------------------------------------------------------------
  // HISTÓRICO — resumo de dias anteriores (calorias, macros, missões, treino)
  // ---------------------------------------------------------------------
  function computeDaySummary(dateKey) {
    const meals = state.mealLog[dateKey] || [];
    const totals = meals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );

    const scheduledTasks = state.tasks.filter((t) => isTaskScheduledOn(t, dateKey));
    const doneTaskIds = state.taskLog[dateKey] || [];
    const tasksDone = scheduledTasks.filter((t) => doneTaskIds.includes(t.id)).length;

    const weekday = DAYS[weekdayIndexOf(dateKey)];
    const plannedExercises = state.workoutPlan[weekday] || [];
    const doneExerciseIds = state.workoutLog[dateKey] || [];
    const exercisesDone = plannedExercises.filter((ex) => doneExerciseIds.includes(ex.id)).length;

    return {
      dateKey,
      weekday,
      calories: Math.round(totals.kcal),
      protein: Math.round(totals.protein),
      carbs: Math.round(totals.carbs),
      fat: Math.round(totals.fat),
      tasksDone,
      tasksTotal: scheduledTasks.length,
      exercisesDone,
      exercisesTotal: plannedExercises.length,
      hasData: meals.length > 0 || doneTaskIds.length > 0 || doneExerciseIds.length > 0
    };
  }

  function formatDateLabel(dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const weekdayLabel = capitalize(DAY_LABELS[DAYS[date.getDay()]]);
    return `${weekdayLabel} · ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  }

  function openHistoryModal() {
    // reúne todas as datas com algum registro (comida, missão ou treino), exceto hoje
    const today = todayKey();
    const dateSet = new Set([
      ...Object.keys(state.mealLog),
      ...Object.keys(state.taskLog),
      ...Object.keys(state.workoutLog)
    ]);
    dateSet.delete(today);
    const dates = Array.from(dateSet).sort((a, b) => (a < b ? 1 : -1)).slice(0, 30);

    renderHistoryList(dates);
  }

  function renderHistoryList(dates) {
    if (!dates.length) {
      openModal("HISTÓRICO", `<div class="empty-state">Ainda não há dias anteriores registrados. Volte aqui amanhã!</div>`);
      return;
    }
    const body = `
      <div class="hist-list">
        ${dates
          .map((dk) => {
            const s = computeDaySummary(dk);
            return `<button type="button" class="hist-row" data-date="${dk}">
              <span class="hist-date">${formatDateLabel(dk)}</span>
              <span class="hist-mini">
                <span class="hist-chip cal">🔥 ${s.calories} kcal</span>
                <span class="hist-chip task">✅ ${s.tasksDone}/${s.tasksTotal}</span>
                <span class="hist-chip wo">🏋 ${s.exercisesDone}/${s.exercisesTotal}</span>
              </span>
            </button>`;
          })
          .join("")}
      </div>
    `;
    openModal("HISTÓRICO", body);
    document.getElementById("modal-body").querySelectorAll("[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => renderHistoryDetail(btn.dataset.date, dates));
    });
  }

  function renderHistoryDetail(dateKey, allDates) {
    const s = computeDaySummary(dateKey);
    const goals = state.goals;
    const pct = (v, g) => (g ? Math.min(100, Math.round((v / g) * 100)) : 0);
    const body = `
      <button type="button" class="btn-secondary btn-block" id="hist-back" style="margin-bottom:16px;">← Voltar ao histórico</button>
      <div class="section-title" style="margin-top:0;">${formatDateLabel(dateKey)}</div>

      <div class="panel" style="margin-bottom:14px;">
        <div class="ds-item">
          <span class="ds-label">Calorias consumidas</span>
          <div class="bar-track ds-track"><div class="bar-fill fill-cyan" style="width:${pct(s.calories, goals.calories)}%"></div></div>
          <span class="ds-val">${s.calories} / ${goals.calories} kcal</span>
        </div>
        <div class="macro-row" style="margin-top:14px;">
          <div class="macro-chip macro-protein"><span class="macro-chip-label">Proteína</span><span class="macro-chip-val">${s.protein}/${goals.protein}g</span></div>
          <div class="macro-chip macro-carbs"><span class="macro-chip-label">Carbo</span><span class="macro-chip-val">${s.carbs}/${goals.carbs}g</span></div>
          <div class="macro-chip macro-fat"><span class="macro-chip-label">Gordura</span><span class="macro-chip-val">${s.fat}/${goals.fat}g</span></div>
        </div>
      </div>

      <div class="panel" style="margin-bottom:14px;">
        <div class="ds-item">
          <span class="ds-label">Missões concluídas</span>
          <div class="bar-track ds-track"><div class="bar-fill fill-emerald" style="width:${s.tasksTotal ? pct(s.tasksDone, s.tasksTotal) : 0}%"></div></div>
          <span class="ds-val">${s.tasksDone} / ${s.tasksTotal}</span>
        </div>
      </div>

      <div class="panel">
        <div class="ds-item">
          <span class="ds-label">Treino do dia (${capitalize(DAY_LABELS[s.weekday])})</span>
          <div class="bar-track ds-track"><div class="bar-fill fill-orange" style="width:${s.exercisesTotal ? pct(s.exercisesDone, s.exercisesTotal) : 0}%"></div></div>
          <span class="ds-val">${s.exercisesDone} / ${s.exercisesTotal}</span>
        </div>
      </div>
      <p class="ob-hint" style="margin-top:16px;">As metas de calorias/macros exibidas são as suas metas atuais — se você editou a ficha depois desse dia, o comparativo usa a meta de hoje.</p>
    `;
    openModal("HISTÓRICO", body);
    document.getElementById("hist-back").addEventListener("click", () => renderHistoryList(allDates));
  }

  // ---------------------------------------------------------------------
  // SETTINGS (editar perfil / resetar personagem)
  // ---------------------------------------------------------------------
  function openSettingsModal() {
    const p = state.profile;
    openModal(
      "CONFIGURAÇÕES",
      `
      <div class="field"><span>Nome</span><input type="text" id="st-name" value="${escapeHtml(p.name)}"></div>
      <div class="field-row">
        <div class="field"><span>Idade</span><input type="number" id="st-age" value="${p.age}"></div>
        <div class="field"><span>Sexo biológico</span>
          <select id="st-gender">
            <option value="masculino" ${p.gender === "masculino" ? "selected" : ""}>Masculino</option>
            <option value="feminino" ${p.gender === "feminino" ? "selected" : ""}>Feminino</option>
          </select>
        </div>
      </div>
      <div class="field-row">
        <div class="field"><span>Peso (kg)</span><input type="number" id="st-weight" value="${p.weight}" step="0.1"></div>
        <div class="field"><span>Altura (cm)</span><input type="number" id="st-height" value="${p.height}"></div>
      </div>
      <div class="field">
        <span>Fator de atividade</span>
        <select id="st-activity">
          <option value="1.2" ${p.activityFactor == 1.2 ? "selected" : ""}>Sedentário</option>
          <option value="1.375" ${p.activityFactor == 1.375 ? "selected" : ""}>Leve</option>
          <option value="1.55" ${p.activityFactor == 1.55 ? "selected" : ""}>Moderado</option>
          <option value="1.725" ${p.activityFactor == 1.725 ? "selected" : ""}>Intenso</option>
        </select>
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" id="st-cancel">Cancelar</button>
        <button class="btn-primary" id="st-save">Salvar</button>
      </div>
      <button class="btn-ghost btn-block" id="st-reset" style="margin-top:18px; border-color: var(--danger); color: var(--danger);">⚠ APAGAR PERSONAGEM E RECOMEÇAR</button>
    `
    );
    document.getElementById("st-cancel").addEventListener("click", closeModal);
    document.getElementById("st-save").addEventListener("click", () => {
      const profile = {
        name: document.getElementById("st-name").value.trim() || "Aventureiro",
        age: Number(document.getElementById("st-age").value),
        gender: document.getElementById("st-gender").value,
        weight: Number(document.getElementById("st-weight").value),
        height: Number(document.getElementById("st-height").value),
        activityFactor: Number(document.getElementById("st-activity").value)
      };
      state.profile = profile;
      state.goals = calcGoals(profile);
      saveState();
      closeModal();
      renderAll();
      showToast("Ficha atualizada", "ok");
    });
    document.getElementById("st-reset").addEventListener("click", () => {
      if (confirm("Isso vai apagar TODOS os dados salvos neste navegador (personagem, alimentos, treinos, missões e recompensas). Deseja continuar?")) {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
      }
    });
  }

  // ---------------------------------------------------------------------
  // UTIL
  // ---------------------------------------------------------------------
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  // ---------------------------------------------------------------------
  // MASTER RENDER
  // ---------------------------------------------------------------------
  function renderAll() {
    renderTopbar();
    renderFicha();
    renderFood();
    renderWorkout();
    renderMissions();
    renderShop();
  }

  // ---------------------------------------------------------------------
  // GLOBAL LISTENERS
  // ---------------------------------------------------------------------
  function initGlobalListeners() {
    document.getElementById("modal-close").addEventListener("click", closeModal);
    modalBackdrop().addEventListener("click", (e) => {
      if (e.target === modalBackdrop()) closeModal();
    });
    document.getElementById("btn-add-food").addEventListener("click", openAddFoodModal);
    document.getElementById("btn-add-exercise").addEventListener("click", openAddExerciseModal);
    document.getElementById("btn-add-task").addEventListener("click", openAddTaskModal);
    document.getElementById("btn-add-reward").addEventListener("click", openAddRewardModal);
    document.getElementById("btn-open-settings").addEventListener("click", openSettingsModal);
    document.getElementById("btn-open-history").addEventListener("click", openHistoryModal);
    initMissionFilter();
  }

  // ---------------------------------------------------------------------
  // BOOT
  // ---------------------------------------------------------------------
  function boot() {
    if (!state || !state.profile) {
      document.getElementById("onboarding").classList.remove("hidden");
      document.getElementById("app").classList.add("hidden");
      return;
    }
    rolloverIfNeeded();
    document.getElementById("onboarding").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", () => {
    state = loadState() || defaultState();
    initOnboarding();
    initNav();
    initGlobalListeners();
    boot();

    // registra service worker para uso offline / instalação PWA
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch((err) => console.warn("SW falhou:", err));
      });
    }
  });
})();
