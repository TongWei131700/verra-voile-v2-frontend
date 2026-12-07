import { weddingStylesHref } from '../../wedding-styles';

export const venueStyles = [
  { name: '草原', english: 'Meadow', number: '01', image: 'meadow', href: weddingStylesHref('meadow') },
  { name: '教堂', english: 'Chapel', number: '02', image: 'chapel', href: '/styles' },
  { name: '城堡', english: 'Castle', number: '03', image: 'castle', href: weddingStylesHref('castle') },
] as const;

export type VenueStyle = (typeof venueStyles)[number];
