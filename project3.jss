(function () {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const regPreview = document.getElementById("regPreview");
  if (regPreview) {
    regPreview.textContent =
`Holding Registers (example)
40001: DIN_0..DIN_15 status bitfield
40002: wiring_mode (0=SINK, 1=SOURCE)
40003: debounce_ms
40004: slave_id
40005: error_flags

EEPROM Backup
0x0000: magic + version
0x0010: slave_id, wiring_mode, debounce_ms
0x0040: counters (boots, polls)
`;
  }

  // HUD elements
  const modeEl = document.getElementById("wiringMode");
  const mbEl = document.getElementById("mbState");
  const ethEl = document.getElementById("ethState");
  const eepEl = document.getElementById("eepState");
  const logEl = document.getElementById("ioLog");

  // Buttons
  const btnPoll = document.getElementById("btnPoll");
  const btnBackup = document.getElementById("btnBackup");
  const btnClear = document.getElementById("btnClear");

  // Canvas
  const canvas = document.getElementById("ioCanvas");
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
  window.addEventListener("resize", () => ({ w, h } = fitCanvas()));

  // Layout nodes
  const nodes = {
    din:     { x: 0, y: 0, r: 18, label: "DIN x16" },
    opto:    { x: 0, y: 0, r: 16, label: "OPTO" },
    mcu:     { x: 0, y: 0, r: 18, label: "STM32" },
    rs485:   { x: 0, y: 0, r: 14, label: "RS-485" },
    plc:     { x: 0, y: 0, r: 18, label: "PLC/SCADA" },
    eth:     { x: 0, y: 0, r: 14, label: "ETH" },
    server:  { x: 0, y: 0, r: 16, label: "TCP Host" },
    eeprom:  { x: 0, y: 0, r: 14, label: "EEPROM" }
  };

  function placeNodes() {
    nodes.din.x = w * 0.16; nodes.din.y = h * 0.35;
    nodes.opto.x = w * 0.34; nodes.opto.y = h * 0.35;
    nodes.mcu.x = w * 0.52; nodes.mcu.y = h * 0.50;

    nodes.rs485.x = w * 0.68; nodes.rs485.y = h * 0.66;
    nodes.plc.x = w * 0.86; nodes.plc.y = h * 0.66;

    nodes.eth.x = w * 0.68; nodes.eth.y = h * 0.30;
    nodes.server.x = w * 0.86; nodes.server.y = h * 0.30;

    nodes.eeprom.x = w * 0.52; nodes.eeprom.y = h * 0.80;
  }
  placeNodes();

  function drawGrid() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    const step = 44;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke();
    }
  }

  function drawLine(a, b, alpha) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawNode(n, col) {
    // glow
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r + 10, 0, Math.PI * 2);
    ctx.fillStyle = col.replace("0.95", "0.12");
    ctx.fill();

    // core
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fillStyle = col.replace("0.95", "0.18");
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = "12px JetBrains Mono, monospace";
    ctx.fillStyle = "rgba(230,242,255,0.75)";
    ctx.fillText(n.label, n.x - n.r - 10, n.y + n.r + 18);
  }

  // packets
  let packets = [];
  function spawnPacket(from, to, kind) {
    packets.push({
      from, to, kind,
      t: 0,
      speed: 0.008 + Math.random() * 0.010
    });
  }

  // State
  let wiring = 0; // 0 sink, 1 source
  let mbPulse = 0;
  let ethPulse = 0;
  let eepPulse = 0;

  function setText(el, text) { if (el) el.textContent = text; }
  function setLog(text) { if (logEl) logEl.textContent = text; }

  // Button actions
  btnPoll?.addEventListener("click", () => {
    mbPulse = 70;
    setText(mbEl, "POLLING");
    setLog("log: modbus poll • read DIN status • update holding regs");
    // burst: MCU <-> PLC via RS485
    for (let i = 0; i < 8; i++) {
      spawnPacket("mcu", "rs485", "mb");
      spawnPacket("rs485", "plc", "mb");
      spawnPacket("plc", "rs485", "mb");
      spawnPacket("rs485", "mcu", "mb");
    }
    setTimeout(() => setText(mbEl, "IDLE"), 900);
  });

  btnBackup?.addEventListener("click", () => {
    eepPulse = 90;
    setText(eepEl, "WRITING...");
    setLog("log: eeprom backup • save slave_id + wiring_mode + debounce + counters");
    // burst: MCU -> EEPROM
    for (let i = 0; i < 10; i++) spawnPacket("mcu", "eeprom", "eep");
    setTimeout(() => setText(eepEl, "BACKUP OK"), 950);
  });

  btnClear?.addEventListener("click", () => {
    packets = [];
    setText(mbEl, "IDLE");
    setText(eepEl, "BACKUP OK");
    setLog("log: cleared • scan=16ch • debounce=ON • comms ready");
  });

  // Auto toggles
  setInterval(() => {
    wiring = wiring ? 0 : 1;
    setText(modeEl, wiring ? "SOURCE" : "SINK");
  }, 3500);

  // Ethernet pulses
  setInterval(() => {
    ethPulse = 55;
    setText(ethEl, "TX/RX");
    setLog("log: ethernet tcp • status upload • plc monitor frame");
    spawnPacket("mcu", "eth", "eth");
    spawnPacket("eth", "server", "eth");
    spawnPacket("server", "eth", "eth");
    spawnPacket("eth", "mcu", "eth");
    setTimeout(() => setText(ethEl, "LINK UP"), 650);
  }, 2600);

  // DIN activity packets
  setInterval(() => {
    spawnPacket("din", "opto", "din");
    spawnPacket("opto", "mcu", "din");
  }, 240);

  function draw(now) {
    placeNodes();
    drawGrid();

    // wires
    drawLine(nodes.din, nodes.opto, 0.10);
    drawLine(nodes.opto, nodes.mcu, 0.12);
    drawLine(nodes.mcu, nodes.rs485, 0.10);
    drawLine(nodes.rs485, nodes.plc, 0.10);
    drawLine(nodes.mcu, nodes.eth, 0.10);
    drawLine(nodes.eth, nodes.server, 0.10);
    drawLine(nodes.mcu, nodes.eeprom, 0.10);

    // nodes colors
    drawNode(nodes.din, "rgba(124,246,255,0.95)");    // cyan
    drawNode(nodes.opto, "rgba(255,204,102,0.95)");   // yellow
    drawNode(nodes.mcu, "rgba(86,240,165,0.95)");     // green
    drawNode(nodes.rs485, "rgba(176,140,255,0.95)");  // purple
    drawNode(nodes.plc, "rgba(124,246,255,0.95)");
    drawNode(nodes.eth, "rgba(176,140,255,0.95)");
    drawNode(nodes.server, "rgba(124,246,255,0.95)");
    drawNode(nodes.eeprom, "rgba(255,204,102,0.95)");

    // animate packets
    packets = packets.filter(p => p.t < 1.03);
    for (const p of packets) {
      p.t += p.speed;

      const A = nodes[p.from];
      const B = nodes[p.to];
      const x = A.x + (B.x - A.x) * p.t;
      const y = A.y + (B.y - A.y) * p.t;

      // glow
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(124,246,255,0.10)";
      ctx.fill();

      // dot
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);

      let col = "rgba(124,246,255,0.95)";
      if (p.kind === "din") col = "rgba(86,240,165,0.95)";
      if (p.kind === "mb") col = "rgba(176,140,255,0.95)";
      if (p.kind === "eth") col = "rgba(124,246,255,0.95)";
      if (p.kind === "eep") col = "rgba(255,204,102,0.95)";

      ctx.fillStyle = col;
      ctx.fill();
    }

    // subtle pulses
    if (mbPulse > 0) mbPulse--;
    if (ethPulse > 0) ethPulse--;
    if (eepPulse > 0) eepPulse--;

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
