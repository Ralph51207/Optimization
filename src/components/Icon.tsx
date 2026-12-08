const PATHS: Record<string, string> = {
  play: 'M7 4.5v15l12-7.5z',
  pause: 'M7 4h3.5v16H7zM13.5 4H17v16h-3.5z',
  first: 'M6 5h2v14H6zM19 5v14L9 12z',
  last: 'M16 5h2v14h-2zM5 5v14l10-7z',
  back: 'M18 5v14L8 12z',
  fwd: 'M6 5v14l10-7z',
  copy: 'M8 8h11v12H8zM5 4h11v2H7v10H5z',
  check: 'M4.5 12.5l5 5L20 7l-1.6-1.6-8.9 8.9-3.4-3.4z',
  alert: 'M12 3 2 21h20L12 3zm-1 7h2v6h-2zm0 7.5h2v2h-2z',
  x: 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4z',
  info: 'M11 7h2v2h-2zm0 4h2v6h-2zM12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z',
  download: 'M11 3h2v9.2l3.3-3.3 1.4 1.4-5.7 5.7-5.7-5.7 1.4-1.4 3.3 3.3zM4 18h16v2H4z',
  flag: 'M5 3h2v18H5zM8 4h11l-2.5 4L19 12H8z',
  swap: 'M7 7h11l-3-3 1.4-1.4L21.8 8l-5.4 5.4L15 12l3-3H7zm10 10H6l3 3-1.4 1.4L2.2 16l5.4-5.4L9 12l-3 3h11z',
  wand: 'M3 19.6 15.6 7 17 8.4 4.4 21zM17 2l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5L13.5 5.5l2.5-1zM20 11l.7 1.3L22 13l-1.3.7L20 15l-.7-1.3L18 13l1.3-.7z',
  star: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
  chevron: 'M8.6 5.4 10 4l8 8-8 8-1.4-1.4 6.6-6.6z',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2 0h6V7a3 3 0 0 0-6 0z',
  target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  menu: 'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z',
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 16, className }: { name: IconName | string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d={PATHS[name] ?? ''} fillRule="evenodd" />
    </svg>
  );
}
