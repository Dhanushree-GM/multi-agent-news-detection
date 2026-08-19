import { motion } from 'framer-motion';

const VERDICT_META = {
  Real: { icon: '✅', label: 'News is Verified True', sub: 'This claim checks out!' },
  Fake: { icon: '🚨', label: 'News is False', sub: 'Misinformation Detected!' },
  Unverified: { icon: '🤔', label: 'Could Not Be Verified', sub: 'Proceed with caution.' },
};

/**
 * Renders the final verdict card with verdict label, confidence, and summary.
 * @param {{
 *   verdict: 'Real'|'Fake'|'Unverified'|string,
 *   score: number,
 *   summary: string,
 * }} props
 */
export default function Verdict({ verdict, score, summary }) {
  const verdictClass =
    verdict === 'Real' ? 'verdict-real' : verdict === 'Fake' ? 'verdict-fake' : 'verdict-unverified';

  const scoreColor = score >= 80 ? '#00ff88' : score >= 60 ? '#fbbf24' : '#ff3366';
  const meta = VERDICT_META[verdict] || VERDICT_META.Unverified;

  const slideVariants = {
    initial:
      verdict === 'Real'
        ? { opacity: 0, y: 60 }
        : verdict === 'Fake'
          ? { opacity: 0, y: -60 }
          : { opacity: 0, scale: 0.8 },
    animate: { opacity: 1, y: 0, scale: 1 },
  };

  return (
    <motion.div
      className={`glass-panel verdict-card ${verdictClass}`}
      variants={slideVariants}
      initial="initial"
      animate="animate"
      transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
    >
      <div className="verdict-bg-glow" />
      <div className="verdict-content-wrapper">
        <motion.div
          className="verdict-emoji"
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.6 }}
        >
          {meta.icon}
        </motion.div>

        <div className="verdict-status">{meta.label}</div>
        <div className="verdict-sub">{meta.sub}</div>

        <div className="verdict-score" style={{ color: scoreColor }}>
          Confidence Score: {score}%
        </div>
        <div className="verdict-summary">{summary}</div>
      </div>
    </motion.div>
  );
}
