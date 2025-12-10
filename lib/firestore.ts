import { collection, getDocs, query, orderBy, limit, QueryConstraint } from 'firebase/firestore';
import { db } from './firebase';
import { Location } from '@/types/location';

/**
 * Fetches location data from Firestore
 * @param collectionName - Name of the Firestore collection (default: 'locations')
 * @param maxResults - Maximum number of results to fetch (default: 100)
 * @returns Array of location objects
 */
export async function fetchLocations(
  collectionName: string = 'locations',
  maxResults: number = 100
): Promise<Location[]> {
  const locationsRef = collection(db, collectionName);
  
  try {
    // First, try with timestamp ordering if available
    const constraints: QueryConstraint[] = [limit(maxResults)];
    
    try {
      const q = query(
        locationsRef,
        orderBy('timestamp', 'desc'),
        ...constraints
      );
      const querySnapshot = await getDocs(q);
      
      const locations: Location[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        locations.push({
          id: doc.id,
          ...data,
        } as Location);
      });

      if (locations.length > 0) {
        console.log(`Successfully fetched ${locations.length} locations from '${collectionName}' collection`);
        return locations;
      }
    } catch (orderError: any) {
      // If ordering fails (e.g., no timestamp field or no index), try without it
      console.log('Timestamp ordering not available, fetching without order:', orderError.message);
    }

    // Fallback: fetch without ordering
    const q = query(locationsRef, limit(maxResults));
    const querySnapshot = await getDocs(q);
    
    const locations: Location[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      locations.push({
        id: doc.id,
        ...data,
      } as Location);
    });

    console.log(`Fetched ${locations.length} locations from '${collectionName}' collection (without ordering)`);
    return locations;
    
  } catch (error: any) {
    console.error('Error fetching locations:', error);
    
    // Provide more specific error messages
    if (error?.code === 'permission-denied') {
      throw new Error('Permission denied. Please check your Firestore security rules to allow read access.');
    } else if (error?.code === 'not-found') {
      throw new Error(`Collection '${collectionName}' not found. Please check the collection name.`);
    } else if (error?.message) {
      throw new Error(`Firestore error: ${error.message}`);
    } else {
      throw new Error('Failed to fetch locations from Firestore. Please check your Firebase configuration and network connection.');
    }
  }
}

