const departmentSelect = document.getElementById('departmentId');

if (departmentSelect) {
    departmentSelect.addEventListener('change', () => {
        const query = new URLSearchParams(window.location.search);
        query.set('departmentId', departmentSelect.value);
        window.location.href = `/report/dashboard?${query.toString()}`;
    });
}
