import { BodyRecognition } from './BodyRecognition.js';
import { SketchContext } from '@igrajs/core/runtime/index.js';
import {
  BodyRecognitionOptions,
  BodyRecognitionOptionsPaths,
} from './BodyRecognition.options.js';
import {
  VideoResource,
  VideoResourceInstance,
} from '@igrajs/core/resources/video/index.js';
import { Plugin } from '@igrajs/core/internal/types/plugins/index.js';
import { toObject } from '@igrajs/core/array.js';

export class BodyRecognitionPlugin extends Plugin<
  BodyRecognition,
  BodyRecognitionOptions
> {
  name = 'body';
  defaults = BodyRecognitionOptions;
  paths = BodyRecognitionOptionsPaths;
  resourceType = VideoResource;

  async init(context: SketchContext) {
    this.paths.bindings.resource.options = toObject(
      context.runtime.getResourceNames(VideoResource),
    );
  }

  async createInstance(context: SketchContext) {
    const video = context.runtime.getResourceInstance<VideoResourceInstance>(
      VideoResource,
      this.options.resource,
    );

    const bodyRecognition = new BodyRecognition(video, this.options);

    await bodyRecognition.init();

    return bodyRecognition;
  }
}
