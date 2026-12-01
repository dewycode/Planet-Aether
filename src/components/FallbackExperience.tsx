import { DISCOVERIES, DiscoveryId } from '../core/expedition';
import { ExplorationPanel } from './ExplorationPanel';

interface FallbackExperienceProps {
  activeDiscovery: DiscoveryId;
  onSelectDiscovery: (id: DiscoveryId) => void;
  artifactActivated: boolean;
  onToggleArtifact: () => void;
  signalPulseBurst: number;
  onTriggerSignalPulse: () => void;
  onReplay: () => void;
}

export function FallbackExperience({
  activeDiscovery,
  onSelectDiscovery,
  artifactActivated,
  onToggleArtifact,
  signalPulseBurst,
  onTriggerSignalPulse,
  onReplay,
}: FallbackExperienceProps) {
  return (
    <div
      data-testid="aether-fallback-experience"
      className="relative z-10 min-h-screen bg-gradient-to-b from-[#090B10] via-[#111925] to-[#1A2431] px-6 py-24 text-[#D8DCE3]"
    >
      <div className="mx-auto max-w-4xl space-y-24">
        {/* 01 Origin */}
        <section className="space-y-6 border-b border-[#D8DCE3]/12 pb-16">
          <p className="font-mono-tabular text-xs tracking-[0.22em] text-[#929EAD] uppercase">
            01 / Origin · Static Celestial Edition
          </p>
          <h1 className="font-display text-5xl font-light leading-[0.98] tracking-[0.04em] text-[#D8DCE3] uppercase sm:text-7xl">
            <span className="block">A WORLD</span>
            <span className="block">BEYOND</span>
            <span className="block text-[#929EAD]">THE KNOWN.</span>
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-[#929EAD]">
            Somewhere beyond the known universe, another world awaits. WebGL
            hardware rendering is unavailable on this device, so you are viewing
            the architectural archive edition.
          </p>
          <svg
            viewBox="0 0 400 180"
            className="mt-6 h-40 w-full max-w-md"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="fallbackPlanet" cx="70%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#DCEBFF" />
                <stop offset="45%" stopColor="#263B59" />
                <stop offset="100%" stopColor="#090B10" />
              </radialGradient>
            </defs>
            <circle cx="200" cy="90" r="64" fill="url(#fallbackPlanet)" />
            <ellipse
              cx="200"
              cy="90"
              rx="118"
              ry="22"
              fill="none"
              stroke="#7DA2C8"
              strokeOpacity="0.24"
              transform="rotate(-14 200 90)"
            />
          </svg>
        </section>

        {/* 03 & 04 */}
        <section className="space-y-8 border-b border-[#D8DCE3]/12 pb-16">
          <p className="font-mono-tabular text-xs tracking-[0.22em] text-[#929EAD] uppercase">
            03 / The Unknown &amp; 04 / The Signal
          </p>
          <h2 className="font-display text-4xl font-light tracking-wide text-[#D8DCE3] uppercase">
            WE ARE NOT THE FIRST TO ARRIVE.
          </h2>
          <p className="font-display text-2xl font-light tracking-wide text-[#929EAD] uppercase">
            SOMETHING WAS LEFT BEHIND.
          </p>
          <button
            type="button"
            onClick={onToggleArtifact}
            className={`min-h-[44px] border px-6 py-3 text-xs font-medium tracking-[0.2em] uppercase transition-colors ${
              artifactActivated
                ? 'border-[#C7E76B] bg-[#C7E76B]/15 text-[#D8DCE3]'
                : 'border-[#D8DCE3]/30 text-[#D8DCE3] hover:border-[#C7E76B]'
            }`}
          >
            {artifactActivated ? 'Resonance Active — Suspend' : 'Activate Artifact'}
          </button>
          <p className="text-sm text-[#929EAD]">
            {artifactActivated
              ? 'Harmonic resonance locked across the obsidian pylons at 2,900 K amber radiance.'
              : 'Artifact remains dormant in the basalt basin.'}
          </p>
        </section>

        {/* 05 Exploration */}
        <section className="space-y-6 border-b border-[#D8DCE3]/12 pb-16">
          <ExplorationPanel
            activeDiscovery={activeDiscovery}
            onSelectDiscovery={onSelectDiscovery}
            signalPulseBurst={signalPulseBurst}
            onTriggerSignalPulse={onTriggerSignalPulse}
            artifactActivated={artifactActivated}
            onToggleArtifact={onToggleArtifact}
            onRotateArtifact={() => {}}
            reducedMotion={true}
          />
          <p className="text-xs text-[#738091]">
            Active archive: {DISCOVERIES[activeDiscovery].heading}
          </p>
        </section>

        {/* 06 Horizon */}
        <section className="space-y-8 pb-8">
          <h2 className="font-display text-4xl font-light leading-tight tracking-wide text-[#D8DCE3] uppercase">
            THE UNIVERSE IS NOT FINISHED SURPRISING US.
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D8DCE3]/15 pt-8">
            <span className="font-mono-tabular text-xs tracking-[0.2em] text-[#738091] uppercase">
              AETHER — AN EXPERIMENT IN DIGITAL WORLDS.
            </span>
            <button
              type="button"
              onClick={onReplay}
              className="min-h-[44px] border border-[#D8DCE3]/30 px-6 py-2.5 text-xs tracking-[0.2em] text-[#D8DCE3] uppercase hover:border-[#C7E76B]"
            >
              Replay Experience
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
