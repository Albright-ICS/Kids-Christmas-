import GameCanvas from "../components/GameCanvas";

export default function Home() {
  return (
    <main className="min-h-screen px-4 py-10 sm:px-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 text-center">
        <header className="flex flex-col gap-3 text-glow">
          <span className="badge mx-auto">Holiday Mini-Game</span>
          <h1 className="text-4xl font-black text-white sm:text-5xl">Reindeer Run</h1>
          <p className="mx-auto max-w-2xl text-lg text-slate-200 sm:text-xl">
            Guide your reindeer through an endless winter night. Jump over snowmen and gifts, chase new bests, and keep the run alive!
          </p>
        </header>

        <GameCanvas />

        <section className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-white/5 px-6 py-6 text-left text-slate-200 shadow-lg backdrop-blur">
          <h2 className="text-xl font-semibold text-white">How to play</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm sm:text-base">
            <li>Tap anywhere or press <strong>Space</strong> to jump. Clear obstacles cleanly for bonus points.</li>
            <li>Use <strong>P</strong> to pause. Resume anytime to keep the run alive.</li>
            <li>Score rises as you run faster. Your best score is saved automatically.</li>
            <li>The canvas scales to your screen — turn your device and keep running!</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
