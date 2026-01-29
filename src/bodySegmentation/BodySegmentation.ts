import {
  createSegmenter as createBodySegmenter,
  toBinaryMask,
  drawMask,
  BodySegmenter,
} from '@tensorflow-models/body-segmentation';
import { defaults } from '@igrajs/core/defaults.js';
import { RGBA } from '@igrajs/core/art/style/color/index.js';
import { BodySegmentationOptions } from './BodySegmentation.options.js';
import '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-webgl';
import '@mediapipe/selfie_segmentation';
import { Segmentation } from '@tensorflow-models/pose-detection/dist/shared/calculators/interfaces/common_interfaces.js';
import { VideoResourceInstance } from '@igrajs/core/resources/index.js';
import { Renderer } from '@igrajs/core/types/class/Renderer.js';

// if (typeof ImageData == 'undefined') {
//   // @ts-ignore
//   global.ImageData = require('canvas').ImageData;
// }

export class BodySegmentation extends Renderer {
  //#region Constructor
  constructor(video: VideoResourceInstance, options?: BodySegmentationOptions) {
    super(defaults(options, BodySegmentationOptions), video);
  }
  //#endregion

  //#region Fields
  segments: Segmentation[] = [];
  mask?: ImageData;
  segmenter: BodySegmenter;
  declare options: BodySegmentationOptions;
  //#endregion

  //#region Initialization
  async init() {
    super.init();

    const { model, runtime, modelType, modelConfig } = this.options;

    this.segmenter = await createBodySegmenter(model, {
      runtime,
      modelType,
      ...modelConfig,
    });

    this.startInterval();

    return this;
  }
  //#endregion

  //#region Update
  async render() {
    const { mask, render } = this.options;

    this.segments = await this.segmenter.segmentPeople(this.video.element);

    if (mask || render) await this.createBinaryMask();
    if (render) await this.renderSegmentation();
  }
  //#endregion

  //#region Render Binary & Draw
  async createBinaryMask() {
    const {
      foreground,
      background,
      drawContour,
      foregroundThreshold,
      foregroundMaskValues,
    } = this.options.style;

    this.mask = await toBinaryMask(
      this.segments,
      RGBA.resolve(foreground).object,
      RGBA.resolve(background).object,
      drawContour,
      foregroundThreshold,
      foregroundMaskValues,
    );
  }

  async renderSegmentation() {
    const { opacity, blurAmount } = this.options.style;

    this.clear();
    drawMask(
      this.context.canvas as any,
      new ImageData(this.width, this.height),
      this.mask,
      opacity,
      blurAmount,
      false,
    );
  }
  //#endregion
}
