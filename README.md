# Hold My Bus Web

A Next.js application that fetches and displays location data from a Firestore database.

## Features

- Fetches location data from Firestore
- Displays locations in a responsive grid layout
- Shows location details including coordinates, address, and timestamps
- Links to Google Maps for each location
- Error handling and loading states

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up Firebase:
   - Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Firestore Database in your Firebase project
   - Copy `.env.local.example` to `.env.local`
   - Fill in your Firebase configuration values in `.env.local`

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Firestore Data Structure

The app expects location data in a Firestore collection (default: `locations`) with the following structure:

```typescript
{
  name?: string;           // Optional location name
  latitude: number;        // Required latitude
  longitude: number;       // Required longitude
  address?: string;        // Optional address
  timestamp?: Timestamp;   // Optional timestamp
  // ... any other fields
}
```

## Customization

You can customize the collection name and maximum results by modifying the `LocationList` component in `app/page.tsx`:

```tsx
<LocationList collectionName="your-collection" maxResults={50} />
```

## Technologies

- Next.js 14
- React 18
- TypeScript
- Firebase/Firestore
- Tailwind CSS

