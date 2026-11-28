import type { CharacterDetail } from "@/type/character";

/**
 * 상세 화면이 보여 주는 세계관·캐릭터 글의 {{user}} 를 채운다.
 * 시나리오 본문(situation·contents)은 원문으로 둔다 — 파서가 토큰을 나눈 뒤 채워야, 이름에 든 따옴표·별표가
 * 블록 기호로 읽히지 않는다.
 */
export const fillCharacterDetailText = (
  character: CharacterDetail,
  fill: (text: string) => string,
): CharacterDetail => ({
  ...character,
  title: fill(character.title),
  characterName: fill(character.characterName),
  introduce: fill(character.introduce),
  prologue: fill(character.prologue),
  characterDescription: fill(character.characterDescription),
  scenarios: character.scenarios.map((scenario) => ({
    ...scenario,
    name: fill(scenario.name),
    description: scenario.description && fill(scenario.description),
  })),
});
