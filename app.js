(() => {
  const STORAGE_KEY = "chat_simulator_config_v1";

  // Default inline SVG avatars (always work offline without external requests)
  const makeAvatarSvg = (bg, fg, label) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="${bg}"/>
      <circle cx="60" cy="46" r="21" fill="${fg}" fill-opacity="0.92"/>
      <path d="M22 108c4-22 20-34 38-34s34 12 38 34" fill="${fg}" fill-opacity="0.92"/>
      <text x="60" y="54" text-anchor="middle" font-size="22" font-family="sans-serif" font-weight="700" fill="${bg}">${label}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  // Sample inline SVG picture for the default demo chat
  const makeSamplePhotoSvg = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="65%" stop-color="#bae6fd"/>
          <stop offset="100%" stop-color="#fef3c7"/>
        </linearGradient>
      </defs>
      <rect width="640" height="420" fill="url(#sky)"/>
      <circle cx="495" cy="112" r="46" fill="#fde047"/>
      <path d="M0 300 Q120 210 250 280 T500 255 T640 290 L640 420 L0 420 Z" fill="#0284c7" fill-opacity="0.45"/>
      <path d="M0 330 Q180 260 360 325 T640 310 L640 420 L0 420 Z" fill="#0f766e"/>
      <text x="32" y="52" font-family="sans-serif" font-size="26" font-weight="700" fill="#0f172a" fill-opacity="0.82">示例图片 · 点击放大查看</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const DEFAULT_LEFT_AVATAR = makeAvatarSvg("#3B82F6", "#FFFFFF", "对");
  const DEFAULT_RIGHT_AVATAR = makeAvatarSvg("#10B981", "#FFFFFF", "我");
  const SAMPLE_PHOTO = makeSamplePhotoSvg();

  const uid = () => `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const createDefaultConfig = () => ({
    headerTitle: "小青",
    headerSubtitle: "",
    headerColor: "#1E88E5",
    headerTextMode: "auto",
    bgColor: "#EDEDED",
    avatarShape: "circle",
    showTyping: true,
    autoScroll: true,
    exportResolution: "1080",
    exportFps: 30,
    leftProfile: {
      name: "小青",
      avatar: DEFAULT_LEFT_AVATAR,
    },
    rightProfile: {
      name: "我",
      avatar: DEFAULT_RIGHT_AVATAR,
    },
    messages: [
      {
        id: uid(),
        sender: "system",
        type: "text",
        text: "14:20",
        delay: 0.2,
      },
      {
        id: uid(),
        sender: "right",
        type: "text",
        text: "在吗？刚拍了一张图，给你看看",
        delay: 0.8,
      },
      {
        id: uid(),
        sender: "right",
        type: "image",
        text: "点击可放大查看",
        mediaUrl: SAMPLE_PHOTO,
        delay: 1.2,
      },
      {
        id: uid(),
        sender: "left",
        type: "text",
        text: "哇，颜色好好看！你可以在右侧后台自由替换文字、图片、视频和播放时间。",
        delay: 1.6,
        thinkDelay: 1,
      },
      {
        id: uid(),
        sender: "left",
        type: "text",
        text: "顶部栏默认是蓝色，左上角或后台都可以随时调色。",
        delay: 1.5,
        thinkDelay: 1,
      },
    ],
  });

  // Ephemeral runtime map for local Blob object URLs (videos selected from disk)
  const runtimeBlobUrls = new Map();

  let config = loadConfig();
  let editingId = null;
  let draftMedia = { mediaUrl: "", isLocalVideo: false, fileName: "" };

  // Playback state
  let playState = "idle"; // idle | playing | paused | finished
  let shownCount = 0;
  let elapsedSec = 0;
  let playbackTimer = null;
  let typingTimer = null;
  let elapsedTicker = null;
  let lastTickTs = 0;
  let typingActive = false;

  // DOM Elements
  const el = {
    appShell: document.getElementById("appShell"),
    mobileTabs: document.querySelectorAll(".mobile-tab"),
    phoneFrame: document.getElementById("phoneFrame"),
    chatHeader: document.getElementById("chatHeader"),
    headerTitle: document.getElementById("headerTitle"),
    headerSubtitle: document.getElementById("headerSubtitle"),
    chatBody: document.getElementById("chatBody"),
    chatMessages: document.getElementById("chatMessages"),
    chatEmpty: document.getElementById("chatEmpty"),

    playStatusDot: document.getElementById("playStatusDot"),
    playStatusText: document.getElementById("playStatusText"),
    progressText: document.getElementById("progressText"),
    elapsedText: document.getElementById("elapsedText"),
    quickAutoScroll: document.getElementById("quickAutoScroll"),
    quickHeaderColor: document.getElementById("quickHeaderColor"),
    btnPureMode: document.getElementById("btnPureMode"),
    btnExitPure: document.getElementById("btnExitPure"),

    btnPlayPause: document.getElementById("btnPlayPause"),
    playIcon: document.getElementById("playIcon"),
    playPauseLabel: document.getElementById("playPauseLabel"),
    btnReplay: document.getElementById("btnReplay"),
    btnShowAll: document.getElementById("btnShowAll"),
    btnClearScreen: document.getElementById("btnClearScreen"),
    btnExportVideo: document.getElementById("btnExportVideo"),
    exportResSelect: document.getElementById("exportResSelect"),
    exportFpsSelect: document.getElementById("exportFpsSelect"),
    speedSelect: document.getElementById("speedSelect"),

    exportModal: document.getElementById("exportModal"),
    exportCanvas: document.getElementById("exportCanvas"),
    exportFormatNote: document.getElementById("exportFormatNote"),
    exportProgressFill: document.getElementById("exportProgressFill"),
    exportProgressText: document.getElementById("exportProgressText"),
    btnCancelExport: document.getElementById("btnCancelExport"),

    btnExportJson: document.getElementById("btnExportJson"),
    importJsonInput: document.getElementById("importJsonInput"),
    btnResetDemo: document.getElementById("btnResetDemo"),

    cfgHeaderTitle: document.getElementById("cfgHeaderTitle"),
    cfgHeaderSubtitle: document.getElementById("cfgHeaderSubtitle"),
    cfgHeaderColor: document.getElementById("cfgHeaderColor"),
    cfgHeaderColorText: document.getElementById("cfgHeaderColorText"),
    headerSwatches: document.getElementById("headerSwatches"),
    cfgHeaderTextMode: document.getElementById("cfgHeaderTextMode"),
    cfgShowTyping: document.getElementById("cfgShowTyping"),
    cfgBgColor: document.getElementById("cfgBgColor"),
    cfgBgColorText: document.getElementById("cfgBgColorText"),
    cfgAvatarShape: document.getElementById("cfgAvatarShape"),

    leftAvatarPreview: document.getElementById("leftAvatarPreview"),
    rightAvatarPreview: document.getElementById("rightAvatarPreview"),
    cfgLeftName: document.getElementById("cfgLeftName"),
    cfgRightName: document.getElementById("cfgRightName"),
    leftAvatarFile: document.getElementById("leftAvatarFile"),
    rightAvatarFile: document.getElementById("rightAvatarFile"),
    cfgLeftAvatarUrl: document.getElementById("cfgLeftAvatarUrl"),
    cfgRightAvatarUrl: document.getElementById("cfgRightAvatarUrl"),
    btnResetLeftAvatar: document.getElementById("btnResetLeftAvatar"),
    btnResetRightAvatar: document.getElementById("btnResetRightAvatar"),

    msgFormTitle: document.getElementById("msgFormTitle"),
    btnCancelEdit: document.getElementById("btnCancelEdit"),
    messageForm: document.getElementById("messageForm"),
    msgSender: document.getElementById("msgSender"),
    msgTypeField: document.getElementById("msgTypeField"),
    msgType: document.getElementById("msgType"),
    msgDelay: document.getElementById("msgDelay"),
    msgThinkDelayGroup: document.getElementById("msgThinkDelayGroup"),
    msgThinkDelay: document.getElementById("msgThinkDelay"),
    msgTextGroup: document.getElementById("msgTextGroup"),
    msgTextLabel: document.getElementById("msgTextLabel"),
    msgText: document.getElementById("msgText"),
    msgFileGroup: document.getElementById("msgFileGroup"),
    msgRealFileInput: document.getElementById("msgRealFileInput"),
    msgFileName: document.getElementById("msgFileName"),
    msgFileSize: document.getElementById("msgFileSize"),
    msgMediaGroup: document.getElementById("msgMediaGroup"),
    msgMediaLabel: document.getElementById("msgMediaLabel"),
    msgUploadBtnText: document.getElementById("msgUploadBtnText"),
    msgMediaFile: document.getElementById("msgMediaFile"),
    msgMediaUrl: document.getElementById("msgMediaUrl"),
    msgMediaHint: document.getElementById("msgMediaHint"),
    msgMediaThumbWrap: document.getElementById("msgMediaThumbWrap"),
    editorMediaPreview: document.getElementById("editorMediaPreview"),
    msgVideoExtra: document.getElementById("msgVideoExtra"),
    msgVideoCaption: document.getElementById("msgVideoCaption"),
    msgVideoPoster: document.getElementById("msgVideoPoster"),
    msgAutoOpenInExport: document.getElementById("msgAutoOpenInExport"),
    btnSubmitMsg: document.getElementById("btnSubmitMsg"),

    msgCount: document.getElementById("msgCount"),
    timelineTotal: document.getElementById("timelineTotal"),
    messageList: document.getElementById("messageList"),

    imageLightbox: document.getElementById("imageLightbox"),
    closeImageLightbox: document.getElementById("closeImageLightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCaption: document.getElementById("lightboxCaption"),

    videoModal: document.getElementById("videoModal"),
    closeVideoModal: document.getElementById("closeVideoModal"),
    modalVideo: document.getElementById("modalVideo"),
    videoModalCaption: document.getElementById("videoModalCaption"),

    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2400);
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultConfig();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.messages)) return createDefaultConfig();
      const normalizedMessages = parsed.messages.map((m) => {
        if (m && m.sender === "left" && m.thinkDelay === undefined) {
          return { ...m, thinkDelay: 1 };
        }
        return m;
      });
      return {
        ...createDefaultConfig(),
        ...parsed,
        messages: normalizedMessages,
        leftProfile: { ...createDefaultConfig().leftProfile, ...(parsed.leftProfile || {}) },
        rightProfile: { ...createDefaultConfig().rightProfile, ...(parsed.rightProfile || {}) },
      };
    } catch {
      return createDefaultConfig();
    }
  }

  function saveConfig() {
    try {
      const serializable = {
        ...config,
        messages: config.messages.map((m) => {
          const copy = { ...m };
          // Don't persist dead blob: URLs across sessions
          if (typeof copy.mediaUrl === "string" && copy.mediaUrl.startsWith("blob:")) {
            copy.mediaUrl = "";
            copy.needsReupload = true;
          }
          return copy;
        }),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      showToast("本地缓存空间已满，建议使用外链或导出 JSON 保存");
    }
  }

  function isValidHex(color) {
    return /^#[0-9a-fA-F]{6}$/.test(color);
  }

  function getContrastTextColor(hex) {
    if (!isValidHex(hex)) return "#ffffff";
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.65 ? "#191919" : "#ffffff";
  }

  function formatSec(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
  }

  function formatFileSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n}B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}K`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)}M`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(1)}G`;
  }

  function getFileBadgeInfo(fileName) {
    const ext = String(fileName || "").split(".").pop().trim().toLowerCase();
    if (ext === "pdf") return { label: "PDF", bg: "#EA4335" };
    if (["doc", "docx", "wps"].includes(ext)) return { label: "W", bg: "#2B7DE9" };
    if (["xls", "xlsx", "csv"].includes(ext)) return { label: "X", bg: "#1E8E3E" };
    if (["ppt", "pptx"].includes(ext)) return { label: "P", bg: "#E67E22" };
    if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return { label: "ZIP", bg: "#F59E0B" };
    if (["txt", "md", "json"].includes(ext)) return { label: "TXT", bg: "#64748B" };
    if (["mp3", "wav", "m4a", "flac"].includes(ext)) return { label: "音频", bg: "#8B5CF6" };
    return { label: (ext && ext.length <= 4 ? ext.toUpperCase() : "FILE"), bg: "#64748B" };
  }

  function getSpeed() {
    return Math.max(0.25, Number(el.speedSelect.value) || 1);
  }

  function getTotalDuration() {
    return config.messages.reduce((sum, m) => {
      const think = m.sender === "left" ? (Number(m.thinkDelay) || 0) : 0;
      return sum + think + (Number(m.delay) || 0);
    }, 0);
  }

  function getEffectiveMediaUrl(msg) {
    if (runtimeBlobUrls.has(msg.id)) {
      return runtimeBlobUrls.get(msg.id);
    }
    return msg.mediaUrl || "";
  }

  // Apply header / background / avatars to phone preview
  function applyAppearance() {
    const headerBg = isValidHex(config.headerColor) ? config.headerColor : "#1E88E5";
    const chatBg = isValidHex(config.bgColor) ? config.bgColor : "#EDEDED";
    let headerFg = "#ffffff";
    if (config.headerTextMode === "light") headerFg = "#ffffff";
    else if (config.headerTextMode === "dark") headerFg = "#191919";
    else headerFg = getContrastTextColor(headerBg);

    document.documentElement.style.setProperty("--header-bg", headerBg);
    document.documentElement.style.setProperty("--header-fg", headerFg);
    document.documentElement.style.setProperty("--chat-bg", chatBg);

    el.headerTitle.textContent = config.headerTitle || "未命名";
    if (config.headerSubtitle && config.headerSubtitle.trim()) {
      el.headerSubtitle.textContent = config.headerSubtitle.trim();
      el.headerSubtitle.hidden = false;
    } else {
      el.headerSubtitle.hidden = true;
    }

    el.phoneFrame.classList.toggle("avatar-rounded", config.avatarShape === "rounded");

    el.leftAvatarPreview.innerHTML = `<img src="${escapeAttr(config.leftProfile.avatar || DEFAULT_LEFT_AVATAR)}" alt="对方头像" />`;
    el.rightAvatarPreview.innerHTML = `<img src="${escapeAttr(config.rightProfile.avatar || DEFAULT_RIGHT_AVATAR)}" alt="我方头像" />`;
  }

  function syncEditorInputsFromConfig() {
    el.cfgHeaderTitle.value = config.headerTitle || "";
    el.cfgHeaderSubtitle.value = config.headerSubtitle || "";
    el.cfgHeaderColor.value = isValidHex(config.headerColor) ? config.headerColor : "#1E88E5";
    el.cfgHeaderColorText.value = el.cfgHeaderColor.value.toUpperCase();
    el.quickHeaderColor.value = el.cfgHeaderColor.value;
    el.cfgHeaderTextMode.value = config.headerTextMode || "auto";
    el.cfgShowTyping.checked = Boolean(config.showTyping);
    el.quickAutoScroll.checked = Boolean(config.autoScroll);
    el.exportResSelect.value = String(config.exportResolution || "1080");
    el.exportFpsSelect.value = String(config.exportFps || 30);
    el.cfgBgColor.value = isValidHex(config.bgColor) ? config.bgColor : "#EDEDED";
    el.cfgBgColorText.value = el.cfgBgColor.value.toUpperCase();
    el.cfgAvatarShape.value = config.avatarShape || "circle";

    el.cfgLeftName.value = config.leftProfile.name || "";
    el.cfgRightName.value = config.rightProfile.name || "";
    el.cfgLeftAvatarUrl.value = config.leftProfile.avatar && !config.leftProfile.avatar.startsWith("data:") ? config.leftProfile.avatar : "";
    el.cfgRightAvatarUrl.value = config.rightProfile.avatar && !config.rightProfile.avatar.startsWith("data:") ? config.rightProfile.avatar : "";
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Create message DOM element inside phone preview
  function buildChatMessageEl(msg) {
    if (msg.sender === "system") {
      const div = document.createElement("div");
      div.className = "msg-system";
      div.dataset.id = msg.id;
      div.textContent = msg.text || "时间提示";
      return div;
    }

    const row = document.createElement("div");
    row.className = `msg-row ${msg.sender === "right" ? "right" : "left"}`;
    row.dataset.id = msg.id;

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    const avatarSrc = msg.sender === "right"
      ? (config.rightProfile.avatar || DEFAULT_RIGHT_AVATAR)
      : (config.leftProfile.avatar || DEFAULT_LEFT_AVATAR);
    const img = document.createElement("img");
    img.src = avatarSrc;
    img.alt = msg.sender === "right" ? (config.rightProfile.name || "我") : (config.leftProfile.name || "对方");
    avatar.appendChild(img);

    const wrap = document.createElement("div");
    wrap.className = "msg-bubble-wrap";

    const bubble = document.createElement("div");
    const mediaUrl = getEffectiveMediaUrl(msg);

    if (msg.type === "image") {
      bubble.className = "msg-bubble is-media";
      const card = document.createElement("div");
      card.className = "msg-media-card";
      if (mediaUrl) {
        const pic = document.createElement("img");
        pic.src = mediaUrl;
        pic.alt = msg.text || "聊天图片";
        card.appendChild(pic);
        card.addEventListener("click", () => openImageLightbox(mediaUrl, msg.text || ""));
      } else {
        card.innerHTML = `<div style="padding:20px 14px;color:#fff;font-size:12px;">图片未设置</div>`;
      }
      bubble.appendChild(card);
    } else if (msg.type === "video") {
      bubble.className = "msg-bubble is-media";
      const card = document.createElement("div");
      card.className = "msg-media-card";
      if (mediaUrl) {
        if (msg.posterUrl) {
          const poster = document.createElement("img");
          poster.src = msg.posterUrl;
          poster.alt = msg.text || "视频封面";
          card.appendChild(poster);
        } else {
          const previewVid = document.createElement("video");
          previewVid.src = mediaUrl;
          previewVid.muted = true;
          previewVid.playsInline = true;
          previewVid.preload = "metadata";
          card.appendChild(previewVid);
        }

        const overlay = document.createElement("div");
        overlay.className = "video-overlay";
        overlay.innerHTML = `<div class="video-play-circle">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
        </div>`;
        card.appendChild(overlay);

        const badgeBar = document.createElement("div");
        badgeBar.className = "video-badge-bar";
        badgeBar.innerHTML = `<span class="video-caption-chip">${escapeAttr(msg.text || "视频")}</span><span>点击播放</span>`;
        card.appendChild(badgeBar);

        card.addEventListener("click", () => openVideoModal(mediaUrl, msg.text || ""));
      } else {
        card.innerHTML = `<div style="padding:20px 14px;color:#fff;font-size:12px;">视频未设置或需重新上传</div>`;
      }
      bubble.appendChild(card);
    } else if (msg.type === "file") {
      bubble.className = "msg-bubble is-file";
      const fileName = msg.fileName || msg.text || "未命名文件";
      const fileSize = msg.fileSize || "";
      const badge = getFileBadgeInfo(fileName);
      const card = document.createElement("div");
      card.className = "msg-file-card";
      card.innerHTML = `
        <div class="msg-file-info">
          <div class="msg-file-name">${escapeAttr(fileName)}</div>
          <div class="msg-file-size">${escapeAttr(fileSize)}</div>
        </div>
        <div class="msg-file-badge" style="background:${badge.bg}">${escapeAttr(badge.label)}</div>
      `;
      bubble.appendChild(card);
    } else {
      bubble.className = "msg-bubble is-text";
      bubble.textContent = msg.text || "";
    }

    wrap.appendChild(bubble);
    row.appendChild(avatar);
    row.appendChild(wrap);
    return row;
  }

  function buildTypingRow() {
    const row = document.createElement("div");
    row.className = "msg-row left";
    row.id = "typingIndicatorRow";

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    const img = document.createElement("img");
    img.src = config.leftProfile.avatar || DEFAULT_LEFT_AVATAR;
    img.alt = "正在输入";
    avatar.appendChild(img);

    const bubble = document.createElement("div");
    bubble.className = "typing-bubble";
    bubble.innerHTML = `<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>`;

    row.appendChild(avatar);
    row.appendChild(bubble);
    return row;
  }

  function renderPreviewMessages(count) {
    const prevScrollTop = el.chatBody.scrollTop;
    const shouldStick = Boolean(config.autoScroll) && isChatNearBottom();
    el.chatMessages.innerHTML = "";
    const safeCount = Math.max(0, Math.min(count, config.messages.length));
    for (let i = 0; i < safeCount; i++) {
      el.chatMessages.appendChild(buildChatMessageEl(config.messages[i]));
    }
    if (typingActive) {
      el.chatMessages.appendChild(buildTypingRow());
    }
    el.chatEmpty.hidden = safeCount > 0 || typingActive;
    if (shouldStick) {
      scrollChatToBottom();
    } else {
      el.chatBody.scrollTop = prevScrollTop;
    }
    updateStatusUI();
    highlightActiveTimelineItem();
  }

  function isChatNearBottom(threshold = 90) {
    const distance = el.chatBody.scrollHeight - el.chatBody.scrollTop - el.chatBody.clientHeight;
    return distance <= threshold;
  }

  function scrollChatToBottom() {
    requestAnimationFrame(() => {
      el.chatBody.scrollTop = el.chatBody.scrollHeight;
    });
  }

  function maybeAutoScroll(wasNearBottom) {
    if (!config.autoScroll || !wasNearBottom) return;
    scrollChatToBottom();
  }

  function updateStatusUI() {
    const total = config.messages.length;
    el.progressText.textContent = `${shownCount} / ${total}`;
    el.elapsedText.textContent = formatSec(elapsedSec);

    el.playStatusDot.className = "status-dot";
    if (playState === "playing") {
      el.playStatusDot.classList.add("playing");
      el.playStatusText.textContent = "播放中";
      el.playPauseLabel.textContent = "暂停";
      el.playIcon.innerHTML = `<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>`;
    } else if (playState === "paused") {
      el.playStatusDot.classList.add("paused");
      el.playStatusText.textContent = "已暂停";
      el.playPauseLabel.textContent = "继续播放";
      el.playIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
    } else if (playState === "finished") {
      el.playStatusText.textContent = "播放完成";
      el.playPauseLabel.textContent = "重新播放";
      el.playIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
    } else {
      el.playStatusText.textContent = "待播放";
      el.playPauseLabel.textContent = "播放";
      el.playIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
    }
  }

  function clearTimers() {
    if (playbackTimer) {
      clearTimeout(playbackTimer);
      playbackTimer = null;
    }
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    if (elapsedTicker) {
      clearInterval(elapsedTicker);
      elapsedTicker = null;
    }
    typingActive = false;
    const tRow = document.getElementById("typingIndicatorRow");
    if (tRow) tRow.remove();
  }

  function startElapsedTicker() {
    lastTickTs = performance.now();
    elapsedTicker = setInterval(() => {
      if (playState !== "playing") return;
      const now = performance.now();
      elapsedSec += ((now - lastTickTs) / 1000) * getSpeed();
      lastTickTs = now;
      el.elapsedText.textContent = formatSec(elapsedSec);
    }, 100);
  }

  function scheduleNextMessage() {
    if (playState !== "playing") return;
    if (shownCount >= config.messages.length) {
      clearTimers();
      playState = "finished";
      updateStatusUI();
      return;
    }

    const nextMsg = config.messages[shownCount];
    const speed = getSpeed();
    const rawDelayMs = Math.max(0, (Number(nextMsg.delay) || 0) * 1000);
    const rawThinkMs = nextMsg.sender === "left"
      ? Math.max(0, (Number(nextMsg.thinkDelay) || 0) * 1000)
      : 0;
    const scaledThinkMs = rawThinkMs / speed;
    const scaledDelayMs = rawDelayMs / speed;
    const totalWaitMs = scaledThinkMs + scaledDelayMs;

    // Sequential timing: wait blank for thinkDelay, THEN show typing indicator for delay, THEN show message
    const shouldShowTyping = config.showTyping && nextMsg.sender === "left" && scaledDelayMs >= 150;

    if (shouldShowTyping) {
      const showTypingNow = () => {
        if (playState !== "playing") return;
        typingActive = true;
        if (!document.getElementById("typingIndicatorRow")) {
          const wasNear = isChatNearBottom();
          el.chatMessages.appendChild(buildTypingRow());
          el.chatEmpty.hidden = true;
          maybeAutoScroll(wasNear);
        }
      };
      if (scaledThinkMs <= 20) {
        showTypingNow();
      } else {
        typingTimer = setTimeout(showTypingNow, scaledThinkMs);
      }
    }

    playbackTimer = setTimeout(() => {
      if (playState !== "playing") return;
      if (typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
      }
      const wasNear = isChatNearBottom();
      const tRow = document.getElementById("typingIndicatorRow");
      const msgEl = buildChatMessageEl(nextMsg);

      if (tRow && nextMsg.sender === "left") {
        // Reuse typing row in place so the avatar never blinks or flashes
        msgEl.classList.add("from-typing");
        const oldBubble = tRow.querySelector(".typing-bubble");
        const newWrap = msgEl.querySelector(".msg-bubble-wrap");
        if (oldBubble && newWrap) {
          tRow.replaceChild(newWrap, oldBubble);
          tRow.removeAttribute("id");
          tRow.dataset.id = nextMsg.id;
          tRow.classList.add("from-typing");
        } else {
          tRow.replaceWith(msgEl);
        }
      } else {
        if (tRow) tRow.remove();
        el.chatMessages.appendChild(msgEl);
      }

      typingActive = false;
      el.chatEmpty.hidden = true;
      shownCount += 1;
      maybeAutoScroll(wasNear);
      updateStatusUI();
      highlightActiveTimelineItem();
      scheduleNextMessage();
    }, totalWaitMs);
  }

  function startPlayback(fromStart = false) {
    if (config.messages.length === 0) {
      showToast("请先在后台添加至少一条消息");
      return;
    }
    clearTimers();
    if (fromStart || playState === "finished" || shownCount >= config.messages.length) {
      shownCount = 0;
      elapsedSec = 0;
      el.chatMessages.innerHTML = "";
    }
    playState = "playing";
    el.chatEmpty.hidden = true;
    updateStatusUI();
    highlightActiveTimelineItem();
    startElapsedTicker();
    scheduleNextMessage();
  }

  function pausePlayback() {
    if (playState !== "playing") return;
    clearTimers();
    playState = "paused";
    updateStatusUI();
  }

  function showAllMessages() {
    clearTimers();
    shownCount = config.messages.length;
    elapsedSec = getTotalDuration();
    playState = shownCount > 0 ? "finished" : "idle";
    renderPreviewMessages(shownCount);
  }

  function clearScreen() {
    clearTimers();
    shownCount = 0;
    elapsedSec = 0;
    playState = "idle";
    renderPreviewMessages(0);
  }

  // Lightbox & Video Modal
  function openImageLightbox(src, caption) {
    el.lightboxImg.classList.remove("is-zoomed");
    el.lightboxImg.src = src;
    if (caption) {
      el.lightboxCaption.textContent = caption;
      el.lightboxCaption.hidden = false;
    } else {
      el.lightboxCaption.hidden = true;
    }
    el.imageLightbox.hidden = false;
  }

  function closeImageLightbox() {
    el.imageLightbox.hidden = true;
    el.lightboxImg.classList.remove("is-zoomed");
    el.lightboxImg.src = "";
  }

  function openVideoModal(src, caption) {
    el.modalVideo.src = src;
    if (caption) {
      el.videoModalCaption.textContent = caption;
      el.videoModalCaption.hidden = false;
    } else {
      el.videoModalCaption.hidden = true;
    }
    el.videoModal.hidden = false;
    el.modalVideo.play().catch(() => {});
  }

  function closeVideoModal() {
    el.modalVideo.pause();
    el.modalVideo.removeAttribute("src");
    el.modalVideo.load();
    el.videoModal.hidden = true;
  }

  // Editor Timeline List Rendering
  function highlightActiveTimelineItem() {
    const items = el.messageList.querySelectorAll(".msg-item");
    items.forEach((node, idx) => {
      node.classList.toggle("is-active", idx === shownCount - 1 && shownCount > 0);
      node.classList.toggle("is-editing", node.dataset.id === editingId);
    });
  }

  function renderTimelineList() {
    el.msgCount.textContent = String(config.messages.length);
    const total = getTotalDuration();
    el.timelineTotal.textContent = `总时长 ${total.toFixed(1)} 秒`;
    el.messageList.innerHTML = "";

    if (config.messages.length === 0) {
      el.messageList.innerHTML = `<div class="empty-list-hint">暂无消息，请在上方添加文字、图片、视频或时间提示。</div>`;
      return;
    }

    let cumulative = 0;
    let draggedId = null;

    config.messages.forEach((msg, idx) => {
      const thinkSec = msg.sender === "left" ? (Number(msg.thinkDelay) || 0) : 0;
      cumulative += thinkSec + (Number(msg.delay) || 0);
      const item = document.createElement("div");
      item.className = "msg-item";
      item.dataset.id = msg.id;
      item.draggable = true;
      item.title = "按住拖动可调整消息顺序";

      const handle = document.createElement("div");
      handle.className = "drag-handle";
      handle.textContent = "⋮⋮";
      handle.setAttribute("aria-hidden", "true");

      const senderLabel = msg.sender === "right" ? "我方" : msg.sender === "left" ? "对方" : "时间";
      const metaCol = document.createElement("div");
      metaCol.className = "msg-item-meta-col";
      metaCol.innerHTML = `
        <span class="sender-tag ${msg.sender}">${senderLabel}</span>
        <span class="msg-item-time">+${(Number(msg.delay) || 0).toFixed(1)}s</span>
      `;

      const body = document.createElement("div");
      body.className = "msg-item-body";
      const mediaUrl = getEffectiveMediaUrl(msg);
      if ((msg.type === "image" || msg.type === "video") && mediaUrl) {
        if (msg.type === "image") {
          const thumb = document.createElement("img");
          thumb.className = "msg-item-thumb";
          thumb.src = mediaUrl;
          thumb.alt = "";
          body.appendChild(thumb);
        } else {
          const thumb = document.createElement("video");
          thumb.className = "msg-item-thumb";
          thumb.src = mediaUrl;
          thumb.muted = true;
          thumb.preload = "metadata";
          body.appendChild(thumb);
        }
      }

      const textWrap = document.createElement("div");
      textWrap.className = "msg-item-text-wrap";
      const typeLabel = msg.sender === "system" ? "时间条" : msg.type === "image" ? "图片" : msg.type === "video" ? "视频" : msg.type === "file" ? "文件" : "文字";
      const summaryText = msg.type === "text"
        ? (msg.text || "(空文字)")
        : msg.type === "file"
          ? `[文件] ${msg.fileName || msg.text || "未命名文件"}${msg.fileSize ? ` (${msg.fileSize})` : ""}`
          : `[${typeLabel}] ${msg.text || (mediaUrl ? "已设置媒体" : "待上传/填写链接")}`;
      const thinkBadge = msg.sender === "left" && Number(msg.thinkDelay) > 0
        ? ` · 先空白 ${Number(msg.thinkDelay).toFixed(1)}s`
        : "";
      const openBadge = (msg.type === "image" || msg.type === "video") && msg.autoOpenInExport
        ? " · 导出点开"
        : "";
      textWrap.innerHTML = `
        <div class="msg-item-summary">${escapeAttr(summaryText)}</div>
        <div class="msg-item-sub">第 ${idx + 1} 条 · 累计 ${formatSec(cumulative)}${thinkBadge}${openBadge}${msg.needsReupload && !runtimeBlobUrls.has(msg.id) ? " · 需重新选择本地视频" : ""}</div>
      `;
      body.appendChild(textWrap);

      const actions = document.createElement("div");
      actions.className = "msg-item-actions";

      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.className = "icon-action";
      btnEdit.textContent = "编辑";
      btnEdit.addEventListener("click", (e) => {
        e.stopPropagation();
        startEditMessage(msg.id);
      });

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "icon-action delete";
      btnDel.textContent = "删除";
      btnDel.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteMessage(msg.id);
      });

      // Drag-and-drop events
      item.addEventListener("dragstart", (e) => {
        draggedId = msg.id;
        item.classList.add("is-dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", msg.id);
      });

      item.addEventListener("dragend", () => {
        draggedId = null;
        item.classList.remove("is-dragging");
        el.messageList.querySelectorAll(".msg-item").forEach((n) => {
          n.classList.remove("drop-before", "drop-after");
        });
      });

      item.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (!draggedId || draggedId === msg.id) return;
        const rect = item.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        el.messageList.querySelectorAll(".msg-item").forEach((n) => {
          if (n !== item) n.classList.remove("drop-before", "drop-after");
        });
        item.classList.toggle("drop-after", isAfter);
        item.classList.toggle("drop-before", !isAfter);
      });

      item.addEventListener("dragleave", () => {
        item.classList.remove("drop-before", "drop-after");
      });

      item.addEventListener("drop", (e) => {
        e.preventDefault();
        const srcId = draggedId || e.dataTransfer.getData("text/plain");
        item.classList.remove("drop-before", "drop-after");
        if (!srcId || srcId === msg.id) return;
        const fromIdx = config.messages.findIndex((m) => m.id === srcId);
        let toIdx = config.messages.findIndex((m) => m.id === msg.id);
        if (fromIdx === -1 || toIdx === -1) return;
        const rect = item.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        const [moved] = config.messages.splice(fromIdx, 1);
        if (fromIdx < toIdx) toIdx -= 1;
        const insertIdx = isAfter ? toIdx + 1 : toIdx;
        config.messages.splice(insertIdx, 0, moved);
        saveConfig();
        renderTimelineList();
        if (playState !== "playing") {
          renderPreviewMessages(Math.min(shownCount, config.messages.length));
        }
      });

      actions.append(btnEdit, btnDel);
      item.append(handle, metaCol, body, actions);
      el.messageList.appendChild(item);
    });

    highlightActiveTimelineItem();
  }

  function moveMessage(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= config.messages.length) return;
    const [item] = config.messages.splice(index, 1);
    config.messages.splice(target, 0, item);
    saveConfig();
    renderTimelineList();
    if (playState !== "playing") {
      renderPreviewMessages(Math.min(shownCount, config.messages.length));
    }
  }

  function deleteMessage(id) {
    config.messages = config.messages.filter((m) => m.id !== id);
    runtimeBlobUrls.delete(id);
    if (editingId === id) resetMessageForm();
    shownCount = Math.min(shownCount, config.messages.length);
    saveConfig();
    renderTimelineList();
    renderPreviewMessages(shownCount);
    showToast("已删除该条消息");
  }

  function updateFormVisibility() {
    const sender = el.msgSender.value;
    const isSystem = sender === "system";
    el.msgTypeField.hidden = isSystem;
    el.msgThinkDelayGroup.hidden = sender !== "left";
    if (isSystem) {
      el.msgType.value = "text";
    }
    const type = el.msgType.value;

    el.msgTextGroup.hidden = type !== "text";
    el.msgTextLabel.textContent = isSystem ? "时间提示文字" : "文字内容";
    el.msgText.placeholder = isSystem ? "例如：14:25 或 昨天 21:03" : "输入聊天文字（支持换行）";

    el.msgFileGroup.hidden = type !== "file";
    el.msgMediaGroup.hidden = type !== "image" && type !== "video";
    el.msgVideoExtra.hidden = type !== "video";

    if (type === "image") {
      el.msgMediaLabel.textContent = "图片来源";
      el.msgUploadBtnText.textContent = "选择本地图片";
      el.msgMediaFile.accept = "image/*";
      el.msgMediaHint.textContent = "支持 JPG / PNG / GIF / WebP；上传图片会自动压缩后保存在浏览器中。";
    } else if (type === "video") {
      el.msgMediaLabel.textContent = "视频来源";
      el.msgUploadBtnText.textContent = "选择本地视频";
      el.msgMediaFile.accept = "video/*";
      el.msgMediaHint.textContent = "支持 MP4 / WebM / MOV；本地视频流畅保存在当前页面会话中，也支持填网络视频直链。";
    }
    renderDraftMediaPreview();
  }

  function renderDraftMediaPreview() {
    const type = el.msgType.value;
    const url = draftMedia.mediaUrl || el.msgMediaUrl.value.trim();
    if ((type !== "image" && type !== "video") || !url) {
      el.msgMediaThumbWrap.hidden = true;
      el.editorMediaPreview.innerHTML = "";
      return;
    }
    el.msgMediaThumbWrap.hidden = false;
    el.editorMediaPreview.innerHTML = "";
    if (type === "image") {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "预览";
      el.editorMediaPreview.appendChild(img);
    } else {
      const vid = document.createElement("video");
      vid.src = url;
      vid.muted = true;
      vid.controls = true;
      vid.preload = "metadata";
      el.editorMediaPreview.appendChild(vid);
    }
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "btn btn-sm btn-ghost";
    clearBtn.textContent = "移除";
    clearBtn.addEventListener("click", () => {
      draftMedia = { mediaUrl: "", isLocalVideo: false, fileName: "" };
      el.msgMediaUrl.value = "";
      el.msgMediaFile.value = "";
      renderDraftMediaPreview();
    });
    el.editorMediaPreview.appendChild(clearBtn);
  }

  function resetMessageForm() {
    editingId = null;
    draftMedia = { mediaUrl: "", isLocalVideo: false, fileName: "" };
    el.msgFormTitle.textContent = "添加消息";
    el.btnSubmitMsg.textContent = "添加到列表";
    el.btnCancelEdit.hidden = true;
    el.msgText.value = "";
    el.msgDelay.value = "1.2";
    el.msgThinkDelay.value = "1";
    el.msgMediaUrl.value = "";
    el.msgMediaFile.value = "";
    el.msgVideoCaption.value = "";
    el.msgVideoPoster.value = "";
    el.msgRealFileInput.value = "";
    el.msgFileName.value = "";
    el.msgFileSize.value = "";
    el.msgAutoOpenInExport.checked = false;
    updateFormVisibility();
    highlightActiveTimelineItem();
  }

  function startEditMessage(id) {
    const msg = config.messages.find((m) => m.id === id);
    if (!msg) return;
    editingId = msg.id;
    el.msgFormTitle.textContent = "编辑消息";
    el.btnSubmitMsg.textContent = "保存修改";
    el.btnCancelEdit.hidden = false;

    el.msgSender.value = msg.sender;
    el.msgType.value = msg.type || "text";
    el.msgDelay.value = String(Number(msg.delay) ?? 1.2);
    el.msgThinkDelay.value = String(Number(msg.thinkDelay) || 0);
    el.msgText.value = msg.type === "text" ? (msg.text || "") : "";
    el.msgVideoCaption.value = msg.type === "video" ? (msg.text || "") : "";
    el.msgVideoPoster.value = msg.posterUrl || "";
    el.msgFileName.value = msg.type === "file" ? (msg.fileName || msg.text || "") : "";
    el.msgFileSize.value = msg.type === "file" ? (msg.fileSize || "") : "";
    el.msgAutoOpenInExport.checked = Boolean(msg.autoOpenInExport);

    const effectiveUrl = getEffectiveMediaUrl(msg);
    draftMedia = {
      mediaUrl: effectiveUrl,
      isLocalVideo: msg.type === "video" && runtimeBlobUrls.has(msg.id),
      fileName: "",
    };
    el.msgMediaUrl.value = effectiveUrl && !effectiveUrl.startsWith("data:") && !effectiveUrl.startsWith("blob:")
      ? effectiveUrl
      : "";

    updateFormVisibility();
    highlightActiveTimelineItem();
    el.msgFormTitle.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Compress uploaded image slightly so localStorage doesn't overflow easily
  function readAndCompressImage(file, maxDim = 960, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("读取图片失败"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result); // fallback for animated GIF/SVG
        img.onload = () => {
          if (file.type === "image/gif" || file.type === "image/svg+xml") {
            resolve(reader.result);
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function syncHeaderColor(colorValue) {
    if (!isValidHex(colorValue)) return;
    config.headerColor = colorValue.toUpperCase();
    el.cfgHeaderColor.value = config.headerColor;
    el.cfgHeaderColorText.value = config.headerColor;
    el.quickHeaderColor.value = config.headerColor;
    applyAppearance();
    saveConfig();
  }

  function syncBgColor(colorValue) {
    if (!isValidHex(colorValue)) return;
    config.bgColor = colorValue.toUpperCase();
    el.cfgBgColor.value = config.bgColor;
    el.cfgBgColorText.value = config.bgColor;
    applyAppearance();
    saveConfig();
  }

  function bindEvents() {
    // Mobile tab switching
    el.mobileTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        el.appShell.dataset.mobileTab = tab;
        el.mobileTabs.forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    // Pure recording/preview mode
    const togglePure = (force) => {
      const next = typeof force === "boolean" ? force : !el.appShell.classList.contains("pure-mode");
      el.appShell.classList.toggle("pure-mode", next);
      if (next) showToast("已进入纯净预览模式，按 H 或点击右上角返回后台");
    };
    el.btnPureMode.addEventListener("click", () => togglePure(true));
    el.btnExitPure.addEventListener("click", () => togglePure(false));

    // Playback buttons
    el.btnPlayPause.addEventListener("click", () => {
      if (playState === "playing") pausePlayback();
      else startPlayback(playState === "finished");
    });
    el.btnReplay.addEventListener("click", () => startPlayback(true));
    el.btnShowAll.addEventListener("click", showAllMessages);
    el.btnClearScreen.addEventListener("click", clearScreen);

    // Header & appearance settings
    el.cfgHeaderTitle.addEventListener("input", () => {
      config.headerTitle = el.cfgHeaderTitle.value;
      applyAppearance();
      saveConfig();
    });
    el.cfgHeaderSubtitle.addEventListener("input", () => {
      config.headerSubtitle = el.cfgHeaderSubtitle.value;
      applyAppearance();
      saveConfig();
    });
    el.quickHeaderColor.addEventListener("input", (e) => syncHeaderColor(e.target.value));
    el.cfgHeaderColor.addEventListener("input", (e) => syncHeaderColor(e.target.value));
    el.cfgHeaderColorText.addEventListener("input", (e) => {
      const v = e.target.value.trim();
      if (isValidHex(v)) syncHeaderColor(v);
    });
    el.headerSwatches.addEventListener("click", (e) => {
      const btn = e.target.closest(".swatch");
      if (btn && btn.dataset.color) syncHeaderColor(btn.dataset.color);
    });
    el.cfgHeaderTextMode.addEventListener("change", () => {
      config.headerTextMode = el.cfgHeaderTextMode.value;
      applyAppearance();
      saveConfig();
    });
    el.cfgShowTyping.addEventListener("change", () => {
      config.showTyping = el.cfgShowTyping.checked;
      saveConfig();
    });
    el.cfgBgColor.addEventListener("input", (e) => syncBgColor(e.target.value));
    el.cfgBgColorText.addEventListener("input", (e) => {
      const v = e.target.value.trim();
      if (isValidHex(v)) syncBgColor(v);
    });
    el.cfgAvatarShape.addEventListener("change", () => {
      config.avatarShape = el.cfgAvatarShape.value;
      applyAppearance();
      saveConfig();
    });

    // Profiles
    el.cfgLeftName.addEventListener("input", () => {
      config.leftProfile.name = el.cfgLeftName.value;
      saveConfig();
    });
    el.cfgRightName.addEventListener("input", () => {
      config.rightProfile.name = el.cfgRightName.value;
      saveConfig();
    });

    el.leftAvatarFile.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      config.leftProfile.avatar = await readAndCompressImage(file, 256, 0.85);
      el.cfgLeftAvatarUrl.value = "";
      applyAppearance();
      renderPreviewMessages(shownCount);
      saveConfig();
      showToast("已更新对方头像");
    });
    el.rightAvatarFile.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      config.rightProfile.avatar = await readAndCompressImage(file, 256, 0.85);
      el.cfgRightAvatarUrl.value = "";
      applyAppearance();
      renderPreviewMessages(shownCount);
      saveConfig();
      showToast("已更新我方头像");
    });

    el.cfgLeftAvatarUrl.addEventListener("input", () => {
      const url = el.cfgLeftAvatarUrl.value.trim();
      config.leftProfile.avatar = url || DEFAULT_LEFT_AVATAR;
      applyAppearance();
      renderPreviewMessages(shownCount);
      saveConfig();
    });
    el.cfgRightAvatarUrl.addEventListener("input", () => {
      const url = el.cfgRightAvatarUrl.value.trim();
      config.rightProfile.avatar = url || DEFAULT_RIGHT_AVATAR;
      applyAppearance();
      renderPreviewMessages(shownCount);
      saveConfig();
    });

    el.btnResetLeftAvatar.addEventListener("click", () => {
      config.leftProfile.avatar = DEFAULT_LEFT_AVATAR;
      el.cfgLeftAvatarUrl.value = "";
      el.leftAvatarFile.value = "";
      applyAppearance();
      renderPreviewMessages(shownCount);
      saveConfig();
    });
    el.btnResetRightAvatar.addEventListener("click", () => {
      config.rightProfile.avatar = DEFAULT_RIGHT_AVATAR;
      el.cfgRightAvatarUrl.value = "";
      el.rightAvatarFile.value = "";
      applyAppearance();
      renderPreviewMessages(shownCount);
      saveConfig();
    });

    // Message form
    el.msgSender.addEventListener("change", updateFormVisibility);
    el.msgType.addEventListener("change", () => {
      draftMedia = { mediaUrl: "", isLocalVideo: false, fileName: "" };
      el.msgMediaFile.value = "";
      el.msgMediaUrl.value = "";
      updateFormVisibility();
    });
    el.msgMediaUrl.addEventListener("input", () => {
      draftMedia = { mediaUrl: el.msgMediaUrl.value.trim(), isLocalVideo: false, fileName: "" };
      renderDraftMediaPreview();
    });
    el.msgMediaFile.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (el.msgType.value === "image") {
        const dataUrl = await readAndCompressImage(file, 1080, 0.85);
        draftMedia = { mediaUrl: dataUrl, isLocalVideo: false, fileName: file.name };
        el.msgMediaUrl.value = "";
      } else {
        const blobUrl = URL.createObjectURL(file);
        draftMedia = { mediaUrl: blobUrl, isLocalVideo: true, fileName: file.name };
        el.msgMediaUrl.value = "";
        if (!el.msgVideoCaption.value.trim()) {
          el.msgVideoCaption.value = file.name.replace(/\.[^.]+$/, "").slice(0, 24);
        }
      }
      renderDraftMediaPreview();
    });

    el.msgRealFileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      el.msgFileName.value = file.name;
      el.msgFileSize.value = formatFileSize(file.size);
      showToast(`已读取文件：${file.name}`);
    });

    el.btnCancelEdit.addEventListener("click", resetMessageForm);

    el.messageForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const sender = el.msgSender.value;
      const type = sender === "system" ? "text" : el.msgType.value;
      const delay = Math.max(0, Number(el.msgDelay.value) || 0);
      const thinkDelay = sender === "left"
        ? Math.max(0, Number(el.msgThinkDelay.value) || 0)
        : 0;

      let msgPayload = { sender, type, delay, thinkDelay };

      if (type === "text") {
        const text = el.msgText.value;
        if (!text.trim()) {
          showToast("请输入文字内容");
          el.msgText.focus();
          return;
        }
        msgPayload.text = text;
        msgPayload.mediaUrl = "";
        msgPayload.autoOpenInExport = false;
      } else if (type === "file") {
        const fileName = el.msgFileName.value.trim();
        if (!fileName) {
          showToast("请选择文件或填写文件名");
          el.msgFileName.focus();
          return;
        }
        msgPayload.fileName = fileName;
        msgPayload.fileSize = el.msgFileSize.value.trim();
        msgPayload.text = fileName;
        msgPayload.mediaUrl = "";
        msgPayload.autoOpenInExport = false;
      } else {
        const finalUrl = draftMedia.mediaUrl || el.msgMediaUrl.value.trim();
        if (!finalUrl) {
          showToast(type === "image" ? "请选择图片或填写图片链接" : "请选择视频或填写视频链接");
          return;
        }
        msgPayload.mediaUrl = finalUrl;
        msgPayload.text = type === "video" ? el.msgVideoCaption.value.trim() : "";
        msgPayload.posterUrl = type === "video" ? el.msgVideoPoster.value.trim() : "";
        msgPayload.autoOpenInExport = Boolean(el.msgAutoOpenInExport.checked);
        msgPayload.needsReupload = false;
      }

      if (editingId) {
        const idx = config.messages.findIndex((m) => m.id === editingId);
        if (idx !== -1) {
          config.messages[idx] = { ...config.messages[idx], ...msgPayload };
          if (type === "video" && draftMedia.isLocalVideo) {
            runtimeBlobUrls.set(editingId, msgPayload.mediaUrl);
          } else if (type !== "video") {
            runtimeBlobUrls.delete(editingId);
          }
          showToast("消息已更新");
        }
      } else {
        const newId = uid();
        config.messages.push({ id: newId, ...msgPayload });
        if (type === "video" && draftMedia.isLocalVideo) {
          runtimeBlobUrls.set(newId, msgPayload.mediaUrl);
        }
        shownCount = config.messages.length;
        showToast("已添加到时间轴");
      }

      saveConfig();
      renderTimelineList();
      renderPreviewMessages(shownCount);
      resetMessageForm();
    });

    // Export / Import / Reset
    el.btnExportJson.addEventListener("click", () => {
      const data = JSON.stringify(config, null, 2);
      const blob = new Blob([data], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `聊天剧本_${(config.headerTitle || "配置").replace(/[\\/:*?"<>|]/g, "_")}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("已导出 JSON 配置");
    });

    el.importJsonInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.messages)) {
            showToast("配置文件格式不正确");
            return;
          }
          clearTimers();
          config = {
            ...createDefaultConfig(),
            ...parsed,
            leftProfile: { ...createDefaultConfig().leftProfile, ...(parsed.leftProfile || {}) },
            rightProfile: { ...createDefaultConfig().rightProfile, ...(parsed.rightProfile || {}) },
          };
          saveConfig();
          syncEditorInputsFromConfig();
          applyAppearance();
          renderTimelineList();
          showAllMessages();
          showToast("配置导入成功");
        } catch {
          showToast("无法解析该 JSON 文件");
        } finally {
          e.target.value = "";
        }
      };
      reader.readAsText(file, "utf-8");
    });

    el.btnResetDemo.addEventListener("click", () => {
      if (!confirm("确定恢复为默认示例配置吗？当前自定义内容将被覆盖。")) return;
      clearTimers();
      runtimeBlobUrls.clear();
      config = createDefaultConfig();
      saveConfig();
      resetMessageForm();
      syncEditorInputsFromConfig();
      applyAppearance();
      renderTimelineList();
      showAllMessages();
      showToast("已恢复默认示例");
    });

    // Auto-scroll toggle & video export
    el.quickAutoScroll.addEventListener("change", () => {
      config.autoScroll = el.quickAutoScroll.checked;
      saveConfig();
      showToast(config.autoScroll ? "已开启智能跟随滚底（手动上滑不会拉回）" : "已关闭自动滚底");
    });
    el.exportResSelect.addEventListener("change", () => {
      config.exportResolution = el.exportResSelect.value;
      saveConfig();
    });
    el.exportFpsSelect.addEventListener("change", () => {
      config.exportFps = Number(el.exportFpsSelect.value) || 30;
      saveConfig();
    });
    el.btnExportVideo.addEventListener("click", () => {
      exportPlaybackVideo();
    });
    el.btnCancelExport.addEventListener("click", () => {
      cancelVideoExport();
    });

    // In-phone media viewer close & image zoom toggle
    el.lightboxImg.addEventListener("click", (e) => {
      e.stopPropagation();
      el.lightboxImg.classList.toggle("is-zoomed");
    });
    el.closeImageLightbox.addEventListener("click", closeImageLightbox);
    el.imageLightbox.addEventListener("click", (e) => {
      if (e.target === el.imageLightbox || e.target.classList.contains("viewer-content")) {
        closeImageLightbox();
      }
    });
    el.closeVideoModal.addEventListener("click", closeVideoModal);
    el.videoModal.addEventListener("click", (e) => {
      if (e.target === el.videoModal || e.target.classList.contains("viewer-content")) {
        closeVideoModal();
      }
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.key === "Escape") {
        if (!el.exportModal.hidden) cancelVideoExport();
        else if (!el.imageLightbox.hidden) closeImageLightbox();
        else if (!el.videoModal.hidden) closeVideoModal();
        else if (el.appShell.classList.contains("pure-mode")) togglePure(false);
        return;
      }

      if (isTyping || !el.exportModal.hidden) return;

      if (e.key.toLowerCase() === "h") {
        togglePure();
      } else if (e.code === "Space") {
        e.preventDefault();
        if (playState === "playing") pausePlayback();
        else startPlayback(playState === "finished");
      }
    });
  }

  // ---- Video Export Engine (Canvas + MediaRecorder) ----
  let exportController = null;

  function cancelVideoExport() {
    if (!exportController) {
      el.exportModal.hidden = true;
      return;
    }
    exportController.cancelled = true;
    if (exportController.rafId) cancelAnimationFrame(exportController.rafId);
    if (exportController.recorder && exportController.recorder.state !== "inactive") {
      try { exportController.recorder.stop(); } catch {}
    }
    exportController = null;
    el.exportModal.hidden = true;
    showToast("已取消视频导出");
  }

  function pickSupportedVideoMime() {
    if (typeof MediaRecorder === "undefined") return null;
    const candidates = [
      { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm;codecs=vp9", ext: "webm" },
      { mime: "video/webm;codecs=vp8", ext: "webm" },
      { mime: "video/webm", ext: "webm" },
    ];
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    }
    return { mime: "", ext: "webm" };
  }

  function loadImageSafe(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      if (!src.startsWith("data:") && !src.startsWith("blob:")) {
        img.crossOrigin = "anonymous";
      }
      const timer = setTimeout(() => resolve(null), 5000);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      let finalSrc = src;
      if (src.startsWith("data:image/svg+xml;charset=utf-8,")) {
        const decoded = decodeURIComponent(src.slice("data:image/svg+xml;charset=utf-8,".length));
        if (!/\bwidth\s*=/.test(decoded)) {
          const vb = decoded.match(/viewBox="0 0 (\d+) (\d+)"/);
          const w = vb ? vb[1] : "120";
          const h = vb ? vb[2] : "120";
          const patched = decoded.replace("<svg ", `<svg width="${w}" height="${h}" `);
          finalSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(patched)}`;
        }
      }
      img.src = finalSrc;
    });
  }

  function loadVideoFirstFrameSafe(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const vid = document.createElement("video");
      if (!src.startsWith("data:") && !src.startsWith("blob:")) {
        vid.crossOrigin = "anonymous";
      }
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = "auto";
      const done = (result) => {
        clearTimeout(timer);
        vid.removeAttribute("src");
        resolve(result);
      };
      const timer = setTimeout(() => done(null), 4000);
      vid.onloadeddata = () => {
        try {
          const w = vid.videoWidth || 320;
          const h = vid.videoHeight || 240;
          const snap = document.createElement("canvas");
          snap.width = w;
          snap.height = h;
          snap.getContext("2d").drawImage(vid, 0, 0, w, h);
          done(snap);
        } catch {
          done(null);
        }
      };
      vid.onerror = () => done(null);
      vid.src = src;
    });
  }

  function drawRoundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawCoverMedia(ctx, source, x, y, w, h) {
    const sw = source.naturalWidth || source.videoWidth || source.width || w;
    const sh = source.naturalHeight || source.videoHeight || source.height || h;
    if (!sw || !sh) return;
    const srcRatio = sw / sh;
    const dstRatio = w / h;
    let sx = 0, sy = 0, sWidth = sw, sHeight = sh;
    if (srcRatio > dstRatio) {
      sWidth = sh * dstRatio;
      sx = (sw - sWidth) / 2;
    } else {
      sHeight = sw / dstRatio;
      sy = (sh - sHeight) / 2;
    }
    ctx.drawImage(source, sx, sy, sWidth, sHeight, x, y, w, h);
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const paragraphs = String(text || "").split("\n");
    const lines = [];
    for (const para of paragraphs) {
      if (!para) {
        lines.push("");
        continue;
      }
      let current = "";
      for (const ch of para) {
        const test = current + ch;
        if (current && ctx.measureText(test).width > maxWidth) {
          lines.push(current);
          current = ch;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
    }
    return lines.length ? lines : [""];
  }

  async function exportPlaybackVideo() {
    if (config.messages.length === 0) {
      showToast("请先在后台添加至少一条消息");
      return;
    }
    if (typeof HTMLCanvasElement.prototype.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      showToast("当前浏览器不支持直接录制导出视频，建议使用 Chrome 或 Edge");
      return;
    }

    const picked = pickSupportedVideoMime();
    if (!picked) {
      showToast("当前浏览器没有可用的视频编码器");
      return;
    }

    // Pause live preview if running
    pausePlayback();

    const resW = Math.min(2160, Math.max(720, Number(el.exportResSelect.value) || 1080));
    const resH = Math.round((resW * 16) / 9); // 720x1280, 1080x1920, 1440x2560, 2160x3840
    const fps = Math.min(120, Math.max(24, Number(el.exportFpsSelect.value) || 30));
    const resLabel = resW >= 2160 ? "4K" : resW >= 1440 ? "2K" : `${resW}P`;

    const canvas = el.exportCanvas;
    canvas.width = resW;
    canvas.height = resH;
    const W = 720;
    const H = 1280;
    const scale = resW / W;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    el.exportFormatNote.textContent = `${resLabel} (${resW}×${resH}) · ${fps}fps · ${picked.ext.toUpperCase()}（倍速 ${getSpeed()}x）`;
    el.exportProgressFill.style.width = "0%";
    el.exportProgressText.textContent = "正在加载头像与媒体资源…";
    el.exportModal.hidden = false;

    const ctrl = { cancelled: false, rafId: 0, recorder: null };
    exportController = ctrl;

    // Preload avatars & message media
    const leftAvatarImg = await loadImageSafe(config.leftProfile.avatar || DEFAULT_LEFT_AVATAR);
    const rightAvatarImg = await loadImageSafe(config.rightProfile.avatar || DEFAULT_RIGHT_AVATAR);
    if (ctrl.cancelled) return;

    const mediaAssets = new Map();
    for (const msg of config.messages) {
      if (ctrl.cancelled) return;
      if (msg.type === "image") {
        const img = await loadImageSafe(getEffectiveMediaUrl(msg));
        if (img) mediaAssets.set(msg.id, img);
      } else if (msg.type === "video") {
        if (msg.posterUrl) {
          const poster = await loadImageSafe(msg.posterUrl);
          if (poster) mediaAssets.set(msg.id, poster);
        } else {
          const frame = await loadVideoFirstFrameSafe(getEffectiveMediaUrl(msg));
          if (frame) mediaAssets.set(msg.id, frame);
        }
      }
    }
    if (ctrl.cancelled) return;

    // Layout metrics (scaled for 720x1280)
    const headerH = config.headerSubtitle && config.headerSubtitle.trim() ? 114 : 98;
    const footerH = 104;
    const bodyTop = headerH;
    const bodyH = H - headerH - footerH;
    const padX = 24;
    const avatarSize = 74;
    const avatarGap = 18;
    const bubbleMaxW = 490;
    const rowGap = 24;
    const textFont = '28px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    const lineHeight = 42;

    const measureItem = (msg) => {
      if (msg.sender === "system") {
        ctx.font = '22px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
        const w = Math.min(560, ctx.measureText(msg.text || "").width + 32);
        return { kind: "system", w, h: 42 };
      }
      if (msg.type === "file") {
        return { kind: "file", w: 416, h: 114, rowH: Math.max(avatarSize, 114) };
      }
      if (msg.type === "image" || msg.type === "video") {
        const asset = mediaAssets.get(msg.id);
        let w = 360, h = 250;
        if (asset) {
          const sw = asset.naturalWidth || asset.width || 360;
          const sh = asset.naturalHeight || asset.height || 250;
          const scale = Math.min(430 / sw, 460 / sh, 2.0);
          w = Math.max(80, Math.round(sw * scale));
          h = Math.max(40, Math.round(sh * scale));
        }
        return { kind: msg.type, w, h, rowH: Math.max(avatarSize, h) };
      }
      ctx.font = textFont;
      const bubblePadX = 24;
      const lines = wrapCanvasText(ctx, msg.text || "", bubbleMaxW - bubblePadX * 2);
      let maxLineW = 0;
      for (const ln of lines) maxLineW = Math.max(maxLineW, ctx.measureText(ln).width);
      const w = Math.min(bubbleMaxW, Math.max(78, Math.ceil(maxLineW) + bubblePadX * 2));
      const h = Math.max(avatarSize, lines.length * lineHeight + 32);
      return { kind: "text", lines, w, h, rowH: Math.max(avatarSize, h), padX: bubblePadX };
    };

    const layouts = config.messages.map((m) => measureItem(m));

    // Build message timeline timestamps (scaled by current speed)
    const speed = getSpeed();
    const events = [];
    let cursorMs = 0;
    for (let i = 0; i < config.messages.length; i++) {
      const m = config.messages[i];
      const dMs = Math.max(0, ((Number(m.delay) || 0) * 1000) / speed);
      const thinkMs = m.sender === "left"
        ? Math.max(0, ((Number(m.thinkDelay) || 0) * 1000) / speed)
        : 0;
      const typingStartMs = (config.showTyping && m.sender === "left" && dMs >= 150)
        ? cursorMs + thinkMs
        : null;
      cursorMs += thinkMs + dMs;
      const appearMs = cursorMs;

      let mediaPreview = null;
      if (m.autoOpenInExport && (m.type === "image" || m.type === "video") && mediaAssets.has(m.id)) {
        const tapStartMs = appearMs + 500 / speed;
        const tapEndMs = tapStartMs + 280 / speed;
        const openInEndMs = tapEndMs + 220 / speed;
        const holdEndMs = openInEndMs + 1500 / speed;
        const closeEndMs = holdEndMs + 220 / speed;
        mediaPreview = { tapStartMs, tapEndMs, openInEndMs, holdEndMs, closeEndMs };
        cursorMs = closeEndMs;
      }

      events.push({ index: i, appearMs, typingStartMs, mediaPreview });
    }
    const endHoldMs = 1200;
    const totalMs = Math.max(1000, cursorMs + endHoldMs);

    // Theme colors
    const headerBg = isValidHex(config.headerColor) ? config.headerColor : "#1E88E5";
    const chatBg = isValidHex(config.bgColor) ? config.bgColor : "#EDEDED";
    let headerFg = "#ffffff";
    if (config.headerTextMode === "light") headerFg = "#ffffff";
    else if (config.headerTextMode === "dark") headerFg = "#191919";
    else headerFg = getContrastTextColor(headerBg);

    const drawHeader = () => {
      ctx.fillStyle = headerBg;
      ctx.fillRect(0, 0, W, headerH);
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, headerH - 2, W, 2);

      // Back chevron
      ctx.strokeStyle = headerFg;
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(46, headerH / 2 - 14);
      ctx.lineTo(30, headerH / 2);
      ctx.lineTo(46, headerH / 2 + 14);
      ctx.stroke();

      // Title
      ctx.fillStyle = headerFg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const hasSub = config.headerSubtitle && config.headerSubtitle.trim();
      ctx.font = '600 32px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(config.headerTitle || "未命名", W / 2, hasSub ? headerH / 2 - 12 : headerH / 2, W - 180);
      if (hasSub) {
        ctx.globalAlpha = 0.82;
        ctx.font = '20px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(config.headerSubtitle.trim(), W / 2, headerH / 2 + 22, W - 180);
        ctx.globalAlpha = 1;
      }

      // More dots (...)
      for (const ox of [-16, 0, 16]) {
        ctx.beginPath();
        ctx.arc(W - 44 + ox, headerH / 2, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawFooter = () => {
      const y0 = H - footerH;
      ctx.fillStyle = "#F7F7F7";
      ctx.fillRect(0, y0, W, footerH);
      ctx.fillStyle = "#DEDEDE";
      ctx.fillRect(0, y0, W, 2);

      const cy = y0 + footerH / 2;
      ctx.strokeStyle = "#2B2B2B";
      ctx.lineWidth = 3.2;

      // Voice icon
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(30, cy - 17, 14, 24, 7) : drawRoundRectPath(ctx, 30, cy - 17, 14, 24, 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(37, cy + 1, 13, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(37, cy + 14);
      ctx.lineTo(37, cy + 20);
      ctx.stroke();

      // Fake input box
      ctx.fillStyle = "#FFFFFF";
      drawRoundRectPath(ctx, 74, cy - 31, W - 224, 62, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.06)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Emoji icon (match preview SVG with eyes + smile)
      const ex = W - 110;
      ctx.strokeStyle = "#2B2B2B";
      ctx.fillStyle = "#2B2B2B";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(ex, cy, 20, 0, Math.PI * 2);
      ctx.stroke();
      // Left & right eyes
      ctx.beginPath();
      ctx.arc(ex - 6.5, cy - 4.5, 2.2, 0, Math.PI * 2);
      ctx.arc(ex + 6.5, cy - 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Smile curve
      ctx.beginPath();
      ctx.moveTo(ex - 7.5, cy + 5.5);
      ctx.quadraticCurveTo(ex, cy + 13.5, ex + 7.5, cy + 5.5);
      ctx.stroke();

      // Plus icon
      ctx.beginPath();
      ctx.arc(W - 48, cy, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(W - 58, cy);
      ctx.lineTo(W - 38, cy);
      ctx.moveTo(W - 48, cy - 10);
      ctx.lineTo(W - 48, cy + 10);
      ctx.stroke();
    };

    const drawAvatar = (img, x, y) => {
      ctx.save();
      const r = config.avatarShape === "rounded" ? 11 : avatarSize / 2;
      drawRoundRectPath(ctx, x, y, avatarSize, avatarSize, r);
      ctx.clip();
      if (img) {
        drawCoverMedia(ctx, img, x, y, avatarSize, avatarSize);
      } else {
        ctx.fillStyle = "#94A3B8";
        ctx.fillRect(x, y, avatarSize, avatarSize);
      }
      ctx.restore();
    };

    let currentScrollY = 0;

    const renderFrame = (nowMs) => {
      // Determine visible messages & typing state
      const visible = [];
      let showTyping = false;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (nowMs >= ev.appearMs) {
          visible.push({ i, ageMs: nowMs - ev.appearMs });
        } else if (ev.typingStartMs !== null && nowMs >= ev.typingStartMs && nowMs < ev.appearMs) {
          showTyping = true;
          break;
        } else {
          break;
        }
      }

      // Compute total content height
      let contentH = 26;
      for (const v of visible) {
        const l = layouts[v.i];
        contentH += (l.kind === "system" ? l.h : l.rowH) + rowGap;
      }
      if (showTyping) contentH += avatarSize + rowGap;
      contentH += 16;

      const targetScrollY = Math.max(0, contentH - bodyH);
      currentScrollY += (targetScrollY - currentScrollY) * 0.22;

      // Clear & draw background
      ctx.fillStyle = chatBg;
      ctx.fillRect(0, 0, W, H);

      // Clip chat body region
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, bodyTop, W, bodyH);
      ctx.clip();

      let y = bodyTop + 26 - currentScrollY;
      for (const v of visible) {
        const msg = config.messages[v.i];
        const l = layouts[v.i];
        const fromTyping = events[v.i].typingStartMs !== null;
        const t = Math.min(1, v.ageMs / (fromTyping ? 160 : 260));
        const eased = 1 - Math.pow(1 - t, 3);
        const slideOffset = fromTyping ? 0 : (1 - eased) * 18;
        const rowAlpha = fromTyping ? (0.78 + 0.22 * eased) : eased;

        ctx.save();
        if (!fromTyping) {
          ctx.globalAlpha = eased;
          ctx.translate(0, slideOffset);
        }

        if (l.kind === "system") {
          const sx = (W - l.w) / 2;
          ctx.fillStyle = "rgba(0,0,0,0.08)";
          drawRoundRectPath(ctx, sx, y, l.w, l.h, 8);
          ctx.fill();
          ctx.fillStyle = "#666666";
          ctx.font = '22px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(msg.text || "", W / 2, y + l.h / 2);
          y += l.h + rowGap;
        } else {
          const isRight = msg.sender === "right";
          const ax = isRight ? W - padX - avatarSize : padX;
          drawAvatar(isRight ? rightAvatarImg : leftAvatarImg, ax, y);
          if (fromTyping) ctx.globalAlpha = rowAlpha;

          const bx = isRight ? ax - avatarGap - l.w : ax + avatarSize + avatarGap;

          if (l.kind === "text") {
            ctx.fillStyle = isRight ? "#95EC69" : "#FFFFFF";
            drawRoundRectPath(ctx, bx, y, l.w, l.h, 11);
            ctx.fill();

            // Bubble tail
            ctx.save();
            ctx.translate(isRight ? bx + l.w : bx, y + 28);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-7, -7, 14, 14);
            ctx.restore();

            ctx.fillStyle = "#191919";
            ctx.font = textFont;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            const textBlockH = l.lines.length * lineHeight;
            const startY = y + (l.h - textBlockH) / 2 + lineHeight / 2;
            const textPadX = l.padX || 24;
            l.lines.forEach((ln, li) => {
              ctx.fillText(ln, bx + textPadX, startY + li * lineHeight);
            });
          } else if (l.kind === "file") {
            ctx.fillStyle = "#FFFFFF";
            drawRoundRectPath(ctx, bx, y, l.w, l.h, 11);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.06)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.save();
            ctx.fillStyle = "#FFFFFF";
            ctx.translate(isRight ? bx + l.w : bx, y + 32);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-7, -7, 14, 14);
            ctx.restore();
            const fName = msg.fileName || msg.text || "未命名文件";
            const fSize = msg.fileSize || "";
            const badge = getFileBadgeInfo(fName);
            const badgeW = 68;
            const badgeH = 80;
            const badgeX = bx + l.w - 22 - badgeW;
            const badgeY = y + (l.h - badgeH) / 2;
            ctx.save();
            drawRoundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 8);
            ctx.clip();
            ctx.fillStyle = badge.bg;
            ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
            ctx.fillStyle = "rgba(255,255,255,0.34)";
            ctx.beginPath();
            ctx.moveTo(badgeX + badgeW - 18, badgeY);
            ctx.lineTo(badgeX + badgeW, badgeY);
            ctx.lineTo(badgeX + badgeW, badgeY + 18);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#FFFFFF";
            ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(badge.label, badgeX + badgeW / 2, badgeY + badgeH / 2 + 4);
            ctx.restore();
            const textX = bx + 22;
            const maxTextW = badgeX - textX - 16;
            ctx.fillStyle = "#191919";
            ctx.font = '500 26px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            let displayName = fName;
            if (ctx.measureText(displayName).width > maxTextW) {
              while (displayName.length > 1 && ctx.measureText(displayName + "…").width > maxTextW) {
                displayName = displayName.slice(0, -1);
              }
              displayName += "…";
            }
            ctx.fillText(displayName, textX, fSize ? y + 40 : y + l.h / 2);
            if (fSize) {
              ctx.fillStyle = "#888888";
              ctx.font = '21px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
              ctx.fillText(fSize, textX, y + 76, maxTextW);
            }
          } else {
            ctx.save();
            drawRoundRectPath(ctx, bx, y, l.w, l.h, 14);
            ctx.clip();
            const asset = mediaAssets.get(msg.id);
            if (asset) {
              ctx.drawImage(asset, bx, y, l.w, l.h);
            } else {
              ctx.fillStyle = "#1E293B";
              ctx.fillRect(bx, y, l.w, l.h);
              ctx.fillStyle = "#FFFFFF";
              ctx.font = '22px sans-serif';
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(l.kind === "video" ? "视频" : "图片", bx + l.w / 2, y + l.h / 2);
            }
            if (l.kind === "video") {
              ctx.fillStyle = "rgba(0,0,0,0.32)";
              ctx.fillRect(bx, y, l.w, l.h);
              ctx.fillStyle = "rgba(0,0,0,0.58)";
              ctx.beginPath();
              ctx.arc(bx + l.w / 2, y + l.h / 2, 36, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = "#FFFFFF";
              ctx.lineWidth = 3.5;
              ctx.stroke();
              ctx.fillStyle = "#FFFFFF";
              ctx.beginPath();
              ctx.moveTo(bx + l.w / 2 - 10, y + l.h / 2 - 16);
              ctx.lineTo(bx + l.w / 2 + 18, y + l.h / 2);
              ctx.lineTo(bx + l.w / 2 - 10, y + l.h / 2 + 16);
              ctx.closePath();
              ctx.fill();
            }

            // Simulated tap ripple right on center of the thumbnail
            const mp = events[v.i].mediaPreview;
            if (mp && nowMs >= mp.tapStartMs && nowMs <= mp.tapEndMs) {
              const p = (nowMs - mp.tapStartMs) / (mp.tapEndMs - mp.tapStartMs);
              const cx = bx + l.w / 2;
              const cy = y + l.h / 2;
              const maxR = Math.min(l.w, l.h) * 0.42;
              ctx.save();
              ctx.fillStyle = `rgba(255,255,255,${0.48 * (1 - p)})`;
              ctx.beginPath();
              ctx.arc(cx, cy, 18 + maxR * p, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - p)})`;
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(cx, cy, 12 + 34 * p, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            ctx.restore();
          }
          y += l.rowH + rowGap;
        }
        ctx.restore();
      }

      if (showTyping) {
        drawAvatar(leftAvatarImg, padX, y);
        const bx = padX + avatarSize + avatarGap;
        ctx.fillStyle = "#FFFFFF";
        drawRoundRectPath(ctx, bx, y, 108, 62, 11);
        ctx.fill();
        for (let d = 0; d < 3; d++) {
          const phase = (nowMs / 180) - d * 0.9;
          const dy = Math.sin(phase) * 5;
          ctx.fillStyle = "#94A3B8";
          ctx.beginPath();
          ctx.arc(bx + 28 + d * 26, y + 31 + dy, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      drawHeader();
      drawFooter();

      // Full-frame media preview overlay (image zoom / video cover for easy editing)
      for (const ev of events) {
        const mp = ev.mediaPreview;
        if (!mp || nowMs < mp.tapEndMs || nowMs > mp.closeEndMs) continue;
        const msg = config.messages[ev.index];
        const asset = mediaAssets.get(msg.id);
        if (!asset) continue;

        let alpha = 1;
        let zoom = 1;
        if (nowMs < mp.openInEndMs) {
          const t = (nowMs - mp.tapEndMs) / (mp.openInEndMs - mp.tapEndMs);
          const eased = 1 - Math.pow(1 - t, 3);
          alpha = eased;
          zoom = 0.86 + 0.14 * eased;
        } else if (nowMs > mp.holdEndMs) {
          const t = (nowMs - mp.holdEndMs) / (mp.closeEndMs - mp.holdEndMs);
          const eased = 1 - Math.pow(t, 2);
          alpha = eased;
          zoom = 0.9 + 0.1 * eased;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = "rgba(0,0,0,0.96)";
        ctx.fillRect(0, 0, W, H);

        // Compute object-fit: contain box inside full 720x1280 frame
        const sw = asset.naturalWidth || asset.width || W;
        const sh = asset.naturalHeight || asset.height || H;
        const padOverlay = 18;
        const maxW = W - padOverlay * 2;
        const maxH = H - 140;
        const fit = Math.min(maxW / sw, maxH / sh);
        const dw = sw * fit * zoom;
        const dh = sh * fit * zoom;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;

        ctx.drawImage(asset, dx, dy, dw, dh);

        // For videos, draw a subtle centered play badge on the cover
        if (msg.type === "video") {
          ctx.fillStyle = "rgba(0,0,0,0.52)";
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, 54, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.92)";
          ctx.lineWidth = 4.5;
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.moveTo(W / 2 - 14, H / 2 - 22);
          ctx.lineTo(W / 2 + 24, H / 2);
          ctx.lineTo(W / 2 - 14, H / 2 + 22);
          ctx.closePath();
          ctx.fill();
        }

        // Top-right close icon (matches in-phone viewer)
        const closeX = W - 46;
        const closeY = 52;
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.arc(closeX, closeY, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.88)";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(closeX - 8, closeY - 8);
        ctx.lineTo(closeX + 8, closeY + 8);
        ctx.moveTo(closeX + 8, closeY - 8);
        ctx.lineTo(closeX - 8, closeY + 8);
        ctx.stroke();

        // Optional caption at bottom for videos
        if (msg.type === "video" && msg.text) {
          ctx.fillStyle = "rgba(255,255,255,0.88)";
          ctx.font = '24px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(msg.text, W / 2, H - 56, W - 80);
        }
        ctx.restore();
        break;
      }

      const pct = Math.min(100, Math.round((nowMs / totalMs) * 100));
      el.exportProgressFill.style.width = `${pct}%`;
      el.exportProgressText.textContent = `${pct}% · 已呈现 ${visible.length} / ${config.messages.length} 条`;
    };

    // Start recording stream with chosen FPS & scaled bitrate
    const stream = canvas.captureStream(fps);
    const baseBps = resW >= 2160 ? 24000000 : resW >= 1440 ? 14000000 : resW >= 1080 ? 8000000 : 4500000;
    const fpsFactor = fps >= 120 ? 1.8 : fps >= 60 ? 1.4 : 1.0;
    const bitrate = Math.min(48000000, Math.round(baseBps * fpsFactor));
    const recorderOpts = picked.mime ? { mimeType: picked.mime, videoBitsPerSecond: bitrate } : undefined;
    let recorder;
    try {
      recorder = new MediaRecorder(stream, recorderOpts);
    } catch {
      recorder = new MediaRecorder(stream);
    }
    ctrl.recorder = recorder;

    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (ctrl.cancelled) return;
      const blob = new Blob(chunks, { type: recorder.mimeType || picked.mime || "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = (config.headerTitle || "聊天播放").replace(/[\\/:*?"<>|]/g, "_");
      a.download = `${safeName}_聊天演示_${resLabel}_${fps}fps.${picked.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      exportController = null;
      el.exportModal.hidden = true;
      showToast(`已导出 ${resLabel} ${fps}帧 ${picked.ext.toUpperCase()} 视频！`);
    };

    // Paint initial frame and begin recording
    renderFrame(0);
    recorder.start(200);
    const startTs = performance.now();

    const step = (ts) => {
      if (ctrl.cancelled) return;
      const nowMs = ts - startTs;
      renderFrame(Math.min(nowMs, totalMs));
      if (nowMs < totalMs) {
        ctrl.rafId = requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          if (!ctrl.cancelled && recorder.state !== "inactive") {
            recorder.stop();
          }
        }, 120);
      }
    };
    ctrl.rafId = requestAnimationFrame(step);
  }

  // Initialize
  function init() {
    el.appShell.dataset.mobileTab = "preview";
    syncEditorInputsFromConfig();
    applyAppearance();
    updateFormVisibility();
    renderTimelineList();
    bindEvents();
    // Show default preview so the user immediately sees the layout
    showAllMessages();
  }

  init();
})();
