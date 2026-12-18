import {
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react'
import type { ConstellationEdgeData } from '../../lib/constellationGraph'

export function ConstellationEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  data,
  selected,
}: EdgeProps) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  const edgeData = data as ConstellationEdgeData | undefined
  const isHighlighted = Boolean(edgeData?.isHighlighted || selected)
  const isDimmed = Boolean(edgeData?.isDimmed && !isHighlighted)
  const isRelationship = edgeData?.kind === 'relationship'

  let stroke = '#94a3b8'
  let dashArray: string | undefined = '3 3'

  if (isRelationship && edgeData.relationship) {
    const v = edgeData.relationship.verification_status.toLowerCase()
    if (v === 'confirmed') {
      stroke = '#22d3ee'
      dashArray = undefined
    } else if (v === 'rejected') {
      stroke = '#fb7185'
      dashArray = '4 4'
    } else {
      stroke = '#a78bfa'
      dashArray = '8 4'
    }
  } else if (isHighlighted) {
    stroke = '#818cf8'
  }

  return (
    <>
      <g
        style={{
          opacity: isDimmed ? 0.25 : isHighlighted ? 1 : 0.72,
          transition: 'opacity 300ms ease',
        }}
      >
        {/* Outer glow stroke (ZIP 3 connection-line reference) */}
        {isHighlighted && (
          <path
            d={edgePath}
            fill="none"
            stroke={stroke}
            strokeWidth={6}
            strokeOpacity={0.32}
            filter="url(#constellation-glow)"
          />
        )}

        {/* Main Bezier connection path */}
        <path
          id={id}
          d={edgePath}
          fill="none"
          stroke={stroke}
          strokeWidth={isHighlighted ? 3 : isRelationship ? 2 : 1.25}
          strokeDasharray={dashArray}
        />

        {/* Animated energy particle when highlighted */}
        {isHighlighted && (
          <circle r={3.5} fill={stroke}>
            <animateMotion dur="2s" repeatCount="indefinite" path={edgePath} />
          </circle>
        )}
      </g>

      {isRelationship && label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
              opacity: isDimmed ? 0.3 : 1,
              transition: 'opacity 300ms ease',
            }}
            className="nodrag nopan cursor-pointer rounded border border-white/15 bg-black/85 px-2 py-0.5 font-mono text-[10px] tracking-wide backdrop-blur-md"
          >
            <span style={{ color: isHighlighted ? stroke : '#c7d2fe' }}>
              {String(label)}
            </span>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
