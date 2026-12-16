#!/usr/bin/env node
/**
 * SIMULATION ONLY — account-pool allocation experiment.
 * No Apple API calls, credentials, real device registration, profiles, or installs.
 * Run: node gde-skachat/tests/account-pool-experiment.mjs
 */
import assert from 'node:assert/strict';

class AccountPoolSimulation {
  constructor(accounts) {
    this.accounts = accounts.map((a) => ({
      id: a.id, label: a.label ?? a.id, limit: a.limit,
      registered: new Map(), reservations: new Set(), status: a.status ?? 'ok',
    }));
    this.events = [];
  }

  log(type, details = {}) {
    this.events.push({ sequence: this.events.length + 1, type, ...details });
  }

  snapshot() {
    return this.accounts.map((a) => ({
      id: a.id, label: a.label, status: a.status, limit: a.limit,
      registeredThisPeriod: a.registered.size,
      activeReservations: a.reservations.size,
      available: Math.max(0, a.limit - a.registered.size - a.reservations.size),
      registeredDeviceIds: [...a.registered.keys()],
    }));
  }

  // First-fit / next-account fallback, entirely inside this mock simulator.
  register(deviceId) {
    for (const a of this.accounts) {
      if (a.registered.has(deviceId)) {
        this.log('duplicate_already_registered', { deviceId, accountId: a.id });
        return { status: 'already_registered', accountId: a.id };
      }
    }

    const account = this.accounts.find((a) =>
      a.status === 'ok' &&
      a.limit - a.registered.size - a.reservations.size > 0
    );

    if (!account) {
      this.log('pool_exhausted', { deviceId });
      return { status: 'no_slots' };
    }

    account.reservations.add(deviceId);
    this.log('slot_reserved', { deviceId, accountId: account.id });

    // Simulated success; this is not an Apple response.
    account.reservations.delete(deviceId);
    account.registered.set(deviceId, {
      registeredAt: new Date().toISOString(), removedAt: null,
    });
    this.log('mock_registration_succeeded', { deviceId, accountId: account.id });
    return { status: 'registered', accountId: account.id };
  }

  // Removal from the current list does not refund period usage in this model.
  removeFromCurrentList(deviceId) {
    const account = this.accounts.find((a) => a.registered.has(deviceId));
    if (!account) return { status: 'not_found' };
    const record = account.registered.get(deviceId);
    if (record.removedAt) return { status: 'already_removed', accountId: account.id };

    record.removedAt = new Date().toISOString();
    this.log('device_removed_but_period_usage_retained', {
      deviceId, accountId: account.id,
      registeredThisPeriod: account.registered.size,
    });
    return { status: 'removed_from_current_list', accountId: account.id };
  }
}

function runExperiments() {
  const pool = new AccountPoolSimulation([
    { id: 'mock-account-A', label: 'Mock A', limit: 2 },
    { id: 'mock-account-B', label: 'Mock B', limit: 2 },
    { id: 'mock-account-C', label: 'Mock C', limit: 1 },
  ]);

  const results = [];
  results.push({
    scenario: 'initial registrations',
    actions: ['device-001', 'device-002', 'device-003'].map((id) => ({
      deviceId: id, result: pool.register(id),
    })),
  });
  results.push({
    scenario: 'fallback when the first mock account is full',
    action: { deviceId: 'device-004', result: pool.register('device-004') },
  });
  results.push({
    scenario: 'duplicate request is idempotent',
    action: { deviceId: 'device-004', result: pool.register('device-004') },
  });
  results.push({
    scenario: 'removal does not restore period usage',
    removal: pool.removeFromCurrentList('device-001'),
    retry: pool.register('device-005'),
  });

  assert.equal(pool.accounts[0].registered.size, 2);
  assert.equal(pool.accounts[1].registered.size, 2);
  assert.equal(pool.accounts[2].registered.size, 1);
  assert.equal(pool.register('device-001').status, 'already_registered');
  assert.equal(pool.register('device-006').status, 'no_slots');

  console.log(JSON.stringify({
    mode: 'SIMULATION_ONLY',
    disclaimer: 'No Apple API calls or real device registrations were performed.',
    results,
    accounts: pool.snapshot(),
    eventLog: pool.events,
    assertions: 'PASS',
  }, null, 2));
}

runExperiments();
