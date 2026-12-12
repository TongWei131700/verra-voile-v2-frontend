export const configurationFormId = 'ota-configuration-form';

export function selectionStorageKey(venueSlug: string) {
  return 'verra-voile:ota-configuration:' + venueSlug;
}

export function readConfigurationSelection(venueSlug: string): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(selectionStorageKey(venueSlug)) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter(value => typeof value === 'string') : []);
  } catch {
    return new Set();
  }
}
