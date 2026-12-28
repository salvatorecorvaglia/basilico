const frame = document.querySelector(".frame");
const preview = frame.querySelector("img");
const dialog = document.querySelector("dialog.lightbox");
const enlarged = dialog.querySelector("img");
const buttons = document.querySelectorAll(".switch button");
const descriptions = {
  history: preview.alt,
  staging: "Staging panel with individual lines added and removed in a diff",
  overview:
    "Dashboard with pinned repositories and options to clone or create a repository",
};

for (const view of Object.keys(descriptions)) {
  const image = new Image();
  image.src = `../images/${view}.png`;
}
for (const button of buttons) {
  button.addEventListener("click", () => {
    const view = button.dataset.view;
    const path = `../images/${view}.png`;
    preview.src = path;
    frame.href = path;
    preview.alt = descriptions[view];
    frame.setAttribute("aria-label", `Enlarge ${view} screenshot`);
    for (const item of buttons)
      item.setAttribute("aria-pressed", String(item === button));
  });
}
frame.addEventListener("click", (event) => {
  event.preventDefault();
  enlarged.src = preview.src;
  enlarged.alt = preview.alt;
  dialog.showModal();
  enlarged.parentElement.scrollLeft = 0;
});
dialog.addEventListener("click", () => dialog.close());
