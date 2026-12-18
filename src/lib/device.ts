// A random id for this phone or browser, kept in localStorage (sent with progress reports, and used to
// name the XP of records from before the cloud progress, see cloudProgress.ts withXpLog).
const DEVICE = "sn-device";

export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE);
    if (!id || !/^[A-Za-z0-9_-]{8,40}$/.test(id)) {
      const bytes = crypto.getRandomValues(new Uint8Array(12));
      id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(DEVICE, id);
    }
    return id;
  } catch {
    return "unknown-device";
  }
}
