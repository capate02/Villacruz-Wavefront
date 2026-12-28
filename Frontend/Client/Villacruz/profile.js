(() => {
  const api = window.villaCustomerApi;
  if (!api) return;
  const byId = id => document.getElementById(id);
  const firstName = byId("profile-first-name");
  const lastName = byId("profile-last-name");
  const email = byId("profile-email");
  const phone = byId("profile-phone");
  const dob = byId("profile-dob");
  const gender = byId("profile-gender");
  const address = byId("profile-address");
  const language = byId("profile-language");
  const notificationInputs = {
    reservationConfirmations: byId("notify-reservations"),
    promotions: byId("notify-promotions"),
    eventUpdates: byId("notify-events"),
    announcements: byId("notify-announcements")
  };
  const memberDate = value => value ? new Date(value).toLocaleDateString("en-PH", { year: "numeric", month: "short" }) : "—";

  async function load() {
    if (!api.token()) {
      byId("profile-recent-reservations").innerHTML = '<li><a class="link" href="../../login.html">Log in</a> to view account details.</li>';
      byId("profile-saved-rooms").innerHTML = '<li><a class="link" href="../../login.html">Log in</a> to view saved rooms and rentals.</li>';
      return;
    }
    try {
      const [account, dashboard, favoriteData] = await Promise.all([
        api.request("/customer/profile"),
        api.request("/resorts/villa_cruz/dashboard"),
        api.request("/customer/favorites")
      ]);
      const profile = account.profile;
      const parts = String(profile.fullName || "").trim().split(/\s+/);
      firstName.value = parts.shift() || "";
      lastName.value = parts.join(" ");
      email.value = profile.email || "";
      phone.value = profile.phone || "";
      dob.value = profile.dateOfBirth || "";
      gender.value = profile.gender || "prefer_not_to_say";
      address.value = profile.address || "";
      language.value = profile.language || "English";
      Object.entries(notificationInputs).forEach(([key, input]) => { input.checked = profile.notifications?.[key] === true; });
      document.querySelector(".profile-head h2").textContent = profile.fullName || "Customer";
      const memberSince = memberDate(profile.memberSince);
      byId("profile-member-since").textContent = `Member since ${memberSince}`;
      byId("profile-member-since-short").textContent = memberSince;
      byId("profile-booking-count").textContent = String(dashboard.totalBookings || 0);
      byId("profile-favorite-count").textContent = String(dashboard.savedCount || 0);
      byId("profile-saved-rooms").innerHTML = (favoriteData.favorites || []).map(room => `<li>${escapeHtml(room.room_name)}<b>${new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(Number(room.price_per_night || 0))} / ${escapeHtml(room.rate_unit === "day" ? "day" : "night")}</b></li>`).join("") || "<li>No saved rooms or rentals yet.</li>";
      const recent = byId("profile-recent-reservations");
      recent.innerHTML = (dashboard.recentReservations || []).slice(0, 3).map(row => `<li>${escapeHtml(row.room_name)}<b>${escapeHtml(row.status.replaceAll("_", " "))}</b></li>`).join("") || "<li>No reservations yet.</li>";
    } catch (error) {
      api.notify(error.message);
    }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  byId("save-profile").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const data = await api.request("/customer/profile", {
        method: "POST",
        body: JSON.stringify({
          fullName: `${firstName.value.trim()} ${lastName.value.trim()}`.trim(),
          phone: phone.value,
          dateOfBirth: dob.value,
          gender: gender.value,
          address: address.value,
          language: language.value,
          notifications: Object.fromEntries(Object.entries(notificationInputs).map(([key, input]) => [key, input.checked]))
        })
      });
      try {
        const cachedUser = JSON.parse(localStorage.getItem("wf_user") || "{}");
        localStorage.setItem("wf_user", JSON.stringify({ ...cachedUser, fullName: data.profile.fullName, email: data.profile.email }));
      } catch { /* Storage may be unavailable in a private browser session. */ }
      document.querySelector(".profile-head h2").textContent = data.profile.fullName;
      api.notify(data.message || "Profile saved.");
    } catch (error) { api.notify(error.message); }
    finally { button.disabled = false; }
  });

  byId("update-password").addEventListener("click", async event => {
    const button = event.currentTarget;
    const currentPassword = byId("current-password").value;
    const newPassword = byId("new-password").value;
    if (!currentPassword || !newPassword) return api.notify("Enter your current and new password.");
    button.disabled = true;
    try {
      const result = await api.request("/customer/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
      byId("current-password").value = "";
      byId("new-password").value = "";
      api.notify(result.message || "Password updated.");
    } catch (error) { api.notify(error.message); }
    finally { button.disabled = false; }
  });

  load();
})();
