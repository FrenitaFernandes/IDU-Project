const emailPattern = /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

module.exports = function isValidEmail(value) {
    return typeof value === 'string'
        && value.length <= 254
        && emailPattern.test(value);
};
