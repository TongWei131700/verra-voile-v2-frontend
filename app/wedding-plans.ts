export type WeddingDesign = {
  requirements: string[];
  products: string[];
};

export const emptyDesign: WeddingDesign = { requirements: [], products: [] };

export function weddingListKey(venueId: string) {
  return `verra-voile:wedding-list:${venueId}`;
}

function designKey(venueId: string) {
  return `verra-voile:wedding-design:${venueId}`;
}

export function readWeddingDesign(venueId: string): WeddingDesign {
  const stored = window.localStorage.getItem(designKey(venueId));
  return stored ? JSON.parse(stored) : emptyDesign;
}

export function saveWeddingDesign(venueId: string, design: WeddingDesign) {
  window.localStorage.setItem(designKey(venueId), JSON.stringify(design));
}
