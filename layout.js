// layout.js - bendras layout'o įkėlimas visiems puslapiams
(function () {
    "use strict";

    const API = (typeof API_URL !== "undefined") ? API_URL : "https://api.pranskaitis.lt";

    // Puslapiai, kuriems nereikia layout'o
    const PUBLIC_PAGES = ["index", "404", ""];

    // Kur nukreipti vartotoją pagal rolę (vietoj dashboard)
    const ROLE_HOME = {
        student: "timetables",
        teacher: "lessons",
        administrator: "users"
    };

    let contentRevealed = false;

    function getCurrentPage() {
        const path = window.location.pathname;
        const file = path.split("/").pop() || "index";
        return file.replace(/\.html$/i, "").replace(/\/$/, "") || "index";
    }

    async function loadPartial(url, target) {
        if (!target) return;
        try {
            const res = await fetch(url, { cache: "no-cache" });
            if (!res.ok) throw new Error("HTTP " + res.status);
            target.innerHTML = await res.text();
        } catch (err) {
            console.warn("[layout] Nepavyko įkelti", url, err);
        }
    }

    // Švelnus turinio pasirodymas (vieną kartą)
    function revealContent() {
        if (contentRevealed) return;
        contentRevealed = true;
        document.documentElement.classList.remove("layout-loading");
        const content = document.querySelector(".site-content");
        if (content) content.classList.add("site-content-ready");
    }

    async function loadUser() {
        let user = null;
        try {
            const res = await fetch(`${API}/profile`, { credentials: "include" });
            if (res.ok) user = await res.json();
        } catch (err) {
            console.warn("[layout] Nepavyko gauti profilio", err);
        }

        const page = getCurrentPage();

        // Jei neprisijungęs – į login
        if (!user && !PUBLIC_PAGES.includes(page)) {
            window.location.replace("/");
            return;
        }

        if (!user) return;

        // Jei vartotojas kažkaip atsidūrė dashboard puslapyje – nukreipiame į rolės namus
        if (page === "dashboard") {
            window.location.replace(ROLE_HOME[user.role] || "profile");
            return;
        }

        // Header: vardas + rolė
        const nameEl = document.getElementById("site-user-name");
        const roleEl = document.getElementById("site-user-role");
        const ROLE_LABELS = {
            student: "Mokinys",
            teacher: "Mokytojas",
            administrator: "Administratorius"
        };

        if (nameEl) {
            const fullName = `${user.name || ""} ${user.surname || ""}`.trim();
            nameEl.textContent = fullName || user.username || "Vartotojas";
        }
        if (roleEl) {
            roleEl.textContent = ROLE_LABELS[user.role] || user.role || "";
            roleEl.className = `site-role-badge role-${user.role || "unknown"}`;
        }

        // Sidebar: rodome tik tas sekcijas, kurios atitinka vartotojo rolę
        document.querySelectorAll(".site-nav-section[data-roles]").forEach(section => {
            const roles = (section.getAttribute("data-roles") || "").split(",");
            if (!roles.includes(user.role)) {
                section.style.display = "none";
            }
        });

        // Paryškiname aktyvų meniu punktą
        document.querySelectorAll(".site-nav-link[data-page]").forEach(link => {
            if (link.getAttribute("data-page") === page) {
                link.classList.add("active");
            }
        });

        // Logout mygtukas
        const logoutBtn = document.getElementById("site-logout-btn");
        if (logoutBtn) {
            logoutBtn.addEventListener("click", async () => {
                logoutBtn.disabled = true;
                logoutBtn.textContent = "Atsijungiama...";
                try {
                    await fetch(`${API}/logout`, { method: "POST", credentials: "include" });
                } catch (e) { /* ignoruojame */ }
                window.location.replace("/");
            });
        }
    }

    async function initLayout() {
        const body = document.body;
        const page = getCurrentPage();

        // Login / 404 – nieko nedarome
        if (PUBLIC_PAGES.includes(page)) return;

        // Iš karto paslepiame turinį, kad nebūtų „flash of unstyled content“
        document.documentElement.classList.add("layout-loading");

        // 1. Header
        let headerEl = document.getElementById("site-header");
        if (!headerEl) {
            headerEl = document.createElement("div");
            headerEl.id = "site-header";
            body.insertBefore(headerEl, body.firstChild);
        }

        // 2. Layout wrapper (sidebar + content)
        let layoutEl = document.querySelector(".site-layout");
        let sidebarEl = document.getElementById("site-sidebar");
        let contentEl = document.querySelector(".site-content");

        if (!layoutEl) {
            const existingContainer = body.querySelector(".container");

            layoutEl = document.createElement("div");
            layoutEl.className = "site-layout";

            sidebarEl = document.createElement("aside");
            sidebarEl.id = "site-sidebar";
            sidebarEl.className = "site-sidebar";

            contentEl = document.createElement("main");
            contentEl.className = "site-content";

            if (existingContainer) {
                existingContainer.parentNode.insertBefore(layoutEl, existingContainer);
                contentEl.appendChild(existingContainer);
            } else {
                body.appendChild(layoutEl);
            }

            layoutEl.appendChild(sidebarEl);
            layoutEl.appendChild(contentEl);
        }

        // 3. Footer
        let footerEl = document.getElementById("site-footer");
        if (!footerEl) {
            footerEl = document.createElement("div");
            footerEl.id = "site-footer";
            body.appendChild(footerEl);
        }

        // 4. Įkeliame fragmentus
        await Promise.all([
            loadPartial("partials/header.html", headerEl),
            loadPartial("partials/sidebar.html", sidebarEl),
            loadPartial("partials/footer.html", footerEl)
        ]);

        // 5. Vartotojo info
        await loadUser();

        // 6. Švelniai parodome turinį
        requestAnimationFrame(revealContent);

        // 7. Fallback – jei kažkas užstrigo, vis tiek parodome po 1.5s
        setTimeout(revealContent, 1500);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initLayout);
    } else {
        initLayout();
    }
})();