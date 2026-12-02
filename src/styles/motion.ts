export const spring = { type: 'spring', stiffness: 400, damping: 30 } as const

export const softSpring = { type: 'spring', stiffness: 260, damping: 30 } as const

export const press = { scale: 0.97 }

export const quick = { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] } as const
