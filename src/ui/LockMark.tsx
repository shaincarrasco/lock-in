import { motion } from 'motion/react'

const TICKS = Array.from({ length: 36 }, (_, i) => i * 10)

/** The logo: a padlock whose body is the dial you turn all over the app. It snaps shut when `closed`. */
export function LockMark({ closed = true, className }: { closed?: boolean; className?: string }) {
  return (
    <svg viewBox="96 40 320 432" aria-hidden overflow="visible" className={className}>
      <motion.path
        d="M172 300V166a84 84 0 0 1 168 0V300"
        fill="none"
        stroke="var(--ink)"
        strokeWidth={44}
        initial={{ y: -46 }}
        animate={{ y: closed ? 0 : -46 }}
        transition={{ type: 'spring', stiffness: 520, damping: 26, delay: 0.55 }}
      />
      <circle cx={256} cy={312} r={158} fill="var(--bg)" />
      <motion.g
        style={{ transformOrigin: '256px 312px', transformBox: 'view-box' }}
        initial={{ rotate: -120 }}
        animate={{ rotate: 0 }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {TICKS.map((a) => (
          <path key={a} d="M256 173v22" transform={`rotate(${a} 256 312)`} stroke="var(--ink)" strokeWidth={10} strokeLinecap="round" />
        ))}
      </motion.g>
      <circle cx={256} cy={312} r={92} fill="var(--rope)" />
      <rect x={239} y={270} width={34} height={84} rx={4} fill="var(--tape)" transform="rotate(-4 256 312)" />
    </svg>
  )
}
