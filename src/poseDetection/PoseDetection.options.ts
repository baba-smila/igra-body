import { d } from '@igrajs/core/defaults.js';
import type {
  PoseNetArchitecture,
  PoseNetOutputStride,
  MobileNetMultiplier,
} from '@tensorflow-models/pose-detection/dist/posenet/types.js';
import type { io } from '@tensorflow/tfjs';
import type { TrackerConfig } from '@tensorflow-models/pose-detection/dist/calculators/interfaces/config_interfaces.js';
import { SketchPaths } from '@igrajs/core/types/sketch/SketchPaths.js';
import { RendererOptions } from '@igrajs/core/types/class/Renderer.js';
import type {
  InputResolution,
  QuantBytes,
  SupportedModels,
  TrackerType,
} from '@tensorflow-models/pose-detection';
import { toObject } from '@igrajs/core/array.js';

//#region Defaults
export type PoseDetectionOptions = RendererOptions & {
  engine?: 'mediapipe-tasks' | 'tensorflow';
  mediapipeTasks?: {
    modelType?: 'lite' | 'full' | 'heavy';
    modelAssetPath?: string;
    wasmPath?: string;
    delegate?: 'CPU' | 'GPU';
    numPoses?: number;
    minPoseDetectionConfidence?: number;
    minPosePresenceConfidence?: number;
    minTrackingConfidence?: number;
    outputSegmentationMasks?: boolean;
  };
  model?: SupportedModels;
  useModelUrl?: boolean;
  MoveNet?: PoseDetectionMoveNetModelConfig;
  PoseNet?: PoseDetectionPoseNetModelConfig;
  BlazePose?: PoseDetectionBlazePoseModelConfig;
};

export type PoseDetectionBlazePoseModelConfig = {
  modelType?: 'full' | 'heavy' | 'lite';
  runtime?: 'tfjs' | 'mediapipe';
  solutionPath?: string;
  detectorModelUrl?: string | io.IOHandler;
  landmarkModelUrl?: {
    full: string | io.IOHandler;
    heavy: string | io.IOHandler;
    lite: string | io.IOHandler;
  };
  maxContinuousChecks?: number;
  minDetectionConfidence?: number;
  minTrackingConfidence?: number;
  enableSegmentation?: boolean;
  smoothSegmentation?: boolean;
};

export type PoseDetectionMoveNetModelConfig = {
  modelType?: 'SinglePose.Lightning' | 'MultiPose.Lightning' | 'SinglePose.Thunder';
  modelUrl?: {
    'SinglePose.Lightning': string | io.IOHandler;
    'MultiPose.Lightning': string | io.IOHandler;
    'SinglePose.Thunder': string | io.IOHandler;
  };
  enableSmoothing?: boolean;
  enableTracking?: boolean;
  trackerType?: 'boundingBox' | 'keypoint';
  trackerConfig?: TrackerConfig;
  minPoseScore?: number;
  multiPoseMaxDimension?: number;
};

export type PoseDetectionPoseNetModelConfig = {
  architecture?: PoseNetArchitecture;
  modelUrl?: {
    MobileNetV1: string | io.IOHandler;
    ResNet50: string | io.IOHandler;
  };
  outputStride?: PoseNetOutputStride;
  multiplier?: MobileNetMultiplier;
  quantBytes?: QuantBytes;
  maxPoses?: number;
  flipHorizontal?: boolean;
  scoreThreshold?: number;
  nmsRadius?: number;
  inputResolution?: InputResolution;
};

export const PoseDetectionOptions: PoseDetectionOptions = {
  ...RendererOptions,
  fps: 24,
  engine: 'mediapipe-tasks',
  mediapipeTasks: {
    modelType: 'heavy',
    delegate: 'GPU',
    numPoses: 4,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputSegmentationMasks: false,
  },
  model: 'MoveNet' as SupportedModels,
  MoveNet: {
    modelType: 'MultiPose.Lightning',
    modelUrl: {
      'SinglePose.Lightning': 'assets/model/movenet/singlepose-lightning/model.json',
      'MultiPose.Lightning': 'assets/model/movenet/multipose-lightning/model.json',
      'SinglePose.Thunder': 'assets/model/movenet/singlepose-thunder/model.json',
    },
    enableTracking: true,
    trackerType: 'keypoint' as TrackerType,
    minPoseScore: 0.5,
    // multiPoseMaxDimension: 512,
    // trackerConfig: {
    //   maxAge: 5,
    //   maxTracks: 10,
    //   minSimilarity: 0.3,
    //   keypointTrackerParams: {
    //     keypointConfidenceThreshold: 0.3,
    //     keypointFalloff: [0.5, 0.5],
    //     minNumberOfKeypoints: 5,
    //   },
    // },
  },
  BlazePose: {
    modelType: 'full',
    detectorModelUrl: 'assets/model/blazepose/detector/model.json',
    landmarkModelUrl: {
      full: 'assets/model/blazepose/landmark-full/model.json',
      heavy: 'assets/model/blazepose/landmark-heavy/model.json',
      lite: 'assets/model/blazepose/landmark-lite/model.json',
    },
    runtime: 'mediapipe',
    maxContinuousChecks: 5,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
    enableSegmentation: false,
    smoothSegmentation: false,
  },
  PoseNet: {
    architecture: 'MobileNetV1',
    modelUrl: {
      MobileNetV1: 'assets/model/posenet/mobilenet/model.json',
      ResNet50: 'assets/model/posenet/resnet/model.json',
    },
    outputStride: 16,
    multiplier: 0.75,
    quantBytes: 2,
    maxPoses: 1,
    flipHorizontal: false,
    scoreThreshold: 0.5,
    nmsRadius: 20,
  },
};

export const PoseDetectionOptionsPaths: SketchPaths<PoseDetectionOptions> = {
  bindings: {
    engine: {
      options: toObject(['mediapipe-tasks', 'tensorflow']),
    },
    mediapipeTasks: {
      modelType: {
        options: toObject(['lite', 'full', 'heavy']),
      },
      delegate: {
        options: toObject(['GPU', 'CPU']),
      },
    },
    model: {
      options: toObject(['MoveNet', 'BlazePose', 'PoseNet']),
    },
    MoveNet: {
      modelType: {
        options: toObject(['SinglePose.Lightning', 'SinglePose.Thunder', 'MultiPose.Lightning']),
      },
      trackerType: {
        options: toObject(['boundingBox', 'keypoint']),
      },
    },
    PoseNet: {
      architecture: {
        options: toObject(['MobileNetV1', 'ResNet50']),
      },
    },
    BlazePose: {
      modelType: {
        options: toObject(['full', 'heavy', 'lite']),
      },
      runtime: {
        options: toObject(['mediapipe', 'tfjs']),
      },
    },
  },
};
//#endregion
