import type { BodySegmenter } from '@tensorflow-models/body-segmentation';
import {
  ImageSegmenter,
} from '@mediapipe/tasks-vision';
import type { ImageSegmenterResult } from '@mediapipe/tasks-vision';
import { defaults } from '@igrajs/core/defaults.js';
import { Color } from '@igrajs/core/art/style/color/index.js';
import { BodySegmentationOptions } from './BodySegmentation.options.js';
import type { Segmentation } from '@tensorflow-models/pose-detection/dist/shared/calculators/interfaces/common_interfaces.js';
import { VideoResourceInstance } from '@igrajs/core/resources/index.js';
import { Renderer } from '@igrajs/core/types/class/Renderer.js';
import { loadMediaPipeScript, loadMediaPipeVision } from '../mediaPipe.js';

const taskSegmentationModelPaths = {
  selfieSquare:
    'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square/resolve/main/selfie_segmenter.tflite',
  selfieLandscape:
    'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Landscape/resolve/main/selfie_segmenter_landscape.tflite',
  selfieMulticlass:
    'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass/resolve/main/selfie_multiclass_256x256.tflite',
  hair: 'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Hair/resolve/main/hair_segmenter.tflite',
  deeplab:
    'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-DeepLab-V3/resolve/main/deeplab_v3.tflite',
};

const taskForegroundMaskValues = {
  selfieSquare: [1],
  selfieLandscape: [1],
  selfieMulticlass: [1, 2, 3, 4, 5],
  hair: [1],
  deeplab: [15],
};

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
  segmenter?: BodySegmenter;
  taskSegmenter?: ImageSegmenter;
  declare options: BodySegmentationOptions;
  private isRendering = false;
  private segmentationApi?: typeof import('@tensorflow-models/body-segmentation');
  private maskCanvas: OffscreenCanvas;
  //#endregion

  //#region Initialization
  async init() {
    await super.init();
    this.maskCanvas = new OffscreenCanvas(this.width, this.height);

    if (!this.options.enable) return this;

    if (this.options.engine === 'mediapipe-tasks') {
      this.taskSegmenter = await this.createTaskSegmenter();
      this.startInterval();
      return this;
    }

    const { model, runtime, modelType, modelConfig } = this.options;
    if (runtime === 'tfjs') {
      await import('@tensorflow/tfjs-core');
      await import('@tensorflow/tfjs-backend-webgl');
    }
    this.segmentationApi = await import('@tensorflow-models/body-segmentation');

    if (runtime === 'mediapipe') {
      await loadMediaPipeScript(
        (modelConfig as { solutionPath?: string })?.solutionPath ??
          'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation',
        'selfie_segmentation.js',
      );
    }
    this.segmenter = await this.segmentationApi.createSegmenter(model, {
      runtime,
      modelType,
      ...modelConfig,
    });

    this.startInterval();

    return this;
  }

  private async createTaskSegmenter() {
    const options = this.options.mediapipeTasks;
    const modelType = options.modelType ?? 'selfieLandscape';
    const modelAssetPath = options.modelAssetPath ?? taskSegmentationModelPaths[modelType];
    const canvas = options.delegate === 'GPU'
      ? new OffscreenCanvas(this.width, this.height)
      : undefined;
    const vision = await loadMediaPipeVision(options.wasmPath);

    return ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate: options.delegate,
      },
      canvas,
      runningMode: 'VIDEO',
      outputCategoryMask: options.outputCategoryMask ?? true,
      outputConfidenceMasks: options.outputConfidenceMasks ?? true,
    });
  }

  async dispose() {
    this.taskSegmenter?.close();
    await this.segmenter?.dispose();
    await super.dispose();
  }
  //#endregion

  //#region Update
  async render() {
    const { mask, render } = this.options;
    if (this.isRendering) return;
    this.isRendering = true;

    try {
      if (this.taskSegmenter) {
        const result = this.taskSegmenter.segmentForVideo(
          this.video.element,
          performance.now(),
        );
        try {
          this.segments = [];
          this.mask = mask || render ? this.createTaskMask(result) : undefined;
          if (render && this.mask) await this.renderSegmentation();
        } finally {
          result.close();
        }
        return;
      }

      if (!this.segmenter) return;
      this.segments = await this.segmenter.segmentPeople(this.video.element);

      if (mask || render) await this.createBinaryMask();
      if (render) await this.renderSegmentation();
    } finally {
      this.isRendering = false;
    }
  }

  private createTaskMask(result: ImageSegmenterResult) {
    const { modelType = 'selfieLandscape', foregroundMaskValues } = this.options.mediapipeTasks;
    const foregroundValues = foregroundMaskValues ?? taskForegroundMaskValues[modelType];
    const { foreground, background, foregroundThreshold } = this.options.style;
    const foregroundColor = Color.resolve(foreground).object;
    const backgroundColor = Color.resolve(background).object;
    const confidenceMasks = result.confidenceMasks?.map((confidenceMask) =>
      confidenceMask.getAsFloat32Array(),
    );
    const width = result.categoryMask?.width ?? result.confidenceMasks?.[0]?.width;
    const height = result.categoryMask?.height ?? result.confidenceMasks?.[0]?.height;
    if (!width || !height) return undefined;

    const categories = result.categoryMask?.getAsUint8Array() ?? new Uint8Array(width * height);
    if (!result.categoryMask && confidenceMasks) {
      for (let pixel = 0; pixel < categories.length; pixel++) {
        let highestConfidence = -1;
        for (let category = 0; category < confidenceMasks.length; category++) {
          const confidence = confidenceMasks[category]?.[pixel] ?? 0;
          if (confidence > highestConfidence) {
            highestConfidence = confidence;
            categories[pixel] = category;
          }
        }
      }
    }

    const image = new ImageData(width, height);

    for (let pixel = 0; pixel < categories.length; pixel++) {
      const category = categories[pixel];
      const isForeground = foregroundValues.includes(category);
      const confidence = isForeground && confidenceMasks?.length
        ? Math.max(...foregroundValues.map((value) => confidenceMasks[value]?.[pixel] ?? 0))
        : isForeground ? 1 : 0;
      const included = isForeground && confidence >= (foregroundThreshold ?? 0.5);
      const color = included ? foregroundColor : backgroundColor;
      const offset = pixel * 4;

      image.data[offset] = color.r;
      image.data[offset + 1] = color.g;
      image.data[offset + 2] = color.b;
      image.data[offset + 3] = included ? Math.round(color.a * confidence) : color.a;
    }

    return image;
  }
  //#endregion

  //#region Render Binary & Draw
  async createBinaryMask() {
    if (!this.segmentationApi) return;
    const { foreground, background, drawContour, foregroundThreshold, foregroundMaskValues } =
      this.options.style;

    this.mask = await this.segmentationApi.toBinaryMask(
      this.segments,
      Color.resolve(foreground).object,
      Color.resolve(background).object,
      drawContour,
      foregroundThreshold,
      foregroundMaskValues,
    );
  }

  async renderSegmentation() {
    if (!this.mask) return;
    const { opacity, blurAmount } = this.options.style;
    if (this.maskCanvas.width !== this.mask.width || this.maskCanvas.height !== this.mask.height) {
      this.maskCanvas.width = this.mask.width;
      this.maskCanvas.height = this.mask.height;
    }
    const maskContext = this.maskCanvas.getContext('2d');
    if (!maskContext) return;
    maskContext.putImageData(this.mask, 0, 0);

    this.clear();
    this.context.d2.save();
    this.context.d2.globalAlpha = opacity;
    this.context.d2.filter = blurAmount > 0 ? `blur(${blurAmount}px)` : 'none';
    this.context.d2.drawImage(this.maskCanvas, 0, 0, this.width, this.height);
    this.context.d2.restore();
  }
  //#endregion
}
