import test from 'node:test';
import assert from 'node:assert/strict';
import { bootstrapInitialAdmin } from '../src/services/adminBootstrap.js';

function memoryUsers(initial = []) {
  const users = initial.map((user) => ({ ...user }));
  return {
    users,
    prepare(sql) {
      return {
        get() {
          if (sql.includes('COUNT')) {
            return { count: users.filter((user) => user.role === 'admin').length };
          }
          return null;
        },
        run(email, password, name, role) {
          users.push({ email, password, name, role });
          return { changes: 1 };
        }
      };
    }
  };
}

test('does not create an admin when one already exists', async () => {
  const db = memoryUsers([{ role: 'admin', email: 'owner@example.com' }]);
  let hashed = false;
  const result = await bootstrapInitialAdmin({
    prepare: (sql) => db.prepare(sql),
    env: { ADMIN_EMAIL: 'new@example.com', ADMIN_PASSWORD: 'correct-horse' },
    hash: async () => {
      hashed = true;
      return 'hash';
    }
  });
  assert.equal(result.created, false);
  assert.equal(result.reason, 'admin_exists');
  assert.equal(hashed, false);
  assert.equal(db.users.length, 1);
});

test('creates the first admin from env and stores only a hash', async () => {
  const db = memoryUsers();
  const result = await bootstrapInitialAdmin({
    prepare: (sql) => db.prepare(sql),
    env: { ADMIN_EMAIL: ' owner@example.com ', ADMIN_PASSWORD: 'correct-horse' },
    hash: async (password) => `hashed:${password}`
  });
  assert.equal(result.created, true);
  assert.equal(result.email, 'owner@example.com');
  assert.equal(db.users[0].password, 'hashed:correct-horse');
  assert.equal(db.users[0].role, 'admin');
});

test('refuses missing or short passwords and does not invent one', async () => {
  const db = memoryUsers();
  const missing = await bootstrapInitialAdmin({
    prepare: (sql) => db.prepare(sql),
    env: {},
    hash: async () => 'hash'
  });
  const short = await bootstrapInitialAdmin({
    prepare: (sql) => db.prepare(sql),
    env: { ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'short' },
    hash: async () => 'hash'
  });
  assert.equal(missing.reason, 'missing_env');
  assert.equal(short.reason, 'password_too_short');
  assert.equal(db.users.length, 0);
});
