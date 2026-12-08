const PASSWORD_REQUIREMENTS_MESSAGE =
  "Password must be at least 8 characters and include at least one number and one special character.";

function getPasswordValidationError(password) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9\s]/.test(password)
  ) {
    return PASSWORD_REQUIREMENTS_MESSAGE;
  }

  return null;
}

module.exports = { getPasswordValidationError };
