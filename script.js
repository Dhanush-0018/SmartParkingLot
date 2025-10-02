// ==== CONFIG ====
const ESP32_IP = "10.67.9.107";           // your ESP32 IP
const ENDPOINTS = [`http://${ESP32_IP}/`];
const INVERT_SEMANTICS = false;           // flip to true if 1=true means FREE instead of OCCUPIED
const POLL_MS = 3000;

// ==== BOOKING STORAGE ====
const BOOKING_KEY = 'parkingBookings';
let bookings = JSON.parse(localStorage.getItem(BOOKING_KEY) || '[]');

// ==== ELEMENTS ====
const statusEl = document.getElementById("status");
const slotsEl  = document.getElementById("slots");

// Optional: show raw JSON for debugging (uncomment next line and add a <pre id="raw"></pre> in HTML if you want)
// const rawEl = document.getElementById("raw");

// ==== HELPERS ====
function isObject(v) { return v && typeof v === "object" && !Array.isArray(v); }

// Decide occupied/free from many possible encodings
function isOccupied(raw) {
  // normalize primitives
  if (typeof raw === "boolean") return raw;            // true = occupied
  if (typeof raw === "number") return raw !== 0;       // 0 = free, non-zero = occupied
  if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    if (s === "occupied" || s === "occ" || s === "busy") return true;
    if (s === "free" || s === "empty" || s === "vacant" || s === "avail") return false;
    if (s === "1" || s === "true" ) return true;
    if (s === "0" || s === "false") return false;
  }
  // default fallback
  return !!raw;
}

// If your hardware semantics are opposite (e.g., 1 = FREE), flip here
function applySemantics(occ) {
  return INVERT_SEMANTICS ? !occ : occ;
}

// Extract slot keys in order: slot1, slot2, ...
function getOrderedSlotKeys(data) {
  // Case-insensitive keys that start with "slot" followed by a number
  const keys = Object.keys(data).filter(k => /^slot\d+$/i.test(k));
  return keys.sort((a, b) => {
    const na = parseInt(a.replace(/^\D+/,''));
    const nb = parseInt(b.replace(/^\D+/,''));
    return na - nb;
  });
}

function render(data) {
  slotsEl.innerHTML = "";

  // rawEl && (rawEl.textContent = JSON.stringify(data, null, 2)); // for debugging

  // If data is an array, assume indices are slots
  if (Array.isArray(data)) {
    data.forEach((v, i) => {
      const occ = applySemantics(isOccupied(v));
      addSlotCard(i + 1, occ);
    });
    return;
  }

  if (isObject(data)) {
    const keys = getOrderedSlotKeys(data);
    if (keys.length) {
      keys.forEach((k, idx) => {
        const occ = applySemantics(isOccupied(data[k]));
        addSlotCard(idx + 1, occ);
      });
    } else {
      // No slotN keys found — render any boolean/number-like entries
      let idx = 1;
      for (const [k, v] of Object.entries(data)) {
        const occ = applySemantics(isOccupied(v));
        addSlotCard(k || idx, occ);
        idx++;
      }
    }
    return;
  }

  // Unknown shape
  addSlotCard("?", false);
}

function addSlotCard(label, occupied) {
  const el = document.createElement("div");
  el.className = "slot";
  
  const isBooked = bookings.includes(label);
  const isAvailable = !occupied && !isBooked;
  
  el.innerHTML = `
    <h3>Slot ${label}</h3>
    <div class="badge ${occupied ? "bad" : isBooked ? "booked" : "ok"}">
      ${occupied ? "Occupied" : isBooked ? "Booked" : "Free"}
    </div>
    <div class="updated">updated ${new Date().toLocaleTimeString()}</div>
    <button class="book-btn ${isBooked ? "unbook" : "book"}" 
            onclick="${isBooked ? `unbookSlot(${label})` : `bookSlot(${label})`}"
            ${occupied ? 'disabled' : ''}>
      ${isBooked ? "Cancel Booking" : "Book Slot"}
    </button>
  `;
  slotsEl.appendChild(el);
}

async function fetchWithTimeout(url, ms = 5000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    return res;
  } catch (e) {
    clearTimeout(t);
    throw e;
  }
}

async function tryEndpoints() {
  let lastErr = null;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetchWithTimeout(url, 5000);
       if (!res.ok) throw new Error(`HTTP ${res.status} @ ${url}`);
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const body = ct.includes("application/json") ? await res.json() : JSON.parse(await res.text());
       statusEl.textContent = `Live ✓ (${url})`;
      render(body);
      return;
    } catch (e) {
      lastErr = e;
      // continue to next
    }
  }
  throw lastErr || new Error("All endpoints failed");
}

async function poll() {
  try {
    await tryEndpoints();
  } catch (err) {
    console.error(err);
     statusEl.textContent = `Offline: ${err.message}`;
  }
}

// ==== BOOKING FUNCTIONS ====
function bookSlot(slotNumber) {
  if (!bookings.includes(slotNumber)) {
    bookings.push(slotNumber);
    localStorage.setItem(BOOKING_KEY, JSON.stringify(bookings));
    
    // Find the slot element and update it
    const slotElements = document.querySelectorAll('.slot');
    slotElements.forEach(el => {
      if (el.querySelector('h3').textContent.includes(`Slot ${slotNumber}`)) {
        const badge = el.querySelector('.badge');
        const button = el.querySelector('.book-btn');
        
        badge.className = 'badge booked';
        badge.textContent = 'Booked';
        
        button.className = 'book-btn unbook';
        button.textContent = 'Cancel Booking';
        button.onclick = () => unbookSlot(slotNumber);
      }
    });
    
    showNotification(`Slot ${slotNumber} booked successfully!`, 'success');
  }
}

function unbookSlot(slotNumber) {
  const index = bookings.indexOf(slotNumber);
  if (index > -1) {
    bookings.splice(index, 1);
    localStorage.setItem(BOOKING_KEY, JSON.stringify(bookings));
    
    // Find the slot element and update it
    const slotElements = document.querySelectorAll('.slot');
    slotElements.forEach(el => {
      if (el.querySelector('h3').textContent.includes(`Slot ${slotNumber}`)) {
        const badge = el.querySelector('.badge');
        const button = el.querySelector('.book-btn');
        
        badge.className = 'badge ok';
        badge.textContent = 'Free';
        
        button.className = 'book-btn book';
        button.textContent = 'Book Slot';
        button.onclick = () => bookSlot(slotNumber);
      }
    });
    
    showNotification(`Booking for Slot ${slotNumber} cancelled!`, 'info');
  }
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.classList.add('show');
  }, 100);
  
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => {
      document.body.removeChild(notification);
    }, 300);
  }, 3000);
}

poll();
setInterval(poll, POLL_MS);