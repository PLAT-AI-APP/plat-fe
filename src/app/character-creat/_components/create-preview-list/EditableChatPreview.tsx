import ResourceImage from "@/components/ResourceImage";
import { useAutoResizeTextarea } from "@/hooks/form/useAutoResizeTextarea";
import { useTextareaSubmitShortcuts } from "@/hooks/form/useTextareaSubmitShortcuts";
import PreviewEditControls from "./PreviewEditControls";
import { PreviewEditLabels } from "./types";

interface EditableChatPreviewProps {
  characterName: string;
  profileImage: string;
  profileAlt: string;
  value: string;
  labels: Pick<PreviewEditLabels, "cancelEdit" | "confirmEdit">;
  onChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

const EditableChatPreview = ({
  characterName,
  profileImage,
  profileAlt,
  value,
  labels,
  onChange,
  onCancel,
  onConfirm,
}: EditableChatPreviewProps) => {
  const { textareaRef } = useAutoResizeTextarea({ value });
  const { handleKeyDown, handleFocus } = useTextareaSubmitShortcuts({
    onSubmit: onConfirm,
    onCancel,
  });

  return (
    <div className="flex items-end gap-3">
      <ResourceImage
        src={profileImage}
        alt={profileAlt}
        width={36}
        height={36}
        unoptimized
        // 보기 모드(CharacterChat)의 프로필과 같은 36px 로 맞춘다. 40px 이면 수정 버튼을 누를 때 아바타가 커졌다 줄어든다.
        className="avatar-img size-9 self-start"
        style={{ width: 36, height: 36, minWidth: 36, maxWidth: 36 }}
      />
      <div className="body-5 flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="body-5 block text-font-1">{characterName}</span>
        <div className="flex items-center rounded-[0px_16px_16px_16px] bg-card p-2.5">
          <textarea
            ref={textareaRef}
            autoFocus
            rows={1}
            className="focus-ring-none body-5 min-h-11 w-full resize-none overflow-hidden rounded-xl border border-main bg-darker px-4 py-3 text-font-1 outline-none transition-colors focus:field-focus!"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
          />
        </div>
      </div>
      <PreviewEditControls
        cancelLabel={labels.cancelEdit}
        confirmLabel={labels.confirmEdit}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    </div>
  );
};

export default EditableChatPreview;
