declare module "canvas-confetti" {
  type Options = {
    particleCount?: number
    angle?: number
    spread?: number
    origin?: { x?: number; y?: number }
    colors?: string[]
    startVelocity?: number
    gravity?: number
    ticks?: number
    scalar?: number
    disableForReducedMotion?: boolean
    zIndex?: number
    [key: string]: unknown
  }
  export default function confetti(options?: Options): Promise<null> | null
}
