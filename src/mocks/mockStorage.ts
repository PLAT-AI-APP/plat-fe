/*
 * 창을 넘어 이어져야 하는 목업 상태.
 *
 * 핸들러는 요청을 보낸 창의 자바스크립트에서 돌아 메모리 상태가 창마다 따로다. 결제는 팝업 창에서 승인하고
 * 원래 창이 주문을 다시 묻기 때문에, 이런 상태는 localStorage 에 둔다. 처음 상태로 되돌리려면 해당 키를 지운다.
 */
const KEY_PREFIX = "plat-mock:";

export const loadMockState = <T>(key: string, createSeed: () => T): T => {
  try {
    const saved = localStorage.getItem(KEY_PREFIX + key);
    if (saved) return JSON.parse(saved) as T;
  } catch {
    // 저장소를 못 쓰면 매번 처음 상태로 답한다.
  }

  const seed = createSeed();
  saveMockState(key, seed);
  return seed;
};

export const saveMockState = <T>(key: string, value: T) => {
  try {
    localStorage.setItem(KEY_PREFIX + key, JSON.stringify(value));
  } catch {
    // 저장하지 못해도 응답은 한다.
  }
};
