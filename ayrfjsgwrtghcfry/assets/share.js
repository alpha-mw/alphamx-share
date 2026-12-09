/* AlphaMx dashboard v2 renderer — reads window.ALPHAMX_DASH from data/share.js */
(function () {
  const d = window.ALPHAMX_DASH;
  const app = document.getElementById("app");
  if (!d) { app.innerHTML = '<p style="padding:20px">缺少 data/share.js</p>'; return; }

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, dec) => n == null ? "—" : Number(n).toLocaleString("zh-CN", { minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec });
  const pct = (n, dec) => n == null ? "—" : fmt(n, dec == null ? 2 : dec) + "%";
  const spct = n => n == null ? "—" : (n > 0 ? "+" : "") + fmt(n, 2) + "%";
  const cls = n => n == null || n === 0 ? "" : (n > 0 ? "pos" : "neg");
  const money = (n, sym) => n == null ? "—" : sym + fmt(n, 2);

  const u = d.unified, nav = d.nav;

  /* NAV mini chart (inline SVG) */
  function navChart(series) {
    if (!series || series.length < 2) return "";
    const w = 720, h = 160, pad = 8;
    const vals = series.map(p => p.index);
    let min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 1) { max += 0.5; min -= 0.5; }
    const X = i => pad + (w - 2 * pad) * i / (series.length - 1);
    const Y = v => h - pad - (h - 2 * pad) * (v - min) / (max - min);
    const pts = series.map((p, i) => X(i).toFixed(1) + "," + Y(p.index).toFixed(1)).join(" ");
    const last = series[series.length - 1];
    return '<svg class="navchart" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-label="净值走势">'
      + '<line x1="' + pad + '" y1="' + Y(100).toFixed(1) + '" x2="' + (w - pad) + '" y2="' + Y(100).toFixed(1) + '" class="base"/>'
      + '<polyline points="' + pts + '" class="line"/>'
      + '<circle cx="' + X(series.length - 1) + '" cy="' + Y(last.index).toFixed(1) + '" r="3.5" class="dot"/></svg>'
      + '<div class="navchart-cap"><span>' + esc(series[0].date) + " · 100.00</span><span>" + esc(last.date) + " · " + fmt(last.index) + "</span></div>";
  }

  function holdingsTable(book) {
    const rows = book.holdings.map(h => {
      const note = h.note ? '<div class="h-note">' + esc(h.note) + "</div>" : "";
      return "<tr>"
        + '<td class="h-name"><span class="h-code">' + esc(h.code) + '</span> ' + esc(h.name)
        + (h.accounts ? '<div class="h-acct">' + esc(h.accounts) + "账户</div>" : "") + note + "</td>"
        + '<td class="num">' + fmt(h.shares, 0) + "</td>"
        + '<td class="num">' + (h.cost == null ? "—" : esc(h.price_ccy || "") + fmt(h.cost)) + "</td>"
        + '<td class="num">' + esc(h.price_ccy || "") + fmt(h.price) + "</td>"
        + '<td class="num">' + money(h.mv, book.ccy_symbol) + "</td>"
        + '<td class="num">' + pct(h.weight_book_pct) + '<div class="h-sub">统一 ' + pct(h.weight_unified_pct) + "</div></td>"
        + '<td class="num ' + cls(h.pnl_pct) + '">' + (h.pnl_pct == null ? "—" : spct(h.pnl_pct)) + "</td>"
        + "</tr>";
    }).join("");
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>'
      + "<th>代码 / 名称</th><th>股数</th><th>成本</th><th>现价</th><th>市值</th><th>权重</th><th>浮盈亏</th>"
      + "</tr></thead><tbody>" + rows + "</tbody></table></div>"
      + '<p class="tbl-note">现价为 ' + esc(book.price_date) + " 收盘价 · " + esc(book.cash_note || "") + "</p>";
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
    + '<div class="item"><span class="lab">总资产</span><span class="val">' + money(b.total, b.ccy_symbol) + "</span></div>"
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
    + '<div class="item"><span class="lab">组合总资产</span><span class="val">¥' + fmt(u.total_cny, 0) + "</span></div>"
    + '<div class="item"><span class="lab">权益 / 现金</span><span class="val">' + pct(u.equity_pct, 1) + " / " + pct(u.cash_pct, 1) + "</span></div>"
    + '<div class="item"><span class="lab">A股 / 美股</span><span class="val">' + pct(u.a_share_pct, 1) + " / " + pct(u.us_share_pct, 1) + "</span></div>"
    + "</div>" + navChart(nav.series) + "</div></section>"

    + '<section class="sec"><h2>主题分布 <span class="sec-sub">按统一口径权重</span></h2>' + themeRows + "</section>"

    + bookSections

    + '<footer class="ft"><div class="ft-title">口径与来源</div><p>' + esc(d.methodology) + "</p>"
    + '<p class="ft-disc">' + esc(d.meta.disclaimer) + " · 本页为组合层展示，不含账户信息。</p></footer>";
})();
