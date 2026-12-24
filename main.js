"use strict";
for (const button of document.querySelectorAll("button[data-copy]")) {
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = "Скопировано";
    } catch {
      const selection = getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(source);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      button.textContent = "Код выделен: Ctrl+C";
    }
    window.setTimeout(() => { button.textContent = "Копировать код"; }, 2300);
  });
}
document.getElementById("print-lesson").addEventListener("click", () => window.print());
const videoButton = document.getElementById("load-video");
videoButton.addEventListener("click", () => {
  const iframe = document.createElement("iframe");
  iframe.src = "https://rutube.ru/play/embed/cc758913c6b956751ffdceb4f4a1dbb0/";
  iframe.title = "Motor Shield L293D подключение к Arduino — Rutube";
  iframe.allowFullscreen = true;
  iframe.allow = "fullscreen; picture-in-picture";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  document.getElementById("video-player").append(iframe);
  videoButton.disabled = true;
  videoButton.textContent = "Плеер добавлен ниже";
});
for (const link of document.querySelectorAll("a[data-download-source]")) {
  const code = document.getElementById(link.dataset.downloadSource).textContent + "\n";
  const downloadUrl = URL.createObjectURL(new Blob([code], { type: "application/octet-stream" }));
  link.href = downloadUrl;
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) URL.revokeObjectURL(downloadUrl);
  }, { once: true });
}
