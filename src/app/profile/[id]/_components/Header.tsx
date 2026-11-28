"use client";

// 공유하기·차단 기능은 후순위로 미뤄 화면에서 뺐다. 다시 켤 때 아래 [공유·차단] 주석을 되살린다.
// import { AnimatePresence } from "framer-motion";
import CreatorTierBadge from "@/components/creator/CreatorTierBadge";
import FollowButton, { useFollowPulse } from "@/components/motion/FollowButton";
import RollText from "@/components/motion/RollText";
import { EASE_OUT } from "@/constants/motion";
import { m } from "framer-motion";
import { useState } from "react";
import ResourceImage from "@/components/ResourceImage";
// import { useRef } from "react";
import { useTranslations } from "next-intl";
import { useFollowCountQuery } from "@/api/follow/getFollowCount";
import { useIsFollowingQuery } from "@/api/follow/getIsFollowing";
import type { UserProfile } from "@/api/user/getUserProfile";
import { useFadeInAfterLoading } from "@/hooks/common/useFadeInAfterLoading";
import { useFollowToggle } from "@/hooks/follow/useFollowToggle";
// import useToggle from "@/hooks/common/useToggle";
// import ProfileActionPopover from "@/components/popover/ProfileActionPopover";
// import { Dots } from "@/icons";
import { cn, formatWithCommas } from "@/lib/utils";
// import { useDialogStore } from "@/store/useDialogStore";
import { useModalStore } from "@/store/useModalStore";
import { usePreloadModalsWhenIdle } from "@/hooks/common/usePreloadModalsWhenIdle";
import { useUserStore } from "@/store/useUserStore";
import { resolveApiImageUrl } from "@/lib/file";

interface HeaderProps {
  userId: string;
  /** 아직 불러오는 중이면 undefined. 실패는 이 컴포넌트를 그리기 전에 부모가 처리한다. */
  profile?: UserProfile;
}

interface StatItemProps {
  label: string;
  /**
   * 아직 모르는 값(불러오는 중이거나 실패)은 undefined 를 넘긴다.
   * 0 으로 바꿔 놓으면 "팔로워가 0명" 이라는 사실과 구별되지 않는다.
   */
  value: number | string | undefined;
  onClick?: () => void;
}

/** 값을 모를 때 자리를 지키는 표시. 0 이라고 단언하지 않는다. */
const UNKNOWN_STAT = "—";

const StatItem = ({ label, value, onClick }: StatItemProps) => {
  // 굴러가는 방향을 정하려고 직전 값을 기억한다(렌더 중 갱신 — 값이 바뀔 때만)
  const [previousValue, setPreviousValue] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  if (shownValue !== value) {
    setPreviousValue(shownValue);
    setShownValue(value);
  }
  const content = (
    <>
      <span className="body-3 text-font-2">{label}</span>
      <span className="title-3 text-font-1">
        {value === undefined ? (
          UNKNOWN_STAT
        ) : (
          // 팔로우로 수가 바뀌면 자리마다 굴러 바뀐다
          <RollText
            value={formatWithCommas(value)}
            up={value >= (previousValue ?? value)}
            perChar
          />
        )}
      </span>
    </>
  );

  if (!onClick) {
    return (
      <div className="flex items-center gap-2 text-font-2 hover:text-font-1">
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 text-font-2 hover:text-font-1"
    >
      {content}
    </button>
  );
};

const StatDivider = () => (
  <span className="title-3 text-font-disabled" aria-hidden="true">
    ·
  </span>
);

const Header = ({ userId, profile }: HeaderProps) => {
  const t = useTranslations();
  const { data: followCount } = useFollowCountQuery(userId);
  // 기본값 0 을 주지 않는다. 못 불러온 것과 0 명인 것은 다른 사실이다.
  const { followerCount, followingCount } = followCount ?? {};
  const openModal = useModalStore((state) => state.openModal);
  const user = useUserStore((state) => state.user);
  // [공유·차단] 후순위로 보류
  // const openDialog = useDialogStore((state) => state.openDialog);
  // const closeDialog = useDialogStore((state) => state.closeDialog);
  // const {
  //   isOpen: isActionPopoverOpen,
  //   toggle: toggleActionPopover,
  //   close: closeActionPopover,
  // } = useToggle();
  // const actionTriggerRef = useRef<HTMLButtonElement>(null);

  const isOwnProfile = user?.id === userId;
  // 로그인한 내 정보(user)가 아니라 이 페이지 유저의 프로필을 그린다. 남의 프로필에서 내 닉네임이 뜨던 문제.
  const isProfileLoading = !profile;
  const fadeInClassName = useFadeInAfterLoading(isProfileLoading);
  const nickname = profile?.nickname || t("profile.defaultName");
  const bio = profile?.bio ?? "";
  // 공개 프로필은 검수 중인 사진을 본인에게도 숨긴다. 내 프로필은 방금 바꾼 사진이 바로 보이게
  // 내 정보(/users/me)의 사진을 쓴다. 다른 사람에게는 승인 전까지 기본 이미지다.
  const profileImageUrl = isOwnProfile
    ? resolveApiImageUrl(user?.profileImage)
    : profile?.profileImageUrl;
  const chatCount = 0;

  // 서버가 알려 준 실제 팔로우 여부. 비로그인이면 묻지 않으므로 "팔로우 안 함"으로 본다.
  const { isFollowing: serverIsFollowing, isLoading: isFollowStatusLoading } =
    useIsFollowingQuery(userId);

  const {
    isFollowing,
    isPending: isFollowPending,
    toggle: handleFollowToggle,
  } = useFollowToggle({
    userId,
    isFollowing: serverIsFollowing ?? false,
  });

  const followPulse = useFollowPulse(isFollowing);

  // 내 프로필에서 여는 모달(팔로우 목록·프로필 수정)을 미리 받아 둔다.
  usePreloadModalsWhenIdle(["FOLLOW", "PROFILE_EDIT"], isOwnProfile);

  const openFollowModal = (tab: "followers" | "following") => {
    // 팔로워/팔로잉 목록은 본인만 볼 수 있으므로 타인 프로필에서는 모달을 열지 않습니다.
    if (!isOwnProfile) {
      return;
    }

    openModal("FOLLOW", {
      activeTab: tab,
      userId,
      nickname,
      isOwnProfile,
    });
  };

  const handleProfileEdit = () => {
    openModal("PROFILE_EDIT");
  };

  // [공유·차단] 후순위로 보류
  // const handleShareProfile = () => {
  //   if (typeof window === "undefined") {
  //     return;
  //   }
  //
  //   // 공유 API가 아직 없어서 현재 프로필 주소를 복사하는 최소 동작으로 유지합니다.
  //   void navigator.clipboard?.writeText(window.location.href);
  // };
  //
  // const handleBlockConfirm = () => {
  //   closeDialog();
  // };

  return (
    <header
      id="profile-header"
      className="flex w-full max-w-(--content-max-width) flex-col gap-5"
    >
      <section id="profile-info-summary" className="flex w-full flex-col gap-3">
        <div className="flex w-full items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {isProfileLoading ? (
              <div className="skeleton size-[68px] shrink-0 rounded-full" />
            ) : (
              <span className="relative shrink-0">
                {/* 팔로우하면 프로필 사진 둘레로 링이 두 번 퍼진다 */}
                {isFollowing && followPulse > 0 && (
                  <span
                    key={followPulse}
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                  >
                    {[0, 0.14].map((delay) => (
                      <m.span
                        key={delay}
                        className="absolute inset-0 rounded-full border-2 border-brand"
                        initial={{ scale: 1, opacity: 0.9 }}
                        animate={{ scale: 1.6, opacity: 0 }}
                        transition={{ delay, duration: 0.7, ease: EASE_OUT }}
                      />
                    ))}
                  </span>
                )}
                <ResourceImage
                  src={profileImageUrl || "/p1.png"}
                  alt={t("profilePopover.profileImageAlt")}
                  width={68}
                  height={68}
                  // 백엔드 이미지 호스트가 remotePatterns 에 없으면 next/image 가 렌더 단계에서 던진다.
                  unoptimized
                  className={cn(
                    "size-[68px] shrink-0 rounded-full bg-card-hover object-cover",
                    fadeInClassName,
                  )}
                />
              </span>
            )}

            <div className="flex min-w-0 items-center gap-1">
              {isProfileLoading ? (
                // title-1 한 줄 높이(20px × 1.35)에 맞춰 이름이 들어올 때 줄이 튀지 않게 한다.
                <div className="skeleton h-[27px] w-32 rounded-full" />
              ) : (
                <h1
                  className={cn(
                    "title-1 min-w-0 truncate text-font-1",
                    fadeInClassName,
                  )}
                >
                  {nickname}
                </h1>
              )}

              {!isProfileLoading && profile?.creatorTier && (
                <CreatorTierBadge tier={profile.creatorTier} size={22} />
              )}

              {/* [공유·차단] 후순위로 보류: 더보기 메뉴(공유하기·차단하기)는 두 항목뿐이라 메뉴째 뺀다.
              {!isOwnProfile && !isProfileLoading && (
                <div className="relative flex size-6 shrink-0 items-center justify-center">
                  <button
                    ref={actionTriggerRef}
                    type="button"
                    aria-label={t("profile.moreMenu")}
                    aria-expanded={isActionPopoverOpen}
                    onClick={toggleActionPopover}
                    className="flex size-6 items-center justify-center text-font-2 transition-colors hover:text-font-1"
                  >
                    <Dots className="size-6 rotate-90" aria-hidden="true" />
                  </button>

                  <AnimatePresence>
                    {isActionPopoverOpen && (
                      <ProfileActionPopover
                        triggerRef={actionTriggerRef}
                        onClose={closeActionPopover}
                        onShare={handleShareProfile}
                        onBlock={() =>
                          openDialog("USER_BLOCK", {
                            nickname,
                            onConfirm: handleBlockConfirm,
                          })
                        }
                      />
                    )}
                  </AnimatePresence>
                </div>
              )}
              */}
            </div>
          </div>

          {isOwnProfile ? (
            <button
              type="button"
              onClick={handleProfileEdit}
              className="title-5 flex h-11 w-fit items-center justify-center text-nowrap rounded-2xl border border-card-hover bg-dark px-4 text-font-1 hover:bg-btn-hover"
            >
              {t("profile.editProfile")}
            </button>
          ) : isFollowStatusLoading ? (
            // 조회가 끝나기 전에 "팔로우"로 그렸다가 "팔로잉"으로 뒤집으면 틀린 상태가 잠깐 보인다.
            <div aria-hidden="true" className="skeleton h-11 w-24 rounded-2xl" />
          ) : (
            <FollowButton
              isFollowing={isFollowing}
              // 버튼은 지금 상태가 아니라 누르면 일어날 동작을 말한다. 팔로우 중이면 "언팔로우".
              label={isFollowing ? t("profile.unfollow") : t("profile.follow")}
              onClick={handleFollowToggle}
              disabled={isFollowPending}
              className={cn(
                "title-3 h-11 min-w-28 rounded-2xl px-4 py-2.5",
                isFollowing ? "bg-main text-font-1" : "bg-font-1 text-dark",
                isFollowPending && "pending-state",
              )}
            />
          )}
        </div>

        <nav className="body-3 flex items-center gap-1.5 whitespace-nowrap">
          <span className="relative">
            <StatItem
              label={t("profile.followers")}
              value={followerCount}
              onClick={
                isOwnProfile ? () => openFollowModal("followers") : undefined
              }
            />
            {/* 팔로우하면 팔로워 수 옆에 +1 이 떠올랐다 사라진다 */}
            {isFollowing && followPulse > 0 && (
              <m.span
                key={followPulse}
                aria-hidden
                className="title-5 pointer-events-none absolute -top-3 left-full ml-1 text-brand"
                initial={{ opacity: 0, y: 6, scale: 0.7 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  y: [6, -4, -10, -18],
                  scale: [0.7, 1.1, 1, 1],
                }}
                transition={{
                  duration: 1.1,
                  times: [0, 0.2, 0.6, 1],
                  ease: "easeOut",
                }}
              >
                +1
              </m.span>
            )}
          </span>
          <StatDivider />
          <StatItem
            label={t("profile.followingTab")}
            value={followingCount}
            onClick={
              isOwnProfile ? () => openFollowModal("following") : undefined
            }
          />
          <StatDivider />
          <StatItem label={t("profile.chatCount")} value={chatCount} />
        </nav>
      </section>

      {bio && (
        <p className="body-5 w-full whitespace-pre-line text-font-2">{bio}</p>
      )}
    </header>
  );
};

export default Header;
