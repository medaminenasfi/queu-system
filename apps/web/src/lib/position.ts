import type { VisitorLocation } from '@dowr/shared';
import { ApiError } from './api';

/** Asks the phone where it is. Browsers ask the person first. */
export function currentPosition(): Promise<VisitorLocation> {
  return new Promise((resolve, reject) => {
    const refuse = () => reject(new ApiError(0, 'LOCATION_REQUIRED'));
    if (!('geolocation' in navigator)) return refuse();
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy } }) => resolve({ latitude, longitude, accuracy }),
      refuse,
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}
