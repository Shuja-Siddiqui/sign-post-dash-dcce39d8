/**
 * Centralized coordinate utilities for consistent handling across the application
 */

export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param coord1 First coordinate point
 * @param coord2 Second coordinate point
 * @returns Distance in miles
 */
export const calculateDistance = (coord1: Coordinates, coord2: Coordinates): number => {
  const R = 3959; // Earth's radius in miles
  const dLat = (coord2.lat - coord1.lat) * Math.PI / 180;
  const dLon = (coord2.lng - coord1.lng) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(coord1.lat * Math.PI / 180) * Math.cos(coord2.lat * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

/**
 * Validate if coordinates are valid
 * @param coordinates Coordinates to validate
 * @returns True if coordinates are valid
 */
export const isValidCoordinates = (coordinates: any): coordinates is Coordinates => {
  return (
    coordinates &&
    typeof coordinates === 'object' &&
    typeof coordinates.lat === 'number' &&
    typeof coordinates.lng === 'number' &&
    !isNaN(coordinates.lat) &&
    !isNaN(coordinates.lng) &&
    coordinates.lat >= -90 &&
    coordinates.lat <= 90 &&
    coordinates.lng >= -180 &&
    coordinates.lng <= 180
  );
};

/**
 * Parse coordinates from various formats
 * @param coordinates Coordinates in various formats (object, string, etc.)
 * @returns Standardized coordinates or null if invalid
 */
export const parseCoordinates = (coordinates: any): Coordinates | null => {
  if (!coordinates) return null;

  // If already in correct format
  if (isValidCoordinates(coordinates)) {
    return coordinates;
  }

  // If it's a JSON string
  if (typeof coordinates === 'string') {
    try {
      const parsed = JSON.parse(coordinates);
      if (isValidCoordinates(parsed)) {
        return parsed;
      }
    } catch {
      return null;
    }
  }

  return null;
};

/**
 * Get the center point of multiple coordinates
 * @param coordinates Array of coordinates
 * @returns Center point coordinates
 */
export const getCenterPoint = (coordinates: Coordinates[]): Coordinates => {
  if (coordinates.length === 0) {
    throw new Error('Cannot calculate center of empty coordinates array');
  }

  if (coordinates.length === 1) {
    return coordinates[0];
  }

  const total = coordinates.reduce(
    (acc, coord) => ({
      lat: acc.lat + coord.lat,
      lng: acc.lng + coord.lng
    }),
    { lat: 0, lng: 0 }
  );

  return {
    lat: total.lat / coordinates.length,
    lng: total.lng / coordinates.length
  };
};

/**
 * Get optimal zoom level for map based on coordinates spread
 * @param coordinates Array of coordinates
 * @returns Google Maps zoom level
 */
export const getOptimalZoom = (coordinates: Coordinates[]): number => {
  if (coordinates.length <= 1) return 14;

  const distances = [];
  const center = getCenterPoint(coordinates);

  for (const coord of coordinates) {
    distances.push(calculateDistance(center, coord));
  }

  const maxDistance = Math.max(...distances);

  if (maxDistance < 1) return 15;
  if (maxDistance < 5) return 13;
  if (maxDistance < 10) return 12;
  if (maxDistance < 25) return 11;
  if (maxDistance < 50) return 10;
  return 9;
};

/**
 * Format coordinates for display
 * @param coordinates Coordinates to format
 * @returns Formatted string
 */
export const formatCoordinates = (coordinates: Coordinates): string => {
  return `${coordinates.lat.toFixed(6)}, ${coordinates.lng.toFixed(6)}`;
};