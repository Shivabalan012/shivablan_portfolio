(function () {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const car = document.getElementById("car");
  const obstacle = document.getElementById("obstacle");
  const txLog = document.getElementById("txLog");
  const sysLog = document.getElementById("sysLog");

  const btLink = document.getElementById("btLink");
  const modeEl = document.getElementById("mode");
  const distEl = document.getElementById("dist");
  const safetyEl = document.getElementById("safety");

  const btnObstacle = document.getElementById("btnObstacle");
  const btnReset = document.getElementById("btnReset");

  const buttons = document.querySelectorAll(".padBtn");

  // simulation state
  let x = 40;      // px
  let y = 160;     // px
  let heading = 0; // deg
  let obstacleOn = false;

  function log(line) {
    if (!txLog) return;
    const ts = new Date().toLocaleTimeString();
    txLog.textContent += `\n[${ts}] ${line}`;
    txLog.scrollTop = txLog.scrollHeight;
  }

  // simple "packet"
  // HC-05 UART: TX -> "CMD:F\n" etc
  function sendCmd(cmd) {
    const map = { F:"FORWARD", B:"BACK", L:"LEFT", R:"RIGHT", S:"STOP" };
    const label = map[cmd] || cmd;

    log(`BT_TX (HC-05): "CMD:${cmd}"  // ${label}`);

    if (sysLog) sysLog.textContent = `log: sent ${label} • linux python app • mraa gpio`;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function setCar() {
    if (!car) return;
    car.style.left = `${x}px`;
    car.style.top = `${y}px`;
    car.style.transform = `rotate(${heading}deg)`;
  }

  // distance calc to obstacle (rough)
  function calcDistanceCm() {
    if (!obstacleOn || !car || !obstacle) return null;

    // obstacle center
    const ox = obstacle.offsetLeft + obstacle.offsetWidth / 2;
    const oy = obstacle.offsetTop + obstacle.offsetHeight / 2;

    // car front center approx
    const cx = x + 24;
    const cy = y + 15;

    const dx = ox - cx;
    const dy = oy - cy;
    const pxDist = Math.sqrt(dx*dx + dy*dy);

    // 1px ~ 0.3 cm (tuned for demo)
    return Math.max(0, Math.round(pxDist * 0.3));
  }

  function updateDistance() {
    const d = calcDistanceCm();
    if (distEl) distEl.textContent = (d == null) ? "-- cm" : `${d} cm`;

    if (d != null && d < 10) {
      // auto-stop
      if (modeEl) modeEl.textContent = "SAFETY";
      if (safetyEl) safetyEl.textContent = "AUTO-STOP";
      sendCmd("S");
      log(`ULTRASONIC: distance=${d}cm (<10cm) => AUTO STOP`);
      if (sysLog) sysLog.textContent = `log: obstacle ${d}cm • auto-stop triggered`;
      return true;
    } else {
      if (modeEl) modeEl.textContent = "MANUAL";
      if (safetyEl) safetyEl.textContent = "ARMED";
      return false;
    }
  }

  function step(cmd) {
    // if obstacle triggers, stop movement
    if (updateDistance()) return;

    const move = 16; // step px
    if (cmd === "F") {
      y -= move; heading = 0;
    } else if (cmd === "B") {
      y += move; heading = 180;
    } else if (cmd === "L") {
      x -= move; heading = -90;
    } else if (cmd === "R") {
      x += move; heading = 90;
    } else if (cmd === "S") {
      // stop only
    }

    x = clamp(x, 6, 340);
    y = clamp(y, 6, 200);

    setCar();
    updateDistance();
  }

  buttons.forEach((b) => {
    b.addEventListener("click", () => {
      const cmd = b.getAttribute("data-cmd");
      if (!cmd) return;

      sendCmd(cmd);
      step(cmd);
    });
  });

  // Keyboard support (optional)
  document.addEventListener("keydown", (e) => {
    const keyMap = {
      ArrowUp: "F",
      ArrowDown: "B",
      ArrowLeft: "L",
      ArrowRight: "R",
      " ": "S",
      Spacebar: "S",
    };
    const cmd = keyMap[e.key];
    if (!cmd) return;
    e.preventDefault();
    sendCmd(cmd);
    step(cmd);
  });

  btnObstacle?.addEventListener("click", () => {
    obstacleOn = !obstacleOn;
    if (obstacle) obstacle.style.display = obstacleOn ? "block" : "none";
    log(`OBSTACLE: ${obstacleOn ? "ENABLED" : "DISABLED"}`);
    updateDistance();
  });

  btnReset?.addEventListener("click", () => {
    x = 40; y = 160; heading = 0;
    setCar();
    if (txLog) txLog.textContent = "ready: press buttons to send commands...";
    updateDistance();
    log("RESET: car position + log cleared");
  });

  // init
  if (btLink) btLink.textContent = "HC-05: CONNECTED";
  setCar();
  updateDistance();
})();
