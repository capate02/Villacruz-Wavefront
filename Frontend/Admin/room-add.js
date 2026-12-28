(function () {
    const $ = selector => document.querySelector(selector);
    const toast = message => { const node = $('#toast'); node.textContent = message; node.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('show'), 3000); };
    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });

    // This page creates a customer-facing room type and its real physical units.
    // Hide upload/status widgets until their data is stored by a supported API.
    $('#drop').closest('.card').hidden = true;
    $('#amen').closest('.card').hidden = true;
    $('#status').closest('.card').hidden = true;
    $('#extra').closest('.fld').hidden = true;
    $('#child').closest('.fld').hidden = true;
    $('#type').previousElementSibling.textContent = 'Resort';
    $('#type').innerHTML = '<option value="wavefront">Wavefront Beach Resort</option><option value="villa_cruz">Villa Cruz Nature\'s Resort</option>';
    $('#unit').type = 'number'; $('#unit').min = '1'; $('#unit').max = '100'; $('#unit').step = '1'; $('#unit').value = '1';
    $('#unit').previousElementSibling.textContent = 'Number of physical units';
    $('#name').previousElementSibling.textContent = 'Customer-facing room / cottage name';
    $('#rate').previousElementSibling.textContent = 'Base rate (PHP)';
    $('#capacity').innerHTML = '<option value="">Select capacity</option>' + Array.from({ length: 20 }, (_, index) => `<option value="${index + 1}">${index + 1} guest${index ? 's' : ''}</option>`).join('');
    $('#category').innerHTML = '<option value="night">Per night</option><option value="day">Per day</option>';
    $('#category').closest('.card').querySelector('h3').textContent = 'Rate unit';
    $('#category').closest('.card').querySelector('.sub').textContent = 'Choose how customers are charged for this room or cottage.';
    $('#category').closest('.fld').classList.add('half');
    $('#desc').addEventListener('input', event => { $('#count').textContent = `${event.target.value.length} / 500`; });

    function validate() {
        const name = $('#name').value.trim();
        const quantity = Number($('#unit').value);
        const capacity = Number($('#capacity').value);
        const rate = Number($('#rate').value);
        if (name.length < 2) return ['#name', 'Enter a room or cottage name.'];
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) return ['#unit', 'Enter a quantity from 1 to 100.'];
        if (!Number.isInteger(capacity) || capacity < 1) return ['#capacity', 'Choose a guest capacity.'];
        if (!Number.isFinite(rate) || rate <= 0) return ['#rate', 'Enter a base rate greater than zero.'];
        return null;
    }

    async function save() {
        const error = validate();
        if (error) { $(error[0]).classList.add('invalid'); $(error[0]).focus(); return toast(error[1]); }
        try {
            const result = await window.UI.api('/admin/room-types', { method: 'POST', body: JSON.stringify({
                resortCode: $('#type').value, name: $('#name').value.trim(), quantity: Number($('#unit').value),
                maxGuests: Number($('#capacity').value), description: $('#desc').value.trim(),
                rate: Number($('#rate').value), rateUnit: $('#category').value
            }) });
            toast(result.message || 'Room type saved.');
            setTimeout(() => { window.location.href = 'rooms.html'; }, 700);
        } catch (error) { toast(error.message); }
    }
    $('#roomForm').addEventListener('submit', event => { event.preventDefault(); save(); });
    $('#draft').addEventListener('click', () => toast('Draft saving is not configured. Use Save Room / Cottage to write this to the shared room catalog.'));
    $('#cancel').addEventListener('click', () => { window.location.href = 'rooms.html'; });
})();
