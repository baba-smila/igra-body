import { RendererOptions } from '@igrajs/core/types/class/Renderer.js';
import { SketchPaths } from '@igrajs/core/types/sketch/SketchPaths.js';
import { toObject } from '@igrajs/core/array.js';

export type HandGestureOptions = {
  enable?: boolean;
  modelAssetPath?: string;
  pinchStartDistance?: number;
  pinchEndDistance?: number;
  pointStartStraightness?: number;
  pointEndStraightness?: number;
  pointStartCurl?: number;
  pointEndCurl?: number;
  modelStartConfidence?: number;
  modelEndConfidence?: number;
};

export const HandGestureOptions: HandGestureOptions = {
  enable: false,
  pinchStartDistance: 0.3,
  pinchEndDistance: 0.45,
  pointStartStraightness: 0.75,
  pointEndStraightness: 0.55,
  pointStartCurl: 0.2,
  pointEndCurl: 0.4,
  modelStartConfidence: 0.6,
  modelEndConfidence: 0.4,
};

export type HandDetectionOptions = RendererOptions & {
  modelAssetPath?: string;
  wasmPath?: string;
  delegate?: 'CPU' | 'GPU';
  numHands?: number;
  minHandDetectionConfidence?: number;
  minHandPresenceConfidence?: number;
  minTrackingConfidence?: number;
  gestures?: HandGestureOptions;
};

export const HandDetectionOptions: HandDetectionOptions = {
  ...RendererOptions,
  fps: 24,
  delegate: 'GPU',
  numHands: 2,
  minHandDetectionConfidence: 0.5,
  minHandPresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
  gestures: HandGestureOptions,
};

export const HandDetectionOptionsPaths: SketchPaths<HandDetectionOptions> = {
  bindings: {
    delegate: { options: toObject(['GPU', 'CPU']) },
  },
};
