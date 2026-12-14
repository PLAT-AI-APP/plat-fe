import type { LoginRequiredDialogProps } from "@/type/dialog";
import Dialog from "./Dialog";
import DialogHero from "./DialogHero";

const LoginRequiredDialog = ({
  confirmText = "dialog.loginRequired.confirm",
  description,
  label,
  onClose,
  onConfirm,
}: LoginRequiredDialogProps) => {
  const handleConfirm = () => {
    onClose();
    onConfirm();
  };

  return (
    <Dialog
      onClose={onClose}
      hero={<DialogHero variant="wave" />}
      label={label}
      description={description}
      // 모바일에서는 창이 화면을 다 덮는다. 취소가 없으면 로그인 창을 거쳐야만 벗어날 수 있다.
      cancelFn={onClose}
      confirmText={confirmText}
      confirmFn={handleConfirm}
    />
  );
};

export default LoginRequiredDialog;
