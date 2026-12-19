/* AlphaMx dashboard v4 renderer — reads window.ALPHAMX_DASH from data/share.js.
   Public page: NAV index + percentages only (whitelist data). No absolute values. */
(function () {
  const d = window.ALPHAMX_DASH;
  const app = document.getElementById("app");
  if (!d) { app.innerHTML = '<p style="padding:20px">缺少 data/share.js</p>'; return; }

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, dec) => n == null ? "—" : Number(n).toLocaleString("zh-CN", { minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec });
  const pct = n => n == null ? "—" : fmt(n, 2) + "%";
  const spct = n => n == null ? "—" : (n > 0 ? "+" : "") + fmt(n, 2) + "%";
  const cls = n => n == null || n === 0 ? "" : (n > 0 ? "pos" : "neg");

  const u = d.unified, nav = d.nav;
  const benches = d.benchmarks || [];
  const BENCH_COLORS = { csi300: "#4a6fa5", csi500: "#7a5c9e", chinext: "#b06a8a", spx: "#3f8f8a", ndx: "#c07a3a" };
  const selected = {};
  benches.forEach(b => { selected[b.id] = !!b.default_on; });

  /* ---------- NAV chart: pixel-measured SVG (no viewBox stretching), y-axis anchored on 100 ---------- */
  function drawChart() {
    const box = document.getElementById("chartBox");
    if (!box) return;
    const W = box.clientWidth;
    if (!W) return;
    const H = W < 560 ? 196 : 264;
    const active = benches.filter(b => selected[b.id]);
    const allSeries = [{ id: "__nav", series: nav.series }].concat(active.map(b => ({ id: b.id, series: b.series })));
    const dateSet = {};
    allSeries.forEach(s => s.series.forEach(p => { dateSet[p.date] = true; }));
    const dates = Object.keys(dateSet).sort();
    if (dates.length < 2) { box.innerHTML = ""; return; }
    let dev = 0;
    allSeries.forEach(s => s.series.forEach(p => { dev = Math.max(dev, Math.abs(p.index - 100)); }));
    if (dev < 1) dev = 1;
    const half = dev * 1.5, lo = 100 - half, hi = 100 + half;
    const padL = 38, padR = 54, padT = 14, padB = 22;
    const xi = dt => dates.indexOf(dt);
    const X = i => padL + (W - padL - padR) * i / (dates.length - 1);
    const Y = v => padT + (H - padT - padB) * (hi - v) / (hi - lo);
    let svg = '<svg class="navchart" width="' + W + '" height="' + H + '" role="img" aria-label="净值与基准走势图">';
    [100 - half, 100 - half / 2, 100, 100 + half / 2, 100 + half].forEach(t => {
      const y = Y(t).toFixed(1);
      const isBase = Math.abs(t - 100) < 1e-9;
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" class="' + (isBase ? "grid-base" : "grid") + '"/>'
        + '<text x="' + (padL - 6) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end" class="ax">' + fmt(t, 1) + "</text>";
    });
    svg += '<text x="' + (W - padR + 6) + '" y="' + (Y(100) + 4).toFixed(1) + '" class="ax ax-base">100</text>';
    active.forEach(b => {
      const pts = b.series.map(p => X(xi(p.date)).toFixed(1) + "," + Y(p.index).toFixed(1)).join(" ");
      svg += '<polyline points="' + pts + '" fill="none" stroke="' + (BENCH_COLORS[b.id] || "#888") + '" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.9"/>';
    });
    const npts = nav.series.map(p => X(xi(p.date)).toFixed(1) + "," + Y(p.index).toFixed(1)).join(" ");
    const last = nav.series[nav.series.length - 1];
    const lx = X(xi(last.date)), ly = Y(last.index);
    svg += '<polyline points="' + npts + '" class="line"/>'
      + '<circle cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="3.5" class="dot"/>'
      + '<text x="' + (lx - 2).toFixed(1) + '" y="' + (ly - 10).toFixed(1) + '" text-anchor="end" class="cur">' + fmt(last.index) + "</text>";
    const mid = dates[Math.floor((dates.length - 1) / 2)];
    const dlab = dt => dt.slice(5);
    svg += '<text x="' + padL + '" y="' + (H - 6) + '" class="ax">' + dlab(dates[0]) + "</text>"
      + '<text x="' + X(xi(mid)).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="ax">' + dlab(mid) + "</text>"
      + '<text x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end" class="ax">' + dlab(dates[dates.length - 1]) + "</text>";
    svg += "</svg>";
    let legend = '<span class="lg"><i class="sw sw-nav"></i>本组合 ' + fmt(last.index) + "</span>";
    active.forEach(b => {
      const bl = b.series[b.series.length - 1];
      legend += '<span class="lg"><i class="sw" style="border-top:2px dashed ' + (BENCH_COLORS[b.id] || "#888") + '"></i>' + esc(b.name) + " " + fmt(bl.index) + "</span>";
    });
    box.innerHTML = svg + '<div class="navchart-cap"><span>' + esc(dates[0]) + " · 100.00 起算</span><span class=\"lg-row\">" + legend + "</span></div>";
  }

  function benchControls() {
    if (!benches.length) return "";
    const chip = b => '<button type="button" class="bchip' + (selected[b.id] ? " on" : "") + '" data-bid="' + esc(b.id) + '" aria-pressed="' + (selected[b.id] ? "true" : "false") + '"><i class="cdot" style="background:' + (BENCH_COLORS[b.id] || "#888") + '"></i>' + esc(b.name) + "</button>";
    const ga = benches.filter(b => b.group === "a"), gu = benches.filter(b => b.group === "us");
    return '<div class="bench-ctl"><span class="bench-lab">对比基准</span>'
      + ga.map(chip).join("") + gu.map(chip).join("")
      + '<button type="button" class="bchip reset" id="benchReset">恢复默认</button></div>'
      + '<p class="bench-hint">默认显示 A 股、美股各一条宽基，其余可点选叠加；基准与组合同以 ' + esc(nav.base_date) + " = 100 起算。</p>";
  }

  /* ---------- Quant metrics: honest-sample rule, >= 20 daily returns before any number ---------- */
  const RF_ANNUAL = 0.015, TRADING_DAYS = 252, MIN_RETURNS = 20;
  function computeMetrics() {
    const s = nav.series, rets = [];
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
  function metricsHTML() {
    const m = computeMetrics();
    if (!m) return "";
    const navLast = nav.series[nav.series.length - 1].index;
    let excess = "";
    benches.filter(b => selected[b.id]).forEach(b => {
      const bl = b.series[b.series.length - 1];
      const ex = navLast - bl.index;
      excess += '<div class="item"><span class="lab">超额 vs ' + esc(b.name) + '</span><span class="val ' + cls(ex) + '">' + (ex > 0 ? "+" : "") + fmt(ex) + " pp</span></div>";
    });
    return '<section class="sec"><h2>量化指标 <span class="sec-sub">基于净值日收益率</span></h2><div class="kpis">'
      + '<div class="item"><span class="lab">夏普比率</span><span class="val">' + (m.sharpe == null ? "—" : fmt(m.sharpe)) + "</span></div>"
      + '<div class="item"><span class="lab">年化波动率</span><span class="val">' + pct(m.vol) + "</span></div>"
      + '<div class="item"><span class="lab">最大回撤（起算以来）</span><span class="val neg">' + fmt(m.maxdd) + "%</span></div>"
      + excess + "</div>"
      + '<p class="note-line">基于 ' + m.n + ' 个日收益率计算；无风险利率年化 1.50%，年化按 252 个交易日。短样本，仅供观察。</p></section>';
  }
  function metricsProgressLine() {
    const nPts = nav.series.length, nRet = nPts - 1;
    return '<p class="metrics-line">量化指标积累中：当前 ' + nPts + " 个净值点 / " + nRet + " 个日收益率，满 " + MIN_RETURNS + " 个日收益率后展示夏普比率、年化波动率、最大回撤与超额收益。样本不足时不硬算，避免误导。</p>";
  }

  /* ---------- Holdings: single portfolio weight + day change + pnl ---------- */
  function holdingsList(book) {
    const rows = book.holdings.map(h =>
      '<div class="hrow"><div class="hmain"><div class="hname">' + esc(h.name) + '</div><div class="hcode">' + esc(h.code) + "</div>"
      + (h.note ? '<div class="h-note">' + esc(h.note) + "</div>" : "") + "</div>"
      + '<div class="hnums">'
      + '<div class="hnum"><span class="mlab">组合权重</span><span class="num">' + pct(h.weight_unified_pct) + "</span></div>"
      + '<div class="hnum"><span class="mlab">当日涨跌</span><span class="num ' + cls(h.day_change_pct) + '">' + spct(h.day_change_pct) + "</span></div>"
      + '<div class="hnum"><span class="mlab">浮盈亏</span><span class="num ' + cls(h.pnl_pct) + '">' + (h.pnl_pct == null ? "—" : spct(h.pnl_pct)) + "</span></div>"
      + "</div></div>"
    ).join("");
    return '<div class="hlist"><div class="hrow hhead"><div class="hmain">代码 / 名称</div><div class="hnums">'
      + '<div class="hnum">组合权重</div><div class="hnum">当日涨跌</div><div class="hnum">浮盈亏</div></div></div>'
      + rows + "</div>"
      + '<p class="tbl-note">浮盈亏 =（现价 − 持仓成本）/ 持仓成本，成本为账本记录价；负成本持仓不列示。数据截至 ' + esc(book.price_date) + " 收盘。</p>";
  }

  const dd = d.day_decomp;
  const decompHTML = dd ? '<p class="decomp">当日构成：A股 <span class="' + cls(dd.a_change_pct) + '">' + spct(dd.a_change_pct) + "</span> × " + fmt(dd.a_weight_pct) + "% ≈ <span class=\"" + cls(dd.a_contrib_pp) + '">' + spct(dd.a_contrib_pp).replace("%", "") + "pp</span>"
    + " ＋ 美股 <span class=\"" + cls(dd.us_change_pct) + '">' + spct(dd.us_change_pct) + "</span> × " + fmt(dd.us_weight_pct) + "% ≈ <span class=\"" + cls(dd.us_contrib_pp) + '">' + spct(dd.us_contrib_pp).replace("%", "") + "pp</span>"
    + " ＝ <span class=\"" + cls(dd.total_pct) + '">' + spct(dd.total_pct) + '</span></p><p class="decomp-note">' + esc(dd.note) + "</p>" : "";

  const themeRows = d.themes.map(t =>
    '<div class="theme-row"><div class="theme-top"><span class="theme-name">' + esc(t.name) + '</span><span class="theme-w num">' + pct(t.weight_pct) + '</span></div>'
    + '<div class="bar"><div class="bar-fill' + (t.name === "现金" ? " bar-cash" : "") + '" style="width:' + Math.min(100, Math.max(0, t.weight_pct)) + '%"></div></div>'
    + '<div class="theme-members">' + esc(t.members) + "</div></div>"
  ).join("");

  const c = d.concentration;
  const structHTML =
    '<div class="theme-row"><div class="theme-top"><span class="theme-name">证券仓位</span><span class="theme-w num">' + pct(u.equity_pct) + '</span></div>'
    + '<div class="bar"><div class="bar-fill" style="width:' + Math.min(100, u.equity_pct) + '%"></div></div></div>'
    + '<div class="theme-row"><div class="theme-top"><span class="theme-name">现金</span><span class="theme-w num">' + pct(u.cash_pct) + '</span></div>'
    + '<div class="bar"><div class="bar-fill bar-cash" style="width:' + Math.min(100, u.cash_pct) + '%"></div></div></div>'
    + '<div class="theme-row"><div class="theme-top"><span class="theme-name">A股（含港股通）</span><span class="theme-w num">' + pct(u.a_share_pct) + '</span></div>'
    + '<div class="bar"><div class="bar-fill" style="width:' + Math.min(100, u.a_share_pct) + '%"></div></div></div>'
    + '<div class="theme-row"><div class="theme-top"><span class="theme-name">美股</span><span class="theme-w num">' + pct(u.us_share_pct) + '</span></div>'
    + '<div class="bar"><div class="bar-fill" style="width:' + Math.min(100, u.us_share_pct) + '%"></div></div></div>'
    + (c ? '<div class="conc"><div class="conc-title">集中度摘要</div>'
      + '<div class="conc-row"><span>最大单一持仓</span><span class="num">' + pct(c.top1_pct) + "</span></div>"
      + '<div class="conc-row"><span>前三持仓合计</span><span class="num">' + pct(c.top3_pct) + "</span></div>"
      + '<div class="conc-row"><span>前五持仓合计</span><span class="num">' + pct(c.top5_pct) + "</span></div>"
      + '<div class="conc-row"><span>最大主题</span><span class="num">' + pct(c.max_theme_pct) + "</span></div>"
      + '<div class="conc-row"><span>现金占比</span><span class="num">' + pct(c.cash_pct) + "</span></div></div>" : "");

  const bookSections = d.books.map(b =>
    '<section class="sec"><h2>' + esc(b.name) + ' <span class="sec-sub">占组合 ' + pct(b.share_pct) + "</span></h2>"
    + '<div class="kpis">'
    + '<div class="item"><span class="lab">当日涨跌</span><span class="val ' + cls(b.day_change_pct) + '">' + spct(b.day_change_pct) + "</span></div>"
    + '<div class="item"><span class="lab">证券 / 现金</span><span class="val num">' + pct(b.equity_pct) + " / " + pct(b.cash_pct) + "</span></div>"
    + "</div>"
    + holdingsList(b)
    + "</section>"
  ).join("");

  const methodHTML = (d.methodology_sections || []).map(s =>
    '<details class="msec"><summary>' + esc(s.title) + "</summary><p>" + esc(s.body).replace(/\n/g, "<br>") + "</p></details>"
  ).join("");

  const m = computeMetrics();
  app.innerHTML =
    '<header class="hd"><div class="hd-title">' + esc(d.meta.title) + "</div>"
    + '<div class="hd-meta">截至 ' + esc(d.meta.as_of) + " 收盘 · " + esc(d.meta.disclaimer)
    + '<br>行情截至：' + esc(d.meta.as_of) + " · 持仓及现金：按最近已核验账本 · 净值起算：" + esc(d.meta.inception) + "</div>"
    + '<div class="hd-note">' + esc(d.meta.note)
    + (d.meta.note_detail ? '<details class="hd-det"><summary>历史口径说明</summary><p>' + esc(d.meta.note_detail) + "</p></details>" : "")
    + "</div></header>"

    + '<section class="sec"><h2>组合总览</h2>'
    + '<div class="hero"><div class="hero-lab">净值指数（' + esc(nav.base_date) + " = 100）</div>"
    + '<div class="hero-val num">' + fmt(nav.series[nav.series.length - 1].index) + "</div>"
    + '<div class="kpis kpis-main">'
    + '<div class="item"><span class="lab">当日涨跌</span><span class="val ' + cls(nav.day_change_pct) + '">' + spct(nav.day_change_pct) + "</span></div>"
    + '<div class="item"><span class="lab">起算以来</span><span class="val ' + cls(nav.since_inception_pct) + '">' + spct(nav.since_inception_pct) + "</span></div>"
    + "</div>"
    + benchControls()
    + '<div id="chartBox"></div>'
    + decompHTML
    + '<div class="kpis">'
    + '<div class="item"><span class="lab">证券仓位 / 现金</span><span class="val num sm">' + pct(u.equity_pct) + " / " + pct(u.cash_pct) + "</span></div>"
    + '<div class="item"><span class="lab">A股 / 美股</span><span class="val num sm">' + pct(u.a_share_pct) + " / " + pct(u.us_share_pct) + "</span></div>"
    + "</div>"
    + (m ? "" : metricsProgressLine())
    + "</div></section>"

    + (m ? '<div id="metricsSlot">' + metricsHTML() + "</div>" : "")

    + '<div class="grid2">'
    + '<section class="sec"><h2>主题分布 <span class="sec-sub">按组合权重</span></h2>' + themeRows
    + (d.themes_note ? '<p class="tbl-note">' + esc(d.themes_note) + "</p>" : "") + "</section>"
    + '<section class="sec"><h2>组合结构 <span class="sec-sub">占组合比例</span></h2>' + structHTML + "</section>"
    + "</div>"

    + '<p class="note-line stand">持仓浮盈亏以各证券的持仓成本为基准，与组合自 ' + esc(d.meta.inception) + " 起算的区间收益不可直接比较。</p>"

    + bookSections

    + '<footer class="ft"><p class="ft-disc-line">' + esc(d.disclosure || "") + "</p>"
    + '<div class="ft-title">口径与方法</div>' + methodHTML
    + '<p class="ft-disc">' + esc(d.meta.disclaimer) + "。</p></footer>";

  function bindChips() {
    Array.prototype.forEach.call(document.querySelectorAll(".bchip[data-bid]"), function (chip) {
      chip.addEventListener("click", function () {
        const id = chip.getAttribute("data-bid");
        selected[id] = !selected[id];
        chip.classList.toggle("on", selected[id]);
        chip.setAttribute("aria-pressed", selected[id] ? "true" : "false");
        drawChart();
        const slot = document.getElementById("metricsSlot");
        if (slot) slot.innerHTML = metricsHTML();
      });
    });
    const reset = document.getElementById("benchReset");
    if (reset) reset.addEventListener("click", function () {
      benches.forEach(b => { selected[b.id] = !!b.default_on; });
      Array.prototype.forEach.call(document.querySelectorAll(".bchip[data-bid]"), function (chip) {
        const on = !!selected[chip.getAttribute("data-bid")];
        chip.classList.toggle("on", on);
        chip.setAttribute("aria-pressed", on ? "true" : "false");
      });
      drawChart();
      const slot = document.getElementById("metricsSlot");
      if (slot) slot.innerHTML = metricsHTML();
    });
  }
  bindChips();
  drawChart();
  let rzT = null;
  window.addEventListener("resize", function () { clearTimeout(rzT); rzT = setTimeout(drawChart, 150); });
})();

