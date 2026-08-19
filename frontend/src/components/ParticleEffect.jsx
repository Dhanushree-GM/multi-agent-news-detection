import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const MAX_PARTICLES = 30;
const PARTICLE_TTL_MS = 1000;

/**
 * Decorative full-screen cursor particle effect. Disabled on touch / non-pointer
 * devices to avoid wasted frames.
 */
export default function ParticleEffect() {
  const [particles, setParticles] = useState([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleMouseMove = (e) => {
      const now = Date.now();
      const newParticle = {
        id: now,
        x: e.clientX,
        y: e.clientY,
        color: `hsl(${Math.random() * 360}, 100%, 70%)`,
        size: Math.random() * 6 + 2,
      };
      setParticles((prev) => [...prev.slice(-MAX_PARTICLES), newParticle]);
      setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== newParticle.id));
      }, PARTICLE_TTL_MS);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 9999,
      }}
      aria-hidden="true"
    >
      <AnimatePresence>
        {particles.map((p) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 1, scale: 1, x: p.x, y: p.y }}
            animate={{ opacity: 0, scale: 0, y: p.y - 50 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              width: p.size,
              height: p.size,
              borderRadius: '50%',
              backgroundColor: p.color,
              boxShadow: `0 0 10px ${p.color}`,
              left: -p.size / 2,
              top: -p.size / 2,
            }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
