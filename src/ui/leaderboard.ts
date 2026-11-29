import { GAME_CONFIG } from "../config";
import { STORAGE_KEYS, getJSON, getString, remove, setJSON, setString } from "../core/storage";
import type { LeaderboardEntry } from "../types";

export function loadHighScore(): number {
  const saved = getString(STORAGE_KEYS.HIGH_SCORE);
  return saved ? parseInt(saved, 10) || 0 : 0;
}

export function saveHighScore(score: number): void {
  setString(STORAGE_KEYS.HIGH_SCORE, String(score));
}

export function loadLeaderboard(): LeaderboardEntry[] {
  const parsed = getJSON<unknown>(STORAGE_KEYS.LEADERBOARD, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is LeaderboardEntry => Boolean(item && typeof item.score === "number" && item.score > 0))
    .sort((a, b) => b.score - a.score)
    .slice(0, GAME_CONFIG.LEADERBOARD_LIMIT);
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  setJSON(STORAGE_KEYS.LEADERBOARD, entries);
}

export function clearLeaderboardStorage(): void {
  remove(STORAGE_KEYS.HIGH_SCORE);
  remove(STORAGE_KEYS.LEADERBOARD);
}

export function getTopScore(): number {
  const board = loadLeaderboard();
  const boardTop = board.length > 0 ? board[0].score : 0;
  return Math.max(loadHighScore(), boardTop);
}

export function qualifiesForLeaderboard(score: number): boolean {
  if (score <= 0) return false;
  const board = loadLeaderboard();
  if (board.length < GAME_CONFIG.LEADERBOARD_LIMIT) return true;
  return score > board[board.length - 1].score;
}

export function loadLastPlayerName(): string {
  return getString(STORAGE_KEYS.LAST_PLAYER_NAME) || "";
}

export function addLeaderboardEntry(
  name: string,
  score: number,
  wave: number,
  difficultyLabel: string
): LeaderboardEntry[] {
  const cleanName = (name || "").trim().slice(0, 16) || "Phi công";
  setString(STORAGE_KEYS.LAST_PLAYER_NAME, cleanName);

  const board = loadLeaderboard();
  board.push({
    name: cleanName,
    score,
    wave,
    difficulty: difficultyLabel || "Thường"
  });
  board.sort((a, b) => b.score - a.score);
  const trimmed = board.slice(0, GAME_CONFIG.LEADERBOARD_LIMIT);
  saveLeaderboard(trimmed);

  if (trimmed.length > 0 && trimmed[0].score > loadHighScore()) {
    saveHighScore(trimmed[0].score);
  }
  return trimmed;
}

export function renderLeaderboard(listElement: HTMLOListElement | null): void {
  if (!listElement) return;
  while (listElement.firstChild) {
    listElement.removeChild(listElement.firstChild);
  }

  const entries = loadLeaderboard();
  if (entries.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.className = "leaderboard-empty";
    emptyLi.textContent = "Chưa có kỷ lục nào — hãy là người đầu tiên!";
    listElement.appendChild(emptyLi);
    return;
  }

  entries.forEach((entry, index) => {
    const li = document.createElement("li");
    li.className = "leaderboard-row";

    const nameSpan = document.createElement("span");
    nameSpan.className = "lb-name";
    nameSpan.textContent = `#${index + 1} ${entry.name}`;

    const rightSpan = document.createElement("span");
    rightSpan.className = "lb-meta";

    const scoreStrong = document.createElement("span");
    scoreStrong.className = "lb-score";
    scoreStrong.textContent = `${entry.score}đ`;

    const detailText = document.createTextNode(` • Đợt ${entry.wave} (${entry.difficulty})`);
    rightSpan.appendChild(scoreStrong);
    rightSpan.appendChild(detailText);

    li.appendChild(nameSpan);
    li.appendChild(rightSpan);
    listElement.appendChild(li);
  });
}
