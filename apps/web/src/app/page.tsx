import { PRESETS } from "@harmony/domain";

export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div className="space-y-2">
        <h1 className="font-display text-5xl font-medium">Harmony</h1>
        <p className="text-muted">{Object.keys(PRESETS).length} rythmes de garde disponibles.</p>
      </div>
    </main>
  );
}
