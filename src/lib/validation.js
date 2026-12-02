// Client-side checks that mirror the server rules (server/validate.js).

export function validateAccountForm(f, { requirePassword = true } = {}) {
  const errors = {}
  if (f.name.trim().length < 2) errors.name = 'Enter the full name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errors.email = 'Enter a valid email address.'
  if (!/^09\d{9}$/.test(f.mobile.replace(/[\s-]/g, ''))) errors.mobile = 'Use the format 09XXXXXXXXX.'
  if (requirePassword || f.password) {
    if (f.password.length < 8) errors.password = 'Use at least 8 characters.'
    else if (f.confirm !== undefined && f.password !== f.confirm) errors.confirm = 'Passwords do not match.'
  }
  return errors
}
