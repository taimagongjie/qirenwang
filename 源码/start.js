(() => {
  const modal = document.getElementById("trialNotice");
  const trigger = document.getElementById("trialOpen");
  const back = document.getElementById("trialBack");
  const close = document.getElementById("trialClose");
  const content = modal.querySelector("article");
  trigger.onclick = () => {
    modal.showModal();
    content.scrollTop = 0;
  };
  close.onclick = back.onclick = () => modal.close();
  modal.addEventListener("click", (event) => {
    if (event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
      modal.close();
  });
  // Keep the native dialog's focus, Escape and keyboard activation separate from game shortcuts.
  window.addEventListener(
    "keydown",
    (event) => {
      if (modal.open || (event.target === trigger && ["Enter", " "].includes(event.key)))
        event.stopImmediatePropagation();
    },
    true,
  );
})();

function problem(t) {
  document.getElementById("load").hidden = false;
  document.getElementById("progress").textContent = t;
  document.getElementById("reload").hidden = false;
}
window.onerror = function (t) {
  problem("初始化或运行出错。请使用支持 WebGL2 的浏览器并开启硬件加速。 " + t);
};
document.getElementById("view").addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  problem("图形上下文已中断，请重新加载。");
});

document.getElementById("reload").addEventListener("click", () => location.reload());
window.addEventListener(
  "error",
  (e) => {
    if (e.target instanceof HTMLScriptElement) problem("游戏资源未能加载，请检查网络后重新加载。");
  },
  true,
);
// 仅供 Vercel 单机站使用。驾驶区域以 Pointer Events 处理按下和松开，
// 不需要浏览器在触摸结束后再合成鼠标点击。普通按钮、说明和设置保留原生点击。
(() => {
  const capture = { capture: true, passive: false };
  const suppress = (e) => {
    if (e.cancelable) e.preventDefault();
  };
  const isDriveSurface = (node) => node?.closest?.("#view,#stick,[data-key]");
  for (const name of ["gesturestart", "gesturechange", "gestureend"]) {
    document.addEventListener(name, suppress, capture);
  }
  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 1) suppress(e);
    },
    capture,
  );
  let lastTouch = -Infinity;
  document.addEventListener(
    "touchend",
    (e) => {
      lastTouch = performance.now();
      // 取消浏览器默认手势，不吞事件，不延迟或合并同一按键的连续输入。
      if (isDriveSurface(e.target)) suppress(e);
    },
    capture,
  );
  document.addEventListener(
    "dblclick",
    (e) => {
      if (e.sourceCapabilities?.firesTouchEvents || performance.now() - lastTouch < 700) suppress(e);
    },
    capture,
  );
})();

// 在站点自己的视口判断，允许不同源的嵌入页和拒绝全屏的 WebView。
(() => {
  const prompt = document.getElementById("turnScreen");
  const action = document.getElementById("turnFull");
  const intro = document.getElementById("turnIntro");
  const host = document.getElementById("turnHost");
  const scripts = document.currentScript.dataset.files.split(" ");
  const portrait = () => innerHeight > innerWidth;
  const fullAvailable = !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
  let started = false,
    ownedLock = false,
    suspendedEditor = null;
  function loadGame() {
    if (started) return;
    started = true;
    // 并行下载，按引擎、数据、游戏的依赖顺序执行。竖屏不预取影片或模型。
    for (const url of scripts) {
      const el = document.createElement("script");
      el.async = false;
      el.src = url;
      document.head.appendChild(el);
    }
  }
  function sync() {
    const vertical = portrait();
    document.documentElement.classList.toggle("turnNeeded", vertical);
    if (!vertical) {
      prompt.removeAttribute("open");
      if (suspendedEditor) {
        const editor = suspendedEditor;
        suspendedEditor = null;
        if (!editor.open) editor.showModal();
      }
      loadGame();
      return;
    }
    if (window.ready === 1 && racing() && !paused) pause();
    intro.textContent =
      window.ready === 1 && paused ? "对局已暂停。横放手机后点「继续」返回比赛。" : "开启自动旋转，然后将手机横放。";
    action.hidden = !fullAvailable;
    action.textContent = document.fullscreenElement ? "退出全屏" : "进入全屏";
    // 异源嵌入在手势前禁止自动聚焦。用覆盖层提示，避免打开原生模态框抢焦点。
    const notice = document.getElementById("trialNotice");
    if (notice?.open) notice.close();
    // 原生模态框会使横屏提示不可点击。暂时收起，回到横屏后恢复尚未保存的草稿。
    const editor = document.getElementById("controlEditor");
    if (editor?.open) {
      suspendedEditor = editor;
      editor.close();
    }
    prompt.setAttribute("open", "");
  }
  prompt.addEventListener("cancel", (e) => e.preventDefault());
  for (const name of ["keydown", "keyup"]) {
    window.addEventListener(
      name,
      (e) => {
        if (prompt.open) e.stopImmediatePropagation();
      },
      true,
    );
  }
  action.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      action.hidden = true;
      host.textContent = "此页面无法开启全屏。请在播放器中切换横屏，或使用系统浏览器打开。";
    }
  });
  document.addEventListener("fullscreenchange", async () => {
    sync();
    const orientation = window.screen.orientation;
    if (!document.fullscreenElement) {
      if (ownedLock) {
        orientation?.unlock?.();
        ownedLock = false;
      }
      return;
    }
    if (!orientation?.lock || !navigator.maxTouchPoints) return;
    try {
      await orientation.lock("landscape");
      if (document.fullscreenElement) ownedLock = true;
      else orientation.unlock?.();
    } catch {
      // 没有方向锁权限仍可手动转屏，不能因此阻止开局。
    }
    sync();
  });
  for (const event of ["resize", "orientationchange", "pageshow"]) window.addEventListener(event, sync);
  window.screen.orientation?.addEventListener?.("change", sync);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) sync();
  });
  sync();
})();
