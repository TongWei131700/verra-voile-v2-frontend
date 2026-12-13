export const HOME_PAGE = `query HomePage {
  homeStyleCards { id title englishTitle position targetStyleSlug image { url alt } }
}`;

export const LISTING_STYLES = `query ListingStyles {
  listingStyles {
    defaultStyleSlug
    styles { id slug name description compactDescription summary iconKey heroImage { url alt } countries { code name } }
  }
}`;

export const LISTING_VENUES = `query ListingVenues($input: ListingVenuesInput!) {
  listingVenues(input: $input) {
    nodes { id slug name originalName country { code name } coverImage { url alt } }
    totalCount
    pageInfo { hasNextPage endCursor }
  }
}`;

export const DESIGN_DRAFT = `query VenueDesignDraft($venueId: ID!) {
  designDraft(venueId: $venueId) { venueId notes updatedAt }
}`;

export const SAVE_DESIGN_DRAFT = `mutation SaveDesignDraft($input: SaveDesignDraftInput!) {
  saveDesignDraft(input: $input) { venueId notes updatedAt }
}`;

export const OTA_VENUE = `query OtaVenue($slug: String!) {
  otaVenue(slug: $slug) {
    id slug name originalName country { code name }
    region city tagline about features { name english items }
    address { street locality } mapUrl websiteUrl sourceUrl
    cover { url alt width height }
    portrait { url alt width height }
    gallery { url alt width height }
  }
}`;

export const OTA_CONFIGURATION = `query OtaConfiguration {
  otaConfiguration {
    id name
    options { id title question imageUrl }
  }
}`;

export const OTA_ORDER_SUMMARY = `query OtaOrderSummary($venueSlug: String!, $optionIds: [Int!]!) {
  otaOrderSummary(venueSlug: $venueSlug, optionIds: $optionIds) {
    venueName
    modules { id name options { id title } }
  }
}`;

export const operations = [HOME_PAGE, LISTING_STYLES, LISTING_VENUES, DESIGN_DRAFT, SAVE_DESIGN_DRAFT, OTA_VENUE, OTA_CONFIGURATION, OTA_ORDER_SUMMARY];
