import { Sift } from "../mygo";

const thumbMemoryCache = new Map<string, string>();

export function isImagePath(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".gif")
  );
}

export function getCachedThumbnail(path: string): string | undefined {
  return thumbMemoryCache.get(path);
}

export function loadThumbnail(path: string): Promise<string> {
  const cached = thumbMemoryCache.get(path);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }
  return Sift.getThumbnail(path).then((uri) => {
    thumbMemoryCache.set(path, uri);
    return uri;
  });
}
