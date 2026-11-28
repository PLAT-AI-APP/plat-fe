import ResourceImage from "@/components/ResourceImage";
import React from "react";
import { useTranslations } from "next-intl";
import FollowButton from "@/components/motion/FollowButton";
import { cn } from "@/lib/utils";

interface FollowUserItemProps {
  user: {
    userId: string;
    profileImage: string | null;
    nickname: string;
  };
  isFollowing: boolean;
  isPending?: boolean;
  onToggleFollow: (userId: string, isFollowing: boolean) => void;
  onNavigateToProfile: (userId: string) => void;
}

const FollowUserItem = ({
  user,
  isFollowing,
  isPending = false,
  onToggleFollow,
  onNavigateToProfile,
}: FollowUserItemProps) => {
  const t = useTranslations("modalUi.follow");
  const commonT = useTranslations("modalUi.common");

  return (
    <li className="flex w-full items-center gap-3 rounded-2xl bg-dark p-3 transition-colors hover:bg-btn-hover">
      <button
        type="button"
        onClick={() => onNavigateToProfile(user.userId)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <ResourceImage
          src={user.profileImage || "/p1.png"}
          alt={t("profileImageAlt", { nickname: user.nickname })}
          width={45}
          height={45}
          className="avatar-img size-[45px] shrink-0"
        />

        <span className="title-5 min-w-0 flex-1 truncate text-font-1">
          {user.nickname}
        </span>
      </button>

      <FollowButton
        small
        isFollowing={isFollowing}
        label={isFollowing ? commonT("following") : commonT("follow")}
        onClick={() => onToggleFollow(user.userId, isFollowing)}
        // 글자는 낙관적으로 이미 바뀌었으니 흐리게 하지 않고, 응답 전 연타만 막는다.
        disabled={isPending}
        aria-busy={isPending || undefined}
        className={cn(
          "title-6 min-w-[96px] shrink-0 whitespace-nowrap rounded-full px-4 py-1 text-left",
          isFollowing ? "bg-main" : "bg-font-1 text-dark",
        )}
      />
    </li>
  );
};

export default FollowUserItem;
