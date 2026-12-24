/** Responsive image. Files produced by the backend (`name-1600.webp`) get AVIF/WebP srcset; anything else renders as plain <img>. */
export function Img({ src, alt, sizes = '(max-width:768px) 50vw, 25vw', className, priority }: { src?: string; alt: string; sizes?: string; className?: string; priority?: boolean }) {
  const s = src || '/placeholder.svg';
  const m = s.match(/^(.*)-(\d+)\.webp$/);
  const common = { alt, className, loading: priority ? ('eager' as const) : ('lazy' as const), decoding: 'async' as const };
  if (!m) return <img src={s} {...common} />;
  const set = (ext: string) => [480, 960, 1600].map((w) => `${m[1]}-${w}.${ext} ${w}w`).join(', ');
  return (
    <picture>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img src={`${m[1]}-960.webp`} {...common} />
    </picture>
  );
}
