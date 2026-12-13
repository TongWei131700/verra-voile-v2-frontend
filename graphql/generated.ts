// Generated from graphql/schema.graphql by npm run graphql:generate.

export type ImageAsset = {
  url: string;
  alt: string;
};

export type HomeStyleCard = {
  id: string;
  title: string;
  englishTitle: string;
  image: ImageAsset;
  position: number;
  targetStyleSlug: string | null;
};

export type Country = {
  code: string;
  name: string;
};

export type VenueStyle = {
  id: string;
  slug: string;
  name: string;
  description: string;
  compactDescription: string;
  summary: string;
  iconKey: string;
  heroImage: ImageAsset;
  countries: Array<Country>;
};

export type ListingStyles = {
  defaultStyleSlug: string;
  styles: Array<VenueStyle>;
};

export type Venue = {
  id: string;
  slug: string;
  name: string;
  originalName: string | null;
  country: Country;
  coverImage: ImageAsset;
};

export type VenueSort = "FEATURED" | "NAME_ASC" | "NAME_DESC";

export type ListingVenuesInput = {
  styleSlug: string;
  countryCode?: string | null;
  search?: string | null;
  sort: VenueSort;
  first: number;
  after?: string | null;
};

export type PageInfo = {
  hasNextPage: boolean;
  endCursor: string | null;
};

export type VenueConnection = {
  nodes: Array<Venue>;
  totalCount: number;
  pageInfo: PageInfo;
};

export type DesignDraft = {
  venueId: string;
  notes: string;
  updatedAt: string;
};

export type SaveDesignDraftInput = {
  venueId: string;
  notes: string;
};

export type OtaVenuePhoto = {
  url: string;
  alt: string;
  width: number;
  height: number;
};

export type OtaVenueFeature = {
  name: string;
  english: string;
  items: Array<string>;
};

export type OtaVenueAddress = {
  street: string;
  locality: string;
};

export type OtaVenue = {
  id: string;
  slug: string;
  name: string;
  originalName: string | null;
  country: Country;
  region: string;
  city: string;
  tagline: string;
  about: Array<string>;
  features: Array<OtaVenueFeature>;
  address: OtaVenueAddress;
  mapUrl: string;
  websiteUrl: string;
  sourceUrl: string;
  cover: OtaVenuePhoto;
  portrait: OtaVenuePhoto;
  gallery: Array<OtaVenuePhoto>;
};

export type OtaConfigurationOption = {
  id: number;
  title: string;
  question: string;
  imageUrl: string;
};

export type OtaConfigurationModule = {
  id: string;
  name: string;
  options: Array<OtaConfigurationOption>;
};

export type OtaOrderSummary = {
  venueName: string;
  modules: Array<OtaConfigurationModule>;
};
