'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Location } from '@/types/location';

// Dynamically import the map to avoid SSR issues
const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then((mod) => mod.Popup), { ssr: false });

// Fix for default marker icons in Next.js
function setupLeafletIcons() {
  if (typeof window === 'undefined') return;
  
  const L = require('leaflet');
  const iconRetinaUrl = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png';
  const iconUrl = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png';
  const shadowUrl = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png';

  const DefaultIcon = L.icon({
    iconRetinaUrl,
    iconUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    tooltipAnchor: [16, -28],
    shadowSize: [41, 41]
  });

  L.Marker.prototype.options.icon = DefaultIcon;
}

interface LocationMapProps {
  location: Location;
  height?: string;
}

export default function LocationMap({ location, height = '400px' }: LocationMapProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    setupLeafletIcons();
  }, []);

  if (!isClient) {
    return (
      <div className="bg-gray-100 rounded-lg flex items-center justify-center" style={{ height }}>
        <p className="text-gray-500">Loading map...</p>
      </div>
    );
  }

  if (!location.location?._lat || !location.location?._long) {
    return (
      <div className="bg-gray-100 rounded-lg flex items-center justify-center" style={{ height }}>
        <p className="text-gray-500">No coordinates available for this location</p>
      </div>
    );
  }

  const position: [number, number] = [location.location._lat, location.location._long];

  return (
    <div className="w-full rounded-lg overflow-hidden border border-gray-300" style={{ height }}>
      <MapContainer
        center={position}
        zoom={15}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={position}>
          <Popup>
            <div>
              <strong>{location.name || `Location ${location.id}`}</strong>
              {location.address && <p className="text-sm text-gray-600 mt-1">{location.address}</p>}
              <p className="text-xs text-gray-500 mt-1">
                {location.location._lat.toFixed(6)}, {location.location._long.toFixed(6)}
              </p>
              {location.timestamp && (
                <p className="text-xs text-gray-500">
                  {location.timestamp.toDate
                    ? location.timestamp.toDate().toLocaleString()
                    : new Date(location.timestamp).toLocaleString()}
                </p>
              )}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

