import { useEffect, useRef, useState } from 'react';
import SkyView from './components/SkyView';
import CompassView from './components/CompassView';
import SpaceView from './components/SpaceView';
import ControlsBar from './components/ControlsBar';
import {
  LOCATIONS,
  facingAzimuthDeg,
  sunPosition,
  sunTimes,
} from './lib/solar';
import { chimeSunrise, chimeSunset, setSoundEnabled } from './lib/sound';

function formatClock(t: number): string {
  let h = Math.floor(t);
  let m = Math.round((t - h) * 60);
  if (m === 60) {
    m = 0;
    h = (h + 1) % 24;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function buildCaption(
  time: number,
  sunrise: number,
  sunset: number,
  maxAlt: number,
  facing: number,
): string {
  if (time < sunrise - 0.3 || time > sunset + 0.3) {
    return "It's night! The sun is shining on the other side of the Earth. 🌙";
  }
  if (time >= sunrise && time <= sunrise + 1) {
    return 'The sun is rising in the east! 🌅';
  }
  if (time >= sunset - 1 && time <= sunset) {
    return 'The sun is setting in the west! 🌇';
  }
  if (Math.abs(time - 12) <= 1) {
    if (maxAlt > 80) {
      return "It's midday — the sun is almost straight overhead!";
    }
    const dir = facing === 180 ? 'south' : 'north';
    return `It's midday — the sun is towards the ${dir}, high in the sky.`;
  }
  if (time < 12) {
    return 'The sun is climbing up the sky, moving away from the east.';
  }
  return 'The sun is sliding down towards the west.';
}

export default function App() {
  const [view, setView] = useState<'sky' | 'space'>('sky');
  const [time, setTime] = useState(10);
  const [day, setDay] = useState(172);
  const [locationId, setLocationId] = useState<'zurich' | 'singapore' | 'sydney'>('zurich');
  const [playing, setPlaying] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const location = LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];
  const lat = location.lat;

  const { sunrise, sunset } = sunTimes(lat, day);
  const altDeg = sunPosition(lat, day, time).altDeg;
  const maxAlt = sunPosition(lat, day, 12).altDeg;
  const facing = facingAzimuthDeg(lat, day);

  // Play loop: advance time at 0.5 h per real second.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTime((t) => {
        const nt = t + dt * 0.5;
        return ((nt % 24) + 24) % 24;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Keep the sound library in sync with the toggle.
  useEffect(() => {
    setSoundEnabled(soundOn);
  }, [soundOn]);

  // Sunrise / sunset chimes when the sun crosses the horizon.
  const prevAlt = useRef<number | null>(null);
  useEffect(() => {
    const prev = prevAlt.current;
    if (prev !== null) {
      if (prev <= 0 && altDeg > 0) chimeSunrise();
      else if (prev >= 0 && altDeg < 0) chimeSunset();
    }
    prevAlt.current = altDeg;
  }, [altDeg]);

  const caption = buildCaption(time, sunrise, sunset, maxAlt, facing);
  const dayLength = Math.max(0, sunset - sunrise);

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">🌞 Sun Explorer</h1>
        <p className="subtitle">Where does the sun go all day?</p>
      </header>

      <div className="stage">
        {view === 'sky' ? (
          <>
            <SkyView latDeg={lat} day={day} time={time} onTimeChange={setTime} />
            <div className="compass-overlay">
              <CompassView latDeg={lat} day={day} time={time} />
            </div>
          </>
        ) : (
          <SpaceView
            latDeg={lat}
            day={day}
            time={time}
            locationName={location.name}
            flag={location.flag}
          />
        )}

        <div className="caption">
          <div className="caption-main">{caption}</div>
          {view === 'space' && (
            <div className="caption-sub">
              The Earth is spinning — that's why the sun seems to move!
            </div>
          )}
        </div>
      </div>

      <div className="chips">
        <span className="chip">🌅 Sunrise {formatClock(sunrise)}</span>
        <span className="chip">🌇 Sunset {formatClock(sunset)}</span>
        <span className="chip">🕑 Day length {Math.round(dayLength)} h</span>
      </div>

      <ControlsBar
        view={view}
        onViewChange={setView}
        time={time}
        onTimeChange={setTime}
        playing={playing}
        onPlayingChange={setPlaying}
        day={day}
        onDayChange={setDay}
        locationId={locationId}
        onLocationChange={setLocationId}
        soundOn={soundOn}
        onSoundChange={setSoundOn}
        latDeg={lat}
      />
    </div>
  );
}
