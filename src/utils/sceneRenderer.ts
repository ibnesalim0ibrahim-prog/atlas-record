import type {BackgroundAsset, BackgroundMotif} from '../types/atlas';

function fillSkyGradient(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  top: string,
  mid: string,
  bottom: string,
) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(0.54, mid);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawGlowOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rInner: number,
  rOuter: number,
  color: string,
  alpha = 0.45,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, rInner, x, y, rOuter);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

function drawStarsField(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  accent: string,
  count = 48,
  maxYRatio = 0.65,
  seedOffset = 0,
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const sx = (((i * 73.13 + seedOffset * 19) % 97) * 0.01 + 0.015) * w;
    const sy = (((i * 41.71 + seedOffset * 11) % (maxYRatio * 100)) * 0.01 + 0.02) * h;
    const pulse = 0.35 + 0.6 * Math.abs(Math.sin(timeSec * 1.3 + i * 0.9));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = i % 5 === 0 ? accent : '#FFFFFF';
    const r = Math.max(0.8, w * (i % 7 === 0 ? 0.0036 : 0.0019));
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSoftClouds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  color: string,
  alpha = 0.16,
  count = 6,
  variant = 0,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const cx = (((i * 0.24 + variant * 0.13 + timeSec * 0.012) % 1.35) - 0.18) * w;
    const cy = h * (0.14 + ((i + variant) % 3) * 0.11);
    const rx = w * (0.18 + (i % 3) * 0.05);
    const ry = h * (0.036 + (i % 2) * 0.014);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - rx * 0.35, cy + ry * 0.2, rx * 0.6, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + rx * 0.38, cy + ry * 0.25, rx * 0.55, ry * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBackgroundMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: Pick<BackgroundAsset, 'motif' | 'palette' | 'variant'>,
  timeSec = 1.2,
) {
  const [top, mid, bottom, accent, sil] = bg.palette;
  const motif: BackgroundMotif = bg.motif;
  const v = bg.variant ?? 0;

  ctx.save();

  switch (motif) {
    case 'sea': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      const sunX = w * (0.5 + (v - 1) * 0.16);
      const sunY = h * 0.44;
      drawGlowOrb(ctx, sunX, sunY, w * 0.02, w * 0.52, accent, 0.42);
      if (v === 2) drawStarsField(ctx, w, h, timeSec, accent, 32, 0.42, v);

      // Horizon sea surface
      const seaY = h * 0.48;
      const seaGrad = ctx.createLinearGradient(0, seaY, 0, h);
      seaGrad.addColorStop(0, mid);
      seaGrad.addColorStop(0.55, top);
      seaGrad.addColorStop(1, sil);
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, seaY, w, h - seaY);

      // Shimmering water reflections & wave crests
      for (let i = 0; i < 16; i++) {
        const y = seaY + ((i + 1) / 17) * (h - seaY);
        const waveShift = Math.sin(timeSec * 1.1 + i * 0.8) * w * 0.03;
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.08 + (1 - i / 18) * 0.22;
        const rw = w * (0.12 + (i / 16) * 0.42);
        ctx.fillRect(sunX - rw / 2 + waveShift, y, rw, Math.max(1.5, h * 0.004));
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'beach': {
      fillSkyGradient(ctx, w, h, top, mid, accent);
      drawGlowOrb(ctx, w * (0.72 - v * 0.18), h * 0.3, w * 0.03, w * 0.42, accent, 0.45);
      // Ocean band
      ctx.fillStyle = mid;
      ctx.fillRect(0, h * 0.52, w, h * 0.24);
      // Curved golden sand cove
      ctx.fillStyle = bottom;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.45, h * 0.64 + Math.sin(timeSec) * h * 0.01, w, h * 0.78);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      // White foam rim
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(2, h * 0.008);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.715);
      ctx.quadraticCurveTo(w * 0.45, h * 0.635 + Math.sin(timeSec) * h * 0.01, w, h * 0.775);
      ctx.stroke();

      // Palm silhouette
      const palmX = v % 2 === 0 ? w * 0.14 : w * 0.86;
      const lean = v % 2 === 0 ? 1 : -1;
      ctx.strokeStyle = sil;
      ctx.lineWidth = Math.max(4, w * 0.025);
      ctx.beginPath();
      ctx.moveTo(palmX, h);
      ctx.quadraticCurveTo(palmX + lean * w * 0.08, h * 0.56, palmX + lean * w * 0.06, h * 0.34);
      ctx.stroke();

      const topX = palmX + lean * w * 0.06;
      const topY = h * 0.34;
      ctx.fillStyle = sil;
      for (let a = 0; a < 6; a++) {
        const ang = -Math.PI * 0.85 + a * (Math.PI * 0.34) + Math.sin(timeSec + a) * 0.04;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(
          topX + Math.cos(ang) * w * 0.13,
          topY + Math.sin(ang) * h * 0.07 - h * 0.03,
          topX + Math.cos(ang) * w * 0.22,
          topY + Math.sin(ang) * h * 0.14 + h * 0.04,
        );
        ctx.quadraticCurveTo(topX + Math.cos(ang) * w * 0.1, topY + Math.sin(ang) * h * 0.05, topX, topY);
        ctx.fill();
      }
      break;
    }

    case 'mountains': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * (0.28 + v * 0.2), h * 0.32, w * 0.02, w * 0.48, accent, 0.38);
      drawSoftClouds(ctx, w, h, timeSec, accent, 0.12, 4, v);
      // 3 layered mountain ridges
      for (let layer = 0; layer < 3; layer++) {
        const baseY = h * (0.56 + layer * 0.14);
        ctx.fillStyle = layer === 0 ? mid : layer === 1 ? top : sil;
        ctx.globalAlpha = layer === 0 ? 0.65 : layer === 1 ? 0.85 : 1;
        ctx.beginPath();
        ctx.moveTo(0, h);
        const peaks = 4 + layer;
        for (let p = 0; p <= peaks; p++) {
          const px = (p / peaks) * w;
          const peakH = h * (0.14 + (((p * 37 + layer * 19 + v * 13) % 10) * 0.018));
          const py = p % 2 === 0 ? baseY : baseY - peakH;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'forest': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.22, 8, w * 0.6, accent, 0.3);
      // Sunbeams
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = accent;
      for (let r = 0; r < 4; r++) {
        ctx.beginPath();
        const rx = w * (0.2 + r * 0.18);
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + w * 0.08, 0);
        ctx.lineTo(rx + w * 0.26, h);
        ctx.lineTo(rx + w * 0.06, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const sway = Math.sin(timeSec * 0.8) * w * 0.008;
      for (let row = 0; row < 2; row++) {
        ctx.fillStyle = row === 0 ? top : sil;
        ctx.globalAlpha = row === 0 ? 0.65 : 1;
        const count = 9 + row * 2;
        for (let i = 0; i < count; i++) {
          const x = (i / (count - 1)) * w;
          const treeH = h * ((row === 0 ? 0.42 : 0.3) + (((i * 29 + v * 7) % 14) * 0.012));
          ctx.beginPath();
          ctx.moveTo(x - w * 0.1, h);
          ctx.lineTo(x + sway, h - treeH);
          ctx.lineTo(x + w * 0.1, h);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'waterfall': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      if (v === 2) drawStarsField(ctx, w, h, timeSec, accent, 30, 0.35, v);
      // Flanking rocky cliffs
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.2);
      ctx.lineTo(w * 0.36, h * 0.28);
      ctx.lineTo(w * 0.3, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, h * 0.18);
      ctx.lineTo(w * 0.64, h * 0.28);
      ctx.lineTo(w * 0.7, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Cascading luminous waterfall streams
      const fallGrad = ctx.createLinearGradient(0, h * 0.26, 0, h * 0.86);
      fallGrad.addColorStop(0, accent);
      fallGrad.addColorStop(0.5, '#FFFFFF');
      fallGrad.addColorStop(1, bottom);
      ctx.fillStyle = fallGrad;
      ctx.globalAlpha = 0.82;
      ctx.fillRect(w * 0.38, h * 0.27, w * 0.24, h * 0.56);

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, w * 0.006);
      for (let s = 0; s < 6; s++) {
        const sx = w * (0.4 + s * 0.038);
        const dropY = ((timeSec * 0.45 + s * 0.17) % 1) * h * 0.52;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(sx, h * 0.28 + dropY * 0.3);
        ctx.lineTo(sx, Math.min(h * 0.84, h * 0.42 + dropY));
        ctx.stroke();
      }
      // Misty plunge pool
      drawGlowOrb(ctx, w * 0.5, h * 0.86, w * 0.04, w * 0.38, '#FFFFFF', 0.5);
      ctx.globalAlpha = 1;
      break;
    }

    case 'desert': {
      fillSkyGradient(ctx, w, h, top, mid, accent);
      drawGlowOrb(ctx, w * (0.68 - v * 0.18), h * 0.3, w * 0.03, w * 0.42, accent, 0.45);
      for (let d = 0; d < 3; d++) {
        const y0 = h * (0.5 + d * 0.15);
        ctx.fillStyle = d === 0 ? bottom : d === 1 ? mid : sil;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(w * 0.33, y0 - h * 0.1, w * 0.66, y0 + h * 0.08, w, y0 - h * 0.04);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'sunset':
    case 'sunrise': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      const isRise = motif === 'sunrise';
      const sunY = h * (isRise ? 0.56 : 0.62);
      const sunX = w * (0.5 + (v - 1) * 0.12);
      drawGlowOrb(ctx, sunX, sunY, w * 0.05, w * 0.65, accent, 0.65);
      // Crisp solar disc
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(sunX, sunY, Math.min(w, h) * 0.12, 0, Math.PI * 2);
      ctx.fill();

      drawSoftClouds(ctx, w, h, timeSec, accent, 0.2, 5, v);
      // Horizon ridge
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.3, h * 0.66, w * 0.6, h * 0.73);
      ctx.quadraticCurveTo(w * 0.85, h * 0.76, w, h * 0.7);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'stars': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      // Milky-way diagonal nebula glow
      drawGlowOrb(ctx, w * 0.38, h * 0.38, w * 0.04, w * 0.58, accent, 0.22);
      drawGlowOrb(ctx, w * 0.65, h * 0.62, w * 0.04, w * 0.5, mid, 0.35);
      drawStarsField(ctx, w, h, timeSec, accent, 75, 0.9, v);
      // Shooting star arc
      if (v === 2 || Math.sin(timeSec) > 0.2) {
        const sx = w * (0.2 + ((timeSec * 0.15) % 0.6));
        const sy = h * 0.22;
        const grad = ctx.createLinearGradient(sx, sy, sx + w * 0.18, sy + h * 0.09);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.5, w * 0.004);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + w * 0.18, sy + h * 0.09);
        ctx.stroke();
      }
      break;
    }

    case 'moon': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 50, 0.75, v);
      const mx = w * (0.72 - v * 0.16);
      const my = h * 0.24;
      const mr = Math.min(w, h) * 0.11;
      drawGlowOrb(ctx, mx, my, mr * 0.4, mr * 3.2, accent, 0.34);

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      if (v === 0) {
        // Crescent cutout
        ctx.fillStyle = top;
        ctx.beginPath();
        ctx.arc(mx - mr * 0.34, my - mr * 0.14, mr * 0.88, 0, Math.PI * 2);
        ctx.fill();
      }
      drawSoftClouds(ctx, w, h, timeSec, accent, 0.09, 3, v);
      break;
    }

    case 'clouds': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.45, w * 0.03, w * 0.55, accent, 0.4);
      drawSoftClouds(ctx, w, h, timeSec, '#FFFFFF', 0.28, 7, v);
      drawSoftClouds(ctx, w, h, timeSec * 0.7, accent, 0.2, 5, v + 2);
      break;
    }

    case 'rain': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.82, w * 0.05, w * 0.6, accent, 0.18);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1, w * 0.0024);
      ctx.globalAlpha = 0.42;
      for (let i = 0; i < 65; i++) {
        const seed = (i * 197.3 + v * 23) % 1;
        const rx = ((i * 0.071 + timeSec * 0.06) % 1) * w;
        const ry = ((seed + timeSec * (0.45 + (i % 4) * 0.1)) % 1) * h;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - w * 0.012, ry + h * 0.05);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'lightning': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawSoftClouds(ctx, w, h, timeSec, sil, 0.55, 6, v);
      const boltX = w * (0.45 + (v - 1) * 0.16);
      drawGlowOrb(ctx, boltX, h * 0.35, w * 0.03, w * 0.45, accent, 0.35);
      // Branching lightning bolt
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
      ctx.lineWidth = Math.max(2, w * 0.008);
      ctx.beginPath();
      ctx.moveTo(boltX, h * 0.06);
      ctx.lineTo(boltX - w * 0.05, h * 0.28);
      ctx.lineTo(boltX + w * 0.03, h * 0.34);
      ctx.lineTo(boltX - w * 0.06, h * 0.58);
      ctx.lineTo(boltX + w * 0.02, h * 0.65);
      ctx.lineTo(boltX - w * 0.04, h * 0.84);
      ctx.stroke();
      ctx.shadowBlur = 0;
      break;
    }

    case 'snow': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      if (v === 1) {
        drawGlowOrb(ctx, w * 0.45, h * 0.28, w * 0.05, w * 0.65, accent, 0.28);
      }
      // Snow horizon
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.8);
      ctx.quadraticCurveTo(w * 0.5, h * 0.72, w, h * 0.82);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      // Drifting snowflakes
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 60; i++) {
        const fx = ((i * 0.083 + Math.sin(timeSec + i) * 0.02) % 1) * w;
        const fy = (((i * 0.137 + timeSec * (0.08 + (i % 3) * 0.03)) % 1)) * h;
        ctx.globalAlpha = 0.45 + (i % 4) * 0.14;
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.2, w * (0.002 + (i % 3) * 0.0018)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'mosque': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 32, 0.45, v);
      drawGlowOrb(ctx, w * 0.5, h * 0.68, w * 0.04, w * 0.48, accent, 0.32);
      ctx.fillStyle = sil;
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
      // Central dome
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.78, w * 0.17, Math.PI, 0);
      ctx.fill();
      // Side domes
      ctx.beginPath();
      ctx.arc(w * 0.28, h * 0.78, w * 0.09, Math.PI, 0);
      ctx.arc(w * 0.72, h * 0.78, w * 0.09, Math.PI, 0);
      ctx.fill();
      // Minarets
      [0.18, 0.82].forEach((rx) => {
        ctx.fillRect(w * rx - w * 0.022, h * 0.44, w * 0.044, h * 0.36);
        ctx.beginPath();
        ctx.moveTo(w * rx - w * 0.028, h * 0.44);
        ctx.lineTo(w * rx, h * 0.34);
        ctx.lineTo(w * rx + w * 0.028, h * 0.44);
        ctx.closePath();
        ctx.fill();
      });
      // Golden dome spire
      ctx.fillStyle = accent;
      ctx.fillRect(w * 0.496, h * 0.49, w * 0.008, h * 0.12);
      break;
    }

    case 'kaaba': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 36, 0.48, v);
      drawGlowOrb(ctx, w * 0.5, h * 0.55, w * 0.06, w * 0.52, accent, 0.36);
      // Mataf ground
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, h * 0.76, w, h * 0.24);
      // Kaaba cube silhouette
      const kw = Math.min(w, h) * 0.34;
      const kh = kw * 1.15;
      const kx = (w - kw) / 2;
      const ky = h * 0.78 - kh;
      ctx.fillStyle = sil;
      ctx.fillRect(kx, ky, kw, kh);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.strokeRect(kx, ky, kw, kh);
      // Golden Kiswah Hizam band
      ctx.fillStyle = accent;
      ctx.fillRect(kx, ky + kh * 0.22, kw, kh * 0.11);
      ctx.fillRect(kx + kw * 0.62, ky + kh * 0.48, kw * 0.18, kh * 0.34);
      break;
    }

    case 'quran-mushaf': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.54, w * 0.04, w * 0.52, accent, 0.38);
      // Open Mushaf golden pages
      const bw = Math.min(w, h) * 0.52;
      const bh = bw * 0.64;
      const cx = w / 2;
      const cy = h * 0.58;
      ctx.fillStyle = '#F7F0DC';
      ctx.beginPath();
      ctx.moveTo(cx, cy + bh * 0.35);
      ctx.quadraticCurveTo(cx - bw * 0.25, cy + bh * 0.22, cx - bw * 0.5, cy + bh * 0.35);
      ctx.lineTo(cx - bw * 0.45, cy - bh * 0.35);
      ctx.quadraticCurveTo(cx - bw * 0.22, cy - bh * 0.44, cx, cy - bh * 0.3);
      ctx.quadraticCurveTo(cx + bw * 0.22, cy - bh * 0.44, cx + bw * 0.45, cy - bh * 0.35);
      ctx.lineTo(cx + bw * 0.5, cy + bh * 0.35);
      ctx.quadraticCurveTo(cx + bw * 0.25, cy + bh * 0.22, cx, cy + bh * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.stroke();
      // Decorative text lines on pages
      ctx.strokeStyle = 'rgba(130, 96, 30, 0.45)';
      ctx.lineWidth = Math.max(1, w * 0.003);
      for (let l = -2; l <= 2; l++) {
        const ly = cy + l * (bh * 0.1);
        ctx.beginPath();
        ctx.moveTo(cx - bw * 0.38, ly);
        ctx.lineTo(cx - bw * 0.08, ly);
        ctx.moveTo(cx + bw * 0.08, ly);
        ctx.lineTo(cx + bw * 0.38, ly);
        ctx.stroke();
      }
      break;
    }

    case 'tasbih': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.5, w * 0.04, w * 0.5, accent, 0.28);
      const rad = Math.min(w, h) * 0.28;
      const cx = w * 0.5;
      const cy = h * 0.48;
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1, w * 0.003);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      // 22 luminous prayer beads
      const beads = 22;
      for (let i = 0; i < beads; i++) {
        const a = (i / beads) * Math.PI * 2 + timeSec * 0.08;
        const bx = cx + Math.cos(a) * rad;
        const by = cy + Math.sin(a) * rad;
        ctx.fillStyle = i === 0 ? '#FFFFFF' : accent;
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(3, rad * 0.095), 0, Math.PI * 2);
        ctx.fill();
      }
      // Tassel at bottom
      ctx.fillStyle = accent;
      ctx.fillRect(cx - w * 0.008, cy + rad, w * 0.016, h * 0.14);
      break;
    }

    case 'lantern': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 38, 0.7, v);
      const lx = w * 0.5;
      const ly = h * 0.44 + Math.sin(timeSec * 1.1) * h * 0.012;
      drawGlowOrb(ctx, lx, ly, w * 0.03, w * 0.45, accent, 0.52);
      // Hanging cord
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, ly - h * 0.14);
      ctx.stroke();
      // Fanous top dome & glass body
      const lw = Math.min(w, h) * 0.22;
      const lh = lw * 1.45;
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.moveTo(lx, ly - lh * 0.65);
      ctx.lineTo(lx + lw * 0.45, ly - lh * 0.3);
      ctx.lineTo(lx + lw * 0.34, ly + lh * 0.42);
      ctx.lineTo(lx - lw * 0.34, ly + lh * 0.42);
      ctx.lineTo(lx - lw * 0.45, ly - lh * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.stroke();
      // Inner warm lantern glass
      ctx.fillStyle = accent;
      ctx.fillRect(lx - lw * 0.2, ly - lh * 0.2, lw * 0.4, lh * 0.5);
      break;
    }

    case 'calligraphy': {
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, Math.max(w, h) * 0.85);
      grad.addColorStop(0, mid);
      grad.addColorStop(0.55, top);
      grad.addColorStop(1, sil);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(timeSec * 0.06);
      const side = Math.min(w, h) * 0.56;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.strokeRect(-side / 2, -side / 2, side, side);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-side / 2, -side / 2, side, side);
      ctx.beginPath();
      ctx.arc(0, 0, side * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'city-night': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 25, 0.42, v);
      drawGlowOrb(ctx, w * 0.5, h * 0.68, w * 0.05, w * 0.6, accent, 0.22);
      // Skyline buildings
      const buildings = 14;
      for (let i = 0; i < buildings; i++) {
        const bw = w / buildings;
        const bx = i * bw;
        const bh = h * (0.22 + (((i * 37 + v * 17) % 11) * 0.042));
        const by = h * 0.84 - bh;
        ctx.fillStyle = sil;
        ctx.fillRect(bx + 1, by, bw - 2, bh + h * 0.16);
        // Lit windows
        ctx.fillStyle = accent;
        for (let wy = by + 8; wy < h * 0.82; wy += Math.max(8, h * 0.045)) {
          for (let wx = bx + 4; wx < bx + bw - 5; wx += Math.max(6, bw * 0.28)) {
            if (((Math.round(wx + wy) + v) % 3) !== 0) {
              ctx.globalAlpha = 0.65;
              ctx.fillRect(wx, wy, Math.max(2.5, bw * 0.16), Math.max(2.5, h * 0.018));
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      // Water/street glow reflection band
      if (v === 3) {
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.18;
        ctx.fillRect(0, h * 0.84, w, h * 0.16);
        ctx.globalAlpha = 1;
      }
      break;
    }

    case 'old-street': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      // Flanking historic stone facades & archways
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.34, h * 0.15);
      ctx.lineTo(w * 0.38, h * 0.85);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w * 0.66, h * 0.15);
      ctx.lineTo(w * 0.62, h * 0.85);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Overhead archway
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.34, w * 0.18, Math.PI, 0);
      ctx.lineTo(w * 0.68, 0);
      ctx.lineTo(w * 0.32, 0);
      ctx.closePath();
      ctx.fill();

      // Warm hanging alley lanterns
      [0.36, 0.64].forEach((lxRatio, idx) => {
        const lx = w * lxRatio;
        const ly = h * (0.42 + idx * 0.08);
        drawGlowOrb(ctx, lx, ly, 4, w * 0.22, accent, 0.55);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(lx, ly, Math.max(3, w * 0.015), 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'city-lights': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      // Soft bokeh light orbs
      for (let i = 0; i < 22; i++) {
        const bx = (((i * 67.3 + v * 29) % 92) * 0.01 + 0.04) * w + Math.sin(timeSec * 0.5 + i) * w * 0.02;
        const by = (((i * 43.1 + v * 17) % 88) * 0.01 + 0.06) * h;
        const br = Math.min(w, h) * (0.035 + (i % 5) * 0.022);
        ctx.save();
        ctx.globalAlpha = 0.22 + (i % 4) * 0.08;
        ctx.fillStyle = i % 3 === 0 ? accent : i % 2 === 0 ? bottom : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'palace': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 24, 0.38, v);
      drawGlowOrb(ctx, w * 0.5, h * 0.64, w * 0.05, w * 0.55, accent, 0.34);
      // Grand symmetrical palace facade & horseshoe arches
      ctx.fillStyle = sil;
      ctx.fillRect(w * 0.1, h * 0.42, w * 0.8, h * 0.44);
      ctx.fillRect(w * 0.08, h * 0.32, w * 0.14, h * 0.54);
      ctx.fillRect(w * 0.78, h * 0.32, w * 0.14, h * 0.54);
      // Central grand dome
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, w * 0.14, Math.PI, 0);
      ctx.fill();
      // Glowing arched colonnade
      ctx.fillStyle = accent;
      for (let a = 0; a < 5; a++) {
        const ax = w * (0.26 + a * 0.12);
        ctx.beginPath();
        ctx.arc(ax, h * 0.66, w * 0.035, Math.PI, 0);
        ctx.lineTo(ax + w * 0.035, h * 0.84);
        ctx.lineTo(ax - w * 0.035, h * 0.84);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'luxury-gold':
    case 'luxury-emerald':
    case 'luxury-noir':
    case 'luxury-pearl': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * (0.3 + v * 0.18), h * 0.35, w * 0.05, w * 0.7, accent, 0.28);
      // Flowing silk ribbons
      for (let r = 0; r < 4; r++) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.14 + r * 0.05;
        ctx.lineWidth = Math.max(2, h * (0.04 - r * 0.006));
        ctx.beginPath();
        const yBase = h * (0.25 + r * 0.16);
        ctx.moveTo(-w * 0.05, yBase);
        ctx.bezierCurveTo(
          w * 0.32,
          yBase - h * 0.16 + Math.sin(timeSec * 0.6 + r) * h * 0.04,
          w * 0.68,
          yBase + h * 0.16 - Math.cos(timeSec * 0.6 + r) * h * 0.04,
          w * 1.05,
          yBase - h * 0.03,
        );
        ctx.stroke();
        ctx.restore();
      }
      // Subtle ambient shimmer particles
      for (let p = 0; p < 18; p++) {
        const px = (((p * 59 + v * 13) % 90) * 0.01 + 0.05) * w;
        const py = (((p * 71 + v * 23) % 85) * 0.01 + 0.08) * h;
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(timeSec + p));
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.2, w * 0.003), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'ship': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.65, h * 0.38, w * 0.03, w * 0.45, accent, 0.35);
      if (v === 3) drawStarsField(ctx, w, h, timeSec, accent, 36, 0.5, v);
      // Rolling ocean waves
      ctx.fillStyle = top;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);

      // Wooden sailing ship silhouette
      const rock = Math.sin(timeSec * 1.1) * 0.04;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.63);
      ctx.rotate(rock);
      const sw = Math.min(w, h) * 0.46;
      ctx.fillStyle = sil;
      // Hull
      ctx.beginPath();
      ctx.moveTo(-sw * 0.48, 0);
      ctx.lineTo(sw * 0.5, 0);
      ctx.lineTo(sw * 0.32, sw * 0.18);
      ctx.lineTo(-sw * 0.34, sw * 0.18);
      ctx.closePath();
      ctx.fill();
      // Mast
      ctx.fillRect(-sw * 0.02, -sw * 0.68, sw * 0.04, sw * 0.7);
      // Main billowing sail
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.moveTo(0, -sw * 0.64);
      ctx.quadraticCurveTo(sw * 0.32, -sw * 0.36, sw * 0.24, -sw * 0.06);
      ctx.lineTo(0, -sw * 0.1);
      ctx.closePath();
      ctx.fill();
      // Fore sail
      ctx.beginPath();
      ctx.moveTo(-sw * 0.04, -sw * 0.55);
      ctx.quadraticCurveTo(-sw * 0.28, -sw * 0.32, -sw * 0.22, -sw * 0.08);
      ctx.lineTo(-sw * 0.04, -sw * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;

      // Foreground cresting wave
      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.quadraticCurveTo(w * 0.35, h * 0.68, w * 0.7, h * 0.76);
      ctx.quadraticCurveTo(w * 0.88, h * 0.8, w, h * 0.73);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'tent': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawStarsField(ctx, w, h, timeSec, accent, 45, 0.58, v);
      // Desert dunes ground
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.quadraticCurveTo(w * 0.5, h * 0.67, w, h * 0.76);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Arabian Tent silhouette
      const tx = w * 0.42;
      const ty = h * 0.72;
      const tw = Math.min(w, h) * 0.42;
      ctx.fillStyle = sil;
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.55, ty + tw * 0.08);
      ctx.lineTo(tx - tw * 0.16, ty - tw * 0.38);
      ctx.lineTo(tx + tw * 0.22, ty - tw * 0.34);
      ctx.lineTo(tx + tw * 0.55, ty + tw * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.stroke();

      // Glowing campfire beside tent
      const fx = w * 0.74;
      const fy = h * 0.76;
      drawGlowOrb(ctx, fx, fy - h * 0.04, 4, w * 0.24, accent, 0.55);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.025, fy);
      ctx.quadraticCurveTo(fx, fy - h * (0.09 + Math.sin(timeSec * 5) * 0.015), fx + w * 0.025, fy);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'well': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.46, w * 0.03, w * 0.46, accent, 0.3);
      if (v === 2) drawStarsField(ctx, w, h, timeSec, accent, 32, 0.5, v);
      // Ground
      ctx.fillStyle = sil;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      // Stone well base & wooden frame
      const ww = Math.min(w, h) * 0.36;
      const wx = (w - ww) / 2;
      const wy = h * 0.58;
      ctx.fillStyle = mid;
      ctx.fillRect(wx, wy, ww, ww * 0.42);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.strokeRect(wx, wy, ww, ww * 0.42);
      // Wooden side posts & roof beam
      ctx.fillStyle = sil;
      ctx.fillRect(wx + ww * 0.08, wy - ww * 0.52, ww * 0.08, ww * 0.52);
      ctx.fillRect(wx + ww * 0.84, wy - ww * 0.52, ww * 0.08, ww * 0.52);
      ctx.beginPath();
      ctx.moveTo(wx - ww * 0.08, wy - ww * 0.48);
      ctx.lineTo(w * 0.5, wy - ww * 0.72);
      ctx.lineTo(wx + ww * 1.08, wy - ww * 0.48);
      ctx.closePath();
      ctx.fill();
      // Hanging rope
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, wy - ww * 0.48);
      ctx.lineTo(w * 0.5, wy + ww * 0.04);
      ctx.stroke();
      break;
    }

    case 'ancient-palace': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.55, w * 0.04, w * 0.52, accent, 0.36);
      // Citadel towers & stepped battlements
      ctx.fillStyle = sil;
      ctx.fillRect(w * 0.14, h * 0.42, w * 0.72, h * 0.58);
      ctx.fillRect(w * 0.1, h * 0.28, w * 0.18, h * 0.72);
      ctx.fillRect(w * 0.72, h * 0.28, w * 0.18, h * 0.72);
      // Arched citadel gateway
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.64, w * 0.1, Math.PI, 0);
      ctx.lineTo(w * 0.6, h * 0.86);
      ctx.lineTo(w * 0.4, h * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }

    case 'travel-road': {
      fillSkyGradient(ctx, w, h, top, mid, bottom);
      drawGlowOrb(ctx, w * 0.5, h * 0.54, w * 0.03, w * 0.5, accent, 0.48);
      // Horizon ground
      ctx.fillStyle = sil;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
      // Vanishing travel highway road
      ctx.fillStyle = '#1E2129';
      ctx.beginPath();
      ctx.moveTo(w * 0.47, h * 0.58);
      ctx.lineTo(w * 0.53, h * 0.58);
      ctx.lineTo(w * 0.88, h);
      ctx.lineTo(w * 0.12, h);
      ctx.closePath();
      ctx.fill();
      // Dashed golden road center line
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, w * 0.008);
      ctx.setLineDash([h * 0.04, h * 0.035]);
      ctx.lineDashOffset = -timeSec * 36;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.59);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
  }

  ctx.restore();
}
