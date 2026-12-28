(() => {
  const API = window.WavefrontApi.base;
  const money = value => "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const localDate = offset => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  };
  const checkInInput = document.getElementById("villa-checkin");
  const checkOutInput = document.getElementById("villa-checkout");
  const adultsInput = document.getElementById("villa-adults");
  const childrenInput = document.getElementById("villa-children");
  const cottageGrid = document.getElementById("cottage-grid");
  const sortInput = document.getElementById("villa-sort");
  const dialog = document.getElementById("reservation-modal");
  const form = document.getElementById("reservation-payment-form");
  let roomTypes = [];
  let selectedRoom = null;
  let entranceFeePerGuest = 0;
  let inventoryController = null;
  let inventoryRequestId = 0;

  function canBookRoom(room) {
    const guests = getGuests();
    const withinCapacity = room.max_guests === null || Number(room.max_guests) >= guests.adults + guests.children;
    return Number(room.available_units) > 0 && room.price_per_night !== null && Number.isFinite(Number(room.price_per_night)) && withinCapacity;
  }

  function rateLabel(room) {
    return room.rate_unit === "day" ? "/ day" : "/ night";
  }

  function entranceFeeForGuests(guests) {
    return entranceFeePerGuest * (guests.adults + guests.children);
  }

  function totalForStay(room, units, guests) {
    return Number(room.price_per_night) * units + entranceFeeForGuests(guests);
  }

  checkInInput.min = localDate(0);
  checkOutInput.min = localDate(1);
  checkInInput.value = localDate(1);
  checkOutInput.value = localDate(2);

  function toast(message) {
    const element = document.getElementById("toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.villaToastTimer);
    window.villaToastTimer = setTimeout(() => element.classList.remove("show"), 3500);
  }

  function getNights() {
    const start = new Date(checkInInput.value + "T00:00:00Z");
    const end = new Date(checkOutInput.value + "T00:00:00Z");
    const nights = Math.round((end - start) / 86400000);
    return Number.isFinite(nights) && nights > 0 ? nights : 0;
  }

  function getGuests() {
    const adults = Number(adultsInput.value);
    const children = Number(childrenInput.value);
    return { adults, children };
  }

  function updateSummary() {
    const nights = getNights();
    const guests = getGuests();
    document.getElementById("entrance-note").textContent = "Entrance is ₱250 per guest. Confirm current fees with the resort before arrival.";
    document.getElementById("summary-cottage").textContent = selectedRoom?.room_name || "No room or rental selected";
    document.getElementById("summary-entrance-fee").textContent = money(entranceFeeForGuests(guests));
    document.getElementById("summary-total").textContent = selectedRoom && nights && selectedRoom.price_per_night !== null ? money(totalForStay(selectedRoom, nights, guests)) : "—";
    document.getElementById("summary-checkin").textContent = checkInInput.value || "—";
    document.getElementById("summary-checkout").textContent = checkOutInput.value || "—";
    const durationUnit = selectedRoom?.rate_unit === "day" ? "day" : "night";
    document.getElementById("summary-nights").textContent = nights ? `${nights} ${durationUnit}${nights === 1 ? "" : "s"}` : "Choose valid dates";
    document.getElementById("summary-guests").textContent = `${guests.adults} adults, ${guests.children} children`;
    document.getElementById("reservation-picked").textContent = selectedRoom
      ? `${selectedRoom.room_name} · ${money(selectedRoom.price_per_night)} ${rateLabel(selectedRoom)} · entrance fee ${money(entranceFeeForGuests(guests))}`
      : "Choose an available room or rental to continue.";
    document.getElementById("open-reservation-modal").disabled = !selectedRoom || !canBookRoom(selectedRoom) || !nights;
  }

  function renderRooms() {
    if (!roomTypes.length) {
      cottageGrid.innerHTML = '<p class="muted">No rooms or rentals match these dates and guest count. Try other dates or contact Villa Cruz.</p>';
      return;
    }
    const orderedRooms = [...roomTypes].sort((a, b) => {
      if (sortInput.value === "price-desc") return Number(b.price_per_night) - Number(a.price_per_night);
      if (sortInput.value === "price-asc") return Number(a.price_per_night) - Number(b.price_per_night);
      return Number(a.price_per_night) - Number(b.price_per_night);
    });
    cottageGrid.innerHTML = orderedRooms.map(room => {
      const bookable = canBookRoom(room);
      const rateText = room.price_per_night === null ? "Rate pending" : money(room.price_per_night);
      const guestText = room.max_guests === null ? "Guest limit to be confirmed" : `Up to ${room.max_guests} guests`;
      const available = Number(room.available_units || 0);
      const total = Number(room.total_units || 0);
      const inventoryText = total === 0 ? "No units registered" : `${available} of ${total} units available`;
      const actionText = available < 1 ? (total === 0 ? "Inventory not set up" : "Fully booked for these dates") : bookable ? "Select Offer" : "Details pending";
      const photo = room.image_path || "/Client/Villacruz/assets/gallery/42.jpg";
      return `
      <article class="card cottage ${selectedRoom?.room_type_id === room.room_type_id ? "selected" : ""}" data-room-type="${room.room_type_id}">
        <div class="photo"><img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" src="${escapeHtml(photo)}" alt="${escapeHtml(room.room_name)} at Villa Cruz Nature’s Resort" loading="lazy"><span>${escapeHtml(room.view_label || "Villa Cruz Nature’s Resort")}</span></div>
        <h3>${escapeHtml(room.room_name)}</h3>
        <div class="meta">${escapeHtml(guestText)} · ${escapeHtml(inventoryText)}</div>
        <div class="meta">${escapeHtml(room.description || room.bed_info || "Stay close to nature at Villa Cruz Nature’s Resort.")}</div>
        <div class="section-head"><b class="price">${rateText}</b><small>${rateLabel(room)} · ${escapeHtml(inventoryText)}</small></div>
        <button class="btn full select-cottage" type="button" ${bookable ? "" : "disabled"}>${actionText}</button>
      </article>`;
    }).join("");
    cottageGrid.querySelectorAll(".select-cottage:not(:disabled)").forEach(button => button.addEventListener("click", () => {
      selectedRoom = roomTypes.find(room => room.room_type_id === Number(button.closest(".cottage").dataset.roomType));
      renderRooms();
      updateSummary();
    }));
  }

  async function loadRooms() {
    const requestId = ++inventoryRequestId;
    if (inventoryController) inventoryController.abort();
    inventoryController = new AbortController();
    const guests = getGuests();
    if (!Number.isInteger(guests.adults) || guests.adults < 1 || !Number.isInteger(guests.children) || guests.children < 0 || guests.adults + guests.children > 20) {
      selectedRoom = null;
      roomTypes = [];
      cottageGrid.innerHTML = '<p class="muted">Enter at least 1 adult and no more than 20 guests total.</p>';
      updateSummary();
      return;
    }
    if (!getNights()) {
      selectedRoom = null;
      roomTypes = [];
      cottageGrid.innerHTML = '<p class="muted">Check-out must be after check-in.</p>';
      updateSummary();
      return;
    }
    cottageGrid.innerHTML = '<p class="muted">Checking available rooms and rentals…</p>';
    try {
      const query = new URLSearchParams({ checkIn: checkInInput.value, checkOut: checkOutInput.value, adults: guests.adults, children: guests.children });
      const response = await fetch(`${API}/resorts/villa_cruz/room-types?${query}`, { cache: "no-store", signal: inventoryController.signal });
      const data = await response.json();
      if (requestId !== inventoryRequestId) return;
      if (!response.ok) throw new Error(data.message || "Could not load available rooms and rentals.");
      roomTypes = data.roomTypes || [];
      entranceFeePerGuest = Number(roomTypes[0]?.entrance_fee_per_guest || 0);
      const requestedRoomTypeId = Number(new URLSearchParams(window.location.search).get("roomType"));
      const requestedRoom = roomTypes.find(room => room.room_type_id === requestedRoomTypeId && canBookRoom(room));
      if (requestedRoom) selectedRoom = requestedRoom;
      else if (!roomTypes.some(room => room.room_type_id === selectedRoom?.room_type_id && canBookRoom(room))) selectedRoom = roomTypes.find(canBookRoom) || null;
      renderRooms();
      updateSummary();
    } catch (error) {
      if (error.name === "AbortError" || requestId !== inventoryRequestId) return;
      roomTypes = [];
      selectedRoom = null;
      cottageGrid.innerHTML = `<p class="muted">${escapeHtml(error.message)}</p>`;
      updateSummary();
    }
  }

  [checkInInput, checkOutInput, adultsInput, childrenInput].forEach(input => input.addEventListener("change", loadRooms));
  sortInput.addEventListener("change", renderRooms);

  document.getElementById("open-reservation-modal").addEventListener("click", () => {
    let token;
    try { token = localStorage.getItem("wf_token"); } catch { token = null; }
    if (!token) {
      toast("Log in before making a reservation.");
      return;
    }
    const guests = getGuests();
    const total = totalForStay(selectedRoom, getNights(), guests);
    const unit = selectedRoom.rate_unit === "day" ? "day(s)" : "night(s)";
    document.getElementById("reservation-picked").textContent = `${selectedRoom.room_name} · entrance fees ${money(entranceFeeForGuests(guests))} · ${money(total)} total for ${getNights()} ${unit}`;
    form.querySelector('[name="payment-plan"][value="deposit"]').parentElement.querySelector("small").textContent = `Required 30% deposit: ${money(Math.ceil(total * .3))}. GCash is confirmed by PayMongo; bank transfers are verified by resort staff.`;
    form.querySelector('[name="payment-plan"][value="full"]').parentElement.querySelector("small").textContent = `Pay in full: ${money(total)}.`;
    dialog.showModal();
  });

  document.querySelector(".modal-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  function selectedPaymentMethod() {
    return new FormData(form).get("payment-method");
  }

  function syncPaymentMethod() {
    const method = selectedPaymentMethod();
    const isGcash = method === "gcash";
    const isBankTransfer = method === "bank_transfer";
    const referenceField = document.getElementById("villa-payment-reference-field");
    const referenceInput = document.getElementById("villa-payment-reference");
    referenceField.hidden = !isBankTransfer;
    referenceField.style.display = isBankTransfer ? "" : "none";
    referenceInput.disabled = !isBankTransfer;
    referenceInput.required = isBankTransfer;
    document.getElementById("payment-note").textContent = isGcash
      ? "PayMongo will open a secure GCash checkout page. Your reservation confirms after PayMongo reports the payment."
      : isBankTransfer
        ? "Contact Villa Cruz for its current bank or Maya details before transferring. Enter your transaction reference for staff verification."
        : "Pay the selected deposit or full amount in cash at the resort front desk. Staff will verify receipt before confirming your reservation.";
    form.querySelector('[type="submit"]').textContent = isGcash
      ? "Continue to GCash Checkout"
      : isBankTransfer ? "Submit Bank Transfer Reservation" : "Submit Cash Reservation";
  }

  document.querySelectorAll('input[name="payment-method"]').forEach(input => input.addEventListener("change", syncPaymentMethod));
  syncPaymentMethod();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const token = (() => { try { return localStorage.getItem("wf_token"); } catch { return null; } })();
    if (!token || !selectedRoom) {
      toast("Log in and select an available room or rental first.");
      return;
    }
    const guests = getGuests();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    submit.textContent = "Submitting…";
    try {
      const response = await fetch(`${API}/reservations/villa_cruz`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          roomTypeId: selectedRoom.room_type_id,
          checkIn: checkInInput.value,
          checkOut: checkOutInput.value,
          adults: guests.adults,
          children: guests.children,
          paymentOption: new FormData(form).get("payment-plan"),
          paymentMethod: selectedPaymentMethod(),
          referenceNumber: selectedPaymentMethod() === "bank_transfer" ? document.getElementById("villa-payment-reference").value.trim() : ""
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "The reservation could not be submitted.");
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      dialog.close();
      form.reset();
      syncPaymentMethod();
      toast(`${data.message} Code: ${data.reservation.reservationCode}. Amount submitted: ${money(data.reservation.amountDue)}.`);
      setTimeout(() => { window.location.href = "reservations.html"; }, 1400);
    } catch (error) {
      toast(error.message);
    } finally {
      submit.disabled = false;
      syncPaymentMethod();
    }
  });

  loadRooms();
})();
