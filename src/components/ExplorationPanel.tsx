import { RotateCw, Waves } from 'lucide-react';
import { DISCOVERIES, DiscoveryId } from '../core/expedition';
import { SignalVisualizer } from './SignalVisualizer';

interface ExplorationPanelProps {
  activeDiscovery: DiscoveryId;
  onSelectDiscovery: (id: DiscoveryId) => void;
  signalPulseBurst: number;
  onTriggerSignalPulse: () => void;
  artifactActivated: boolean;
  onToggleArtifact: () => void;
  onRotateArtifact: (deltaRad: number) => void;
  reducedMotion: boolean;
}

const DISCOVERY_ORDER: DiscoveryId[] = ['planet', 'signal', 'artifact'];

export function ExplorationPanel({
  activeDiscovery,
  onSelectDiscovery,
  signalPulseBurst,
  onTriggerSignalPulse,
  artifactActivated,
  onToggleArtifact,
  onRotateArtifact,
  reducedMotion,
}: ExplorationPanelProps) {
  const detail = DISCOVERIES[activeDiscovery];

  return (
    <div
      data-testid="exploration-panel"
      className="pointer-events-auto w-full max-w-md border border-[#D8DCE3]/12 bg-[#111925]/92 p-4 md:p-7"
    >
      <div className="flex items-center justify-between border-b border-[#D8DCE3]/10 pb-2.5 md:pb-3">
        <span className="font-mono-tabular text-[11px] tracking-[0.2em] text-[#738091] uppercase">
          05 / Exploration
        </span>
        <span className="font-mono-tabular text-[11px] tracking-[0.16em] text-[#C7E76B]">
          {detail.index} / 03
        </span>
      </div>

      {/* Three Selectable Discoveries */}
      <div
        role="tablist"
        aria-label="Field discoveries"
        className="mt-2.5 grid grid-cols-3 border-b border-[#D8DCE3]/10 md:mt-4"
      >
        {DISCOVERY_ORDER.map((id) => {
          const item = DISCOVERIES[id];
          const selected = id === activeDiscovery;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelectDiscovery(id)}
              className={`min-h-[44px] border-b-2 px-2 py-2 text-left transition-colors whitespace-nowrap shrink-0 md:py-2.5 ${
                selected
                  ? 'border-[#C7E76B] text-[#D8DCE3]'
                  : 'border-transparent text-[#738091] hover:text-[#D8DCE3]'
              }`}
            >
              <span
                className={`block font-mono-tabular text-[10px] tracking-[0.16em] ${
                  selected ? 'text-[#C7E76B]' : 'opacity-70'
                }`}
              >
                {item.index}
              </span>
              <span className="block text-xs font-medium tracking-[0.16em]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Discovery Content */}
      <div className="mt-3 space-y-2.5 md:mt-5 md:space-y-4">
        <h3 className="font-display text-xl font-light tracking-wide text-[#D8DCE3] md:text-3xl">
          {detail.heading}
        </h3>
        <p className="text-xs leading-relaxed text-[#929EAD] md:text-sm">
          {detail.summary}
        </p>

        {/* Per-discovery interactive state */}
        {activeDiscovery === 'planet' && (
          <div className="space-y-2 border-t border-[#D8DCE3]/10 pt-4">
            <div className="flex items-center justify-between text-xs text-[#929EAD]">
              <span>Upper Atmosphere</span>
              <span className="font-mono-tabular text-[#D8DCE3]">120 km · Ionized Blue</span>
            </div>
            <div className="h-1 w-full bg-[#1A2431]">
              <div className="h-full w-4/5 bg-[#7DA2C8]" />
            </div>
            <div className="flex items-center justify-between pt-1 text-xs text-[#929EAD]">
              <span>Tropospheric Cloud Band</span>
              <span className="font-mono-tabular text-[#D8DCE3]">18 km · Silicate Mist</span>
            </div>
            <div className="h-1 w-full bg-[#1A2431]">
              <div className="h-full w-3/5 bg-[#C7E76B]/75" />
            </div>
          </div>
        )}

        {activeDiscovery === 'signal' && (
          <div className="space-y-3 pt-1">
            <SignalVisualizer
              pulseBurst={signalPulseBurst}
              reducedMotion={reducedMotion}
            />
            <button
              type="button"
              onClick={onTriggerSignalPulse}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#C7E76B]/55 bg-[#C7E76B]/10 px-4 py-2 text-xs font-medium tracking-[0.16em] text-[#D8DCE3] uppercase transition-colors hover:bg-[#C7E76B]/20"
            >
              <Waves className="h-3.5 w-3.5 text-[#C7E76B]" aria-hidden="true" />
              <span>Emit Harmonic Ping</span>
            </button>
          </div>
        )}

        {activeDiscovery === 'artifact' && (
          <div className="space-y-3 border-t border-[#D8DCE3]/10 pt-4">
            <p className="text-xs text-[#929EAD]">
              Drag across the 3D scene or use the orbit controls below to inspect the gimbal assembly.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRotateArtifact(-Math.PI / 4)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 border border-[#D8DCE3]/15 bg-[#1A2431] px-3 py-2 text-xs tracking-[0.14em] text-[#D8DCE3] uppercase transition-colors hover:border-[#C7E76B]/50"
              >
                <RotateCw className="h-3.5 w-3.5 -scale-x-100" aria-hidden="true" />
                <span>Rotate Left</span>
              </button>
              <button
                type="button"
                onClick={() => onRotateArtifact(Math.PI / 4)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 border border-[#D8DCE3]/15 bg-[#1A2431] px-3 py-2 text-xs tracking-[0.14em] text-[#D8DCE3] uppercase transition-colors hover:border-[#C7E76B]/50"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rotate Right</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleArtifact}
              className={`min-h-[44px] w-full border px-4 py-2 text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                artifactActivated
                  ? 'border-[#C7E76B] bg-[#C7E76B]/15 text-[#D8DCE3]'
                  : 'border-[#D8DCE3]/25 bg-transparent text-[#D8DCE3] hover:border-[#C7E76B]/70'
              }`}
            >
              {artifactActivated ? 'Suspend Resonance' : 'Activate Core Resonance'}
            </button>
          </div>
        )}

        {/* Tabular Observations */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#D8DCE3]/10 pt-3 md:gap-x-6 md:gap-y-3 md:pt-4">
          {detail.observations.map((obs) => (
            <div key={obs.label}>
              <dt className="text-[10px] tracking-[0.12em] text-[#738091] uppercase md:text-[11px]">
                {obs.label}
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-xs text-[#D8DCE3]">
                {obs.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
