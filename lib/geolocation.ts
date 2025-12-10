/**
 * Calculate the distance between two coordinates using the Haversine formula
 * @param lat1 Latitude of first point
 * @param lon1 Longitude of first point
 * @param lat2 Latitude of second point
 * @param lon2 Longitude of second point
 * @returns Distance in meters
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Format distance in meters to a human-readable string (m or km)
 * @param distanceInMeters Distance in meters
 * @returns Formatted string (e.g., "150 m" or "2.5 km")
 */
export function formatDistance(distanceInMeters: number): string {
  if (distanceInMeters < 1000) {
    return `${Math.round(distanceInMeters)} m`;
  } else {
    return `${(distanceInMeters / 1000).toFixed(2)} km`;
  }
}

/**
 * Calculate average speed from recent locations
 * @param locations Array of locations with timestamps
 * @returns Average speed in m/s, or null if cannot be calculated
 */
export function calculateAverageSpeed(locations: Array<{ location?: { _lat: number; _long: number }; timestamp?: any }>): number | null {
  if (locations.length < 2) return null;

  // Sort by timestamp (oldest first)
  const sorted = [...locations]
    .filter(loc => loc.location && loc.timestamp)
    .sort((a, b) => {
      const timeA = a.timestamp?.toDate ? a.timestamp.toDate().getTime() : 
                    a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const timeB = b.timestamp?.toDate ? b.timestamp.toDate().getTime() : 
                    b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return timeA - timeB;
    });

  if (sorted.length < 2) return null;

  // Calculate total distance and time
  let totalDistance = 0;
  let totalTime = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    
    if (prev.location && curr.location) {
      const distance = calculateDistance(
        prev.location._lat,
        prev.location._long,
        curr.location._lat,
        curr.location._long
      );
      
      const timeA = prev.timestamp?.toDate ? prev.timestamp.toDate().getTime() : 
                    new Date(prev.timestamp).getTime();
      const timeB = curr.timestamp?.toDate ? curr.timestamp.toDate().getTime() : 
                    new Date(curr.timestamp).getTime();
      const timeDiff = (timeB - timeA) / 1000; // Convert to seconds

      if (timeDiff > 0) {
        totalDistance += distance;
        totalTime += timeDiff;
      }
    }
  }

  if (totalTime === 0) return null;
  
  const avgSpeed = totalDistance / totalTime; // m/s
  return avgSpeed;
}

/**
 * Calculate estimated time remaining to reach destination
 * @param distanceInMeters Distance to destination in meters
 * @param speedInMetersPerSecond Speed in meters per second
 * @returns Estimated time in seconds
 */
export function calculateTimeRemaining(distanceInMeters: number, speedInMetersPerSecond: number): number {
  if (speedInMetersPerSecond <= 0) return Infinity;
  return distanceInMeters / speedInMetersPerSecond;
}

/**
 * Format time in seconds to a human-readable string
 * @param seconds Time in seconds
 * @returns Formatted string (e.g., "2 min" or "1h 15 min")
 */
export function formatTimeRemaining(seconds: number): string {
  if (seconds === Infinity || seconds < 0) return 'Calculating...';
  
  if (seconds < 60) {
    return `${Math.round(seconds)} sec`;
  } else if (seconds < 3600) {
    const minutes = Math.round(seconds / 60);
    return `${minutes} min`;
  } else {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    if (minutes === 0) {
      return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
    }
    return `${hours}h ${minutes} min`;
  }
}

/**
 * Get user's current geolocation
 * @returns Promise with coordinates or error
 */
export function getUserLocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        let errorMessage = 'Failed to get your location';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location access denied by user';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out';
            break;
        }
        reject(new Error(errorMessage));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  });
}

