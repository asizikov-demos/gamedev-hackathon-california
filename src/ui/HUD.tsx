import React, { useEffect, useState } from 'react';
import { GameState, subscribe } from '../state/gameState';
import { debugInfo } from '../state/debug';

interface HUDState {
  dollars: number;
  distance: number;
  passengers: number;
  rating: number;
  activePassengers: number;
}

export const HUD: React.FC = () => {
  const [data, setData] = useState<HUDState>({ dollars: 0, distance: 0, passengers: 0, rating: 0, activePassengers: 0 });
  useEffect(() => {
    const unsub = subscribe((s: GameState) => {
      const active = s.runtime.activeRequests.filter(p => p.active && !p.pickedUp).length;
      setData({
        dollars: s.runtime.score,
        distance: s.runtime.distanceTraveled,
        passengers: s.runtime.passengersDelivered,
        rating: s.runtime.rating,
        activePassengers: active,
      });
    });
    return () => { unsub(); };
  }, []);
  const km = data.distance / 1000;
  const [dbg, setDbg] = useState({
    cam: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
    player: { x: 0, y: 0, z: 0 },
    city: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
    ts: 0,
  });
  useEffect(() => {
    const id = setInterval(() => {
      setDbg({
        cam: { ...debugInfo.camera },
        player: { ...debugInfo.player },
        city: { ...debugInfo.city },
        ts: debugInfo.timestamp,
      });
    }, 250);
    return () => clearInterval(id);
  }, []);
  const copyText = `DBG\nCAM ${dbg.cam.x.toFixed(2)} ${dbg.cam.y.toFixed(2)} ${dbg.cam.z.toFixed(2)} yaw=${(dbg.cam.yaw*57.2958).toFixed(1)} pitch=${(dbg.cam.pitch*57.2958).toFixed(1)}\nPLAYER ${dbg.player.x.toFixed(2)} ${dbg.player.y.toFixed(2)} ${dbg.player.z.toFixed(2)}\nCITY_X ${dbg.city.minX.toFixed(2)} ${dbg.city.maxX.toFixed(2)}\nCITY_Z ${dbg.city.minZ.toFixed(2)} ${dbg.city.maxZ.toFixed(2)}\nTS ${new Date(dbg.ts).toISOString()}`;
  const doCopy = () => {
    navigator.clipboard?.writeText(copyText).catch(()=>{});
  };
  return (
    <div style={{ position: 'absolute', top: 8, right: 8, padding: '8px 12px', background: 'rgba(0,0,0,0.55)', color: '#fff', fontFamily: 'sans-serif', fontSize: 12, lineHeight: 1.3, borderRadius: 6, pointerEvents: 'auto', minWidth: 220 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Session Stats</div>
      <div>$ {data.dollars.toFixed(0)}</div>
      <div>Distance {km.toFixed(2)} km</div>
      <div>Passengers {data.passengers}</div>
      <div>Active: {data.activePassengers}/2</div>
      <div>Rating {data.rating.toFixed(1)}</div>
      <div style={{ fontWeight: 600, marginTop: 6 }}>Debug <button onClick={doCopy} style={{ marginLeft: 6, fontSize: 11, padding: '2px 6px', cursor:'pointer' }}>Copy</button></div>
      <div>Cam ({dbg.cam.x.toFixed(1)}, {dbg.cam.y.toFixed(1)}, {dbg.cam.z.toFixed(1)})</div>
      <div>Yaw {(dbg.cam.yaw * 57.2958).toFixed(1)}° Pitch {(dbg.cam.pitch * 57.2958).toFixed(1)}°</div>
      <div>Player ({dbg.player.x.toFixed(1)}, {dbg.player.y.toFixed(1)}, {dbg.player.z.toFixed(1)})</div>
      <div>City X [{dbg.city.minX.toFixed(1)}, {dbg.city.maxX.toFixed(1)}]</div>
      <div>City Z [{dbg.city.minZ.toFixed(1)}, {dbg.city.maxZ.toFixed(1)}]</div>
      <div>TS {new Date(dbg.ts).toLocaleTimeString()}</div>
      <textarea readOnly value={copyText} style={{ width: '100%', marginTop: 6, fontSize: 11, background: '#111', color:'#eee', border:'1px solid #333', borderRadius:4, resize:'vertical' }} rows={5} />
    </div>
  );
};
