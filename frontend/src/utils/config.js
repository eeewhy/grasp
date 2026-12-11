// 실험의 config(실행 파라미터)를 화면에서 쓰기 좋게 펴는 도우미.
//
// 백엔드는 run 생성 때 받은 config 객체를 JSON 문자열(`configJson`)로 저장한다.
// 수집기가 보내는 값은 평평한 객체일 때도 있고(fixedTimestep, liftM …)
// ML-Agents 설정처럼 중첩일 때도 있어서, 중첩은 점(.)으로 이어 한 줄씩 보여준다.

/** 중첩 객체를 "a.b.c" 형태의 평평한 항목 목록으로 만든다. */
function flatten(value, prefix, out) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    out.push([prefix, value]);
    return out;
  }
  const keys = Object.keys(value);
  if (keys.length === 0) {
    out.push([prefix, "{}"]);
    return out;
  }
  for (const key of keys) {
    flatten(value[key], prefix ? `${prefix}.${key}` : key, out);
  }
  return out;
}

/**
 * configJson을 파싱한다.
 * @returns {{ entries: [string, unknown][], raw: string|null, invalid: boolean }}
 *   invalid가 true면 JSON이 아니거나 객체가 아니라는 뜻 — 이때는 raw를 그대로 보여준다.
 */
export function parseConfig(configJson) {
  if (!configJson || !String(configJson).trim()) {
    return { entries: [], raw: null, invalid: false };
  }
  try {
    const parsed = JSON.parse(configJson);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { entries: [], raw: configJson, invalid: true };
    }
    return { entries: flatten(parsed, "", []), raw: configJson, invalid: false };
  } catch {
    return { entries: [], raw: configJson, invalid: true };
  }
}

/** 표에 넣을 문자열. 객체·배열은 JSON으로, 없는 값은 호출한 쪽이 정한 문자로. */
export function formatConfigValue(value, missing = "—") {
  if (value === undefined || value === null) return missing;
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * 두 config를 항목별로 맞춰 비교한다.
 * @returns {{ rows: {key: string, a: unknown, b: unknown, same: boolean}[], diffCount: number }}
 */
export function diffConfigs(configJsonA, configJsonB) {
  const a = new Map(parseConfig(configJsonA).entries);
  const b = new Map(parseConfig(configJsonB).entries);
  const keys = [...new Set([...a.keys(), ...b.keys()])].sort();
  const rows = keys.map((key) => {
    const valueA = a.get(key);
    const valueB = b.get(key);
    // 한쪽에만 있는 항목도 "다름"으로 본다 (없는 것도 차이다).
    const same = a.has(key) && b.has(key)
      && formatConfigValue(valueA) === formatConfigValue(valueB);
    return { key, a: valueA, b: valueB, same };
  });
  return { rows, diffCount: rows.filter((row) => !row.same).length };
}
