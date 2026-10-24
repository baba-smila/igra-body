# @igrajs/body — Architecture Deep-Dive

Body-recognition plugin for IGRAjs: real-time pose detection and body segmentation on a video feed, distilled into a sketch-friendly `Observer` model with POV (point-of-view) and distance tracking.

**Package facts:** `@igrajs/body` · ESM · main `dist/body/src/index.js` · build = SWC (no typecheck), watch = `tsc -w` · deps: `@igrajs/core` (workspace), `@tensorflow/tfjs` (+ backends), `@tensorflow-models/pose-detection`, `@tensorflow-models/body-segmentation`, `@mediapipe/pose`, `@mediapipe/selfie_segmentation`, `lodash`.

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

1. Sets the global TF.js backend (`webgl` | `webgpu` | `cpu`) **once per process** (`_global.tfInitialized` guard).
2. Conditionally creates `PoseDetection` and/or `BodySegmentation` based on options — each can be independently disabled.

## Sub-modules (both extend core's `Renderer`)

Unlike audio's manual interval, these inherit `Renderer.startInterval()` → `render()` runs at configured FPS (default 24). Disposal is inherited (clears interval).

**[poseDetection/PoseDetection.ts](src/poseDetection/PoseDetection.ts)**
- Loads MediaPipe scripts when BlazePose + mediapipe runtime is selected.
- `createDetector()` with per-model config via `getModelConfig()`.
- Supported models: **MoveNet** (Lightning/Thunder, multi-pose, custom URLs), **BlazePose** (lite/heavy/full, tfjs or mediapipe runtime), **PoseNet** (MobileNetV1/ResNet50 tunables).
- Output: `poses: Pose[]` refreshed each tick.

**[bodySegmentation/BodySegmentation.ts](src/bodySegmentation/BodySegmentation.ts)**
- `createBodySegmenter()` (MediaPipe Selfie Segmentation, general/landscape, mediapipe or tfjs runtime).
- Output: `segments`, optional binary `mask` (`toBinaryMask` with foreground/background/contour style options), optional composited canvas (`drawMask` with opacity/blur).

## The Observer model

[src/BodyRecognition.ts](src/BodyRecognition.ts) `getObservers()` converts raw TF poses into `Observer` objects ([BodyRecognition.types.ts](src/BodyRecognition.types.ts)):

- `keypoints`, `nose`, `eyes.left/right`, `score`
- `distance` — estimated from inter-eye pixel distance using `avgEyeDistanceCm = 6.3` and a **hardcoded `focalLength = 4`** ([BodyRecognition.ts:106](src/BodyRecognition.ts#L106)) — approximate unless calibrated
- Ranking metadata: `ltrPosition` (left-to-right order), `middle`, `first`

`getPOV()` strategies: `firstObserver` | `middleObserver` | `average` → returns a 3D `Vector` (x, y = position; z = distance), lerp-smoothed if configured, normalizable to display dims, with `relativeToCenter` / `autoCenter` fallbacks (last cached POV or screen center).

⚠️ `getObservers()` / `getPOV()` / `getDistance()` call `validatePoseDetection()` which **throws** when pose detection is disabled — no graceful fallback.

## Options & UI bindings

[BodyRecognition.options.ts](src/BodyRecognition.options.ts): `backend`, `segmentation` (model/runtime/style), `poseDetection` (model + per-model config), `pov` (strategy, lerp, center flags). `BodyRecognitionOptionsPaths` exposes backend/strategy/model dropdowns to Tweakpane; POV and segmentation-style paths are excluded from "breaking" (won't force re-init).

## Gotchas

- TF backend is **global state** — you cannot run two instances on different backends, and there's no reset short of reload.
- `mediaPipe.ts` caches script loads forever — no unload path; matters for tests and multi-model sessions.
- Focal length is a magic constant — distance/POV-z numbers are ballpark only.
- `createBodyRecognition(options?, video?)` exported helper bypasses the plugin system entirely.
- Depends only on `@igrajs/core` — keep it that way.

Real usage exemplars: `sketches/src/drawing/BodyDrawing.ts`, `sketches/src/animation/` (POV-driven layers).

Known bugs and improvement plan: [IMPROVEMENTS.md](IMPROVEMENTS.md).
