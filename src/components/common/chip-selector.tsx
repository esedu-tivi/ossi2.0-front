import React from 'react';
import { Plus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface ChipSelectorProps {
  label: string;
  items: { id: string; name: string; description?: string }[];
  onAdd: () => void;
  /** Given, each chip has a button that removes it. */
  onRemove?: (id: string) => void;
  currentField: string;
}

const ChipSelector: React.FC<ChipSelectorProps> = ({
  label,
  items,
  onAdd,
  onRemove,
  currentField,
}) => {
  return (
    <div className="w-full">
      <Label className="mb-3 block">{label}</Label>
      <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
        {items.map((item) => {
          const text = currentField === 'competenceRequirements' ? item.description : item.name;
          return (
            <Badge key={item.id} variant="secondary" className={onRemove ? 'gap-1 pr-1' : undefined}>
              {text}
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={`Poista ${text ?? ''}`}
                  title="Poista"
                  className="rounded-full p-0.5 hover:bg-foreground/10 focus-visible:outline-2"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={onAdd}
          aria-label={`Lisää: ${label}`}
          title={`Lisää: ${label}`}
          className="rounded-full"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default ChipSelector;
