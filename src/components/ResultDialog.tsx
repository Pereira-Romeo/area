import * as Dialog from "@radix-ui/react-dialog";

export default function ResultDialog({ body, onClose, }: { body: object | null; onClose: () => void; }) {
  return (
    <Dialog.Root open={body !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)" }} />
        <Dialog.Content
          style={{ position: "fixed", top: "30%", left: "30%", background: "white", padding: "1rem" }}
        >
          <Dialog.Title>Workflow saved</Dialog.Title>
          <Dialog.Description>This is what would be sent to the server.</Dialog.Description>
          <pre>{JSON.stringify(body, null, 2)}</pre>
          <Dialog.Close asChild>
            <button type="button">Close</button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}