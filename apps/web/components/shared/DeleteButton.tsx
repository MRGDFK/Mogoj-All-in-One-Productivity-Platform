import { Trash2 } from "lucide-react";
import { Button } from "@/components/shared/Button";

/** Delete in a page header: present but quiet. The confirm dialog after it is the red one. */
export function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={onClick} className="text-muted-foreground hover:text-danger-text">
      <Trash2 />
    </Button>
  );
}
