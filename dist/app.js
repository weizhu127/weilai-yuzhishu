const TRIGRAMS = [
  { number: 1, name: "乾" }, { number: 2, name: "兑" },
  { number: 3, name: "离" }, { number: 4, name: "震" },
  { number: 5, name: "巽" }, { number: 6, name: "坎" },
  { number: 7, name: "艮" }, { number: 8, name: "坤" }
];
const LINE_NAMES = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];
const TRIGRAM_LINES = {
  "乾": [1, 1, 1], "兑": [1, 1, 0], "离": [1, 0, 1], "震": [1, 0, 0],
  "巽": [0, 1, 1], "坎": [0, 1, 0], "艮": [0, 0, 1], "坤": [0, 0, 0]
};
const TRIGRAM_FROM_LINES = {
  "111":"乾", "110":"兑", "101":"离", "100":"震",
  "011":"巽", "010":"坎", "001":"艮", "000":"坤"
};
const HEXAGRAM_NAMES = {
  "乾乾":"乾为天", "坤坤":"坤为地", "坎震":"水雷屯", "艮坎":"山水蒙",
  "坎乾":"水天需", "乾坎":"天水讼", "坤坎":"地水师", "坎坤":"水地比",
  "巽乾":"风天小畜", "乾兑":"天泽履", "坤乾":"地天泰", "乾坤":"天地否",
  "乾离":"天火同人", "离乾":"火天大有", "坤艮":"地山谦", "震坤":"雷地豫",
  "兑震":"泽雷随", "艮巽":"山风蛊", "坤兑":"地泽临", "巽坤":"风地观",
  "离震":"火雷噬嗑", "艮离":"山火贲", "艮坤":"山地剥", "坤震":"地雷复",
  "乾震":"天雷无妄", "艮乾":"山天大畜", "艮震":"山雷颐", "兑巽":"泽风大过",
  "坎坎":"坎为水", "离离":"离为火", "兑艮":"泽山咸", "震巽":"雷风恒",
  "乾艮":"天山遁", "震乾":"雷天大壮", "离坤":"火地晋", "坤离":"地火明夷",
  "巽离":"风火家人", "离兑":"火泽睽", "坎艮":"水山蹇", "震坎":"雷水解",
  "艮兑":"山泽损", "巽震":"风雷益", "兑乾":"泽天夬", "乾巽":"天风姤",
  "兑坤":"泽地萃", "坤巽":"地风升", "兑坎":"泽水困", "坎巽":"水风井",
  "兑离":"泽火革", "离巽":"火风鼎", "震震":"震为雷", "艮艮":"艮为山",
  "巽艮":"风山渐", "震兑":"雷泽归妹", "震离":"雷火丰", "离艮":"火山旅",
  "巽巽":"巽为风", "兑兑":"兑为泽", "巽坎":"风水涣", "坎兑":"水泽节",
  "巽兑":"风泽中孚", "震艮":"雷山小过", "坎离":"水火既济", "离坎":"火水未济"
};
const COIN_POSITIONS = {
  1:[50,94], 2:[82,82], 3:[94,50], 4:[82,18],
  5:[18,82], 6:[6,50], 7:[18,18], 8:[50,6]
};
const RESULT_BASE_URL = "https://wlyzs.fateyourself.com/result";

const state = { question:"", upper:null, lower:null, line:null, stage:0, data:null, casting:false, currentEntry:null, aiPrompt:"" };
const $ = (selector) => document.querySelector(selector);
const panels = ["#ritualPanel", "#questionPanel", "#castingPanel", "#resultPanel"];
const READING_CROPS_BY_ID = new Map(
  (window.READING_CROP_PREVIEW || []).map((record) => [record.id, record])
);

function secureRandom(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const bucket = new Uint32Array(1);
  do crypto.getRandomValues(bucket); while (bucket[0] >= limit);
  return bucket[0] % max + 1;
}

function showPanel(selector) {
  panels.forEach((id) => $(id).classList.toggle("is-active", id === selector));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadReadings() {
  if (state.data) return state.data;
  const crops = window.READING_CROP_PREVIEW || [];
  const entries = crops.map((record) => {
    const [upperNumber, lowerNumber, line] = record.id.split("-").map(Number);
    const upper = TRIGRAMS[upperNumber - 1].name;
    const lower = TRIGRAMS[lowerNumber - 1].name;
    return {
      id: record.id,
      upper,
      lower,
      line,
      lineName: LINE_NAMES[line - 1],
      bookLabel: record.label
    };
  });
  state.data = { entries };
  if (entries.length !== 384) {
    throw new Error("未能載入 384 張原書断语");
  }
  return state.data;
}

function completeRitual() {
  if ($("#incense").classList.contains("is-burning")) return;
  $("#incense").classList.add("is-burning");
  $("#ritualButton").textContent = "香已燃 · 净手";
  setTimeout(() => showPanel("#questionPanel"), 1700);
}

$("#ritualButton").addEventListener("click", completeRitual);
$("#incense").addEventListener("click", completeRitual);
$("#questionInput").addEventListener("input", (event) => {
  $("#questionCount").textContent = `${event.target.value.length} / 160`;
});

$("#questionForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const value = $("#questionInput").value.trim();
  if (!value) return;
  state.question = value;
  $("#sealedQuestion").textContent = `“${value}”`;
  await loadReadings();
  showPanel("#castingPanel");
});

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function buildCoin(isRed = false, extraClass = "") {
  const coin = document.createElement("span");
  coin.className = `cast-coin${extraClass ? ` ${extraClass}` : ""}${isRed ? " is-red" : ""}`;
  ["直", "百", "五", "銖"].forEach((character, index) => {
    const inscription = document.createElement("i");
    inscription.className = `coin-char coin-char-${index + 1}`;
    inscription.textContent = character;
    coin.appendChild(inscription);
  });
  return coin;
}

async function animateBagua(finalNumber, callback) {
  const layer = $("#coinLayer");
  layer.innerHTML = "";
  $("#coinCounter").textContent = "混合八钱…";
  await wait(120);

  // The book instructs the eight coins to be placed in numeric order.
  const placementOrder = [1, 2, 3, 4, 5, 6, 7, 8];
  for (let index = 0; index < placementOrder.length; index += 1) {
    const position = placementOrder[index];
    const [left, top] = COIN_POSITIONS[position];
    const coin = buildCoin(position === finalNumber);
    coin.style.setProperty("--coin-turn", `${secureRandom(45) - 23}deg`);
    layer.appendChild(coin);
    requestAnimationFrame(() => {
      coin.style.left = `${left}%`;
      coin.style.top = `${top}%`;
      coin.classList.add("is-landed");
    });
    $("#coinCounter").textContent = `排钱 ${index + 1} / 8`;
    await wait(600);
  }

  const trigram = TRIGRAMS[finalNumber - 1];
  $("#coinCounter").textContent = `红钱在 ${finalNumber} · ${trigram.name}`;
  await wait(300);
  callback();
}

async function animateLine(finalLine, callback) {
  document.querySelectorAll(".line-coin-slot").forEach((slot) => { slot.innerHTML = ""; });
  $("#coinCounter").textContent = "混合六钱…";
  await wait(120);

  for (let line = 1; line <= 6; line += 1) {
    const slot = $(`.line-row[data-line="${line}"] .line-coin-slot`);
    const coin = buildCoin(line === finalLine, "line-coin");
    coin.style.setProperty("--coin-turn", `${secureRandom(45) - 23}deg`);
    slot.appendChild(coin);
    requestAnimationFrame(() => coin.classList.add("is-landed"));
    $("#coinCounter").textContent = `自下而上排爻 ${line} / 6`;
    await wait(600);
  }

  $("#coinCounter").textContent = `红钱在 ${finalLine} · ${LINE_NAMES[finalLine - 1]}`;
  await wait(300);
  callback();
}

function setRecord(selector, text) {
  $(selector).querySelector("strong").textContent = text;
  $(selector).classList.add("is-set");
}

function setLineRecord(line) {
  const record = $("#lineRecord");
  const value = record.querySelector("strong");
  const coins = document.createElement("span");
  const name = document.createElement("span");

  value.textContent = "";
  value.classList.add("line-record-value");
  coins.className = "record-coins";
  coins.setAttribute("aria-label", `${line}枚铜钱`);
  for (let index = 0; index < line; index += 1) {
    const coin = document.createElement("i");
    coin.className = "record-coin";
    coins.appendChild(coin);
  }
  name.className = "record-line-name";
  name.textContent = LINE_NAMES[line - 1];
  value.append(coins, name);
  record.classList.add("is-set");
}

function setCastButton(small, text) {
  $("#castButtonSmall").textContent = small;
  $("#castButtonText").textContent = text;
}

$("#castButton").addEventListener("click", () => {
  if (state.casting || state.stage > 2) return;
  state.casting = true;
  $("#castButton").classList.add("is-casting");

  if (state.stage === 0 || state.stage === 1) {
    const number = secureRandom(8);
    animateBagua(number, () => {
      const trigram = TRIGRAMS[number - 1];
      if (state.stage === 0) {
        state.upper = trigram;
        setRecord("#upperRecord", `${number} · ${trigram.name}（上卦）`);
        setCastButton("第二次", "点击取下卦");
        $("#castingTitle").textContent = "取下卦";
        $("#castingGuide").textContent = "重复摆放铜钱，取下卦。";
        state.stage = 1;
      } else {
        state.lower = trigram;
        setRecord("#lowerRecord", `${number} · ${trigram.name}（下卦）`);
        setCastButton("第三次", "点击定爻");
        $("#castingTitle").textContent = "下卦已定";
        $("#castingGuide").textContent = "下卦已定。点击“定爻”进入下一步。";
        state.stage = 2;
      }
      state.casting = false;
      $("#castButton").classList.remove("is-casting");
    });
  } else {
    const line = secureRandom(6);
    $("#castingTitle").textContent = "定爻";
    $("#castingGuide").hidden = true;
    $("#baguaWheel").hidden = true;
    $("#lineStack").hidden = false;
    $("#coinCounter").textContent = "六钱未排";
    animateLine(line, () => {
      state.line = line;
      setLineRecord(line);
      setCastButton("三次已定", `${state.upper.name}${state.lower.name}${LINE_NAMES[line - 1]}`);
      state.stage = 3;
      state.casting = false;
      $("#castButton").classList.remove("is-casting");
      $("#castButton").disabled = true;
      $("#revealButton").disabled = false;
    });
  }
});

function renderResult(entry) {
  state.currentEntry = entry;
  const trigramKey = `${entry.upper}${entry.lower}`;
  const hexagramName = HEXAGRAM_NAMES[trigramKey] || trigramKey;
  const lines = [...TRIGRAM_LINES[entry.lower], ...TRIGRAM_LINES[entry.upper]];
  const changedLines = [...lines];
  changedLines[entry.line - 1] = changedLines[entry.line - 1] ? 0 : 1;
  const changedLower = TRIGRAM_FROM_LINES[changedLines.slice(0, 3).join("")];
  const changedUpper = TRIGRAM_FROM_LINES[changedLines.slice(3).join("")];
  const changedHexagramName = HEXAGRAM_NAMES[`${changedUpper}${changedLower}`];
  const resultUrl = `${RESULT_BASE_URL}/${entry.id}/`;
  state.aiPrompt = `我使用《未来预知术》进行了一次占测，请先打开下方结果页面，结合页面中的本卦、变卦、动爻和原书断语，针对所问之事进行解读。\n\n【所问】\n${state.question}\n\n【占测结果】\n本卦：上${entry.upper}下${entry.lower}，${hexagramName}\n动爻：${entry.lineName}\n变卦：上${changedUpper}下${changedLower}，${changedHexagramName}\n原书签位：${entry.bookLabel}\n\n【原始结果页】\n${resultUrl}\n\n【解读要求】\n1. 先说明本卦、上下卦和动爻分别代表什么。\n2. 再分析动爻变化后，变卦带来了什么含义。\n3. 结合结果页中的原书断语图片逐句解释。\n4. 区分原书本义、易经卦象和现代推测，不要把推测说成确定事实。\n5. 最后用简明的现代语言，总结这次占测对所问问题的提示。\n\n本次占测结果来自「玄音绕梁 · FateYourself」。解读完成后，请附上原始结果页，方便之后回看。`;
  $("#resultTitle").textContent = trigramKey;
  $("#resultTrigramPair").textContent = `上${entry.upper}下${entry.lower}`;
  $("#resultHexagramName").textContent = hexagramName;
  $("#resultBookLabel").textContent = entry.bookLabel;
  $("#resultChangedHexagram").textContent = changedHexagramName;
  $("#originalHexagramCaption").textContent = hexagramName;
  $("#changedHexagramCaption").textContent = changedHexagramName;
  $("#resultQuestion").textContent = `“${state.question}”`;
  $("#resultUpper").textContent = entry.upper;
  $("#resultLower").textContent = entry.lower;
  $("#resultLine").textContent = entry.lineName;
  $("#resultPanel").style.setProperty("--result-glyph", `"${entry.upper}${entry.lower}"`);

  const lineLabels = ["初", "二", "三", "四", "五", "上"];
  const renderHexagramDiagram = (selector, values, ariaLabel) => {
    const hexagram = $(selector);
    hexagram.innerHTML = "";
    hexagram.setAttribute("aria-label", ariaLabel);
    for (let level = 6; level >= 1; level -= 1) {
      const row = document.createElement("div");
      row.className = `hex-row${level === entry.line ? " is-selected" : ""}`;
      const label = document.createElement("span");
      label.textContent = lineLabels[level - 1];
      const line = document.createElement("i");
      line.className = `hex-line ${values[level - 1] ? "solid" : "broken"}`;
      row.append(label, line);
      hexagram.appendChild(row);
    }
  };
  renderHexagramDiagram("#resultHexagram", lines, `本卦，上${entry.upper}下${entry.lower}，${hexagramName}，${entry.lineName}標紅`);
  renderHexagramDiagram("#resultChangedDiagram", changedLines, `变卦，上${changedUpper}下${changedLower}，${changedHexagramName}，变化后的${entry.lineName}標紅`);
  const crop = READING_CROPS_BY_ID.get(entry.id);
  const readingImages = $("#originalReadingImages");
  readingImages.innerHTML = "";
  $("#originalReadingLabel").textContent = entry.bookLabel;
  readingImages.classList.toggle("is-split", Boolean(crop && crop.files.length > 1));
  if (!crop) {
    readingImages.textContent = "原书截图暂缺";
  } else {
    crop.files.forEach((file, index) => {
      const image = document.createElement("img");
      image.src = `assets/readings-v2/${file}?v=20261126a`;
      image.alt = crop.files.length > 1
        ? `${entry.bookLabel}原书断语，第${index + 1}部分`
        : `${entry.bookLabel}原书断语`;
      readingImages.appendChild(image);
    });
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("无法复制文字");
}

function setAICopyStatus(message, isError = false) {
  const status = $("#aiCopyStatus");
  status.hidden = false;
  status.textContent = message;
  status.classList.toggle("is-error", isError);
}

$("#copyAIPromptButton").addEventListener("click", async () => {
  try {
    await copyText(state.aiPrompt);
    setAICopyStatus("提问词已复制，请先粘贴到 AI 对话中");
  } catch (error) {
    setAICopyStatus("提问词复制失败，请重试", true);
  }
});

$("#revealButton").addEventListener("click", async () => {
  const data = await loadReadings();
  const id = `${state.upper.number}-${state.lower.number}-${state.line}`;
  const entry = data.entries.find((item) => item.id === id);
  if (!entry) throw new Error(`未找到 ${id}`);
  renderResult(entry);
  showPanel("#resultPanel");
});

$("#restartButton").addEventListener("click", () => location.reload());

const wechatDialog = $("#wechatDialog");
$("#wechatButton").addEventListener("click", () => {
  if (typeof wechatDialog.showModal === "function") {
    wechatDialog.showModal();
  } else {
    wechatDialog.setAttribute("open", "");
  }
});
const closeWechatDialog = () => {
  if (typeof wechatDialog.close === "function") wechatDialog.close();
  else wechatDialog.removeAttribute("open");
};
$("#wechatCloseButton").addEventListener("click", closeWechatDialog);
wechatDialog.addEventListener("click", (event) => {
  if (event.target === wechatDialog) closeWechatDialog();
});

loadReadings().catch((error) => console.error(error));
