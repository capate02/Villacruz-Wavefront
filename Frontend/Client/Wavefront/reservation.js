(() => {
  const API = window.WavefrontApi.base;
  const root = document.getElementById("page-content");
  const money = value => "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const localDate = offset => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  };
  const defaultCheckIn = localDate(1);
  const defaultCheckOut = localDate(2);
  let roomTypes = [];
  let selectedRoom = null;
  let entranceFeeAdult = 0;
  let entranceFeeChild = 0;
  let inventoryController = null;
  let inventoryRequestId = 0;
  let currentBookingStep = 1;

  function canBookRoom(room) {
    return Number(room.available_units) > 0 && room.price_per_night !== null && Number.isFinite(Number(room.price_per_night)) && room.max_guests !== null && Number.isFinite(Number(room.max_guests));
  }

  function roomRateLabel(room) {
    return room.rate_unit === "day" ? "/ day" : "/ night";
  }

  function totalForStay(room, units, guests) {
    return Number(room.price_per_night) * units + entranceFeeTotal(guests);
  }

  function entranceFeeTotal(guests) {
    return entranceFeeAdult * guests.adults + entranceFeeChild * guests.children;
  }

  function setBookingStep(step, scroll = false) {
    currentBookingStep = step;
    document.querySelectorAll("[data-booking-step]").forEach(button => {
      const buttonStep = Number(button.dataset.bookingStep);
      button.classList.toggle("active", buttonStep === step);
      button.classList.toggle("complete", buttonStep < step);
      if (buttonStep === step) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    if (!scroll) return;
    const targets = { 1: "booking-dates", 2: "booking-rooms", 3: "booking-guest-details" };
    const target = targets[step] && document.getElementById(targets[step]);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function banner(kicker, title, copy, note) {
    return '<section class="hero"><div class="hero-copy"><div class="eyebrow">' + kicker + '</div><h2>' + title + '</h2><p>' + copy + '</p></div><div class="hero-note">' + note + '</div></section>';
  }

  root.innerHTML = banner("Make a Reservation", "Book Your Stay", "Relax in a beachfront paradise and create unforgettable moments at Wavefront.", "Sun. Sea.<br>Sand. Memories.") +
    '<div class="grid reservation-layout"><div class="stack">' +
    '<section class="card" id="booking-dates"><div class="stepper" role="group" aria-label="Reservation steps"><button class="step active" type="button" data-booking-step="1" aria-current="step">1　Select dates</button><button class="step" type="button" data-booking-step="2">2　Choose room</button><button class="step" type="button" data-booking-step="3">3　Guest details</button><button class="step" type="button" data-booking-step="4">4　Payment</button></div><h3>Choose your stay dates</h3><p class="muted">Available room types and prices are loaded from the resort database.</p><div class="form-grid"><label class="field">Check-in<input id="checkin" type="date" min="' + localDate(0) + '" value="' + defaultCheckIn + '" required></label><label class="field">Check-out<input id="checkout" type="date" min="' + localDate(1) + '" value="' + defaultCheckOut + '" required></label><label class="field">Adults<select id="adult-count"><option value="1">1 adult</option><option value="2" selected>2 adults</option><option value="3">3 adults</option><option value="4">4 adults</option><option value="5">5 adults</option><option value="6">6 adults</option><option value="8">8 adults</option></select></label><label class="field">Children<select id="child-count"><option value="0" selected>0 children</option><option value="1">1 child</option><option value="2">2 children</option><option value="3">3 children</option><option value="4">4 children</option></select></label></div></section>' +
    '<section class="card" id="booking-rooms"><div class="section-head"><div><h3>Choose a Room or Villa</h3><span class="muted">Availability is shown for your dates. Cottage rates are per day; entrance fees are ₱20 per adult and ₱10 per child.</span></div><select class="search" id="room-sort" style="width:auto"><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div><div class="room-grid" id="room-grid"><p class="muted">Loading rooms…</p></div></section>' +
    '<section class="card" id="booking-guest-details"><h3>Guest Details</h3><p class="muted" id="customer-profile"></p><label class="field">Special requests (optional)<textarea id="special-requests" maxlength="2000" rows="3" placeholder="Tell the resort about any requests for your stay."></textarea></label></section></div>' +
    '<aside class="stack"><section class="card"><div class="section-head"><h3>▦ Your Reservation Summary</h3></div><div class="photo" id="summary-photo"><span class="photo-label">Choose a room</span></div><h4 id="summary-room">No room selected</h4><p class="muted">Wavefront Beach Resort</p><ul class="row-list"><li>Check-in <b id="summary-checkin">—</b></li><li>Check-out <b id="summary-checkout">—</b></li><li>Duration <b id="summary-nights">—</b></li><li>Guests <b id="summary-guests">2 adults, 0 children</b></li><li>Rate <b id="summary-rate">—</b></li><li>Entrance fees (₱20/adult, ₱10/child) <b id="summary-entrance-fee">₱0</b></li></ul><div class="summary-total"><span>Total</span><span id="summary-total">—</span></div><button class="btn full" id="continue-booking" type="button" disabled>Continue to Payment →</button><p class="reservation-blocker muted" id="reservation-blocker" role="status" aria-live="polite"></p></section><section class="card"><h3>Payment & verification</h3><p class="muted">Pay the required 30% deposit or pay in full. GCash payments are confirmed by PayMongo; bank transfers and cash payments are verified by resort staff.</p><ul class="row-list"><li>✓ GCash</li><li>✓ Bank transfer (BPI, BDO, Metrobank, UnionBank, Maya)</li><li>✓ Cash at the resort front desk</li></ul></section></aside></div>' +
    '<div class="modal-backdrop" id="booking-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="booking-title"><button class="modal-close" type="button" aria-label="Close">×</button><div class="eyebrow" style="text-align:center">Wavefront Beach Resort</div><h2 id="booking-title">Complete Your Reservation</h2><p class="muted" id="modal-room-summary" style="text-align:center"></p><form id="booking-form"><div class="card" style="margin:12px 0"><h3>Payment amount</h3><label class="switch-row"><span>Pay 30% deposit <strong id="deposit-value"></strong></span><input type="radio" name="pay-amount" value="deposit" checked></label><label class="switch-row"><span>Pay in full <strong id="full-value"></strong></span><input type="radio" name="pay-amount" value="full"></label></div><h3>Payment method</h3><div class="payment-methods"><button type="button" class="payment-choice selected" data-method="gcash"><span class="payment-logo gcash">G</span> GCash</button><button type="button" class="payment-choice" data-method="bank_transfer"><span class="payment-logo bank">₱</span> Bank Transfer / Maya</button><button type="button" class="payment-choice" data-method="cash"><span class="payment-logo cash">₱</span> Cash at Resort</button></div><label class="field" id="payment-reference-field">Bank transfer reference number<input id="payment-reference" minlength="4" maxlength="100" autocomplete="off" placeholder="Enter the bank transfer or Maya reference"></label><p class="muted" id="payment-help">PayMongo will open a secure GCash checkout page. Your reservation confirms after PayMongo reports the payment.</p><button class="btn full" type="submit">Submit Reservation</button></form></section></div>';

  function token() {
    try { return localStorage.getItem("wf_token"); } catch { return null; }
  }

  function getNights() {
    const start = new Date(document.getElementById("checkin").value + "T00:00:00Z");
    const end = new Date(document.getElementById("checkout").value + "T00:00:00Z");
    const count = Math.round((end - start) / 86400000);
    return Number.isFinite(count) && count > 0 ? count : 0;
  }

  function guestCount() {
    return {
      adults: Number(document.getElementById("adult-count").value),
      children: Number(document.getElementById("child-count").value)
    };
  }

  function renderSummary() {
    const stayNights = getNights();
    const guests = guestCount();
    document.getElementById("summary-room").textContent = selectedRoom?.room_name || "No room selected";
    document.getElementById("summary-photo").dataset.photoLabel = (selectedRoom?.room_name || "").toLowerCase();
    document.getElementById("summary-rate").textContent = selectedRoom && selectedRoom.price_per_night !== null ? money(selectedRoom.price_per_night) + " " + roomRateLabel(selectedRoom) : "—";
    document.getElementById("summary-entrance-fee").textContent = money(entranceFeeTotal(guests));
    document.getElementById("summary-total").textContent = selectedRoom && stayNights && selectedRoom.price_per_night !== null ? money(totalForStay(selectedRoom, stayNights, guests)) : "—";
    const durationUnit = selectedRoom?.rate_unit === "day" ? "day" : "night";
    document.getElementById("summary-nights").textContent = stayNights ? stayNights + (stayNights === 1 ? " " + durationUnit : " " + durationUnit + "s") : "Choose valid dates";
    document.getElementById("summary-guests").textContent = guests.adults + " adults, " + guests.children + " children";
    document.getElementById("summary-checkin").textContent = document.getElementById("checkin").value || "—";
    document.getElementById("summary-checkout").textContent = document.getElementById("checkout").value || "—";
    const canContinue = Boolean(selectedRoom && canBookRoom(selectedRoom) && stayNights);
    document.getElementById("continue-booking").disabled = !canContinue;
    const blocker = document.getElementById("reservation-blocker");
    const stockedTypes = roomTypes.filter(room => Number(room.available_units) > 0);
    if (!stayNights) {
      blocker.textContent = "Choose a check-out date after check-in to continue.";
    } else if (canContinue) {
      blocker.textContent = "Your cottage is selected. Continue to choose a payment option.";
    } else if (stockedTypes.length && !stockedTypes.some(canBookRoom)) {
      const unitCount = stockedTypes.reduce((sum, room) => sum + Number(room.total_units || 0), 0);
      blocker.textContent = "The " + unitCount + " listed cottages need confirmed rates and guest limits before online checkout can continue.";
    } else if (stockedTypes.length) {
      blocker.textContent = "Select an available cottage to continue.";
    } else {
      blocker.textContent = roomTypes.length ? "No cottages are available for these dates and guest count." : "Loading cottage availability…";
    }
  }

  function roomCard(room) {
    const rateText = room.price_per_night === null ? "Rate pending" : money(room.price_per_night);
    const guestText = room.max_guests === null ? "Guest limit to be confirmed" : "Up to " + room.max_guests + " guests";
    const available = Number(room.available_units || 0);
    const total = Number(room.total_units || 0);
    const inventoryText = total === 0 ? "No units registered" : available + " of " + total + " units available";
    const canSelect = available > 0;
    const actionText = available < 1 ? (total === 0 ? "Inventory not set up" : "Fully booked for these dates") : "Select Cottage";
    return '<article class="room-card ' + (selectedRoom?.room_type_id === room.room_type_id ? 'selected' : '') + '" data-room-type="' + room.room_type_id + '"><div class="photo" data-photo-label="' + escapeHtml(room.room_name).toLowerCase() + '"><span class="photo-label">' + escapeHtml(room.view_label || room.bed_info || "Available") + '</span></div><h4>' + escapeHtml(room.room_name) + '</h4><div class="meta">🛏 ' + escapeHtml(room.bed_info || "Room details") + '　·　♙ ' + escapeHtml(guestText) + (room.area_sqm ? '　·　▣ ' + room.area_sqm + ' m²' : '') + '</div><p class="muted">' + escapeHtml(room.description || "Comfortable accommodation at Wavefront Beach Resort.") + '</p><div class="meta">' + escapeHtml(Array.isArray(room.amenities) ? room.amenities.join(" · ") : room.view_label || "Resort amenities") + '</div><div class="section-head"><strong class="price">' + rateText + '</strong><small>' + roomRateLabel(room) + ' · ' + escapeHtml(inventoryText) + '</small></div><button class="btn full select-room" type="button" ' + (canSelect ? '' : 'disabled') + '>' + actionText + '</button></article>';
  }

  async function loadRooms() {
    const requestId = ++inventoryRequestId;
    if (inventoryController) inventoryController.abort();
    inventoryController = new AbortController();
    const start = document.getElementById("checkin").value;
    const end = document.getElementById("checkout").value;
    const guests = guestCount();
    const grid = document.getElementById("room-grid");
    if (!getNights()) {
      grid.innerHTML = '<p class="muted">Check-out must be after check-in.</p>';
      selectedRoom = null;
      renderSummary();
      return;
    }
    grid.innerHTML = '<p class="muted">Checking available rooms…</p>';
    try {
      const query = new URLSearchParams({ checkIn: start, checkOut: end, adults: guests.adults, children: guests.children });
      const response = await fetch(API + "/resorts/wavefront/room-types?" + query, { cache: "no-store", signal: inventoryController.signal });
      const data = await response.json();
      if (requestId !== inventoryRequestId) return;
      if (!response.ok) throw new Error(data.message || "Could not load available rooms.");
      roomTypes = data.roomTypes || [];
      entranceFeeAdult = Number(roomTypes[0]?.entrance_fee_adult ?? roomTypes[0]?.entrance_fee_per_guest ?? 0);
      entranceFeeChild = Number(roomTypes[0]?.entrance_fee_child ?? entranceFeeAdult);
      if (!roomTypes.length) {
        selectedRoom = null;
        grid.innerHTML = '<p class="muted">No rooms are available for these dates and guest count. Please choose different dates or contact Wavefront.</p>';
        renderSummary();
        return;
      }
      if (!roomTypes.some(room => room.room_type_id === selectedRoom?.room_type_id && canBookRoom(room))) selectedRoom = roomTypes.find(canBookRoom) || null;
      const sort = document.getElementById("room-sort").value;
      roomTypes.sort((a, b) => {
        const aRate = a.price_per_night === null ? (sort === "high" ? -Infinity : Infinity) : a.price_per_night;
        const bRate = b.price_per_night === null ? (sort === "high" ? -Infinity : Infinity) : b.price_per_night;
        return sort === "high" ? bRate - aRate : aRate - bRate;
      });
      grid.innerHTML = roomTypes.map(roomCard).join("");
      grid.querySelectorAll(".room-card .select-room:not(:disabled)").forEach(button => button.addEventListener("click", selectCard));
      if (currentBookingStep === 1) setBookingStep(2);
      renderSummary();
    } catch (error) {
      if (error.name === "AbortError" || requestId !== inventoryRequestId) return;
      selectedRoom = null;
      grid.innerHTML = '<p class="muted">' + escapeHtml(error.message) + '</p>';
      renderSummary();
    }
  }

  function selectCard(event) {
    const card = event.currentTarget.closest(".room-card");
    selectedRoom = roomTypes.find(room => room.room_type_id === Number(card.dataset.roomType));
    document.getElementById("room-grid").innerHTML = roomTypes.map(roomCard).join("");
    document.querySelectorAll(".room-card .select-room:not(:disabled)").forEach(button => button.addEventListener("click", selectCard));
    setBookingStep(3);
    renderSummary();
  }

  try {
    const user = JSON.parse(localStorage.getItem("wf_user") || "null");
    document.getElementById("customer-profile").textContent = user?.fullName
      ? "Booking as " + user.fullName + (user.email ? " · " + user.email : "")
      : "Your signed-in account will be used for this reservation.";
  } catch { /* local storage may be unavailable */ }

  ["checkin", "checkout", "adult-count", "child-count"].forEach(id => document.getElementById(id).addEventListener("change", () => {
    setBookingStep(1);
    loadRooms();
  }));
  document.getElementById("room-sort").addEventListener("change", () => {
    const sort = document.getElementById("room-sort").value;
    roomTypes.sort((a, b) => {
      const aRate = a.price_per_night === null ? (sort === "high" ? -Infinity : Infinity) : a.price_per_night;
      const bRate = b.price_per_night === null ? (sort === "high" ? -Infinity : Infinity) : b.price_per_night;
      return sort === "high" ? bRate - aRate : aRate - bRate;
    });
    document.getElementById("room-grid").innerHTML = roomTypes.map(roomCard).join("");
    document.querySelectorAll(".room-card .select-room:not(:disabled)").forEach(button => button.addEventListener("click", selectCard));
  });

  const modal = document.getElementById("booking-modal");
  function openPaymentStep() {
    if (!getNights()) {
      window.WavefrontUI.toast("Choose valid check-in and check-out dates first.");
      setBookingStep(1, true);
      return;
    }
    if (!selectedRoom || !canBookRoom(selectedRoom)) {
      window.WavefrontUI.toast("Select an available cottage before continuing.");
      setBookingStep(2, true);
      return;
    }
    if (!token()) {
      window.WavefrontUI.toast("Log in before making a reservation.");
      return;
    }
    const guests = guestCount();
    const total = totalForStay(selectedRoom, getNights(), guests);
    const unit = selectedRoom.rate_unit === "day" ? "day(s)" : "night(s)";
    document.getElementById("modal-room-summary").textContent = selectedRoom.room_name + " · includes " + money(entranceFeeTotal(guests)) + " entrance fees · " + money(total) + " for " + getNights() + " " + unit;
    document.getElementById("deposit-value").textContent = money(Math.ceil(total * .3));
    document.getElementById("full-value").textContent = money(total);
    modal.classList.add("open");
    setBookingStep(4);
  }

  document.getElementById("continue-booking").addEventListener("click", openPaymentStep);
  document.querySelectorAll("[data-booking-step]").forEach(button => button.addEventListener("click", () => {
    const step = Number(button.dataset.bookingStep);
    if (step === 1) {
      setBookingStep(1, true);
    } else if (step === 2) {
      if (!getNights()) {
        window.WavefrontUI.toast("Choose valid dates before selecting a cottage.");
        setBookingStep(1, true);
        return;
      }
      setBookingStep(2, true);
    } else if (step === 3) {
      if (!getNights()) {
        window.WavefrontUI.toast("Choose valid dates first.");
        setBookingStep(1, true);
      } else if (!selectedRoom || !canBookRoom(selectedRoom)) {
        window.WavefrontUI.toast("Select an available cottage first.");
        setBookingStep(2, true);
      } else {
        setBookingStep(3, true);
      }
    } else if (step === 4) {
      openPaymentStep();
    }
  }));

  function closePaymentStep() {
    modal.classList.remove("open");
    setBookingStep(3);
  }
  modal.querySelector(".modal-close").addEventListener("click", closePaymentStep);
  modal.addEventListener("click", event => { if (event.target === modal) closePaymentStep(); });
  function selectedPaymentMethod() {
    return document.querySelector(".payment-choice.selected").dataset.method;
  }

  function syncPaymentMethod() {
    const method = selectedPaymentMethod();
    const isGcash = method === "gcash";
    const isBankTransfer = method === "bank_transfer";
    const referenceField = document.getElementById("payment-reference-field");
    const referenceInput = document.getElementById("payment-reference");
    referenceField.hidden = !isBankTransfer;
    referenceField.style.display = isBankTransfer ? "" : "none";
    referenceInput.disabled = !isBankTransfer;
    referenceInput.required = isBankTransfer;
    document.getElementById("payment-help").textContent = isGcash
      ? "PayMongo will open a secure GCash checkout page. Your reservation confirms after PayMongo reports the payment."
      : isBankTransfer
        ? "Transfer to the resort’s official bank or Maya account, then enter your transaction reference for staff verification."
        : "Pay the selected deposit or full amount in cash at the resort front desk. Staff will verify receipt before confirming your reservation.";
    document.querySelector('#booking-form [type="submit"]').textContent = isGcash
      ? "Continue to GCash Checkout"
      : isBankTransfer ? "Submit Bank Transfer Reservation" : "Submit Cash Reservation";
  }

  document.querySelectorAll(".payment-choice").forEach(button => button.addEventListener("click", () => {
    document.querySelectorAll(".payment-choice").forEach(item => item.classList.remove("selected"));
    button.classList.add("selected");
    syncPaymentMethod();
  }));
  syncPaymentMethod();
  document.getElementById("booking-form").addEventListener("submit", async event => {
    event.preventDefault();
    const submit = event.currentTarget.querySelector('[type="submit"]');
    submit.disabled = true;
    submit.textContent = "Submitting…";
    const guests = guestCount();
    const paymentMethod = selectedPaymentMethod();
    try {
      const response = await fetch(API + "/reservations/wavefront", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() },
        body: JSON.stringify({
          roomTypeId: selectedRoom.room_type_id,
          checkIn: document.getElementById("checkin").value,
          checkOut: document.getElementById("checkout").value,
          adults: guests.adults,
          children: guests.children,
          paymentOption: document.querySelector('input[name="pay-amount"]:checked').value,
          paymentMethod,
          referenceNumber: paymentMethod === "bank_transfer" ? document.getElementById("payment-reference").value.trim() : "",
          specialRequests: document.getElementById("special-requests").value.trim()
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "The reservation could not be submitted.");
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      modal.classList.remove("open");
      window.WavefrontUI.toast(data.message + " Code: " + data.reservation.reservationCode + ". Amount submitted: " + money(data.reservation.amountDue) + ".");
      setTimeout(() => window.WavefrontUI.go("reservations"), 1400);
    } catch (error) {
      window.WavefrontUI.toast(error.message);
    } finally {
      submit.disabled = false;
      const method = selectedPaymentMethod();
      submit.textContent = method === "gcash" ? "Continue to GCash Checkout" : method === "bank_transfer" ? "Submit Bank Transfer Reservation" : "Submit Cash Reservation";
    }
  });

  renderSummary();
  loadRooms();
})();
