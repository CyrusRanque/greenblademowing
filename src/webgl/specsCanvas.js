// Interactive 3D Rotating Architectural Potted Garden Plant Wireframe
export function initSpecsCanvas(canvas) {
  if (!canvas) return () => {}
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let angle = 0
  const targetSpeed = 0.007
  let hoverBoost = 0
  let rafId = 0

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.floor(canvas.clientWidth * dpr)
    const h = Math.floor(canvas.clientHeight * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }

  const onEnter = () => {
    hoverBoost = 0.018
  }
  const onLeave = () => {
    hoverBoost = 0
  }

  const parent = canvas.parentElement
  parent?.addEventListener('pointerenter', onEnter)
  parent?.addEventListener('pointerleave', onLeave)
  window.addEventListener('resize', resize, { passive: true })
  resize()

  const draw = () => {
    resize()
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light'
    const strokeMain = isDark
      ? 'rgba(255, 255, 255, 0.5)'
      : 'rgba(20, 61, 37, 0.5)'
    const strokeSoft = isDark
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(20, 61, 37, 0.2)'
    const strokeYellow = isDark
      ? 'rgba(242, 193, 46, 0.92)'
      : 'rgba(204, 150, 12, 0.95)'
    const leafFill = isDark
      ? 'rgba(255, 255, 255, 0.06)'
      : 'rgba(20, 61, 37, 0.05)'

    const scale = Math.min(w * 0.36, h * 0.62)
    const cx = w * 0.7
    const potBotY = h * 0.78
    const potTopY = potBotY - scale * 0.32
    const potTopR = scale * 0.34
    const potBotR = scale * 0.23

    if (!prefersReduced) {
      angle += targetSpeed + hoverBoost
    }

    ctx.lineWidth = Math.max(1.2, w / 420)

    // 1. Wide Garden Planter Pot (3 horizontal rings + rotating ribs)
    const potRings = [
      { y: potBotY, r: potBotR, col: strokeMain },
      { y: potTopY + scale * 0.05, r: potTopR * 0.96, col: strokeSoft },
      { y: potTopY, r: potTopR * 1.04, col: strokeYellow },
    ]

    for (const ring of potRings) {
      ctx.beginPath()
      ctx.strokeStyle = ring.col
      ctx.ellipse(cx, ring.y, ring.r, ring.r * 0.24, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    const ribs = 10
    for (let i = 0; i < ribs; i++) {
      const theta = angle + (i * Math.PI * 2) / ribs
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      ctx.beginPath()
      ctx.strokeStyle = strokeSoft
      ctx.moveTo(cx + cosT * potBotR, potBotY + sinT * potBotR * 0.24)
      ctx.lineTo(cx + cosT * potTopR, potTopY + sinT * potTopR * 0.24)
      ctx.stroke()
    }

    // 2. Arching 3D Botanical Leaves (sorted back-to-front)
    const numLeaves = 9
    const leaves = []
    for (let k = 0; k < numLeaves; k++) {
      const theta = angle + (k * Math.PI * 2) / numLeaves
      leaves.push({
        k,
        theta,
        cosT: Math.cos(theta),
        sinT: Math.sin(theta),
        isInner: k % 2 === 0,
      })
    }
    leaves.sort((a, b) => a.sinT - b.sinT)

    const steps = 14
    for (const leaf of leaves) {
      const { cosT, sinT, isInner } = leaf
      const maxReach = scale * (isInner ? 0.5 : 0.72)
      const maxHeight = scale * (isInner ? 0.82 : 0.56)
      const maxHalfW = scale * (isInner ? 0.085 : 0.1)

      const leftPts = []
      const rightPts = []
      const veinPts = []

      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const rad = scale * 0.04 + maxReach * Math.pow(t, 0.88)
        const py = potTopY + scale * 0.03 - maxHeight * Math.sin(t * Math.PI * 0.74)
        const halfW = maxHalfW * Math.sin(t * Math.PI)

        const vx = cx + cosT * rad
        const vy = py + sinT * rad * 0.26
        veinPts.push({ x: vx, y: vy })

        const ox = -sinT * halfW
        const oy = cosT * halfW * 0.26
        leftPts.push({ x: vx - ox, y: vy - oy })
        rightPts.push({ x: vx + ox, y: vy + oy })
      }

      // Leaf silhouette fill & outline
      ctx.beginPath()
      ctx.moveTo(leftPts[0].x, leftPts[0].y)
      for (let s = 1; s <= steps; s++) ctx.lineTo(leftPts[s].x, leftPts[s].y)
      for (let s = steps - 1; s >= 0; s--) ctx.lineTo(rightPts[s].x, rightPts[s].y)
      ctx.closePath()
      ctx.fillStyle = leafFill
      ctx.fill()
      ctx.strokeStyle = strokeMain
      ctx.stroke()

      // Golden Yellow central leaf vein
      ctx.beginPath()
      ctx.strokeStyle = strokeYellow
      ctx.moveTo(veinPts[0].x, veinPts[0].y)
      for (let s = 1; s <= steps; s++) ctx.lineTo(veinPts[s].x, veinPts[s].y)
      ctx.stroke()
    }

    if (!prefersReduced) {
      rafId = requestAnimationFrame(draw)
    }
  }

  rafId = requestAnimationFrame(draw)

  return () => {
    cancelAnimationFrame(rafId)
    parent?.removeEventListener('pointerenter', onEnter)
    parent?.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('resize', resize)
  }
}