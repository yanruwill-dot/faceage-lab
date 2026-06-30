const metrics = [
  { id: "lines", label: "细纹 / 表情纹", good: false, weight: 1.15 },
  { id: "spots", label: "色斑 / 暗沉", good: false, weight: 1.05 },
  { id: "pores", label: "毛孔 / 粗糙", good: false, weight: 0.8 },
  { id: "elasticity", label: "紧致 / 弹性", good: true, weight: 1.1 },
  { id: "hydration", label: "水润 / 屏障", good: true, weight: 1.0 },
  { id: "redness", label: "泛红 / 敏感", good: false, weight: 0.7 },
  { id: "sleep", label: "睡眠恢复", good: true, weight: 0.85 },
  { id: "sun", label: "防晒稳定度", good: true, weight: 1.2 }
];

const state = {
  lines: 4,
  spots: 4,
  pores: 4,
  elasticity: 6,
  hydration: 6,
  redness: 3,
  sleep: 6,
  sun: 5
};

let modelLoadPromise = null;

const adviceMap = {
  lines: {
    skin: "细纹优先做“防晒 + 保湿 + 夜间温和维 A/视黄醇”三件事，先连续 8-12 周看耐受。",
    aesthetic: "动态纹可咨询肉毒毒素注射；静态纹和容量流失要由医生判断是否适合填充、射频或激光。"
  },
  spots: {
    skin: "色斑和暗沉先把 SPF 30+ 广谱防晒做稳定，再考虑烟酰胺、维 C、壬二酸等低刺激方案。",
    aesthetic: "斑点治疗不要盲打光电，先让皮肤科区分晒斑、黄褐斑、炎症后色沉和可疑皮损。"
  },
  pores: {
    skin: "毛孔粗糙先控油清洁和规律代谢，避免磨砂猛搓；耐受后再加入酸类或维 A。",
    aesthetic: "毛孔、痘坑、质地可咨询点阵激光、微针或射频，但需要评估炎症、肤色和反黑风险。"
  },
  elasticity: {
    skin: "紧致不足时，别只盯单品；优先蛋白质摄入、抗阻训练、睡眠和长期防晒。",
    aesthetic: "轻中度松弛可咨询超声、射频、再生类项目；明显下垂要让医生评估是否已超出非手术收益区间。"
  },
  hydration: {
    skin: "屏障弱先停掉高刺激叠加，使用温和洁面、神经酰胺/甘油类保湿和短周期修护。",
    aesthetic: "干敏状态不适合急着做刺激性项目，先修护 2-4 周，再让医生评估光电或注射。"
  },
  redness: {
    skin: "泛红敏感先减少酸、酒精香精和冷热刺激，记录诱因；长期潮红或刺痛建议皮肤科确认。",
    aesthetic: "红血丝和炎症期不能一概用医美解决，需先排除玫瑰痤疮、皮炎或屏障损伤。"
  },
  sleep: {
    skin: "睡眠恢复差会放大暗沉、浮肿和炎症；先固定起床时间、减少睡前酒精和高糖夜宵。",
    aesthetic: "状态性疲惫不要急着注射，先把睡眠、鼻炎、压力和体重波动这些基础因素排查掉。"
  },
  sun: {
    skin: "防晒不稳定时，任何抗老和淡斑都会打折；广谱 SPF 30+、足量、补涂、帽子墨镜一起做。",
    aesthetic: "近期暴晒或晒伤后不建议立刻做光电，先恢复屏障并咨询医生安排治疗窗口。"
  }
};

const els = {
  sliders: document.getElementById("sliders"),
  realAge: document.getElementById("realAge"),
  skinType: document.getElementById("skinType"),
  visualAge: document.getElementById("visualAge"),
  heroAge: document.getElementById("heroAge"),
  heroScore: document.getElementById("heroScore"),
  ageDelta: document.getElementById("ageDelta"),
  scoreText: document.getElementById("scoreText"),
  scoreBar: document.getElementById("scoreBar"),
  insightStrip: document.getElementById("insightStrip"),
  skinAdvice: document.getElementById("skinAdvice"),
  aestheticAdvice: document.getElementById("aestheticAdvice"),
  healthAdvice: document.getElementById("healthAdvice"),
  medicalAdvice: document.getElementById("medicalAdvice"),
  upload: document.getElementById("facePhoto"),
  uploadPreview: document.getElementById("uploadPreview"),
  photoAnalysis: document.getElementById("photoAnalysis"),
  loadSample: document.getElementById("loadSample"),
  copyReport: document.getElementById("copyReport")
};

function renderSliders() {
  els.sliders.innerHTML = metrics.map((metric) => `
    <label class="slider-row" for="${metric.id}">
      <span class="slider-head">
        <span>${metric.label}</span>
        <output id="${metric.id}Value">${state[metric.id]}</output>
      </span>
      <input id="${metric.id}" type="range" min="0" max="10" value="${state[metric.id]}" />
    </label>
  `).join("");

  metrics.forEach((metric) => {
    const input = document.getElementById(metric.id);
    const output = document.getElementById(`${metric.id}Value`);
    input.addEventListener("input", () => {
      state[metric.id] = Number(input.value);
      output.value = input.value;
      updateReport();
    });
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function calculate() {
  const age = clamp(Number(els.realAge.value) || 32, 16, 85);
  let penalty = 0;
  let scoreRaw = 0;

  metrics.forEach((metric) => {
    const value = state[metric.id];
    const normalized = metric.good ? value : 10 - value;
    scoreRaw += normalized * metric.weight;
    penalty += (metric.good ? 5 - value : value - 5) * metric.weight;
  });

  const maxScore = metrics.reduce((sum, metric) => sum + 10 * metric.weight, 0);
  const score = clamp(Math.round((scoreRaw / maxScore) * 100), 0, 100);
  const skinTypePenalty = els.skinType.value === "sensitive" || els.skinType.value === "dry" ? 1 : 0;
  const modelAge = Number(els.upload?.dataset.modelAge || 0);
  const manualAge = clamp(Math.round(age + penalty * 0.72 + skinTypePenalty), 16, 90);
  const visualAge = modelAge ? Math.round(modelAge) : manualAge;
  const riskFlags = [...document.querySelectorAll(".riskFlag:checked")].map((flag) => flag.value);

  return { age, score, visualAge, delta: visualAge - age, riskFlags };
}

function getPriorityIds() {
  return metrics
    .map((metric) => {
      const value = state[metric.id];
      const need = metric.good ? 10 - value : value;
      return { id: metric.id, label: metric.label, need: need * metric.weight };
    })
    .sort((a, b) => b.need - a.need)
    .slice(0, 3);
}

function list(items) {
  return items.map((item) => `<li>${item}</li>`).join("");
}

function updateReport() {
  const result = calculate();
  const priorities = getPriorityIds();
  const ageTone = result.delta <= -3
    ? `比实际年龄年轻 ${Math.abs(result.delta)} 岁，核心优势是恢复力和皮肤稳定度。`
    : result.delta <= 2
      ? "和实际年龄基本一致，适合做稳态维护，不必急着上强项目。"
      : `比实际年龄显老 ${result.delta} 岁，优先处理拖后腿的前三个指标。`;

  els.visualAge.textContent = result.visualAge;
  els.heroAge.textContent = result.visualAge;
  els.heroScore.textContent = result.score;
  els.ageDelta.textContent = ageTone;
  els.scoreText.textContent = `综合状态 ${result.score} / 100`;
  els.scoreBar.style.width = `${result.score}%`;

  els.insightStrip.innerHTML = priorities.map((item, index) => `
    <div class="insight">
      <strong>${index + 1}. ${item.label}</strong>
      <span>${index === 0 ? "第一优先级，最影响视觉年龄。" : index === 1 ? "第二优先级，适合并行改善。" : "第三优先级，作为维护动作。"}</span>
    </div>
  `).join("");

  els.skinAdvice.innerHTML = list([
    ...priorities.map((item) => adviceMap[item.id].skin),
    "早晨固定：温和清洁、保湿、广谱防晒；晚上固定：清洁、修护、一个主力功效，不要堆满全脸。"
  ]);

  els.aestheticAdvice.innerHTML = list([
    ...priorities.map((item) => adviceMap[item.id].aesthetic),
    "所有注射、光电、剥脱类项目都应选择正规医疗机构，明确禁忌证、恢复期、失败风险和替代方案。"
  ]);

  els.healthAdvice.innerHTML = list([
    "每周至少 2 次抗阻训练，蛋白质吃够，体重快速波动会直接影响面部松弛和疲态。",
    "连续 14 天记录睡眠、饮酒、压力、月经/过敏和皮肤爆发点，比盲买护肤品更有价值。",
    "长期痤疮、潮红、脱屑、色素加深或疑似过敏，先看皮肤科，不要把炎症当成单纯“变老”。"
  ]);

  const riskAdvice = result.riskFlags.length
    ? [
        "你勾选了安全红旗：先暂停自行刷酸、强功效叠加、注射和光电项目，优先线下就医确认。",
        "痣或斑点出现不对称、边界不齐、颜色不均、直径变化、快速演变时，应尽快找皮肤科排查。",
        "妊娠、哺乳、免疫/凝血问题或正在用药时，任何医美项目都需要医生逐项评估。"
      ]
    : [
        "当前未勾选明显红旗，但本工具不能排除疾病；有新发、快速变化或持续不适，仍需面诊。",
        "医美前要问清楚：适应证、禁忌证、医生资质、产品批号、恢复期、并发症处理方式。"
      ];
  els.medicalAdvice.innerHTML = list(riskAdvice);
}

function setMetric(id, value) {
  state[id] = clamp(Math.round(value), 0, 10);
  const input = document.getElementById(id);
  const output = document.getElementById(`${id}Value`);
  if (input) input.value = state[id];
  if (output) output.value = state[id];
}

async function loadFaceModels() {
  if (!window.faceapi) throw new Error("真实年龄模型未加载成功。");
  if (!modelLoadPromise) {
    modelLoadPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri("./models"),
      faceapi.nets.ageGenderNet.loadFromUri("./models")
    ]);
  }
  await modelLoadPromise;
}

function imageFromFile(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => resolve({ img, url });
    img.onerror = () => reject(new Error("图片读取失败，请换一张清晰正脸照片。"));
    img.src = url;
  });
}

function applyModelAgeToMetrics(modelAge, realAge) {
  const ageGap = clamp(modelAge - realAge, -12, 16);
  const lift = clamp(ageGap + 3, 0, 16);
  setMetric("lines", clamp(3 + lift * 0.34, 0, 10));
  setMetric("spots", clamp(3 + lift * 0.28, 0, 10));
  setMetric("pores", clamp(4 + lift * 0.16, 0, 10));
  setMetric("elasticity", clamp(7 - lift * 0.25, 0, 10));
  setMetric("hydration", clamp(7 - lift * 0.18, 0, 10));
  setMetric("sleep", clamp(7 - lift * 0.22, 0, 10));
  setMetric("sun", clamp(6 - lift * 0.18, 0, 10));
}

async function analyzeFaceAge(file) {
  await loadFaceModels();
  const { img, url } = await imageFromFile(file);
  try {
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.35 });
    const detection = await faceapi.detectSingleFace(img, options).withAgeAndGender();
    if (!detection) {
      return { ok: false, reason: "模型没有检测到清晰正脸，已改用本地像素兜底分析。" };
    }

    const realAge = clamp(Number(els.realAge.value) || 32, 16, 85);
    const estimatedAge = clamp(detection.age, 16, 90);
    applyModelAgeToMetrics(estimatedAge, realAge);
    els.upload.dataset.modelAge = String(Math.round(estimatedAge));

    return {
      ok: true,
      age: estimatedAge,
      score: detection.detection.score,
      gender: detection.gender,
      summary: `真实模型已完成：检测到 1 张人脸，模型估计视觉年龄 ${Math.round(estimatedAge)} 岁，置信度 ${Math.round(detection.detection.score * 100)}%。照片未上传服务器。`
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function analyzeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 360;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const scale = Math.max(size / img.width, size / img.height);
      const drawWidth = img.width * scale;
      const drawHeight = img.height * scale;
      ctx.drawImage(img, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
      const { data } = ctx.getImageData(0, 0, size, size);

      let sum = 0;
      let sumSq = 0;
      let redDominance = 0;
      let warmPixels = 0;
      let texture = 0;
      let darkPixels = 0;
      let centerBrightness = 0;
      let centerCount = 0;
      const step = 4;

      for (let y = 1; y < size - 1; y += step) {
        for (let x = 1; x < size - 1; x += step) {
          const idx = (y * size + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const right = ((y * size + x + 1) * 4);
          const down = (((y + 1) * size + x) * 4);
          const lumRight = 0.2126 * data[right] + 0.7152 * data[right + 1] + 0.0722 * data[right + 2];
          const lumDown = 0.2126 * data[down] + 0.7152 * data[down + 1] + 0.0722 * data[down + 2];

          sum += lum;
          sumSq += lum * lum;
          texture += Math.abs(lum - lumRight) + Math.abs(lum - lumDown);
          redDominance += Math.max(0, r - (g + b) / 2);
          if (r > 90 && g > 55 && b > 40 && r > b * 1.08) warmPixels += 1;
          if (lum < 58) darkPixels += 1;
          if (x > size * 0.27 && x < size * 0.73 && y > size * 0.2 && y < size * 0.82) {
            centerBrightness += lum;
            centerCount += 1;
          }
        }
      }

      const samples = Math.floor((size / step) * (size / step));
      const mean = sum / samples;
      const variance = Math.max(0, sumSq / samples - mean * mean);
      const contrast = Math.sqrt(variance);
      const textureScore = clamp((texture / samples - 11) / 3.6, 0, 10);
      const rednessScore = clamp((redDominance / samples - 7) / 4.2, 0, 10);
      const spotScore = clamp((darkPixels / samples) * 42 + (150 - mean) / 22, 0, 10);
      const hydrationScore = clamp(10 - Math.abs(172 - mean) / 16 - contrast / 38, 0, 10);
      const sunScore = clamp(10 - spotScore * 0.75 - rednessScore * 0.35, 0, 10);
      const centerMean = centerBrightness / Math.max(1, centerCount);
      const elasticityScore = clamp(7.5 - textureScore * 0.42 - Math.max(0, 128 - centerMean) / 22, 0, 10);
      const poreScore = clamp(textureScore * 0.82 + contrast / 22, 0, 10);
      const lineScore = clamp(textureScore * 0.72 + contrast / 30 + spotScore * 0.22, 0, 10);
      const warmRatio = warmPixels / samples;

      URL.revokeObjectURL(url);
      resolve({
        lines: lineScore,
        spots: spotScore,
        pores: poreScore,
        elasticity: elasticityScore,
        hydration: hydrationScore,
        redness: rednessScore,
        sleep: clamp(7 - spotScore * 0.22 - rednessScore * 0.18 - Math.max(0, 0.2 - warmRatio) * 8, 0, 10),
        sun: sunScore,
        summary: `已分析图片：亮度 ${Math.round(mean)}、纹理 ${Math.round(textureScore)}/10、暗沉 ${Math.round(spotScore)}/10、泛红 ${Math.round(rednessScore)}/10。结果已自动写入指标。`
      });
    };
    img.onerror = () => reject(new Error("图片读取失败，请换一张清晰正脸照片。"));
    img.src = url;
  });
}

function buildTextReport() {
  const result = calculate();
  const priorities = getPriorityIds().map((item) => item.label).join("、");
  return [
    "FaceAge Lab 视觉年龄报告",
    `实际年龄：${result.age} 岁`,
    `视觉年龄：${result.visualAge} 岁`,
    `综合状态：${result.score}/100`,
    `优先改善：${priorities}`,
    `医学边界：本报告仅用于健康教育和自我观察，不诊断疾病，不替代医生面诊。`
  ].join("\n");
}

function bindEvents() {
  els.realAge.addEventListener("input", updateReport);
  els.skinType.addEventListener("change", updateReport);
  document.querySelectorAll(".riskFlag").forEach((flag) => flag.addEventListener("change", updateReport));

  els.upload.addEventListener("change", async () => {
    const file = els.upload.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    els.uploadPreview.style.backgroundImage = `url("${url}")`;
    els.uploadPreview.classList.add("has-image");
    delete els.upload.dataset.modelAge;
    els.photoAnalysis.textContent = "正在加载真实年龄模型并分析人脸...";
    try {
      const modelResult = await analyzeFaceAge(file);
      if (modelResult.ok) {
        els.photoAnalysis.textContent = modelResult.summary;
      } else {
        const photoState = await analyzeImage(file);
        Object.entries(photoState).forEach(([key, value]) => {
          if (key in state) setMetric(key, value);
        });
        els.photoAnalysis.textContent = `${modelResult.reason} ${photoState.summary}`;
      }
      updateReport();
    } catch (error) {
      try {
        const photoState = await analyzeImage(file);
        Object.entries(photoState).forEach(([key, value]) => {
          if (key in state) setMetric(key, value);
        });
        els.photoAnalysis.textContent = `真实模型暂不可用，已用本地像素兜底。${photoState.summary}`;
        updateReport();
      } catch {
        els.photoAnalysis.textContent = error.message;
      }
    }
  });

  els.loadSample.addEventListener("click", () => {
    Object.assign(state, {
      lines: 6,
      spots: 7,
      pores: 5,
      elasticity: 4,
      hydration: 4,
      redness: 3,
      sleep: 4,
      sun: 3
    });
    els.realAge.value = 36;
    els.skinType.value = "mixed";
    renderSliders();
    updateReport();
    document.getElementById("test").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.copyReport.addEventListener("click", async () => {
    const report = buildTextReport();
    try {
      await navigator.clipboard.writeText(report);
      els.copyReport.textContent = "已复制";
    } catch {
      const box = document.createElement("textarea");
      box.value = report;
      box.setAttribute("readonly", "readonly");
      box.style.position = "fixed";
      box.style.left = "-9999px";
      document.body.appendChild(box);
      box.select();
      els.copyReport.textContent = document.execCommand("copy") ? "已复制" : "可手动复制";
      box.remove();
    }
    setTimeout(() => {
      els.copyReport.textContent = "复制";
    }, 1400);
  });
}

renderSliders();
bindEvents();
updateReport();
