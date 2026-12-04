/* SHARE view — percentages only. Data: data/share.js (window.ALPHAMX_SHARE). No amounts / prices / fills / ledger. */
(function () {
  const d = window.ALPHAMX_SHARE, A = window.AMX;
  if (!d) { document.body.innerHTML = '<p style="padding:20px">缺少 data/share.js</p>'; return; }
  const { esc, pct, modeBadge } = A, u = d.unified;
  const fxConstraint = d.fx_constraint ? (A.firstSentence || (() => ""))(d.fx_constraint) : "";
  const qualifier = (d.performance && d.performance.label) ? `<div class="qualifier">${esc(d.performance.label)}</div>` : "";

  const hero = `<section class="sec-nav">${A.secH("01", "净值与业绩", d.mode, "", "nav")}
    <div class="fact-hero">
      <div class="eyebrow">净值指数（起点=100） ${modeBadge(d.mode)}</div>
      <div class="nav-amount">${A.fmtIndex(u.nav_index ?? (d.returns && d.returns.nav_index))} <span class="pending-tag">参考待核</span></div>
      <div class="fact-kpis">
        <div class="item"><span class="lab">日涨跌</span><span class="val ${u.day_change_pct > 0 ? "pos" : u.day_change_pct < 0 ? "neg" : ""}">${u.day_change_pct == null ? "—" : A.spct(u.day_change_pct, 2)}</span></div>
        <div class="item"><span class="lab">成立以来</span><span class="val ${d.returns.since_inception_pct > 0 ? "pos" : d.returns.since_inception_pct < 0 ? "neg" : ""}">${A.spct(d.returns.since_inception_pct, 2)}</span><div class="mini" style="margin:2px 0 0">按净值指数起点 · ${esc(d.returns.inception)}</div></div>
        <div class="item"><span class="lab">当前回撤</span><span class="val ${u.dd_pct > 0 ? "pos" : u.dd_pct < 0 ? "neg" : ""}">${pct(u.dd_pct, 2)}</span></div>
        <div class="item"><span class="lab">成立以来最大回撤</span><span class="val ${d.returns.max_dd_pct > 0 ? "pos" : d.returns.max_dd_pct < 0 ? "neg" : ""}">${pct(d.returns.max_dd_pct, 2)}</span></div>
        <div class="item"><span class="lab">较本金</span><span class="val ${u.vs_capital_pct > 0 ? "pos" : u.vs_capital_pct < 0 ? "neg" : ""}">${A.spct(u.vs_capital_pct, 2)}</span><div class="mini" style="margin:2px 0 0">按投入本金</div></div>
      </div>
      <div class="denom-note">成立以来按净值指数起点，较本金按投入本金，分母不同。</div>
      <div class="fact-books">
        ${d.books.map(b => {
          const vp = b.vs_capital_pct;
          const cls = vp > 0 ? "pos" : vp < 0 ? "neg" : "";
          const sub = b.subtitle ? ` · ${esc(b.subtitle)}` : "";
          const aTag = b.market === "A股" ? ` <span class="pending-tag quiet">参考暂定</span>` : "";
          return `<div>
            <div class="book-name">${esc(A.bookTitle(b))} ${modeBadge(b.mode)}${aTag}</div>
            <div class="book-meta">较本金 <span class="${cls}">${A.spct(vp, 2)}</span>${sub}</div>
          </div>`;
        }).join("")}
      </div>
      <div class="alloc-strip">
        <div><span class="alloc-lab">统一穿透</span> 权益 ${pct(u.equity_pct, 1)} / 现金 ${pct(u.cash_pct, 1)}<span class="alloc-hint">权益硬顶 88% · 现金底每户 ≥2%</span></div>
        ${d.books.map(b => `<div><span class="alloc-lab">${esc(A.bookTitle(b))}</span> 权益 ${pct(b.equity_pct, 1)} / 现金 ${pct(b.cash_pct, 1)}${b.cash_equivalents_pct > 0 ? `（现金等价 ${pct(b.cash_equivalents_pct, 1)}）` : ""} · 占统一 ${pct(b.share_of_unified_pct, 1)}</div>`).join("")}
      </div>
      ${fxConstraint ? `<div class="note">${esc(fxConstraint)}</div>` : ""}
      ${qualifier}
    </div>
    <div id="amx-factsheet"></div>
  </section>`;

  const holdPct = b => {
    const sp = v => (v == null ? "—" : A.spct(v, 2));
    const cl = v => (v > 0 ? "pos" : v < 0 ? "neg" : "");
    const body = (b.groups || []).map(g => {
      const rows = (g.rows || []).map(r => `<tr><td>${esc(r.code)} ${esc(r.name)}${/02513/.test(r.code) ? ` <span class="badge grey">结算比率按前一日结算暂估，待公布后校正</span>` : ""}${r.pnl_basis ? ` <span class="badge grey">${esc(r.pnl_basis)}</span>` : ""}</td><td class="num">${pct(r.w_book, 2)}</td><td class="num">${pct(r.w_unified, 2)}</td><td class="num ${cl(r.upl_pct)}">${sp(r.upl_pct)}</td></tr>`).join("");
      return `<tr class="grp"><td colspan="4"><b>${esc(g.label)}</b>${g.id !== "demand_cash" && !(g.rows || []).length ? ' <span class="muted">（无）</span>' : ""}</td></tr>${rows}
        <tr class="total"><td>${esc(g.label)}${g.id === "demand_cash" ? "" : " 小计"}</td><td class="num">${pct(g.w_book, 2)}</td><td class="num">${pct(g.w_unified, 2)}</td><td class="num ${cl(g.upl_pct)}">${sp(g.upl_pct)}</td></tr>`;
    }).join("");
    const p = b.pnl || {};
    return `<h4 style="margin:12px 0 6px;font-size:13px;font-weight:650;letter-spacing:.04em">当前仓位</h4><div class="tbl-wrap"><table class="holdings"><thead><tr><th>代码 · 名称</th><th>占本户</th><th>占统一</th><th>盈亏%</th></tr></thead><tbody>${body}</tbody></table></div>
      <div class="mini">个股 + ETF 浮动盈亏 <b class="num ${cl(p.unrealized_pct)}">${sp(p.unrealized_pct)}</b> · 含分红 / 费用 / 现金等价合计 <b class="num ${cl(p.total_pct_of_cost)}">${sp(p.total_pct_of_cost)}</b>（相对个股 + ETF 成本）</div>`;
  };

  const books = `<section class="sec-markets">${A.secH("02", "分户持仓", d.mode, "仅权重与盈亏百分比", "markets")}
    <div class="books-stack">${d.books.map(b => {
      const sub = b.subtitle ? ` · ${esc(b.subtitle)}` : "";
      const vp = b.vs_capital_pct;
      const cls = vp > 0 ? "pos" : vp < 0 ? "neg" : "";
      return `<div class="card market-card"><h3><span class="market-pill">${esc(A.bookTitle(b))}</span> ${modeBadge(b.mode)} <span class="sub">占统一 ${pct(b.share_of_unified_pct)}${sub} · 现金底 ≥${b.cash_floor_pct}%</span></h3>
        <div class="mini">较本金 <b class="num ${cls}">${A.spct(vp, 2)}</b> · 当前权益 ${pct(b.equity_pct, 1)} / 现金 ${pct(b.cash_pct, 1)}${b.cash_equivalents_pct > 0 ? `（其中现金等价 ${pct(b.cash_equivalents_pct, 1)}）` : ""}</div>
        ${holdPct(b)}
      </div>`;
    }).join("")}</div></section>`;

  const limits = `<section class="sec-limits">${A.secH("03", "限额", d.mode, "当前仓位距硬线 / 不再加仓线", "markets")}
    <div class="limits-block">${A.limitsHTML(d)}</div>
  </section>`;

  const risk = `<section class="sec-perf">${A.secH("04", "回撤阶梯与信用闸", d.mode, "", "perf")}
    ${A.ladderHTML(d)}
    ${A.creditGateHTML(d, "share")}
  </section>`;

  const foot = `<footer>
    <p>分享版仅显示收益、回撤与权重百分比。估值日 ${esc(d.meta.as_of)}。</p>
    <div class="big-disc">${esc(d.meta.disclaimer)}</div>
  </footer>`;

  const dShare = Object.assign({}, d, { meta: Object.assign({}, d.meta, { status_note: "" }) });
  document.getElementById("app").innerHTML = A.banners(d, "share") + `<div class="wrap">${A.header(dShare, "分享版")}${hero}${books}${limits}${risk}${foot}</div>`;
  A.initFactsheet(d);
})();
