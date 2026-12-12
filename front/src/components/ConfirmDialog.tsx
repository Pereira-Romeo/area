import * as Dialog from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";

type Props = {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({ title, description, confirmLabel, onConfirm, onCancel }: Props) {
  const { t } = useTranslation();

  return (
    <Dialog.Root open={true} onOpenChange={onCancel}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <div className="row actions">
            <button className="btn btn-primary" onClick={onConfirm}>
              {confirmLabel}
            </button>
            <Dialog.Close className="btn">{t("common.cancel")}</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
