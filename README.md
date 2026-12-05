# @igrajs/body

Body-recognition plugin for **IGRAjs**. Turns a webcam (or video) feed into sketch-ready data: people as `Observer`s, hand landmarks, a smoothed point-of-view vector, and body-segmentation masks. MediaPipe Tasks Vision is the default inference engine; TensorFlow.js remains an optional provider for pose and segmentation.

## Install

```bash
pnpm add @igrajs/body
```

Requires `@igrajs/core` (peer workspace package). The default model files load from Hugging Face and the pinned MediaPipe WASM files load from jsDelivr. Set each module's `mediapipeTasks.modelAssetPath` and `wasmPath` to use self-hosted assets.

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
      const observers = body.getObservers();
      const pov = body.getPOV();
      // observers[0].nose, .eyes, .keypoints, .keypoints3D, .distance
    },
  }),
);
```

## What you get (`props.body` → `BodyRecognition`)

| Member | Contents |
| --- | --- |
| `getObservers()` | `Observer[]` — pixel-space keypoints, optional 3D keypoints, score, calibrated distance, and left-to-right ranking |
| `getPOV()` | `Vector` — (x, y) viewpoint and z distance when calibrated, lerp-smoothed with center fallbacks |
| `getDistance()` | Calibrated distance in millimeters, or `undefined` when calibration is not configured |
| `getHands()` | `BodyHand[]` — handedness, confidence, 21 named pixel-space landmarks, and optional world landmarks; empty when disabled or no hands are detected |
| `handDetection.hands` | Latest hand results when hand detection is enabled |
| `poseDetection.poses` | Provider-neutral `BodyPose[]`; Tasks landmarks include `keypoints3D` |
| `segmentation.mask` | Styled `ImageData` mask |
| `segmentation.canvas` | Composited mask canvas (opacity/blur styled) |

## Models

**Pose detection:** MediaPipe Pose Landmarker (heavy by default; lite/full/heavy available), or TensorFlow.js MoveNet, BlazePose, or PoseNet.

**Segmentation:** MediaPipe Image Segmenter (selfie landscape by default; square, multiclass selfie, hair, and DeepLab models available), or TensorFlow.js MediaPipe Selfie Segmentation.

**Hands:** MediaPipe Hand Landmarker. Hand detection is disabled by default and can run independently of pose detection and segmentation. For example:

```ts
plugins: {
  body: {
    resource: 'camera',
    poseDetection: { enable: false },
    segmentation: { enable: false },
    handDetection: { enable: true, numHands: 2 },
  },
}
```

In the render callback, `body?.getHands()` returns the latest detections. `index_finger_tip` and the other `keypoints` use the input video's pixel coordinates; `keypoints3D` are MediaPipe world coordinates. Handedness is the subject's left/right, independent of any canvas mirroring. The default hand model is downloaded from Google's MediaPipe model storage; set `handDetection.modelAssetPath` and `handDetection.wasmPath` to self-host it.

### Hand gestures

Gesture recognition is optional. Enable `handDetection.gestures` to use MediaPipe's gesture model instead of the hand-landmark model; it provides the same landmarks without running a second hand pipeline:

```ts
handDetection: {
  enable: true,
  gestures: { enable: true },
}
```

Each detected hand then has `hand.gestures`: boolean `pinch`, `point`, `openPalm`, and `grab` states, and an optional `modelGesture` containing the model's category `name` and confidence `score`. `grab` means the model's `Closed_Fist` category; `openPalm` means `Open_Palm`. These model categories are mutually exclusive. Pinch and pointing are landmark heuristics and can overlap other states. Pointing requires an extended index finger and curled middle, ring, and little fingers, with no restriction on the thumb. Heuristics are approximate and may vary with camera angle and occlusion.

The detector uses separate start/end thresholds to reduce flicker, matched between frames by position and handedness on a best-effort basis. Hand identity is not guaranteed through crossings or occlusion; missing hands disappear immediately. The following optional `handDetection.gestures` settings control sensitivity:

| Option | Default | Meaning |
| --- | --- | --- |
| `pinchStartDistance` / `pinchEndDistance` | `0.3` / `0.45` | Thumb-to-index tip distance divided by wrist-to-middle-finger-base distance |
| `pointStartStraightness` / `pointEndStraightness` | `0.75` / `0.55` | Minimum index-finger straightness, from -1 to 1 |
| `pointStartCurl` / `pointEndCurl` | `0.2` / `0.4` | Maximum straightness for each remaining finger |
| `modelStartConfidence` / `modelEndConfidence` | `0.6` / `0.4` | Minimum model category confidence |

Gesture options require restarting the detector when changed. The default gesture model is downloaded from Google's MediaPipe model storage; set `handDetection.gestures.modelAssetPath` and `handDetection.wasmPath` to self-host it. The original `handDetection.modelAssetPath` applies only to landmark-only detection.

## Key options

All live-tunable from the sketch pane:

- `poseDetection.engine` — `'mediapipe-tasks' | 'tensorflow'`; task model, delegate, pose count, confidence thresholds, and FPS
- `segmentation.engine` — `'mediapipe-tasks' | 'tensorflow'`; task model, delegate, mask categories, style, and FPS
- `handDetection` — enable, model URL, WASM path, delegate, hand count, confidence thresholds, and FPS
- `backend` — TensorFlow.js backend for the optional TensorFlow provider; TF.js backend choice is page-global
- `pov` — strategy (`firstObserver | middleObserver | average`), lerp smoothing, `relativeToCenter`, `autoCenter`, and optional camera calibration

Pose and segmentation engines are configured independently and can run side by side. Both are enabled independently through their `enable` options.

## Caveats

- `getDistance()` is unavailable until `pov.calibration.focalLengthPx` is configured. The assumed average eye distance defaults to 6.3 cm and can also be overridden.
- To calibrate, face the camera at a known distance and set `focalLengthPx = distanceCm * eyeSeparationPx / averageEyeDistanceCm`. Distances returned by the plugin are in millimeters; recalibrate after changing camera resolution.
- MediaPipe Tasks inference is synchronous in the browser video loop and may pause animation while a frame is processed. Lower the module FPS or choose the lite model if needed.
- The TensorFlow.js backend remains global when the optional TensorFlow engine is selected.

## Canvas demo

From the repository root, run `pnpm --filter @igrajs/sketches dev body`.
The [Presence sketch](../sketches/src/sketches/body/body.ts) extracts the camera
foreground using `segmentation.mask`, with feathered contours, aurora textures,
motion echoes, hand-driven ribbons, and POV-responsive lighting. All artwork
is canvas-rendered; IGRA generates the controls from settings and bindings.
Allow camera access and step back so your upper body and hands are visible.

Open `/body/?preview` for a clearly labeled, simulated camera-free preview.
It demonstrates the artwork without claiming to perform recognition.

## Development (this repo)

```bash
pnpm run build   # SWC transpile to dist/ (no type checking)
pnpm run watch   # tsc -w type-watch
```

Observer, POV, and calibration regressions (no webcam or model downloads needed):

```bash
node --import tsx --test tests/BodyRecognition.test.ts tests/HandDetection.test.ts tests/HandGestures.test.ts
```

## Documentation

- [AGENTS.md](AGENTS.md) — full architecture deep-dive
- [IMPROVEMENTS.md](IMPROVEMENTS.md) — known bugs and improvement plan
- Core framework: [../core/README.md](../core/README.md)
