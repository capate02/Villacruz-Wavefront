
const accountBtn = document.getElementById("accountBtn");
const accountMenu = document.getElementById("accountMenu");
const modalOverlay = document.getElementById("modalOverlay");
const modalTitle = document.getElementById("modalTitle");
const modalContent = document.getElementById("modalContent");

const defaultCustomer = {
    name: "Customer",
    email: "customer@example.com"
};

let customer = defaultCustomer;
try {
    const savedCustomer = JSON.parse(localStorage.getItem("wf_user") || "null");
    if (savedCustomer && typeof savedCustomer.fullName === "string") {
        customer = {
            name: savedCustomer.fullName,
            email: savedCustomer.email || defaultCustomer.email
        };
    }
} catch {
    // Keep the fallback profile when browser storage is unavailable or invalid.
}

document.getElementById("customerName").textContent = customer.name;
document.querySelector(".avatar").textContent =
    customer.name.split(/\s+/).map(word => word[0]).join("").slice(0, 2).toUpperCase();

accountBtn.addEventListener("click", () => {
    accountMenu.classList.toggle("show");
});

document.addEventListener("click", event => {
    if (!event.target.closest(".account")) {
        accountMenu.classList.remove("show");
    }
});

function openModal(title, html) {
    modalTitle.textContent = title;
    modalContent.innerHTML = html;
    modalOverlay.classList.add("show");
    accountMenu.classList.remove("show");
}

function closeModal() {
    modalOverlay.classList.remove("show");
}

document.getElementById("modalClose").addEventListener("click", closeModal);

modalOverlay.addEventListener("click", event => {
    if (event.target === modalOverlay) closeModal();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();
});

function showProfile() {
    openModal("My Profile", `
    <p><strong>Name:</strong> ${escapeHTML(customer.name)}</p>
    <p><strong>Email:</strong> ${escapeHTML(customer.email)}</p>
    <p>Your account details are displayed here.</p>
    <button class="modal-action" id="closeProfile">Close</button>
  `);

    document.getElementById("closeProfile").addEventListener("click", closeModal);
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

document.getElementById("profileBtn").addEventListener("click", showProfile);
document.getElementById("viewProfileBtn").addEventListener("click", showProfile);

document.getElementById("helpBtn").addEventListener("click", () => {
    openModal("Customer Help", `
    <p><strong>1. Choose a resort</strong><br>
    Select Wavefront Beach Resort or Villa Cruz Nature's Resort.</p>
    <p><strong>2. Browse accommodations</strong><br>
    View room or cottage details, rates, and availability.</p>
    <p><strong>3. Make a reservation</strong><br>
    Select your dates and follow the reservation instructions.</p>
    <p>For additional assistance, contact the resort directly.</p>
  `);
});

document.querySelectorAll(".enter-btn").forEach(button => {
    button.addEventListener("click", () => {
        const resort = button.dataset.resort;

        if (resort === "wavefront") {
            window.location.href = "Wavefront/dashboard.html";
        } else {
            window.location.href = "Villacruz/dashboard.html";
        }
    });
});

document.getElementById("signOutBtn").addEventListener("click", () => {
    try {
        localStorage.removeItem("wf_token");
        localStorage.removeItem("wf_user");
    } catch {
        // Continue to the login page if browser storage is unavailable.
    }
    window.location.href = "../login.html";
});
