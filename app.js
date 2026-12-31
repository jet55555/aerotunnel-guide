/* AeroTunnel 网页教程交互脚本（无第三方依赖） */
(function () {
  "use strict";

  var D = window.AERO_GUIDE_DATA || {};
  var faq = Array.isArray(D.faq) ? D.faq.slice() : [];
  var presets = Array.isArray(D.presets) ? D.presets.slice() : [];
  var releases = Array.isArray(D.releases) ? D.releases.slice() : [];
  var version = String(D.version || "未知");
  var versionTag = /^v/i.test(version) ? version : "v" + version;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  var stripTags = function (s) {
    return String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  };

  // ---------- 版本号 / 统计 / 升级命令 ----------
  function fillMeta() {
    $$("[data-guide-version]").forEach(function (el) { el.textContent = versionTag; });
    $$("[data-guide-updated]").forEach(function (el) { el.textContent = D.updatedAt || "—"; });
    var sideVersion = $("#sideVersion");
    if (sideVersion) sideVersion.textContent = "AeroTunnel " + versionTag;
    var sideUpdated = $("#sideUpdated");
    if (sideUpdated) sideUpdated.textContent = D.updatedAt || "—";
    var topVersion = $("#topVersion");
    if (topVersion) topVersion.textContent = versionTag;
    var heroFaq = $("#heroFaqCount"); if (heroFaq) heroFaq.textContent = String(faq.length);
    var heroPreset = $("#heroPresetCount"); if (heroPreset) heroPreset.textContent = String(presets.length);
    var cmd = $("#heroUpdateCmd");
    if (cmd && D.updateCommand) cmd.textContent = D.updateCommand;
    document.title = "AeroTunnel 使用指南 " + versionTag + " · 图文教程与 FAQ";
  }

  // ---------- 复制 ----------
  var toastTimer = null;
  function showToast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1900);
  }
  function copyText(text) {
    text = String(text || "").trim();
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast("已复制到剪贴板"); }, function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(ok ? "已复制到剪贴板" : "复制失败，请手动选择复制");
    } catch (_) {
      showToast("复制失败，请手动选择复制");
    }
  }
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest("[data-copy], [data-copy-target], [data-copy-btn]") : null;
    if (!btn) return;
    var text = "";
    if (btn.hasAttribute("data-copy-target")) {
      var target = document.getElementById(btn.getAttribute("data-copy-target"));
      text = target ? target.textContent : "";
    } else if (btn.hasAttribute("data-copy")) {
      text = btn.getAttribute("data-copy");
    } else {
      var row = btn.closest(".copy-row");
      var pre = row ? row.querySelector("pre") : null;
      text = pre ? pre.textContent : "";
    }
    copyText(text);
  });

  // ---------- 主题 ----------
  function initTheme() {
    var saved = "";
    try { saved = localStorage.getItem("aerotunnel-guide-theme") || ""; } catch (_) {}
    var theme = saved === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    var btn = $("#themeBtn");
    if (btn) {
      btn.addEventListener("click", function () {
        var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
        document.documentElement.setAttribute("data-theme", next);
        try { localStorage.setItem("aerotunnel-guide-theme", next); } catch (_) {}
      });
    }
  }

  // ---------- 移动目录 / 当前章节高亮 ----------
  function initNav() {
    var body = document.body;
    var menuBtn = $("#menuBtn");
    if (menuBtn) {
      menuBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        body.classList.toggle("nav-open");
      });
    }
    document.addEventListener("click", function (e) {
      if (!body.classList.contains("nav-open")) return;
      var side = $("#sidebar");
      if (side && side.contains(e.target)) return;
      if (menuBtn && menuBtn.contains(e.target)) return;
      body.classList.remove("nav-open");
    });
    $$(".nav a").forEach(function (a) {
      a.addEventListener("click", function () { body.classList.remove("nav-open"); });
    });
    var links = $$(".nav a[href^='#']");
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var observed = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if ("IntersectionObserver" in window && observed.length) {
      var setActive = function (id) {
        links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + id); });
      };
      var io = new IntersectionObserver(function (entries) {
        var visible = entries.filter(function (en) { return en.isIntersecting; });
        if (!visible.length) return;
        visible.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
        setActive(visible[0].target.id);
      }, { rootMargin: "-12% 0px -68% 0px", threshold: 0 });
      observed.forEach(function (sec) { io.observe(sec); });
      setActive(observed[0].id);
    }
  }

  // ---------- FAQ ----------
  var FAQ_TAG = {
    "安装与升级": "blue",
    "GPU 模式与网关": "ok",
    "单卡超频": "warn",
    "矿工实例": "ok",
    "服务端与分账": "",
    "安全与数据": "danger"
  };
  var faqState = { cat: "全部", query: "", open: {} };

  function renderFaqCats() {
    var cats = ["全部"];
    faq.forEach(function (item) {
      if (item.cat && cats.indexOf(item.cat) < 0) cats.push(item.cat);
    });
    var wrap = $("#faqCats");
    if (!wrap) return;
    wrap.innerHTML = cats.map(function (cat) {
      var active = cat === faqState.cat ? " active" : "";
      return '<button type="button" class="cat-chip' + active + '" data-cat="' + esc(cat) + '">' + esc(cat) + "</button>";
    }).join("");
    $$(".cat-chip", wrap).forEach(function (chip) {
      chip.addEventListener("click", function () {
        faqState.cat = chip.getAttribute("data-cat");
        renderFaqCats();
        renderFaq();
      });
    });
  }

  function renderFaq() {
    var list = $("#faqList");
    var countEl = $("#faqCount");
    if (!list) return;
    var q = faqState.query.trim().toLowerCase();
    var forceOpen = q.length > 0;
    var matched = [];
    faq.forEach(function (item, idx) {
      if (faqState.cat !== "全部" && item.cat !== faqState.cat) return;
      var hay = [item.cat, item.q, stripTags(item.a)].join(" ").toLowerCase();
      if (q && hay.indexOf(q) < 0) return;
      matched.push({ item: item, idx: idx });
    });
    if (countEl) {
      countEl.textContent = "显示 " + matched.length + " / " + faq.length + " 条" +
        (faqState.cat !== "全部" ? " · 分类：" + faqState.cat : "") +
        (q ? " · 关键词：" + faqState.query.trim() : "");
    }
    if (!matched.length) {
      list.innerHTML = '<div class="faq-empty">没有匹配的问题，试试其他关键词或切换到「全部」分类。</div>';
      return;
    }
    list.innerHTML = matched.map(function (row) {
      var item = row.item;
      var isOpen = forceOpen || !!faqState.open[row.idx];
      var tagClass = FAQ_TAG[item.cat] ? " " + FAQ_TAG[item.cat] : "";
      return '<details class="faq-item" data-idx="' + row.idx + '"' + (isOpen ? " open" : "") + ">" +
        "<summary><span class=\"tag" + tagClass + "\">" + esc(item.cat || "通用") + "</span>" +
        '<span class="faq-q">' + esc(item.q) + "</span></summary>" +
        '<div class="faq-answer"><p>' + (item.a || "") + "</p></div></details>";
    }).join("");
    $$(".faq-item", list).forEach(function (det) {
      det.addEventListener("toggle", function () {
        var idx = det.getAttribute("data-idx");
        if (det.open) faqState.open[idx] = true; else delete faqState.open[idx];
      });
    });
  }

  function initFaq() {
    var search = $("#faqSearch");
    if (search) {
      search.addEventListener("input", function () {
        faqState.query = search.value || "";
        renderFaq();
      });
    }
    var expand = $("#faqExpandAll");
    if (expand) {
      expand.addEventListener("click", function () {
        $$(".faq-item").forEach(function (det) {
          det.open = true;
          faqState.open[det.getAttribute("data-idx")] = true;
        });
      });
    }
    var collapse = $("#faqCollapseAll");
    if (collapse) {
      collapse.addEventListener("click", function () {
        $$(".faq-item").forEach(function (det) {
          det.open = false;
          delete faqState.open[det.getAttribute("data-idx")];
        });
      });
    }
    renderFaqCats();
    renderFaq();
  }

  // ---------- 预设表 ----------
  function renderPresets() {
    var wrap = $("#presetCards");
    if (!wrap) return;
    if (!presets.length) {
      wrap.innerHTML = '<div class="faq-empty">暂无预设数据。</div>';
      return;
    }
    var levels = [
      { key: "stock", name: "默认基线", note: "清空超频片段，恢复驱动默认" },
      { key: "eco", name: "静音低功耗", note: "低功耗低噪音，适合长期稳定" },
      { key: "balanced", name: "均衡推荐", note: "算力与功耗平衡的起点" },
      { key: "perf", name: "性能档", note: "更高频率与功耗，需重点观察稳定性" }
    ];
    wrap.innerHTML = presets.map(function (p) {
      var rows = levels.map(function (lv) {
        var cmd = p[lv.key] || "";
        return "<tr>" +
          "<td><b>" + esc(lv.name) + "</b><div style=\"color:var(--muted);font-size:11px;margin-top:2px\">" + esc(lv.note) + "</div></td>" +
          '<td><pre class="preset-pre"><code>' + esc(cmd) + "</code></pre></td>" +
          '<td style="white-space:nowrap"><button type="button" class="copy-btn" data-copy="' + esc(cmd) + '">复制</button></td>' +
          "</tr>";
      }).join("");
      return '<div class="preset-card">' +
        '<div class="preset-head"><b>' + esc(p.model || "未知型号") + '</b><span class="tag">SRBMiner-MULTI · Windows</span></div>' +
        '<div class="table-wrap"><table><thead><tr><th style="width:150px">档位</th><th>启动参数</th><th style="width:72px">操作</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
        "</div>";
    }).join("");
  }

  // ---------- 更新日志 ----------
  function renderChangelog() {
    var latestEl = $("#latestChanges");
    if (latestEl) {
      var bullets = Array.isArray(D.latestChanges) && D.latestChanges.length
        ? D.latestChanges
        : ["暂无最新更新说明。"];
      latestEl.innerHTML = bullets.map(function (b) {
        return "<li>" + esc(b) + "</li>";
      }).join("");
    }
    var historyEl = $("#releaseHistory");
    if (!historyEl) return;
    var rest = releases.slice(1, 7);
    if (!rest.length) {
      historyEl.innerHTML = '<div class="faq-empty">暂无更早版本记录。</div>';
      return;
    }
    historyEl.innerHTML = rest.map(function (r) {
      var items = (r.bullets || []).map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("");
      return '<div class="release-block"><div class="release-title">' + esc(r.title || ("v" + r.version)) + "</div>" +
        '<ul class="changelog-list">' + items + "</ul></div>";
    }).join("");
  }

  // ---------- 检查测试通道最新版本 ----------
  function initManifestCheck() {
    var btn = $("#checkManifestBtn");
    var out = $("#manifestResult");
    if (!btn || !out) return;
    btn.addEventListener("click", function () {
      if (!D.testManifestUrl) {
        out.textContent = "未配置测试通道地址";
        return;
      }
      btn.disabled = true;
      out.style.color = "var(--muted)";
      out.textContent = "正在检查…";
      var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6500);
      var url = D.testManifestUrl + (D.testManifestUrl.indexOf("?") >= 0 ? "&" : "?") + "_=" + Date.now();
      fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
        .then(function (res) {
          clearTimeout(timer);
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (j) {
          var remote = j.version || j.Version || (j.latest && j.latest.version) || "未知";
          var same = String(remote).replace(/^v/i, "") === version.replace(/^v/i, "");
          out.textContent = same
            ? "测试通道最新 v" + String(remote).replace(/^v/i, "") + "，与文档一致"
            : "测试通道最新 v" + String(remote).replace(/^v/i, "") + "，文档当前 " + versionTag + "（运行 sync-guide.js 可同步）";
          out.style.color = same ? "var(--ok)" : "var(--warn)";
        })
        .catch(function () {
          clearTimeout(timer);
          out.textContent = "无法直接读取（跨域/离线/超时），请打开测试通道 latest.json 查看";
          out.style.color = "var(--muted)";
        })
        .finally(function () { btn.disabled = false; });
    });
    // 线上 HTTPS 页面加载后自动核对一次测试通道版本（同源/允许跨域时生效，失败静默降级）
    if (window.location && window.location.protocol === "https:" && D.testManifestUrl) {
      setTimeout(function () { btn.click(); }, 500);
    }
  }

  // ---------- 图片灯箱 ----------
  function initLightbox() {
    var box = $("#lightbox");
    var img = $("#lightboxImg");
    if (!box || !img) return;
    function open(src, alt) {
      img.src = src;
      img.alt = alt || "";
      box.hidden = false;
      document.body.style.overflow = "hidden";
    }
    function close() {
      box.hidden = true;
      img.src = "";
      document.body.style.overflow = "";
    }
    document.addEventListener("click", function (ev) {
      var shotImg = ev.target.closest ? ev.target.closest("figure.shot img") : null;
      if (shotImg) {
        open(shotImg.getAttribute("src"), shotImg.getAttribute("alt"));
        return;
      }
      if (ev.target === box || (ev.target.closest && ev.target.closest("#lightboxClose"))) close();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !box.hidden) close();
    });
  }

  fillMeta();
  initTheme();
  initNav();
  initFaq();
  renderPresets();
  renderChangelog();
  initManifestCheck();
  initLightbox();
})();
