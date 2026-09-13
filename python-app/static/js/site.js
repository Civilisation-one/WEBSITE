(() => {
  "use strict";

  const menuButton = document.querySelector("[data-menu-toggle]");
  const navigation = document.querySelector("[data-navigation]");
  if (menuButton && navigation) {
    const setMenu = (open) => {
      navigation.classList.toggle("is-open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    };
    menuButton.addEventListener("click", () => {
      setMenu(menuButton.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenu(false);
    });
    navigation.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenu(false));
    });
  }

  const providerCards = document.querySelectorAll("[data-provider-card]");
  const inspector = document.querySelector("[data-provider-inspector]");
  if (providerCards.length && inspector) {
    providerCards.forEach((card) => {
      card.addEventListener("click", () => {
        providerCards.forEach((candidate) => {
          const selected = candidate === card;
          candidate.classList.toggle("selected", selected);
          candidate.setAttribute("aria-pressed", String(selected));
        });
        inspector.querySelector("[data-inspector-monogram]").textContent = card.dataset.shortName;
        inspector.querySelector("[data-inspector-name]").textContent = card.dataset.name;
        inspector.querySelector("[data-inspector-use]").textContent = card.dataset.use;
        inspector.querySelector("[data-inspector-reference]").textContent = card.dataset.reference;
      });
    });
  }

  const policyInputs = document.querySelectorAll("[data-policy]");
  const policyTitle = document.querySelector("[data-policy-title]");
  const policyDescription = document.querySelector("[data-policy-description]");
  const policyRoute = document.querySelector("[data-policy-route]");
  if (policyInputs.length && policyTitle && policyDescription && policyRoute) {
    policyInputs.forEach((input) => {
      input.addEventListener("change", () => {
        policyInputs.forEach((candidate) => {
          candidate.closest("label").classList.toggle("selected", candidate.checked);
        });
        policyTitle.textContent = input.dataset.label;
        policyDescription.textContent = input.dataset.description;
        let steps = [];
        try {
          steps = JSON.parse(input.dataset.route || "[]");
        } catch (_error) {
          steps = [];
        }
        policyRoute.replaceChildren(
          ...steps.map((step, index) => {
            const item = document.createElement("li");
            const number = document.createElement("span");
            number.textContent = String(index + 1).padStart(2, "0");
            item.append(number, document.createTextNode(step));
            return item;
          }),
        );
      });
    });
  }

  const mirror = document.querySelector("[data-mirrorme]");
  if (!mirror) return;

  const csrfToken = document.querySelector('meta[name="c1-csrf"]')?.content || "";
  const requestJson = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        "content-type": "application/json",
        "x-csrf-token": csrfToken,
        ...(options.headers || {}),
      },
    });
    if (response.status === 204) return null;
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      let detail = body?.detail || `Request failed with HTTP ${response.status}.`;
      if (Array.isArray(detail)) detail = detail.map((item) => item.msg).join(" ");
      throw new Error(String(detail));
    }
    return body;
  };

  const memoryEditor = document.querySelector("#memory-editor");
  const workspace = document.querySelector("#goal-workspace");
  document.querySelector("[data-edit-memory]")?.addEventListener("click", () => {
    memoryEditor?.classList.remove("hidden");
    workspace?.classList.add("hidden");
    memoryEditor?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelector("[data-cancel-memory]")?.addEventListener("click", () => {
    memoryEditor?.classList.add("hidden");
    workspace?.classList.remove("hidden");
  });

  const memoryForm = document.querySelector("[data-memory-form]");
  if (memoryForm) {
    memoryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const errorElement = memoryForm.querySelector("[data-form-error]");
      const submit = memoryForm.querySelector('button[type="submit"]');
      const form = new FormData(memoryForm);
      const payload = {
        name: form.get("name"),
        location: form.get("location"),
        dream_goal: form.get("dream_goal"),
        milestone_90_days: form.get("milestone_90_days"),
        obstacle: form.get("obstacle"),
        consent: form.get("consent") === "on",
      };
      errorElement?.classList.add("hidden");
      submit.disabled = true;
      submit.textContent = "Storing…";
      try {
        await requestJson("/api/memory", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        window.location.reload();
      } catch (error) {
        if (errorElement) {
          errorElement.textContent = error.message;
          errorElement.classList.remove("hidden");
        }
        submit.disabled = false;
        submit.textContent = "Consent and store goal";
      }
    });
  }

  const routerForm = document.querySelector("[data-router-form]");
  if (routerForm) {
    routerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const textarea = routerForm.querySelector("textarea");
      const submit = routerForm.querySelector("button");
      const errorElement = document.querySelector("[data-router-error]");
      const message = textarea.value.trim();
      if (!message) return;
      errorElement?.classList.add("hidden");
      submit.disabled = true;
      submit.textContent = "Routing…";
      try {
        await requestJson("/api/mirrorme", {
          method: "POST",
          body: JSON.stringify({ message }),
        });
        window.location.reload();
      } catch (error) {
        if (errorElement) {
          errorElement.textContent = error.message;
          errorElement.classList.remove("hidden");
        }
        submit.disabled = false;
        submit.textContent = "Route request";
      }
    });
  }

  document.querySelector("[data-end-session]")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await requestJson("/api/session/end", { method: "POST", body: "{}" });
      window.location.assign("/login");
    } catch (error) {
      button.disabled = false;
      window.alert(error.message);
    }
  });

  document.querySelector("[data-forget-memory]")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (button.dataset.armed !== "true") {
      button.dataset.armed = "true";
      button.textContent = "Confirm: erase memory and audits";
      return;
    }
    button.disabled = true;
    try {
      await requestJson("/api/memory", { method: "DELETE", body: "{}" });
      window.location.reload();
    } catch (error) {
      button.disabled = false;
      button.dataset.armed = "false";
      button.textContent = "Forget memory and audits";
      window.alert(error.message);
    }
  });
})();

