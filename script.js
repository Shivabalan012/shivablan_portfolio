// Embedded Lab Console Portfolio interactions
// - theme toggle
// - footer year
// - uptime counter
// - EmailJS contact form (admin + auto reply)
// - header hide/show (scroll + hover top)
// - oscilloscope 4-channel moving animation

(function () {
  const root = document.documentElement;
  const themeBtn = document.getElementById("themeBtn");
  const yearEl = document.getElementById("year");
  const uptimeEl = document.getElementById("uptime");

  // ===== Footer year =====
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ===== Theme (persist) =====
  const savedTheme = localStorage.getItem("lab_theme");
  if (savedTheme === "light") root.setAttribute("data-theme", "light");

  themeBtn?.addEventListener("click", () => {
    const isLight = root.getAttribute("data-theme") === "light";
    if (isLight) {
      root.removeAttribute("data-theme");
      localStorage.setItem("lab_theme", "dark");
    } else {
      root.setAttribute("data-theme", "light");
      localStorage.setItem("lab_theme", "light");
    }
  });

  // ===== Uptime counter =====
  const start = Date.now();
  const pad = (n) => String(n).padStart(2, "0");

  function tick() {
    if (!uptimeEl) return;
    const diff = Math.floor((Date.now() - start) / 1000);
    const hh = Math.floor(diff / 3600);
    const mm = Math.floor((diff % 3600) / 60);
    const ss = diff % 60;
    uptimeEl.textContent = `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
    setTimeout(tick, 250);
  }
  tick();

  // ===== Header: hide on scroll down, show on scroll up, show on top hover =====
  const topbar = document.querySelector(".topbar");
  if (topbar) {
    let lastScrollY = window.scrollY;
    let isPinnedByHover = false;

    const showHeader = () => topbar.classList.remove("is-hidden");
    const hideHeader = () => {
      if (!isPinnedByHover) topbar.classList.add("is-hidden");
    };

    showHeader();

    document.addEventListener("mousemove", (e) => {
      if (e.clientY <= 20) showHeader();
    });

    topbar.addEventListener("mouseenter", () => {
      isPinnedByHover = true;
      showHeader();
    });

    topbar.addEventListener("mouseleave", () => {
      isPinnedByHover = false;
      if (window.scrollY > 80) hideHeader();
    });

    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY;

        if (y <= 10) {
          showHeader();
          lastScrollY = y;
          return;
        }

        if (isPinnedByHover) {
          lastScrollY = y;
          return;
        }

        if (y > lastScrollY + 6) hideHeader();
        else if (y < lastScrollY - 6) showHeader();

        lastScrollY = y;
      },
      { passive: true }
    );
  }

  // ===== EmailJS contact form (Admin + Auto Reply) =====
  const form = document.getElementById("contactForm");
  const status = document.getElementById("formStatus");

  const EMAILJS_PUBLIC_KEY = "uWGNEEKelyENjwifs";
  const EMAILJS_SERVICE_ID = "service_age2ctn";
  const TEMPLATE_ADMIN = "template_kz909kq";  // Contact Us
  const TEMPLATE_REPLY = "template_s6sybcm";  // Auto-Reply

  if (window.emailjs) {
    emailjs.init(EMAILJS_PUBLIC_KEY);
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();

    if (!window.emailjs) {
      if (status) status.textContent = "ERROR: EmailJS not loaded. Check script tag.";
      return;
    }

    if (status) status.textContent = "TX: sending...";

    // NOTE: These keys must match your EmailJS template variables:
    // {{name}}, {{email}}, {{message}}
    const params = { name, email, message };

    try {
      await emailjs.send(EMAILJS_SERVICE_ID, TEMPLATE_ADMIN, params);
      await emailjs.send(EMAILJS_SERVICE_ID, TEMPLATE_REPLY, params);

      if (status) status.textContent = "OK: sent successfully ✅";
      form.reset();
    } catch (err) {
      console.error("EmailJS error:", err);
      if (status) status.textContent = "ERROR: failed to send ❌ (check console)";
    }
  });

  // ===== Oscilloscope: 4 moving channels =====
  function generateSquareWave(time, frequency) {
    const period = 1 / frequency;
    const t = (time % period) / period;
    return t < 0.5 ? 1 : -1;
  }

  function generateSpiWave(time, frequency) {
    const clock = generateSquareWave(time, frequency);
    const data = Math.sin(2 * Math.PI * frequency * time * 2.0);
    return (clock * 0.75) + (data * 0.25);
  }

  function generateI2CWave(time, frequency) {
    const wave = Math.sin(2 * Math.PI * frequency * time);
    const pulses = Math.floor((time * frequency) / 2) % 2;
    return (wave * 0.55) + (pulses ? 0.35 : -0.35);
  }

  function setupCanvas(canvas) {
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    return { ctx, w: rect.width, h: rect.height };
  }

  function drawGrid(ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;

    const gx = w / 10;
    const gy = h / 4;

    for (let x = 0; x <= w; x += gx) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += gy) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }

  function drawWaveformAnimated(canvasId, waveFn, freq, stroke, timeOffset, windowSec) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const { ctx, w, h } = setupCanvas(canvas);
    drawGrid(ctx, w, h);

    ctx.lineWidth = 6;
    ctx.strokeStyle = stroke.replace("0.95", "0.18");
    ctx.beginPath();

    let first = true;
    for (let x = 0; x < w; x++) {
      const t = (x / w) * windowSec + timeOffset;
      const v = waveFn(t, freq);
      const y = h / 2 - (v * (h / 2.6));
      if (first) { ctx.moveTo(x, y); first = false; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.beginPath();

    first = true;
    for (let x = 0; x < w; x++) {
      const t = (x / w) * windowSec + timeOffset;
      const v = waveFn(t, freq);
      const y = h / 2 - (v * (h / 2.6));
      if (first) { ctx.moveTo(x, y); first = false; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  }

  function startMultiScopeMoving() {
    const hasScope =
      document.getElementById("canvas1") &&
      document.getElementById("canvas2") &&
      document.getElementById("canvas3") &&
      document.getElementById("canvas4");

    if (!hasScope) return;

    const windowSec = 0.001;
    let last = performance.now();
    let tOffset = 0;

    function frame(now) {
      const dt = (now - last) / 1000;
      last = now;

      // Speed (increase for faster movement)
      tOffset += dt * 0.000015;

      drawWaveformAnimated("canvas1", generateSpiWave, 25000, "rgba(86,240,165,0.95)", tOffset * 6.0, windowSec);
      drawWaveformAnimated("canvas2", generateI2CWave, 400, "rgba(124,246,255,0.95)", tOffset * 1.2, windowSec);
      drawWaveformAnimated("canvas3", generateSquareWave, 115200, "rgba(176,140,255,0.95)", tOffset * 10.0, windowSec);
      drawWaveformAnimated("canvas4", (t) => Math.sin(2 * Math.PI * 20000 * t), 20000, "rgba(255,204,102,0.95)", tOffset * 2.8, windowSec);

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  startMultiScopeMoving();
})();
