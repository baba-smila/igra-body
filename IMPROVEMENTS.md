# @igrajs/body — Improvement List

Findings from a full architecture pass (2026-10-24). Verified against source. Tags: severity 🔴 high / 🟡 medium / 🟢 low · effort **S** <1h, **M** hours, **L** days.

## 🐛 Bugs

| # | Item | Location | Sev | Effort |
| --- | --- | --- | --- | --- |
| 1 | **Hardcoded focal length** — `const focalLength = 4; // Example value, you need to calibrate this` sits in production distance math. Every `Observer.distance` and POV-z value is wrong for real cameras; there is no option to override it. Surface it as `pov` / distance-calibration option | [src/BodyRecognition.ts:106](src/BodyRecognition.ts#L106) | 🔴 | S |
| 2 | **`validatePoseDetection()` throws on disabled module** — `getObservers()` / `getPOV()` / `getDistance()` hard-crash a sketch that disabled pose detection, instead of returning empty/neutral values. Add graceful fallback or a clear documented contract | [src/BodyRecognition.ts:266](src/BodyRecognition.ts#L266) | 🟡 | S |
| 3 | **`getModelConfig()` has no validation** — bad model/URL combinations produce TF errors deep in the stack instead of a clear message at config time | [src/poseDetection/PoseDetection.ts](src/poseDetection/PoseDetection.ts) | 🟡 | S |

## 🏛️ Architecture

| # | Item | Sev | Effort |
| --- | --- | --- | --- |
| 1 | **TF.js backend as global state** — `_global.tfInitialized` means one backend per process, shared across instances, no reset path. Move backend ownership into a small factory/manager so tests and multi-instance setups are possible | 🟡 | M |
| 2 | **Dead file** — [src/BodyRecognition.backend.ts](src/BodyRecognition.backend.ts) is 300+ fully-commented lines of an abandoned NestJS streaming gateway. Delete it (git remembers) or extract to an issue/draft PR | 🟢 | S |
| 3 | **MediaPipe script cache has no eviction** — `loadedScripts` Map in [src/mediaPipe.ts](src/mediaPipe.ts) blocks reloads/test isolation. Add an unregister/reset for tests | 🟢 | S |
| 4 | **Divergent update contract vs. `@igrajs/audio`** — body sub-modules use core's `Renderer` (good); audio hand-rolls an interval (bad). Standardize on `Renderer` across plugins so "when does data refresh?" has one answer | 🟡 | M |
| 5 | **Observer distance math is single-factor** — eye-distance-only estimation fails for rotated faces / occlusions. At minimum document the limitation; consider keypoint-confidence weighting | 🟢 | M |

## 🔧 DX & Tooling

| # | Item | Sev | Effort |
| --- | --- | --- | --- |
| 1 | **Camera calibration is invisible** — focal length, `avgEyeDistanceCm`, and POV ranges belong in documented options with a calibration recipe in the README | 🟡 | S |
| 2 | **Commented-out model configs** in [src/poseDetection/PoseDetection.options.ts](src/poseDetection/PoseDetection.options.ts) — remove or annotate why they're kept | 🟢 | S |
| 3 | **No tests** — model-config construction and Observer derivation are pure-ish and testable with mocked poses | 🟡 | M |
| 4 | **Naming convention drift** — `BodyRecognition.plugin.ts` vs audio's `AudioPlugin.ts`; `PoseDetection`/`BodySegmentation` vs `AudioAnalyser`. Pick one plugin-file convention across packages | 🟢 | S |

## Priority shortlist

1. Expose focal-length/calibration as options (Bug-1) — makes every distance downstream meaningful.
2. Graceful fallback in `validatePoseDetection()` (Bug-2) — stops hard crashes from valid configs.
3. Delete the dead backend file (Arch-2) — pure win.
