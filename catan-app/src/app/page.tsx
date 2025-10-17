import { BoardPreview } from "@ui/components/BoardPreview";

type HomePageSearchParams = {
  seed?: string | string[];
};

type HomePageProps = {
  searchParams?: Promise<HomePageSearchParams>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const rawSeed = resolvedSearchParams?.seed;
  const initialSeed = Array.isArray(rawSeed) ? rawSeed[0] : rawSeed;

  return (
    <div className="min-h-screen bg-[var(--color-surface-strong)] text-[var(--color-text-primary)]">
      <main className="mx-auto flex flex-col gap-10 px-6 py-12 sm:px-12">
        <section className="flex flex-col gap-4 text-left">
          <h1 className="text-3xl font-semibold tracking-tight">Catan Starter Coach</h1>
        </section>
        <div className="flex justify-center">
          <BoardPreview initialSeed={initialSeed ?? undefined} />
        </div>
      </main>
    </div>
  );
}
