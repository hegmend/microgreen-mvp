import { el } from "./modules/ui.js";

const mapButton = document.getElementById("map-show");

mapButton?.addEventListener("click", () => {
  const iframe = el("iframe", {
    class: "h-full w-full border-0",
    src: "https://www.google.com/maps?q=%D0%BC.%20%D0%9B%D1%8C%D0%B2%D1%96%D0%B2%2C%20%D0%B2%D1%83%D0%BB.%20%D0%A1%D1%82%D0%B5%D0%BF%D0%B0%D0%BD%D0%B0%20%D0%91%D0%B0%D0%BD%D0%B4%D0%B5%D1%80%D0%B8%2034%D0%90&z=16&output=embed",
    title: "Карта: ферма Microgreen, м. Львів",
    loading: "lazy",
    referrerpolicy: "no-referrer-when-downgrade",
    allowfullscreen: true,
  });

  mapButton.replaceWith(iframe);
  iframe.focus();
});
