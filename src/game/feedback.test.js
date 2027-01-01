import test from 'node:test';
import assert from 'node:assert/strict';
import { clearFeedbackTier, shouldShowClearBanner } from './feedback.js';
import { refundForClear } from './EndlessModeConfig.js';

test('clear feedback tiers follow count without changing refunds', () => {
  assert.equal(clearFeedbackTier(3).id, 'plain');
  assert.equal(clearFeedbackTier(6).id, 'nice');
  assert.equal(clearFeedbackTier(15).label, '精彩');
  assert.equal(clearFeedbackTier(25).label, '太棒了');
  assert.equal(clearFeedbackTier(40).label, '完美消除');
  assert.equal(shouldShowClearBanner(14), false);
  assert.equal(shouldShowClearBanner(15), true);
  assert.equal(refundForClear(14), 0);
  assert.equal(refundForClear(15), 1);
  assert.equal(refundForClear(25), 2);
  assert.equal(refundForClear(40), 3);
});
