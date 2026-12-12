import React, { useEffect, useRef, useState } from 'react';
import { Institution } from '../../types';

interface GlobeNode {
  id: string;
  name: string;
  type: string;
  city: string;
  campuses: number;
  lat: number;
  lon: number;
  color: string;
}

const GLOBE_COORDS: Record<string, { lat: number; lon: number; color: string }> = {
  orasoft: { lat: 24.86, lon: 67.01, color: '#2DD4BF' },
  'nust-tech': { lat: 33.68, lon: 73.04, color: '#38BDF8' },
  'lumina-univ': { lat: 31.52, lon: 74.35, color: '#14B8A6' },
  'crescent-college': { lat: 31.45, lon: 73.13, color: '#5EEAD4' },
  'apex-skills': { lat: 32.49, lon: 74.52, color: '#38BDF8' },
};

const GLOBAL_PARTNER_HUBS: GlobeNode[] = [
  { id: 'hub-lon', name: 'Imperial Engineering Hub', type: 'Public University', city: 'London', campuses: 4, lat: 51.5, lon: -0.12, color: '#2DD4BF' },
  { id: 'hub-dxb', name: 'Gulf Tech Academy', type: 'Training Center', city: 'Dubai', campuses: 2, lat: 25.2, lon: 55.27, color: '#38BDF8' },
  { id: 'hub-sin', name: 'Pacific Science Institute', type: 'Institute', city: 'Singapore', campuses: 3, lat: 1.35, lon: 103.82, color: '#14B8A6' },
  { id: 'hub-tor', name: 'Northlake College Network', type: 'Affiliated College', city: 'Toronto', campuses: 5, lat: 43.65, lon: -79.38, color: '#5EEAD4' },
  { id: 'hub-ber', name: 'Rhine Private University', type: 'Private University', city: 'Berlin', campuses: 3, lat: 52.52, lon: 13.4, color: '#38BDF8' },
  { id: 'hub-ryd', name: 'Najd Digital Polytechnic', type: 'Institute', city: 'Riyadh', campuses: 2, lat: 24.71, lon: 46.67, color: '#2DD4BF' },
];

interface CampusGlobeCanvasProps {
  institutions: Institution[];
}

export const CampusGlobeCanvas: React.FC<CampusGlobeCanvasProps> = ({ institutions }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef<{ yaw: number; pitch: number; dragging: boolean; lastX: number; lastY: number }>({
    yaw: -1.15,
    pitch: 0.34,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const nodes: GlobeNode[] = [
    ...institutions.map((inst, idx) => {
      const coord = GLOBE_COORDS[inst.id] || {
        lat: ((idx * 37) % 90) - 35,
        lon: ((idx * 73) % 280) - 120,
        color: '#2DD4BF',
      };
      return {
        id: inst.id,
        name: inst.name,
        type: inst.type,
        city: inst.city,
        campuses: inst.campuses.length,
        lat: coord.lat + (idx % 3) * 4,
        lon: coord.lon + (idx % 2) * 8,
        color: coord.color,
      };
    }),
    ...GLOBAL_PARTNER_HUBS,
  ];

  const [activeNode, setActiveNode] = useState<GlobeNode>(nodes[0]);
  const projectedRef = useRef<{ node: GlobeNode; x: number; y: number; z: number }[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let pulseT = 0;

    const project = (latDeg: number, lonDeg: number, radius: number, yaw: number, pitch: number, cx: number, cy: number) => {
      const lat = (latDeg * Math.PI) / 180;
      const lon = (lonDeg * Math.PI) / 180;

      const x0 = radius * Math.cos(lat) * Math.sin(lon);
      const y0 = -radius * Math.sin(lat);
      const z0 = radius * Math.cos(lat) * Math.cos(lon);

      const x1 = x0 * Math.cos(yaw) + z0 * Math.sin(yaw);
      const z1 = -x0 * Math.sin(yaw) + z0 * Math.cos(yaw);

      const y2 = y0 * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y0 * Math.sin(pitch) + z1 * Math.cos(pitch);

      return { x: cx + x1, y: cy + y2, z: z2 };
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(300, Math.floor(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      if (!rotationRef.current.dragging && !prefersReducedMotion) {
        rotationRef.current.yaw += 0.0028;
      }
      pulseT = (pulseT + 0.007) % 1;

      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.37;
      const { yaw, pitch } = rotationRef.current;

      // Ambient atmospheric glow (EduOS Teal + Cobalt)
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.45);
      halo.addColorStop(0, 'rgba(13, 148, 136, 0.24)');
      halo.addColorStop(0.6, 'rgba(22, 83, 135, 0.14)');
      halo.addColorStop(1, 'rgba(11, 34, 57, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Sphere backdrop (Primary Dark Blue)
      const sphereGrad = ctx.createRadialGradient(cx - radius * 0.32, cy - radius * 0.32, radius * 0.1, cx, cy, radius);
      sphereGrad.addColorStop(0, '#164B7A');
      sphereGrad.addColorStop(0.65, '#0D2A47');
      sphereGrad.addColorStop(1, '#07182B');
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Wireframe latitudes
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 10) {
          const p = project(lat, lon, radius, yaw, pitch, cx, cy);
          if (p.z > -radius * 0.15) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Wireframe longitudes
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -85; lat <= 85; lat += 8) {
          const p = project(lat, lon, radius, yaw, pitch, cx, cy);
          if (p.z > -radius * 0.15) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Project nodes
      const projected = nodes.map((node) => ({
        node,
        ...project(node.lat, node.lon, radius, yaw, pitch, cx, cy),
      }));
      projectedRef.current = projected;

      // Draw orbital connection arcs between adjacent institutions
      for (let i = 0; i < projected.length - 1; i++) {
        const a = projected[i];
        const b = projected[(i + 2) % projected.length];
        if (a.z < -radius * 0.25 && b.z < -radius * 0.25) continue;

        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = mx - cx;
        const dy = my - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const lift = radius * 0.26;
        const cpx = mx + (dx / dist) * lift;
        const cpy = my + (dy / dist) * lift;

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cpx, cpy, b.x, b.y);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Moving data packet on arc
        const t = (pulseT + i * 0.17) % 1;
        const px = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cpx + t * t * b.x;
        const py = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cpy + t * t * b.y;
        ctx.fillStyle = '#2DD4BF';
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw institution nodes sorted back-to-front
      projected
        .slice()
        .sort((a, b) => a.z - b.z)
        .forEach((item) => {
          const isFront = item.z > -radius * 0.1;
          const alpha = isFront ? 1 : 0.25;
          const isSelected = item.node.id === activeNode.id;

          ctx.save();
          ctx.globalAlpha = alpha;

          // Subtle ring around selected node
          if (isSelected && isFront) {
            ctx.beginPath();
            ctx.arc(item.x, item.y, 11, 0, Math.PI * 2);
            ctx.strokeStyle = item.node.color;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          // Outer glow
          ctx.beginPath();
          ctx.arc(item.x, item.y, isSelected ? 6 : 4.2, 0, Math.PI * 2);
          ctx.fillStyle = item.node.color;
          ctx.fill();

          if (isFront) {
            ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(226, 232, 240, 0.85)';
            ctx.fillText(item.node.city, item.x + 9, item.y + 3);
          }

          ctx.restore();
        });

      ctx.restore();
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [activeNode.id, institutions.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    rotationRef.current.dragging = true;
    rotationRef.current.lastX = e.clientX;
    rotationRef.current.lastY = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (rotationRef.current.dragging) {
      const dx = e.clientX - rotationRef.current.lastX;
      const dy = e.clientY - rotationRef.current.lastY;
      rotationRef.current.yaw += dx * 0.007;
      rotationRef.current.pitch = Math.max(-0.85, Math.min(0.85, rotationRef.current.pitch + dy * 0.006));
      rotationRef.current.lastX = e.clientX;
      rotationRef.current.lastY = e.clientY;
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = projectedRef.current.find(
      (item) => item.z > -40 && Math.hypot(item.x - x, item.y - y) < 18
    );
    if (hit && hit.node.id !== activeNode.id) {
      setActiveNode(hit.node);
    }
  };

  const handlePointerUp = () => {
    rotationRef.current.dragging = false;
  };

  return (
    <div className="relative w-full h-[430px] sm:h-[490px] flex flex-col items-center justify-center select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Multi-Tenant Institution Network Globe"
      />

      {/* Focused Tenant Node Telemetry Strip */}
      <div className="w-full max-w-md bg-[#0F2C4A]/95 backdrop-blur border border-[#1E4B78] rounded-xl px-4 py-3 flex items-center justify-between gap-4 -mt-6">
        <div className="min-w-0">
          <p className="text-xs text-teal-300 font-medium truncate">
            {activeNode.type} · {activeNode.city}
          </p>
          <p className="text-sm font-bold text-white truncate">{activeNode.name}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-slate-300">Active Nodes</p>
          <p className="text-sm font-mono font-bold text-white tabular-nums">
            {activeNode.campuses} Campuses
          </p>
        </div>
      </div>
    </div>
  );
};
