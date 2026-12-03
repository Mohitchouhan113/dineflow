const DEVICE_KEY = "dineflow_device_id";

/**
 * Stable per-browser id used for silent anti-spam rate limiting.
 * Persisted in localStorage; regenerated only if storage is cleared.
 */
export const getDeviceId = () => {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id =
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
};

/**
 * Ask the browser for the guest's coordinates (used by the counter-order
 * geofence). Rejects with a message the checkout can show directly.
 */
export const getCurrentCoordinates = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is not supported on this device."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      (error) => {
        if (error.code === 1) {
          reject(
            new Error(
              "Please allow location access to place a Pay at Counter order, or choose Pay Online."
            )
          );
        } else if (error.code === 3) {
          reject(
            new Error(
              "Getting your location timed out. Please allow location access to place a Pay at Counter order, or choose Pay Online."
            )
          );
        } else {
          reject(
            new Error(
              "Unable to read your location. Please allow location access to place a Pay at Counter order, or choose Pay Online."
            )
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
