const P: Record<string, string> = {
  speak: 'M12 14.500a3 3 0 0 0 3-3V6.500a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zM6 11.500a6 6 0 0 0 12 0M12 17.500V21M9 21h6',
  hand: 'M7 20v-5l-2.500-4 1.500-1 2.500 2.500V5.500h2V11V4h2v7V5h2v6.500V7h2v8l-1.500 5z', wheel: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM4 11l6 .5M20 11l-6 .5M12 14v6',
  camera: 'M4 8h3l1.5-2.5h7L17 8h3v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  arrow: 'M4 12h16M14 6l6 6-6 6', cube: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9', chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', signal: 'M12 13.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM8.500 15.500a5 5 0 0 1 0-7M15.500 8.500a5 5 0 0 1 0 7M5.500 18a8.800 8.800 0 0 1 0-12M18.500 6a8.800 8.800 0 0 1 0 12', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14', layers: 'M12 4l9 4.500-9 4.500-9-4.500zM3 12l9 4.500 9-4.500M3 15.500L12 20l9-4.500', loop: 'M17 4l3 3-3 3M20 7H8a4 4 0 0 0-4 4v1M7 20l-3-3 3-3M4 17h12a4 4 0 0 0 4-4v-1', route: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h7', branch: 'M6 4v6l6 4v6M18 4v6l-6 4', idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.7.6 1 1.300 1 2.100h5c0-.8.3-1.500 1-2.100A6 6 0 0 0 12 3z',
  play: 'M7 4.5v15l12-7.5z', stop: 'M6 6h12v12H6z', pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', step: 'M6 5v14l9-7zM17 5v14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', copy: 'M9 9h10v10H9zM5 15V5h10', trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.500 9.7l5.900-.8z', check: 'M5 12.500l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6L6 18', lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z',
  board: 'M5 5h14v15H5zM9 5V3h6v2M9 11h6M9 15h4', wrench: 'M14 6a4 4 0 0 0-5 5l-5.500 5.500 3 3L12 14a4 4 0 0 0 5-5l-2.500 2.500-3-3z', share: 'M12 15V4M8 8l4-4 4 4M6 12v8h12v-8', eye: 'M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  home: 'M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z', bug: 'M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM8 12H4M20 12h-4M8.500 7.500L5.500 5M15.500 7.500l3-2.500M8.500 16L5.500 19M15.500 16l3 3', trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.500 5M17 6h3c0 3-1 4.500-3.500 5M12 14v4M8.500 20h7', folder: 'M4 6h6l2 2.500h8V19H4z',
  flame: 'M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.500 1.500 2 2 2 .5-3-.5-5 1-8z', hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.7.6 1 1.300 1 2.100h5c0-.8.3-1.500 1-2.100A6 6 0 0 0 12 3z', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 11a3 3 0 0 0 0-6M17 14c2.500.5 4 2.500 4 6', target: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', book: 'M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z', clock: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 8v4.500l3 2', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', plus: 'M12 5v14M5 12h14', speaker: 'M4 10v4h4l5 4V6L8 10zM16 9c1.500 1.500 1.500 4.500 0 6', flag: 'M6 21V4h12l-3 4 3 4H6', shield: 'M12 3l7 3v6c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z', ghost: 'M6 20V11a6 6 0 0 1 12 0v9l-3-2-3 2-3-2z', edit: 'M5 19l1-4L16 5l3 3L9 18z', chart: 'M5 4v16h15M9 16v-4M13 16V8M17 16v-6',
}
export const iconPath = (id: string) => P[id]
export function Icon({ id, size = 20, fill }: { id: keyof typeof P | string; size?: number; fill?: boolean }) {
  const solid = fill ?? ['play', 'stop', 'pause'].includes(id)
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={solid ? 0.5 : 1.7} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
      <path d={P[id]} />
    </svg>
  )
}
