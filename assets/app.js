"use strict";

const STORAGE_KEY = "carcassonne-games-v1";
const PLAYERS = { beatrice: "Béatrice", philippe: "Philippe" };
const BAR_CHART_LIMIT = 30;

const COLORS = { beatrice: "#d95d39", philippe: "#2e6f9e", draw: "#9c8f7a" };

function todayIso() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

function sortGames(games) {
  return [...games].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

function computeStats(games) {
  const sorted = sortGames(games);
  const n = sorted.length;
  let totalB = 0;
  let totalP = 0;
  let winsB = 0;
  let winsP = 0;
  let draws = 0;
  let bestB = null;
  let bestP = null;
  let biggestMargin = 0;
  let biggestMarginGame = null;

  for (const g of sorted) {
    totalB += g.beatrice;
    totalP += g.philippe;
    const diff = g.beatrice - g.philippe;
    if (diff > 0) winsB++;
    else if (diff < 0) winsP++;
    else draws++;
    if (bestB === null || g.beatrice > bestB.score) bestB = { score: g.beatrice, game: g };
    if (bestP === null || g.philippe > bestP.score) bestP = { score: g.philippe, game: g };
    if (Math.abs(diff) > biggestMargin) {
      biggestMargin = Math.abs(diff);
      biggestMarginGame = { game: g, winner: diff > 0 ? "beatrice" : diff < 0 ? "philippe" : null };
    }
  }

  let streak = { player: null, count: 0 };
  for (let i = sorted.length - 1; i >= 0; i--) {
    const diff = sorted[i].beatrice - sorted[i].philippe;
    if (diff === 0) break;
    const w = diff > 0 ? "beatrice" : "philippe";
    if (streak.player === null) {
      streak = { player: w, count: 1 };
    } else if (streak.player === w) {
      streak.count++;
    } else {
      break;
    }
  }

  const leader = totalB === totalP ? null : totalB > totalP ? "beatrice" : "philippe";

  return {
    count: n,
    totalB,
    totalP,
    avgB: n ? totalB / n : 0,
    avgP: n ? totalP / n : 0,
    winsB,
    winsP,
    draws,
    pctB: n ? (winsB / n) * 100 : 0,
    pctP: n ? (winsP / n) * 100 : 0,
    bestB,
    bestP,
    biggestMargin,
    biggestMarginGame,
    streak,
    leader,
    leadDiff: Math.abs(totalB - totalP),
    sorted,
  };
}

function computeLivePreview(games, excludeId, beatrice, philippe) {
  const base = computeStats(games.filter((g) => g.id !== excludeId));
  const totalB = base.totalB + beatrice;
  const totalP = base.totalP + philippe;
  const leader = totalB === totalP ? null : totalB > totalP ? "beatrice" : "philippe";
  return {
    baseB: base.totalB,
    baseP: base.totalP,
    beatrice,
    philippe,
    totalB,
    totalP,
    leader,
    diff: Math.abs(totalB - totalP),
  };
}

function cumulativeSeries(sorted) {
  let b = 0;
  let p = 0;
  return sorted.map((g, i) => {
    b += g.beatrice;
    p += g.philippe;
    return { index: i + 1, beatrice: b, philippe: p };
  });
}

function formatDate(iso) {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function fmt(n, digits) {
  return n.toLocaleString("fr-FR", {
    minimumFractionDigits: digits === undefined ? 0 : digits,
    maximumFractionDigits: digits === undefined ? 0 : digits,
  });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function svgEl(tag, attrs) {
  return `<${tag}${Object.entries(attrs).map(([k, v]) => ` ${k}="${v}"`).join("")}>`;
}

function renderBarChart(sorted) {
  const host = document.getElementById("chart-bars");
  if (!host) return;
  const recent = sorted.slice(-BAR_CHART_LIMIT);
  if (!recent.length) {
    host.innerHTML = '<p class="empty">Aucune partie enregistrée.</p>';
    return;
  }
  const W = 600;
  const H = 240;
  const P = { top: 14, right: 8, bottom: 24, left: 34 };
  const max = Math.max(10, ...recent.map((g) => Math.max(g.beatrice, g.philippe)));
  const n = recent.length;
  const groupW = (W - P.left - P.right) / n;
  const barW = Math.max(2, Math.min(20, groupW / 2 - 3));
  const y = (v) => P.top + (H - P.top - P.bottom) * (1 - v / max);

  let parts = [svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" })];
  for (let t = 0; t <= max; t += Math.max(1, Math.round(max / 4))) {
    parts.push(svgEl("line", { x1: P.left, x2: W - P.right, y1: y(t), y2: y(t), stroke: "#eee4cf", "stroke-width": 1 }));
    parts.push(svgEl("text", { x: P.left - 6, y: y(t) + 4, "text-anchor": "end", "font-size": 10, fill: "#7a6f5f" }) + esc(String(t)) + "</text>");
  }
  recent.forEach((g, i) => {
    const x0 = P.left + i * groupW + (groupW - 2 * barW - 2) / 2;
    parts.push(svgEl("rect", { x: x0, y: y(g.beatrice), width: barW, height: H - P.bottom - y(g.beatrice), fill: COLORS.beatrice, rx: 2 }));
    parts.push(svgEl("rect", { x: x0 + barW + 2, y: y(g.philippe), width: barW, height: H - P.bottom - y(g.philippe), fill: COLORS.philippe, rx: 2 }));
    if (n <= BAR_CHART_LIMIT) {
      parts.push(svgEl("text", { x: x0 + barW + 1, y: H - P.bottom + 14, "text-anchor": "middle", "font-size": 9, fill: "#7a6f5f" }) + esc(formatDate(g.date)) + "</text>");
    }
  });
  parts.push(svgEl("line", { x1: P.left, x2: W - P.right, y1: H - P.bottom, y2: H - P.bottom, stroke: "#cbbfa5", "stroke-width": 1 }));
  parts.push("</svg>");
  host.innerHTML = parts.join("") + `<div class="legend"><span><span class="dot" style="background:${COLORS.beatrice}"></span>${PLAYERS.beatrice}</span><span><span class="dot" style="background:${COLORS.philippe}"></span>${PLAYERS.philippe}</span></div>`;
}

function renderLineChart(sorted) {
  const host = document.getElementById("chart-lines");
  if (!host) return;
  const data = cumulativeSeries(sorted);
  if (!data.length) {
    host.innerHTML = '<p class="empty">Aucune partie enregistrée.</p>';
    return;
  }
  const W = 600;
  const H = 240;
  const P = { top: 14, right: 8, bottom: 24, left: 40 };
  const max = Math.max(10, ...data.map((d) => Math.max(d.beatrice, d.philippe)));
  const x = (i) => P.left + ((W - P.left - P.right) * i) / Math.max(1, data.length - 1);
  const y = (v) => P.top + (H - P.top - P.bottom) * (1 - v / max);

  const line = (key) => data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ");

  let parts = [svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" })];
  for (let t = 0; t <= max; t += Math.max(1, Math.round(max / 4))) {
    parts.push(svgEl("line", { x1: P.left, x2: W - P.right, y1: y(t), y2: y(t), stroke: "#eee4cf", "stroke-width": 1 }));
    parts.push(svgEl("text", { x: P.left - 6, y: y(t) + 4, "text-anchor": "end", "font-size": 10, fill: "#7a6f5f" }) + esc(fmt(t)) + "</text>");
  }
  parts.push(svgEl("path", { d: line("philippe"), fill: "none", stroke: COLORS.philippe, "stroke-width": 2.5, "stroke-linejoin": "round" }));
  parts.push(svgEl("path", { d: line("beatrice"), fill: "none", stroke: COLORS.beatrice, "stroke-width": 2.5, "stroke-linejoin": "round" }));
  data.forEach((d, i) => {
    parts.push(svgEl("circle", { cx: x(i), cy: y(d.beatrice), r: 3, fill: COLORS.beatrice }));
    parts.push(svgEl("circle", { cx: x(i), cy: y(d.philippe), r: 3, fill: COLORS.philippe }));
  });
  parts.push(svgEl("text", { x: P.left, y: H - 6, "text-anchor": "start", "font-size": 9, fill: "#7a6f5f" }) + "1</text>");
  parts.push(svgEl("text", { x: W - P.right, y: H - 6, "text-anchor": "end", "font-size": 9, fill: "#7a6f5f" }) + esc(String(data.length)) + "</text>");
  parts.push("</svg>");
  host.innerHTML = parts.join("") + `<div class="legend"><span><span class="dot" style="background:${COLORS.beatrice}"></span>${PLAYERS.beatrice} (cumul)</span><span><span class="dot" style="background:${COLORS.philippe}"></span>${PLAYERS.philippe} (cumul)</span></div>`;
}

function renderDonut(stats) {
  const host = document.getElementById("chart-donut");
  if (!host) return;
  const n = stats.count;
  if (!n) {
    host.innerHTML = '<p class="empty">Aucune partie enregistrée.</p>';
    return;
  }
  const W = 220;
  const H = 220;
  const cx = W / 2;
  const cy = H / 2;
  const r = 70;
  const c = 2 * Math.PI * r;
  const segs = [
    { value: stats.winsB, color: COLORS.beatrice, label: PLAYERS.beatrice },
    { value: stats.winsP, color: COLORS.philippe, label: PLAYERS.philippe },
    { value: stats.draws, color: COLORS.draw, label: "Matchs nuls" },
  ].filter((s) => s.value > 0);

  let offset = 0;
  let parts = [svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" })];
  parts.push(svgEl("circle", { cx, cy, r, fill: "none", stroke: "#f0e8d6", "stroke-width": 26 }));
  for (const s of segs) {
    const len = (s.value / n) * c;
    parts.push(svgEl("circle", {
      cx, cy, r, fill: "none", stroke: s.color, "stroke-width": 26,
      "stroke-dasharray": `${len} ${c - len}`,
      "stroke-dashoffset": String(-offset),
      transform: `rotate(-90 ${cx} ${cy})`,
    }));
    offset += len;
  }
  parts.push(svgEl("text", { x: cx, y: cy - 4, "text-anchor": "middle", "font-size": 26, "font-weight": 700, fill: "#2c2620" }) + esc(String(n)) + "</text>");
  parts.push(svgEl("text", { x: cx, y: cy + 16, "text-anchor": "middle", "font-size": 11, fill: "#7a6f5f" }) + "parties</text>");
  parts.push("</svg>");
  host.innerHTML = parts.join("") + `<div class="legend">${segs.map((s) => `<span><span class="dot" style="background:${s.color}"></span>${esc(s.label)} : ${s.value} (${fmt((s.value / n) * 100, 0)} %)</span>`).join("")}</div>`;
}

function statCard(label, value, sub, dotClass) {
  const dot = dotClass ? `<span class="dot ${dotClass}"></span>` : "";
  return `<div class="stat-card"><div class="stat-label">${esc(label)}</div><div class="stat-value">${dot}${value}</div>${sub ? `<div class="stat-sub">${sub}</div>` : ""}</div>`;
}

function renderStats(stats) {
  const host = document.getElementById("stats-grid");
  if (!host) return;
  const cards = [];
  cards.push(statCard("Parties jouées", esc(String(stats.count)), null, null));
  if (stats.leader) {
    cards.push(statCard("Leader au total", esc(PLAYERS[stats.leader]), `+${fmt(stats.leadDiff)} points d'avance`, stats.leader));
  } else {
    cards.push(statCard("Leader au total", "Égalité", stats.count ? "Totaux identiques" : null, null));
  }
  cards.push(statCard(PLAYERS.beatrice, fmt(stats.totalB), `moy. ${fmt(stats.avgB, 1)} / partie`, "beatrice"));
  cards.push(statCard(PLAYERS.philippe, fmt(stats.totalP), `moy. ${fmt(stats.avgP, 1)} / partie`, "philippe"));
  cards.push(statCard(`Victoires — ${PLAYERS.beatrice}`, `${stats.winsB} (${fmt(stats.pctB, 0)} %)`, null, "beatrice"));
  cards.push(statCard(`Victoires — ${PLAYERS.philippe}`, `${stats.winsP} (${fmt(stats.pctP, 0)} %)`, null, "philippe"));
  cards.push(statCard("Matchs nuls", esc(String(stats.draws)), null, "draw"));
  if (stats.bestB) cards.push(statCard(`Meilleure partie — ${PLAYERS.beatrice}`, fmt(stats.bestB.score), `le ${esc(formatDate(stats.bestB.game.date))}`, "beatrice"));
  if (stats.bestP) cards.push(statCard(`Meilleure partie — ${PLAYERS.philippe}`, fmt(stats.bestP.score), `le ${esc(formatDate(stats.bestP.game.date))}`, "philippe"));
  if (stats.biggestMarginGame && stats.biggestMarginGame.winner) {
    cards.push(statCard("Plus grande marge", `+${fmt(stats.biggestMargin)}`, `pour ${esc(PLAYERS[stats.biggestMarginGame.winner])}, le ${esc(formatDate(stats.biggestMarginGame.game.date))}`, stats.biggestMarginGame.winner));
  }
  if (stats.streak.player) {
    cards.push(statCard("Série en cours", `${esc(PLAYERS[stats.streak.player])} × ${stats.streak.count}`, null, stats.streak.player));
  } else {
    cards.push(statCard("Série en cours", "—", null, null));
  }
  host.innerHTML = cards.join("");
}

function winnerBadge(g) {
  const diff = g.beatrice - g.philippe;
  if (diff > 0) return `<span class="winner-badge beatrice">${esc(PLAYERS.beatrice)} +${diff}</span>`;
  if (diff < 0) return `<span class="winner-badge philippe">${esc(PLAYERS.philippe)} +${-diff}</span>`;
  return `<span class="winner-badge draw">Match nul</span>`;
}

function renderHistory(games) {
  const host = document.getElementById("history-list");
  if (!host) return;
  const sorted = sortGames(games);
  const cumul = new Map();
  let cumB = 0;
  let cumP = 0;
  for (const g of sorted) {
    cumB += g.beatrice;
    cumP += g.philippe;
    cumul.set(g.id, { b: cumB, p: cumP });
  }
  const rows = sorted.slice().reverse();
  if (!rows.length) {
    host.innerHTML = '<p class="empty">Aucune partie enregistrée pour le moment.</p>';
    return;
  }
  host.innerHTML = rows.map((g) => {
    const c = cumul.get(g.id);
    return `
    <div class="game-row" data-id="${esc(g.id)}">
      <span class="game-date">${esc(formatDate(g.date))}</span>
      <span class="game-score"><span class="b">${fmt(g.beatrice)}</span> – <span class="p">${fmt(g.philippe)}</span></span>
      ${winnerBadge(g)}
      <span class="game-cumul">cumul <span class="b">${fmt(c.b)}</span> – <span class="p">${fmt(c.p)}</span></span>
      <span class="game-note">${esc(g.note || "")}</span>
      <span class="game-actions">
        <button type="button" class="btn ghost small edit-btn" data-id="${esc(g.id)}">Modifier</button>
        <button type="button" class="btn danger small delete-btn" data-id="${esc(g.id)}">Supprimer</button>
      </span>
    </div>`;
  }).join("");
}

function renderLivePreview() {
  const host = document.getElementById("live-preview");
  if (!host) return;
  const bRaw = document.getElementById("score-beatrice").value;
  const pRaw = document.getElementById("score-philippe").value;
  const b = Number(bRaw);
  const p = Number(pRaw);
  const hasB = bRaw !== "" && Number.isInteger(b) && b >= 0;
  const hasP = pRaw !== "" && Number.isInteger(p) && p >= 0;
  if (!hasB && !hasP) {
    const base = computeStats(loadGames().filter((g) => g.id !== editingId));
    host.innerHTML = `Cumul actuel — <span class="b">${esc(PLAYERS.beatrice)} : ${fmt(base.totalB)}</span> · <span class="p">${esc(PLAYERS.philippe)} : ${fmt(base.totalP)}</span>`;
    host.classList.remove("hidden");
    return;
  }
  const pv = computeLivePreview(loadGames(), editingId, hasB ? b : 0, hasP ? p : 0);
  const leaderTxt = pv.leader
    ? `<span class="${pv.leader === "beatrice" ? "b" : "p"}">leader après cette partie : ${esc(PLAYERS[pv.leader])} (+${fmt(pv.diff)})</span>`
    : `match nul au total après cette partie`;
  host.innerHTML = `Après cette partie — <span class="b">${esc(PLAYERS.beatrice)} : ${fmt(pv.baseB)} + ${fmt(pv.beatrice)} = ${fmt(pv.totalB)}</span> · <span class="p">${esc(PLAYERS.philippe)} : ${fmt(pv.baseP)} + ${fmt(pv.philippe)} = ${fmt(pv.totalP)}</span> · ${leaderTxt}`;
  host.classList.remove("hidden");
}

const CURRENT_KEY = "carcassonne-current-v1";
let selectedPlayer = "beatrice";

function loadCurrent() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CURRENT_KEY));
    if (parsed && typeof parsed.date === "string" && Array.isArray(parsed.events)) return parsed;
  } catch (e) {}
  return null;
}

function saveCurrent(c) {
  localStorage.setItem(CURRENT_KEY, JSON.stringify(c));
}

function clearCurrent() {
  localStorage.removeItem(CURRENT_KEY);
}

function sumEvents(events) {
  let b = 0;
  let p = 0;
  for (const e of events) {
    if (e.player === "beatrice") b += e.points;
    else if (e.player === "philippe") p += e.points;
  }
  return { b, p };
}

function renderCurrent() {
  const emptyBox = document.getElementById("current-empty");
  const activeBox = document.getElementById("current-active");
  if (!emptyBox || !activeBox) return;
  const c = loadCurrent();
  emptyBox.classList.toggle("hidden", !!c);
  activeBox.classList.toggle("hidden", !c);
  if (!c) return;
  const dateEl = document.getElementById("current-date");
  const noteEl = document.getElementById("current-note");
  if (dateEl.value !== c.date) dateEl.value = c.date;
  if (noteEl.value !== c.note) noteEl.value = c.note;
  const s = sumEvents(c.events);
  document.getElementById("current-totals").innerHTML =
    `<span class="b">${esc(PLAYERS.beatrice)} : ${fmt(s.b)}</span> · <span class="p">${esc(PLAYERS.philippe)} : ${fmt(s.p)}</span> · ${c.events.length} saisie(s)`;
  const list = document.getElementById("current-events");
  if (!c.events.length) {
    list.innerHTML = '<p class="empty">Aucun point saisi pour le moment.</p>';
  } else {
    list.innerHTML = c.events.slice().reverse().map((e) => `
      <div class="event-row">
        <span class="event-player ${e.player}">${esc(PLAYERS[e.player])}</span>
        <span class="event-points">+${fmt(e.points)}</span>
        <span class="event-label">${esc(e.label || "")}</span>
        <button type="button" class="btn danger small delete-event-btn" data-event-id="${esc(e.id)}">Supprimer</button>
      </div>`).join("");
  }
  document.getElementById("pick-beatrice").classList.toggle("selected", selectedPlayer === "beatrice");
  document.getElementById("pick-philippe").classList.toggle("selected", selectedPlayer === "philippe");
}

function onStartCurrent() {
  saveCurrent({ date: todayIso(), note: "", events: [] });
  renderCurrent();
}

function onAddEvent() {
  const c = loadCurrent();
  if (!c) return;
  const raw = document.getElementById("event-points").value;
  const points = Number(raw);
  if (raw === "" || !Number.isInteger(points) || points < 1) {
    alert("Saisis un nombre de points entier positif (au moins 1).");
    return;
  }
  const label = document.getElementById("event-label").value.trim();
  c.events.push({ id: newId(), player: selectedPlayer, points, label });
  saveCurrent(c);
  document.getElementById("event-points").value = "";
  document.getElementById("event-label").value = "";
  renderCurrent();
}

function onDeleteEvent(id) {
  const c = loadCurrent();
  if (!c) return;
  saveCurrent({ ...c, events: c.events.filter((e) => e.id !== id) });
  renderCurrent();
}

function onFinishCurrent() {
  const c = loadCurrent();
  if (!c) return;
  if (!c.events.length) {
    alert("Ajoute au moins une saisie de points avant de terminer la partie.");
    return;
  }
  const s = sumEvents(c.events);
  const games = loadGames();
  games.push({ id: newId(), date: c.date, beatrice: s.b, philippe: s.p, note: c.note, createdAt: Date.now() });
  saveGames(games);
  clearCurrent();
  selectedPlayer = "beatrice";
  renderCurrent();
  renderAll();
}

function onCancelCurrent() {
  if (!loadCurrent()) return;
  if (!confirm("Annuler la partie en cours ? Les points saisis depuis le début de cette partie seront perdus.")) return;
  clearCurrent();
  renderCurrent();
}

function loadGames() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((g) => g && typeof g.id === "string") : [];
  } catch (e) {
    return [];
  }
}

function saveGames(games) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
}

function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function validGame(g) {
  return g &&
    typeof g.id === "string" &&
    typeof g.date === "string" && !Number.isNaN(new Date(g.date + "T00:00:00").getTime()) &&
    Number.isInteger(g.beatrice) && g.beatrice >= 0 &&
    Number.isInteger(g.philippe) && g.philippe >= 0;
}

let editingId = null;

function renderAll() {
  const games = loadGames();
  const stats = computeStats(games);
  renderStats(stats);
  renderBarChart(stats.sorted);
  renderLineChart(stats.sorted);
  renderDonut(stats);
  renderHistory(games);
}

function resetForm() {
  editingId = null;
  document.getElementById("game-form").reset();
  document.getElementById("game-id").value = "";
  document.getElementById("form-title").textContent = "Nouvelle partie";
  document.getElementById("submit-btn").textContent = "Enregistrer la partie";
  document.getElementById("cancel-edit-btn").classList.add("hidden");
  document.getElementById("game-date").value = todayIso();
  renderLivePreview();
}

function startEdit(id) {
  const g = loadGames().find((x) => x.id === id);
  if (!g) return;
  editingId = id;
  document.getElementById("game-id").value = g.id;
  document.getElementById("game-date").value = g.date;
  document.getElementById("score-beatrice").value = g.beatrice;
  document.getElementById("score-philippe").value = g.philippe;
  document.getElementById("game-note").value = g.note || "";
  document.getElementById("form-title").textContent = "Modifier la partie";
  document.getElementById("submit-btn").textContent = "Mettre à jour";
  document.getElementById("cancel-edit-btn").classList.remove("hidden");
  document.getElementById("form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  renderLivePreview();
}

function onSubmit(ev) {
  ev.preventDefault();
  const date = document.getElementById("game-date").value;
  const b = Number(document.getElementById("score-beatrice").value);
  const p = Number(document.getElementById("score-philippe").value);
  const note = document.getElementById("game-note").value.trim();
  if (!date || !Number.isInteger(b) || b < 0 || !Number.isInteger(p) || p < 0) {
    alert("Veuillez saisir une date valide et des scores entiers positifs.");
    return;
  }
  const games = loadGames();
  if (editingId) {
    const idx = games.findIndex((g) => g.id === editingId);
    if (idx >= 0) {
      games[idx] = { ...games[idx], date, beatrice: b, philippe: p, note };
    }
  } else {
    games.push({ id: newId(), date, beatrice: b, philippe: p, note, createdAt: Date.now() });
  }
  saveGames(games);
  resetForm();
  renderAll();
}

function onDelete(id) {
  const g = loadGames().find((x) => x.id === id);
  if (!g) return;
  if (!confirm(`Supprimer la partie du ${formatDate(g.date)} (${g.beatrice} – ${g.philippe}) ?`)) return;
  saveGames(loadGames().filter((x) => x.id !== id));
  if (editingId === id) resetForm();
  renderAll();
}

function onExport() {
  const games = loadGames();
  const payload = { app: "carcassonne-score", exportedAt: new Date().toISOString(), players: PLAYERS, games };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "carcassonne-parties.json";
  a.click();
  URL.revokeObjectURL(url);
}

function onImport(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const incoming = Array.isArray(parsed) ? parsed : parsed.games;
      if (!Array.isArray(incoming)) throw new Error("format invalide");
      const valid = incoming.filter(validGame);
      if (!valid.length) {
        alert("Aucune partie valide trouvée dans le fichier.");
        return;
      }
      const games = loadGames();
      const existing = new Set(games.map((g) => g.id));
      const added = valid.filter((g) => !existing.has(g.id));
      saveGames([...games, ...added]);
      renderAll();
      alert(`${added.length} partie(s) importée(s) (${valid.length - added.length} doublon(s) ignoré(s)).`);
    } catch (e) {
      alert("Fichier JSON invalide.");
    }
  };
  reader.readAsText(file);
}

function onReset() {
  if (!loadGames().length) return;
  if (!confirm("Effacer toutes les parties enregistrées ? Cette action est irréversible.")) return;
  localStorage.removeItem(STORAGE_KEY);
  resetForm();
  renderAll();
}

function init() {
  document.getElementById("game-form").addEventListener("submit", onSubmit);
  document.getElementById("cancel-edit-btn").addEventListener("click", resetForm);
  document.getElementById("export-btn").addEventListener("click", onExport);
  document.getElementById("reset-btn").addEventListener("click", onReset);
  document.getElementById("import-input").addEventListener("change", (ev) => {
    if (ev.target.files && ev.target.files[0]) onImport(ev.target.files[0]);
    ev.target.value = "";
  });
  document.getElementById("score-beatrice").addEventListener("input", renderLivePreview);
  document.getElementById("score-philippe").addEventListener("input", renderLivePreview);
  document.getElementById("start-current-btn").addEventListener("click", onStartCurrent);
  document.getElementById("add-event-btn").addEventListener("click", onAddEvent);
  document.getElementById("finish-current-btn").addEventListener("click", onFinishCurrent);
  document.getElementById("cancel-current-btn").addEventListener("click", onCancelCurrent);
  document.getElementById("pick-beatrice").addEventListener("click", () => { selectedPlayer = "beatrice"; renderCurrent(); });
  document.getElementById("pick-philippe").addEventListener("click", () => { selectedPlayer = "philippe"; renderCurrent(); });
  document.getElementById("current-events").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".delete-event-btn");
    if (btn) onDeleteEvent(btn.dataset.eventId);
  });
  document.getElementById("current-date").addEventListener("change", () => {
    const c = loadCurrent();
    if (c) {
      c.date = document.getElementById("current-date").value || todayIso();
      saveCurrent(c);
    }
  });
  document.getElementById("current-note").addEventListener("input", () => {
    const c = loadCurrent();
    if (c) {
      c.note = document.getElementById("current-note").value;
      saveCurrent(c);
    }
  });
  document.getElementById("history-list").addEventListener("click", (ev) => {
    const editBtn = ev.target.closest(".edit-btn");
    const deleteBtn = ev.target.closest(".delete-btn");
    if (editBtn) startEdit(editBtn.dataset.id);
    if (deleteBtn) onDelete(deleteBtn.dataset.id);
  });
  resetForm();
  renderAll();
  renderCurrent();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", init);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { computeStats, computeLivePreview, sumEvents, cumulativeSeries, sortGames, validGame, formatDate };
}
