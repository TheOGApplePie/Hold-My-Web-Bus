import LocationList from '@/components/LocationList';

export default function Home() {
  return (
    <main className="min-h-screen p-4">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-center mb-2">
            Hold My Bus
          </h1>
        </header>
        <LocationList />
      </div>
    </main>
  );
}

