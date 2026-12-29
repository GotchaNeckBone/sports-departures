import { useState } from 'react';
import { BUILT_IN_PRESETS } from '../config/presets';
import type { BoardPreset } from '../types/sports';

interface PresetsBarProps {
  customPresets: BoardPreset[];
  activePresetId: string | null;
  onApplyPreset: (preset: BoardPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onClose: () => void;
}

export function PresetsBar({
  customPresets,
  activePresetId,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onClose,
}: PresetsBarProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setName('');
  };

  return (
    <section
      id="presets-bar"
      className="fids-presets-bar"
      aria-label="Saved board presets"
    >
      <div className="fids-presets-bar__inner">
        <div className="fids-presets-bar__list">
          <span className="fids-presets-bar__label">PRESETS:</span>
          {BUILT_IN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              id={`preset-${preset.id}`}
              className={`fids-preset-chip ${activePresetId === preset.id ? 'fids-preset-chip--active' : ''}`}
              onClick={() => onApplyPreset(preset)}
            >
              {preset.name}
            </button>
          ))}

          {customPresets.map((preset) => (
            <span
              key={preset.id}
              className={`fids-preset-custom ${activePresetId === preset.id ? 'fids-preset-custom--active' : ''}`}
            >
              <button
                type="button"
                className="fids-preset-custom__apply"
                onClick={() => onApplyPreset(preset)}
              >
                {preset.name}
              </button>
              <button
                type="button"
                className="fids-preset-custom__del"
                aria-label={`Delete preset ${preset.name}`}
                onClick={() => onDeletePreset(preset.id)}
              >
                &times;
              </button>
            </span>
          ))}
        </div>

        <form className="fids-presets-bar__form" onSubmit={handleSubmit}>
          <input
            type="text"
            id="preset-name-input"
            className="fids-search-input fids-presets-bar__input"
            value={name}
            maxLength={28}
            onChange={(e) => setName(e.target.value)}
            placeholder="Save current view..."
            aria-label="Custom preset name"
          />
          <button
            type="submit"
            id="btn-save-preset"
            className="fids-ctrl-btn fids-ctrl-btn--active"
            disabled={!name.trim()}
          >
            SAVE VIEW
          </button>
          <button
            type="button"
            className="fids-link-btn"
            onClick={onClose}
          >
            HIDE
          </button>
        </form>
      </div>
    </section>
  );
}
