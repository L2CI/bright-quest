import { portraitPath } from "./match.js";

export function victory(container, cast, stage, audio, reduced) {
  const clock = audio.fanfare();
  const end = stage?.dance(container, cast, clock, reduced);
  if (!end) {
    container.classList.add("illustrated");
    for (const [i, beast] of cast.entries()) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = portraitPath(
        beast.color,
        beast.type,
        beast.power,
        beast.champion,
      );
      image.style.animationDelay = -0.09 * i + "s";
      container.append(image);
    }
  }
  if (!reduced) {
    const confetti = document.createElement("div");
    confetti.className = "confetti";
    const palette = ["#ffe778", "#ff8562", "#fcfff2", "#4fffe7", "#e993ff"];
    for (let i = 0; i < 86; i++) {
      const ribbon = document.createElement("i");
      ribbon.style.left = ((i * 37) % 100) + "%";
      ribbon.style.background = palette[i % palette.length];
      ribbon.style.animationDelay = i * 0.057 - 1.2 + "s";
      ribbon.style.animationDuration = 3.6 + (i % 7) * 0.38 + "s";
      confetti.append(ribbon);
    }
    container.parentElement.append(confetti);
  }
  return () => {
    audio.endFanfare();
    end?.();
  };
}
