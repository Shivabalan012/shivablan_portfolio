(function () {
    const yearEl = document.getElementById("year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  
    const canInList = document.getElementById("canInList");
    const cloudOutList = document.getElementById("cloudOutList");
    const gwLog = document.getElementById("gwLog");
  
    const dotCan = document.getElementById("dotCan");
    const dotCloud = document.getElementById("dotCloud");
  
    const rxCount = document.getElementById("rxCount");
    const txCount = document.getElementById("txCount");
    const errCount = document.getElementById("errCount");
  
    const btnBurst = document.getElementById("btnBurst");
    const btnPause = document.getElementById("btnPause");
    const btnClear = document.getElementById("btnClear");
  
    let rx = 0, tx = 0, err = 0;
    let paused = false;
  
    const inFrames = [];
    const outFrames = [];
  
    function randHexByte() {
      return Math.floor(Math.random() * 256).toString(16).toUpperCase().padStart(2, "0");
    }
  
    function randCanId() {
      // typical IDs
      const ids = [0x101, 0x120, 0x200, 0x2A0, 0x305, 0x3E8, 0x7DF];
      return ids[Math.floor(Math.random() * ids.length)];
    }
  
    function mkFrame() {
      const id = randCanId();
      const dlc = Math.floor(Math.random() * 8) + 1;
      const data = Array.from({ length: dlc }, randHexByte).join(" ");
      return { id, dlc, data, ts: new Date().toLocaleTimeString() };
    }
  
    function renderList(el, arr) {
      if (!el) return;
      if (arr.length === 0) { el.textContent = "(empty)\n"; return; }
      el.textContent = arr.slice(-9).map(f =>
        `[${f.ts}] ID:${f.id.toString(16).toUpperCase()} DLC:${f.dlc} DATA:${f.data}`
      ).join("\n");
      el.scrollTop = el.scrollHeight;
    }
  
    function setCounters() {
      if (rxCount) rxCount.textContent = String(rx);
      if (txCount) txCount.textContent = String(tx);
      if (errCount) errCount.textContent = String(err);
    }
  
    // Animate dot across lane
    function animateDot(dotEl, durationMs) {
      if (!dotEl) return;
      const lane = dotEl.parentElement;
      if (!lane) return;
  
      const start = 10;
      const end = lane.clientWidth - 22;
  
      dotEl.style.left = start + "px";
      dotEl.style.opacity = "1";
  
      const t0 = performance.now();
      function step(now) {
        const p = Math.min(1, (now - t0) / durationMs);
        const x = start + (end - start) * p;
        dotEl.style.left = x + "px";
        dotEl.style.opacity = String(0.25 + (1 - p) * 0.75);
        if (p < 1) requestAnimationFrame(step);
        else dotEl.style.opacity = "0";
      }
      requestAnimationFrame(step);
    }
  
    // “gateway pipeline”: receive → parse → forward
    function pipelineOnce() {
      if (paused) return;
  
      // simulate CAN RX
      const frame = mkFrame();
      inFrames.push(frame);
      rx++;
  
      animateDot(dotCan, 520);
  
      // 5% chance error
      const hasErr = Math.random() < 0.05;
      if (hasErr) {
        err++;
        if (gwLog) gwLog.textContent = `log: CAN error detected • bus recovery • ID:${frame.id.toString(16).toUpperCase()}`;
        setCounters();
        renderList(canInList, inFrames);
        return;
      }
  
      // parse & forward (simulate delay)
      setTimeout(() => {
        if (paused) return;
  
        const out = {
          ...frame,
          // show it as "uplink packet"
          data: frame.data,
        };
        outFrames.push(out);
        tx++;
  
        animateDot(dotCloud, 520);
  
        if (gwLog) {
          gwLog.textContent =
            `log: RX CAN(ID=${frame.id.toString(16).toUpperCase()}, DLC=${frame.dlc}) → parsed → forwarded to cloud`;
        }
  
        setCounters();
        renderList(canInList, inFrames);
        renderList(cloudOutList, outFrames);
      }, 300);
    }
  
    // loop
    let timer = null;
    function startLoop() {
      if (timer) clearInterval(timer);
      timer = setInterval(pipelineOnce, 900);
    }
    startLoop();
  
    btnBurst?.addEventListener("click", () => {
      // send 8 quick frames
      for (let i = 0; i < 8; i++) setTimeout(pipelineOnce, i * 120);
    });
  
    btnPause?.addEventListener("click", () => {
      paused = !paused;
      if (btnPause) btnPause.textContent = paused ? "Resume" : "Pause";
      if (gwLog) gwLog.textContent = paused ? "log: paused" : "log: running...";
    });
  
    btnClear?.addEventListener("click", () => {
      inFrames.length = 0;
      outFrames.length = 0;
      rx = 0; tx = 0; err = 0;
      setCounters();
      renderList(canInList, inFrames);
      renderList(cloudOutList, outFrames);
      if (gwLog) gwLog.textContent = "log: cleared • waiting CAN frames...";
    });
  
    // init view
    setCounters();
    renderList(canInList, inFrames);
    renderList(cloudOutList, outFrames);
  })();
  