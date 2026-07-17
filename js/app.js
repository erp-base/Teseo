"use strict";

/* ============ Estado ============ */

const STORE_KEY = "portalEventos.v1";

let db = load();
let session = null;
let contextEventId = db.events[0] ? db.events[0].id : null;
let selectedStage = null;

function load() {
  const saved = localStorage.getItem(STORE_KEY);
  if (saved) {
    try { return JSON.parse(saved); }
    catch (e) { console.error("Datos guardados ilegibles, se restauran los de ejemplo.", e); }
  }
  const fresh = JSON.parse(JSON.stringify(initialData));
  localStorage.setItem(STORE_KEY, JSON.stringify(fresh));
  return fresh;
}

function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(db));
}

function nextId(list) {
  return list.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

/* ============ Utilidades ============ */

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

const TODAY = new Date().toISOString().slice(0, 10);

function daysTo(date) {
  if (!date) return null;
  return Math.round((new Date(date) - new Date(TODAY)) / 86400000);
}

function stageOf(event) {
  return STAGES.find(s => s.id === event.stageId) || STAGES[0];
}

function currentEvent() {
  return db.events.find(e => e.id === contextEventId) || db.events[0];
}

function tasksOf(eventId) {
  return db.tasks.filter(t => t.eventId === eventId);
}

function progressOf(eventId) {
  const list = tasksOf(eventId);
  if (!list.length) return 0;
  const done = list.filter(t => t.status === "Completada").length;
  return Math.round((done / list.length) * 100);
}

function taskFlag(task) {
  if (task.status === "Completada") return null;
  if (task.status === "Bloqueada") return { tag: "red", text: "Bloqueada" };
  const d = daysTo(task.due);
  if (d !== null && d < 0) return { tag: "red", text: `Vencida hace ${Math.abs(d)} d` };
  if (d !== null && d <= 5) return { tag: "amber", text: `Vence en ${d} d` };
  return null;
}

function riskLevel(risk) {
  const score = risk.probability * risk.impact;
  if (score >= 6) return { text: "Crítico", tag: "red", score };
  if (score >= 3) return { text: "Moderado", tag: "amber", score };
  return { text: "Bajo", tag: "green", score };
}

function statusTag(status) {
  const map = {
    "Completada": "green", "Aprobado": "green", "Cerrado": "green",
    "En proceso": "blue", "En revisión": "blue", "En tratamiento": "blue", "Asignada": "blue",
    "Bloqueada": "red", "Rechazado": "red", "Abierto": "red",
    "Pendiente": "amber"
  };
  return `<span class="tag ${map[status] || ""}">${esc(status)}</span>`;
}

/* ============ Permisos ============ */

function can(action) {
  const role = session ? session.role : "Consulta";
  if (role === "Consulta") return false;
  if (action === "admin") return role === "Administrador";
  if (action === "approve") return ["Aprobador", "Administrador", "Organizador"].includes(role);
  if (action === "stage") return ["Organizador", "Administrador"].includes(role);
  if (action === "create") return ["Organizador", "Administrador", "Responsable de área"].includes(role);
  if (action === "updateTask") return true; // Voluntario puede actualizar sus actividades
  return false;
}

function applyPermissions() {
  document.querySelectorAll("[data-perm]").forEach(el => {
    el.classList.toggle("hidden", !can(el.dataset.perm));
  });
}

/* ============ Toast y modal ============ */

let toastTimer;
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}

let modalHandler = null;

function openModal(title, html, onSave) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  modalHandler = onSave;
  document.getElementById("modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal").classList.add("hidden");
  modalHandler = null;
}

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : "";
}

function peopleOptions(selected, filterRole) {
  return db.people
    .filter(p => !filterRole || p.role === filterRole)
    .map(p => `<option ${p.name === selected ? "selected" : ""}>${esc(p.name)}</option>`)
    .join("");
}

function options(list, selected) {
  return list.map(v => `<option ${String(v) === String(selected) ? "selected" : ""}>${esc(v)}</option>`).join("");
}

/* ============ Login ============ */

function initLogin() {
  document.getElementById("loginPerson").innerHTML = db.people
    .map(p => `<option value="${p.id}">${esc(p.name)} — ${esc(p.role)}</option>`).join("");

  document.getElementById("loginBtn").addEventListener("click", () => {
    const id = Number(document.getElementById("loginPerson").value);
    session = db.people.find(p => p.id === id);
    document.getElementById("login").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    document.getElementById("sessionName").textContent = session.name;
    document.getElementById("sessionRole").textContent = session.role;
    renderAll();
  });
}

/* ============ Render ============ */

function renderContext() {
  const select = document.getElementById("eventContext");
  select.innerHTML = db.events
    .map(e => `<option value="${e.id}" ${e.id === contextEventId ? "selected" : ""}>${esc(e.code)} · ${esc(e.name)}</option>`).join("");
  const ev = currentEvent();
  document.getElementById("contextStage").textContent = ev ? stageOf(ev).name : "—";
  document.getElementById("contextDate").textContent = ev ? `Fecha del evento: ${ev.date}` : "—";
}

function renderDashboard() {
  const overdue = db.tasks.filter(t => t.status !== "Completada" && daysTo(t.due) < 0).length;
  const blocked = db.tasks.filter(t => t.status === "Bloqueada").length;
  const critical = db.risks.filter(r => r.status !== "Cerrado" && riskLevel(r).text === "Crítico").length;
  const pendingApprovals = db.approvals.filter(a => a.status === "Pendiente").length;

  document.getElementById("kpis").innerHTML = `
    <div class="kpi"><span>Eventos activos</span><strong>${db.events.filter(e => e.status === "Activo").length}</strong></div>
    <div class="kpi ${overdue ? "alert" : ""}"><span>Actividades vencidas</span><strong>${overdue}</strong></div>
    <div class="kpi ${blocked ? "warn" : ""}"><span>Actividades bloqueadas</span><strong>${blocked}</strong></div>
    <div class="kpi ${critical ? "alert" : ""}"><span>Riesgos críticos</span><strong>${critical}</strong></div>
    <div class="kpi ${pendingApprovals ? "warn" : ""}"><span>Aprobaciones pendientes</span><strong>${pendingApprovals}</strong></div>
  `;

  document.getElementById("eventCards").innerHTML = db.events.map(e => {
    const p = progressOf(e.id);
    return `
      <article class="event-card">
        <div class="card-row">
          <div><h4>${esc(e.name)}</h4><span class="mono muted">${esc(e.code)} · Líder: ${esc(e.leader)}</span></div>
          <span class="tag blue">${esc(stageOf(e).name)}</span>
        </div>
        <div class="bar"><i style="width:${p}%"></i></div>
        <div class="card-row" style="margin-top:6px">
          <span class="muted">${p}% de actividades completadas</span>
          <button class="btn btn-sm" data-goto="${e.id}">Abrir evento</button>
        </div>
      </article>`;
  }).join("");

  document.getElementById("eventCards").querySelectorAll("[data-goto]").forEach(b => {
    b.addEventListener("click", () => {
      contextEventId = Number(b.dataset.goto);
      go("workflow");
      renderAll();
    });
  });

  /* Alertas con regla de escalamiento */
  const alerts = [];
  db.tasks.forEach(t => {
    const f = taskFlag(t);
    if (!f) return;
    const ev = db.events.find(e => e.id === t.eventId);
    const escalate = t.status === "Bloqueada" ? "Escalar al patrocinador"
      : daysTo(t.due) < 0 ? "Escalar al líder del evento"
      : "Avisar al responsable";
    alerts.push(`<div class="event-card"><div class="card-row">
        <div><strong>${esc(t.name)}</strong><br><span class="muted">${esc(ev.code)} · ${esc(t.responsible)} · Reemplazo: ${esc(t.backup)}</span></div>
        <span class="tag ${f.tag}">${esc(f.text)}</span>
      </div><p class="muted" style="margin:8px 0 0">${esc(escalate)}</p></div>`);
  });
  db.risks.filter(r => r.status !== "Cerrado" && riskLevel(r).text === "Crítico").forEach(r => {
    alerts.push(`<div class="event-card"><div class="card-row">
      <div><strong>${esc(r.description)}</strong><br><span class="muted">${esc(r.kind)} · ${esc(r.responsible)}</span></div>
      <span class="tag red">Riesgo crítico</span></div></div>`);
  });
  document.getElementById("alerts").innerHTML = alerts.length ? alerts.join("") : `<p class="empty">Sin alertas abiertas.</p>`;

  /* Próximos hitos */
  const next = db.tasks
    .filter(t => t.status !== "Completada" && daysTo(t.due) >= 0)
    .sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
  document.getElementById("milestones").innerHTML = next.length ? `<table><tbody>${next.map(t => `
      <tr><td>${esc(t.name)}</td><td class="mono">${esc(t.due)}</td><td>${esc(t.responsible)}</td></tr>`).join("")}</tbody></table>`
    : `<p class="empty">No hay hitos próximos.</p>`;

  /* Carga de trabajo */
  document.getElementById("workload").innerHTML = `<table><thead><tr><th>Voluntario</th><th>Activas</th><th>Ocupación</th></tr></thead><tbody>${
    db.people.map(p => {
      const open = db.tasks.filter(t => t.responsible === p.name && t.status !== "Completada").length;
      const pct = Math.min(100, Math.round((open / Math.max(1, Math.round(p.capacity / 2))) * 100));
      return `<tr><td>${esc(p.name)}<br><span class="muted mono">${esc(p.area)}</span></td><td>${open}</td>
        <td style="width:40%"><div class="bar"><i style="width:${pct}%;background:${pct > 80 ? "var(--red)" : "var(--blue)"}"></i></div></td></tr>`;
    }).join("")}</tbody></table>`;
}

function renderEvents() {
  document.getElementById("eventTable").innerHTML = `
    <table><thead><tr>
      <th>Código</th><th>Evento</th><th>Tipo</th><th>Líder</th><th>Fecha</th><th>Etapa</th><th>Avance</th><th>Estado</th>
    </tr></thead><tbody>
    ${db.events.map(e => `
      <tr><td class="mono">${esc(e.code)}</td>
        <td><strong>${esc(e.name)}</strong><br><span class="muted">${esc(e.objective)}</span></td>
        <td>${esc(e.type)}</td><td>${esc(e.leader)}</td><td class="mono">${esc(e.date)}</td>
        <td><span class="tag blue">${esc(stageOf(e).name)}</span></td>
        <td>${progressOf(e.id)}%</td><td>${statusTag(e.status)}</td></tr>`).join("")}
    </tbody></table>`;
}

function renderWorkflow() {
  const ev = currentEvent();
  if (!ev) return;
  if (!selectedStage) selectedStage = ev.stageId;

  document.getElementById("stageRail").innerHTML = `<div class="rail">${
    STAGES.map(s => {
      const cls = s.id < ev.stageId ? "done" : s.id === ev.stageId ? "current" : "";
      return `<button class="rail-step ${cls} ${s.id === selectedStage ? "sel" : ""}" data-stage="${s.id}">
        <span class="n">Etapa ${s.id}</span><span class="s">${esc(s.name)}</span></button>`;
    }).join("")}</div>`;

  document.getElementById("stageRail").querySelectorAll("[data-stage]").forEach(b => {
    b.addEventListener("click", () => { selectedStage = Number(b.dataset.stage); renderWorkflow(); });
  });

  const s = STAGES.find(x => x.id === selectedStage);
  const stageTasks = tasksOf(ev.id);
  const pendingApprovals = db.approvals.filter(a => a.eventId === ev.id && a.status === "Pendiente");
  const openTasks = stageTasks.filter(t => t.status !== "Completada");
  const canAdvance = s.id === ev.stageId && openTasks.length === 0 && pendingApprovals.length === 0 && ev.stageId < 9;

  const blockers = [];
  if (openTasks.length) blockers.push(`${openTasks.length} actividad(es) sin completar`);
  if (pendingApprovals.length) blockers.push(`${pendingApprovals.length} aprobación(es) pendiente(s)`);

  document.getElementById("stageDetail").innerHTML = `
    <div class="panel-head"><h3>Etapa ${s.id} · ${esc(s.name)}</h3></div>
    <table><tbody>
      <tr><th style="width:220px">Responsable de la etapa</th><td>${esc(s.owner)}</td></tr>
      <tr><th>Información de entrada</th><td>${s.id === 1 ? "Idea del evento y necesidad detectada" : `Entregables aprobados de la etapa ${s.id - 1} (${esc(STAGES[s.id - 2].name)})`}</td></tr>
      <tr><th>Entregable</th><td>${esc(s.exit)}</td></tr>
      <tr><th>Criterio de aprobación</th><td>Aprobador registra la decisión en el módulo de aprobaciones</td></tr>
      <tr><th>Condición para avanzar</th><td>Actividades completadas y sin aprobaciones pendientes</td></tr>
      <tr><th>Fecha objetivo</th><td class="mono">${esc(ev.date)}</td></tr>
    </tbody></table>
    ${s.id === ev.stageId ? `
      <div class="gate">
        <div>
          <strong>Handoff a la etapa ${ev.stageId + 1 <= 9 ? esc(STAGES[ev.stageId].name) : "—"}</strong>
          <p class="muted" style="margin:2px 0 0">${blockers.length ? "Bloqueado por: " + esc(blockers.join(" · ")) : "Condición de salida cumplida."}</p>
        </div>
        ${can("stage")
          ? `<button class="btn btn-primary" id="advanceBtn" ${canAdvance ? "" : "disabled style='opacity:.5;cursor:not-allowed'"}>Avanzar de etapa</button>`
          : `<span class="muted">Tu rol no puede avanzar etapas.</span>`}
      </div>` : ""}
  `;

  const btn = document.getElementById("advanceBtn");
  if (btn && canAdvance) {
    btn.addEventListener("click", () => {
      ev.stageId += 1;
      if (ev.stageId === 9) ev.status = "En cierre";
      db.decisions.push({
        id: nextId(db.decisions), eventId: ev.id, date: TODAY, author: session.name,
        description: `Handoff aprobado: el evento avanza a la etapa "${stageOf(ev).name}".`
      });
      selectedStage = ev.stageId;
      save(); renderAll(); toast("Etapa avanzada y decisión registrada");
    });
  }
}

function renderTeam() {
  document.getElementById("teamTable").innerHTML = `
    <table><thead><tr><th>Voluntario</th><th>Rol</th><th>Área</th><th>Actividades activas</th><th>Es reemplazo de</th><th>Disponibilidad</th></tr></thead><tbody>
    ${db.people.map(p => {
      const open = db.tasks.filter(t => t.responsible === p.name && t.status !== "Completada").length;
      const backupFor = db.tasks.filter(t => t.backup === p.name).length;
      return `<tr><td><strong>${esc(p.name)}</strong></td><td><span class="tag blue">${esc(p.role)}</span></td>
        <td>${esc(p.area)}</td><td>${open}</td><td>${backupFor} actividad(es)</td><td>${p.capacity} h/semana</td></tr>`;
    }).join("")}</tbody></table>`;
}

function renderTasks() {
  const fStatus = document.getElementById("taskFilterStatus").value;
  const fPerson = document.getElementById("taskFilterPerson").value;
  const fLate = document.getElementById("taskFilterLate").checked;

  let list = tasksOf(contextEventId);
  if (fStatus) list = list.filter(t => t.status === fStatus);
  if (fPerson) list = list.filter(t => t.responsible === fPerson);
  if (fLate) list = list.filter(t => taskFlag(t));

  document.getElementById("taskTable").innerHTML = list.length ? `
    <table><thead><tr>
      <th>Actividad</th><th>Responsable</th><th>Aprobador</th><th>Fechas</th><th>Prioridad</th><th>Dependencia</th><th>Estado</th><th>Alerta</th>
    </tr></thead><tbody>
    ${list.map(t => {
      const f = taskFlag(t);
      const dep = t.dependency ? db.tasks.find(x => x.id === t.dependency) : null;
      const depBlocked = dep && dep.status !== "Completada";
      return `<tr>
        <td><strong>${esc(t.name)}</strong><br><span class="muted">${esc(t.description)}</span>${t.notes ? `<br><span class="muted mono">Nota: ${esc(t.notes)}</span>` : ""}</td>
        <td>${esc(t.responsible)}<br><span class="muted mono">Reemplazo: ${esc(t.backup)}</span></td>
        <td>${esc(t.approver)}</td>
        <td class="mono">${esc(t.start)}<br>${esc(t.due)}</td>
        <td>${esc(t.priority)}</td>
        <td>${dep ? `<span class="tag ${depBlocked ? "amber" : "green"}">${esc(dep.name)}</span>` : `<span class="muted">—</span>`}</td>
        <td>${can("updateTask")
          ? `<select data-task="${t.id}">${options(TASK_STATES, t.status)}</select>`
          : statusTag(t.status)}</td>
        <td>${f ? `<span class="tag ${f.tag}">${esc(f.text)}</span>` : `<span class="muted">—</span>`}</td>
      </tr>`;
    }).join("")}</tbody></table>` : `<p class="empty">No hay actividades con estos filtros.</p>`;

  document.getElementById("taskTable").querySelectorAll("[data-task]").forEach(sel => {
    sel.addEventListener("change", () => {
      const task = db.tasks.find(t => t.id === Number(sel.dataset.task));
      const dep = task.dependency ? db.tasks.find(x => x.id === task.dependency) : null;
      if (sel.value === "Completada" && dep && dep.status !== "Completada") {
        toast(`No se puede completar: la dependencia "${dep.name}" sigue abierta`);
        renderTasks();
        return;
      }
      task.status = sel.value;
      db.decisions.push({
        id: nextId(db.decisions), eventId: task.eventId, date: TODAY, author: session.name,
        description: `Actividad "${task.name}" cambió a estado ${task.status}.`
      });
      save(); renderAll(); toast("Actividad actualizada");
    });
  });
}

function renderRisks() {
  const list = db.risks.filter(r => r.eventId === contextEventId);
  document.getElementById("riskTable").innerHTML = list.length ? `
    <table><thead><tr>
      <th>Descripción</th><th>Tipo</th><th>Probabilidad</th><th>Impacto</th><th>Criticidad</th><th>Responsable</th><th>Acción de respuesta</th><th>Compromiso</th><th>Estado</th>
    </tr></thead><tbody>
    ${list.map(r => {
      const lvl = riskLevel(r);
      return `<tr>
        <td><strong>${esc(r.description)}</strong></td>
        <td>${esc(r.kind)}</td><td>${esc(SCALE[r.probability])}</td><td>${esc(SCALE[r.impact])}</td>
        <td><span class="tag ${lvl.tag}">${lvl.text} (${lvl.score})</span></td>
        <td>${esc(r.responsible)}</td><td>${esc(r.response)}</td><td class="mono">${esc(r.commitDate)}</td>
        <td>${can("create")
          ? `<select data-risk="${r.id}">${options(["Abierto", "En tratamiento", "Cerrado"], r.status)}</select>`
          : statusTag(r.status)}</td>
      </tr>`;
    }).join("")}</tbody></table>` : `<p class="empty">Sin riesgos registrados para este evento.</p>`;

  document.getElementById("riskTable").querySelectorAll("[data-risk]").forEach(sel => {
    sel.addEventListener("change", () => {
      const r = db.risks.find(x => x.id === Number(sel.dataset.risk));
      r.status = sel.value;
      save(); renderAll(); toast("Riesgo actualizado");
    });
  });
}

function renderApprovals() {
  const list = db.approvals.filter(a => a.eventId === contextEventId);
  document.getElementById("approvalTable").innerHTML = list.length ? `
    <table><thead><tr>
      <th>Entregable</th><th>Solicitante</th><th>Aprobador</th><th>Envío</th><th>Estado</th><th>Decisión</th><th>Observaciones</th><th></th>
    </tr></thead><tbody>
    ${list.map(a => `
      <tr>
        <td><strong>${esc(a.deliverable)}</strong></td><td>${esc(a.requester)}</td><td>${esc(a.approver)}</td>
        <td class="mono">${esc(a.sentDate)}</td><td>${statusTag(a.status)}</td>
        <td class="mono">${esc(a.decisionDate) || "—"}</td><td class="muted">${esc(a.notes) || "—"}</td>
        <td>${a.status === "Pendiente" && can("approve") ? `
          <button class="btn btn-sm btn-primary" data-approve="${a.id}">Aprobar</button>
          <button class="btn btn-sm" data-reject="${a.id}">Rechazar</button>` : ""}</td>
      </tr>`).join("")}</tbody></table>` : `<p class="empty">Sin entregables enviados a aprobación.</p>`;

  const decide = (id, decision) => {
    const a = db.approvals.find(x => x.id === id);
    const notes = prompt(decision === "Aprobado" ? "Observaciones de la aprobación (opcional):" : "Motivo del rechazo:");
    if (decision === "Rechazado" && !notes) { toast("El rechazo requiere un motivo"); return; }
    a.status = decision;
    a.notes = notes || "";
    a.decisionDate = TODAY;
    db.decisions.push({
      id: nextId(db.decisions), eventId: a.eventId, date: TODAY, author: session.name,
      description: `Entregable "${a.deliverable}": ${decision.toLowerCase()} por ${session.name}.`
    });
    save(); renderAll(); toast(`Entregable ${decision.toLowerCase()}`);
  };

  document.querySelectorAll("[data-approve]").forEach(b => b.addEventListener("click", () => decide(Number(b.dataset.approve), "Aprobado")));
  document.querySelectorAll("[data-reject]").forEach(b => b.addEventListener("click", () => decide(Number(b.dataset.reject), "Rechazado")));

  const log = db.decisions.filter(d => d.eventId === contextEventId).slice().reverse();
  document.getElementById("decisionLog").innerHTML = log.length
    ? `<table><tbody>${log.map(d => `<tr><td class="mono" style="width:110px">${esc(d.date)}</td><td>${esc(d.description)}</td><td style="width:150px">${esc(d.author)}</td></tr>`).join("")}</tbody></table>`
    : `<p class="empty">Aún no hay decisiones registradas.</p>`;
}

function renderGovernance() {
  const ev = currentEvent();
  document.getElementById("govGrid").innerHTML = `
    <div class="gov-card"><h3>Roles de decisión</h3><ul>
      <li>Patrocinador: ${esc(ev.sponsor)}</li>
      <li>Líder del evento: ${esc(ev.leader)}</li>
      <li>Aprobador financiero: Rosa Quispe</li>
      <li>Cada actividad tiene un responsable, un aprobador y un reemplazo.</li>
    </ul></div>
    <div class="gov-card"><h3>Reglas de escalamiento</h3><ul>
      <li>Actividad por vencer (5 días o menos): alerta al responsable.</li>
      <li>Actividad vencida: alerta al líder del evento.</li>
      <li>Actividad crítica bloqueada: escalamiento al patrocinador.</li>
      <li>Riesgo crítico: revisión en la siguiente reunión de seguimiento.</li>
    </ul></div>
    <div class="gov-card"><h3>Cadencia de reuniones</h3><ul>
      <li>Reunión semanal del equipo del evento.</li>
      <li>Actualización del avance antes de cada reunión.</li>
      <li>Comité de aprobación en cada handoff de etapa.</li>
      <li>Reunión de cierre y lecciones aprendidas.</li>
    </ul></div>
    <div class="gov-card"><h3>Trazabilidad</h3><ul>
      <li>Todo cambio de estado queda en la bitácora de decisiones.</li>
      <li>Toda aprobación registra aprobador, fecha y observación.</li>
      <li>Los handoffs entre etapas se registran automáticamente.</li>
      <li>El cierre exige evidencias y lecciones aprendidas.</li>
    </ul></div>`;

  const list = tasksOf(ev.id);
  const overdue = list.filter(t => t.status !== "Completada" && daysTo(t.due) < 0).length;
  const onTime = list.length ? Math.round(((list.length - overdue) / list.length) * 100) : 100;
  const openRisks = db.risks.filter(r => r.eventId === ev.id && r.status !== "Cerrado").length;
  const approved = db.approvals.filter(a => a.eventId === ev.id && a.status === "Aprobado").length;

  document.getElementById("govIndicators").innerHTML = `<table><tbody>
    <tr><th>Avance del plan</th><td>${progressOf(ev.id)}%</td></tr>
    <tr><th>Cumplimiento de fechas</th><td>${onTime}%</td></tr>
    <tr><th>Actividades vencidas</th><td>${overdue}</td></tr>
    <tr><th>Riesgos abiertos</th><td>${openRisks}</td></tr>
    <tr><th>Entregables aprobados</th><td>${approved}</td></tr>
    <tr><th>Etapa actual</th><td>${esc(stageOf(ev).name)} (${stageOf(ev).id} de 9)</td></tr>
  </tbody></table>`;
}

function renderClosure() {
  const ev = currentEvent();
  const list = tasksOf(ev.id);
  const checks = [
    ["Actividades completadas", list.every(t => t.status === "Completada")],
    ["Evidencias cargadas", list.every(t => t.status !== "Completada" || t.evidence)],
    ["Riesgos cerrados o transferidos", db.risks.filter(r => r.eventId === ev.id).every(r => r.status === "Cerrado")],
    ["Aprobaciones resueltas", db.approvals.filter(a => a.eventId === ev.id).every(a => a.status !== "Pendiente")],
    ["Lecciones aprendidas registradas", db.lessons.some(l => l.eventId === ev.id)]
  ];
  const ready = checks.every(c => c[1]);

  document.getElementById("closureChecklist").innerHTML = `
    <div class="panel-head"><h3>Lista de verificación del cierre</h3></div>
    <table><tbody>${checks.map(([label, ok]) => `
      <tr><td>${esc(label)}</td><td style="width:120px">${ok ? `<span class="tag green">Cumplido</span>` : `<span class="tag amber">Pendiente</span>`}</td></tr>`).join("")}
    </tbody></table>
    <div class="gate">
      <div><strong>Cierre formal del evento</strong><p class="muted" style="margin:2px 0 0">${ready ? "Todos los criterios están cumplidos." : "Faltan criterios por cumplir."}</p></div>
      ${can("stage") ? `<button class="btn btn-primary" id="closeBtn" ${ready && ev.status !== "Cerrado" ? "" : "disabled style='opacity:.5;cursor:not-allowed'"}>${ev.status === "Cerrado" ? "Evento cerrado" : "Cerrar evento"}</button>` : ""}
    </div>`;

  const btn = document.getElementById("closeBtn");
  if (btn && !btn.disabled) {
    btn.addEventListener("click", () => {
      ev.status = "Cerrado"; ev.stageId = 9;
      db.decisions.push({ id: nextId(db.decisions), eventId: ev.id, date: TODAY, author: session.name, description: "Cierre formal del evento registrado." });
      save(); renderAll(); toast("Evento cerrado");
    });
  }

  const lessons = db.lessons.filter(l => l.eventId === ev.id);
  document.getElementById("lessonList").innerHTML = `
    <div class="panel-head"><h3>Lecciones aprendidas</h3></div>
    ${lessons.length ? `<table><thead><tr><th>Categoría</th><th>Lección</th><th>Autor</th></tr></thead><tbody>
      ${lessons.map(l => `<tr><td><span class="tag blue">${esc(l.category)}</span></td><td>${esc(l.description)}</td><td>${esc(l.author)}</td></tr>`).join("")}
    </tbody></table>` : `<p class="empty">Aún no se registran lecciones para este evento.</p>`}`;
}

function renderAll() {
  applyPermissions();
  renderContext();
  renderDashboard();
  renderEvents();
  renderWorkflow();
  renderTeam();
  renderTasks();
  renderRisks();
  renderApprovals();
  renderGovernance();
  renderClosure();
}

/* ============ Formularios ============ */

function formEvent() {
  openModal("Crear evento", `
    <div class="field"><label for="fName">Nombre del evento</label><input id="fName" placeholder="Ej. Congreso anual de voluntariado"></div>
    <div class="field"><label for="fObj">Objetivo</label><textarea id="fObj" placeholder="Qué buscamos lograr y para quién"></textarea></div>
    <div class="field-row">
      <div class="field"><label for="fType">Tipo</label><select id="fType">${options(["Foro", "Workshop", "Meetup", "Congreso", "Webinar"])}</select></div>
      <div class="field"><label for="fDate">Fecha del evento</label><input type="date" id="fDate"></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="fLeader">Líder</label><select id="fLeader">${peopleOptions()}</select></div>
      <div class="field"><label for="fSponsor">Patrocinador</label><input id="fSponsor" value="Directorio"></div>
    </div>`, () => {
    if (!val("fName")) { toast("El evento necesita un nombre"); return false; }
    if (!val("fDate")) { toast("Indica la fecha del evento"); return false; }
    const id = nextId(db.events);
    db.events.push({
      id, code: `EV-2026-${String(id).padStart(3, "0")}`, name: val("fName"), objective: val("fObj"),
      type: val("fType"), leader: val("fLeader"), sponsor: val("fSponsor"), date: val("fDate"),
      stageId: 1, status: "Activo"
    });
    db.decisions.push({ id: nextId(db.decisions), eventId: id, date: TODAY, author: session.name, description: "Evento creado en etapa Propuesta." });
    contextEventId = id;
    toast("Evento creado en etapa Propuesta");
    return true;
  });
}

function formTask() {
  openModal("Agregar actividad", `
    <div class="field"><label for="fTName">Nombre de la actividad</label><input id="fTName"></div>
    <div class="field"><label for="fTDesc">Descripción</label><textarea id="fTDesc"></textarea></div>
    <div class="field-row">
      <div class="field"><label for="fTResp">Responsable</label><select id="fTResp">${peopleOptions()}</select></div>
      <div class="field"><label for="fTAppr">Aprobador</label><select id="fTAppr">${peopleOptions()}</select></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="fTBackup">Reemplazo</label><select id="fTBackup">${peopleOptions()}</select></div>
      <div class="field"><label for="fTPrio">Prioridad</label><select id="fTPrio">${options(PRIORITIES)}</select></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="fTStart">Fecha de inicio</label><input type="date" id="fTStart" value="${TODAY}"></div>
      <div class="field"><label for="fTDue">Fecha de término</label><input type="date" id="fTDue"></div>
    </div>
    <div class="field"><label for="fTDep">Depende de</label><select id="fTDep"><option value="">Sin dependencia</option>
      ${tasksOf(contextEventId).map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></div>`, () => {
    if (!val("fTName")) { toast("La actividad necesita un nombre"); return false; }
    if (!val("fTDue")) { toast("Indica la fecha de término"); return false; }
    db.tasks.push({
      id: nextId(db.tasks), eventId: contextEventId, name: val("fTName"), description: val("fTDesc"),
      responsible: val("fTResp"), approver: val("fTAppr"), backup: val("fTBackup"),
      start: val("fTStart"), due: val("fTDue"), priority: val("fTPrio"),
      dependency: val("fTDep") ? Number(val("fTDep")) : null,
      status: "Asignada", evidence: "", notes: ""
    });
    toast("Actividad agregada");
    return true;
  });
}

function formRisk() {
  openModal("Registrar riesgo o incidencia", `
    <div class="field"><label for="fRDesc">Descripción</label><textarea id="fRDesc"></textarea></div>
    <div class="field-row">
      <div class="field"><label for="fRKind">Tipo</label><select id="fRKind">${options(["Riesgo", "Incidencia"])}</select></div>
      <div class="field"><label for="fRResp">Responsable</label><select id="fRResp">${peopleOptions()}</select></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="fRProb">Probabilidad</label><select id="fRProb"><option value="1">Bajo</option><option value="2" selected>Medio</option><option value="3">Alto</option></select></div>
      <div class="field"><label for="fRImp">Impacto</label><select id="fRImp"><option value="1">Bajo</option><option value="2" selected>Medio</option><option value="3">Alto</option></select></div>
    </div>
    <div class="field"><label for="fRResp2">Acción de respuesta</label><input id="fRResp2"></div>
    <div class="field"><label for="fRDate">Fecha compromiso</label><input type="date" id="fRDate"></div>`, () => {
    if (!val("fRDesc")) { toast("Describe el riesgo o la incidencia"); return false; }
    db.risks.push({
      id: nextId(db.risks), eventId: contextEventId, kind: val("fRKind"), description: val("fRDesc"),
      probability: Number(val("fRProb")), impact: Number(val("fRImp")), responsible: val("fRResp"),
      response: val("fRResp2"), commitDate: val("fRDate"), status: "Abierto"
    });
    toast("Riesgo registrado");
    return true;
  });
}

function formApproval() {
  openModal("Enviar entregable a aprobación", `
    <div class="field"><label for="fADel">Entregable</label><input id="fADel"></div>
    <div class="field"><label for="fAAppr">Aprobador</label><select id="fAAppr">${peopleOptions()}</select></div>`, () => {
    if (!val("fADel")) { toast("Indica el entregable"); return false; }
    db.approvals.push({
      id: nextId(db.approvals), eventId: contextEventId, deliverable: val("fADel"),
      requester: session.name, approver: val("fAAppr"), sentDate: TODAY, status: "Pendiente", notes: "", decisionDate: ""
    });
    toast("Entregable enviado a aprobación");
    return true;
  });
}

function formPerson() {
  openModal("Registrar voluntario", `
    <div class="field"><label for="fPName">Nombre</label><input id="fPName"></div>
    <div class="field-row">
      <div class="field"><label for="fPRole">Rol</label><select id="fPRole">${options(ROLES)}</select></div>
      <div class="field"><label for="fPArea">Área</label><input id="fPArea"></div>
    </div>
    <div class="field"><label for="fPCap">Disponibilidad (horas por semana)</label><input type="number" id="fPCap" value="6" min="1" max="40"></div>`, () => {
    if (!val("fPName")) { toast("El voluntario necesita un nombre"); return false; }
    db.people.push({ id: nextId(db.people), name: val("fPName"), role: val("fPRole"), area: val("fPArea") || "Sin área", capacity: Number(val("fPCap")) || 6 });
    toast("Voluntario registrado");
    return true;
  });
}

function formLesson() {
  openModal("Registrar lección aprendida", `
    <div class="field"><label for="fLCat">Categoría</label><select id="fLCat">${options(["Qué funcionó", "Qué mejorar", "Recomendación"])}</select></div>
    <div class="field"><label for="fLDesc">Lección</label><textarea id="fLDesc"></textarea></div>`, () => {
    if (!val("fLDesc")) { toast("Describe la lección"); return false; }
    db.lessons.push({ id: nextId(db.lessons), eventId: contextEventId, category: val("fLCat"), description: val("fLDesc"), author: session.name });
    toast("Lección registrada");
    return true;
  });
}

/* ============ Navegación y arranque ============ */

function go(sectionId) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("hidden", v.id !== sectionId));
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("active", b.dataset.section === sectionId));
}

function init() {
  initLogin();

  document.querySelectorAll("#nav button").forEach(b => b.addEventListener("click", () => go(b.dataset.section)));

  document.getElementById("eventContext").addEventListener("change", e => {
    contextEventId = Number(e.target.value);
    selectedStage = null;
    renderAll();
  });

  document.getElementById("newEventBtn").addEventListener("click", formEvent);
  document.getElementById("newTaskBtn").addEventListener("click", formTask);
  document.getElementById("newRiskBtn").addEventListener("click", formRisk);
  document.getElementById("newApprovalBtn").addEventListener("click", formApproval);
  document.getElementById("newPersonBtn").addEventListener("click", formPerson);
  document.getElementById("newLessonBtn").addEventListener("click", formLesson);

  document.getElementById("modalSave").addEventListener("click", () => {
    if (!modalHandler) return;
    const ok = modalHandler();
    if (ok !== false) { save(); closeModal(); renderAll(); }
  });
  document.getElementById("modalCancel").addEventListener("click", closeModal);
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });

  document.getElementById("taskFilterStatus").innerHTML = `<option value="">Todos los estados</option>${options(TASK_STATES)}`;
  document.getElementById("taskFilterPerson").innerHTML = `<option value="">Todos los responsables</option>${peopleOptions()}`;
  ["taskFilterStatus", "taskFilterPerson", "taskFilterLate"].forEach(id =>
    document.getElementById(id).addEventListener("change", renderTasks));

  document.getElementById("resetBtn").addEventListener("click", () => {
    if (!confirm("Se reemplazarán los datos de este navegador por los de ejemplo. ¿Continuar?")) return;
    localStorage.removeItem(STORE_KEY);
    db = load();
    contextEventId = db.events[0].id;
    selectedStage = null;
    renderAll();
    toast("Datos de ejemplo restaurados");
  });

  document.getElementById("logoutBtn").addEventListener("click", () => {
    session = null;
    document.getElementById("app").classList.add("hidden");
    document.getElementById("login").classList.remove("hidden");
  });
}

document.addEventListener("DOMContentLoaded", init);
