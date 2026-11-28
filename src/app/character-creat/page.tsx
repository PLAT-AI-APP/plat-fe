import React from "react";
import { Metadata } from "next";
import CharacterCreateForm from "./_components/CharacterCreateForm";

export const metadata: Metadata = {
  title: "캐릭터 만들기",
};

interface CharacterCreatPageProps {
  searchParams: Promise<{
    universeId?: string;
    reviewFocus?: string;
  }>;
}

const CharacterCreatPage = async ({
  searchParams,
}: CharacterCreatPageProps) => {
  const { universeId, reviewFocus } = await searchParams;

  return (
    <section
      id="character-create-main"
      className="flex min-h-0 w-full self-center max-w-(--content-max-width) min-w-0 flex-1 flex-col px-0 py-4"
    >
      <CharacterCreateForm universeId={universeId} reviewFocus={reviewFocus} />
    </section>
  );
};

export default CharacterCreatPage;
