// project2.js - Cloud connection animation + payload preview
(function () {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const payloadPreview = document.getElementById("payloadPreview");
  if (payloadPreview) {
    payloadPreview.textContent =
`{
  "device_id": "POS_STM32H750",
  "bill_no": "BILL-2041",
  "total": 1260.50,
  "gst": 63.00,
  "payment": "UPI",
  "ts": "${new Date().toISOString()}",
  "topic": "store/bill/summary"
}`;
  }

  // ===== MQTT Cloud animation (nodes + moving packets) =====
  const canvas = document.getElementById("cloudCanvas");
  const linkEl = document.getElementById("cloudLink");
  const pktEl = document.getElementById("pktCount");
  const logEl = document.getElementById("cloudLog");

  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  function fitCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  let { w, h } = fitCanvas();
  window.addEventListener("resize", () => {
    ({ w, h } = fitCanvas());
  });

  // Nodes
  const nodes = {
    device: { x: w * 0.18, y: h * 0.55, r: 18, label: "STM32H750" },
    m58:    { x: w * 0.46, y: h * 0.36, r: 16, label: "M58" },
    broker: { x: w * 0.72, y: h * 0.55, r: 18, label: "MQTT Broker" },
    dash:   { x: w * 0.86, y: h * 0.30, r: 14, label: "Qt Dashboard" }
  };

  function updateNodePositions() {
    nodes.device.x = w * 0.18; nodes.device.y = h * 0.60;
    nodes.m58.x    = w * 0.46; nodes.m58.y    = h * 0.35;
    nodes.broker.x = w * 0.74; nodes.broker.y = h * 0.58;
    nodes.dash.x   = w * 0.86; nodes.dash.y   = h * 0.30;
  }

  // Packet objects
  let packets = [];
  let pktCount = 0;

  function spawnPacket(from, to, kind) {
    packets.push({
      from, to,
      t: 0,
      speed: 0.005 + Math.random() * 0.008,
      kind
    });
  }

  // draw helpers
  function line(a, b, alpha) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function node(n, color) {
    // glow
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r + 10, 0, Math.PI * 2);
    ctx.fillStyle = color.replace("0.95", "0.12");
    ctx.fill();

    // core
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fillStyle = color.replace("0.95", "0.20");
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // label
    ctx.font = "12px JetBrains Mono, monospace";
    ctx.fillStyle = "rgba(230,242,255,0.75)";
    ctx.fillText(n.label, n.x - n.r - 10, n.y + n.r + 18);
  }

  function drawGrid() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.fillRect(0, 0, w, h);

    // light grid
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    const step = 44;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }

  // connection state simulation
  let state = 0; // 0 connecting, 1 connected
  let stateTimer = 0;

  function setLinkText(text) {
    if (linkEl) linkEl.textContent = text;
  }
  function setLog(text) {
    if (logEl) logEl.textContent = text;
  }

  // start: connecting -> connected
  setLinkText("CONNECTING...");
  setLog("log: init • dns • mqtt handshake • auth • uplink: M58");

  function tick(now) {
    updateNodePositions();
    drawGrid();

    // links
    line(nodes.device, nodes.m58, 0.12);
    line(nodes.m58, nodes.broker, 0.12);
    line(nodes.broker, nodes.dash, 0.10);

    // nodes colors (match your theme)
    node(nodes.device, "rgba(86,240,165,0.95)");  // green
    node(nodes.m58,    "rgba(124,246,255,0.95)"); // cyan
    node(nodes.broker, "rgba(176,140,255,0.95)"); // purple
    node(nodes.dash,   "rgba(255,204,102,0.95)"); // yellow

    // state transitions
    stateTimer += 1;
    if (state === 0 && stateTimer > 120) {
      state = 1;
      setLinkText("CONNECTED");
      setLog("log: connected • publish: store/bill/+ • qos:0 • backup:ON");
    }

    // spawn packets
    if (state === 1) {
      // device -> m58 -> broker
      if (Math.random() < 0.08) spawnPacket("device", "m58", "tx");
      if (Math.random() < 0.07) spawnPacket("m58", "broker", "tx");
      // broker -> dashboard (monitoring)
      if (Math.random() < 0.05) spawnPacket("broker", "dash", "mon");
    } else {
      // connecting packets slow
      if (Math.random() < 0.03) spawnPacket("device", "m58", "handshake");
    }

    // animate packets
    packets = packets.filter(p => p.t < 1.02);
    for (const p of packets) {
      p.t += p.speed;

      const A = nodes[p.from];
      const B = nodes[p.to];
      const x = A.x + (B.x - A.x) * p.t;
      const y = A.y + (B.y - A.y) * p.t;

      // packet glow
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(124,246,255,0.10)";
      ctx.fill();

      // packet dot
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);

      let col = "rgba(124,246,255,0.95)";
      if (p.kind === "tx") col = "rgba(86,240,165,0.95)";
      if (p.kind === "mon") col = "rgba(255,204,102,0.95)";
      if (p.kind === "handshake") col = "rgba(176,140,255,0.95)";

      ctx.fillStyle = col;
      ctx.fill();

      // count on complete
      if (p.t > 1.0 && !p.done) {
        p.done = true;
        pktCount += 1;
        if (pktEl) pktEl.textContent = String(pktCount);
      }
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
