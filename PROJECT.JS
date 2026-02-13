// project1.js - POS UI cards + printer (3-point UART vs RS232)
(function () {
  function $(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  // ---------- POS UI (LEFT) ----------
  function renderPosCards() {
    const rowsEl = $("posRows");
    if (!rowsEl) return;

    rowsEl.innerHTML = `
      <div class="posCard" style="color: rgba(124,246,255,0.95);">
        <div class="posCard__title">
          <span class="posCard__dot"></span>
          UART
        </div>
        <div class="posCard__body">
          UART handles framing (start/stop bits)<br/>
          error checking (parity bits), <br/>
          baud rate configuration but operates at logic-level voltages (e.g., 3.3V or 5V).
        </div>
      </div>

      <div class="posCard" style="color: rgba(255,204,102,0.95);">
        <div class="posCard__title">
          <span class="posCard__dot"></span>
          RS-232
        </div>
        <div class="posCard__body">
          A UART cannot directly generate RS-232 voltage levels;<br/>
          it requires an RS-232 transceiver (e.g., MAX232) <br/>
         To convert logic-level signals to RS-232-compliant voltages.
        </div>
      </div>
    `;
  }

  // ---------- PRINTER (RIGHT) ----------
  function build3PointReceipt() {
    const d = new Date();
    const timeStr = d.toLocaleString();

    // ONLY 3 points as requested
    const lines = [
      " POS_CONSOLE :: THERMAL_PRINTER",
      "---------------------",
      `TIME: ${timeStr}`,
      "TOPIC: UART vs RS232",
      "---------------------",
      "NOTE: If printer expects RS232, TTL UART won't work.",
      "---------------------",
      "END",
      ""
    ];

    return lines;
  }

  async function printToReceipt(lines) {
    const receiptEl = $("posReceipt");
    if (!receiptEl) {
      console.error("posReceipt element missing. Check id='posReceipt'");
      return;
    }

    receiptEl.textContent = "";
    receiptEl.classList.add("is-printing");

    for (const line of lines) {
      for (let i = 0; i < line.length; i++) {
        receiptEl.textContent += line[i];
        await sleep(10);
      }
      receiptEl.textContent += "\n";
      await sleep(55);
      receiptEl.parentElement?.scrollTo?.(0, receiptEl.scrollHeight);
    }

    receiptEl.classList.remove("is-printing");
  }

  function wireButtons() {
    const printBtn = $("printBtn");
    const clearBtn = $("clearPrintBtn");
    const receiptEl = $("posReceipt");

    printBtn?.addEventListener("click", () => {
      printToReceipt(build3PointReceipt());
    });

    clearBtn?.addEventListener("click", () => {
      if (receiptEl) receiptEl.textContent = "";
    });
  }

  // ---------- START ----------
  document.addEventListener("DOMContentLoaded", () => {
    renderPosCards();
    wireButtons();

    // auto print once
    setTimeout(() => {
      printToReceipt(build3PointReceipt());
    }, 600);
  });
})();
