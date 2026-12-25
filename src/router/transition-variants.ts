import type { Transition, Variants } from 'framer-motion'

export type RouteTransitionDirection = 'forward' | 'back' | 'none'

export const routeTransitionEase = [0.32, 0.72, 0, 1] as const

export const routeTransitionTiming: Transition = {
  duration: 0.36,
  ease: routeTransitionEase,
}

export function createAuthRoutePushVariants(reduceMotion: boolean): Variants {
  if (reduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, x: 0, pointerEvents: 'auto' },
      exit: { opacity: 0, pointerEvents: 'none' },
    }
  }

  return {
    initial: (direction: RouteTransitionDirection) => ({
      x: direction === 'back' ? '-18%' : direction === 'forward' ? '18%' : 0,
      opacity: direction === 'none' ? 0 : 0.92,
    }),
    animate: {
      x: 0,
      opacity: 1,
      pointerEvents: 'auto',
    },
    exit: (direction: RouteTransitionDirection) => ({
      x: direction === 'back' ? '10%' : direction === 'forward' ? '-10%' : 0,
      opacity: direction === 'none' ? 0 : 0.88,
      // Exiting auth panes are full-viewport; without this, popLayout keeps them
      // pointer-active and they eat clicks/typing on the incoming login form.
      pointerEvents: 'none',
    }),
  }
}
