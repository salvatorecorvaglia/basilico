const frame = document.querySelector(".frame");
const preview = frame.querySelector("img");
const dialog = document.querySelector("dialog");
const enlarged = dialog.querySelector("img");
const buttons = document.querySelectorAll(".switch button");
const descriptions = {
  history: preview.alt,
  staging: "Staging panel with individual lines added and removed in a diff",
  dashboard:
    "Dashboard with pinned repositories and options to clone or create a repository",
};

for (const button of buttons) {
  button.onclick = () => {
    const view = button.dataset.view;
    preview.src = frame.href = `../images/${view}.png`;
    preview.alt = descriptions[view];
    frame.setAttribute("aria-label", `Enlarge ${view} screenshot`);
    for (const item of buttons)
      item.setAttribute("aria-pressed", item === button);
  };
}
frame.onclick = (event) => {
  event.preventDefault();
  enlarged.src = preview.src;
  enlarged.alt = preview.alt;
  dialog.showModal();
  enlarged.parentElement.scrollLeft = 0;
};
dialog.onclick = () => dialog.close();
