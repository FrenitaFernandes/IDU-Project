const togglePassword = document.querySelector('#togglePassword');
const password = document.querySelector('#password');
const passwordIcon = togglePassword ? togglePassword.querySelector('i') : null;

if (togglePassword && password && passwordIcon) {
    const updatePasswordVisibility = () => {
        const isVisible = password.type === 'text';
        passwordIcon.classList.toggle('fa-eye', isVisible);
        passwordIcon.classList.toggle('fa-eye-slash', !isVisible);
        togglePassword.setAttribute('aria-label', isVisible ? 'Hide password' : 'Show password');
        togglePassword.setAttribute('title', isVisible ? 'Hide password' : 'Show password');
    };

    togglePassword.addEventListener('click', () => {
        password.type = password.type === 'password' ? 'text' : 'password';
        updatePasswordVisibility();
    });

    updatePasswordVisibility();
}
