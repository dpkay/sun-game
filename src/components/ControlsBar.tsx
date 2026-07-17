import { LOCATIONS, MONTH_STARTS, dayToDate, seasonLabel } from '../lib/solar';
import { blip } from '../lib/sound';

interface Props {
  view: 'sky' | 'space';
  onViewChange: (v: 'sky' | 'space') => void;
  time: number;
  onTimeChange: (t: number) => void;
  playing: boolean;
  onPlayingChange: (p: boolean) => void;
  day: number;
  onDayChange: (d: number) => void;
  locationId: string;
  onLocationChange: (id: 'zurich' | 'singapore' | 'sydney') => void;
  soundOn: boolean;
  onSoundChange: (on: boolean) => void;
  latDeg: number;
}

const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function formatTime(t: number): string {
  let h = Math.floor(t);
  let m = Math.round((t - h) * 60);
  if (m === 60) {
    m = 0;
    h = (h + 1) % 24;
  }
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function ControlsBar(props: Props) {
  const {
    view,
    onViewChange,
    time,
    onTimeChange,
    playing,
    onPlayingChange,
    day,
    onDayChange,
    locationId,
    onLocationChange,
    soundOn,
    onSoundChange,
    latDeg,
  } = props;

  const date = dayToDate(day);
  const season = seasonLabel(latDeg, day);

  const clickView = (v: 'sky' | 'space') => {
    blip();
    onViewChange(v);
  };

  return (
    <div className="controls">
      <div className="controls-row-top">
        <div className="view-toggle">
          <button
            className={`pill-btn${view === 'sky' ? ' active' : ''}`}
            onClick={() => clickView('sky')}
          >
            🌄 Sky
          </button>
          <button
            className={`pill-btn${view === 'space' ? ' active' : ''}`}
            onClick={() => clickView('space')}
          >
            🚀 Space
          </button>
        </div>

        <div className="location-buttons">
          {LOCATIONS.map((loc) => (
            <button
              key={loc.id}
              className={`loc-btn${locationId === loc.id ? ' active' : ''}`}
              onClick={() => {
                blip();
                onLocationChange(loc.id);
              }}
            >
              <span className="loc-flag">{loc.flag}</span>
              <span className="loc-name">{loc.name}</span>
            </button>
          ))}
        </div>

        <button
          className="sound-btn"
          onClick={() => {
            blip();
            onSoundChange(!soundOn);
          }}
          aria-label={soundOn ? 'Sound on' : 'Sound off'}
        >
          {soundOn ? '🔊' : '🔇'}
        </button>
      </div>

      <div className="controls-row-time">
        <button
          className="play-btn"
          onClick={() => {
            blip();
            onPlayingChange(!playing);
          }}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? '⏸️' : '▶️'}
        </button>
        <input
          className="time-slider"
          type="range"
          min={0}
          max={24}
          step={0.05}
          value={time}
          onChange={(e) => onTimeChange(parseFloat(e.target.value))}
          aria-label="Time of day"
        />
        <div className="time-readout">{formatTime(time)}</div>
      </div>

      <div className="controls-row-season">
        <div className="season-label">Month</div>
        <div className="season-slider-wrap">
          <input
            className="day-slider"
            type="range"
            min={0}
            max={364}
            step={1}
            value={day}
            onChange={(e) => onDayChange(parseInt(e.target.value, 10))}
            aria-label="Day of year"
          />
          <div className="month-ticks">
            {MONTH_LETTERS.map((letter, i) => (
              <span
                key={i}
                className="month-tick"
                style={{ left: `${(MONTH_STARTS[i] / 364) * 100}%` }}
              >
                {letter}
              </span>
            ))}
          </div>
        </div>
        <div className="season-readout">
          {date.dayOfMonth} {date.monthName} · {season}
        </div>
      </div>
    </div>
  );
}
