
const searchInput = document.getElementById("searchInput");
const filters = document.getElementById("filters");
const resultCount = document.getElementById("resultCount");
const resourceGrid = document.getElementById("resourceGrid");
const uploadBtn = document.getElementById("uploadBtn");

let resources = [];
let currentCategory = "全部";

// PPT 基本資料
const pptMetadata = {
    "AD_Multimodal.pptx": {
        title: "A multi-view multimodal deep learning framework for Alzheimer's disease diagnosis",
        author: "陳冠妤",
        category: "技術報告",
        description: "介紹多視角、多模態深度學習於阿茲海默症診斷的應用。",
        tags: ["Deep Learning", "Alzheimer's Disease", "MRI", "PET"]
    },
    "STARD.pptx": {
        title: "STARD：用 PET 影像預測阿茲海默症的進展",
        author: "陳冠妤",
        category: "技術報告",
        description: "介紹利用 PET 影像與 Neural ODE 建模疾病進展的方法。",
        tags: ["PET", "Neural ODE", "Alzheimer's Disease", "SUVR"]
    }
};

// 讀取資料
async function loadResources() {
    try {
        const [dataResponse, pptResponse] = await Promise.all([
            fetch("./data.json", { cache: "no-cache" }),
            fetch("./ppt_index.json", { cache: "no-cache" })
        ]);
        if (!dataResponse.ok) throw new Error("data.json 讀取失敗");
        if (!pptResponse.ok) throw new Error("ppt_index.json 讀取失敗");
        const basicResources = await dataResponse.json();
        const pptIndex = await pptResponse.json();

        const pptResources = pptIndex.map((ppt, index) => {
            const metadata = pptMetadata[ppt.filename] || {};
            return {
                id: `ppt-${index}`,
                title: metadata.title || ppt.filename,
                author: metadata.author || "實驗室成員",
                category: metadata.category || "技術報告",
                description: metadata.description || "實驗室技術分享簡報",
                tags: metadata.tags || ["PPT"],
                date: "2026-12-23",
                url: ppt.url,
                content: ppt.content,
                slides: ppt.slides,
                slide_count: ppt.slide_count,
                type: "ppt"
            };
        });
        const localResources = await loadLocalResources();
        resources = [...basicResources, ...pptResources, ...localResources];
        renderResources();
    } catch (error) {
        resourceGrid.textContent = "無法載入資源，請確認 JSON 檔案是否正確。";
        console.error(error);
    }
}

// 統一分類名稱
function normalizeCategory(category) {
    return category === "研究論文" ? "學術論文" : category;
}

// 取得搜尋關鍵字
function getKeywords() {
    return searchInput.value.trim().toLowerCase()
        .split(/\s+/).filter(Boolean);
}

// 搜尋與分類
function filterResources() {
    const keywords = getKeywords();
    return resources.filter(resource => {
        const searchableText = [
            resource.title,
            resource.author,
            resource.category,
            resource.description,
            ...(resource.tags || []),
            resource.content
        ].join(" ").toLowerCase();

        const matchKeyword = keywords.every(
            word => searchableText.includes(word)
        );
        const matchCategory =
            currentCategory === "全部" ||
            normalizeCategory(resource.category) === currentCategory;

        return matchKeyword && matchCategory;
    });
}

// 防止 HTML 注入
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// 支援外部連結與本機 PPT 路徑
function safeURL(value) {
    if (!value) return "";
    try {
        const url = new URL(value, window.location.href);
        return ["https:", "http:", "blob:"].includes(url.protocol)
            ? url.href : "";
    } catch {
        return "";
    }
}

// 找出符合關鍵字的投影片
function getMatchedSlides(resource) {
    const keywords = getKeywords();
    if (!keywords.length || !resource.slides) return [];
    return resource.slides.filter(slide => {
        const text = slide.text.toLowerCase();
        return keywords.every(word => text.includes(word));
    });
}

// 取得關鍵字附近的文字摘要
function getSnippet(text) {
    const keywords = getKeywords();
    const cleanText = text.replace(/\s+/g, " ").trim();
    const lowerText = cleanText.toLowerCase();
    const positions = keywords.map(word =>
        lowerText.indexOf(word)
    ).filter(position => position >= 0);

    const position = positions.length
        ? Math.min(...positions) : 0;
    const start = Math.max(0, position - 40);
    const end = Math.min(cleanText.length, position + 140);

    return (start > 0 ? "..." : "") +
        cleanText.slice(start, end) +
        (end < cleanText.length ? "..." : "");
}

// 標示搜尋關鍵字
function highlightText(text) {
    const keywords = getKeywords();
    if (!keywords.length) return escapeHTML(text);

    const pattern = keywords.map(word =>
        word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    ).join("|");

    const regex = new RegExp(`(${pattern})`, "gi");
    return String(text).split(regex).map((part, index) =>
        index % 2 === 1
            ? `<mark>${escapeHTML(part)}</mark>`
            : escapeHTML(part)
    ).join("");
}

// 顯示符合的投影片
function renderMatchedSlides(resource) {
    const matchedSlides = getMatchedSlides(resource);
    if (!matchedSlides.length) return "";

    return `
        <div class="slide-matches">
            <strong>簡報內文符合：${matchedSlides.length} 頁</strong>
            <p>符合頁碼：${matchedSlides.map(s => s.page).join("、")}</p>
            ${matchedSlides.slice(0, 3).map(slide => `
                <div class="slide-match">
                    <strong>第 ${slide.page} 頁</strong>
                    <p>${highlightText(getSnippet(slide.text))}</p>
                </div>
            `).join("")}
            ${matchedSlides.length > 3
                ? `<p>另有 ${matchedSlides.length - 3} 頁符合</p>`
                : ""}
        </div>
    `;
}

// 顯示資源卡片
function renderResources() {
    const filtered = filterResources().sort(
        (a, b) => String(b.date || "").localeCompare(String(a.date || ""))
    );
    resultCount.textContent = `共找到 ${filtered.length} 筆資源`;

    if (filtered.length === 0) {
        resourceGrid.innerHTML = "<p>找不到符合條件的資源。</p>";
        return;
    }

    resourceGrid.innerHTML = filtered.map(resource => {
        const url = safeURL(resource.url);
        const isPPT = resource.type === "ppt";
        const hasFile = Boolean(resource.fileName);

        return `
            <article class="resource-card">
                <span class="category">
                    ${escapeHTML(normalizeCategory(resource.category))}
                </span>
                <h3>${highlightText(resource.title)}</h3>
                <p>${highlightText(resource.description)}</p>
                ${isPPT
                    ? `<p class="ppt-info">PPT 簡報 · 共 ${escapeHTML(resource.slide_count)} 頁</p>`
                    : ""}
                <div class="tags">
                    ${(resource.tags || []).map(tag =>
                        `<span class="tag">${escapeHTML(tag)}</span>`
                    ).join("")}
                </div>
                ${renderMatchedSlides(resource)}
                <div class="card-footer">
                    <span>${escapeHTML(resource.author)}</span>
                    <span>${escapeHTML(resource.date)}</span>
                </div>
                ${url
                    ? (isPPT || hasFile)
                        ? `<a href="${escapeHTML(url)}" download="${escapeHTML(resource.fileName || "")}">下載 ${hasFile ? "檔案" : "PPT"} ↓</a>`
                        : `<a href="${escapeHTML(url)}" target="_blank"
                            rel="noopener noreferrer">查看資源 →</a>`
                    : `<span>尚未提供連結</span>`}
            </article>
        `;
    }).join("");
}

// 即時搜尋
searchInput.addEventListener("input", renderResources);

// 分類按鈕
filters.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    currentCategory = button.dataset.category;

    filters.querySelectorAll("[data-category]").forEach(item => {
        item.classList.remove("active");
    });
    button.classList.add("active");
    renderResources();
});


// 分享資源表單
const uploadModal = document.getElementById("uploadModal");
const uploadForm = document.getElementById("uploadForm");
const uploadStatus = document.getElementById("uploadStatus");
const submitResource = document.getElementById("submitResource");

// 建立瀏覽器本機資料庫
function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("LabKnowledgeHub", 1);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains("resources")) {
                db.createObjectStore("resources", {
                    keyPath: "id"
                });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// 儲存新增資源
async function saveLocalResource(resource) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("resources", "readwrite");
        transaction.objectStore("resources").put(resource);

        transaction.oncomplete = () => {
            db.close();
            resolve();
        };
        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };
        transaction.onabort = () => {
            db.close();
            reject(transaction.error);
        };
    });
}

// 讀取本機儲存的資源
async function loadLocalResources() {
    try {
        const db = await openDatabase();
        return await new Promise((resolve, reject) => {
            const transaction = db.transaction("resources", "readonly");
            const request = transaction.objectStore("resources").getAll();

            request.onsuccess = () => {
                const savedResources = request.result.map(resource => {
                    if (resource.file) {
                        resource.url = URL.createObjectURL(resource.file);
                    }
                    return resource;
                });
                db.close();
                resolve(savedResources);
            };
            request.onerror = () => {
                db.close();
                reject(request.error);
            };
        });
    } catch (error) {
        console.error("本機資料讀取失敗", error);
        return [];
    }
}

// 取得本地日期
function getToday() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// 開啟分享視窗
uploadBtn.addEventListener("click", () => {
    uploadForm.reset();
    uploadStatus.textContent = "";
    document.getElementById("resourceDate").value = getToday();
    uploadModal.showModal();
});

// 關閉分享視窗
document.getElementById("closeModal").addEventListener("click", () => {
    uploadModal.close();
});

document.getElementById("cancelUpload").addEventListener("click", () => {
    uploadModal.close();
});

// 新增資源
uploadForm.addEventListener("submit", async event => {
    event.preventDefault();

    const title = document.getElementById("resourceTitle").value.trim();
    const category = document.getElementById("resourceCategory").value;
    const author = document.getElementById("resourceAuthor").value.trim();
    const date = document.getElementById("resourceDate").value;
    const description = document.getElementById("resourceDescription").value.trim();
    const tags = document.getElementById("resourceTags").value
        .split(/[,，、]/)
        .map(tag => tag.trim())
        .filter(Boolean);
    const url = document.getElementById("resourceURL").value.trim();
    const content = document.getElementById("resourceContent").value.trim();
    const file = document.getElementById("resourceFile").files[0] || null;
    const consent = document.getElementById("publicConsent").checked;

    uploadStatus.textContent = "";

    if (!title || !author || !date || !consent) {
        uploadStatus.textContent = "請填寫必填欄位並確認公開分享。";
        return;
    }

    if (!url && !file) {
        uploadStatus.textContent = "請提供資源連結或選擇檔案。";
        return;
    }

    if (url && !/^https?:\/\//i.test(url)) {
        uploadStatus.textContent = "請輸入有效的 HTTP 或 HTTPS 網址。";
        return;
    }

    if (file && !/\.(pptx|pdf)$/i.test(file.name)) {
        uploadStatus.textContent = "目前僅支援 PPTX 與 PDF 格式。";
        return;
    }

    if (file && file.size > 50 * 1024 * 1024) {
        uploadStatus.textContent = "展示版單一檔案上限為 50 MB。";
        return;
    }

    const newResource = {
        id: `local-${crypto.randomUUID()}`,
        title,
        category,
        author,
        date,
        description,
        tags,
        content,
        url,
        file,
        fileName: file ? file.name : "",
        type: "local",
        localOnly: true
    };

    submitResource.disabled = true;
    submitResource.textContent = "儲存中...";

    try {
        await saveLocalResource(newResource);

        if (file) {
            newResource.url = URL.createObjectURL(file);
        }

        resources.push(newResource);

        // 回到全部資源並清除搜尋
        currentCategory = "全部";
        searchInput.value = "";

        filters.querySelectorAll("[data-category]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.category === "全部"
            );
        });

        renderResources();
        uploadModal.close();
        uploadForm.reset();

        alert("資源新增成功！目前僅儲存在此瀏覽器。");
    } catch (error) {
        console.error(error);
        uploadStatus.textContent = "儲存失敗，請確認瀏覽器儲存空間是否足夠。";
    } finally {
        submitResource.disabled = false;
        submitResource.textContent = "新增資源";
    }
});

// 啟動網站
loadResources();

