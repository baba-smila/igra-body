import {
  SupportedModels as BodySegSupportedModels,
  MediaPipeSelfieSegmentationMediaPipeModelConfig,
  MediaPipeSelfieSegmentationTfjsModelConfig,
} from '@tensorflow-models/body-segmentation';
import { ColorParam } from '@igrajs/core/art/style/color/index.js';
import { RendererOptions } from '@igrajs/core/types/class/Renderer.js';

export type BodySegmentationOptions = RendererOptions & {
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
  runtime: 'mediapipe',
  modelType: 'general',
  model: BodySegSupportedModels.MediaPipeSelfieSegmentation,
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
