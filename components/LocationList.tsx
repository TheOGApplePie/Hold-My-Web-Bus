'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { Location } from '@/types/location';
import { fetchLocations } from '@/lib/firestore';
import { 
  calculateDistance, 
  getUserLocation, 
  formatDistance, 
  calculateAverageSpeed, 
  calculateTimeRemaining, 
  formatTimeRemaining 
} from '@/lib/geolocation';
import LocationMap from './LocationMap';

interface LocationListProps {
  collectionName?: string;
  maxResults?: number;
}

export default function LocationList({ 
  collectionName = 'locations',
  maxResults = 100
}: LocationListProps) {
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [locationLoading, setLocationLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [isMounted, setIsMounted] = useState<boolean>(true);
  const hasExistingDataRef = useRef<boolean>(false);

  // Fetch locations from Firestore
  const loadLocations = async (isInitialLoad: boolean = false) => {
    try {
      if (isInitialLoad) {
        setLoading(true);
      }
      setError(null);
      console.log(`Fetching locations from collection: ${collectionName}`);
      const data = await fetchLocations(collectionName, maxResults);
      console.log(`Received ${data.length} locations`);
      
      if (!isMounted) return;
      
      setAllLocations(data);
      setLastRefresh(new Date());
      hasExistingDataRef.current = true;
    } catch (err) {
      if (!isMounted) return;
      
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch locations';
      // Don't show error on auto-refresh failures if we have existing data
      if (isInitialLoad || !hasExistingDataRef.current) {
        setError(errorMessage);
      } else {
        console.warn('Auto-refresh failed, keeping existing data:', errorMessage);
      }
      console.error('Error loading locations:', err);
    } finally {
      if (isMounted) {
        setLoading(false);
      }
    }
  };

  // Initial load and auto-refresh every 45 seconds
  useEffect(() => {
    setIsMounted(true);
    hasExistingDataRef.current = false;
    let mounted = true;

    const loadData = async (isInitial: boolean) => {
      await loadLocations(isInitial);
    };

    loadData(true);

    const interval = setInterval(() => {
      if (mounted) {
        console.log('Auto-refreshing locations...');
        loadData(false);
      }
    }, 45000); // 45 seconds

    return () => {
      mounted = false;
      setIsMounted(false);
      clearInterval(interval);
    };
  }, [collectionName, maxResults]);

  const [locationsWithin100m, setLocationsWithin100m] = useState<Location[]>([]);
  const [mostRecentWithin100m, setMostRecentWithin100m] = useState<boolean>(false);
  const [distanceToBus, setDistanceToBus] = useState<number | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

  // Get user's location and check proximity (refresh when locations update)
  useEffect(() => {
    async function checkProximity() {
      if (allLocations.length === 0) return;
      if (!isMounted) return;

      try {
        setLocationLoading(true);
        setLocationError(null);
        console.log('Requesting user location...');
        const userPos = await getUserLocation();
        
        if (!isMounted) return;
        
        setUserLocation(userPos);
        console.log('User location:', userPos);

        // Find the most recent location
        const sorted = [...allLocations].sort((a, b) => {
          const timeA = a.timestamp?.toDate ? a.timestamp.toDate().getTime() : 
                        a.timestamp ? new Date(a.timestamp).getTime() : 0;
          const timeB = b.timestamp?.toDate ? b.timestamp.toDate().getTime() : 
                        b.timestamp ? new Date(b.timestamp).getTime() : 0;
          return timeB - timeA; // Descending order
        });
        const mostRecent = sorted[0];

        // Check for locations within 100m for business logic
        const within100m: Location[] = [];
        
        allLocations.forEach((location) => {
          if (location.location?._lat && location.location?._long) {
            const distance = calculateDistance(
              userPos.latitude,
              userPos.longitude,
              location.location._lat,
              location.location._long
            );

            // Check for 100m threshold
            if (distance <= 100) {
              within100m.push(location);
            }
          }
        });

        setLocationsWithin100m(within100m);
        console.log(`Found ${within100m.length} locations within 100m`);

        // Check if most recent location is within 100m and calculate distance/time
        if (mostRecent?.location?._lat && mostRecent.location._long) {
          const mostRecentDistance = calculateDistance(
            userPos.latitude,
            userPos.longitude,
            mostRecent.location._lat,
            mostRecent.location._long
          );
          
          if (!isMounted) return;
          
          setMostRecentWithin100m(mostRecentDistance <= 100);
          
          // Handle distance = 0 case
          if (mostRecentDistance < 1) {
            setDistanceToBus(0);
            setTimeRemaining(0);
            console.log('User is at the bus location');
          } else {
            setDistanceToBus(mostRecentDistance);
            console.log(`Most recent location is ${mostRecentDistance.toFixed(1)}m away`);

            // Calculate average speed from recent locations
            const recentLocations = sorted.slice(0, 5); // Use last 5 locations for speed calculation
            let avgSpeed = calculateAverageSpeed(recentLocations);
            
            // If we can't calculate speed from data, use default bus speed (40 km/h = ~11.1 m/s)
            if (!avgSpeed || avgSpeed <= 0) {
              avgSpeed = 11.1; // Default: 40 km/h in m/s
              console.log('Using default bus speed: 40 km/h');
            } else {
              console.log(`Calculated average speed: ${(avgSpeed * 3.6).toFixed(1)} km/h`);
            }

            // Calculate time remaining (cap at 24 hours for unrealistic estimates)
            const timeRemainingSeconds = calculateTimeRemaining(mostRecentDistance, avgSpeed);
            const cappedTime = Math.min(timeRemainingSeconds, 86400); // 24 hours max
            setTimeRemaining(cappedTime);
          }
        } else {
          if (!isMounted) return;
          setMostRecentWithin100m(false);
          setDistanceToBus(null);
          setTimeRemaining(null);
        }
      } catch (err) {
        if (!isMounted) return;
        const errorMessage = err instanceof Error ? err.message : 'Failed to get your location';
        setLocationError(errorMessage);
        console.error('Error getting user location:', err);
      } finally {
        if (isMounted) {
          setLocationLoading(false);
        }
      }
    }

    checkProximity();
  }, [allLocations, isMounted]);

  // Find the most recent location with valid coordinates
  const mostRecentLocation = useMemo(() => {
    if (allLocations.length === 0) return null;

    // Filter locations with valid coordinates
    const validLocations = allLocations.filter(
      loc => loc.location?._lat && loc.location?._long
    );

    if (validLocations.length === 0) return null;

    // Sort by timestamp (most recent first)
    const sorted = [...validLocations].sort((a, b) => {
      const timeA = a.timestamp?.toDate ? a.timestamp.toDate().getTime() : 
                    a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const timeB = b.timestamp?.toDate ? b.timestamp.toDate().getTime() : 
                    b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return timeB - timeA; // Descending order
    });

    return sorted[0];
  }, [allLocations]);

  // Check if most recent location is stale (older than 30 minutes)
  const isLocationStale = useMemo(() => {
    if (!mostRecentLocation?.timestamp) return false;
    
    const locationTime = mostRecentLocation.timestamp.toDate 
      ? mostRecentLocation.timestamp.toDate().getTime()
      : new Date(mostRecentLocation.timestamp).getTime();
    const now = Date.now();
    const ageInMinutes = (now - locationTime) / (1000 * 60);
    
    return ageInMinutes > 30; // Stale if older than 30 minutes
  }, [mostRecentLocation]);

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="text-lg">Loading locations...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 m-4">
        <h3 className="text-red-800 font-semibold mb-2">Error</h3>
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  if (allLocations.length === 0) {
    return (
      <div className="text-center p-8">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 max-w-2xl mx-auto">
          <h3 className="text-yellow-800 font-semibold mb-2">No Locations Found</h3>
          <p className="text-yellow-700 mb-4">
            No locations found in the <code className="bg-yellow-100 px-2 py-1 rounded">{collectionName}</code> collection.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold mb-2">Location Proximity Check</h2>
            <p className="text-gray-600">
              Monitoring bus locations and your proximity
            </p>
          </div>
          <div className="text-sm text-gray-500">
            <p>Last updated: {lastRefresh.toLocaleTimeString()}</p>
            <p className="text-xs">Auto-refreshes every 45 seconds</p>
          </div>
        </div>
      </div>

      {/* Most Recent Location Map */}
      {mostRecentLocation && mostRecentLocation.location?._lat && mostRecentLocation.location?._long && (
        <div className="mb-6">
          <h3 className="text-xl font-semibold mb-3">Most Recent Location</h3>
          <div className="bg-white rounded-lg shadow-md p-4 border border-gray-200">
            <div className="mb-3">
              <p className="text-gray-700">
                <strong>{mostRecentLocation.name || `Location ${mostRecentLocation.id}`}</strong>
                {mostRecentLocation.timestamp && (
                  <span className="text-gray-500 text-sm ml-2">
                    ({mostRecentLocation.timestamp.toDate
                      ? mostRecentLocation.timestamp.toDate().toLocaleString()
                      : new Date(mostRecentLocation.timestamp).toLocaleString()})
                  </span>
                )}
              </p>
              {mostRecentLocation.address && (
                <p className="text-gray-600 text-sm mt-1">{mostRecentLocation.address}</p>
              )}
            </div>
            <LocationMap location={mostRecentLocation} height="400px" />
          </div>
        </div>
      )}

      {locationLoading && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
          <p className="text-blue-800">Getting your location...</p>
        </div>
      )}

      {locationError && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
          <h3 className="text-yellow-800 font-semibold mb-2">Location Access Required</h3>
          <p className="text-yellow-700">{locationError}</p>
          <p className="text-yellow-600 text-sm mt-2">
            Please allow location access to check proximity to nearby locations.
          </p>
        </div>
      )}

      {userLocation && !locationLoading && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <p className="text-green-800">
            <strong>Your location:</strong> {userLocation.latitude.toFixed(6)}, {userLocation.longitude.toFixed(6)}
          </p>
        </div>
      )}

      {/* Distance and Time Remaining */}
      {userLocation && !locationLoading && distanceToBus !== null && (
        <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-6 mb-6">
          {isLocationStale && (
            <div className="bg-yellow-100 border border-yellow-300 rounded p-2 mb-4 text-sm text-yellow-800">
              ⚠️ Location data may be stale (older than 30 minutes)
            </div>
          )}
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center mb-2">
                <svg className="w-6 h-6 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <h3 className="text-xl font-bold text-blue-800">Distance to Bus</h3>
              </div>
              <p className="text-3xl font-bold text-blue-900">
                {distanceToBus === 0 ? (
                  <span className="text-green-600">You're here! 🎉</span>
                ) : (
                  formatDistance(distanceToBus)
                )}
              </p>
            </div>
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center mb-2">
                <svg className="w-6 h-6 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-xl font-bold text-blue-800">Estimated Time</h3>
              </div>
              <p className="text-3xl font-bold text-blue-900">
                {timeRemaining === null ? 'Calculating...' : 
                 timeRemaining === 0 ? 'Arrived!' :
                 formatTimeRemaining(timeRemaining)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Business Logic: Bus Status Messages */}
      {userLocation && !locationLoading && mostRecentLocation && (
        <div className="mb-6">
          {locationsWithin100m.length > 0 && !mostRecentWithin100m ? (
            <div className="bg-red-50 border-2 border-red-300 rounded-lg p-6 text-center">
              <div className="flex items-center justify-center mb-2">
                <svg className="w-8 h-8 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <h3 className="text-2xl font-bold text-red-800">You have missed the bus</h3>
              </div>
              <p className="text-red-700 mt-2">
                You are within 100m of a bus stop, but the most recent location shows the bus has moved away.
              </p>
            </div>
          ) : locationsWithin100m.length === 0 ? (
            <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-6 text-center">
              <div className="flex items-center justify-center mb-2">
                <svg className="w-8 h-8 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-2xl font-bold text-blue-800">The bus is on its way</h3>
              </div>
              <p className="text-blue-700 mt-2">
                You are not within 100m of any bus stop location. The bus is still traveling to your area.
              </p>
            </div>
          ) : null}
        </div>
      )}

    </div>
  );
}

