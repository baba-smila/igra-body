import assert from 'node:assert/strict';
import test from 'node:test';
import type { GestureRecognizer, GestureRecognizerResult, HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { VideoResourceInstance } from '@igrajs/core/resources/video/index.js';
import { BodyRecognition } from '../src/BodyRecognition.js';
import { HandDetection } from '../src/handDetection/HandDetection.js';

test('hand results expose pixel and world landmarks and clear when hands disappear', async () => {
  const element = { readyState: 2, videoWidth: 800, videoHeight: 600 };
  const video = { width: 640, height: 480, element } as VideoResourceInstance;
  const detection = new HandDetection(video);
  const landmarks = Array.from({ length: 21 }, (_, index) => ({
    x: index / 20, y: 0.5, z: -0.1, visibility: 1,
  }));
  let result: HandLandmarkerResult = {
    landmarks: [landmarks],
    worldLandmarks: [landmarks],
    handedness: [[{ categoryName: 'Left', displayName: '', index: 0, score: 0.9 }]],
    handednesses: [],
  };
  let closed = false;
  detection.detector = {
    detectForVideo: () => result,
    close: () => { closed = true; },
  } as unknown as HandLandmarker;

  await detection.render();
  assert.equal(detection.hands.length, 1);
  assert.equal(detection.hands[0].handedness, 'Left');
  assert.equal(detection.hands[0].score, 0.9);
  assert.equal(detection.hands[0].gestures, undefined);
  assert.deepEqual(detection.hands[0].keypoints[8], {
    name: 'index_finger_tip', x: 320, y: 300, z: -0.1,
  });
  assert.equal(detection.hands[0].keypoints3D[8].x, 0.4);
  result = { landmarks: [], worldLandmarks: [], handedness: [], handednesses: [] };
  await detection.render();
  assert.deepEqual(detection.hands, []);
  await detection.dispose();
  assert.equal(closed, true);
});

test('hands are optional and disposed with the body instance', async () => {
  const video = { width: 640, height: 480 } as VideoResourceInstance;
  const body = new BodyRecognition(video);
  assert.deepEqual(body.getHands(), []);
  assert.equal(body.options.handDetection.enable, false);
  body.handDetection = new HandDetection(video);
  body.handDetection.hands = [{ keypoints: [] }];
  assert.equal(body.getHands().length, 1);
  await body.dispose();
  assert.deepEqual(body.getHands(), []);
});

test('gesture recognizer provides hand snapshots and closes on disposal', async () => {
  const element = { readyState: 2, videoWidth: 800, videoHeight: 600 };
  const video = { width: 640, height: 480, element } as VideoResourceInstance;
  const detection = new HandDetection(video, { gestures: { enable: true } });
  assert.equal(detection.options.gestures.modelStartConfidence, 0.6);
  const landmarks = Array.from({ length: 21 }, (_, index) => ({
    x: index / 20, y: 0.5, z: 0, visibility: 1,
  }));
  let result: GestureRecognizerResult = {
    landmarks: [landmarks],
    worldLandmarks: [landmarks],
    handedness: [[{ categoryName: 'Left', displayName: '', index: 0, score: 0.9 }]],
    handednesses: [],
    gestures: [[{ categoryName: 'Open_Palm', displayName: '', index: 0, score: 0.8 }]],
  };
  let closed = false;
  detection.gestureRecognizer = {
    recognizeForVideo: () => result,
    close: () => { closed = true; },
  } as unknown as GestureRecognizer;

  await detection.render();
  assert.equal(detection.hands[0].gestures.openPalm, true);
  assert.equal(detection.hands[0].keypoints[8].x, 320);
  result = { ...result, landmarks: [], worldLandmarks: [], handedness: [], gestures: [] };
  await detection.render();
  assert.deepEqual(detection.hands, []);
  result = {
    ...result,
    landmarks: [landmarks],
    worldLandmarks: [landmarks],
    handedness: [[{ categoryName: 'Left', displayName: '', index: 0, score: 0.9 }]],
    gestures: [[{ categoryName: 'Open_Palm', displayName: '', index: 0, score: 0.5 }]],
  };
  await detection.render();
  assert.equal(detection.hands[0].gestures.openPalm, false);
  await detection.dispose();
  assert.equal(closed, true);
});
