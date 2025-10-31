import React, { useEffect, useState } from 'react';
import { GameState, subscribe } from '../state/gameState';

interface HUDState {
  dollars: number;
  distance: number;
  passengers: number;
  rating: number;
}

export const HUD: React.FC = () => {
  const [data, setData] = useState<HUDState>({ dollars: 0, distance: 0, passengers: 0, rating: 0 });
  useEffect(() => {
    const unsub = subscribe((s: GameState) => {
      setData({
        dollars: s.runtime.score,
        distance: s.runtime.distanceTraveled,
        passengers: s.runtime.passengersDelivered,
        rating: s.runtime.rating,
      });
    });
    return () => { unsub(); };
  }, []);
  const km = data.distance / 1000;
  return (
    <div style={{ position: 'absolute', top: 8, right: 8, padding: '8px 12px', background: 'rgba(0,0,0,0.55)', color: '#fff', fontFamily: 'sans-serif', fontSize: 14, lineHeight: 1.4, borderRadius: 6, pointerEvents: 'none', minWidth: 160 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Session Stats</div>
      <div>$ {data.dollars.toFixed(0)}</div>
      <div>Distance {km.toFixed(2)} km</div>
      <div>Passengers {data.passengers}</div>
      <div>Rating {data.rating.toFixed(1)}</div>
    </div>
  );
};
