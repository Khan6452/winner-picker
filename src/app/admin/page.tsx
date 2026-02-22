"use client";

import { useEffect, useMemo, useState } from "react";

type DrawResult = {
  id: string;
  round: number;
  createdAt: string; // ISO
  participantCount: number;
  winnerCount: number;
  participants: string[]; // 전원 명단(중복 제거된 누적)
  winners: string[];
};

const PARTICIPANTS_KEY = "winner-picker:participants";
const INDEX_KEY = "winner-picker:results:index"; // string[] (ids)
const RESULT_KEY = (id: string) => `winner-picker:result:${id}`;

// ✅ 잠금(로그인) 관련
const AUTH_KEY = "winner-picker:admin-authed-v1";

function normalizeUsername(s: string) {
  let t = (s || "").trim();
  if (!t) return "";
  if (t.startsWith("@")) t = t.slice(1);
  t = t.replace(/[^a-zA-Z0-9._]/g, "");
  if (!t) return "";
  return "@" + t;
}

function parseUsernames(input: string) {
  const matches = input.match(/@?[A-Za-z0-9._]+/g) || [];
  return matches.map(normalizeUsername).filter(Boolean);
}

function dedupe(arr: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of arr) {
    const k = x.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(x);
  }
  return out;
}

function shufflePick(arr: string[], count: number) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

/**
 * ✅ 1) AdminPage: 로그인/잠금만 담당 (훅 순서 문제 없음)
 * ✅ 2) AdminTool: 기존 추첨툴 훅/로직 전부 여기로 이동
 */
export default function AdminPage() {
  const expectedPassword = useMemo(
    () => process.env.NEXT_PUBLIC_ADMIN_PASSWORD ?? "",
    []
  );

  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [pw, setPw] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(AUTH_KEY);
    setAuthed(saved === "1");
    setReady(true);
  }, []);

  function handleLogin() {
    setAuthError(null);

    if (!expectedPassword) {
      setAuthError("관리자 비밀번호가 설정되지 않았습니다. (.env.local 확인)");
      return;
    }
    if (pw.trim() !== expectedPassword) {
      setAuthError("비밀번호가 올바르지 않습니다.");
      return;
    }

    localStorage.setItem(AUTH_KEY, "1");
    setAuthed(true);
    setPw("");
  }

  function handleLogout() {
    localStorage.removeItem(AUTH_KEY);
    setAuthed(false);
  }

  if (!ready) return null;

  if (!authed) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm border">
          <h1 className="text-xl font-bold">관리자 로그인</h1>
          <p className="mt-2 text-sm text-gray-600">
            비밀번호를 입력하면 추첨 도구를 사용할 수 있어요.
          </p>

          <div className="mt-4 space-y-2">
            <input
              className="w-full rounded-xl border px-3 py-2 outline-none focus:ring"
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="비밀번호"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleLogin();
              }}
            />

            {authError && <p className="text-sm text-red-600">{authError}</p>}

            <button
              onClick={handleLogin}
              className="w-full h-11 rounded-xl bg-black text-white"
            >
              들어가기
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ✅ 로그인 상태면 “추첨툴 컴포넌트”만 렌더
  return <AdminTool onLogout={handleLogout} />;
}

function AdminTool({ onLogout }: { onLogout: () => void }) {
  // =========================
  // ✅ 여기부터는 기존 관리자 페이지 로직(그대로)
  // =========================

  // 상단 입력
  const [inputText, setInputText] = useState("");

  // 대시보드 설정
  const [winnerCount, setWinnerCount] = useState(1);

  // 누적 참여자
  const [participants, setParticipants] = useState<string[]>([]);

  // 회차/기록 인덱스
  const [indexIds, setIndexIds] = useState<string[]>([]);

  // 하단: 해당 회차 결과(가장 최근)
  const [latestResult, setLatestResult] = useState<DrawResult | null>(null);

  useEffect(() => {
    const p = loadJson<string[]>(PARTICIPANTS_KEY, []);
    setParticipants(p);

    const ids = loadJson<string[]>(INDEX_KEY, []);
    setIndexIds(ids);

    if (ids.length > 0) {
      const lastId = ids[ids.length - 1];
      const last = loadJson<DrawResult | null>(RESULT_KEY(lastId), null);
      if (last) setLatestResult(last);
    }
  }, []);

  const round = useMemo(() => indexIds.length + 1, [indexIds.length]);
  const participantCount = participants.length;

  function handleAddList() {
    const parsed = parseUsernames(inputText);
    if (parsed.length === 0) {
      alert(
        "닉네임을 찾지 못했어요. 복사해서 붙여넣어 주세요. (@username 또는 username)"
      );
      return;
    }
    const merged = dedupe([...participants, ...parsed]);
    setParticipants(merged);
    saveJson(PARTICIPANTS_KEY, merged);
    setInputText("");
  }

  function handleResetParticipants() {
    if (!confirm("누적된 추첨 총인원을 초기화할까요? (회차 기록은 유지됩니다)"))
      return;
    setParticipants([]);
    saveJson(PARTICIPANTS_KEY, []);
  }

  function handleDraw() {
    if (participants.length === 0) {
      alert("추첨할 인원이 없습니다. 먼저 명단을 누적해 주세요.");
      return;
    }
    const count = Math.max(1, Math.floor(winnerCount || 1));
    const winners = shufflePick(participants, count);

    const result: DrawResult = {
      id: makeId(),
      round,
      createdAt: new Date().toISOString(),
      participantCount: participants.length,
      winnerCount: count,
      participants: [...participants],
      winners,
    };

    // 저장
    const newIds = [...indexIds, result.id];
    setIndexIds(newIds);
    saveJson(INDEX_KEY, newIds);
    saveJson(RESULT_KEY(result.id), result);

    // 표시
    setLatestResult(result);
  }

  return (
    <main className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">관리자 페이지</h1>
            <p className="text-gray-600">명단을 누적하고 랜덤 추첨을 진행합니다.</p>
          </div>

          <button onClick={onLogout} className="rounded-xl border px-4 py-2 bg-white">
            로그아웃
          </button>
        </header>

        {/* 상단: 입력칸 + 버튼 */}
        <section className="rounded-2xl bg-white p-5 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-start">
            <div>
              <label className="block text-sm font-medium mb-2">추첨 명단 입력</label>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`예)\n@user_a\n@user_b\nuser_c\n\n또는 텍스트에서 @username 형태가 포함되어도 됩니다.`}
                className="w-full h-28 rounded-xl border px-4 py-3 outline-none focus:ring"
              />
              <p className="text-xs text-gray-500 mt-2">
                입력 후 “명단입력”을 누르면 중복 제거 후 누적됩니다.
              </p>
            </div>

            <button onClick={handleAddList} className="h-12 rounded-xl bg-black text-white px-5">
              명단입력
            </button>
          </div>
        </section>

        {/* 중단: 대시보드 + 버튼 */}
        <section className="rounded-2xl bg-white p-5 shadow-sm mb-6">
          <h2 className="text-lg font-bold mb-3">대시보드</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border p-4">
              <div className="text-sm text-gray-500">입력된 추첨 총인원</div>
              <div className="text-2xl font-bold">{participantCount}</div>
            </div>

            <div className="rounded-xl border p-4">
              <div className="text-sm text-gray-500">추첨할 인원</div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={winnerCount}
                  onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
                  className="w-24 rounded-lg border px-3 py-2"
                />
                <span className="text-sm text-gray-500">(최대 {participantCount}명)</span>
              </div>
            </div>

            <div className="rounded-xl border p-4">
              <div className="text-sm text-gray-500">이번 추첨회차</div>
              <div className="text-2xl font-bold">제{round}회</div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={handleResetParticipants} className="rounded-xl border px-4 py-2">
              초기화
            </button>
            <button
              onClick={handleDraw}
              disabled={participantCount === 0}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 disabled:opacity-50"
            >
              추첨하기
            </button>
          </div>
        </section>

        {/* 하단: 해당 회차 결과 + 전체 기록보기 */}
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-lg font-bold">해당 회차 추첨결과</h2>
            <a href="/result" className="rounded-xl border px-4 py-2 bg-white">
              전체 기록보기
            </a>
          </div>

          {!latestResult ? (
            <p className="text-gray-600">아직 추첨 결과가 없습니다.</p>
          ) : (
            <>
              <div className="text-sm text-gray-600 mb-3">
                <span className="font-semibold">제{latestResult.round}회</span> · 추첨일자:{" "}
                <span className="font-medium">
                  {new Date(latestResult.createdAt).toLocaleString()}
                </span>{" "}
                · 참여자 {latestResult.participantCount}명 · 당첨 {latestResult.winnerCount}명
              </div>

              <ul className="space-y-2">
                {latestResult.winners.map((w, idx) => (
                  <li key={w} className="flex items-center justify-between rounded-xl border p-3">
                    <div className="font-semibold">
                      {idx + 1}. {w}
                    </div>
                    <button
                      className="rounded-lg border px-3 py-1 text-sm"
                      onClick={() => navigator.clipboard.writeText(w)}
                    >
                      복사
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  );
}