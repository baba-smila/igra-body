import type {
  SupportedModels as BodySegSupportedModels,
  MediaPipeSelfieSegmentationMediaPipeModelConfig,
  MediaPipeSelfieSegmentationTfjsModelConfig,
} from '@tensorflow-models/body-segmentation';
import { ColorParam } from '@igrajs/core/art/style/color/index.js';
import { RendererOptions } from '@igrajs/core/types/class/Renderer.js';
import { SketchPaths } from '@igrajs/core/types/sketch/SketchPaths.js';
import { toObject } from '@igrajs/core/array.js';

export type BodySegmentationOptions = RendererOptions & {
  engine?: 'mediapipe-tasks' | 'tensorflow';
  mediapipeTasks?: {
    modelType?: 'selfieSquare' | 'selfieLandscape' | 'selfieMulticlass' | 'hair' | 'deeplab';
    modelAssetPath?: string;
    wasmPath?: string;
    delegate?: 'CPU' | 'GPU';
    outputCategoryMask?: boolean;
    outputConfidenceMasks?: boolean;
    foregroundMaskValues?: number[];
  };
  mask?: boolean;
  runtime?: 'mediapipe' | 'tfjs';
  modelType?: 'general' | 'landscape';
  model?: BodySegSupportedModels;
  modelConfig?:
    | MediaPipeSelfieSegmentationMediaPipeModelConfig
    | MediaPipeSelfieSegmentationTfjsModelConfig;
  style?: {
    foreground?: ColorParam;
    background?: ColorParam;
    drawContour?: boolean;
    foregroundThreshold?: number;
    foregroundMaskValues?: number[];
    opacity?: number;
    blurAmount?: number;
  };
};

export const BodySegmentationOptions: BodySegmentationOptions = {
  ...RendererOptions,
  fps: 24,
  engine: 'mediapipe-tasks',
  mediapipeTasks: {
    modelType: 'selfieLandscape',
    delegate: 'GPU',
    outputCategoryMask: true,
    outputConfidenceMasks: true,
  },
  runtime: 'mediapipe',
  modelType: 'general',
  model: 'MediaPipeSelfieSegmentation' as BodySegSupportedModels,
  modelConfig: {
    runtime: 'mediapipe',
    solutionPath: 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation',
  },
  style: {
    background: 'rgba(0, 0, 0, 0)',
    foreground: 'rgba(255, 255, 255, 0.5)',
    drawContour: false,
    foregroundThreshold: 0.6,
    opacity: 1,
    blurAmount: 5,
  },
};

export const BodySegmentationOptionsPaths: SketchPaths<BodySegmentationOptions> = {
  bindings: {
    engine: {
      options: toObject(['mediapipe-tasks', 'tensorflow']),
    },
    runtime: {
      options: toObject(['mediapipe', 'tfjs']),
    },
    modelType: {
      options: toObject(['general', 'landscape']),
    },
    mediapipeTasks: {
      modelType: {
        options: toObject([
          'selfieSquare',
          'selfieLandscape',
          'selfieMulticlass',
          'hair',
          'deeplab',
        ]),
      },
      delegate: {
        options: toObject(['GPU', 'CPU']),
      },
    },
  },
};
