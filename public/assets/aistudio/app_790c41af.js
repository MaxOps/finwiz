(function () {
  const container = document.getElementById("map");
  const tip = document.getElementById("tip");
  const shuffleBtn = document.getElementById("shuffle");
  const layoutSelect = document.getElementById("layout");
  const subtitle = document.getElementById("subtitle");
  const updatedEl = document.getElementById("updated");

  const REFRESH_MS = 5 * 60 * 1000;

  // Diverging color scale (red → neutral → green)
  const color = d3.scaleLinear()
    .domain([-3, -1.5, -0.3, 0, 0.3, 1.5, 3])
    .range(["#7a1e1e", "#c0392b", "#e74c3c", "#2c3e50", "#27ae60", "#1e8449", "#145a32"])
    .clamp(true);

  function formatChange(d) {
    const sign = d > 0 ? "+" : "";
    return sign + d.toFixed(2) + "%";
  }

  function showTip(event, d) {
    const data = d.data;
    const parentName = d.parent ? d.parent.data.name : "Root";
    tip.innerHTML = `
      <div class="name">${data.name}${data.symbol ? ` <span style="color:var(--muted)">(${data.symbol})</span>` : ""}</div>
      ${data.change != null ? `<div class="pct" style="color:${data.change >= 0 ? "var(--green)" : "var(--red)"}">${formatChange(data.change)}</div>` : ""}
      <div class="meta">Category: ${parentName}<br>${data.value != null ? "Relative weight: " + data.value : ""}</div>
    `;
    tip.classList.add("visible");
    const pad = 12;
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    const rect = tip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 8) x = event.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 8) y = event.clientY - rect.height - pad;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }

  function hideTip() {
    tip.classList.remove("visible");
  }

  // ---------- TREEMAP (Finviz style) ----------
  function renderTreemap(root, width, height, svg) {
    d3.treemap()
      .size([width, height])
      .paddingOuter(4)
      .paddingTop(18)
      .paddingInner(4)
      .round(true)(root);

    // Group labels
    const groups = root.children || [];
    svg.selectAll("text.group-label")
      .data(groups)
      .join("text")
      .attr("class", "group-label")
      .attr("x", d => d.x0 + 4)
      .attr("y", d => d.y0 + 13)
      .text(d => d.data.name);

    const leaves = root.leaves();
    const cell = svg.selectAll("g.cell")
      .data(leaves)
      .join("g")
      .attr("class", "cell")
      .attr("transform", d => `translate(${d.x0},${d.y0})`);

    cell.append("rect")
      .attr("width", d => Math.max(0, d.x1 - d.x0))
      .attr("height", d => Math.max(0, d.y1 - d.y0))
      .attr("fill", d => color(d.data.change))
      .attr("rx", 4)
      .attr("ry", 4)
      .style("cursor", "pointer")
      .on("mousemove", showTip)
      .on("mouseleave", hideTip);

    cell.each(function (d) {
      const w = d.x1 - d.x0;
      const h = d.y1 - d.y0;
      const pad = 6;
      const name = d.data.name;
      const label = name.length > 12 && w < 90 ? name.split(" ")[0] : name;
      const pct = formatChange(d.data.change);
      const chars = Math.max(label.length, pct.length * 0.9);
      // Largest font that fits the tile, so text grows with the tile's area
      const fs = Math.min((w - pad * 2) / (chars * 0.6), h * 0.3, 44);
      if (fs < 7) return;
      const labelY = pad + fs * 0.8;
      const showPct = h > labelY + fs * 1.1;
      const g = d3.select(this);
      g.append("text")
        .attr("class", "label")
        .attr("x", pad)
        .attr("y", labelY)
        .attr("text-anchor", "start")
        .attr("fill", "#fff")
        .style("font-size", fs + "px")
        .text(label);
      if (showPct) {
        g.append("text")
          .attr("class", "change")
          .attr("x", pad)
          .attr("y", labelY + fs * 0.85)
          .attr("text-anchor", "start")
          .attr("fill", "#fff")
          .style("font-size", fs * 0.6 + "px")
          .text(pct);
      }
    });
  }

  // ---------- CIRCLE PACK ----------
  function renderPack(root, width, height, svg) {
    d3.pack()
      .size([width - 4, height - 4])
      .padding(3)(root);

    const nodes = root.descendants().slice(1); // skip root

    const node = svg.selectAll("g.node")
      .data(nodes)
      .join("g")
      .attr("class", "node")
      .attr("transform", d => `translate(${d.x + 2},${d.y + 2})`);

    node.append("circle")
      .attr("r", d => d.r)
      .attr("fill", d => d.children ? "transparent" : color(d.data.change))
      .attr("stroke", d => d.children ? "#30363d" : "none")
      .attr("stroke-width", d => d.children ? 1.5 : 0)
      .style("cursor", d => d.children ? "default" : "pointer")
      .on("mousemove", (event, d) => { if (!d.children) showTip(event, d); })
      .on("mouseleave", hideTip);

    // Labels only on leaves that are large enough
    node.filter(d => !d.children && d.r > 14)
      .append("text")
      .attr("class", "label")
      .attr("text-anchor", "middle")
      .attr("dy", "0.35em")
      .attr("fill", "#fff")
      .attr("font-size", d => Math.min(12, d.r / 3))
      .text(d => d.data.name.length > 10 ? d.data.symbol || d.data.name.slice(0, 6) : d.data.name);
  }

  // ---------- CLUSTER (Dendrogram) ----------
  function renderCluster(root, width, height, svg) {
    const margin = { top: 20, right: 140, bottom: 20, left: 40 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    d3.cluster()
      .size([innerH, innerW])(root);

    // Links
    g.selectAll("path.link")
      .data(root.links())
      .join("path")
      .attr("class", "link")
      .attr("d", d => {
        return `M${d.source.y},${d.source.x}
                C${(d.source.y + d.target.y) / 2},${d.source.x}
                 ${(d.source.y + d.target.y) / 2},${d.target.x}
                 ${d.target.y},${d.target.x}`;
      });

    // Nodes
    const node = g.selectAll("g.node")
      .data(root.descendants())
      .join("g")
      .attr("class", "node")
      .attr("transform", d => `translate(${d.y},${d.x})`);

    node.append("circle")
      .attr("r", d => d.children ? 4 : 6)
      .attr("fill", d => d.children ? "#8b949e" : color(d.data.change || 0))
      .attr("stroke", "#0d1117")
      .attr("stroke-width", 1.5)
      .style("cursor", d => d.children ? "default" : "pointer")
      .on("mousemove", (event, d) => { if (!d.children) showTip(event, d); })
      .on("mouseleave", hideTip);

    // Labels
    node.append("text")
      .attr("dy", "0.32em")
      .attr("x", d => d.children ? -8 : 10)
      .attr("text-anchor", d => d.children ? "end" : "start")
      .attr("fill", d => d.children ? "var(--muted)" : "#e6edf3")
      .attr("font-size", d => d.children ? 11 : 12)
      .attr("font-weight", d => d.children ? 600 : 400)
      .text(d => {
        if (d.children) return d.data.name;
        return d.data.name + (d.data.change != null ? `  ${formatChange(d.data.change)}` : "");
      });
  }

  // ---------- Main render ----------
  function render() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width < 10 || height < 10) return;

    const layout = layoutSelect.value;

    d3.select(container).selectAll("*").remove();

    const svg = d3.select(container)
      .append("svg")
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", `0 0 ${width} ${height}`);

    const root = d3.hierarchy(futuresData)
      .sum(d => d.value || 0)
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    if (layout === "treemap") {
      subtitle.textContent = "1-Day Performance";
      renderTreemap(root, width, height, svg);
    } else if (layout === "pack") {
      subtitle.textContent = "1-Day Performance · Circle Pack";
      renderPack(root, width, height, svg);
    } else {
      subtitle.textContent = "1-Day Performance · Cluster / Dendrogram (leaves aligned)";
      renderCluster(root, width, height, svg);
    }
  }

  // ---------- Live data ----------
  const yfMap = {
    ES:"ES=F", NQ:"NQ=F", YM:"YM=F", RTY:"RTY=F", NKD:"NIY=F", FESX:"^STOXX50E", FDAX:"^GDAXI", VX:"^VIX",
    ZN:"ZN=F", ZB:"ZB=F", ZF:"ZF=F", ZT:"ZT=F", TN:"TN=F", UB:"UB=F", ZQ:"ZQ=F", SR3:"SR3=F",
    CL:"CL=F", BZ:"BZ=F", NG:"NG=F", RB:"RB=F", HO:"HO=F", G:"G=F", EH:"EH=F",
    GC:"GC=F", SI:"SI=F", HG:"HG=F", PL:"PL=F", PA:"PA=F", ALI:"ALI=F",
    ZS:"ZS=F", ZC:"ZC=F", ZW:"ZW=F", ZM:"ZM=F", ZL:"ZL=F", ZO:"ZO=F", ZR:"ZR=F", RS:"RS=F",
    LE:"LE=F", KC:"KC=F", CC:"CC=F", SB:"SB=F", CT:"CT=F", HE:"HE=F", GF:"GF=F", LBR:"LBR=F",
    "6E":"6E=F", "6J":"6J=F", "6B":"6B=F", "6A":"6A=F", "6C":"6C=F", "6S":"6S=F", "6N":"6N=F", DX:"DX=F", BTC:"BTC=F"
  };

  async function fetchQuote(yf) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yf)}?range=5d&interval=1d`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${yf}: ${r.status}`);
    const res = (await r.json()).chart.result?.[0];
    if (!res) throw new Error(`${yf}: no data`);
    let pct = res.meta.regularMarketChangePercent;
    if (pct == null) {
      const c = res.indicators.quote[0].close.filter(d => d != null);
      pct = (c.at(-1) / c.at(-2) - 1) * 100;
    }
    return { pct, time: res.meta.regularMarketTime * 1000 };
  }

  async function fetchAll() {
    const changes = {}, times = [], failed = [];
    const entries = Object.entries(yfMap);
    for (let i = 0; i < entries.length; i += 10) {
      const results = await Promise.allSettled(
        entries.slice(i, i + 10).map(([, yf]) => fetchQuote(yf))
      );
      results.forEach((r, j) => {
        const sym = entries[i + j][0];
        if (r.status === "fulfilled") {
          changes[sym] = +r.value.pct.toFixed(2);
          times.push(r.value.time);
        } else {
          failed.push(sym);
        }
      });
    }
    const fetchedAt = Date.now();
    const ages = times.map(t => (fetchedAt - t) / 60000).sort(d3.ascending);
    return { changes, failed, fetchedAt, delayMin: Math.round(d3.median(ages)), asOf: d3.max(times) };
  }

  // Status footer state
  let liveInfo = null;
  let nextRefreshAt = null;
  let refreshing = false;

  const pad = n => String(n).padStart(2, "0");

  function tickStatus() {
    if (!liveInfo) return;
    const left = Math.max(0, Math.round((nextRefreshAt - Date.now()) / 1000));
    const asOf = new Date(liveInfo.asOf).toLocaleTimeString();
    updatedEl.textContent =
      "Yahoo Finance · ~" + liveInfo.delayMin + " min delayed (quotes as of " + asOf + ") · " +
      (refreshing
        ? "refreshing…"
        : "next refresh " + Math.floor(left / 60) + ":" + pad(left % 60)) +
      (liveInfo.failed ? " · " + liveInfo.failed + " symbols on mock data" : "");
  }

  function applyLiveData(data) {
    futuresData.children.forEach(cat => {
      cat.children.forEach(item => {
        if (item.symbol in data.changes) item.change = data.changes[item.symbol];
      });
    });
    liveInfo = { delayMin: data.delayMin, asOf: data.asOf, failed: data.failed };
    nextRefreshAt = Date.now() + REFRESH_MS;
    refreshing = false;
    render();
    tickStatus();
  }

  async function refresh() {
    refreshing = true;
    tickStatus();
    try {
      const data = await fetchAll();
      applyLiveData(data);
    } catch (e) {
      console.error("Live data fetch failed:", e);
      refreshing = false;
      tickStatus();
    }
  }

  // Initial render with mock data, then fetch live
  render();
  updatedEl.textContent = "Loading live data…";
  refresh();

  setInterval(() => {
    refresh();
  }, REFRESH_MS);

  setInterval(tickStatus, 1000);

  // Initial + events
  layoutSelect.addEventListener("change", render);

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  });

  shuffleBtn.addEventListener("click", () => {
    futuresData.children.forEach(cat => {
      cat.children.forEach(item => {
        item.change = +((Math.random() - 0.45) * 6).toFixed(2);
      });
    });
    render();
    updatedEl.textContent = "Shuffled · " + new Date().toLocaleTimeString();
  });
})();
