/**
 * Сторінка «Про ферму»: галерея Fancybox і FAQ з data.json.
 */
import { loadData } from "./modules/api.js";
import { el, renderLoadError, renderSkeletons } from "./modules/ui.js";

/* ---------- Fancybox: альбом фото ферми ---------- */
if (typeof Fancybox !== "undefined") {
  Fancybox.bind('[data-fancybox="farm-gallery"]', {
    Carousel: { transition: "fade" },
    Images: { zoom: true },
    Thumbs: { type: "classic" },
  });
}

/* ---------- Відео: «фасад» YouTube ---------- */
// До кліку показуємо лише картинку з кнопкою. iframe створюється після натискання,
// тому сторінка не вантажить плеєр YouTube (~600 КБ JS) і не ставить сторонні cookie.
const videoPlay = document.getElementById("video-play");
videoPlay?.addEventListener("click", () => {
  const id = videoPlay.dataset.videoId;
  if (!/^[\w-]{11}$/.test(id)) return; // id YouTube — 11 символів: літери, цифри, _ і -
  const iframe = el("iframe", {
    class: "absolute inset-0 h-full w-full border-0",
    src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1`,
    title: "Відео: як вирощують мікрозелень на фермі Microgreen",
    allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
    referrerpolicy: "strict-origin-when-cross-origin",
    allowfullscreen: true,
  });
  videoPlay.replaceWith(iframe);
  iframe.focus();
});

/* ---------- FAQ ---------- */
const faqList = document.getElementById("faq-list");

async function init() {
  renderSkeletons(faqList, 4, "h-16");
  try {
    const { faq } = await loadData();
    faqList.removeAttribute("aria-busy");
    faqList.replaceChildren(
      ...faq.map((item, index) =>
        el(
          "details",
          { class: "card p-0", open: index === 0 },
          el("summary", { class: "flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-3 font-heading font-bold text-ink-strong dark:text-white" }, item.q),
          el("p", { class: "m-0 px-5 pb-5 text-sm text-ink-muted dark:text-night-muted" }, item.a),
        ),
      ),
    );
  } catch (error) {
    console.error(error);
    renderLoadError(faqList, error.message, init);
  }
}

init();
