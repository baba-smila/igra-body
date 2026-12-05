import { PoseDetectionOptions, PoseDetectionOptionsPaths } from './poseDetection/index.js';
import { HandDetectionOptions, HandDetectionOptionsPaths } from './handDetection/index.js';
import {
  BodySegmentationOptions,
  BodySegmentationOptionsPaths,
} from './bodySegmentation/index.js';
import { d } from '@igrajs/core/defaults.js';
import { PluginOptions } from '@igrajs/core/internal/types/plugins/index.js';
import { LerpEasing, LerpOptions } from '@igrajs/core/math/lerp.js';
import { SketchPaths } from '@igrajs/core/types/sketch/SketchPaths.js';
import { toObject } from '@igrajs/core/array.js';

export type BodyRecognitionOptions = PluginOptions & {
  backend?: 'webgl' | 'webgpu' | 'cpu';
  segmentation?: BodySegmentationOptions;
  poseDetection?: PoseDetectionOptions;
  handDetection?: HandDetectionOptions;
  pov?: BodyRecognitionPOVOptions;
};

export type BodyRecognitionPOVOptions = {
  strategy?: 'firstObserver' | 'middleObserver' | 'average'; // First to enter the camera, middle observer or average of all
  lerp?: LerpOptions; // Lerp value for smoothing
  relativeToCenter?: boolean; // Relative to center of the canvas
  autoCenter?: boolean; // Back to center when no observers
  calibration?: {
    focalLengthPx?: number;
    averageEyeDistanceCm?: number;
  };
};

export const BodyRecognitionOptions: BodyRecognitionOptions = {
  ...d(PluginOptions),
  enable: true,
  backend: 'webgl',
  segmentation: d(BodySegmentationOptions),
  poseDetection: d(PoseDetectionOptions),
  handDetection: d(HandDetectionOptions),
  pov: {
    strategy: 'firstObserver',
    lerp: {
      time: 0.1,
      easing: 'linear',
    },
  },
};

export const BodyRecognitionOptionsPaths: SketchPaths<BodyRecognitionOptions> = {
  breaking: ['*', '!pov*', '!segmentation.style*'],
  bindings: {
    resource: {
      options: null,
    },
    backend: {
      options: toObject(['webgl', 'webgpu', 'cpu']),
    },
    pov: {
      strategy: {
        options: toObject(['firstObserver', 'middleObserver', 'average']),
      },
    },
    segmentation: BodySegmentationOptionsPaths.bindings,
    poseDetection: PoseDetectionOptionsPaths.bindings,
    handDetection: HandDetectionOptionsPaths.bindings,
  },
};

export * from './bodySegmentation/BodySegmentation.options.js';
export * from './poseDetection/PoseDetection.options.js';
export * from './handDetection/HandDetection.options.js';
