const GITHUB_USERNAME = "edulima2412";
const GITHUB_API = "https://api.github.com";

const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

document.documentElement.classList.add("js-enabled");

const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector("#site-nav");

function closeMenu() {
  if (!menuToggle || !siteNav) return;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Abrir menu de navegação");
  siteNav.classList.remove("is-open");
}

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute(
      "aria-label",
      isOpen ? "Abrir menu de navegação" : "Fechar menu de navegação",
    );
    siteNav.classList.toggle("is-open", !isOpen);
  });

  siteNav.querySelectorAll("a[href^='#']").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  document.addEventListener("click", (event) => {
    if (!siteNav.contains(event.target) && !menuToggle.contains(event.target)) {
      closeMenu();
    }
  });
}

const revealElements = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -35px 0px" },
  );
  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add("is-visible"));
}

const navigationLinks = [...document.querySelectorAll(".nav-link")];
const observedSections = navigationLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

if ("IntersectionObserver" in window && observedSections.length) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      const visibleSection = entries
        .filter((entry) => entry.isIntersecting)
        .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];
      if (!visibleSection) return;

      navigationLinks.forEach((link) => {
        const isCurrent = link.getAttribute("href") === `#${visibleSection.target.id}`;
        if (isCurrent) {
          link.classList.add("is-active");
          link.setAttribute("aria-current", "location");
        } else {
          link.classList.remove("is-active");
          link.removeAttribute("aria-current");
        }
      });
    },
    { rootMargin: "-32% 0px -58% 0px", threshold: [0, 0.1, 0.35, 0.65] },
  );
  observedSections.forEach((section) => sectionObserver.observe(section));
}

function updateText(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.textContent = value;
}

function fetchJson(path) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  return fetch(`${GITHUB_API}${path}`, {
    headers: { Accept: "application/vnd.github+json" },
    signal: controller.signal,
  })
    .then((response) => {
      if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
      return response.json();
    })
    .finally(() => window.clearTimeout(timeout));
}

function renderLanguages(repositories) {
  const target = document.querySelector("#language-list");
  if (!target) return;

  const counts = new Map();
  repositories
    .filter((repository) => !repository.fork && repository.language)
    .forEach((repository) => {
      counts.set(repository.language, (counts.get(repository.language) || 0) + 1);
    });

  const topLanguages = [...counts.entries()]
    .sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]))
    .slice(0, 4);

  if (!topLanguages.length) {
    target.innerHTML = '<span class="loading-line">Linguagens públicas indisponíveis no momento.</span>';
    return;
  }

  const maximum = topLanguages[0][1];
  target.replaceChildren(
    ...topLanguages.map(([language, count]) => {
      const row = document.createElement("div");
      row.className = "language-row";
      const name = document.createElement("span");
      name.textContent = language;
      const track = document.createElement("span");
      track.className = "language-track";
      const bar = document.createElement("i");
      bar.style.width = `${Math.max(12, Math.round((count / maximum) * 100))}%`;
      track.append(bar);
      const total = document.createElement("span");
      total.className = "language-count";
      total.textContent = String(count);
      total.setAttribute("aria-label", `${count} repositórios`);
      row.append(name, track, total);
      return row;
    }),
  );
}

async function loadGitHubOverview() {
  const status = document.querySelector("#github-status");
  const [profileResult, repositoriesResult, eventsResult] = await Promise.allSettled([
    fetchJson(`/users/${GITHUB_USERNAME}`),
    fetchJson(`/users/${GITHUB_USERNAME}/repos?per_page=100&sort=updated`),
    fetchJson(`/users/${GITHUB_USERNAME}/events/public?per_page=100`),
  ]);

  let successCount = 0;

  if (profileResult.status === "fulfilled") {
    updateText("#stat-repos", Number(profileResult.value.public_repos).toLocaleString("pt-BR"));
    updateText("#stat-followers", Number(profileResult.value.followers).toLocaleString("pt-BR"));
    successCount += 1;
  }

  if (repositoriesResult.status === "fulfilled") {
    const repositories = repositoriesResult.value;
    const totalStars = repositories
      .filter((repository) => !repository.fork)
      .reduce((total, repository) => total + repository.stargazers_count, 0);
    updateText("#stat-stars", totalStars.toLocaleString("pt-BR"));
    renderLanguages(repositories);
    successCount += 1;
  } else {
    const languageList = document.querySelector("#language-list");
    if (languageList) {
      languageList.innerHTML = '<span class="loading-line">Dados indisponíveis. Consulte o perfil no GitHub.</span>';
    }
  }

  if (eventsResult.status === "fulfilled") {
    const publicCommits = eventsResult.value
      .filter((event) => event.type === "PushEvent")
      .reduce((total, event) => total + (event.payload?.commits?.length || 0), 0);
    updateText("#stat-commits", publicCommits.toLocaleString("pt-BR"));
    successCount += 1;
  }

  if (status) {
    const fullyLoaded = successCount === 3;
    status.textContent = fullyLoaded
      ? "API OFICIAL · ATUALIZADO"
      : successCount
        ? "DADOS PARCIAIS · VEJA O PERFIL"
        : "API INDISPONÍVEL · VEJA O PERFIL";
    status.classList.toggle("is-online", fullyLoaded);
    status.classList.toggle("is-offline", !fullyLoaded);
  }
}

loadGitHubOverview().catch(() => {
  const status = document.querySelector("#github-status");
  if (status) {
    status.textContent = "API INDISPONÍVEL · VEJA O PERFIL";
    status.classList.add("is-offline");
  }
  const languageList = document.querySelector("#language-list");
  if (languageList) {
    languageList.innerHTML = '<span class="loading-line">Dados indisponíveis. Consulte o perfil no GitHub.</span>';
  }
});
