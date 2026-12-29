import { useEffect, useSyncExternalStore } from "react";

interface Metadata {
  title: string;
  author: string;
}

export const isYoutubeUrl = (url: string) => {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.includes("youtube.com") ||
      parsed.hostname.includes("youtu.be")
    );
  } catch {
    return false;
  }
};

const fetchYoutubeMetadata = async (url: string): Promise<Metadata> => {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const res = await fetch(oembedUrl);
    if (!res.ok) throw new Error("Failed to fetch metadata");
    const data = await res.json();
    return { title: data.title as string, author: data.author_name as string };
  } catch {
    return { title: "", author: "" };
  }
};

// Shared across every component that reads the playlist so navigating between
// pages keeps the top bar pill's title (and width) stable without refetching.
let metadataSnapshot: Record<string, Metadata> = {};
const listeners = new Set<() => void>();
const pendingRequests = new Map<string, Promise<Metadata>>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => metadataSnapshot;

const publishMetadata = (url: string, metadata: Metadata) => {
  metadataSnapshot = { ...metadataSnapshot, [url]: metadata };
  for (const listener of listeners) listener();
};

const loadYoutubeMetadata = (url: string): Promise<Metadata> => {
  if (Object.prototype.hasOwnProperty.call(metadataSnapshot, url)) {
    return Promise.resolve(metadataSnapshot[url]);
  }

  const pending = pendingRequests.get(url);
  if (pending) return pending;

  const request = fetchYoutubeMetadata(url).then((metadata) => {
    pendingRequests.delete(url);
    publishMetadata(url, metadata);
    return metadata;
  });
  pendingRequests.set(url, request);
  return request;
};

export const useAudioMetadata = (urls: string[]) => {
  const metadata = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    const snapshot = getSnapshot();
    for (const url of urls) {
      if (!Object.prototype.hasOwnProperty.call(snapshot, url)) {
        void loadYoutubeMetadata(url);
      }
    }
  }, [urls]);

  return metadata;
};
