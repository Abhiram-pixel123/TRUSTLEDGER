import { motion, useReducedMotion } from 'framer-motion'

export function WorkflowStageIllustration({
  stageCode,
}: {
  stageCode: 'RETAIN' | 'RECALL' | 'REFLECT' | 'FEEDBACK'
}) {
  const reduceMotion = useReducedMotion()

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#07070d]">
      {/* Ambient multi-colour glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          background:
            stageCode === 'RETAIN'
              ? 'radial-gradient(circle at 30% 45%, rgba(99,102,241,0.32), transparent 60%), radial-gradient(circle at 80% 55%, rgba(168,85,247,0.28), transparent 60%)'
              : stageCode === 'RECALL'
                ? 'radial-gradient(circle at 25% 50%, rgba(34,211,238,0.3), transparent 60%), radial-gradient(circle at 80% 45%, rgba(139,92,246,0.32), transparent 60%)'
                : stageCode === 'REFLECT'
                  ? 'radial-gradient(circle at 50% 40%, rgba(168,85,247,0.35), transparent 62%), radial-gradient(circle at 75% 75%, rgba(236,72,153,0.25), transparent 55%)'
                  : 'radial-gradient(circle at 35% 50%, rgba(34,211,238,0.28), transparent 58%), radial-gradient(circle at 70% 50%, rgba(244,114,182,0.28), transparent 58%)',
        }}
      />

      <svg
        viewBox="0 0 240 120"
        className="relative z-10 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`wf-grad-${stageCode}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="50%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>

        {stageCode === 'RETAIN' && (
          <g>
            {/* Purple/Blue evidence ingestion stream */}
            <motion.g
              animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            >
              <rect
                x="20"
                y="30"
                width="54"
                height="60"
                rx="8"
                fill="rgba(30,27,75,0.75)"
                stroke="#818cf8"
                strokeWidth="1.4"
              />
              <path
                d="M 30 46 H 64 M 30 56 H 58 M 30 66 H 50"
                stroke="#c7d2fe"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="62" cy="76" r="5" fill="#22d3ee" opacity="0.9" />
            </motion.g>

            {/* Ingestion beam + moving data packets */}
            <path
              d="M 78 60 H 146"
              stroke="url(#wf-grad-RETAIN)"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            {!reduceMotion && (
              <>
                <circle r="3" fill="#22d3ee">
                  <animateMotion
                    dur="1.6s"
                    repeatCount="indefinite"
                    path="M 78 60 H 146"
                  />
                </circle>
                <circle r="2.5" fill="#c084fc">
                  <animateMotion
                    dur="1.6s"
                    begin="0.8s"
                    repeatCount="indefinite"
                    path="M 78 60 H 146"
                  />
                </circle>
              </>
            )}

            {/* Glowing PostgreSQL + Hindsight vault */}
            <ellipse
              cx="184"
              cy="36"
              rx="32"
              ry="10"
              fill="#1e1b4b"
              stroke="#a855f7"
              strokeWidth="1.5"
            />
            <path
              d="M 152 36 V 84 C 152 90, 216 90, 216 84 V 36"
              fill="rgba(17,17,34,0.85)"
              stroke="#818cf8"
              strokeWidth="1.5"
            />
            <path
              d="M 152 60 C 152 66, 216 66, 216 60"
              fill="none"
              stroke="#22d3ee"
              strokeOpacity="0.65"
            />
          </g>
        )}

        {stageCode === 'RECALL' && (
          <g>
            {/* Cyan/Violet historical memory retrieval */}
            <motion.circle
              cx="60"
              cy="60"
              r="24"
              fill="rgba(22,78,99,0.45)"
              stroke="#22d3ee"
              strokeWidth="1.6"
              animate={reduceMotion ? undefined : { scale: [1, 1.06, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '60px 60px' }}
            />
            <circle cx="60" cy="60" r="9" fill="#a855f7" />
            <circle cx="60" cy="60" r="4" fill="#22d3ee" />

            {[
              { y: 26, c: '#22d3ee', delay: '0s' },
              { y: 60, c: '#818cf8', delay: '0.4s' },
              { y: 94, c: '#e879f9', delay: '0.8s' },
            ].map((lane, idx) => {
              const p = `M 86 60 C 118 60, 124 ${lane.y}, 152 ${lane.y}`
              return (
                <g key={idx}>
                  <path
                    d={p}
                    fill="none"
                    stroke={lane.c}
                    strokeWidth="1.7"
                    strokeOpacity="0.75"
                  />
                  {!reduceMotion && (
                    <circle r="2.6" fill={lane.c}>
                      <animateMotion
                        dur="1.8s"
                        begin={lane.delay}
                        repeatCount="indefinite"
                        path={p}
                      />
                    </circle>
                  )}
                  <rect
                    x="154"
                    y={lane.y - 11}
                    width="64"
                    height="22"
                    rx="6"
                    fill="rgba(15,15,28,0.9)"
                    stroke={lane.c}
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M 164 ${lane.y} H 206`}
                    stroke={lane.c}
                    strokeOpacity="0.65"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </g>
              )
            })}
          </g>
        )}

        {stageCode === 'REFLECT' && (
          <g>
            {/* Vibrant AI synthesis prism & evidence connections */}
            <line
              x1="24"
              y1="44"
              x2="88"
              y2="58"
              stroke="#22d3ee"
              strokeWidth="2"
            />
            <line
              x1="24"
              y1="76"
              x2="88"
              y2="66"
              stroke="#818cf8"
              strokeWidth="2"
            />
            <polygon
              points="120,18 170,98 70,98"
              fill="rgba(30,27,75,0.72)"
              stroke="url(#wf-grad-REFLECT)"
              strokeWidth="1.8"
            />
            <motion.circle
              cx="120"
              cy="66"
              r="11"
              fill="#a855f7"
              opacity="0.85"
              animate={reduceMotion ? undefined : { scale: [1, 1.18, 1] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '120px 66px' }}
            />
            <circle cx="120" cy="66" r="4.5" fill="#22d3ee" />

            <line
              x1="154"
              y1="52"
              x2="216"
              y2="34"
              stroke="#22d3ee"
              strokeWidth="2"
            />
            <line
              x1="160"
              y1="66"
              x2="216"
              y2="66"
              stroke="#c084fc"
              strokeWidth="2"
            />
            <line
              x1="164"
              y1="80"
              x2="216"
              y2="94"
              stroke="#f472b6"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
          </g>
        )}

        {stageCode === 'FEEDBACK' && (
          <g>
            {/* Glowing analyst verification interface */}
            <rect
              x="34"
              y="20"
              width="172"
              height="80"
              rx="12"
              fill="rgba(14,14,26,0.9)"
              stroke="url(#wf-grad-FEEDBACK)"
              strokeWidth="1.5"
            />
            <motion.g
              animate={reduceMotion ? undefined : { scale: [1, 1.07, 1] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '84px 60px' }}
            >
              <circle
                cx="84"
                cy="60"
                r="20"
                fill="rgba(34,211,238,0.18)"
                stroke="#22d3ee"
                strokeWidth="1.8"
              />
              <path
                d="M 75 60 L 82 67 L 95 53"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </motion.g>

            <circle
              cx="156"
              cy="60"
              r="20"
              fill="rgba(244,114,182,0.16)"
              stroke="#f472b6"
              strokeWidth="1.6"
            />
            <path
              d="M 149 53 L 163 67 M 163 53 L 149 67"
              fill="none"
              stroke="#f472b6"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </div>
  )
}
