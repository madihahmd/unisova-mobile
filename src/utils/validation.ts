export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function passwordChecks(password: string) {
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasMinLength = password.length >= 6;
  const strength = [hasUpperCase, hasLowerCase, hasNumber].filter(Boolean).length; // 0–3
  return { hasUpperCase, hasLowerCase, hasNumber, hasMinLength, strength };
}

/** Error messages for a new password + confirmation. Empty array = valid. */
export function newPasswordErrors(password: string, confirm: string): string[] {
  const c = passwordChecks(password);
  const errors: string[] = [];
  if (!c.hasMinLength) errors.push("Password must be at least 6 characters long");
  if (!c.hasUpperCase) errors.push("Password must contain uppercase letters (A–Z)");
  if (!c.hasLowerCase) errors.push("Password must contain lowercase letters (a–z)");
  if (!c.hasNumber) errors.push("Password must contain numbers (0–9)");
  if (password !== confirm) errors.push("Passwords do not match");
  return errors;
}
