import { Layers } from "lucide-react";

// Marque : une vignette sarcelle et le nom. La vignette est décorative, le nom porte seul le sens.
export function Brand() {
  return (
    <span className="font-display flex items-center gap-2 text-lg font-semibold">
      <span
        aria-hidden="true"
        className="bg-lagoon text-paper flex size-7 items-center justify-center rounded-md"
      >
        <Layers size={16} />
      </span>
      devzone
    </span>
  );
}
