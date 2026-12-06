const role = document.getElementById('role');
const studentFields = document.getElementById('student-fields');
const nameInput = document.getElementById('name');
const regNumberInput = document.getElementById('reg_number');
const departmentSelect = document.getElementById('department_id');

function toggleStudentFields() {
    const isStudent = role.value === 'student';
    studentFields.style.display = isStudent ? 'block' : 'none';

    [nameInput, regNumberInput, departmentSelect].forEach(input => {
        if (isStudent) {
            input.setAttribute('required', 'required');
        } else {
            input.removeAttribute('required');
        }
    });
}

if (role && studentFields && nameInput && regNumberInput && departmentSelect) {
    role.addEventListener('change', toggleStudentFields);
    toggleStudentFields();
}
