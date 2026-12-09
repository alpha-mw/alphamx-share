/* AlphaMx dashboard v3 renderer — reads window.ALPHAMX_DASH from data/share.js. Public page: NAV index + percentages only, no absolute values. */
(function () {
  const d = window.ALPHAMX_DASH;
  const app = document.getElementById("app");
  if (!d) { app.innerHTML = '<p style="padding:20px">缺少 data/share.js</p>'; return; }

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, dec) => n == null ? "—" : Number(n).toLocaleString("zh-CN", { minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec });
  const pct = (n, dec) => n == null ? "—" : fmt(n, dec == null ? 2 : dec) + "%";
  const spct = n => n == null ? "—" : (n > 0 ? "+" : "") + fmt(n, 2) + "%";
  const cls = n => n == null || n === 0 ? "" : (n > 0 ? "pos" : "neg");

  const u = d.unified, nav = d.nav;
  const benches = d.benchmarks || [];
  const BENCH_COLORS = { csi300: "#2563eb", csi500: "#7c3aed", chinext: "#db2777", spx: "#0e7490", ndx: "#b45309" };
  const selected = {};
  benches.forEach(b => { selected[b.id] = !!b.default_on; });

  /* NAV chart with optional benchmark overlays (all indexed, base = 100) */
  function drawChart() {
    const box = document.getElementById("chartBox");
    if (!box) return;
    const active = benches.filter(b => selected[b.id]);
    const allSeries = [{ id: "__nav", series: nav.series }].concat(active.map(b => ({ id: b.id, series: b.series })));
    const dateSet = {};
    allSeries.forEach(s => s.series.forEach(p => { dateSet[p.date] = true; }));
    const dates = Object.keys(dateSet).sort();
    if (dates.length < 2) { box.innerHTML = ""; return; }
    const w = 720, h = 180, pad = 8;
    let vals = [];
    allSeries.forEach(s => s.series.forEach(p => vals.push(p.index)));
    let min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 1) { max += 0.5; min -= 0.5; }
    const xi = dt => dates.indexOf(dt);
    const X = i => pad + (w - 2 * pad) * i / (dates.length - 1);
    const Y = v => h - pad - (h - 2 * pad) * (v - min) / (max - min);
    let svg = '<svg class="navchart" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-label="净值与基准走势">'
      + '<line x1="' + pad + '" y1="' + Y(100).toFixed(1) + '" x2="' + (w - pad) + '" y2="' + Y(100).toFixed(1) + '" class="base"/>';
    active.forEach(b => {
      const pts = b.series.map(p => X(xi(p.date)).toFixed(1) + "," + Y(p.index).toFixed(1)).join(" ");
      svg += '<polyline points="' + pts + '" fill="none" stroke="' + (BENCH_COLORS[b.id] || "#888") + '" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.85"/>';
    });
    const npts = nav.series.map(p => X(xi(p.date)).toFixed(1) + "," + Y(p.index).toFixed(1)).join(" ");
    const last = nav.series[nav.series.length - 1];
    svg += '<polyline points="' + npts + '" class="line"/>'
      + '<circle cx="' + X(xi(last.date)) + '" cy="' + Y(last.index).toFixed(1) + '" r="3.5" class="dot"/></svg>';
    let legend = '<span><i style="display:inline-block;width:14px;border-top:3px solid #8a6d2f;vertical-align:middle;margin-right:4px"></i>本组合 ' + fmt(last.index) + "</span>";
    active.forEach(b => {
      const bl = b.series[b.series.length - 1];
      legend += ' <span style="margin-left:12px"><i style="display:inline-block;width:14px;border-top:2px dashed ' + (BENCH_COLORS[b.id] || "#888") + ';vertical-align:middle;margin-right:4px"></i>' + esc(b.name) + " " + fmt(bl.index) + "</span>";
    });
    box.innerHTML = svg
      + '<div class="navchart-cap"><span>' + esc(dates[0]) + " · 100.00 起算</span><span>" + legend + "</span></div>";
  }

  function benchControls() {
    if (!benches.length) return "";
    const cb = (b, groupLabel) => '<label style="margin-right:14px;white-space:nowrap"><input type="checkbox" class="bench-cb" data-bid="' + esc(b.id) + '"' + (b.default_on ? " checked" : "") + "> " + esc(b.name) + "</label>";
    const ga = benches.filter(b => b.group === "a"), gu = benches.filter(b => b.group === "us");
    return '<div class="bench-ctl" style="margin:10px 0 2px;font-size:13px;color:#55534b">'
      + '<span style="margin-right:6px">基准叠加（' + esc(nav.base_date) + " = 100）：</span>"
      + (ga.length ? '<span style="margin-right:4px">A股</span>' + ga.map(b => cb(b)).join("") : "")
      + (gu.length ? '<span style="margin:0 4px 0 8px">美股</span>' + gu.map(b => cb(b)).join("") : "")
      + "</div>";
  }

  /* Quant metrics from NAV daily returns. Honest-sample rule: need >= 20 daily returns (21 NAV points) before any number is shown. */
  const RF_ANNUAL = 0.015, TRADING_DAYS = 252, MIN_RETURNS = 20;
  function computeMetrics() {
    const s = nav.series;
    const rets = [];
    for (let i = 1; i < s.length; i++) rets.push(s[i].index / s[i - 1].index - 1);
    if (rets.length < MIN_RETURNS) return null;
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (rets.length - 1));
    const vol = sd * Math.sqrt(TRADING_DAYS) * 100;
    const sharpe = sd > 0 ? (mean - RF_ANNUAL / TRADING_DAYS) / sd * Math.sqrt(TRADING_DAYS) : null;
    let peak = s[0].index, maxdd = 0;
    s.forEach(p => { if (p.index > peak) peak = p.index; const dd = (p.index / peak - 1) * 100; if (dd < maxdd) maxdd = dd; });
    return { sharpe: sharpe, vol: vol, maxdd: maxdd, n: rets.length };
  }

  function drawMetrics() {
    const box = document.getElementById("metricsBox");
    if (!box) return;
    const m = computeMetrics();
    const nRet = nav.series.length - 1;
    if (!m) {
      box.innerHTML = '<p class="margin-note" style="margin:6px 0">数据积累中：净值序列自 ' + esc(nav.base_date) + " 起算，目前已积累 " + nRet + " 个交易日；满 20 个交易日后开始展示夏普比率、年化波动率、最大回撤与相对基准超额收益。样本不足时不硬算，避免误导。</p>";
      return;
    }
    const navLast = nav.series[nav.series.length - 1].index;
    let excess = "";
    benches.filter(b => selected[b.id]).forEach(b => {
      const bl = b.series[b.series.length - 1];
      const ex = navLast - bl.index;
      excess += '<div class="item"><span class="lab">超额 vs ' + esc(b.name) + '</span><span class="val ' + cls(ex) + '">' + (ex > 0 ? "+" : "") + fmt(ex) + " 点</span></div>";
    });
    box.innerHTML = '<div class="kpis">'
      + '<div class="item"><span class="lab">夏普比率</span><span class="val">' + (m.sharpe == null ? "—" : fmt(m.sharpe)) + "</span></div>"
      + '<div class="item"><span class="lab">年化波动率</span><span class="val">' + pct(m.vol) + "</span></div>"
      + '<div class="item"><span class="lab">最大回撤</span><span class="val neg">' + fmt(m.maxdd) + "%</span></div>"
      + excess
      + "</div>"
      + '<p class="margin-note" style="margin:6px 0">基于 ' + m.n + ' 个日收益率计算；无风险利率年化 1.50%，年化按 252 个交易日。样本仍短，数值仅供参考。</p>';
  }

  function holdingsTable(book) {
    const rows = book.holdings.map(h => {
      const note = h.note ? '<div class="h-note">' + esc(h.note) + "</div>" : "";
      return "<tr>"
        + '<td class="h-name"><span class="h-code">' + esc(h.code) + '</span> ' + esc(h.name)
        + (h.accounts ? '<div class="h-acct">' + esc(h.accounts) + "账户</div>" : "") + note + "</td>"
        + '<td class="num">' + pct(h.weight_book_pct) + '<div class="h-sub">统一 ' + pct(h.weight_unified_pct) + "</div></td>"
        + '<td class="num ' + cls(h.pnl_pct) + '">' + (h.pnl_pct == null ? "—" : spct(h.pnl_pct)) + "</td>"
        + "</tr>";
    }).join("");
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>'
      + "<th>代码 / 名称</th><th>权重</th><th>浮盈亏</th>"
      + "</tr></thead><tbody>" + rows + "</tbody></table></div>"
      + '<p class="tbl-note">数据截至 ' + esc(book.price_date) + " 收盘 · " + esc(book.cash_note || "") + "</p>";
  }

  function marginBlock(m) {
    if (!m) return "";
    const chips = m.defense_lines_pct.map((L, i) => {
      const dist = (m.guarantee_ratio_pct - L).toFixed(2);
      return '<span class="chip' + (i === 0 ? " chip-first" : "") + '">防线 ' + L + '%<span class="chip-dist">缓冲 ' + dist + "pp</span></span>";
    }).join("");
    return '<div class="margin-box"><div class="margin-head"><span class="margin-title">' + esc(m.account) + " · 风险</span>"
      + '<span class="asof">账本快照 ' + esc(m.as_of) + "</span></div>"
      + '<div class="margin-kpis">'
      + '<div class="item"><span class="lab">担保比例</span><span class="val warn">' + pct(m.guarantee_ratio_pct) + "</span></div>"
      + '<div class="item"><span class="lab">仓位</span><span class="val">' + pct(m.position_pct, 1) + "</span></div>"
      + "</div>"
      + '<div class="chips">' + chips + "</div>"
      + '<p class="margin-note">' + esc(m.note) + "</p></div>";
  }

  const themeRows = d.themes.map(t =>
    '<div class="theme-row"><div class="theme-top"><span class="theme-name">' + esc(t.name) + '</span><span class="theme-w">' + pct(t.weight_pct) + '</span></div>'
    + '<div class="bar"><div class="bar-fill" style="width:' + Math.min(100, t.weight_pct * 2.2) + '%"></div></div>'
    + '<div class="theme-members">' + esc(t.members) + "</div></div>"
  ).join("");

  const bookSections = d.books.map(b =>
    '<section class="sec"><h2>' + esc(b.name) + ' <span class="sec-sub">' + esc(b.broker) + "</span></h2>"
    + '<div class="kpis">'
    + '<div class="item"><span class="lab">当日涨跌</span><span class="val ' + cls(b.day_change_pct) + '">' + spct(b.day_change_pct) + "</span></div>"
    + '<div class="item"><span class="lab">权益 / 现金</span><span class="val">' + pct(b.equity_pct, 1) + " / " + pct(b.cash_pct, 1) + "</span></div>"
    + "</div>"
    + holdingsTable(b)
    + marginBlock(b.margin)
    + "</section>"
  ).join("");

  app.innerHTML =
    '<header class="hd"><div class="hd-title">' + esc(d.meta.title) + "</div>"
    + '<div class="hd-meta">截至 ' + esc(d.meta.as_of) + " 收盘 · " + esc(d.meta.disclaimer) + "</div>"
    + '<div class="hd-note">' + esc(d.meta.note) + "</div></header>"

    + '<section class="sec"><h2>组合总览</h2>'
    + '<div class="hero"><div class="hero-lab">净值指数（' + esc(nav.base_date) + " = 100）</div>"
    + '<div class="hero-val">' + fmt(nav.series[nav.series.length - 1].index) + "</div>"
    + '<div class="kpis">'
    + '<div class="item"><span class="lab">当日涨跌</span><span class="val ' + cls(nav.day_change_pct) + '">' + spct(nav.day_change_pct) + "</span></div>"
    + '<div class="item"><span class="lab">起算以来</span><span class="val ' + cls(nav.since_inception_pct) + '">' + spct(nav.since_inception_pct) + "</span></div>"
    + '<div class="item"><span class="lab">权益 / 现金</span><span class="val">' + pct(u.equity_pct, 1) + " / " + pct(u.cash_pct, 1) + "</span></div>"
    + '<div class="item"><span class="lab">A股 / 美股</span><span class="val">' + pct(u.a_share_pct, 1) + " / " + pct(u.us_share_pct, 1) + "</span></div>"
    + "</div>" + benchControls() + '<div id="chartBox"></div></div></section>'

    + '<section class="sec"><h2>量化指标 <span class="sec-sub">基于净值日收益率</span></h2><div id="metricsBox"></div></section>'

    + '<section class="sec"><h2>主题分布 <span class="sec-sub">按统一口径权重</span></h2>' + themeRows + "</section>"

    + bookSections

    + '<footer class="ft"><div class="ft-title">口径与来源</div><p>' + esc(d.methodology) + "</p>"
    + '<p class="ft-disc">' + esc(d.meta.disclaimer) + " · 本页为组合层展示，不含账户信息。</p></footer>";

  drawChart();
  drawMetrics();
  Array.prototype.forEach.call(document.querySelectorAll(".bench-cb"), function (c) {
    c.addEventListener("change", function () {
      selected[c.getAttribute("data-bid")] = c.checked;
      drawChart();
      drawMetrics();
    });
  });
})();
