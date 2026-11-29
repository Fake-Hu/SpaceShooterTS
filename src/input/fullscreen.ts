function isFullscreenSupported(): boolean {
  return Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
}

export function setupFullscreen(buttonId = "fullscreenBtn"): void {
  const fullscreenBtn = document.getElementById(buttonId) as HTMLButtonElement | null;

  function updateFullscreenButton(): void {
    if (!fullscreenBtn) return;
    if (!isFullscreenSupported()) {
      fullscreenBtn.style.display = "none";
      return;
    }
    const active = Boolean(document.fullscreenElement);
    fullscreenBtn.classList.toggle("active", active);
    fullscreenBtn.textContent = active ? "⤢" : "⛶";
    fullscreenBtn.title = active ? "Thoát toàn màn hình (F11)" : "Toàn màn hình (F11)";
  }

  async function toggleFullscreen(): Promise<void> {
    if (!isFullscreenSupported()) return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Một số trình duyệt mobile từ chối nếu không hợp ngữ cảnh
    }
    updateFullscreenButton();
  }

  document.addEventListener("fullscreenchange", updateFullscreenButton);
  fullscreenBtn?.addEventListener("click", () => {
    void toggleFullscreen();
    fullscreenBtn.blur();
  });
  updateFullscreenButton();
}
