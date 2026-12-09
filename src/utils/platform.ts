import { isMyGo, runtime } from "mygo-runtime";

export function usesCustomWindowControls(): boolean {
  return isMyGo() && runtime().platform !== "darwin";
}

export function isWindowsPlatform(): boolean {
  if (isMyGo()) {
    return runtime().platform === "win32";
  }
  return typeof navigator !== "undefined" && /Windows/i.test(navigator.userAgent);
}
