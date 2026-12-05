import type {
  MoveNetModelConfig,
  PoseDetector,
  PosenetModelConfig,
} from '@tensorflow-models/pose-detection';
import {
  PoseLandmarker,
} from '@mediapipe/tasks-vision';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { defaults } from '@igrajs/core/defaults.js';
import { PoseDetectionOptions } from './PoseDetection.options.js';
import { VideoResourceInstance } from '@igrajs/core/resources/index.js';
import { Renderer } from '@igrajs/core/types/class/Renderer.js';
import type { BlazePoseModelConfig } from '@tensorflow-models/pose-detection/dist/blazepose_mediapipe/types.js';
import type { BodyKeypoint, BodyPose } from '../BodyRecognition.types.js';
import { loadMediaPipeScript, loadMediaPipeVision } from '../mediaPipe.js';

const taskPoseModelPaths = {
  lite: 'https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite/resolve/main/pose_landmarker_lite.task',
  full: 'https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full/resolve/main/pose_landmarker_full.task',
  heavy: 'https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Heavy/resolve/main/pose_landmarker_heavy.task',
};

const taskPoseLandmarkNames = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index',
];

type TaskPoseTrack = {
  id: number;
  x: number;
  y: number;
  missedFrames: number;
};

export class PoseDetection extends Renderer {
  //#region Constructor
  constructor(video: VideoResourceInstance, options?: PoseDetectionOptions) {
    super(defaults(options, PoseDetectionOptions), video);
  }
  //#endregion

  //#region Fields

  poses: BodyPose[] = [];
  detector?: PoseDetector;
  taskDetector?: PoseLandmarker;
  declare options: PoseDetectionOptions;
  private isRendering = false;
  private nextTaskPoseId = 0;
  private taskPoseTracks: TaskPoseTrack[] = [];
  //#endregion

  //#region Initialization
  async init() {
    await super.init();

    if (!this.options.enable) return this;

    if (this.options.engine === 'mediapipe-tasks') {
      this.taskDetector = await this.createTaskDetector();
    } else {
      const poseDetectionApi = await import('@tensorflow-models/pose-detection');
      if (this.options.model === 'BlazePose' && this.options.BlazePose.runtime === 'mediapipe') {
        await loadMediaPipeScript(
          this.options.BlazePose.solutionPath ?? 'https://cdn.jsdelivr.net/npm/@mediapipe/pose',
          'pose.js',
        );
      }
      this.detector = await poseDetectionApi.createDetector(
        this.options.model,
        this.getModelConfig(),
      );
    }

    this.startInterval();

    return this;
  }

  private async createTaskDetector() {
    const options = this.options.mediapipeTasks;
    const modelType = options.modelType ?? 'lite';
    const modelAssetPath = options.modelAssetPath ?? taskPoseModelPaths[modelType];
    const canvas = options.delegate === 'GPU'
      ? new OffscreenCanvas(this.width, this.height)
      : undefined;
    const vision = await loadMediaPipeVision(options.wasmPath);

    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate: options.delegate,
      },
      canvas,
      runningMode: 'VIDEO',
      numPoses: options.numPoses,
      minPoseDetectionConfidence: options.minPoseDetectionConfidence,
      minPosePresenceConfidence: options.minPosePresenceConfidence,
      minTrackingConfidence: options.minTrackingConfidence,
      outputSegmentationMasks: options.outputSegmentationMasks,
    });
  }

  async dispose() {
    this.taskDetector?.close();
    await this.detector?.dispose();
    await super.dispose();
  }

  private getModelConfig() {
    let { model, useModelUrl, MoveNet, BlazePose, PoseNet } = this.options;

    switch (model) {
      case 'MoveNet':
        return {
          ...MoveNet,
          modelUrl: useModelUrl ? MoveNet.modelUrl?.[MoveNet.modelType] : undefined,
        } as MoveNetModelConfig;
      case 'PoseNet':
        return {
          ...PoseNet,
          modelUrl: useModelUrl ? PoseNet.modelUrl?.[PoseNet.architecture] : undefined,
        } as PosenetModelConfig;
      case 'BlazePose':
        return {
          ...BlazePose,
          detectorModelUrl: useModelUrl
            ? BlazePose.detectorModelUrl?.[BlazePose.modelType]
            : undefined,
          landmarkModelUrl: useModelUrl
            ? BlazePose.landmarkModelUrl?.[BlazePose.modelType]
            : undefined,
        } as BlazePoseModelConfig;
    }
  }

  //#endregion

  //#region Update
  async render() {
    if (this.isRendering) return;
    this.isRendering = true;

    try {
      if (this.taskDetector) {
        const result = this.taskDetector.detectForVideo(this.video.element, performance.now());
        try {
          this.poses = this.fromTaskResult(result);
        } finally {
          result.close();
        }
        return;
      }

      if (this.detector) {
        this.poses = (await this.detector.estimatePoses(this.video.element)) as BodyPose[];
      }
    } finally {
      this.isRendering = false;
    }
  }

  private fromTaskResult(result: PoseLandmarkerResult): BodyPose[] {
    const video = this.video.element as HTMLVideoElement;
    const width = video.videoWidth || this.width;
    const height = video.videoHeight || this.height;

    const unmatchedTracks = new Set(this.taskPoseTracks.map((track) => track.id));
    const currentTracks: TaskPoseTrack[] = [];
    const poses = result.landmarks.map((landmarks, poseIndex) => {
      const center = this.getTaskPoseCenter(landmarks);
      let nearestTrack: TaskPoseTrack | undefined;
      let nearestDistance = 0.25;

      for (const track of this.taskPoseTracks) {
        if (!unmatchedTracks.has(track.id) || track.missedFrames > 5) continue;
        const distance = Math.hypot(center.x - track.x, center.y - track.y);
        if (distance < nearestDistance) {
          nearestTrack = track;
          nearestDistance = distance;
        }
      }

      const id = nearestTrack?.id ?? this.nextTaskPoseId++;
      if (nearestTrack) unmatchedTracks.delete(nearestTrack.id);
      currentTracks.push({ ...center, id, missedFrames: 0 });
      const keypoints: BodyKeypoint[] = landmarks.map((landmark, index) => ({
        name: taskPoseLandmarkNames[index],
        x: landmark.x * width,
        y: landmark.y * height,
        z: landmark.z,
        score: landmark.visibility,
        visibility: landmark.visibility,
        presence: landmark.presence,
      }));
      const visibleScores = keypoints
        .map((keypoint) => keypoint.visibility ?? keypoint.presence)
        .filter((score): score is number => score !== undefined);
      const score = visibleScores.length
        ? visibleScores.reduce((total, value) => total + value, 0) / visibleScores.length
        : 0;
      const keypoints3D = result.worldLandmarks[poseIndex]?.map((landmark, index) => ({
        name: taskPoseLandmarkNames[index],
        x: landmark.x,
        y: landmark.y,
        z: landmark.z,
        score: landmark.visibility,
        visibility: landmark.visibility,
        presence: landmark.presence,
      }));

      return { id, score, keypoints, keypoints3D };
    });

    const missedTracks = this.taskPoseTracks
      .filter((track) => unmatchedTracks.has(track.id) && track.missedFrames < 5)
      .map((track) => ({ ...track, missedFrames: track.missedFrames + 1 }));
    this.taskPoseTracks = [...currentTracks, ...missedTracks];

    return poses;
  }

  private getTaskPoseCenter(landmarks: PoseLandmarkerResult['landmarks'][number]) {
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];
    const fallback = landmarks[0];

    if (leftHip && rightHip) {
      return { x: (leftHip.x + rightHip.x) / 2, y: (leftHip.y + rightHip.y) / 2 };
    }

    return { x: fallback.x, y: fallback.y };
  }
  //#endregion
}
