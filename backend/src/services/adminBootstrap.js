/**
 * Create the first admin only when the users table has none.
 * Credentials come from ADMIN_EMAIL and ADMIN_PASSWORD. Never invent a password.
 */
export async function bootstrapInitialAdmin({ prepare, env = process.env, hash }) {
  const existing = prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'admin'`).get();
  const count = Number(existing?.count || 0);
  if (count > 0) {
    return { created: false, reason: 'admin_exists' };
  }

  const email = String(env.ADMIN_EMAIL || '').trim();
  const password = String(env.ADMIN_PASSWORD ?? '');
  if (!email || !password) {
    return { created: false, reason: 'missing_env' };
  }
  if (password.length < 8) {
    return { created: false, reason: 'password_too_short' };
  }

  const hashed = await hash(password);
  prepare(
    'INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)'
  ).run(email, hashed, 'Administrator', 'admin');

  return { created: true, email };
}
