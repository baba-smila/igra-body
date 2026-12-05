import { FilesetResolver } from '@mediapipe/tasks-vision';

const loadedScripts = new Map<string, Promise<void>>();
const loadedVisionFilesets = new Map<
  string,
  ReturnType<typeof FilesetResolver.forVisionTasks>
>();

const defaultVisionWasmPath =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';

export function loadMediaPipeScript(solutionPath: string, fileName: string) {
  const url = `${solutionPath.replace(/\/+$/, '')}/${fileName}`;
  let loading = loadedScripts.get(url);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load MediaPipe script: ${url}`));
      document.head.appendChild(script);
    });
    loadedScripts.set(url, loading);
  }
  return loading;
}

export function loadMediaPipeVision(wasmPath = defaultVisionWasmPath): Promise<any> {
  let loading = loadedVisionFilesets.get(wasmPath);
  if (!loading) {
    loading = FilesetResolver.forVisionTasks(wasmPath);
    loadedVisionFilesets.set(wasmPath, loading);
    loading.catch(() => {
      if (loadedVisionFilesets.get(wasmPath) === loading) {
        loadedVisionFilesets.delete(wasmPath);
      }
    });
  }
  return loading;
}