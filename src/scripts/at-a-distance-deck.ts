// Starts the reveal.js deck of an "at a distance" lesson, with the settings
// the Django site gave it (templates/at_a_distance/components/
// reveal-initialize.html). The same page serves three uses, told apart by the
// query string:
//
//   (nothing)        the presentation, with the speaker window on S
//   ?preview         the lesson page's embed: slides beside their notes
//   ?print-pdf       reveal.js's print view, which scripts/at-a-distance-pdfs.ts
//                    prints (with fragments=false&slideNumber=false, as the
//                    Django site's file-generation view set them)
//
// reveal.js reads its own options from the query string too, which is how
// the speaker window turns the transitions off in its two previews.

import Reveal from "reveal.js";
import type { RevealApi, RevealConfig } from "reveal.js";
import SpeakerNotes from "../vendor/reveal-speaker-notes-plugin/reveal-plugin.js";

declare global {
  interface Window {
    /** The deck, under the name the decks' own scripts know it by. */
    Reveal: RevealApi;
  }
}

const params = new URLSearchParams(window.location.search);
const preview = params.has("preview");

const deck = new Reveal(document.querySelector<HTMLElement>(".reveal")!, {
  embedded: preview,
  showNotes: preview,
  overview: false,
  controlsTutorial: false,
  disableLayout: false,
  center: true,
  hash: true,
  help: false,
  hashOneBasedIndex: true,
  progress: false,
  slideNumber: true,
  // never switch to the scroll view on a narrow screen
  scrollActivationWidth: 0,
  fragments: true,
  transition: "none",
  backgroundTransition: "fade",
  viewDistance: 1,
  mobileViewDistance: 1,
  width: 1920,
  height: 1080,
  margin: 0.04,
  minScale: 0.1,
  maxScale: 2,
});

// The decks' own scripts (the Stroop timers, the "binary digit" animation)
// reach for this global once the document has loaded.
window.Reveal = deck;

// the lesson page's embed: the notes sit beside the slide (slides.css), and
// start from their top on every slide
if (preview) {
  document.body.classList.add("slides-preview");
  deck.on("slidechanged", () => {
    const notes = document.querySelector(".reveal .speaker-notes");
    if (notes) notes.scrollTop = 0;
  });
}

// The print view lays every slide out as its own page, so the logo that sits
// under the one visible slide has to be repeated on each.
deck.on("pdf-ready", () => {
  const footer = document.querySelector(".reveal > .footer");
  if (!footer) return;
  for (const page of document.querySelectorAll(".reveal .pdf-page")) {
    page.prepend(footer.cloneNode(true));
  }
  footer.remove();
});

async function start() {
  const plugins: RevealConfig["plugins"] = preview ? [] : [SpeakerNotes];
  // the highlighter is far larger than the rest of the deck, and few show code
  if (document.querySelector(".slides pre code"))
    plugins.push((await import("reveal.js/plugin/highlight")).default);
  await deck.initialize({ plugins });
}
void start();

// The controls reminder over a deck when it opens: any key or a click outside
// it closes it, and a link can skip it.
const controls = document.querySelector<HTMLDialogElement>("#controls-modal")!;
if (!preview && !params.has("hide-controls-modal") && !params.has("print-pdf")) {
  controls.addEventListener("keydown", (event) => {
    // the key closes the reminder and nothing else: the slide stays put
    event.preventDefault();
    event.stopPropagation();
    controls.close();
  });
  controls.showModal();
}
