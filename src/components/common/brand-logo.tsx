// The IT-velhot logo. Its "velhot" is light grey for dark backgrounds; on a light background
// the variant with dark grey text is shown (the theme's "dark" class picks the one).
import logoOnDark from '@/assets/itvelhot-logo.png';
import logoOnLight from '@/assets/itvelhot-logo-light.png';
import { cn } from '@/lib/utils';

export default function BrandLogo({ className }: { className?: string }) {
  const img = 'h-8 w-auto select-none';
  return (
    <span className={cn('inline-flex', className)}>
      <img src={logoOnLight} alt="IT-velhot" className={cn(img, 'dark:hidden', className)} draggable={false} />
      <img src={logoOnDark} alt="IT-velhot" className={cn(img, 'hidden dark:block', className)} draggable={false} />
    </span>
  );
}
