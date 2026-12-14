// The menu icons an admin can choose for an external service, by name (kept in the database).
import { BookOpen, Code, FlaskConical, Globe, Monitor, Network, Shield, Wrench, type LucideIcon } from 'lucide-react';

export const SERVICE_ICONS: { id: string; label: string; Icon: LucideIcon }[] = [
  { id: 'globe', label: 'Maapallo', Icon: Globe },
  { id: 'network', label: 'Verkko', Icon: Network },
  { id: 'shield', label: 'Kilpi', Icon: Shield },
  { id: 'code', label: 'Koodi', Icon: Code },
  { id: 'monitor', label: 'Näyttö', Icon: Monitor },
  { id: 'flask', label: 'Laboratorio', Icon: FlaskConical },
  { id: 'book', label: 'Kirja', Icon: BookOpen },
  { id: 'wrench', label: 'Työkalu', Icon: Wrench },
];

export function ServiceIcon({ icon, className = 'size-4' }: { icon: string; className?: string }) {
  const Icon = SERVICE_ICONS.find(i => i.id === icon)?.Icon ?? Globe;
  return <Icon className={className} aria-hidden />;
}
