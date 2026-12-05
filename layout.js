// layout.js - bendras layout'o įkėlimas visiems puslapiams
(function () {
    "use strict";

    // Jei config.js jau apibrėžė API_URL, naudojame jį; kitu atveju - fallback
    const API = (typeof API_URL !== "undefined") ? API_URL : "https://api.pranskaitis.lt";

    // Nustatome aktyvų puslapį pagal URL
    function getCurrentPage() {
        const path = window.location.pathname;
        const file = path.split("/").pop() || "dashboard";
        return file.replace(/\.html$/i, "").replace(/\/$/, "") || "dashboard";
    }

    // Įkeliame HTML fragmentą į elementą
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

    // Gauname vartotojo info ir atnaujiname header'į + sidebar'ą
    async function loadUser() {
        let user = null;
        try {
            const res = await fetch(`${API}/profile`, { credentials: "include" });
            if (res.ok) {
                user = await res.json();
            }
        } catch (err) {
            console.warn("[layout] Nepavyko gauti profilio", err);
        }

        // Jei vartotojas neprisijungęs - nukreipiame į login (išskyrus login/404 puslapius)
        const page = getCurrentPage();
        const publicPages = ["index", "404", ""];
        if (!user && !publicPages.includes(page)) {
            window.location.replace("/");
            return;
        }

        if (!user) return;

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

    // Pagrindinė inicializacija
    async function initLayout() {
        // Sukuriame vietas, jei jų nėra (kad nereikėtų redaguoti HTML)
        const body = document.body;

        // Jei tai login/404 puslapis - nieko nedarome
        const page = getCurrentPage();
        if (page === "index" || page === "404" || page === "") return;

        // 1. Header
        let headerEl = document.getElementById("site-header");
        if (!headerEl) {
            headerEl = document.createElement("div");
            headerEl.id = "site-header";
            body.insertBefore(headerEl, body.firstChild);
        }

        // 2. Apvalkalas (sidebar + content)
        let layoutEl = document.querySelector(".site-layout");
        let sidebarEl = document.getElementById("site-sidebar");
        let contentEl = document.querySelector(".site-content");

        if (!layoutEl) {
            // Surandame esamą .container (tavo turinį) ir jį įdedame į .site-content
            const existingContainer = body.querySelector(".container");
            
            layoutEl = document.createElement("div");
            layoutEl.className = "site-layout";

            sidebarEl = document.createElement("aside");
            sidebarEl.id = "site-sidebar";
            sidebarEl.className = "site-sidebar";

            contentEl = document.createElement("main");
            contentEl.className = "site-content";

            if (existingContainer) {
                // Perkeliame esamą turinį į .site-content
                existingContainer.parentNode.insertBefore(layoutEl, existingContainer);
                contentEl.appendChild(existingContainer);
            } else {
                // Jei .container nėra, tiesiog įdedame į body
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

        // 5. Įkeliame vartotojo info (po to, kai sidebar'as jau DOM'e)
        await loadUser();
    }

    // Paleidžiame, kai DOM paruoštas
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initLayout);
    } else {
        initLayout();
    }
})();