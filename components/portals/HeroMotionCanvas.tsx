import React, { useEffect, useRef, useState } from 'react';

interface NetworkNode {
  x: number; // normalized -1..1
  y: number; // normalized -1..1
  z: number; // depth 0.2..1.6
  vx: number;
  vy: number;
  radius: number;
  hue: 'teal' | 'violet' | 'navy';
  phase: number;
}

interface LightBeam {
  angle: number;
  anchorX: number;
  anchorY: number;
  width: number;
  length: number;
  speed: number;
  phase: number;
  color: string;
}

const NODE_COUNT = 52;

function createNodes(): NetworkNode[] {
  const hues: NetworkNode['hue'][] = ['teal', 'navy', 'violet', 'teal', 'navy'];
  const out: NetworkNode[] = [];
  for (let i = 0; i < NODE_COUNT; i++) {
    // Deterministic pseudo-random spread for balanced initial composition
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 43758.5453;
    const s3 = Math.sin(i * 39.425) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);

    out.push({
      x: (r1 - 0.5) * 2.15,
      y: (r2 - 0.5) * 1.45,
      z: 0.25 + r3 * 1.35,
      vx: (r2 - 0.5) * 0.00018,
      vy: (r3 - 0.5) * 0.00012,
      radius: 1.4 + r1 * 2.2,
      hue: hues[i % hues.length],
      phase: r3 * Math.PI * 2,
    });
  }
  return out;
}

const BEAMS: LightBeam[] = [
  {
    angle: -0.42,
    anchorX: 0.72,
    anchorY: 0.12,
    width: 240,
    length: 1100,
    speed: 0.00016,
    phase: 0,
    color: 'rgba(20, 184, 166, 0.11)',
  },
  {
    angle: 0.36,
    anchorX: 0.18,
    anchorY: 0.08,
    width: 280,
    length: 1050,
    speed: 0.00012,
    phase: 2.1,
    color: 'rgba(109, 74, 255, 0.09)',
  },
  {
    angle: -0.18,
    anchorX: 0.52,
    anchorY: 0.85,
    width: 320,
    length: 980,
    speed: 0.0001,
    phase: 4.2,
    color: 'rgba(19, 64, 108, 0.22)',
  },
];

export const HeroMotionCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    if (mq.addEventListener) {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const nodes = createNodes();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();

    let targetScroll = 0;
    let smoothScroll = 0;
    let isHeroVisible = true;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const updateScrollTarget = () => {
      const rect = container.getBoundingClientRect();
      const maxDist = Math.max(1, rect.height);
      const raw = -rect.top / maxDist;
      targetScroll = Math.max(0, Math.min(1.25, raw));
      isHeroVisible = rect.bottom > -80 && rect.top < window.innerHeight + 80;
    };

    const drawGrid = (time: number, scroll: number, vpX: number, vpY: number) => {
      // Subtle receding floor perspective grid
      const horizonY = vpY + height * 0.04;
      const floorBottom = height + 40;
      const span = floorBottom - horizonY;
      const drift = ((time * 0.000045 + scroll * 0.48) % 1 + 1) % 1;

      ctx.save();
      ctx.lineWidth = 1;

      // Horizontal depth lines (exponential perspective spacing)
      const hRows = 14;
      for (let i = 0; i < hRows; i++) {
        const tRaw = (i + drift) / hRows;
        const depth = Math.pow(tRaw, 2.15);
        const y = horizonY + depth * span;
        const alpha = Math.min(0.24, tRaw * 0.26) * (1 - scroll * 0.15);
        if (alpha <= 0.005) continue;
        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(20, 184, 166, ${alpha * 0.85})`
            : `rgba(100, 148, 196, ${alpha * 0.55})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Vertical converging rays
      const vCols = 16;
      const spreadX = width * (1.55 + scroll * 0.35);
      for (let j = -vCols / 2; j <= vCols / 2; j++) {
        const norm = j / (vCols / 2);
        const bottomX = vpX + norm * spreadX;
        const alpha = (1 - Math.abs(norm) * 0.65) * 0.14;
        if (alpha <= 0.008) continue;
        const grad = ctx.createLinearGradient(vpX, horizonY, bottomX, floorBottom);
        grad.addColorStop(0, 'rgba(13, 148, 136, 0)');
        grad.addColorStop(0.45, `rgba(20, 184, 166, ${alpha * 0.7})`);
        grad.addColorStop(1, `rgba(109, 74, 255, ${alpha * 0.65})`);
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(vpX, horizonY);
        ctx.lineTo(bottomX, floorBottom);
        ctx.stroke();
      }

      // Crisp soft horizon seam
      const hGlow = ctx.createLinearGradient(0, horizonY, width, horizonY);
      hGlow.addColorStop(0, 'rgba(13, 148, 136, 0)');
      hGlow.addColorStop(0.35, 'rgba(20, 184, 166, 0.22)');
      hGlow.addColorStop(0.65, 'rgba(124, 58, 237, 0.18)');
      hGlow.addColorStop(1, 'rgba(13, 148, 136, 0)');
      ctx.strokeStyle = hGlow;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();

      ctx.restore();
    };

    const drawBeams = (time: number, scroll: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const b of BEAMS) {
        const sway = Math.sin(time * b.speed + b.phase);
        const bx = width * b.anchorX + sway * 95 - scroll * 55;
        const by = height * b.anchorY + Math.cos(time * b.speed * 0.8 + b.phase) * 40 - scroll * 30;
        const angle = b.angle + sway * 0.08 + scroll * 0.09;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(angle);
        const grad = ctx.createLinearGradient(0, -b.width / 2, b.length, b.width / 2);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.35, b.color);
        grad.addColorStop(0.68, b.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-b.length * 0.35, -b.width * 0.5, b.length, b.width);
        ctx.restore();
      }
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(48, Math.max(8, now - lastTime));
      lastTime = now;

      if (!isHeroVisible || document.visibilityState === 'hidden') {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Exponentially damp scroll progress for silky GTA VI-style camera inertia
      smoothScroll += (targetScroll - smoothScroll) * Math.min(1, dt * 0.0085);

      // Subtle GPU-friendly outer transform for extra macro parallax depth
      const macroScale = 1 + smoothScroll * 0.055;
      const macroY = smoothScroll * 28;
      canvas.style.transform = `translate3d(0, ${macroY.toFixed(2)}px, 0) scale(${macroScale.toFixed(4)})`;

      // Base deep midnight navy canvas fill
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      baseGrad.addColorStop(0, '#060c18');
      baseGrad.addColorStop(0.52, '#0a192e');
      baseGrad.addColorStop(1, '#090f20');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // Atmospheric ambient radial orbs (navy, teal, muted violet)
      const orb1X = width * (0.74 - smoothScroll * 0.06) + Math.sin(now * 0.00022) * 32;
      const orb1Y = height * (0.38 - smoothScroll * 0.08) + Math.cos(now * 0.00018) * 20;
      const r1 = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, Math.max(width, height) * 0.48);
      r1.addColorStop(0, 'rgba(13, 148, 136, 0.24)');
      r1.addColorStop(0.55, 'rgba(19, 64, 108, 0.12)');
      r1.addColorStop(1, 'rgba(6, 12, 24, 0)');
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, width, height);

      const orb2X = width * (0.2 + smoothScroll * 0.05) + Math.cos(now * 0.00019) * 28;
      const orb2Y = height * (0.26 + smoothScroll * 0.04) + Math.sin(now * 0.00021) * 18;
      const r2 = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, Math.max(width, height) * 0.42);
      r2.addColorStop(0, 'rgba(109, 74, 255, 0.18)');
      r2.addColorStop(0.6, 'rgba(19, 64, 108, 0.1)');
      r2.addColorStop(1, 'rgba(6, 12, 24, 0)');
      ctx.fillStyle = r2;
      ctx.fillRect(0, 0, width, height);

      // Slow diagonal moving beams
      drawBeams(now, smoothScroll);

      // Scroll-synced camera vanishing point (gentle pan + rise)
      const vpX = width * (0.5 + Math.sin(now * 0.00014) * 0.025 + smoothScroll * 0.045);
      const vpY = height * (0.54 - smoothScroll * 0.095);

      // Perspective depth grid
      drawGrid(now, smoothScroll, vpX, vpY);

      // Project 3D campus-network nodes with scroll zoom & parallax
      const projected: Array<{
        x: number;
        y: number;
        z: number;
        r: number;
        alpha: number;
        hue: NetworkNode['hue'];
      }> = [];

      const cameraZoom = 1 + smoothScroll * 0.28;
      const panX = smoothScroll * 42;
      const panY = -smoothScroll * 52;

      for (const n of nodes) {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x > 1.15) n.x = -1.15;
        if (n.x < -1.15) n.x = 1.15;
        if (n.y > 0.78) n.y = -0.78;
        if (n.y < -0.78) n.y = 0.78;

        const effectiveZ = Math.max(0.18, n.z - smoothScroll * 0.22);
        const perspective = cameraZoom / effectiveZ;
        const sx = vpX + n.x * width * 0.36 * perspective + panX / effectiveZ;
        const sy = vpY + n.y * height * 0.34 * perspective + panY / effectiveZ;

        if (sx < -60 || sx > width + 60 || sy < -60 || sy > height + 60) continue;

        const pulse = 0.68 + 0.32 * Math.sin(now * 0.0014 + n.phase);
        const depthFade = Math.max(0.16, Math.min(0.92, 1.12 - effectiveZ * 0.56));
        projected.push({
          x: sx,
          y: sy,
          z: effectiveZ,
          r: Math.max(1.0, Math.min(4.2, n.radius * perspective * 0.65)),
          alpha: depthFade * pulse,
          hue: n.hue,
        });
      }

      // Network links between close projected nodes
      const maxLinkDist = Math.min(width, height) * 0.22;
      ctx.lineWidth = 0.9;
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > maxLinkDist) continue;
          const t = 1 - dist / maxLinkDist;
          const lineAlpha = t * Math.min(a.alpha, b.alpha) * 0.34;
          if (lineAlpha < 0.02) continue;

          ctx.strokeStyle =
            a.hue === 'violet' || b.hue === 'violet'
              ? `rgba(139, 92, 246, ${lineAlpha})`
              : `rgba(45, 212, 191, ${lineAlpha})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Occasional traveling signal pulse along active connections
          if ((i + j) % 7 === 0) {
            const p = (now * 0.00032 + i * 0.17) % 1;
            const px = a.x + (b.x - a.x) * p;
            const py = a.y + (b.y - a.y) * p;
            ctx.fillStyle = `rgba(204, 251, 241, ${lineAlpha * 1.9})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Render glowing nodes
      for (const p of projected) {
        const colorCore =
          p.hue === 'teal'
            ? `rgba(94, 234, 212, ${p.alpha})`
            : p.hue === 'violet'
            ? `rgba(167, 139, 250, ${p.alpha * 0.92})`
            : `rgba(147, 197, 253, ${p.alpha * 0.78})`;
        const colorHalo =
          p.hue === 'teal'
            ? `rgba(20, 184, 166, ${p.alpha * 0.28})`
            : p.hue === 'violet'
            ? `rgba(124, 58, 237, ${p.alpha * 0.26})`
            : `rgba(59, 130, 246, ${p.alpha * 0.18})`;

        const haloGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4.5);
        haloGrad.addColorStop(0, colorHalo);
        haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = colorCore;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp dark vignette so #ffffff headings stay high-contrast everywhere
      const vig = ctx.createRadialGradient(
        width * 0.42,
        height * 0.46,
        Math.min(width, height) * 0.18,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      vig.addColorStop(0, 'rgba(6, 12, 24, 0.14)');
      vig.addColorStop(0.6, 'rgba(6, 12, 24, 0.42)');
      vig.addColorStop(1, 'rgba(4, 8, 18, 0.84)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      // Left-side reading scrim behind hero headline & CTAs
      const leftScrim = ctx.createLinearGradient(0, 0, width * 0.62, 0);
      leftScrim.addColorStop(0, 'rgba(5, 11, 22, 0.68)');
      leftScrim.addColorStop(0.55, 'rgba(5, 11, 22, 0.25)');
      leftScrim.addColorStop(1, 'rgba(5, 11, 22, 0)');
      ctx.fillStyle = leftScrim;
      ctx.fillRect(0, 0, width * 0.62, height);

      rafId = requestAnimationFrame(renderFrame);
    };

    resize();
    updateScrollTarget();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', updateScrollTarget, { passive: true });
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', updateScrollTarget);
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 72% 40%, rgba(13, 148, 136, 0.24), transparent 55%), radial-gradient(circle at 20% 25%, rgba(109, 74, 255, 0.16), transparent 50%), linear-gradient(135deg, #060c18 0%, #0B2239 52%, #090f20 100%)',
        }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full will-change-transform"
      />
    </div>
  );
};
