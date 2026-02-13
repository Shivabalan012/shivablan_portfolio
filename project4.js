(function () {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const relayGrid = document.getElementById("relayGrid");
  const slaveIdEl = document.getElementById("slaveId");

  const frameHexEl = document.getElementById("frameHex");
  const eepromLogEl = document.getElementById("eepromLog");
  const sysLog = document.getElementById("sysLog");

  const dSlave = document.getElementById("dSlave");
  const dFn = document.getElementById("dFn");
  const dCoil = document.getElementById("dCoil");
  const dVal = document.getElementById("dVal");
  const dCrc = document.getElementById("dCrc");

  const btnAllOn = document.getElementById("btnAllOn");
  const btnAllOff = document.getElementById("btnAllOff");
  const btnClearLog = document.getElementById("btnClearLog");
  const btnReadLog = document.getElementById("btnReadLog");

  // Relay states
  const relays = Array.from({ length: 16 }, () => false);
  const eepromEvents = [];

  function clampSlaveId(v) {
    const n = parseInt(v, 10);
    if (Number.isNaN(n)) return 1;
    return Math.max(1, Math.min(247, n));
  }

  // CRC16 Modbus (poly 0xA001)
  function crc16Modbus(bytes) {
    let crc = 0xFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) {
        const lsb = crc & 0x0001;
        crc >>= 1;
        if (lsb) crc ^= 0xA001;
      }
    }
    return crc & 0xFFFF;
  }

  function toHex2(n) {
    return n.toString(16).toUpperCase().padStart(2, "0");
  }
  function toHex4(n) {
    return n.toString(16).toUpperCase().padStart(4, "0");
  }

  // Build Modbus RTU frame for Write Single Coil (0x05)
  // Frame: [slave][05][addrHi][addrLo][FF][00] + CRClo CRChi
  function buildWriteCoilFrame(slaveId, coilIndex0, turnOn) {
    // coil address in Modbus is 0000-based; if you want coil1 => address 0000.
    // You said "relay1 coil5" - if you really mean coil address = 0005, set mapping below.
    // Default mapping here: relay1 -> coil address 0000. (Most common)
    const addr = coilIndex0; // change if you need different mapping

    const valueHi = turnOn ? 0xFF : 0x00;
    const valueLo = 0x00;

    const payload = [slaveId, 0x05, (addr >> 8) & 0xFF, addr & 0xFF, valueHi, valueLo];
    const crc = crc16Modbus(payload);
    const crcLo = crc & 0xFF;
    const crcHi = (crc >> 8) & 0xFF;

    return { payload, crc, frame: [...payload, crcLo, crcHi], addr };
  }

  function renderEEPROM() {
    if (!eepromLogEl) return;
    if (eepromEvents.length === 0) {
      eepromLogEl.textContent = "EEPROM: (empty)\n";
      return;
    }
    eepromLogEl.textContent = eepromEvents.slice(-14).join("\n");
    eepromLogEl.scrollTop = eepromLogEl.scrollHeight;
  }

  function logEvent(text) {
    const ts = new Date();
    const t = ts.toLocaleTimeString();
    eepromEvents.push(`[${t}] ${text}`);
    renderEEPROM();
  }

  function setDecode(slave, fn, coil, val, crc) {
    if (dSlave) dSlave.textContent = String(slave);
    if (dFn) dFn.textContent = `0x${toHex2(fn)} (Write Single Coil)`;
    if (dCoil) dCoil.textContent = `0x${toHex4(coil)} (coil addr)`;
    if (dVal) dVal.textContent = val ? "ON (FF00)" : "OFF (0000)";
    if (dCrc) dCrc.textContent = `0x${toHex4(crc)} (lo-hi)`;
  }

  function showFrame(frameBytes) {
    if (!frameHexEl) return;
    frameHexEl.textContent = frameBytes.map(toHex2).join(" ");
  }

  function createRelayCard(i) {
    const a = document.createElement("button");
    a.type = "button";
    a.className = "relayBtn";
    a.dataset.idx = String(i);

    const left = document.createElement("div");
    const name = document.createElement("div");
    name.className = "rName";
    name.textContent = `Relay ${i + 1}`;

    const meta = document.createElement("div");
    meta.className = "rMeta mono";
    meta.textContent = `coil: ${String(i).padStart(4, "0")}`;

    left.appendChild(name);
    left.appendChild(meta);

    const led = document.createElement("div");
    led.className = "led";
    led.id = `led${i}`;

    a.appendChild(left);
    a.appendChild(led);

    a.addEventListener("click", () => toggleRelay(i));
    return a;
  }

  function updateLED(i) {
    const led = document.getElementById(`led${i}`);
    if (!led) return;
    led.classList.toggle("on", relays[i]);
  }

  function updateAllLEDs() {
    for (let i = 0; i < 16; i++) updateLED(i);
  }

  function toggleRelay(i) {
    const slaveId = clampSlaveId(slaveIdEl?.value || "1");
    relays[i] = !relays[i];

    const { frame, crc, addr } = buildWriteCoilFrame(slaveId, i, relays[i]);

    showFrame(frame);
    setDecode(slaveId, 0x05, addr, relays[i], crc);

    updateLED(i);

    // example: "relay1 rs485 coil5 slave id 1"
    // if you REALLY want relay1 -> coil5, change mapping in buildWriteCoilFrame()
    logEvent(`WRITE_COIL: slave=${slaveId} coil=${toHex4(addr)} => ${relays[i] ? "ON" : "OFF"}  frame=${frame.map(toHex2).join(" ")}`);

    if (sysLog) {
      sysLog.textContent = `log: sent frame • slave=${slaveId} • fn=05 • coil=${toHex4(addr)} • ${relays[i] ? "ON" : "OFF"} • eeprom=logged`;
    }
  }

  function setAll(state) {
    const slaveId = clampSlaveId(slaveIdEl?.value || "1");
    for (let i = 0; i < 16; i++) {
      relays[i] = state;
      updateLED(i);
    }
    logEvent(`ALL_${state ? "ON" : "OFF"}: slave=${slaveId} (bulk action)`);
    if (sysLog) sysLog.textContent = `log: bulk set • all relays ${state ? "ON" : "OFF"} • eeprom=logged`;
  }

  // Create 16 relays UI
  if (relayGrid) {
    relayGrid.innerHTML = "";
    for (let i = 0; i < 16; i++) relayGrid.appendChild(createRelayCard(i));
  }
  updateAllLEDs();
  renderEEPROM();

  // Buttons
  btnAllOn?.addEventListener("click", () => setAll(true));
  btnAllOff?.addEventListener("click", () => setAll(false));
  btnClearLog?.addEventListener("click", () => {
    eepromEvents.length = 0;
    renderEEPROM();
    if (frameHexEl) frameHexEl.textContent = "click relay to generate frame...";
    setDecode("--", 0, 0, false, 0);
    if (sysLog) sysLog.textContent = "log: cleared • ready";
  });

  btnReadLog?.addEventListener("click", () => {
    const slaveId = clampSlaveId(slaveIdEl?.value || "1");

    // demo frame: Read Holding Registers (0x03) addr 0x0100 qty 0x0008
    // [slave][03][01][00][00][08] + CRC
    const payload = [slaveId, 0x03, 0x01, 0x00, 0x00, 0x08];
    const crc = crc16Modbus(payload);
    const frame = [...payload, crc & 0xFF, (crc >> 8) & 0xFF];

    showFrame(frame);
    if (dSlave) dSlave.textContent = String(slaveId);
    if (dFn) dFn.textContent = `0x03 (Read Holding Registers)`;
    if (dCoil) dCoil.textContent = `0x0100..`;
    if (dVal) dVal.textContent = `QTY=0x0008`;
    if (dCrc) dCrc.textContent = `0x${toHex4(crc)}`;

    logEvent(`READ_LOGS: slave=${slaveId} addr=0100 qty=0008 frame=${frame.map(toHex2).join(" ")}`);

    if (sysLog) sysLog.textContent = "log: read logs request sent (demo)";
  });

  // validate slaveId input
  slaveIdEl?.addEventListener("input", () => {
    slaveIdEl.value = String(clampSlaveId(slaveIdEl.value));
  });
})();
