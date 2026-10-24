# @igrajs/body

Body-recognition plugin for **IGRAjs**. Turns a webcam (or video) feed into sketch-ready data: tracked people as `Observer`s with keypoints and estimated distance, a smoothed point-of-view vector, and body-segmentation masks — powered by TensorFlow.js and MediaPipe.

## Install

```bash
pnpm add @igrajs/body
```

Requires `@igrajs/core` (peer workspace package). ML models load from CDN by default, or from local assets (see your sketches' `assets/models/` folder).

## Usage in a sketch

```ts
import { sketch } from '@igrajs/core';
import { BodyRecognitionPlugin } from '@igrajs/body';

export default sketch(
  {
    name: 'Body Sketch',
    resources: { camera: { source: 'camera' } },
    plugins: { body: BodyRecognitionPlugin },
  },
  () => ({
    render: ({ body }) => {
      const observers = body.getObservers();   // tracked people
      const pov = body.getPOV();               // smoothed 3D viewpoint Vector
      // observers[0].nose, .eyes, .keypoints, .distance …
    },
  }),
);
```

## What you get (`props.body` → `BodyRecognition`)

| Member | Contents |
| --- | --- |
| `getObservers()` | `Observer[]` — keypoints, nose, eyes, score, estimated distance, left-to-right ranking |
| `getPOV()` | `Vector` — (x, y) viewpoint + (z) distance, lerp-smoothed, with center fallbacks |
| `getDistance()` | Average or per-observer camera distance |
| `poseDetection.poses` | Raw TF.js `Pose[]` from the detector |
| `segmentation.segments` / `.mask` | Raw segmentation results and binary mask |
| `segmentation.canvas` | Composited mask canvas (opacity/blur styled) |

## Models

**Pose detection:** MoveNet (Lightning/Thunder), BlazePose (lite/heavy/full, tfjs or mediapipe runtime), PoseNet (MobileNetV1/ResNet50).

**Segmentation:** MediaPipe Selfie Segmentation (general/landscape), mediapipe or tfjs runtime.

## Key options

All live-tunable from the sketch pane:

- `backend` — `'webgl' | 'webgpu' | 'cpu'` (set once per session)
- `poseDetection` — model choice + per-model config, FPS (default 24)
- `segmentation` — enable, runtime, mask style (colors, contour, opacity, blur)
- `pov` — strategy (`firstObserver | middleObserver | average`), lerp smoothing, `relativeToCenter`, `autoCenter`

## Caveats

- Distance values are **approximate** — they assume a hardcoded focal length pending calibration support (see [IMPROVEMENTS.md](IMPROVEMENTS.md)).
- `getObservers()`/`getPOV()` throw if pose detection is disabled in options.
- The TF.js backend is global: one backend per page session.

## Development (this repo)

```bash
pnpm run build   # SWC transpile to dist/ (no type checking)
pnpm run watch   # tsc -w type-watch
```

## Documentation

- [AGENTS.md](AGENTS.md) — full architecture deep-dive
- [IMPROVEMENTS.md](IMPROVEMENTS.md) — known bugs and improvement plan
- Core framework: [../core/README.md](../core/README.md)
