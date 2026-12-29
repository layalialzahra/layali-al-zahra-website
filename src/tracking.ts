type TrackingWindow = Window & { layaliTrack?: (event: string) => void; layaliTrackLink?: (url: string) => void };
export function trackEvent(name: string) { (window as TrackingWindow).layaliTrack?.(name); }
export function openTracked(url: string, target = '_blank', features = 'noopener,noreferrer') {
  (window as TrackingWindow).layaliTrackLink?.(url);
  return window.open(url, target, features);
}
