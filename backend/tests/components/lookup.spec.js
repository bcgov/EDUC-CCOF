'use strict';

jest.mock('../../src/components/utils', () => ({ getOperation: jest.fn(), getLabelFromValue: jest.fn((v) => v) }));
jest.mock('../../src/components/logger', () => ({ info: jest.fn(), error: jest.fn(), verbose: jest.fn() }));
jest.mock('../../src/util/redis/redis-client', () => ({ jsonGet: jest.fn(), jsonSet: jest.fn(), expire: jest.fn() }));

const Redis = require('../../src/util/redis/redis-client');
const { getCachedLookups } = require('../../src/components/lookup');

describe('getCachedLookups', () => {
  it('reads the versioned lookups_v2 key, so entries cached by older code are never used', async () => {
    const lookups = { programYear: { list: [{ programYearId: 'py-2027', isPreRelease: true }] } };
    Redis.jsonGet.mockResolvedValue(lookups);

    await expect(getCachedLookups()).resolves.toEqual(lookups);
    expect(Redis.jsonGet).toHaveBeenCalledWith('lookups_v2');
    expect(Redis.jsonGet).not.toHaveBeenCalledWith('lookups');
  });
});
