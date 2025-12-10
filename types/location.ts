export interface Location {
  id: string;
  name?: string;
  location?: {
    _lat: number;
    _long: number;
  };
  address?: string;
  timestamp?: any;
  [key: string]: any; // Allow additional fields
}

