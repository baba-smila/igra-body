import assert from 'node:assert/strict';
import test from 'node:test';
import type { BodyHand, BodyKeypoint } from '../src/BodyRecognition.types.js';
import { HandGestureOptions } from '../src/handDetection/HandDetection.options.js';
import { matchHands, recognizeHandGestures, validateGestureOptions } from '../src/handDetection/HandGestures.js';

function hand(offset = 0, scale = 1): BodyHand {
  const points: BodyKeypoint[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  points[0] = { x: 0, y: -1, z: 0 };
  for (const [finger, x] of [[5, 0], [9, 1], [13, 2], [17, 3]]) {
    points[finger] = { x, y: 0, z: 0 };
    points[finger + 1] = { x, y: 1, z: 0 };
    points[finger + 3] = { x: finger === 5 ? x : x + 0.1, y: finger === 5 ? 2 : 0, z: 0 };
  }
  points[4] = { x: 0.1, y: 2, z: 0 };
  const keypoints = points.map((point) => ({
    x: point.x * scale + offset,
    y: point.y * scale,
    z: point.z * scale,
  }));
  return { handedness: 'Left', keypoints, keypoints3D: keypoints };
}

test('pinch and pointing use scale-independent landmarks with hysteresis', () => {
  const options = HandGestureOptions;
  const first = recognizeHandGestures(hand(), undefined, options);
  assert.equal(first.pinch, true);
  assert.equal(first.point, true);
  assert.equal(recognizeHandGestures(hand(10, 5), undefined, options).pinch, true);

  const borderline = hand();
  borderline.keypoints3D[4] = { x: 0.5, y: 2 };
  assert.equal(recognizeHandGestures(borderline, undefined, options).pinch, false);
  assert.equal(recognizeHandGestures(borderline, undefined, options, first).pinch, true);
  borderline.keypoints3D[4] = { x: 1, y: 2 };
  assert.equal(recognizeHandGestures(borderline, undefined, options, first).pinch, false);

  const borderlinePoint = hand();
  borderlinePoint.keypoints3D[8] = { x: 1, y: 1.8 };
  assert.equal(recognizeHandGestures(borderlinePoint, undefined, options).point, false);
  assert.equal(recognizeHandGestures(borderlinePoint, undefined, options, first).point, true);
  borderlinePoint.keypoints3D[8] = { x: 2, y: 1 };
  assert.equal(recognizeHandGestures(borderlinePoint, undefined, options, first).point, false);

  const withoutWorld = hand();
  withoutWorld.keypoints3D = undefined;
  assert.equal(recognizeHandGestures(withoutWorld, undefined, options).point, true);
  assert.equal(recognizeHandGestures(withoutWorld, undefined, options).pinch, true);

  const incomplete: BodyHand = { keypoints: [] };
  assert.equal(recognizeHandGestures(incomplete, undefined, options).point, false);
  assert.equal(recognizeHandGestures(incomplete, undefined, options).pinch, false);
});

test('model gestures use confidence hysteresis and remain mutually exclusive', () => {
  const classify = (name: string, score: number, previous?: ReturnType<typeof recognizeHandGestures>) =>
    recognizeHandGestures(hand(), { categoryName: name, score }, HandGestureOptions, previous);
  const palm = classify('Open_Palm', 0.7);
  assert.equal(palm.openPalm, true);
  assert.equal(palm.grab, false);
  assert.deepEqual(palm.modelGesture, { name: 'Open_Palm', score: 0.7 });
  assert.equal(classify('Open_Palm', 0.5).openPalm, false);
  assert.equal(classify('Open_Palm', 0.5, palm).openPalm, true);
  assert.equal(classify('Open_Palm', 0.3, palm).openPalm, false);
  const fist = classify('Closed_Fist', 0.8, palm);
  assert.equal(fist.openPalm, false);
  assert.equal(fist.grab, true);
});

test('matching follows positions when detector order changes and drops distant hands', () => {
  const left = hand(0);
  const right = hand(10);
  const matches = matchHands([hand(10.1), hand(0.1)], [left, right]);
  assert.equal(matches[0], right);
  assert.equal(matches[1], left);
  assert.equal(matchHands([hand(100)], [left])[0], undefined);
  assert.equal(matchHands([hand(), hand()], [left]).filter(Boolean).length, 1);
});

test('invalid thresholds fail explicitly', () => {
  validateGestureOptions(HandGestureOptions);
  assert.throws(() => validateGestureOptions({ ...HandGestureOptions, pinchEndDistance: 0.1 }), RangeError);
  assert.throws(() => validateGestureOptions({ ...HandGestureOptions, modelStartConfidence: 2 }), RangeError);
});
