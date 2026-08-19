import { motion } from 'framer-motion';

/**
 * Card displaying one of the six AI agents' analysis output.
 * @param {{
 *   title: string,
 *   role: string,
 *   icon: import('react').ComponentType<{ size?: number }>,
 *   content: string,
 *   delay?: number,
 * }} props
 */
export default function AgentStatus({ title, role, icon: Icon, content, delay = 0 }) {
  return (
    <motion.div
      className="glass-panel agent-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
    >
      <div className="agent-header">
        <div className="agent-icon">
          <Icon size={20} />
        </div>
        <div className="agent-title">
          <h3>{title}</h3>
          <span>{role}</span>
        </div>
      </div>
      <div className="agent-content">{content}</div>
    </motion.div>
  );
}
