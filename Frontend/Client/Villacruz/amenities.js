function villaToast(message) { const t = document.getElementById('toast'); t.textContent = message; t.classList.add('show'); clearTimeout(window.villaToastTimer); window.villaToastTimer = setTimeout(() => t.classList.remove('show'), 2600) }

