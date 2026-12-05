import assert from 'node:assert/strict';
import test from 'node:test';
import type { VideoResourceInstance } from '@igrajs/core/resources/video/index.js';
import { BodyRecognition } from '../src/BodyRecognition.js';
import { PoseDetection } from '../src/poseDetection/PoseDetection.js';
import type { BodyPose } from '../src/BodyRecognition.types.js';

function recognition(poses: BodyPose[] = []) {
  const video = { width: 640, height: 480 } as VideoResourceInstance;
  const body = new BodyRecognition(video, {
    pov: {
      strategy: 'firstObserver',
      calibration: { focalLengthPx: 600, averageEyeDistanceCm: 6.3 },
    },
  });
  body.poseDetection = new PoseDetection(video);
  body.poseDetection.poses = poses;
  return body;
}

function pose(id: number, x: number, eyeSeparation = 25.2): BodyPose {
  return {
    id,
    score: 0.9,
    keypoints: [
      { name: 'nose', x, y: 120 },
      { name: 'left_eye', x: x - eyeSeparation / 2, y: 100 },
      { name: 'right_eye', x: x + eyeSeparation / 2, y: 100 },
    ],
    keypoints3D: [{ name: 'nose', x: 0, y: 0, z: 0 }],
  };
}

test('calibrated eye geometry returns millimeters, not ten times the distance', () => {
  const body = recognition([pose(10, 200)]);
  assert.ok(Math.abs(body.getDistance() - 1500) < 0.001);
  assert.ok(Math.abs(body.getObservers()[0].distance - 1500) < 0.001);
  body.options.pov.calibration.focalLengthPx = 0;
  assert.equal(body.getDistance(), undefined);
  body.poseDetection.poses = [pose(10, 200, 0)];
  assert.equal(body.getDistance(), undefined);
});

test('observer identity, rankings, and world landmarks survive pose conversion', () => {
  const body = recognition([pose(10, 500), pose(20, 100), pose(30, 300)]);
  const observers = body.getObservers();
  assert.deepEqual(
    observers.map((observer) => observer.ltrPosition),
    [2, 0, 1],
  );
  assert.equal(observers[0].first, true);
  assert.equal(observers[2].middle, true);
  assert.equal(observers[0].pose.keypoints3D[0].z, 0);
  body.poseDetection.poses = [pose(30, 300), pose(10, 500)];
  assert.equal(body.getObservers().find((observer) => observer.first)?.id, 10);
});

test('POV strategies select first, middle, and average observers', () => {
  const body = recognition([pose(10, 500), pose(20, 100), pose(30, 300)]);
  for (const [strategy, expected] of [
    ['firstObserver', 500],
    ['middleObserver', 300],
    ['average', 300],
  ] as const) {
    body.options.pov.strategy = strategy;
    const pov = body.getPOV(640, 480, { strategy });
    assert.equal(pov.x, expected);
    assert.ok(Math.abs(pov.z - 1500) < 0.001);
  }
  const centered = body.getPOV(640, 480, { strategy: 'average', relativeToCenter: true });
  assert.equal(centered.x, -20);
  assert.equal(centered.y, -120);
});

test('POV smoothing interpolates toward the target', () => {
  const body = recognition([pose(10, 500)]);
  const pov = body.getPOV(640, 480, {
    strategy: 'firstObserver',
    lerp: { time: 0.5, easing: 'linear' },
  });
  assert.equal(pov.x, 410);
});

test('disabled pose detection and auto-centering work at normalized display dimensions', () => {
  const body = recognition();
  body.poseDetection = undefined;
  assert.deepEqual(body.getObservers(), []);
  assert.equal(body.getDistance(), undefined);
  const pov = body.getPOV(1280, 960, { strategy: 'average', autoCenter: true });
  assert.equal(pov.x, 640);
  assert.equal(pov.y, 480);
});
