(function(){
  const slotGrid = document.getElementById("slotGrid");
  const slotHint = document.getElementById("slotHint");
  const sysLog = document.getElementById("sysLog");
  const formMsg = document.getElementById("formMsg");
  const toast = document.getElementById("toast");

  const inpName = document.getElementById("name");
  const inpPhone = document.getElementById("phone");
  const inpService = document.getElementById("service");
  const inpDate = document.getElementById("date");
  const inpSlot = document.getElementById("slot");

  const bookingForm = document.getElementById("bookingForm");
  const resetForm = document.getElementById("resetForm");

  const toggleAdmin = document.getElementById("toggleAdmin");
  const adminPanel = document.getElementById("adminPanel");

  const dbTable = document.getElementById("dbTable");
  const recCount = document.getElementById("recCount");
  const blkCount = document.getElementById("blkCount");
  const clearAll = document.getElementById("clearAll");
  const exportCsv = document.getElementById("exportCsv");

  // Demo slots
  const slots = [
    "10:00 AM","10:30 AM","11:00 AM","11:30 AM",
    "12:00 PM","12:30 PM","01:00 PM","01:30 PM",
    "02:00 PM","02:30 PM","03:00 PM","03:30 PM"
  ];

  // Storage keys
  const KEY_BOOKINGS = "salon_bookings_v1";
  let blocked = 0;

  function loadDB(){
    try { return JSON.parse(localStorage.getItem(KEY_BOOKINGS) || "[]"); }
    catch { return []; }
  }
  function saveDB(db){
    localStorage.setItem(KEY_BOOKINGS, JSON.stringify(db));
  }

  function showToast(text){
    if(!toast) return;
    toast.textContent = text;
    toast.classList.add("show");
    setTimeout(()=> toast.classList.remove("show"), 1100);
  }

  function log(text){
    if(sysLog) sysLog.textContent = `log: ${text}`;
  }

  function setCounts(db){
    if(recCount) recCount.textContent = String(db.length);
    if(blkCount) blkCount.textContent = String(blocked);
  }

  function renderAdmin(){
    const db = loadDB();
    setCounts(db);

    if(!dbTable) return;
    if(db.length === 0){
      dbTable.textContent = "(DB empty)";
      return;
    }

    const last = db.slice(-18);
    dbTable.textContent = last.map((r,i)=>{
      return `${String(db.length - (last.length - i)).padStart(3,"0")} | ${r.date} ${r.slot} | ${r.name.padEnd(10)} | ${r.phone.padEnd(12)} | ${r.service}`;
    }).join("\n");

    dbTable.scrollTop = dbTable.scrollHeight;
  }

  function isBooked(date, slot){
    const db = loadDB();
    return db.some(r => r.date === date && r.slot === slot);
  }

  function drawSlots(){
    if(!slotGrid) return;
    slotGrid.innerHTML = "";

    const date = inpDate?.value;
    if(!date){
      slotHint && (slotHint.textContent = "Select a date first");
      log("waiting for date selection...");
      return;
    }

    slotHint && (slotHint.textContent = "Click an available slot");
    log(`loaded schedule for ${date}`);

    slots.forEach((s)=>{
      const div = document.createElement("div");
      div.className = "slot";
      div.innerHTML = `<div class="mono">${s}</div><small>${isBooked(date,s) ? "Unavailable" : "Available"}</small>`;

      if(isBooked(date,s)){
        div.classList.add("is-booked");
      }else{
        div.addEventListener("click", ()=>{
          document.querySelectorAll(".slot.is-selected").forEach(el=> el.classList.remove("is-selected"));
          div.classList.add("is-selected");
          inpSlot.value = s;
          formMsg.textContent = `slot selected: ${date} • ${s}`;
        });
      }
      slotGrid.appendChild(div);
    });
  }

  // Set today default
  if(inpDate){
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth()+1).padStart(2,"0");
    const dd = String(today.getDate()).padStart(2,"0");
    inpDate.value = `${yyyy}-${mm}-${dd}`;
  }

  inpDate?.addEventListener("change", ()=>{
    inpSlot.value = "";
    formMsg.textContent = "";
    drawSlots();
    renderAdmin();
  });

  bookingForm?.addEventListener("submit", (e)=>{
    e.preventDefault();

    const name = inpName.value.trim();
    const phone = inpPhone.value.trim();
    const service = inpService.value;
    const date = inpDate.value;
    const slot = inpSlot.value;

    if(!slot){
      formMsg.textContent = "ERROR: select a slot first";
      return;
    }

    if(!/^\d{10}$/.test(phone)){
      formMsg.textContent = "ERROR: phone must be 10 digits";
      return;
    }

    // double booking check
    if(isBooked(date, slot)){
      blocked++;
      formMsg.textContent = "BLOCKED: slot already booked";
      showToast("Slot already booked");
      renderAdmin();
      drawSlots();
      return;
    }

    const db = loadDB();
    db.push({ name, phone, service, date, slot, ts: new Date().toISOString() });
    saveDB(db);

    formMsg.textContent = "OK: booking confirmed!";
    showToast("Booked ✅");
    log(`booking saved → ${date} ${slot} (${service})`);

    // reset only slot selection
    inpSlot.value = "";
    document.querySelectorAll(".slot.is-selected").forEach(el=> el.classList.remove("is-selected"));

    renderAdmin();
    drawSlots();
  });

  resetForm?.addEventListener("click", ()=>{
    inpSlot.value = "";
    formMsg.textContent = "";
    document.querySelectorAll(".slot.is-selected").forEach(el=> el.classList.remove("is-selected"));
    log("form reset");
  });

  toggleAdmin?.addEventListener("click", ()=>{
    adminPanel.classList.toggle("hidden");
    renderAdmin();
  });

  clearAll?.addEventListener("click", ()=>{
    localStorage.removeItem(KEY_BOOKINGS);
    blocked = 0;
    inpSlot.value = "";
    formMsg.textContent = "DB cleared";
    showToast("Cleared");
    log("database cleared");
    renderAdmin();
    drawSlots();
  });

  exportCsv?.addEventListener("click", ()=>{
    const db = loadDB();
    if(db.length === 0){
      showToast("No records");
      log("no records → export aborted");
      return;
    }

    const header = "name,phone,service,date,slot,timestamp\n";
    const lines = db.map(r => `"${r.name}","${r.phone}","${r.service}","${r.date}","${r.slot}","${r.ts}"`).join("\n");
    const csv = header + lines;

    const blob = new Blob([csv], { type:"text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "salon_bookings.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();

    showToast("CSV exported");
    log("exported CSV");
  });

  // init
  drawSlots();
  renderAdmin();
})();
