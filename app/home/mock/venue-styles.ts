export const venueStyles = [
  { name: '草原', english: 'Meadow', number: '01', image: 'meadow' },
  { name: '教堂', english: 'Chapel', number: '02', image: 'chapel' },
  { name: '城堡', english: 'Castle', number: '03', image: 'castle' },
] as const;

export type VenueStyle = (typeof venueStyles)[number];
