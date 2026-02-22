"use client";

import React, { useEffect, useMemo, useState } from "react";

type DrawResult = {
  id: string;
  round: number;
  createdAt: string;
  participantCount: number;
  winnerCount: number;
  participants: string[];
  winners: string[];
};

const RESULT_KEY = (id: string) => `winner-picker:result:${id}`;

// ✅ /admin, /result와 동일
const AUTH_KEY = "winner-picker:admin-authed-v1";

export default function ResultDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // ✅ 잠금 래퍼
  const expectedPassword = useMemo(
    () => process.env.NEXT_PUBLIC_ADMIN_PASSWORD ?? "",
    []
  );

  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [pw, setPw] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  // ✅ params unwrap (네 코드 유지)
  const { id } = React.use(params);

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
          <h1 className="text-xl font-bold">회차 상세</h1>
          <p className="mt-2 text-sm text-gray-600">
            관리자 비밀번호를 입력해야 상세 기록을 확인할 수 있어요.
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

  // ✅ 로그인 후에만 실제 상세 페이지 렌더
  return <ResultDetailTool id={id} onLogout={handleLogout} />;
}

function ResultDetailTool({
  id,
  onLogout,
}: {
  id: string;
  onLogout: () => void;
}) {
  const [data, setData] = useState<DrawResult | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setError("");
    setData(null);

    try {
      const raw = localStorage.getItem(RESULT_KEY(id));
      if (!raw) {
        setError(
          "해당 회차 기록을 찾지 못했어요. (이 브라우저에 저장된 기록만 조회됩니다.)"
        );
        return;
      }
      setData(JSON.parse(raw));
    } catch {
      setError("기록을 불러오는 중 오류가 발생했어요.");
    }
  }, [id]);

  const filteredParticipants = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.participants;
    return data.participants.filter((p) => p.toLowerCase().includes(q));
  }, [data, query]);

  return (
    <main className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">회차 상세</h1>
            <p className="text-gray-600">해당 회차의 당첨자 및 참여자 전원 명단입니다.</p>
          </div>
          <div className="flex gap-2">
            <a href="/result" className="rounded-xl border px-4 py-2 bg-white">
              기록으로
            </a>
            <a href="/admin" className="rounded-xl bg-black text-white px-4 py-2">
              관리자
            </a>
            <button onClick={onLogout} className="rounded-xl border px-4 py-2 bg-white">
              로그아웃
            </button>
          </div>
        </header>

        {error ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-red-600 font-medium">{error}</p>
          </section>
        ) : null}

        {data ? (
          <>
            {/* 상단 정보 */}
            <section className="rounded-2xl bg-white p-6 shadow-sm mb-6">
              <h2 className="text-lg font-bold mb-3">정보</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border p-4">
                  <div className="text-sm text-gray-500">회차</div>
                  <div className="text-xl font-bold">제{data.round}회</div>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-sm text-gray-500">추첨일자</div>
                  <div className="text-sm font-medium mt-1">
                    {new Date(data.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-sm text-gray-500">참여자 / 당첨</div>
                  <div className="text-xl font-bold">
                    {data.participantCount} / {data.winnerCount}
                  </div>
                </div>
              </div>
            </section>

            {/* 당첨자 */}
            <section className="rounded-2xl bg-white p-6 shadow-sm mb-6">
              <h2 className="text-lg font-bold mb-3">당첨자</h2>
              <div className="flex flex-wrap gap-2">
                {data.winners.map((w) => (
                  <span
                    key={w}
                    className="rounded-full border px-3 py-1 text-sm font-medium"
                  >
                    {w}
                  </span>
                ))}
              </div>
            </section>

            {/* 참여자 전원 명단 */}
            <section className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h2 className="text-lg font-bold">참여자 전원 명단</h2>

                <div className="flex items-center gap-2">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="검색(@user...)"
                    className="rounded-xl border px-4 py-2 outline-none focus:ring"
                  />
                  <button
                    className="rounded-xl border px-4 py-2"
                    onClick={() => {
                      const text = filteredParticipants.join("\n");
                      navigator.clipboard.writeText(text);
                    }}
                  >
                    목록 복사
                  </button>
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-3">
                총 {filteredParticipants.length}명
              </p>

              <div className="max-h-[420px] overflow-auto rounded-xl border p-3">
                <ul className="space-y-1">
                  {filteredParticipants.map((p, idx) => (
                    <li key={`${p}-${idx}`} className="text-sm">
                      {idx + 1}. {p}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}