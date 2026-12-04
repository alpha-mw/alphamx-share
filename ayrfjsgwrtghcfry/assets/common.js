/* AlphaMx dashboard — shared renderers (percentage-only; safe for share view). */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pct = (v, d = 1) => (v == null || isNaN(v) ? "—" : (+v).toFixed(d) + "%");
  const spct = (v, d = 1) => (v > 0 ? "+" : "") + pct(v, d);
  const modeBadge = (m, extra = "") => {
    const cls = m === "live" ? "live" : (m === "mixed" ? "mixed" : "paper");
    const lab = m === "live" ? "实盘" : (m === "mixed" ? "分户" : "纸面");
    return `<span class="badge ${cls}">${lab}${extra}</span>`;
  };
  const stBadge = (s, txt) => `<span class="badge ${s}">${txt || ({ green: "安全", amber: "近线", red: "超限" }[s] || s)}</span>`;
  const BUCKET_COLORS = {};
  const themeShort = id => "主题 " + id;
  const isPlaceholder = d => (d.performance && d.performance.kind === "placeholder_flat_cash");

  function firstSentence(s) {
    if (typeof s !== "string") return "";
    s = s.trim();
    const end = s.indexOf("。");
    return end < 0 ? s : s.slice(0, end + 1);
  }

  function shortFxLine(fx) {
    if (fx === null || typeof fx !== "object") return "";
    const pair = fx.pair, rate = fx.rate, source = String(fx.source || "");
    const hasPR = pair != null && pair !== "" && rate != null && rate !== "";
    if (!hasPR) return "";
    const previous = source.match(/前值[（(](\d{4}-\d{2}-\d{2})[）)]/);
    if (previous) return `汇率 ${pair} ${rate} · 人民币中间价 前值（${previous[1]}）`;
    const current = source.match(/(\d{4}-\d{2}-\d{2})[（(]当日口径/);
    if (current) return `汇率 ${pair} ${rate} · 人民币中间价 ${current[1]}（当日口径）`;
    return `汇率 ${pair} ${rate}`;
  }

  function shortNoteBadge(note) {
    if (note == null) return "";
    const s = String(note).trim();
    return !s || s.length > 24 || s.includes("v1.") || s.includes("。") ? "" : s;
  }


  const UI = {
    grid: "#e6e1d6",
    tick: "#6a6860",
    legend: "#3f3e3a",
    doughnutBorder: "#fffcf7",
    accent: "#8a6a3a",
    pos: "#1f6b45",
    neg: "#a33b35",
    bookA: "#8a6a3a",
    bookUS: "#2c4a6e",
    outside: "#8a877c",
    fillAccent: "rgba(138,106,58,0.12)",
    fillNeg: "rgba(163,59,53,0.10)",
    fillPos: "rgba(31,107,69,0.12)",
  };

  if (window.Chart) {
    Chart.defaults.color = UI.tick;
    Chart.defaults.borderColor = UI.grid;
    Chart.defaults.font.family = 'ui-sans-serif, system-ui, "PingFang SC", "Noto Sans CJK SC", sans-serif';
  }

  function distToLine(current, line, dir) {
    if (current == null || line == null || isNaN(current) || isNaN(line)) return null;
    return dir === "min" ? current - line : line - current;
  }

  function statusFromCurrent(current, hard, noAdd, dir) {
    if (current == null || isNaN(current)) return "grey";
    if (hard != null && !isNaN(hard)) {
      if (dir === "min" ? current < hard : current > hard) return "red";
    }
    if (noAdd != null && !isNaN(noAdd)) {
      if (dir === "min" ? current <= noAdd : current >= noAdd) return "amber";
    }
    return "green";
  }

  function limitDisplayName(name) {
    return String(name || "")
      .replace(/[（(]目标[:：][^）)]*[）)]/g, "")
      .replace(/\s*·\s*目标\s*=\s*[^·]*$/g, "")
      .replace(/A股市场/g, "A股组合").replace(/美股市场/g, "美股组合").replace(/\s{2,}/g, " ")
      .trim();
  }

  function bookTitle(b) {
    if (b == null) return "";
    if (typeof b === "string") {
      return b.replace(/A股市场/g, "A股组合").replace(/美股市场/g, "美股组合");
    }
    const id = b.id || b.book;
    const market = b.market || "";
    if (id === "A" || market === "A股" || market === "A" || market === "CN" || market === "CN_A") return "A股组合";
    if (id === "US" || market === "美股" || market === "US") return "美股组合";
    const lab = String(b.label || b.label_zh || "");
    if (lab.indexOf("A股") === 0) return "A股组合";
    if (lab.indexOf("美股") === 0) return "美股组合";
    return lab;
  }

  const BENCH_TOGGLE_ITEMS = [
    { id: "BLEND_A_US", label: "混合基准（本金加权）", group: "统一" },
    { id: "CSI300", label: "沪深300", group: "A股" },
    { id: "CHINEXT", label: "创业板指", group: "A股" },
    { id: "STAR50", label: "科创50", group: "A股" },
    { id: "SPX", label: "标普500", group: "美股" },
    { id: "NDX", label: "纳指100", group: "美股" },
    { id: "IXIC", label: "纳指综指", group: "美股" },
  ];
  const BENCH_TOGGLE_DEFAULTS = { BLEND_A_US: true, CSI300: true, SPX: true, CHINEXT: false, STAR50: false, NDX: false, IXIC: false };

  function benchStorageKey() {
    return window.ALPHAMX_SHARE ? "amx-bench-on-share" : "amx-bench-on-private";
  }
  function benchOn() {
    const on = Object.assign({}, BENCH_TOGGLE_DEFAULTS);
    try {
      const raw = localStorage.getItem(benchStorageKey());
      if (raw) Object.assign(on, JSON.parse(raw));
    } catch (e) {}
    return on;
  }
  function setBenchOn(id, value) {
    const on = benchOn();
    on[id] = !!value;
    try { localStorage.setItem(benchStorageKey(), JSON.stringify(on)); } catch (e) {}
    return on;
  }
  function benchSelectedLabels(on, ids) {
    return BENCH_TOGGLE_ITEMS.filter(x => ids.indexOf(x.id) >= 0 && on[x.id]).map(x => x.label).join(" · ");
  }

  function benchToggleHTML() {
    const on = benchOn();
    const groups = ["统一", "A股", "美股"];
    const rows = groups.map(g => {
      const items = BENCH_TOGGLE_ITEMS.filter(x => x.group === g).map(x => {
        const checked = on[x.id] ? " checked" : "";
        const cls = on[x.id] ? "on" : "";
        return `<label class="${cls}"><input type="checkbox" data-bench="${x.id}"${checked}>${esc(x.label)}</label>`;
      }).join("");
      return `<div class="tg-row"><span class="tg-g">${g}</span>${items}</div>`;
    }).join("");
    return `<div class="bench-toggles" role="group" aria-label="对照选择"><span class="tg-k">对照</span>${rows}</div>`;
  }

  function banners(d, view) {
    const live = d.mode === "live", mixed = d.mode === "mixed";
    const disc = live ? "实盘数据" : (mixed ? "分户口径（按户标注纸面/实盘）" : "纸面口径");
    const viewLab = view === "share" ? "分享版 · 仅百分比" : "私有版 · 含金额";
    return `
    <div class="topbar"><div class="topbar-inner">
      <span class="disclaimer">${esc(d.meta.disclaimer)}</span>
      <span class="topbar-meta">${esc(disc)} · ${viewLab}</span>
    </div></div>`;
  }

  function header(d, subtitle) {
    const title = d.meta.title || "AlphaMx 科技创新组合";
    const en = d.meta.title_en || "AlphaMx Science & Technology Innovation Portfolio";
    const viewBit = subtitle ? `<small class="view-sub">${esc(subtitle)}</small>` : "";
    const aBook = (d.books || []).find(b => b.market === "A股");
    const uBook = (d.books || []).find(b => b.market === "美股");
    return `<header class="masthead">
      <div><div class="brand">AlphaMx</div>
        <h1>${esc(title)}${viewBit}</h1>
        <div class="title-en">${esc(en)}</div>
      </div>
      <div class="asof">估值日 <b class="num">${esc(d.meta.as_of)}</b><div class="asof-sub">Asia/Shanghai · ${modeBadge(d.mode)} · A股组合 ${modeBadge(aBook?.mode)} · 美股组合 ${modeBadge(uBook?.mode)}</div></div>
    </header>`;
  }

  function secH(idx, title, mode, hint, kind) {
    return `<div class="sec-h"><span class="idx">${idx}</span><h2>${title}</h2>${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
  }

  function bucketsHTML(d) {
    const rows = d.buckets.map(b => {
      const scale = Math.max(b.hard_pct * 1.25, b.current_pct);
      const pos = v => Math.min(100, v / scale * 100).toFixed(2) + "%";
      BUCKET_COLORS[b.id] = b.color;
      const displayName = b.name.startsWith("主题") ? b.name : `${themeShort(b.id)} · ${b.name}`;
      const toHard = b.current_to_hard != null ? b.current_to_hard : distToLine(b.current_pct, b.hard_pct, "max");
      const toNoAdd = distToLine(b.current_pct, b.no_add_pct, "max");
      const st = statusFromCurrent(b.current_pct, b.hard_pct, b.no_add_pct, "max");
      const stTxt = st === "amber" ? "贴近不再加仓线" : (st === "red" ? "超限" : undefined);
      return `<div class="bucket">
        <div class="bh" style="margin-bottom:14px"><span class="bn"><span class="dot" style="background:${b.color}"></span>${esc(displayName)}</span>
          <span class="bm">${esc(b.members)}</span>
          <span class="bv">当前 <b>${pct(b.current_pct)}</b></span></div>
        <div class="gauge">
          <div class="cur" style="width:${pos(b.current_pct)};background:${b.color}"></div>
          <div class="mk noadd" style="left:${pos(b.no_add_pct)}"></div>
          <div class="mk hard" style="left:${pos(b.hard_pct)}"></div>
        </div>
        <div class="bd" style="margin-top:20px"><span class="num" style="color:var(--dim)">刻度 0–${scale.toFixed(1)}%</span><span>不再加仓线 ${pct(b.no_add_pct)} · 硬顶 ${pct(b.hard_pct)}</span>
          ${toNoAdd != null ? `<span>距不再加仓线 <b class="num">${spct(toNoAdd, 2)}</b></span>` : ""}
          <span>距硬顶 <b class="num">${spct(toHard, 2)}</b></span> ${stBadge(st, stTxt)}</div>
      </div>`;
    }).join("");
    return `${rows}
      <div class="legend" style="margin-top:8px"><span><i style="background:#8a877c"></i>当前</span>
      <span><i style="background:var(--amber)"></i>不再加仓线</span><span><i style="background:var(--red)"></i>硬顶</span></div>
      <div class="note">主题外（现金等）：当前 <b class="num">${pct(d.outside_buckets_current_pct)}</b></div>`;
  }

  function bucketChart(canvas, d) {
    const labels = d.buckets.map(b => themeShort(b.id));
    return new Chart(canvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "当前", data: d.buckets.map(b => b.current_pct), backgroundColor: d.buckets.map(b => b.color), borderRadius: 0, order: 3 },
          { label: "不再加仓线", type: "line", data: d.buckets.map(b => b.no_add_pct), showLine: false, pointStyle: "line", pointRadius: 16, pointBorderWidth: 3, borderColor: UI.accent, backgroundColor: UI.accent, order: 1 },
          { label: "硬顶", type: "line", data: d.buckets.map(b => b.hard_pct), showLine: false, pointStyle: "line", pointRadius: 16, pointBorderWidth: 3, borderColor: UI.neg, backgroundColor: UI.neg, order: 0 },
        ],
      },
      options: chartOpts({ y: { ticks: { callback: v => v + "%" } } }, ctx => `${ctx.dataset.label}: ${(+ctx.raw).toFixed(2)}%`),
    });
  }

  function allocChart(canvas, d) {
    const parts = d.buckets.map(b => ({ l: b.name.startsWith("主题") ? b.name : themeShort(b.id) + " " + b.name, v: b.current_pct, c: b.color }));
    if (d.outside_buckets_current_pct != null) {
      parts.push({ l: "主题外（现金等）", v: d.outside_buckets_current_pct, c: UI.outside });
    }
    return new Chart(canvas, {
      type: "doughnut",
      data: { labels: parts.map(p => p.l), datasets: [{ data: parts.map(p => p.v), backgroundColor: parts.map(p => p.c), borderColor: UI.doughnutBorder, borderWidth: 2 }] },
      options: { maintainAspectRatio: false, cutout: "64%", plugins: { legend: { position: "right", labels: { color: UI.legend, boxWidth: 10, font: { size: 11 } } }, tooltip: { callbacks: { label: c => `${c.label}: ${(+c.raw).toFixed(2)}%` } } } },
    });
  }

  function chartOpts(scales = {}, label) {
    const grid = { color: UI.grid }, ticks = { color: UI.tick, font: { size: 11 } };
    return {
      maintainAspectRatio: false, responsive: true,
      plugins: { legend: { labels: { color: UI.legend, boxWidth: 12, font: { size: 11 } } }, tooltip: label ? { callbacks: { label } } : {} },
      scales: { x: { grid, ticks }, y: Object.assign({ grid, ticks: Object.assign({}, ticks), beginAtZero: true }, scales.y || {}, { ticks: Object.assign({}, ticks, (scales.y || {}).ticks) }) },
    };
  }

  function isThemeLimit(l) {
    const n = String((l && l.name) || "");
    return /主题\s*[ABCD]/.test(n) || n.indexOf("AI 基建合并") >= 0;
  }

  function limitsHTML(d) {
    const rows = (d.limits || []).filter(l => !isThemeLimit(l)).map(l => {
      const u = l.unit === "%" ? "%" : "";
      const f = v => (v == null ? "—" : l.unit === "%" ? (+v).toFixed(2) + "%" : v);
      const dirTxt = l.dir === "max" ? "≤" : "≥";
      const toHard = distToLine(l.current, l.hard, l.dir);
      const toNoAdd = distToLine(l.current, l.no_add, l.dir);
      const st = statusFromCurrent(l.current, l.hard, l.no_add, l.dir);
      const fmtDist = v => {
        if (v == null) return "—";
        return l.unit === "%" ? spct(v, 2) : ((v > 0 ? "+" : "") + v);
      };
      const name = limitDisplayName(l.name);
      return `<tr><td class="l">${esc(name)}</td>
        <td class="num">${f(l.current)}</td>
        <td class="num">${dirTxt} ${l.hard}${u}</td><td class="num">${l.no_add == null ? "—" : l.no_add + u}</td>
        <td class="num">${fmtDist(toHard)}</td>
        <td class="num">${fmtDist(toNoAdd)}</td><td>${stBadge(st)}</td></tr>`;
    }).join("");
    return `<div class="tbl-wrap"><table><thead><tr><th>限额（占统一净值，除注明）</th><th>当前</th><th>硬线</th><th>不再加仓</th><th>距硬线</th><th>距不再加仓</th><th>状态</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function ladderHTML(d) {
    const r = d.returns;
    return `<div class="ladder">${r.ladder.map(l => `<div class="rung ${l.triggered ? "hit" : "ok"}">
      <div class="lv">${l.level_pct}%</div><div>${l.triggered ? stBadge("red", "已触发") : stBadge("green", "未触发")}</div>
      <div class="ac">${esc(l.action)}</div></div>`).join("")}</div>`;
  }

  function perfBanner(d) {
    const p = d.performance || {};
    const lab = isPlaceholder(d) ? "正式账户 · 尚无成交写入" : p.label;
    if (!lab) return "";
    return `<div class="perf-banner"><span class="perf-label">${esc(lab)}</span></div>`;
  }

  function returnsKPIs(d) {
    const r = d.returns;
    const cls = v => (v > 0 ? "pos" : v < 0 ? "neg" : "");
    return `<div class="grid g4">
      <div class="card kpi"><div class="lab">成立以来累计收益 ${modeBadge(d.mode)}</div><div class="val ${cls(r.since_inception_pct)}">${spct(r.since_inception_pct, 2)}</div><div class="foot">起点 ${esc(r.inception)} · 统一本金口径</div></div>
      <div class="card kpi"><div class="lab">当前回撤（相对高水位）</div><div class="val ${cls(r.current_dd_pct)}">${pct(r.current_dd_pct, 2)}</div><div class="foot">人民币统一净值高点 · 日收盘</div></div>
      <div class="card kpi"><div class="lab">最大回撤</div><div class="val ${cls(r.max_dd_pct)}">${pct(r.max_dd_pct, 2)}</div><div class="foot">自起点 · Max DD</div></div>
      <div class="card kpi"><div class="lab">回撤阶梯状态</div><div class="val">${stBadge(r.ladder_state, { green: "● 绿灯", amber: "● 黄灯", red: "● 红灯" }[r.ladder_state])}</div><div class="foot">距首档 −8% 尚余 ${(8 + r.current_dd_pct).toFixed(2)}pp</div></div>
    </div>`;
  }

  function returnsChart(canvas, d) {
    const s = d.returns.series;
    const one = s.length <= 1;
    const flat = isPlaceholder(d) || s.every(x => Math.abs(x.index - 100) < 1e-6);
    return new Chart(canvas, {
      type: "line",
      data: {
        labels: s.map(x => x.date),
        datasets: [
          { label: "相对净值指数（起点=100）", data: s.map(x => x.index), borderColor: UI.accent, backgroundColor: UI.fillAccent, pointRadius: one || flat ? 4 : 2, tension: .25, fill: true, yAxisID: "y" },
          { label: "回撤 %", data: s.map(x => x.dd_pct), borderColor: UI.neg, backgroundColor: UI.fillNeg, pointRadius: one ? 4 : 0, fill: true, yAxisID: "y1" },
        ],
      },
      options: (() => {
        const o = chartOpts({}, c => c.dataset.yAxisID === "y1" ? `回撤: ${(+c.raw).toFixed(2)}%` : `指数: ${(+c.raw).toFixed(2)}`);
        o.scales.y = { position: "left", min: flat ? 95 : undefined, max: flat ? 105 : undefined, grid: { color: UI.grid }, ticks: { color: UI.tick } };
        o.scales.y1 = { position: "right", min: -30, max: 0, grid: { drawOnChartArea: false }, ticks: { color: UI.neg, callback: v => v + "%" } };
        return o;
      })(),
      plugins: [{
        id: "ddlines", afterDraw(ch) {
          const y1 = ch.scales.y1, { left, right } = ch.chartArea, ctx = ch.ctx;
          ctx.save(); ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.font = "10px ui-monospace,monospace";
          d.returns.ladder.forEach(l => { const y = y1.getPixelForValue(l.level_pct); ctx.strokeStyle = "rgba(163,59,53,0.45)"; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); ctx.fillStyle = UI.neg; ctx.fillText(l.level_pct + "%", left + 4, y - 3); });
          ctx.restore();
        },
      }],
    });
  }

  function cumRetChart(canvas, d) {
    const s = d.returns.series;
    const flat = isPlaceholder(d) || s.every(x => Math.abs((x.cum_ret_pct ?? x.index - 100)) < 1e-6);
    return new Chart(canvas, {
      type: "line",
      data: {
        labels: s.map(x => x.date),
        datasets: [
          { label: "累计收益 %", data: s.map(x => x.cum_ret_pct ?? round3(x.index - 100)), borderColor: UI.pos, backgroundColor: UI.fillPos, pointRadius: flat ? 4 : 2, tension: .25, fill: true },
        ],
      },
      options: (() => {
        const o = chartOpts({ y: { ticks: { callback: v => v + "%" } } }, c => `累计收益: ${(+c.raw).toFixed(2)}%`);
        if (flat) { o.scales.y.min = -2; o.scales.y.max = 2; }
        return o;
      })(),
    });
  }

  function round3(x) { return Math.round(x * 1000) / 1000; }

  function weightsTablePct(b) {
    return "";
  }


  function sparklineSVG(values, {w = 120, h = 28, stroke = UI.accent, fill = UI.fillAccent} = {}) {
    const nums = (values || []).map(Number).filter(v => !isNaN(v));
    if (nums.length < 2) return `<svg class="spark" width="${w}" height="${h}" aria-hidden="true"></svg>`;
    const min = Math.min(...nums), max = Math.max(...nums);
    const span = max - min || 1;
    const pad = 2;
    const pts = nums.map((v, i) => {
      const x = pad + i * (w - pad * 2) / (nums.length - 1);
      const y = h - pad - (v - min) / span * (h - pad * 2);
      return [x, y];
    });
    const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${h - pad} L${pts[0][0].toFixed(1)},${h - pad} Z`;
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${area}" fill="${fill}"/><path d="${line}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  function fmtIndex(v, d = 2) {
    return v == null || isNaN(v) ? "—" : (+v).toFixed(d);
  }

  /** Share-safe NAV KPI strip: index / day % / inception % / drawdown — no amounts. */
  function navStripShare(d) {
    const u = d.unified || {}, r = d.returns || {};
    const idx = u.nav_index ?? r.nav_index ?? (r.series && r.series.length ? r.series[r.series.length - 1].index : null);
    const day = u.day_change_pct ?? r.day_change_pct;
    const since = r.since_inception_pct;
    const dd = u.dd_pct ?? r.current_dd_pct;
    const cls = v => (v > 0 ? "pos" : v < 0 ? "neg" : "");
    const spark = sparklineSVG((r.series || []).map(s => s.index), { w: 140, h: 32 });
    const bookBits = (d.books || []).map(b => {
      const vp = b.vs_capital_pct;
      return `<span><i style="background:${b.market === "A股" ? UI.bookA : UI.bookUS}"></i>${esc(bookTitle(b))} 较本金 <b class="num ${cls(vp)}">${spct(vp, 2)}</b></span>`;
    }).join("");
    return `<div class="nav-strip">
      <div class="card kpi nav-hero">
        <div class="lab">净值指数（起点=100）${modeBadge(d.mode)}</div>
        <div class="val big">${fmtIndex(idx)}</div>
        <div class="foot">估值日 ${esc(d.meta.as_of)} · 累计 ${spct(since, 2)}</div>
        <div class="spark-wrap">${spark}</div>
      </div>
      <div class="card kpi"><div class="lab">日涨跌</div><div class="val ${cls(day)}">${day == null ? "—" : spct(day, 2)}</div><div class="foot">相对上一估值日</div></div>
      <div class="card kpi"><div class="lab">成立以来</div><div class="val ${cls(since)}">${spct(since, 2)}</div><div class="foot">起点 ${esc(r.inception || "—")}</div></div>
      <div class="card kpi"><div class="lab">当前回撤</div><div class="val ${cls(dd)}">${pct(dd, 2)}</div><div class="foot">${stBadge(r.ladder_state, "阶梯" + ({ green: "绿灯", amber: "黄灯", red: "红灯" }[r.ladder_state] || ""))}</div></div>
    </div>
    <div class="legend" style="margin-top:10px">${bookBits}</div>`;
  }


  const CHART = {
    book: "#1b1a17",
    bookWidth: 2.6,
    bookDd: "#8f3a36",
    bookDdFill: "rgba(143,58,54,0.10)",
    bookDdWidth: 2.2,
    benchWidth: 1.4,
    benchDash: [5, 3],
  };

  const BENCH_COLORS = {
    portfolio: "#1b1a17",
    BLEND_A_US: "#2a6b55",
    CSI300: "#c0563a",
    CHINEXT: "#5a4e8c",
    STAR50: "#b8892c",
    SPX: "#2c6a9a",
    NDX: "#5d7a3a",
    IXIC: "#8a4d62",
    A_book: "#1b1a17",
    US_book: "#1b1a17",
  };

  function fmtNum(v, d = 2) {
    return v == null || isNaN(v) ? "—" : (+v).toFixed(d);
  }
  function fmtSigned(v, d = 2, suffix = "") {
    if (v == null || isNaN(v)) return "—";
    const s = (+v).toFixed(d) + suffix;
    return (+v > 0 ? "+" : "") + s;
  }
  function sampleBadge(m) {
    if (!m) return "";
    if (m.sample_insufficient || m.sample_note === "样本不足")
      return `<span class="badge amber">样本不足</span>`;
    return `<span class="badge green">样本可年化</span>`;
  }

  function metricsCard(m, title, minAnn) {
    if (!m) return "";
    const need = minAnn || 20;
    const insuff = m.sample_insufficient;
    const cell = (lab, val, foot) => `<div class="card kpi metric-cell"><div class="lab">${lab}</div><div class="val">${val}</div>${foot ? `<div class="foot">${foot}</div>` : ""}</div>`;
    const ann = insuff
      ? cell("年化收益", `<span class="muted">样本不足</span>`, `N=${m.n_returns} 日收益 · 需 ≥${need}`)
      : cell("年化收益", fmtSigned(m.ann_return_pct, 2, "%"), `N=${m.n_returns} · 交易日年化`);
    const vol = insuff
      ? cell("年化波动", `<span class="muted">样本不足</span>`, m.period_vol_pct != null ? `期内日波动 ${fmtNum(m.period_vol_pct, 3)}%` : "")
      : cell("年化波动", pct(m.ann_vol_pct, 2), "Std × √252");
    const sh = insuff
      ? cell("夏普比率", `<span class="muted">样本不足</span>`, esc(m.rf_note || "rf = 0"))
      : cell("夏普比率", fmtNum(m.sharpe, 2), esc(m.rf_note || "rf = 0"));
    const cal = insuff
      ? cell("卡玛比率", `<span class="muted">样本不足</span>`, "年化 / |最大回撤|")
      : cell("卡玛比率", fmtNum(m.calmar, 2), "年化 / |最大回撤|");
    return `<div class="metrics-block">
      <div class="metrics-h"><h3>${esc(title || m.label)}</h3>${sampleBadge(m)}<span class="hint">累计 ${fmtSigned(m.total_return_pct, 2, "%")} · 最大回撤 ${pct(m.max_dd_pct, 2)} · 胜率 ${m.win_rate_pct == null ? "—" : pct(m.win_rate_pct, 0)}</span></div>
      <div class="grid g4">${ann}${vol}${sh}${cal}</div>
    </div>`;
  }

  function relativeTable(b) {
    const rows = (b.relative || []).map(r => {
      const insuff = r.sample_note === "样本不足" || r.tracking_error_ann_pct == null;
      return `<tr>
        <td class="l">${esc(r.benchmark_label)}</td>
        <td class="num">${fmtSigned(r.excess_total_pct, 2, "%")}</td>
        <td class="num">${insuff ? '<span class="muted">样本不足</span>' : pct(r.tracking_error_ann_pct, 2)}</td>
        <td class="num">${r.up_capture == null ? '<span class="muted">样本不足</span>' : fmtNum(r.up_capture, 2)}</td>
        <td class="num">${r.down_capture == null ? '<span class="muted">样本不足</span>' : fmtNum(r.down_capture, 2)}</td>
        <td class="num">${r.n_paired_returns ?? "—"}</td>
      </tr>`;
    }).join("");
    return `<div class="tbl-wrap"><table><thead><tr>
      <th>基准</th><th>超额收益</th><th>跟踪误差（年化）</th><th>上行捕获</th><th>下行捕获</th><th>配对日数</th>
    </tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function benchSectionHTML(d, view) {
    const b = d.benchmarks;
    if (!b || !b.available) {
      return `<section class="sec-bench">${secH("05", "基准对比 / 量化指标", d.mode, "暂无基准数据", "bench")}
        <div class="note">暂无基准数据。</div>
      </section>`;
    }
    const blendLab = b.blend ? b.blend.label_zh : "混合基准";
    return `<section class="sec-bench">${secH("05", "基准对比 / 量化指标", d.mode, "净值指数起点=100 · 相对收益与风险指标", "bench")}
      ${perfBanner(d)}
      <div class="grid g2">
        <div class="card"><h3>组合 vs 基准（净值指数） ${modeBadge(d.mode)}</h3>
          <div class="chart-box"><canvas id="cBench"></canvas></div>
          <div class="mini">统一净值指数 vs ${esc(blendLab)} / 沪深300 / 创业板指 / 科创50 / 标普500 / 纳指100 / 纳指综指。</div>
        </div>
        <div class="card"><h3>超额指数差（组合 − 基准）</h3>
          <div class="chart-box"><canvas id="cExcess"></canvas></div>
          <div class="mini">纵轴为指数点差（两者均从 100 起）。正值表示组合高于该基准。</div>
        </div>
      </div>
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><h3>分户曲线 · A股 vs 沪深300</h3>
          <div class="chart-box sm"><canvas id="cBookA"></canvas></div>
        </div>
        <div class="card"><h3>分户曲线 · 美股 vs 标普500</h3>
          <div class="chart-box sm"><canvas id="cBookUS"></canvas></div>
        </div>
      </div>
      <div class="card" style="margin-top:14px"><h3>相对收益 ${modeBadge(d.mode)}</h3>
        ${relativeTable(b)}
        <div class="mini">超额 = 组合累计 − 基准累计。跟踪误差 / 上下行捕获需足够配对日收益；当前不足时显示「样本不足」。</div>
      </div>
      <div class="card" style="margin-top:14px"><h3>量化指标面板 ${modeBadge(d.mode)}</h3>
        ${metricsCard((b.metrics || {}).portfolio, "统一组合", b.min_points_for_annualization)}
        ${b.blend ? metricsCard((b.metrics || {}).blend, b.blend.label_zh, b.min_points_for_annualization) : ""}
        <div class="grid g2" style="margin-top:10px">
          ${metricsCard((b.metrics || {}).book_A, "A股组合", b.min_points_for_annualization)}
          ${metricsCard((b.metrics || {}).book_US, "美股组合", b.min_points_for_annualization)}
        </div>
      </div>
    </section>`;
  }

  function benchChart(canvas, d) {
    const b = d.benchmarks;
    if (!b || !b.available || !canvas) return null;
    const labels = b.dates || [];
    const ds = [
      { label: "组合", data: b.portfolio_index, borderColor: BENCH_COLORS.portfolio, backgroundColor: UI.fillAccent, pointRadius: 3, tension: .25, fill: false, borderWidth: 2.5 },
    ];
    if (b.blend) ds.push({ label: b.blend.label_zh, data: b.blend.index, borderColor: BENCH_COLORS.BLEND_A_US, pointRadius: 2, tension: .25, fill: false, borderWidth: 2, borderDash: [6, 3] });
    (b.benchmarks || []).forEach(x => {
      ds.push({ label: x.label_zh, data: x.index, borderColor: BENCH_COLORS[x.id] || "#8b97ad", pointRadius: 0, tension: .25, fill: false, borderWidth: 1.5 });
    });
    return new Chart(canvas, {
      type: "line",
      data: { labels, datasets: ds },
      options: (() => {
        const o = chartOpts({}, c => `${c.dataset.label}: ${(+c.raw).toFixed(2)}`);
        o.scales.y.beginAtZero = false;
        return o;
      })(),
    });
  }

  function excessChart(canvas, d) {
    const b = d.benchmarks;
    if (!b || !b.available || !canvas) return null;
    const prefer = ["BLEND_A_US", "CSI300", "SPX"];
    const rels = (b.relative || []).filter(r => prefer.includes(r.benchmark_id));
    const use = rels.length ? rels : (b.relative || []).slice(0, 3);
    const ds = use.map(r => ({
      label: r.benchmark_label,
      data: r.excess_index_pts,
      borderColor: BENCH_COLORS[r.benchmark_id] || "#8b97ad",
      pointRadius: 2, tension: .25, fill: false, borderWidth: 1.8,
    }));
    return new Chart(canvas, {
      type: "line",
      data: { labels: b.dates || [], datasets: ds },
      options: (() => {
        const o = chartOpts({ y: { ticks: { callback: v => (v > 0 ? "+" : "") + v } } }, c => `${c.dataset.label}: ${fmtSigned(c.raw, 2)} pt`);
        o.scales.y.beginAtZero = false;
        return o;
      })(),
    });
  }

  function bookBenchChart(canvas, d, bookId) {
    const b = d.benchmarks;
    if (!b || !b.available || !canvas) return null;
    const pb = (b.per_book || []).find(x => x.book === bookId);
    if (!pb) return null;
    return new Chart(canvas, {
      type: "line",
      data: {
        labels: b.dates || [],
        datasets: [
          { label: pb.label_zh, data: pb.index, borderColor: bookId === "A" ? BENCH_COLORS.A_book : BENCH_COLORS.US_book, pointRadius: 3, tension: .25, fill: false, borderWidth: 2 },
          { label: pb.benchmark_label, data: pb.benchmark_index, borderColor: BENCH_COLORS[pb.benchmark_id] || "#8b97ad", pointRadius: 0, tension: .25, fill: false, borderWidth: 1.5, borderDash: [4, 3] },
        ],
      },
      options: (() => {
        const o = chartOpts({}, c => `${c.dataset.label}: ${(+c.raw).toFixed(2)}`);
        o.scales.y.beginAtZero = false;
        return o;
      })(),
    });
  }

  function mountBenchCharts(d) {
    window.AMX_BENCH_MIN = (d.benchmarks && d.benchmarks.min_points_for_annualization) || 20;
    benchChart(document.getElementById("cBench"), d);
    excessChart(document.getElementById("cExcess"), d);
    bookBenchChart(document.getElementById("cBookA"), d, "A");
    bookBenchChart(document.getElementById("cBookUS"), d, "US");
  }


  // 信用联动 STOP 闸（2026-10-26）：private 显示读数 / 阈值 / 日期；share 只显示灯与 STOP/允许
  function creditGateHTML(d, mode) {
    const input = d.credit_gate;
    const g = input && typeof input === "object" && !Array.isArray(input) ? {...input} : {};
    g.name = g.name || "信用联动 STOP 闸";
    g.monitors = Array.isArray(g.monitors) ? g.monitors : [];
    g.baskets = Array.isArray(g.baskets) ? g.baskets : [];
    if (!g.monitors.length) g.state = "数据未就绪";
    const privateView = mode === "private";
    const lc = s => ({ "正常": "green", "预警": "amber", "触发": "red", "数据缺": "grey" }[s] || "amber");
    const miss = m => (m.status === "数据缺" || m.reading_status === "数据缺" || m.reading_missing);
    const light = s => `<span class="badge ${lc(s)}">● ${esc(s)}</span>`;
    const notReady = `<span class="badge grey" style="border:1px solid #ff5d6c">${esc(privateView ? g.private_badge || "信用闸数据未就绪" : "信用闸数据未就绪")}</span>`;
    const requiredIds = ["HY", "CCC", "CRWV2031", "ORNN_H100", "ORNN_B200"];
    const hasGaps = (privateView && g.not_ready?.length) ||
      g.monitors.some(m => requiredIds.includes(m.id) && (miss(m) || (privateView && m.not_ready))) ||
      requiredIds.some(id => !g.monitors.some(m => m.id === id));
    const st = g.state === "STOP" ? `<span class="badge red">STOP · 只停加、不减仓</span>` : g.state === "允许" && !hasGaps ? `<span class="badge green">信用闸未触发 · 允许（快护栏 / FOMC 等其他开仓闸照旧适用）</span>` : notReady;
    const secondary = g.state === "STOP" && hasGaps ? (privateView && g.not_ready?.length ? `<div class="mini">另有数据未就绪：${g.not_ready.map(m => esc(m.id)).join("；")}</div>` : notReady) : "";
    const basketNames = g.baskets.length ? `<span class="gate-basket">${g.baskets.map(esc).join(" / ")}：</span>` : "";
    const baskets = basketNames + st + secondary;
    let rows;
    if (mode === "private") {
      rows = `<table class="tbl gate-tbl"><thead><tr><th>监测项</th><th>状态</th><th>当前值（日期）</th><th>历史分位</th><th>预警</th><th>触发</th><th>备注</th></tr></thead><tbody>${
        g.monitors.map(m => `<tr><td>${esc(m.name)}</td><td>${light(m.status)}</td><td>${miss(m) || m.current == null || m.current === "" ? '<span class="badge grey">数据缺</span>' : esc(m.current) + "（" + esc(m.current_date || "") + "）"}</td><td>${esc(m.pctile || "—")}</td><td>${esc(m.warn || "—")}</td><td>${esc(m.trigger || "—")}</td><td class="mini">${esc(m.note || "")}<br>${esc(m.source || "")}</td></tr>`).join("")}</tbody></table>
        <div class="mini">规则（${esc(g.rule_source || "")}）：${esc(g.rule)}。放闸：${esc(g.release)}。${g.release_note ? "注：" + esc(g.release_note) + "。" : ""}${esc(g.private_rule || "信用闸数据未就绪")}。读数依据：${esc(g.reading_source || "")}。状态依据：${esc(g.status_source || "")}。${esc(g.confirmed || "")}。依据：${esc(g.source || "")}</div>
        ${(g.gaps || []).length ? `<div class="mini">待补：${g.gaps.map(esc).join("；")}</div>` : ""}
        ${g.not_ready?.length ? `<div class="mini">未就绪：${g.not_ready.map(m => esc(m.id)).join("；")}</div>` : ""}`;
    } else {
      rows = `<div class="gate-lights">${g.monitors.map(m => `<div class="gate-light">${light(m.status)} ${esc(String(m.name||"").replace(/[（(][^）)]*[）)]/g, "").trim())}${m.current_date ? ' <span class="mini">读数日 ' + esc(m.current_date) + '</span>' : ""}${miss(m) && m.status !== "数据缺" ? ' <span class="badge grey">数据未就绪</span>' : ""}</div>`).join("")}</div>
        <div class="mini">${g.rule ? esc(g.rule) + "。" : ""}任一必需项数据缺或过旧时，信用闸显示数据未就绪。</div>`;
    }
    return `<div class="card" style="margin-top:14px"><h3>${esc(g.name)} · 状态日 ${esc(g.status_as_of || "")}</h3><div class="gate-state">${baskets}</div>${rows}</div>`;
  }

  function addCalendarDays(iso, days) {
    const t = new Date(iso + "T00:00:00Z");
    t.setUTCDate(t.getUTCDate() + days);
    return t.toISOString().slice(0, 10);
  }

  function idxOnOrBefore(dates, target) {
    if (!dates || !dates.length || !target) return null;
    for (let i = dates.length - 1; i >= 0; i--) {
      if (dates[i] <= target) return i;
    }
    return null;
  }

  function periodReturn(vals, dates, startTarget, endTarget) {
    if (!vals || !dates) return null;
    const i0 = idxOnOrBefore(dates, startTarget);
    const i1 = idxOnOrBefore(dates, endTarget);
    if (i0 == null || i1 == null || vals[i0] == null || vals[i1] == null || !isFinite(vals[i0]) || vals[i0] === 0) return null;
    return (vals[i1] / vals[i0] - 1) * 100;
  }

  function runningDrawdown(vals) {
    if (!vals || !vals.length) return [];
    let peak = vals[0];
    return vals.map(v => {
      if (v == null || !isFinite(v)) return null;
      if (v > peak) peak = v;
      return peak ? (v / peak - 1) * 100 : null;
    });
  }

  function currentDrawdown(vals) {
    const s = runningDrawdown(vals);
    return s.length ? s[s.length - 1] : null;
  }

  function benchSeriesMap(b) {
    const dates = b.dates || (b.comparison || []).map(r => r.date);
    const fromComp = (key) => (b.comparison || []).length ? (b.comparison || []).map(r => r[key]) : null;
    const findB = id => ((b.benchmarks || []).find(x => x.id === id) || {}).index;
    const findBook = id => ((b.per_book || []).find(x => x.book === id) || {}).index;
    return {
      dates,
      port: fromComp("portfolio") || b.portfolio_index,
      blend: fromComp("BLEND_A_US") || (b.blend && b.blend.index),
      A: fromComp("A_book") || findBook("A"),
      US: fromComp("US_book") || findBook("US"),
      CSI300: fromComp("CSI300") || findB("CSI300"),
      CHINEXT: fromComp("CHINEXT") || findB("CHINEXT"),
      STAR50: fromComp("STAR50") || findB("STAR50"),
      SPX: fromComp("SPX") || findB("SPX"),
      NDX: fromComp("NDX") || findB("NDX"),
      IXIC: fromComp("IXIC") || findB("IXIC"),
    };
  }

  function factWindows(dates, asOf) {
    const end = asOf || (dates && dates[dates.length - 1]);
    if (!dates || !dates.length || !end) return [];
    const prev = dates.length >= 2 ? dates[dates.length - 2] : null;
    const w7 = addCalendarDays(end, -7);
    const w30 = addCalendarDays(end, -30);
    const start = dates[0];
    const anchor = target => {
      const i = idxOnOrBefore(dates, target);
      return i == null ? null : dates[i];
    };
    return [
      { id: "day", label: "日", sub: "A股 12/04（参考暂定）· 美股 12/03", target: prev, end, exact: true },
      { id: "d7", label: "近7个自然日", sub: "自 " + (anchor(w7) || w7), target: w7, end },
      { id: "d30", label: "近30个自然日", sub: "自 " + (anchor(w30) || w30), target: w30, end },
      { id: "si", label: "成立以来", sub: "自 " + start, target: start, end },
    ].filter(w => w.target);
  }

  function fmtRet(v) {
    if (v == null || isNaN(v)) return "—";
    return `<span class="num ${v > 0 ? "pos" : v < 0 ? "neg" : ""}">${spct(v, 2)}</span>`;
  }

  function factsheetPerfHTML(d) {
    const b = d.benchmarks;
    if (!b || !b.available) {
      return `<div class="note">暂无基准数据。</div>`;
    }
    const s = benchSeriesMap(b);
    const asOf = b.as_of || d.meta.as_of;
    const wins = factWindows(s.dates, asOf);
    const ret = (vals, w) => periodReturn(vals, s.dates, w.target, w.end);
    const groups = [
      {
        title: "统一",
        rows: [
          { name: "统一组合", vals: s.port, kind: "book" },
          { name: "混合基准（本金加权）", vals: s.blend, kind: "bench", benchId: "BLEND_A_US" },
          { name: "超额", kind: "excess", a: s.port, bench: s.blend, benchId: "BLEND_A_US" },
        ],
      },
      {
        title: "A股组合",
        rows: [
          { name: "A股组合", vals: s.A, kind: "book" },
          { name: "沪深300", vals: s.CSI300, kind: "bench", benchId: "CSI300" },
          { name: "超额 vs 沪深300", kind: "excess", a: s.A, bench: s.CSI300, benchId: "CSI300" },
          { name: "创业板指（对照）", vals: s.CHINEXT, kind: "bench", optional: true, benchId: "CHINEXT" },
          { name: "超额 vs 创业板指", kind: "excess", a: s.A, bench: s.CHINEXT, optional: true, benchId: "CHINEXT" },
          { name: "科创50（对照）", vals: s.STAR50, kind: "bench", optional: true, benchId: "STAR50" },
          { name: "超额 vs 科创50", kind: "excess", a: s.A, bench: s.STAR50, optional: true, benchId: "STAR50" },
        ],
      },
      {
        title: "美股组合",
        rows: [
          { name: "美股组合", vals: s.US, kind: "book" },
          { name: "标普500", vals: s.SPX, kind: "bench", benchId: "SPX" },
          { name: "超额 vs 标普500", kind: "excess", a: s.US, bench: s.SPX, benchId: "SPX" },
          { name: "纳指100（对照）", vals: s.NDX, kind: "bench", optional: true, benchId: "NDX" },
          { name: "超额 vs 纳指100", kind: "excess", a: s.US, bench: s.NDX, optional: true, benchId: "NDX" },
          { name: "纳指综指（对照）", vals: s.IXIC, kind: "bench", optional: true, benchId: "IXIC" },
          { name: "超额 vs 纳指综指", kind: "excess", a: s.US, bench: s.IXIC, optional: true, benchId: "IXIC" },
        ],
      },
    ];
    const head = `<tr><th class="l">区间收益（未年化）</th>${wins.map(w => `<th>${esc(w.label)}<div class="th-sub">${esc(w.sub)}</div></th>`).join("")}</tr>`;
    const on = benchOn();
    const body = groups.map(g => {
      const shown = g.rows.filter(r => !r.benchId || on[r.benchId]);
      if (!shown.length) return "";
      const grp = `<tr class="grp"><td class="l" colspan="${wins.length + 1}">${esc(g.title)}</td></tr>`;
      const rows = shown.map(r => {
        const cells = wins.map(w => {
          const v = r.kind === "excess" ? (() => {
            const x = ret(r.a, w), y = ret(r.bench, w);
            return (x == null || y == null) ? null : x - y;
          })() : ret(r.vals, w);
          return `<td>${fmtRet(v)}</td>`;
        }).join("");
        return `<tr class="${r.kind}${r.optional ? " optional" : ""}"><td class="l">${esc(r.name)}</td>${cells}</tr>`;
      }).join("");
      return grp + rows;
    }).join("");

    const mets = b.metrics || {};
    const minAnn = b.min_points_for_annualization || 20;
    const statLine = (m, label) => {
      if (!m) return "";
      const ddNow = label === "统一组合" ? (d.unified && d.unified.dd_pct) : currentDrawdown((label === "混合基准（本金加权）" ? s.blend : label === "A股组合" ? s.A : label === "美股组合" ? s.US : null));
      const maxdd = m.max_dd_pct;
      const bits = [
        `累计 ${fmtRet(m.total_return_pct)}`,
        `最大回撤 ${fmtRet(maxdd)}`,
        ddNow != null ? `当前回撤 ${fmtRet(ddNow)}` : "",
      ];
      if (!m.sample_insufficient && m.n_returns >= minAnn) {
        bits.push(`年化波动 ${pct(m.ann_vol_pct, 2)}`);
        bits.push(`夏普 ${m.sharpe == null || isNaN(m.sharpe) ? "—" : fmtNum(m.sharpe, 2)}`);
      }
      return `<div class="statline"><span class="stat-lab">${esc(label)}</span><span class="stat-bits">${bits.filter(Boolean).join(" · ")}</span></div>`;
    };
    const nRet = (mets.portfolio && mets.portfolio.n_returns) || (s.dates.length ? s.dates.length - 1 : 0);
    const canAnn = nRet >= minAnn;
    const stats = `<div class="statblock">
      <div class="stat-h">成立以来 ${esc(s.dates[0] || "")}–${esc(asOf)} · ${nRet} 个日收益${canAnn ? " · 年化按 252 日，rf = 0" : " · 样本不足，不展示年化"}</div>
      ${statLine(mets.portfolio, "统一组合")}
      ${on.BLEND_A_US ? statLine(mets.blend, "混合基准（本金加权）") : ""}
      ${statLine(mets.book_A, "A股组合")}
      ${statLine(mets.book_US, "美股组合")}
    </div>`;

    const blendNote = (b.blend && b.blend.note_zh) ? `<div class="mini">${esc(b.blend.note_zh)}</div>` : "";
    const dayNote = `<div class="mini">「日」列：A股按 12/04 收盘（参考暂定），美股按 12/03 美东收盘。标普500、纳指100、纳指综指 的「日」为 0.00%，因其序列在 12/03 与 12/04 取值相同。美股组合「日」+0.22% 来自 12/03 美东收盘净值写在 12/04 估值日这一行。</div>`;
    const lastFinite = a => {
      if (!a || !a.length) return null;
      for (let i = a.length - 1; i >= 0; i--) if (a[i] != null && isFinite(a[i])) return +a[i];
      return null;
    };
    const seriesMaxDd = a => {
      let m = 0;
      runningDrawdown(a).forEach(v => { if (v != null && v < m) m = v; });
      return m;
    };
    const portEnd = lastFinite(s.port);
    const blendEnd = lastFinite(s.blend);
    const portDd = seriesMaxDd(s.port);
    const blendDd = seriesMaxDd(s.blend);
    const portEndDd = lastFinite(runningDrawdown(s.port));
    const blendEndDd = lastFinite(runningDrawdown(s.blend));
    const showBlend = !!on.BLEND_A_US;
    const aSel = benchSelectedLabels(on, ["CSI300", "CHINEXT", "STAR50"]);
    const usSel = benchSelectedLabels(on, ["SPX", "NDX", "IXIC"]);
    const uniSel = showBlend ? "混合基准（本金加权）" : "未选对照";
    const blendEndsCum = showBlend && blendEnd != null ? `<div class="chart-end" style="color:${BENCH_COLORS.BLEND_A_US}">混合基准 ${blendEnd.toFixed(2)}</div>` : "";
    const blendEndsDd = showBlend && blendEndDd != null ? `<div class="chart-end" style="color:${BENCH_COLORS.BLEND_A_US}">混合基准 ${spct(blendEndDd, 2)}</div>` : "";
    const uniCap = showBlend
      ? `指数起点 = 100（${esc(s.dates[0] || "")}）。回撤为各序列相对自身高点。统一组合期末 ${portEnd == null ? "—" : portEnd.toFixed(2)}，最大回撤 ${spct(portDd, 2)}；混合基准期末 ${blendEnd == null ? "—" : blendEnd.toFixed(2)}，最大回撤 ${spct(blendDd, 2)}。图例可点选对照，与上表同一选择。`
      : `指数起点 = 100（${esc(s.dates[0] || "")}）。回撤为各序列相对自身高点。统一组合期末 ${portEnd == null ? "—" : portEnd.toFixed(2)}，最大回撤 ${spct(portDd, 2)}。图例可点选对照，与上表同一选择。`;
    const aCap = `起点 = 100。对照：${aSel || "未选"}。图例可点选，与上表同一选择。均不入混合基准。`;
    const usCap = `起点 = 100。对照：${usSel || "未选"}。图例可点选，与上表同一选择。均不入混合基准。`;
    return `<div class="fact-perf">
      <div class="sec-h tight"><span class="idx"></span><h2>业绩对比</h2><span class="hint">对照可勾选 · 图例可点选 · 超额 = 组合 − 基准 · 未年化</span></div>
      ${benchToggleHTML()}
      <div class="tbl-wrap"><table class="perf"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      ${dayNote}
      ${blendNote}
      ${stats}
      <div class="fact-figure">
        <h3>净值指数与回撤 <span class="sel">${esc(uniSel)}</span></h3>
        <div class="chart-box" style="height:240px"><canvas id="cFactCum"></canvas>
          <div class="chart-ends">
            ${portEnd != null ? `<div class="chart-end" style="color:${CHART.book}">统一组合 ${portEnd.toFixed(2)}</div>` : ""}
            ${blendEndsCum}
          </div>
        </div>
        <div class="chart-box dd" style="height:140px"><canvas id="cFactDd"></canvas>
          <div class="chart-ends">
            ${portEndDd != null ? `<div class="chart-end" style="color:${CHART.bookDd}">统一组合 ${spct(portEndDd, 2)}</div>` : ""}
            ${blendEndsDd}
          </div>
        </div>
        <div class="mini">${uniCap}</div>
      </div>
      <div class="fact-figure market">
        <h3>A股组合与基准 <span class="sel">${esc(aSel || "未选对照")}</span></h3>
        <div class="chart-box" style="height:220px"><canvas id="cFactA"></canvas></div>
        <div class="mini">${esc(aCap)}</div>
      </div>
      <div class="fact-figure market">
        <h3>美股组合与基准 <span class="sel">${esc(usSel || "未选对照")}</span></h3>
        <div class="chart-box" style="height:220px"><canvas id="cFactUS"></canvas></div>
        <div class="mini">${esc(usCap)}</div>
      </div>
    </div>`;
  }

  function thinTimeAxis(o, dates, rightPad) {
    const n = (dates && dates.length) || 0;
    const keep = {};
    if (n) {
      keep[0] = 1;
      keep[n - 1] = 1;
      const inner = 4;
      for (let k = 1; k <= inner; k++) keep[Math.round(k * (n - 1) / (inner + 1))] = 1;
    }
    o.animation = false;
    o.clip = false;
    o.scales.x.ticks = Object.assign({}, o.scales.x.ticks, {
      autoSkip: false,
      maxRotation: 0,
      minRotation: 0,
      callback(val, i) {
        return keep[i] ? this.getLabelForValue(val) : "";
      },
    });
    o.layout = Object.assign({}, o.layout, { padding: { right: rightPad || 64, top: 18, left: 0 } });
    return o;
  }

  function endLabelPlugin(kind) {
    return {
      id: "amxEndLabels-" + kind,
      afterDraw(chart) {
        const ctx = chart.ctx;
        const area = chart.chartArea;
        if (!ctx || !area) return;
        const dpr = chart.currentDevicePixelRatio || 1;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const ends = [];
        chart.data.datasets.forEach((ds, di) => {
          const meta = chart.getDatasetMeta(di);
          if (meta.hidden) return;
          const pts = (meta.data || []).filter(p => p && p.parsed && p.parsed.y != null && isFinite(p.parsed.y));
          if (!pts.length) return;
          const last = pts[pts.length - 1];
          const pos = (typeof last.getCenterPoint === "function") ? last.getCenterPoint() : { x: last.x, y: last.y };
          if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) return;
          ends.push({ ds, pts, pos, y: pos.y, text: kind === "dd" ? spct(last.parsed.y, 2) : Number(last.parsed.y).toFixed(2) });
          if (kind === "dd") {
            let trough = pts[0];
            pts.forEach(p => { if (p.parsed.y < trough.parsed.y) trough = p; });
            const tp = (trough && typeof trough.getCenterPoint === "function") ? trough.getCenterPoint() : (trough ? { x: trough.x, y: trough.y } : null);
            if (trough && tp && isFinite(tp.x) && trough.parsed.y < -0.5) {
              ctx.fillStyle = ds.borderColor || UI.ink || "#1b1a17";
              ctx.font = '11px ui-sans-serif, system-ui, "PingFang SC", "Noto Sans CJK SC", sans-serif';
              ctx.textAlign = "center";
              ctx.textBaseline = "bottom";
              ctx.fillText("最大回撤 " + spct(trough.parsed.y, 2), tp.x, tp.y - 4);
            }
          }
        });
        ends.sort((a, b) => a.y - b.y);
        for (let i = 1; i < ends.length; i++) {
          if (ends[i].y - ends[i - 1].y < 12) ends[i].y = ends[i - 1].y + 12;
        }
        ends.forEach(e => {
          ctx.fillStyle = e.ds.borderColor || UI.ink || "#1b1a17";
          ctx.font = '11px ui-sans-serif, system-ui, "PingFang SC", "Noto Sans CJK SC", sans-serif';
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(e.text, Math.min(e.pos.x + 8, area.right + 4), e.y);
        });
        ctx.restore();
      },
    };
  }

  function wireBenchLegend(o, d) {
    o.plugins = o.plugins || {};
    o.plugins.legend = Object.assign({}, o.plugins.legend, {
      onClick(evt, item, legend) {
        const ds = legend.chart.data.datasets[item.datasetIndex];
        if (!ds || !ds.benchId) return;
        setBenchOn(ds.benchId, !benchOn()[ds.benchId]);
        refreshFactsheet(d);
      },
      onHover(evt, item) {
        const canvas = evt && evt.native && evt.native.target;
        if (canvas && canvas.style) canvas.style.cursor = item ? "pointer" : "default";
      },
      onLeave(evt) {
        const canvas = evt && evt.native && evt.native.target;
        if (canvas && canvas.style) canvas.style.cursor = "default";
      },
    });
    o.plugins.legend.labels = Object.assign({}, o.plugins.legend.labels, {
      boxWidth: 10,
      font: { size: 10 },
    });
    return o;
  }

  function mountFactsheetCharts(d) {
    const b = d.benchmarks;
    if (!b || !b.available) return;
    const s = benchSeriesMap(b);
    const on = benchOn();
    const seriesLine = (opts) => {
      const data = opts.data;
      if (!data || !data.some(v => v != null)) return null;
      if (opts.benchId && !on[opts.benchId]) return null;
      const isBook = !opts.benchId;
      return {
        label: opts.label,
        data,
        borderColor: opts.color,
        backgroundColor: opts.fill ? opts.fillColor : "transparent",
        pointRadius: 0,
        borderWidth: opts.borderWidth || (isBook ? CHART.bookWidth : CHART.benchWidth),
        borderDash: isBook ? [] : (opts.dash || CHART.benchDash),
        tension: .15,
        fill: !!opts.fill,
        benchId: opts.benchId || null,
      };
    };
    const cum = document.getElementById("cFactCum");
    const dd = document.getElementById("cFactDd");
    if (cum && window.Chart) {
      const ds = [
        seriesLine({ label: "统一组合", data: s.port, color: CHART.book }),
        seriesLine({ label: "混合基准（本金加权）", data: s.blend, color: BENCH_COLORS.BLEND_A_US, benchId: "BLEND_A_US" }),
      ].filter(Boolean);
      new Chart(cum, {
        type: "line",
        data: { labels: s.dates, datasets: ds },
        options: (() => {
          const o = thinTimeAxis(chartOpts({}, c => `${c.dataset.label}: ${(+c.raw).toFixed(2)}`), s.dates);
          o.scales.y.beginAtZero = false;
          return wireBenchLegend(o, d);
        })(),
        plugins: [endLabelPlugin("idx")],
      });
    }
    if (dd && window.Chart) {
      const ds = [
        seriesLine({ label: "统一组合回撤", data: runningDrawdown(s.port), color: CHART.bookDd, fill: true, fillColor: CHART.bookDdFill, borderWidth: CHART.bookDdWidth }),
        seriesLine({ label: "混合基准回撤", data: runningDrawdown(s.blend), color: BENCH_COLORS.BLEND_A_US, benchId: "BLEND_A_US" }),
      ].filter(Boolean);
      new Chart(dd, {
        type: "line",
        data: { labels: s.dates, datasets: ds },
        options: (() => {
          const o = thinTimeAxis(chartOpts({ y: { max: 0, ticks: { callback: v => v + "%" } } }, c => `${c.dataset.label}: ${(+c.raw).toFixed(2)}%`), s.dates, 72);
          o.scales.y.beginAtZero = false;
          o.scales.y.max = 0;
          return wireBenchLegend(o, d);
        })(),
        plugins: [endLabelPlugin("dd")],
      });
    }
    const mountMarket = (id, kind, datasets) => {
      const el = document.getElementById(id);
      if (!el || !window.Chart || !datasets.length) return;
      new Chart(el, {
        type: "line",
        data: { labels: s.dates, datasets },
        options: (() => {
          const o = thinTimeAxis(chartOpts({}, c => `${c.dataset.label}: ${(+c.raw).toFixed(2)}`), s.dates, 64);
          o.scales.y.beginAtZero = false;
          return wireBenchLegend(o, d);
        })(),
        plugins: [endLabelPlugin(kind)],
      });
    };
    mountMarket("cFactA", "idxA", [
      seriesLine({ label: "A股组合", data: s.A, color: CHART.book }),
      seriesLine({ label: "沪深300", data: s.CSI300, color: BENCH_COLORS.CSI300, benchId: "CSI300" }),
      seriesLine({ label: "创业板指", data: s.CHINEXT, color: BENCH_COLORS.CHINEXT, benchId: "CHINEXT" }),
      seriesLine({ label: "科创50", data: s.STAR50, color: BENCH_COLORS.STAR50, benchId: "STAR50" }),
    ].filter(Boolean));
    mountMarket("cFactUS", "idxUS", [
      seriesLine({ label: "美股组合", data: s.US, color: CHART.book }),
      seriesLine({ label: "标普500", data: s.SPX, color: BENCH_COLORS.SPX, benchId: "SPX" }),
      seriesLine({ label: "纳指100", data: s.NDX, color: BENCH_COLORS.NDX, benchId: "NDX" }),
      seriesLine({ label: "纳指综指", data: s.IXIC, color: BENCH_COLORS.IXIC, benchId: "IXIC" }),
    ].filter(Boolean));
  }

  function destroyFactCharts() {
    ["cFactCum", "cFactDd", "cFactA", "cFactUS"].forEach(id => {
      const el = document.getElementById(id);
      if (!el || !window.Chart) return;
      const ch = Chart.getChart(el);
      if (ch) ch.destroy();
    });
  }
  function refreshFactsheet(d) {
    const y = window.scrollY;
    initFactsheet(d);
    window.scrollTo(0, y);
  }

  function initFactsheet(d) {
    const host = document.getElementById("amx-factsheet");
    if (!host) return;
    destroyFactCharts();
    host.innerHTML = factsheetPerfHTML(d);
    mountFactsheetCharts(d);
    host.querySelectorAll("input[data-bench]").forEach(inp => {
      inp.addEventListener("change", () => {
        setBenchOn(inp.getAttribute("data-bench"), inp.checked);
        refreshFactsheet(d);
      });
    });
  }

  window.AMX = { $, esc, pct, spct, modeBadge, stBadge, banners, header, secH, bucketsHTML, bucketChart, allocChart, limitsHTML, ladderHTML, creditGateHTML, returnsKPIs, returnsChart, cumRetChart, perfBanner, weightsTablePct, sparklineSVG, fmtIndex, navStripShare, benchSectionHTML, mountBenchCharts, metricsCard, relativeTable, BENCH_COLORS, BUCKET_COLORS, themeShort, isPlaceholder, firstSentence, shortFxLine, shortNoteBadge, factsheetPerfHTML, mountFactsheetCharts, initFactsheet, bookTitle, isThemeLimit };
})();
