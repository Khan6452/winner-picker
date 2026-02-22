"use client";

import { useEffect, useState } from "react";

type DrawResult = {
  id: string;
  round: number;
  createdAt: string;
  participantCount: number;
  winnerCount: number;
  winners: string[];
};

const INDEX_KEY = "winner-picker:results:index";
const RESULT_KEY = (id: string) => `winner-picker:result:${id}`;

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

export default function Home() {
  const [results, setResults] = useState<DrawResult[]>([]);

  useEffect(() => {
    const ids = loadIndex();
    const list = ids
      .map((id) => loadResult(id))
      .filter(Boolean) as DrawResult[];

    list.sort((a, b) => b.round - a.round);
    setResults(list);
  }, []);

  const latest = results[0] || null;

  return (
    <main className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold mb-2">
            🎉 장작커플 인스타 이벤트
          </h1>
          <p className="text-gray-600">
            댓글 랜덤 추첨 결과 페이지입니다.
          </p>
        </header>

        {results.length === 0 ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm text-center">
            <p className="text-gray-600">
              아직 추첨 결과가 없습니다.
            </p>
          </section>
        ) : (
          <>
            {/* 최신 회차 */}
            {latest && (
              <section className="rounded-2xl bg-white p-6 shadow-sm mb-6">
                <h2 className="text-xl font-bold mb-3">
                  제{latest.round}회 추첨 결과
                </h2>

                <p className="text-sm text-gray-600 mb-4">
                  추첨일자: {new Date(latest.createdAt).toLocaleString()}  
                  <br />
                  참여자 {latest.participantCount}명 · 당첨 {latest.winnerCount}명
                </p>

                <div className="flex flex-wrap gap-2 mb-4">
                  {latest.winners.map((w) => (
                    <span
                      key={w}
                      className="rounded-full border px-3 py-1 text-sm font-medium"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}