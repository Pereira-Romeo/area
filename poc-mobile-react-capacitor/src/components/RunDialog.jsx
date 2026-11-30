import { useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";

export default function RunDialog({ run, onClose }) {
  const opener = useRef(null);

  return (
    <Dialog.Root open={run !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)" }} />
        <Dialog.Content
          onOpenAutoFocus={() => {opener.current = document.activeElement;}}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            opener.current?.focus();
          }}
          style={
            { position: "fixed",
              top: "20%",
              left: "1rem",
              right: "1rem",
              background: "white",
              padding: "1rem" }
            }
          >
          <Dialog.Title>Last run</Dialog.Title>
          <Dialog.Description>
            {run?.date}: {run?.status}
          </Dialog.Description>
          <ol>
            {run?.nodes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
          <Dialog.Close asChild>
            <button type="button">Close</button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
