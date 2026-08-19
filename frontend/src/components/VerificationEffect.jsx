import { useEffect, useRef } from 'react';

/**
 * Canvas-based full-screen effect that plays once after each verification:
 * confetti for Real, red lightning for Fake, soft gold orbs for Unverified.
 * @param {{verdict: 'Real'|'Fake'|'Unverified'|string}} props
 */
export default function VerificationEffect({ verdict }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    /** @type {Array<object>} */
    let particles = [];

    const spawnForVerdict = (v) => {
      if (v === 'Real') {
        for (let i = 0; i < 120; i++) {
          particles.push({
            x: Math.random() * canvas.width,
            y: -20 - Math.random() * 100,
            vx: (Math.random() - 0.5) * 3,
            vy: Math.random() * 4 + 2,
            size: Math.random() * 8 + 4,
            color: `hsl(${120 + Math.random() * 40}, 90%, ${50 + Math.random() * 30}%)`,
            rotation: Math.random() * 360,
            rotSpeed: (Math.random() - 0.5) * 5,
            opacity: 1,
            shape: Math.random() > 0.5 ? 'rect' : 'circle',
          });
        }
      } else if (v === 'Fake') {
        for (let i = 0; i < 80; i++) {
          particles.push({
            x: Math.random() * canvas.width,
            y: -20,
            vx: (Math.random() - 0.5) * 2,
            vy: Math.random() * 8 + 5,
            size: Math.random() * 3 + 1,
            color: `hsl(${345 + Math.random() * 20}, 100%, ${50 + Math.random() * 20}%)`,
            opacity: 1,
            length: Math.random() * 20 + 10,
            shape: 'line',
          });
        }
      } else {
        for (let i = 0; i < 60; i++) {
          particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 1.5,
            vy: (Math.random() - 0.5) * 1.5,
            size: Math.random() * 6 + 2,
            color: `hsl(${45 + Math.random() * 20}, 100%, ${60 + Math.random() * 20}%)`,
            opacity: Math.random() * 0.6 + 0.3,
            pulse: Math.random() * Math.PI * 2,
            shape: 'circle',
          });
        }
      }
    };

    const drawParticle = (p) => {
      ctx.save();
      ctx.globalAlpha = p.opacity;
      if (p.shape === 'rect') {
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5);
      } else if (p.shape === 'line') {
        ctx.beginPath();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 2, p.y + p.length);
        ctx.stroke();
      } else {
        if (p.pulse !== undefined) p.pulse += 0.05;
        const drawSize = p.pulse !== undefined ? p.size + Math.sin(p.pulse) * 2 : p.size;
        ctx.beginPath();
        ctx.arc(p.x, p.y, drawSize, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.restore();
    };

    spawnForVerdict(verdict);

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        drawParticle(p);
        p.x += p.vx;
        p.y += p.vy;
        if (p.rotation !== undefined) p.rotation += p.rotSpeed;
        if (verdict !== 'Unverified') p.opacity -= 0.008;
      });
      particles = particles.filter((p) => p.opacity > 0 && p.y < canvas.height + 50);

      if (particles.length > 0) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    animate();

    // Auto-clear the slow unverified orbs after 3s.
    const timer = verdict === 'Unverified'
      ? setTimeout(() => particles.forEach((p) => (p.opacity = 0)), 3000)
      : undefined;

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (timer) clearTimeout(timer);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [verdict]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 9998,
      }}
      aria-hidden="true"
    />
  );
}
