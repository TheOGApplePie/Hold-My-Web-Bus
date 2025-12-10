import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Hold My Bus - Location Tracker',
  description: 'View location data from Firestore database',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

