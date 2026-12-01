import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('LinkedIn archive parsing, matching and read-only reconciliation', () => {
  const result = spawnSync('python3', ['-B', 'scripts/test_linkedin_review.py'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
});
