import {
  MoveNetModelConfig,
  Pose,
  PoseDetector,
  PosenetModelConfig,
  createDetector,
} from '@tensorflow-models/pose-detection';
import { defaults } from '@igrajs/core/defaults.js';
import { PoseDetectionOptions } from './PoseDetection.options.js';
import { VideoResourceInstance } from '@igrajs/core/resources/index.js';
import { Renderer } from '@igrajs/core/types/class/Renderer.js';
import { BlazePoseModelConfig } from '@tensorflow-models/pose-detection/dist/blazepose_mediapipe/types.js';

export class PoseDetection extends Renderer {
  //#region Constructor
  constructor(video: VideoResourceInstance, options?: PoseDetectionOptions) {
    super(defaults(options, PoseDetectionOptions), video);
  }
  //#endregion

  //#region Fields

  poses: Pose[];
  detector: PoseDetector;
  // renderer: SkeletonRenderer;
  declare options: PoseDetectionOptions;
  //#endregion

  //#region Initialization
  async init() {
    super.init();

    this.detector = await createDetector(
      this.options.model,
      this.getModelConfig(),
    );
    // this.renderer = new SkeletonRenderer(
    //   model,
    //   this.video,
    //   this.options.rendererOptions,
    // );
    // this.canvas = this.renderer.canvas;

    this.startInterval();

    return this;
  }

  private getModelConfig() {
    let { model, useModelUrl, MoveNet, BlazePose, PoseNet } = this.options;

    switch (model) {
      case 'MoveNet':
        return {
          ...MoveNet,
          modelUrl: useModelUrl
            ? MoveNet.modelUrl?.[MoveNet.modelType]
            : undefined,
        } as MoveNetModelConfig;
      case 'PoseNet':
        return {
          ...PoseNet,
          modelUrl: useModelUrl
            ? PoseNet.modelUrl?.[PoseNet.architecture]
            : undefined,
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
    // const { render } = this.options;

    this.poses = await this.detector.estimatePoses(this.video.element);

    // if (render) await this.renderSkeleton();
  }
  //#endregion

  //#region Draw
  // async renderSkeleton() {
  //   this.renderer.render(this.poses);
  //   this.canvas = this.renderer.canvas;
  // }
  //#endregion
}
