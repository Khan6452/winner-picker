"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type DrawResult = {
  id: string;
  round: number;
  createdAt: string;
  participantCount: number;
  winnerCount: number;
  participants: string[];
  winners: string[];
};

const INDEX_KEY = "winner-picker:results:index";
const RESULT_KEY = (id: string) => `winner-picker:result:${id}`;

// ✅ /admin과 동일
const AUTH_KEY = "winner-picker:admin-authed-v1";

function loadIndex(): string[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) || "[]");
  } catch {
    return [];
  }
}

function loadResult(id: string): DrawResult | null {
  try {
    const raw = localStorage.getItem(RESULT_KEY(id));
    return raw ? (JSON.parse(raw) as DrawResult) : null;
  } catch {
    return null;
  }
}

export default function ResultPage() {
  // ✅ 잠금 래퍼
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
          <h1 className="text-xl font-bold">추첨결과 기록</h1>
          <p className="mt-2 text-sm text-gray-600">
            관리자 비밀번호를 입력해야 기록을 확인할 수 있어요.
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

  return <ResultTool onLogout={handleLogout} />;
}

function ResultTool({ onLogout }: { onLogout: () => void }) {
  // ✅ 기존 코드 그대로
  const [results, setResults] = useState<DrawResult[]>([]);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const ids = loadIndex();
    const list = ids.map(loadResult).filter(Boolean) as DrawResult[];
    list.sort((a, b) => b.round - a.round); // 최신이 앞
    setResults(list);
  }, []);

  const latest = results[0] || null;

  // 최신 제외한 "이전 회차 전체"
  const previousAll = useMemo(() => results.slice(1), [results]);

  function scrollCarousel(dir: "left" | "right") {
    const el = carouselRef.current;
    if (!el) return;
    const amount = Math.max(280, Math.floor(el.clientWidth * 0.85));
    el.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  }

  return (
    <main className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">추첨결과 기록</h1>
            <p className="text-gray-600">최신 회차 및 이전 회차 기록을 확인합니다.</p>
          </div>

          <div className="flex gap-2">
            <a href="/admin" className="rounded-xl bg-black text-white px-4 py-2">
              관리자페이지로
            </a>
            <button onClick={onLogout} className="rounded-xl border px-4 py-2 bg-white">
              로그아웃
            </button>
          </div>
        </header>

        {results.length === 0 ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-gray-600">
              아직 기록이 없습니다. 관리자 페이지에서 추첨을 진행해 주세요.
            </p>
          </section>
        ) : (
          <>
            {/* 최신회차 대시보드 */}
            {latest ? (
              <section className="rounded-2xl bg-white p-6 shadow-sm mb-6">
                <h2 className="text-xl font-bold mb-2">최신회차</h2>

                <div className="rounded-xl border p-4 mb-4">
                  <div className="font-semibold text-lg">제{latest.round}회</div>
                  <div className="text-sm text-gray-600 mt-1">
                    {new Date(latest.createdAt).toLocaleString()} · 참여자{" "}
                    {latest.participantCount}명 · 당첨 {latest.winnerCount}명
                  </div>
                </div>

                <div className="mb-4">
                  <div className="text-sm font-medium mb-2">당첨자</div>
                  <div className="flex flex-wrap gap-2">
                    {latest.winners.map((w) => (
                      <span
                        key={w}
                        className="rounded-full border px-3 py-1 text-sm font-medium"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                </div>

                <a
                  href={`/result/${latest.id}`}
                  className="inline-block rounded-xl bg-blue-600 text-white px-4 py-2"
                >
                  최신회차 상세보기
                </a>
              </section>
            ) : null}

            {/* 이전회차: 전체를 가로로 넘기는 캐러셀 */}
            <section className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-lg font-bold">이전회차 기록</h2>

                <div className="flex gap-2">
                  <button
                    onClick={() => scrollCarousel("left")}
                    className="rounded-xl border px-3 py-2 bg-white"
                    aria-label="왼쪽으로"
                    disabled={previousAll.length === 0}
                  >
                    ←
                  </button>
                  <button
                    onClick={() => scrollCarousel("right")}
                    className="rounded-xl border px-3 py-2 bg-white"
                    aria-label="오른쪽으로"
                    disabled={previousAll.length === 0}
                  >
                    →
                  </button>
                </div>
              </div>

              {previousAll.length === 0 ? (
                <p className="text-gray-600">이전 회차 기록이 없습니다.</p>
              ) : (
                <>
                  <div
                    ref={carouselRef}
                    className="flex gap-3 overflow-x-auto pb-2 scroll-smooth"
                  >
                    {previousAll.map((r) => (
                      <div
                        key={r.id}
                        className="min-w-[280px] max-w-[280px] rounded-2xl border p-4 flex-shrink-0 bg-white"
                      >
                        <div className="font-semibold">제{r.round}회</div>
                        <div className="text-sm text-gray-600 mt-1">
                          {new Date(r.createdAt).toLocaleString()}
                        </div>
                        <div className="text-sm text-gray-600 mt-2">
                          참여자 {r.participantCount}명 · 당첨 {r.winnerCount}명
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <a
                            href={`/result/${r.id}`}
                            className="rounded-lg border px-3 py-1 text-sm"
                          >
                            상세보기
                          </a>
                          <span className="text-xs text-gray-500">#{r.round}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-gray-500 mt-3">
                    * 마우스 휠/트랙패드로 좌우 스크롤하거나, 화살표 버튼으로 넘길 수 있어요.
                  </p>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}