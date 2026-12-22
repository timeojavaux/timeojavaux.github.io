"use strict";

/* ==========================================================================
   Interactions du site
   --------------------------------------------------------------------------
   1. Écrans thermiques (accueil + vignettes)   → rendu dans js/thermal.js
   2. Captures d'écran des projets + visionneuse
   3. Panneau « En savoir plus » (+ liens directs du type /#antre2verres)
   4. Contact : menu du bouton « Mail »
   5. Menu sur téléphone
   6. Lien actif dans la navigation
   7. Bouton « retour en haut »
   8. Liens internes sans « #… » dans la barre d'adresse
   9. Proposition de l'autre langue
   ========================================================================== */

const lang = document.documentElement.lang;
const text = {
  fr: {
    view: "Voir les captures de",
    screenshot: "Capture",
    linkCopied: "lien copié ✓",
    mailCopied: "Adresse copiée ✓",
  },
  en: {
    view: "View screenshots of",
    screenshot: "Screenshot",
    linkCopied: "link copied ✓",
    mailCopied: "Address copied ✓",
  },
}[lang] ?? {};

// Copie dans le presse-papiers, avec une solution de secours pour les vieux navigateurs
async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = value;
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return ok;
  }
}

// Affiche un court message de confirmation sur un bouton, puis remet son texte
function flash(button, message) {
  button.dataset.label ??= button.textContent;
  button.textContent = message;
  clearTimeout(button.flashTimer);
  button.flashTimer = setTimeout(() => (button.textContent = button.dataset.label), 2000);
}

/* Écrans thermiques ------------------------------------------------------ */
// Le rendu est dans js/thermal.js. L'accueil est animé, les vignettes sont fixes.

const heroScreen = document.querySelector(".hero__screen");
if (heroScreen) {
  Thermal.create(heroScreen.querySelector(".screen__heat"), { animate: true, pointerArea: heroScreen });
}

const thumbs = [...document.querySelectorAll(".project__media")];

/* Captures d'écran des projets ------------------------------------------ */

const viewer = document.querySelector(".viewer");
const viewerTitle = viewer?.querySelector("#viewer-title");
const viewerCount = viewer?.querySelector(".viewer__count");
const viewerImage = viewer?.querySelector(".viewer__image");
const viewerVideo = viewer?.querySelector(".viewer__video");
const gallery = { title: "", shots: [], index: 0 };

function showShot(index) {
  const total = gallery.shots.length;
  gallery.index = (index + total) % total; // boucle aux extrémités
  const shot = gallery.shots[gallery.index];
  const isVideo = shot.type === "video";

  viewerImage.hidden = isVideo;
  viewerVideo.hidden = !isVideo;
  viewerVideo.pause();

  if (isVideo) {
    viewerVideo.src = shot.src;
    viewerVideo.play().catch(() => {});
  } else {
    viewerImage.src = shot.src;
    viewerImage.alt = `${text.screenshot} ${gallery.index + 1} : ${gallery.title}`;
  }
  viewerCount.textContent = `${gallery.index + 1} / ${total}`;
}

function openViewer(title, shots) {
  gallery.title = title;
  gallery.shots = shots;
  viewerTitle.textContent = title;
  viewer.classList.toggle("viewer--single", shots.length < 2);
  showShot(0);
  viewer.showModal();
}

viewer?.querySelector(".viewer__nav--prev").addEventListener("click", () => showShot(gallery.index - 1));
viewer?.querySelector(".viewer__nav--next").addEventListener("click", () => showShot(gallery.index + 1));
viewer?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") showShot(gallery.index - 1);
  if (event.key === "ArrowRight") showShot(gallery.index + 1);
});
viewer?.addEventListener("close", () => viewerVideo.pause());

// Les captures sont trouvées automatiquement dans img/projects/ :
// <data-project>-1.png, <data-project>-2.jpg…
const SHOTS_DIR = new URL("../img/projects/", document.currentScript.src);
const IMAGE_TYPES = ["png", "jpg", "jpeg", "webp", "gif"];
const VIDEO_TYPES = ["mp4", "webm"];
const MAX_SHOTS = 20;

function imageExists(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

// Pour une vidéo, seules les métadonnées sont lues : le fichier n'est pas téléchargé en entier
function videoExists(src) {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => resolve(true);
    video.onerror = () => resolve(false);
    video.src = src;
  });
}

async function findShot(name, number) {
  for (const ext of IMAGE_TYPES) {
    const src = new URL(`${name}-${number}.${ext}`, SHOTS_DIR).href;
    if (await imageExists(src)) return { type: "image", src };
  }
  for (const ext of VIDEO_TYPES) {
    const src = new URL(`${name}-${number}.${ext}`, SHOTS_DIR).href;
    if (await videoExists(src)) return { type: "video", src };
  }
  return null;
}

async function findShots(name) {
  const shots = [];
  for (let number = 1; number <= MAX_SHOTS; number++) {
    const shot = await findShot(name, number);
    if (!shot) break;
    shots.push(shot);
  }
  return shots;
}

async function setupMedia(media) {
  const title = media.closest(".project").querySelector("h3").textContent;
  const shots = await findShots(media.dataset.project);

  // Pas de capture : la vignette reste un simple écran thermique, sans clic possible
  if (shots.length === 0) {
    media.disabled = true;
    return;
  }

  const first = shots[0];
  const preview = document.createElement(first.type === "video" ? "video" : "img");
  if (first.type === "video") {
    preview.muted = true;
    preview.preload = "metadata";
  } else {
    preview.alt = "";
  }
  preview.src = first.src;
  media.append(preview);
  media.insertAdjacentHTML(
    "beforeend",
    `<span class="project__zoom" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="14" height="14"><circle cx="6.5" cy="6.5" r="4.5" /><path d="M10 10l4.5 4.5" /></svg>
      ${shots.length}
    </span>`,
  );
  media.setAttribute("aria-label", `${text.view} ${title}`);
  media.addEventListener("click", () => openViewer(title, shots));
}

thumbs.forEach((media, index) => {
  const canvas = document.createElement("canvas");
  canvas.className = "screen__heat";
  canvas.setAttribute("aria-hidden", "true");
  media.prepend(canvas);
  Thermal.create(canvas, { seed: Number(media.dataset.seed) || index + 1 });

  if (media.dataset.project) setupMedia(media);
});

viewer?.querySelector(".viewer__close").addEventListener("click", () => viewer.close());
viewer?.addEventListener("click", (event) => {
  if (event.target === viewer) viewer.close();
});

/* Panneau « En savoir plus » --------------------------------------------- */
// Chaque bouton [data-detail="x"] affiche le contenu du <template id="detail-x">.
// Tant qu'une fiche contient encore un texte « À compléter » (.placeholder), son bouton est masqué : il réapparaît tout seul une fois la fiche remplie.
// Chaque fiche a aussi sa propre adresse : timeojavaux.fr/#x ouvre directement la fiche x.

const drawer = document.querySelector(".drawer");
const drawerContent = drawer?.querySelector(".drawer__content");
const details = new Map(); // nom de la fiche -> bouton qui l'ouvre
let openedDetail = null;

function pageUrl() {
  return location.href.split("#")[0];
}

function openDetail(name, { scroll = false } = {}) {
  const button = details.get(name);
  if (!button) return;

  // Arrivée par un lien direct : on place la carte concernée derrière le panneau
  if (scroll) {
    const card = button.closest("article, .timeline > li") ?? button;
    card.scrollIntoView({ block: "center", behavior: "instant" });
  }

  const template = document.getElementById(`detail-${name}`);
  drawerContent.replaceChildren(template.content.cloneNode(true));
  openedDetail = name;
  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
  history.replaceState(null, "", `#${name}`);
}

document.querySelectorAll("[data-detail]").forEach((button) => {
  const name = button.dataset.detail;
  const template = document.getElementById(`detail-${name}`);

  if (!template || template.content.querySelector(".placeholder")) {
    button.hidden = true;

    // Si la carte n'a plus aucun bouton visible, on masque aussi leur conteneur
    const actions = button.closest(".project__actions");
    if (actions && !actions.querySelector(":scope > :not([hidden])")) actions.hidden = true;
    return;
  }

  details.set(name, button);
  button.addEventListener("click", () => openDetail(name));
});

drawer?.addEventListener("close", () => {
  if (location.hash === `#${openedDetail}`) history.replaceState(null, "", pageUrl());
  openedDetail = null;
});

drawer?.querySelector(".drawer__close").addEventListener("click", () => drawer.close());
drawer?.addEventListener("click", (event) => {
  if (event.target === drawer) drawer.close();
});

const copyLink = drawer?.querySelector(".drawer__copy");
copyLink?.addEventListener("click", async () => {
  if (await copyText(`${pageUrl()}#${openedDetail}`)) flash(copyLink, text.linkCopied);
});

const openFromHash = () => openDetail(location.hash.slice(1), { scroll: true });
window.addEventListener("hashchange", openFromHash);
openFromHash();

/* Contact : menu du bouton « Mail » --------------------------------------- */
// Sans JavaScript, le bouton reste un simple lien mailto:. Avec, il ouvre un petit
// menu pour écrire un mail ou copier l'adresse (utile sans logiciel de messagerie).

const mail = document.querySelector(".mail");
const mailToggle = mail?.querySelector(".mail__toggle");
const mailMenu = mail?.querySelector(".mail__menu");

function setMailMenu(open) {
  mailMenu.hidden = !open;
  mailToggle.setAttribute("aria-expanded", String(open));
}

if (mail) {
  mailToggle.setAttribute("role", "button");
  mailToggle.setAttribute("aria-expanded", "false");

  mailToggle.addEventListener("click", (event) => {
    event.preventDefault();
    setMailMenu(mailMenu.hidden);
  });

  const copyMail = mail.querySelector(".mail__copy");
  copyMail.addEventListener("click", async () => {
    const address = mailToggle.getAttribute("href").replace("mailto:", "");
    if (await copyText(address)) flash(copyMail, text.mailCopied);
  });

  document.addEventListener("click", (event) => {
    if (!mail.contains(event.target)) setMailMenu(false);
  });

  mail.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !mailMenu.hidden) {
      setMailMenu(false);
      mailToggle.focus();
    }
  });
}

/* Menu sur téléphone ------------------------------------------------------ */

const toggle = document.querySelector(".nav-toggle");
const navList = document.querySelector(".nav-list");

toggle?.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", String(!open));
  navList.classList.toggle("is-open", !open);
});

navList?.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    toggle.setAttribute("aria-expanded", "false");
    navList.classList.remove("is-open");
  }
});

/* Lien actif dans la navigation ----------------------------------------- */

const navLinks = [...document.querySelectorAll('.nav-list a[href^="#"]')];

const observer = new IntersectionObserver(
  (entries) => {
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach((entry) => {
        navLinks.forEach((link) => {
          const active = link.getAttribute("href") === `#${entry.target.id}`;
          if (active) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
      });
  },
  { rootMargin: "-40% 0px -55% 0px" },
);

navLinks.forEach((link) => {
  const section = document.querySelector(link.getAttribute("href"));
  if (section) observer.observe(section);
});

/* Bouton « retour en haut » ---------------------------------------------- */
// Masqué tant que l'écran d'accueil est visible, affiché dès qu'on l'a dépassé.

const toTop = document.querySelector(".to-top");
const hero = document.querySelector(".hero");

if (toTop && hero) {
  new IntersectionObserver(([entry]) => {
    toTop.classList.toggle("is-hidden", entry.isIntersecting);
  }).observe(hero);
}

/* Liens internes dans la barre d'adresse ----------------------- */
// Les liens vers une section (#top, #projets…) font défiler la page

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]:not(.skip-link)');
  if (!link || event.defaultPrevented) return;

  const id = link.getAttribute("href").slice(1);
  const target = id === "top" ? null : document.getElementById(id);
  if (id !== "top" && !target) return;

  event.preventDefault();
  if (target) target.scrollIntoView();
  else window.scrollTo({ top: 0 });
});

/* Proposition de l'autre langue ------------------------------------------ */
// Un visiteur dont le navigateur n'est pas en français se voit proposer la
// version anglaise (et inversement), sans redirection. Une fois qu'il a choisi
// une langue ou fermé le message, on ne le lui propose plus.

const offers = {
  en: { message: "This site is also available in English.", link: "English version →", close: "Close" },
  fr: { message: "Ce site existe aussi en français.", link: "Version française →", close: "Fermer" },
};

const otherLang = document.querySelector(".nav-lang");
const STORAGE_KEY = "lang-choice";

function rememberChoice() {
  try {
    localStorage.setItem(STORAGE_KEY, "done");
  } catch {
    // Stockage indisponible (navigation privée…) : le message pourra revenir
  }
}

function alreadyChosen() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "done";
  } catch {
    return false;
  }
}

function offerOtherLanguage() {
  const target = otherLang.hreflang;
  const browser = (navigator.languages?.[0] ?? navigator.language ?? "").slice(0, 2);
  const fits = browser !== lang && (browser === target || target === "en");
  if (!fits || alreadyChosen() || !offers[target]) return;

  const offer = offers[target];
  const box = document.createElement("div");
  box.className = "lang-offer";
  box.lang = target;
  box.innerHTML = `
    <p>${offer.message}</p>
    <a href="${otherLang.getAttribute("href")}" hreflang="${target}">${offer.link}</a>
    <button type="button" aria-label="${offer.close}">×</button>`;

  box.querySelector("a").addEventListener("click", rememberChoice);
  box.querySelector("button").addEventListener("click", () => {
    rememberChoice();
    box.remove();
  });

  setTimeout(() => document.body.append(box), 1200);
}

if (otherLang) {
  otherLang.addEventListener("click", rememberChoice);
  offerOtherLanguage();
}
