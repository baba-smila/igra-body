# @igrajs/body — Architecture Deep-Dive

Body-recognition plugin for IGRAjs: real-time pose detection and body segmentation on a video feed, distilled into a sketch-friendly `Observer` model with POV (point-of-view) and distance tracking.

**Package facts:** `@igrajs/body` v1.0.0-alpha.0 · ESM · main `dist/src/index.js` · build = SWC (no typecheck), watch = `tsc -w` · MediaPipe Tasks Vision is the default inference runtime; TensorFlow.js model wrappers and legacy MediaPipe Solutions remain optional providers.

## The split — mirrors the audio plugin's shape

| Layer | Files | Role |
| --- | --- | --- |
| **Plugin factory** | [BodyRecognition.plugin.ts](src/BodyRecognition.plugin.ts), [BodyRecognition.options.ts](src/BodyRecognition.options.ts) | Config + UI paths + instance factory. `name = 'body'`, `resourceType = VideoResource`. |
| **Runtime instance** | [BodyRecognition.ts](src/BodyRecognition.ts), [BodyRecognition.types.ts](src/BodyRecognition.types.ts) | `props.body`: owns sub-modules, derives `Observer`s, POV, distance. |
| **Sub-modules** | [poseDetection/](src/poseDetection/), [bodySegmentation/](src/bodySegmentation/) | Independent `Renderer` subclasses doing periodic ML inference. |
| **Utility** | [mediaPipe.ts](src/mediaPipe.ts) | Dedup'd CDN script loader for MediaPipe runtimes. |
| ⚰️ Dead | [BodyRecognition.backend.ts](src/BodyRecognition.backend.ts) | Fully commented-out NestJS gateway. Not exported. Don't import. |

## Plugin lifecycle

1. Runtime constructs `BodyRecognitionPlugin` (sketch `settings.plugins.body`).
2. `init(context)` — fills `paths.bindings.resource.options` with available `VideoResource` names.
3. `createInstance(context)` — builds `BodyRecognition`, awaits `init()`, returns it as `props.body`.

`BodyRecognition.init()`:

1. Conditionally initializes the global TF.js backend (`webgl` | `webgpu` | `cpu`) only when a module selects the legacy TensorFlow provider (`_global.tfInitialized` guard).
2. Conditionally creates `PoseDetection` and/or `BodySegmentation` based on options — each has independent provider/model settings and can run alongside the other.

## Sub-modules (both extend core's `Renderer`)

Unlike audio's manual interval, these inherit `Renderer.startInterval()` → `render()` runs at configured FPS (default 24). Disposal is inherited (clears interval).

**[poseDetection/PoseDetection.ts](src/poseDetection/PoseDetection.ts)**
- Defaults to `@mediapipe/tasks-vision` Pose Landmarker (heavy, GPU delegate, up to four poses); lite/full/heavy, model URL, WASM path, confidence, delegate, and FPS are configurable.
- The legacy TensorFlow provider still supports **MoveNet**, **BlazePose**, and **PoseNet** through `engine: 'tensorflow'`.
- Tasks landmarks are converted to pixel-space `BodyPose.keypoints`; world landmarks are available as `keypoints3D`.
- Output: provider-neutral `poses: BodyPose[]` refreshed at the configured interval.

**[bodySegmentation/BodySegmentation.ts](src/bodySegmentation/BodySegmentation.ts)**
- Defaults to `@mediapipe/tasks-vision` Image Segmenter with the selfie landscape model; square, multiclass selfie, hair, and DeepLab models are configurable.
- The legacy TensorFlow provider retains MediaPipe Selfie Segmentation through `engine: 'tensorflow'`.
- Output: optional styled binary `mask` and composited canvas. The canvas remains compatible with `@igrajs/sketches` `BodyDrawing`.

## The Observer model

[src/BodyRecognition.ts](src/BodyRecognition.ts) `getObservers()` converts raw TF poses into `Observer` objects ([BodyRecognition.types.ts](src/BodyRecognition.types.ts)):

- `keypoints`, `nose`, `eyes.left/right`, `score`
- `distance` — estimated from inter-eye pixel distance using `avgEyeDistanceCm = 6.3` and a **hardcoded `focalLength = 4`** ([BodyRecognition.ts:106](src/BodyRecognition.ts#L106)) — approximate unless calibrated
- Ranking metadata: `ltrPosition` (left-to-right order), `middle`, `first`

`getPOV()` strategies: `firstObserver` | `middleObserver` | `average` → returns a 3D `Vector` (x, y = position; z = distance), lerp-smoothed if configured, normalizable to display dims, with `relativeToCenter` / `autoCenter` fallbacks (last cached POV or screen center).

⚠️ `getObservers()` / `getPOV()` / `getDistance()` call `validatePoseDetection()` which **throws** when pose detection is disabled — no graceful fallback.

## Options & UI bindings

[BodyRecognition.options.ts](src/BodyRecognition.options.ts): independent `segmentation` and `poseDetection` providers/models, legacy TF.js `backend`, and `pov` (strategy, lerp, center flags, optional camera calibration). `BodyRecognitionOptionsPaths` exposes provider/model/delegate selectors to Tweakpane.

## Gotchas

- TF backend remains **global state** only for modules selecting the legacy TensorFlow provider; Tasks mode does not initialize TF.js.
- `mediaPipe.ts` caches script loads forever — no unload path; matters for tests and multi-model sessions.
- `Observer.distance` is undefined until `pov.calibration.focalLengthPx` is configured; the default mean eye separation is 6.3 cm.
- MediaPipe Tasks video inference is synchronous on the calling thread; inference can temporarily delay rendering.
- `createBodyRecognition(options?, video?)` exported helper bypasses the plugin system entirely.
- Depends only on `@igrajs/core` — keep it that way.

Real usage exemplars: `sketches/src/drawing/BodyDrawing.ts`, `sketches/src/animation/` (POV-driven layers).

Known bugs and improvement plan: [IMPROVEMENTS.md](IMPROVEMENTS.md).
