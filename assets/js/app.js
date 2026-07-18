(() => {
  "use strict";

  /* ===================== Language switching ===================== */
  const LANG_KEY = "ab_lang";
  const root = document.documentElement;

  const ATTR_I18N = {
    hamburgerOpen: { kz: "Мәзірді ашу", ru: "Открыть меню" },
    hamburgerClose: { kz: "Мәзірді жабу", ru: "Закрыть меню" },
    navClose: { kz: "Жабу", ru: "Закрыть" },
    prevSlide: { kz: "Алдыңғы", ru: "Предыдущий" },
    nextSlide: { kz: "Келесі", ru: "Следующий" },
    playVideo: { kz: "Видеоны ойнату", ru: "Воспроизвести видео" },
    playAudio: { kz: "Аудионы ойнату", ru: "Воспроизвести аудио" },
    waButton: { kz: "WhatsApp арқылы жазу", ru: "Написать в WhatsApp" },
  };

  function applyAttrI18n(lang) {
    document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      const key = el.getAttribute("data-i18n-attr");
      const entry = ATTR_I18N[key];
      if (!entry) return;
      const text = entry[lang] || entry.kz;
      if (el.hasAttribute("aria-label")) el.setAttribute("aria-label", text);
      if (el.hasAttribute("placeholder")) el.setAttribute("placeholder", text);
      if (el.hasAttribute("title")) el.setAttribute("title", text);
    });
  }

  function setLanguage(lang) {
    lang = lang === "ru" ? "ru" : "kz";
    root.setAttribute("lang", lang);
    localStorage.setItem(LANG_KEY, lang);
    document.querySelectorAll(".lang-switch button").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.lang === lang);
    });
    applyAttrI18n(lang);
    document.querySelectorAll(".wa-link").forEach((a) => {
      const msg =
        lang === "ru"
          ? "Сәлеметсіз бе! Ассоциация «Ақ Босаға» туралы толығырақ білгім келеді."
          : "Сәлеметсіз бе! «Ақ Босаға» қауымдастығы туралы толығырақ білгім келеді.";
      const base = a.getAttribute("data-wa-base");
      a.setAttribute("href", `${base}?text=${encodeURIComponent(msg)}`);
    });
    // Recalc any visible carousels since font metrics / word wrap may shift widths
    requestAnimationFrame(() => {
      window.__abCarousels?.forEach((c) => c.recalc());
    });
  }

  function initLanguage() {
    const saved = localStorage.getItem(LANG_KEY);
    const lang = saved || "kz";
    setLanguage(lang);
    document.querySelectorAll(".lang-switch button").forEach((btn) => {
      btn.addEventListener("click", () => setLanguage(btn.dataset.lang));
    });
  }

  /* ===================== Header scroll state ===================== */
  function initHeaderScroll() {
    const header = document.querySelector(".site-header");
    if (!header) return;
    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ===================== Mobile nav drawer ===================== */
  function initMobileNav() {
    const hamburger = document.querySelector(".hamburger");
    const drawer = document.querySelector(".mobile-nav");
    const closeBtn = document.querySelector(".mobile-nav-close");
    if (!hamburger || !drawer) return;

    const open = () => {
      drawer.classList.add("is-open");
      hamburger.setAttribute("aria-expanded", "true");
      document.body.classList.add("nav-open");
    };
    const close = () => {
      drawer.classList.remove("is-open");
      hamburger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("nav-open");
    };

    hamburger.addEventListener("click", () => {
      const expanded = hamburger.getAttribute("aria-expanded") === "true";
      expanded ? close() : open();
    });
    closeBtn?.addEventListener("click", close);
    drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  }

  /* ===================== Scroll reveal ===================== */
  function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || !items.length) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0, rootMargin: "0px 0px 40px 0px" }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ===================== FAQ accordion ===================== */
  function initFaq() {
    document.querySelectorAll(".faq-item").forEach((item) => {
      const btn = item.querySelector(".faq-q");
      const panel = item.querySelector(".faq-a");
      btn.addEventListener("click", () => {
        const isOpen = item.classList.contains("is-open");
        item.parentElement.querySelectorAll(".faq-item").forEach((other) => {
          other.classList.remove("is-open");
          other.querySelector(".faq-a").style.maxHeight = null;
          other.querySelector(".faq-q").setAttribute("aria-expanded", "false");
        });
        if (!isOpen) {
          item.classList.add("is-open");
          panel.style.maxHeight = panel.scrollHeight + "px";
          btn.setAttribute("aria-expanded", "true");
        }
      });
    });
  }

  /* ===================== Carousel tabs (testimonials) ===================== */
  function initCarouselTabs() {
    document.querySelectorAll("[data-tab-group]").forEach((group) => {
      const tabs = group.querySelectorAll(".carousel-tab");
      const panelsWrap = group.querySelector(".carousel-panels");
      tabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          tabs.forEach((t) => t.classList.remove("is-active"));
          tab.classList.add("is-active");
          const target = tab.dataset.tabTarget;
          panelsWrap.querySelectorAll(".carousel-panel").forEach((p) => {
            const active = p.dataset.tabPanel === target;
            p.classList.toggle("is-active", active);
            if (active) {
              requestAnimationFrame(() => {
                p.querySelectorAll(".carousel").forEach((c) => {
                  c._instance?.recalc();
                });
              });
            }
          });
        });
      });
    });
  }

  /* ===================== Infinite carousel ===================== */
  class InfiniteCarousel {
    constructor(root) {
      this.root = root;
      this.viewport = root.querySelector(".carousel-viewport");
      this.track = root.querySelector(".carousel-track");
      this.originals = Array.from(this.track.children);
      this.n = this.originals.length;
      this.autoplayMs = parseInt(root.dataset.autoplay || "4200", 10);
      this.pos = 0;
      this.step = 0;
      this.dragging = false;
      this.dragStartX = 0;
      this.dragBaseX = 0;
      this.paused = false;

      if (this.n < 2) return;

      this._buildClones();
      this._buildDots();
      this._bindArrows();
      this._bindDrag();
      this._bindHoverPause();
      this.recalc();
      this._startAutoplay();

      root._instance = this;
      window.__abCarousels = window.__abCarousels || [];
      window.__abCarousels.push(this);

      window.addEventListener("resize", () => this.recalc());
    }

    _buildClones() {
      const before = this.originals.map((n) => n.cloneNode(true));
      const after = this.originals.map((n) => n.cloneNode(true));
      const frag = document.createDocumentFragment();
      [...before, ...this.originals, ...after].forEach((n) => {
        if (!this.originals.includes(n)) n.setAttribute("aria-hidden", "true");
        frag.appendChild(n);
      });
      this.track.innerHTML = "";
      this.track.appendChild(frag);
      this.allItems = Array.from(this.track.children);
      this.offset = this.n;
      this.pos = this.offset;
    }

    _buildDots() {
      this.dotsWrap = this.root.querySelector(".carousel-dots");
      if (!this.dotsWrap) return;
      this.dotsWrap.innerHTML = "";
      this.dots = this.originals.map((_, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", `${i + 1}`);
        if (i === 0) b.classList.add("is-active");
        b.addEventListener("click", () => this.goTo(i));
        this.dotsWrap.appendChild(b);
        return b;
      });
    }

    _bindArrows() {
      this.root.querySelectorAll('[data-action="prev"]').forEach((b) =>
        b.addEventListener("click", () => this.prev())
      );
      this.root.querySelectorAll('[data-action="next"]').forEach((b) =>
        b.addEventListener("click", () => this.next())
      );
    }

    _bindHoverPause() {
      this.root.addEventListener("pointerenter", () => (this.paused = true));
      this.root.addEventListener("pointerleave", () => (this.paused = false));
      this.root.addEventListener("focusin", () => (this.paused = true));
      this.root.addEventListener("focusout", () => (this.paused = false));
    }

    _bindDrag() {
      const vp = this.viewport;
      let startX = 0;
      let startTransform = 0;
      let moved = false;

      const getX = (e) => (e.touches ? e.touches[0].clientX : e.clientX);

      const onDown = (e) => {
        this.dragging = true;
        this.paused = true;
        moved = false;
        startX = getX(e);
        startTransform = -(this.pos * this.step);
        this.track.classList.add("is-dragging");
      };
      const onMove = (e) => {
        if (!this.dragging) return;
        const dx = getX(e) - startX;
        if (Math.abs(dx) > 4) moved = true;
        this.track.style.transform = `translateX(${startTransform + dx}px)`;
      };
      const onUp = (e) => {
        if (!this.dragging) return;
        this.dragging = false;
        this.paused = false;
        this.track.classList.remove("is-dragging");
        const dx = (e.changedTouches ? e.changedTouches[0].clientX : e.clientX) - startX;
        if (moved && Math.abs(dx) > 50) {
          dx < 0 ? this.next() : this.prev();
        } else {
          this._setTransform(this.pos, true);
        }
      };

      vp.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      vp.addEventListener(
        "touchstart",
        (e) => onDown(e),
        { passive: true }
      );
      vp.addEventListener(
        "touchmove",
        (e) => onMove(e),
        { passive: true }
      );
      vp.addEventListener("touchend", onUp);
    }

    _computeStep() {
      const item = this.allItems[this.offset];
      if (!item) return 0;
      const styles = getComputedStyle(this.track);
      const gap = parseFloat(styles.columnGap || styles.gap || "0") || 0;
      return item.getBoundingClientRect().width + gap;
    }

    _setTransform(pos, animate) {
      this.track.style.transition = animate
        ? "transform 560ms cubic-bezier(0.16,1,0.3,1)"
        : "none";
      this.track.style.transform = `translateX(${-(pos * this.step)}px)`;
    }

    _updateDots() {
      if (!this.dots) return;
      const real = ((this.pos - this.offset) % this.n + this.n) % this.n;
      this.dots.forEach((d, i) => d.classList.toggle("is-active", i === real));
    }

    recalc() {
      this.step = this._computeStep();
      this._setTransform(this.pos, false);
    }

    _afterMove() {
      if (this.pos >= this.offset + this.n) {
        this.pos -= this.n;
        this._setTransform(this.pos, false);
      } else if (this.pos < this.offset) {
        this.pos += this.n;
        this._setTransform(this.pos, false);
      }
      this._updateDots();
    }

    next() {
      if (!this.step) this.step = this._computeStep();
      this.pos += 1;
      this._setTransform(this.pos, true);
      this._onceTransitionEnd(() => this._afterMove());
    }

    prev() {
      if (!this.step) this.step = this._computeStep();
      this.pos -= 1;
      this._setTransform(this.pos, true);
      this._onceTransitionEnd(() => this._afterMove());
    }

    goTo(realIndex) {
      this.pos = this.offset + realIndex;
      this._setTransform(this.pos, true);
      this._onceTransitionEnd(() => this._updateDots());
    }

    _onceTransitionEnd(cb) {
      const handler = () => {
        this.track.removeEventListener("transitionend", handler);
        cb();
      };
      this.track.addEventListener("transitionend", handler);
      // Fallback in case transitionend doesn't fire (e.g. width 0)
      window.setTimeout(() => {
        this.track.removeEventListener("transitionend", handler);
        cb();
      }, 650);
    }

    _startAutoplay() {
      if (!this.autoplayMs) return;
      this._timer = window.setInterval(() => {
        if (this.paused || this.dragging || document.hidden) return;
        this.next();
      }, this.autoplayMs);
    }
  }

  function initCarousels() {
    document.querySelectorAll(".carousel").forEach((el) => new InfiniteCarousel(el));
  }

  /* ===================== Lead form -> WhatsApp handoff ===================== */
  function initLeadForm() {
    const form = document.getElementById("join-form");
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const lang = root.getAttribute("lang") === "ru" ? "ru" : "kz";
      const name = form.querySelector("#lf-name").value.trim();
      const phone = form.querySelector("#lf-phone").value.trim();
      const region = form.querySelector("#lf-region").value.trim();
      const tier = form.querySelector("#lf-tier").selectedOptions[0]?.textContent.trim();

      const lines =
        lang === "ru"
          ? [
              "Сәлеметсіз бе! Хочу присоединиться к «Ақ Босаға».",
              `Имя: ${name}`,
              `Телефон: ${phone}`,
              `Регион: ${region}`,
              `Уровень членства: ${tier}`,
            ]
          : [
              "Сәлеметсіз бе! «Ақ Босаға» қауымдастығына қосылғым келеді.",
              `Аты-жөні: ${name}`,
              `Телефон: ${phone}`,
              `Өңір: ${region}`,
              `Мүшелік деңгейі: ${tier}`,
            ];

      const url = `https://wa.me/77051906085?text=${encodeURIComponent(lines.join("\n"))}`;
      window.open(url, "_blank", "noopener");
      form.reset();
    });
  }

  /* ===================== Init ===================== */
  document.addEventListener("DOMContentLoaded", () => {
    initLanguage();
    initHeaderScroll();
    initMobileNav();
    initReveal();
    initFaq();
    initCarouselTabs();
    initCarousels();
    initLeadForm();

    document.getElementById("year")?.replaceChildren(document.createTextNode(new Date().getFullYear()));
  });
})();
