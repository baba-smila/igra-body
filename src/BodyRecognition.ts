import { BodySegmentation } from './bodySegmentation/BodySegmentation.js';
import { PoseDetection } from './poseDetection/PoseDetection.js';
import { HandDetection } from './handDetection/HandDetection.js';
import { defaults } from '@igrajs/core/defaults.js';
import type { Observer } from './BodyRecognition.types.js';
import _ from 'lodash';
import { PluginAPI } from '@igrajs/core/internal/types/plugins/Plugin.js';
import { VideoResourceInstance } from '@igrajs/core/resources/index.js';
import { Vector } from '@igrajs/core/math/index.js';
import { Disposable } from '@igrajs/core/types/Disposable.js';
import { BodyRecognitionOptions, BodyRecognitionPOVOptions } from './BodyRecognition.options.js';
import { _global } from '@igrajs/core/internal/state.js';

//#region Quick creation
export async function createBodyRecognition(
  options?: BodyRecognitionOptions,
  video?: VideoResourceInstance,
) {
  const instance = new BodyRecognition(video, options);

  await instance.init();

  return instance;
}
//#endregion

export class BodyRecognition implements PluginAPI, Disposable {
  //#region Constructor
  constructor(
    public video: VideoResourceInstance,
    options?: BodyRecognitionOptions,
  ) {
    this.options = defaults(options, BodyRecognitionOptions);
  }
  //#endregion

  async dispose() {
    await Promise.all([
      this.segmentation?.dispose(),
      this.poseDetection?.dispose(),
      this.handDetection?.dispose(),
    ]);
  }

  //#region Fields
  // private systems: BRSystem[] = [];
  segmentation: BodySegmentation;
  poseDetection: PoseDetection;
  handDetection?: HandDetection;
  options: BodyRecognitionOptions;
  //#endregion

  //#region Init
  async init() {
    const { segmentation, poseDetection, handDetection } = this.options;
    const poseUsesTensorflow =
      poseDetection?.enable &&
      poseDetection.engine === 'tensorflow' &&
      (poseDetection.model !== 'BlazePose' || poseDetection.BlazePose?.runtime === 'tfjs');
    const segmentationUsesTensorflow =
      segmentation.enable &&
      segmentation.engine === 'tensorflow' &&
      segmentation.runtime === 'tfjs';

    if ((poseUsesTensorflow || segmentationUsesTensorflow) && !_global.tfInitialized) {
      const tf = await import('@tensorflow/tfjs');
      const { backend } = this.options;

      await tf.setBackend(backend);
      await tf.ready();

      _global.tfInitialized = true;
    }

    if (segmentation.enable) {
      this.segmentation = await new BodySegmentation(this.video, segmentation).init();
    }
    if (poseDetection?.enable) {
      this.poseDetection = await new PoseDetection(this.video, poseDetection).init();
    }
    if (handDetection?.enable) {
      this.handDetection = await new HandDetection(this.video, handDetection).init();
    }

    return this;
  }

  //#endregion

  //#region Observers
  getHands() {
    return this.handDetection?.hands ?? [];
  }

  private _firstObserverId: number;
  getObservers() {
    if (!this.poseDetection?.poses?.length) return [];

    const observers = this.poseDetection.poses.map((pose, index) => {
      const observer: Observer = {
        pose,
        score: pose.score ?? 0,
        id: pose.id ?? index,
        keypoints: pose.keypoints,
        eyes: {},
      };

      observer.nose = pose.keypoints.find((keypoint) => keypoint.name === 'nose');
      const leftEye = pose.keypoints.find((keypoint) =>
        ['left_eye', 'left_eye_inner'].includes(keypoint.name ?? ''),
      );
      const rightEye = pose.keypoints.find((keypoint) =>
        ['right_eye', 'right_eye_inner'].includes(keypoint.name ?? ''),
      );
      observer.eyes = {
        left: leftEye,
        right: rightEye,
      };

      const { focalLengthPx, averageEyeDistanceCm = 6.3 } =
        this.options.pov.calibration ?? {};
      if (leftEye && rightEye && focalLengthPx && focalLengthPx > 0) {
        const eyeDistance = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
        if (eyeDistance > 0) {
          observer.distance =
            (averageEyeDistanceCm * focalLengthPx * 10) / eyeDistance;
        }
      }

      return observer;
    });

    if (this._firstObserverId === undefined && observers.length) {
      this._firstObserverId = observers[0].id;
    }

    const sortByPosition = observers
      .filter((observer) => observer.nose)
      .sort((a, b) => a.nose.x - b.nose.x);

    let position = 0;
    for (const observer of sortByPosition) {
      observer.ltrPosition = position++;
      observer.middle = observer.ltrPosition === Math.floor(sortByPosition.length / 2);
      observer.first = observer.id === this._firstObserverId;
    }

    return observers;
  }
  //#endregion

  //#region POV (x, y, z)
  private _currentPov: Vector;
  getPOV(
    width?: number, // Display width - used for perspective normalization
    height?: number, // Display height - used for perspective normalization
    options?: BodyRecognitionPOVOptions,
  ) {
    const video = this.video;
    width = width ?? video.width;
    height = height ?? video.height;
    const { strategy, lerp, relativeToCenter, autoCenter } = options ?? this.options.pov;
    if (!this._currentPov) this._currentPov = new Vector(width / 2, height / 2);

    // Default perspective
    let pov: Vector;

    // Get the noses
    const observers = this.getObservers().filter((observer) => observer.nose);

    // Calculate the perspective based on the noses
    if (observers.length) {
      switch (strategy) {
        case 'average':
          pov = byAverage();
          break;
        case 'middleObserver':
          pov = byMiddleObserver();
          if (!pov) pov = byAverage();
          break;
        case 'firstObserver':
          pov = byFirstObserver();
          if (!pov) pov = byMiddleObserver();
          if (!pov) pov = byAverage();
          break;
      }
    }

    if (!pov) {
      if (autoCenter) pov = new Vector(video.width / 2, video.height / 2);
      else return this._currentPov;
    }

    pov.x = Math.max(0, Math.min(pov.x, video.width));
    pov.y = Math.max(0, Math.min(pov.y, video.height));

    // Normalize the perspective
    pov = new Vector((pov.x / video.width) * width, (pov.y / video.height) * height);

    if (relativeToCenter) pov = new Vector(pov.x - width / 2, pov.y - height / 2);

    const distance = this.getDistance() ?? 0; // Make uncalibrated distance explicit
    if (distance !== undefined) pov.z = distance;

    if (lerp) pov = this._currentPov.lerp(pov, lerp.time, lerp.easing);

    this._currentPov = pov;

    return pov;

    function byFirstObserver() {
      const firstObserver = observers.find((observer) => observer.first);
      if (!firstObserver?.nose) return null;
      return new Vector(firstObserver.nose.x, firstObserver.nose.y);
    }

    function byMiddleObserver() {
      const middleObserver = observers.find((observer) => observer.middle);
      if (!middleObserver?.nose) return null;
      return new Vector(middleObserver.nose.x, middleObserver.nose.y);
    }

    function byAverage() {
      const noses = observers.map((c) => c.nose);
      if (!noses?.length) return null;
      return new Vector(_.meanBy(noses, 'x'), _.meanBy(noses, 'y'));
    }
  }
  //#endregion

  //#region Distance
  getDistance() {
    const { strategy = 'first' } = this.options.pov;
    const observers = this.getObservers().filter(
      (observer) => observer.distance !== undefined,
    );
    if (!observers.length) return undefined;

    let distance: number | undefined;

    // Calculate the distance based on the noses
    if (observers.length) {
      switch (strategy) {
        case 'average':
          distance = byAverage();
          break;
        case 'middleObserver':
          distance = byMiddleObserver();
          if (!distance) distance = byAverage();
          break;
        case 'firstObserver':
          distance = byFirstObserver();
          if (!distance) distance = byMiddleObserver();
          if (!distance) distance = byAverage();
          break;
      }
    }

    return distance;

    function byAverage() {
      return _.meanBy(observers, 'distance');
    }

    function byMiddleObserver() {
      const middleObserver = observers.find((observer) => observer.middle);
      if (!middleObserver) return null;
      return middleObserver.distance;
    }

    function byFirstObserver() {
      const firstObserver = observers.find((observer) => observer.first);
      if (!firstObserver) return null;
      return firstObserver.distance;
    }
  }
  //#endregion

}
