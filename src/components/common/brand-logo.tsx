// The IT-velhot logo. Its "velhot" is light grey, so the logo is shown on the dark green brand
// background (bg-brand-dark).
import logo from '@/assets/itvelhot-logo.png';
import { cn } from '@/lib/utils';

export default function BrandLogo({ className }: { className?: string }) {
  return <img src={logo} alt="IT-velhot" className={cn('h-9 w-auto select-none', className)} draggable={false} />;
}
