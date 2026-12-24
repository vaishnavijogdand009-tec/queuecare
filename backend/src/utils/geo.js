// GeoJSON stores coordinates as [longitude, latitude]. These helpers keep that order in one place.

function isValidCoordinate(longitude, latitude) {
  return (
    typeof longitude === 'number' &&
    typeof latitude === 'number' &&
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90
  );
}

function toGeoPoint(longitude, latitude) {
  return { type: 'Point', coordinates: [longitude, latitude] };
}

module.exports = { isValidCoordinate, toGeoPoint };
