import { GestureRecognizer, HandLandmarker } from '@mediapipe/tasks-vision';
import { defaults } from '@igrajs/core/defaults.js';
import { VideoResourceInstance } from '@igrajs/core/resources/index.js';
import { Renderer } from '@igrajs/core/types/class/Renderer.js';
import type { BodyHand } from '../BodyRecognition.types.js';
import { loadMediaPipeVision } from '../mediaPipe.js';
import { HandDetectionOptions } from './HandDetection.options.js';
import { matchHands, recognizeHandGestures, validateGestureOptions } from './HandGestures.js';

const modelPath =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const gestureModelPath =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

const names = [
  'wrist',
  'thumb_cmc', 'thumb_mcp', 'thumb_ip', 'thumb_tip',
  'index_finger_mcp', 'index_finger_pip', 'index_finger_dip', 'index_finger_tip',
  'middle_finger_mcp', 'middle_finger_pip', 'middle_finger_dip', 'middle_finger_tip',
  'ring_finger_mcp', 'ring_finger_pip', 'ring_finger_dip', 'ring_finger_tip',
  'pinky_mcp', 'pinky_pip', 'pinky_dip', 'pinky_tip',
];

export class HandDetection extends Renderer {
  declare options: HandDetectionOptions;
  hands: BodyHand[] = [];
  detector?: HandLandmarker;
  gestureRecognizer?: GestureRecognizer;

  constructor(video: VideoResourceInstance, options?: HandDetectionOptions) {
    super(defaults(options, HandDetectionOptions), video);
  }

  async init() {
    await super.init();
    if (!this.options.enable) return this;

    const options = this.options;
    if (options.gestures?.enable) validateGestureOptions(options.gestures);
    const vision = await loadMediaPipeVision(options.wasmPath);
    const common = {
      baseOptions: {
        modelAssetPath: options.gestures?.enable
          ? options.gestures.modelAssetPath ?? gestureModelPath
          : options.modelAssetPath ?? modelPath,
        delegate: options.delegate,
      },
      canvas: options.delegate === 'GPU' ? new OffscreenCanvas(this.width, this.height) : undefined,
      runningMode: 'VIDEO' as const,
      numHands: options.numHands,
      minHandDetectionConfidence: options.minHandDetectionConfidence,
      minHandPresenceConfidence: options.minHandPresenceConfidence,
      minTrackingConfidence: options.minTrackingConfidence,
    };
    if (options.gestures?.enable) {
      this.gestureRecognizer = await GestureRecognizer.createFromOptions(vision, common);
    } else {
      this.detector = await HandLandmarker.createFromOptions(vision, common);
    }
    this.startInterval();
    return this;
  }

  async render() {
    if (!this.detector && !this.gestureRecognizer) return;
    const video = this.video.element;
    if (video.readyState < 2) return;

    const gestureResult = this.gestureRecognizer?.recognizeForVideo(video, performance.now());
    const result = gestureResult ?? this.detector.detectForVideo(video, performance.now());
    const width = video.videoWidth || this.width;
    const height = video.videoHeight || this.height;
    const hands: BodyHand[] = result.landmarks.map((landmarks, index) => ({
      handedness: result.handedness[index]?.[0]?.categoryName,
      score: result.handedness[index]?.[0]?.score,
      keypoints: landmarks.map((point, i) => ({
        name: names[i],
        x: point.x * width,
        y: point.y * height,
        z: point.z,
      })),
      keypoints3D: result.worldLandmarks[index]?.map((point, i) => ({
        name: names[i],
        x: point.x,
        y: point.y,
        z: point.z,
      })),
    }));
    if (gestureResult) {
      const matches = matchHands(hands, this.hands);
      hands.forEach((hand, index) => {
        hand.gestures = recognizeHandGestures(
          hand,
          gestureResult.gestures[index]?.[0],
          this.options.gestures,
          matches[index]?.gestures,
        );
      });
    }
    this.hands = hands;
  }

  async dispose() {
    await super.dispose();
    this.detector?.close();
    this.gestureRecognizer?.close();
    this.detector = undefined;
    this.gestureRecognizer = undefined;
    this.hands = [];
  }
}
