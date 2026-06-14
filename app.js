/* Reps — a self-contained workout tracker. Data lives in localStorage. */
(() => {
  "use strict";

  // ---------- Storage ----------
  const DB_KEY = "reps.db.v1";
  const defaultDB = { routines: [], workouts: [], draft: null };

  function load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) return structuredClone(defaultDB);
      return { ...structuredClone(defaultDB), ...JSON.parse(raw) };
    } catch {
      return structuredClone(defaultDB);
    }
  }
  function save() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }
  const db = load();

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const $ = (sel, root = document) => root.querySelector(sel);

  // ---------- Helpers ----------
  function toast(msg, kind = "") {
    const t = $("#toast");
    t.textContent = msg;
    t.className = "toast " + kind;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add("hidden"), 1800);
  }
  function fmtDate(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  function relDate(ts) {
    const days = Math.floor((Date.now() - ts) / 86400000);
    if (days <= 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return days + " days ago";
    return fmtDate(ts);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  // Volume = sum(reps * weight) for completed sets
  function workoutVolume(w) {
    let v = 0;
    for (const ex of w.exercises)
      for (const s of ex.sets)
        v += (Number(s.reps) || 0) * (Number(s.weight) || 0);
    return v;
  }
  function exerciseNames() {
    const set = new Set();
    db.routines.forEach((r) => r.exercises.forEach((e) => set.add(e)));
    db.workouts.forEach((w) => w.exercises.forEach((e) => set.add(e.name)));
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  // ---------- Router ----------
  const view = $("#view");
  let current = "log";
  function setTab(tab) {
    current = tab;
    document.querySelectorAll(".tab").forEach((b) =>
      b.classList.toggle("active", b.dataset.tab === tab));
    render();
  }
  function render() {
    if (current === "log") renderLog();
    else if (current === "history") renderHistory();
    else if (current === "routines") renderRoutines();
    else if (current === "progress") renderProgress();
  }

  document.querySelectorAll(".tab").forEach((b) =>
    b.addEventListener("click", () => setTab(b.dataset.tab)));

  // ================= LOG =================
  function newDraft(name = "Workout", exercises = []) {
    return {
      id: uid(),
      name,
      startedAt: Date.now(),
      exercises: exercises.map((n) => ({ name: n, sets: [{ reps: "", weight: "" }] })),
    };
  }

  function renderLog() {
    const d = db.draft;
    if (!d) {
      view.innerHTML = `
        <div class="view-head"><h2>Log a workout</h2></div>
        <div class="card">
          <button id="startBlank" class="btn primary full">＋ Start empty workout</button>
        </div>
        ${db.routines.length ? `
          <p class="subtle">Or start from a routine</p>
          ${db.routines.map((r) => `
            <div class="card tight row" style="justify-content:space-between;align-items:center">
              <div><b>${esc(r.name)}</b><div class="subtle">${r.exercises.length} exercise${r.exercises.length !== 1 ? "s" : ""}</div></div>
              <button class="btn success sm" data-start-routine="${r.id}">Start</button>
            </div>`).join("")}
        ` : `<p class="subtle">Tip: create reusable routines in the Routines tab.</p>`}
      `;
      $("#startBlank").onclick = () => { db.draft = newDraft(); save(); render(); };
      view.querySelectorAll("[data-start-routine]").forEach((b) =>
        b.onclick = () => {
          const r = db.routines.find((x) => x.id === b.dataset.startRoutine);
          db.draft = newDraft(r.name, r.exercises);
          save(); render();
        });
      return;
    }

    // Active draft
    view.innerHTML = `
      <div class="view-head">
        <input id="draftName" value="${esc(d.name)}" style="font-size:1.2rem;font-weight:700;border:none;background:none;padding:4px 0" />
        <span class="subtle">${new Date(d.startedAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span>
      </div>
      <div id="exList"></div>
      <button id="addExercise" class="btn ghost full" style="margin:6px 0 14px">＋ Add exercise</button>
      <div class="row">
        <button id="finishWorkout" class="btn success full">✓ Finish & save</button>
        <button id="discardWorkout" class="btn danger">Discard</button>
      </div>
    `;
    $("#draftName").onchange = (e) => { d.name = e.target.value.trim() || "Workout"; save(); };

    const exList = $("#exList");
    d.exercises.forEach((ex, ei) => {
      const block = document.createElement("div");
      block.className = "card exercise-block";
      block.innerHTML = `
        <div class="exercise-head">
          <h4>${esc(ex.name)}</h4>
          <button class="x" data-del-ex="${ei}" title="Remove">🗑</button>
        </div>
        <div class="set-head"><span>#</span><span>Reps</span><span>Weight</span><span></span></div>
        <div class="sets"></div>
        <button class="muted-btn" data-add-set="${ei}">＋ Add set</button>
      `;
      const setsEl = block.querySelector(".sets");
      ex.sets.forEach((s, si) => {
        const row = document.createElement("div");
        row.className = "set-row";
        row.innerHTML = `
          <span class="set-num">${si + 1}</span>
          <input type="number" inputmode="numeric" placeholder="0" value="${s.reps}" data-f="reps" data-ei="${ei}" data-si="${si}" />
          <input type="number" inputmode="decimal" placeholder="0" value="${s.weight}" data-f="weight" data-ei="${ei}" data-si="${si}" />
          <button class="x" data-del-set="${ei}:${si}">✕</button>
        `;
        setsEl.appendChild(row);
      });
      exList.appendChild(block);
    });

    // wire inputs
    exList.querySelectorAll("input[data-f]").forEach((inp) => {
      inp.oninput = (e) => {
        const { f, ei, si } = e.target.dataset;
        d.exercises[ei].sets[si][f] = e.target.value;
        save();
      };
    });
    exList.querySelectorAll("[data-add-set]").forEach((b) =>
      b.onclick = () => {
        const ei = +b.dataset.addSet;
        const prev = d.exercises[ei].sets.at(-1) || { reps: "", weight: "" };
        d.exercises[ei].sets.push({ reps: prev.reps, weight: prev.weight });
        save(); render();
      });
    exList.querySelectorAll("[data-del-set]").forEach((b) =>
      b.onclick = () => {
        const [ei, si] = b.dataset.delSet.split(":").map(Number);
        d.exercises[ei].sets.splice(si, 1);
        if (d.exercises[ei].sets.length === 0) d.exercises[ei].sets.push({ reps: "", weight: "" });
        save(); render();
      });
    exList.querySelectorAll("[data-del-ex]").forEach((b) =>
      b.onclick = () => { d.exercises.splice(+b.dataset.delEx, 1); save(); render(); });

    $("#addExercise").onclick = () => pickExercise((name) => {
      d.exercises.push({ name, sets: [{ reps: "", weight: "" }] });
      save(); render();
    });

    $("#discardWorkout").onclick = () => {
      if (confirm("Discard this workout? Nothing will be saved.")) {
        db.draft = null; save(); render();
      }
    };

    $("#finishWorkout").onclick = () => {
      // keep only sets with at least reps or weight filled
      const cleaned = d.exercises
        .map((ex) => ({
          name: ex.name,
          sets: ex.sets.filter((s) => s.reps !== "" || s.weight !== "")
            .map((s) => ({ reps: Number(s.reps) || 0, weight: Number(s.weight) || 0 })),
        }))
        .filter((ex) => ex.sets.length > 0);
      if (cleaned.length === 0) {
        toast("Log at least one set first", "");
        return;
      }
      db.workouts.unshift({
        id: d.id, name: d.name, date: d.startedAt, exercises: cleaned,
      });
      db.draft = null;
      save();
      toast("Workout saved 💪", "success");
      setTab("history");
    };
  }

  // Exercise picker (prompt-based, with datalist of known names)
  function pickExercise(cb) {
    const names = exerciseNames();
    const wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.innerHTML = `
      <div class="modal-card">
        <h3>Add exercise</h3>
        <label class="field">
          <span>Exercise name</span>
          <input id="exName" list="exNames" placeholder="e.g. Bench Press" autocomplete="off" />
        </label>
        <datalist id="exNames">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
        <button id="exAdd" class="btn primary full">Add</button>
        <button class="modal-close" data-close>Cancel</button>
      </div>`;
    document.body.appendChild(wrap);
    const input = $("#exName", wrap);
    input.focus();
    const close = () => wrap.remove();
    wrap.querySelector("[data-close]").onclick = close;
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
    const submit = () => {
      const v = input.value.trim();
      if (!v) return;
      close(); cb(v);
    };
    $("#exAdd", wrap).onclick = submit;
    input.onkeydown = (e) => { if (e.key === "Enter") submit(); };
  }

  // ================= HISTORY =================
  function renderHistory() {
    if (db.workouts.length === 0) {
      view.innerHTML = `
        <div class="view-head"><h2>History</h2></div>
        <div class="empty"><div class="big">📒</div>No workouts yet.<br>Log your first one in the Log tab.</div>`;
      return;
    }
    const totalVol = db.workouts.reduce((a, w) => a + workoutVolume(w), 0);
    view.innerHTML = `
      <div class="view-head"><h2>History</h2></div>
      <div class="stat-grid">
        <div class="stat"><div class="num">${db.workouts.length}</div><div class="lbl">Workouts</div></div>
        <div class="stat"><div class="num">${thisWeekCount()}</div><div class="lbl">This week</div></div>
        <div class="stat"><div class="num">${Math.round(totalVol).toLocaleString()}</div><div class="lbl">Total volume</div></div>
      </div>
      <div id="histList"></div>
    `;
    const list = $("#histList");
    db.workouts.forEach((w) => {
      const el = document.createElement("div");
      el.className = "card hist-item";
      const sets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
      el.innerHTML = `
        <div class="hist-top">
          <h4>${esc(w.name)}</h4>
          <span class="hist-date">${relDate(w.date)}</span>
        </div>
        ${w.exercises.map((e) => `
          <div class="hist-line"><b>${esc(e.name)}</b> · ${e.sets.map((s) => `${s.reps}×${s.weight}`).join(", ")}</div>
        `).join("")}
        <div class="divider"></div>
        <div class="row" style="justify-content:space-between;align-items:center">
          <span class="subtle">${sets} sets · ${Math.round(workoutVolume(w)).toLocaleString()} volume</span>
          <button class="btn danger sm" data-del-w="${w.id}">Delete</button>
        </div>
      `;
      list.appendChild(el);
    });
    list.querySelectorAll("[data-del-w]").forEach((b) =>
      b.onclick = () => {
        if (confirm("Delete this workout?")) {
          db.workouts = db.workouts.filter((w) => w.id !== b.dataset.delW);
          save(); render();
        }
      });
  }
  function thisWeekCount() {
    const now = new Date();
    const day = (now.getDay() + 6) % 7; // Monday=0
    const monday = new Date(now); monday.setHours(0,0,0,0); monday.setDate(now.getDate() - day);
    return db.workouts.filter((w) => w.date >= monday.getTime()).length;
  }

  // ================= ROUTINES =================
  function renderRoutines() {
    view.innerHTML = `
      <div class="view-head"><h2>Routines</h2>
        <button id="newRoutine" class="muted-btn">＋ New</button>
      </div>
      <div id="routineList"></div>
    `;
    const list = $("#routineList");
    if (db.routines.length === 0) {
      list.innerHTML = `<div class="empty"><div class="big">📋</div>No routines yet.<br>Create one to start workouts faster.</div>`;
    }
    db.routines.forEach((r) => {
      const el = document.createElement("div");
      el.className = "card";
      el.innerHTML = `
        <div class="exercise-head">
          <h4>${esc(r.name)}</h4>
          <div class="row">
            <button class="btn success sm" data-start="${r.id}">Start</button>
            <button class="btn ghost sm" data-edit="${r.id}">Edit</button>
          </div>
        </div>
        <div class="subtle">${r.exercises.length ? r.exercises.map(esc).join(" · ") : "No exercises"}</div>
      `;
      list.appendChild(el);
    });
    $("#newRoutine").onclick = () => editRoutine(null);
    list.querySelectorAll("[data-edit]").forEach((b) =>
      b.onclick = () => editRoutine(db.routines.find((r) => r.id === b.dataset.edit)));
    list.querySelectorAll("[data-start]").forEach((b) =>
      b.onclick = () => {
        const r = db.routines.find((x) => x.id === b.dataset.start);
        db.draft = newDraft(r.name, r.exercises);
        save(); setTab("log");
      });
  }

  function editRoutine(routine) {
    const isNew = !routine;
    const draft = routine
      ? { ...routine, exercises: [...routine.exercises] }
      : { id: uid(), name: "", exercises: [] };
    const names = exerciseNames();

    const wrap = document.createElement("div");
    wrap.className = "modal";
    document.body.appendChild(wrap);
    const close = () => wrap.remove();

    function draw() {
      wrap.innerHTML = `
        <div class="modal-card">
          <h3>${isNew ? "New routine" : "Edit routine"}</h3>
          <label class="field"><span>Routine name</span>
            <input id="rName" value="${esc(draft.name)}" placeholder="e.g. Push Day" /></label>
          <label class="field"><span>Add exercise</span>
            <input id="rEx" list="rExNames" placeholder="Type and press Enter" autocomplete="off" />
            <datalist id="rExNames">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
          </label>
          <div class="chips">
            ${draft.exercises.map((e, i) => `<span class="chip">${esc(e)} <span class="x" data-rm="${i}">✕</span></span>`).join("") || '<span class="subtle">No exercises added yet</span>'}
          </div>
          <div class="divider"></div>
          <button id="rSave" class="btn primary full">${isNew ? "Create routine" : "Save changes"}</button>
          ${isNew ? "" : `<button id="rDelete" class="btn danger full" style="margin-top:8px">Delete routine</button>`}
          <button class="modal-close" data-close>Cancel</button>
        </div>`;
      const nameInp = $("#rName", wrap);
      nameInp.oninput = (e) => { draft.name = e.target.value; };
      const exInp = $("#rEx", wrap);
      exInp.onkeydown = (e) => {
        if (e.key === "Enter") {
          const v = exInp.value.trim();
          if (v) { draft.exercises.push(v); draw(); $("#rEx", wrap).focus(); }
        }
      };
      wrap.querySelectorAll("[data-rm]").forEach((b) =>
        b.onclick = () => { draft.exercises.splice(+b.dataset.rm, 1); draw(); });
      wrap.querySelector("[data-close]").onclick = close;
      $("#rSave", wrap).onclick = () => {
        draft.name = draft.name.trim();
        if (!draft.name) { toast("Name your routine first"); return; }
        if (isNew) db.routines.push(draft);
        else {
          const idx = db.routines.findIndex((r) => r.id === draft.id);
          db.routines[idx] = draft;
        }
        save(); close(); render();
        toast("Routine saved", "success");
      };
      const delBtn = $("#rDelete", wrap);
      if (delBtn) delBtn.onclick = () => {
        if (confirm("Delete this routine?")) {
          db.routines = db.routines.filter((r) => r.id !== draft.id);
          save(); close(); render();
        }
      };
    }
    draw();
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
  }

  // ================= PROGRESS =================
  let chart = null;
  function renderProgress() {
    const names = exerciseNames().filter((n) =>
      db.workouts.some((w) => w.exercises.some((e) => e.name === n)));
    if (names.length === 0) {
      view.innerHTML = `
        <div class="view-head"><h2>Progress</h2></div>
        <div class="empty"><div class="big">📈</div>No data yet.<br>Log some workouts to see your progress.</div>`;
      return;
    }
    const saved = localStorage.getItem("reps.progress.ex");
    const sel = names.includes(saved) ? saved : names[0];
    view.innerHTML = `
      <div class="view-head"><h2>Progress</h2></div>
      <select id="exPick" class="exercise-pick">
        ${names.map((n) => `<option ${n === sel ? "selected" : ""}>${esc(n)}</option>`).join("")}
      </select>
      <div class="row" style="margin-bottom:12px">
        <button class="btn sm metric-btn primary" data-metric="weight">Top weight</button>
        <button class="btn sm metric-btn ghost" data-metric="volume">Volume</button>
        <button class="btn sm metric-btn ghost" data-metric="e1rm">Est. 1RM</button>
      </div>
      <div class="card"><div class="chart-wrap"><canvas id="chart"></canvas></div></div>
      <div id="prStats"></div>
    `;
    let metric = "weight";
    const pick = $("#exPick");
    pick.onchange = () => { localStorage.setItem("reps.progress.ex", pick.value); draw(); };
    view.querySelectorAll(".metric-btn").forEach((b) =>
      b.onclick = () => {
        metric = b.dataset.metric;
        view.querySelectorAll(".metric-btn").forEach((x) => {
          x.classList.toggle("primary", x === b);
          x.classList.toggle("ghost", x !== b);
        });
        draw();
      });

    function series(name) {
      // chronological
      const pts = [];
      [...db.workouts].sort((a, b) => a.date - b.date).forEach((w) => {
        const ex = w.exercises.find((e) => e.name === name);
        if (!ex) return;
        let topW = 0, vol = 0, e1rm = 0;
        ex.sets.forEach((s) => {
          topW = Math.max(topW, s.weight);
          vol += s.reps * s.weight;
          // Epley formula
          e1rm = Math.max(e1rm, s.weight * (1 + s.reps / 30));
        });
        pts.push({ date: w.date, weight: topW, volume: vol, e1rm: Math.round(e1rm) });
      });
      return pts;
    }

    function draw() {
      const name = pick.value;
      const pts = series(name);
      const labels = pts.map((p) => fmtDate(p.date));
      const data = pts.map((p) => p[metric]);
      const label = metric === "weight" ? "Top weight" : metric === "volume" ? "Volume" : "Est. 1RM";
      if (chart) chart.destroy();
      const ctx = $("#chart").getContext("2d");
      chart = new Chart(ctx, {
        type: "line",
        data: {
          labels,
          datasets: [{
            label, data,
            borderColor: "#4f8cff",
            backgroundColor: "rgba(79,140,255,0.12)",
            fill: true, tension: 0.3, pointRadius: 4, pointBackgroundColor: "#4f8cff",
          }],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: "#9aa3b2", maxRotation: 0, autoSkip: true }, grid: { color: "#2a2f3a" } },
            y: { ticks: { color: "#9aa3b2" }, grid: { color: "#2a2f3a" }, beginAtZero: false },
          },
        },
      });
      // PR stats
      const best = pts.reduce((a, p) => Math.max(a, p.weight), 0);
      const bestVol = pts.reduce((a, p) => Math.max(a, p.volume), 0);
      const sessions = pts.length;
      $("#prStats").innerHTML = `
        <div class="stat-grid">
          <div class="stat"><div class="num">${best}</div><div class="lbl">Best weight</div></div>
          <div class="stat"><div class="num">${Math.round(bestVol).toLocaleString()}</div><div class="lbl">Best volume</div></div>
          <div class="stat"><div class="num">${sessions}</div><div class="lbl">Sessions</div></div>
        </div>`;
    }
    draw();
  }

  // ================= REST TIMER =================
  const restModal = $("#restModal");
  const timerDisplay = $("#timerDisplay");
  const restPill = $("#restBtn");
  const restPillTime = $("#restPillTime");
  let timer = { remaining: 90, total: 90, running: false, intervalId: null };

  function fmtClock(s) {
    s = Math.max(0, Math.round(s));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function updateTimerUI() {
    timerDisplay.textContent = fmtClock(timer.remaining);
    if (timer.running) {
      restPill.classList.add("running");
      restPillTime.textContent = fmtClock(timer.remaining);
    } else {
      restPill.classList.remove("running");
      restPillTime.textContent = "Rest";
    }
    $("#timerToggle").textContent = timer.running ? "Pause" : "Start";
  }
  function tick() {
    timer.remaining -= 1;
    if (timer.remaining <= 0) {
      timer.remaining = 0;
      stopTimer();
      timerDisplay.classList.add("alarm");
      beep();
      toast("Rest over — next set!", "success");
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
    updateTimerUI();
  }
  function startTimer() {
    if (timer.remaining <= 0) timer.remaining = timer.total;
    timer.running = true;
    timerDisplay.classList.remove("alarm");
    clearInterval(timer.intervalId);
    timer.intervalId = setInterval(tick, 1000);
    updateTimerUI();
  }
  function stopTimer() {
    timer.running = false;
    clearInterval(timer.intervalId);
    updateTimerUI();
  }
  function setTimer(sec) {
    timer.total = sec; timer.remaining = sec;
    timerDisplay.classList.remove("alarm");
    updateTimerUI();
  }
  function beep() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.connect(g); g.connect(ac.destination);
      o.frequency.value = 880; o.type = "sine";
      g.gain.setValueAtTime(0.001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.3, ac.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.5);
      o.start(); o.stop(ac.currentTime + 0.5);
    } catch {}
  }

  restPill.onclick = () => restModal.classList.remove("hidden");
  restModal.querySelector("[data-close]").onclick = () => restModal.classList.add("hidden");
  restModal.onclick = (e) => { if (e.target === restModal) restModal.classList.add("hidden"); };
  $("#timerToggle").onclick = () => (timer.running ? stopTimer() : startTimer());
  $("#timerReset").onclick = () => { stopTimer(); setTimer(timer.total); timerDisplay.classList.remove("alarm"); };
  $("#timerPlus").onclick = () => { timer.remaining += 15; timer.total = Math.max(timer.total, timer.remaining); updateTimerUI(); };
  $("#timerMinus").onclick = () => { timer.remaining = Math.max(0, timer.remaining - 15); updateTimerUI(); };
  restModal.querySelectorAll(".timer-presets button").forEach((b) =>
    b.onclick = () => { setTimer(+b.dataset.sec); startTimer(); });

  // ---------- init ----------
  setTimer(90);
  setTab(db.draft ? "log" : "log");
})();
