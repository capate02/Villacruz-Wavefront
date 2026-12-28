(() => {
  const api = window.villaCustomerApi;
  const gallery = document.querySelector(".gallery-grid");
  const tabs = document.querySelector(".tabs");
  const search = document.querySelector(".section-head .search");
  if (!api || !gallery || !tabs || !search) return;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  let items = [];
  let activeFilter = "All Photos";
  const lightbox = document.createElement("dialog");
  lightbox.className = "gallery-lightbox";
  lightbox.setAttribute("aria-label", "Photo preview");
  lightbox.innerHTML = '<button class="lightbox-close" type="button" aria-label="Close photo preview">×</button><figure><img alt=""><figcaption></figcaption></figure>';
  document.body.append(lightbox);
  const lightboxImage = lightbox.querySelector("img");
  const lightboxCaption = lightbox.querySelector("figcaption");

  function openPhoto(item) {
    lightboxImage.src = item.src;
    lightboxImage.alt = item.title;
    lightboxCaption.textContent = `${item.title} · ${item.category}`;
    lightbox.showModal();
  }

  function render() {
    const query = search.value.trim().toLowerCase();
    const visible = items.filter(item => (activeFilter === "All Photos" || item.category === activeFilter) && (!query || `${item.title} ${item.category}`.toLowerCase().includes(query)));
    gallery.innerHTML = visible.map(item => `<button class="photo" type="button" aria-label="View ${escapeHtml(item.title)}"><img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}" loading="lazy"><span>${escapeHtml(item.title)} <small>· ${escapeHtml(item.category)}</small></span></button>`).join("") || '<p class="muted gallery-empty">No photos match that search.</p>';
    gallery.querySelectorAll(".photo").forEach((button, index) => button.addEventListener("click", () => openPhoto(visible[index])));
  }

  async function load() {
    try {
      const data = await api.request("/resorts/villa_cruz/customer-content/gallery");
      items = data.photos || [];
      const categories = ["All Photos", ...(data.categories || [])];
      tabs.innerHTML = categories.map((category, index) => `<button class="tab${index === 0 ? " active" : ""}" type="button" aria-pressed="${index === 0}" data-filter="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("");
      tabs.addEventListener("click", event => {
        const button = event.target.closest("[data-filter]");
        if (!button) return;
        activeFilter = button.dataset.filter;
        tabs.querySelectorAll(".tab").forEach(tab => {
          const selected = tab === button;
          tab.classList.toggle("active", selected);
          tab.setAttribute("aria-pressed", String(selected));
        });
        render();
      });
      render();
    } catch (error) {
      gallery.innerHTML = `<section class="card">${escapeHtml(error.message)}</section>`;
    }
  }

  search.addEventListener("input", render);
  lightbox.querySelector(".lightbox-close").addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("click", event => { if (event.target === lightbox) lightbox.close(); });
  load();
})();
