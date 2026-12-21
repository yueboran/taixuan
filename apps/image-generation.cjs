'use strict';

/**
 * 太玄 - 图片生成测试服务
 * 支持文生图 (/images/generations) 与单图编辑/多图融合 (/chat/completions)，自动解析保存 PNG 并管理历史记录
 */

const fs = require('node:fs');
const path = require('node:path');

const JOBS_FILE = path.join(__dirname, '.image-generation-jobs.json');
const OUTPUT_DIR = path.join(__dirname, '..', 'data', 'image-outputs');
const MAX_JOBS = 300;
const controllersKey = Symbol.for('starmap.image-job-controllers');
const jobControllers = globalThis[controllersKey] || (globalThis[controllersKey] = new Map());

function ensureOutputDir() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function readJobs() {
  if (!fs.existsSync(JOBS_FILE)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(JOBS_FILE, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeJobs(jobs) {
  const trimmed = jobs.slice(0, MAX_JOBS);
  const tempFile = `${JOBS_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(trimmed, null, 2), 'utf8');
  fs.renameSync(tempFile, JOBS_FILE);
}

function updateJob(jobId, patch) {
  const jobs = readJobs();
  const next = jobs.map((j) => (j.id === jobId ? { ...j, ...patch } : j));
  writeJobs(next);
  return next.find((j) => j.id === jobId) || null;
}

function resolveRootBaseUrl(baseURL) {
  return String(baseURL || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/images\/generations$/, '')
    .replace(/\/chat\/completions$/, '')
    .replace(/\/models$/, '');
}

function isGeminiImageModel(modelId) {
  return /gemini/i.test(String(modelId || ''));
}

function buildEffectivePrompt(prompt, negativePrompt, useSemanticNegative) {
  const base = String(prompt || '').trim();
  const neg = String(negativePrompt || '').trim();
  if (!useSemanticNegative || !neg) return base;
  return `${base}\n\n[Negative constraints - avoid these elements: ${neg}]`;
}

const ASPECT_RATIO_SIZE_MAP = {
  '1:1': '1024x1024',
  '16:9': '1344x768',
  '9:16': '768x1344',
  '4:3': '1280x960',
  '3:4': '960x1280',
};

function resolveSizeAndAspectRatio(sizeInput, aspectRatioInput) {
  const ratio = String(aspectRatioInput || '').trim();
  const rawSize = String(sizeInput || '').trim() || ASPECT_RATIO_SIZE_MAP[ratio] || '1024x1024';
  const sizeMatch = rawSize.match(/^(\d+)\s*[xX*]\s*(\d+)$/);
  const width = sizeMatch ? Number(sizeMatch[1]) : 1024;
  const height = sizeMatch ? Number(sizeMatch[2]) : 1024;
  let resolvedRatio = ratio;
  if (!resolvedRatio && width > 0 && height > 0) {
    const r = width / height;
    if (Math.abs(r - 1) < 0.05) resolvedRatio = '1:1';
    else if (Math.abs(r - 16 / 9) < 0.12) resolvedRatio = '16:9';
    else if (Math.abs(r - 9 / 16) < 0.12) resolvedRatio = '9:16';
    else if (Math.abs(r - 4 / 3) < 0.1) resolvedRatio = '4:3';
    else if (Math.abs(r - 3 / 4) < 0.1) resolvedRatio = '3:4';
  }
  return { width, height, size: `${width}x${height}`, aspectRatio: resolvedRatio };
}

async function saveImageSourceToFile(source, filePath) {
  const str = String(source || '').trim();
  if (!str) return false;
  if (str.startsWith('http://') || str.startsWith('https://')) {
    const dlRes = await fetch(str, { signal: AbortSignal.timeout(60000) });
    if (!dlRes.ok) throw new Error(`下载远端图片失败 (HTTP ${dlRes.status})`);
    const buf = Buffer.from(await dlRes.arrayBuffer());
    fs.writeFileSync(filePath, buf);
    return true;
  }
  const cleanB64 = str.replace(/^data:image\/[^;]+;base64,/, '');
  fs.writeFileSync(filePath, Buffer.from(cleanB64, 'base64'));
  return true;
}

/**
 * 后台异步执行图片生成请求
 */
async function executeImageJob(jobId, reqPayload) {
  ensureOutputDir();
  const startAt = Date.now();
  const rootBase = resolveRootBaseUrl(reqPayload.baseURL);
  const isEditMode = reqPayload.mode === 'edit' && Array.isArray(reqPayload.images) && reqPayload.images.length > 0;
  const targetUrl = isEditMode
    ? `${rootBase}/chat/completions`
    : `${rootBase}${String(reqPayload.endpointPath || '/images/generations').startsWith('/') ? '' : '/'}${reqPayload.endpointPath || '/images/generations'}`;

  const controller = new AbortController();
  jobControllers.set(jobId, controller);

  try {
    updateJob(jobId, {
      stage: 'inferring',
      stageLabel: isEditMode ? '模型正在执行图像编辑 / 融合推理...' : '模型正在执行文生图扩散推理...'
    });

    const headers = {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    };
    if (reqPayload.apiKey) {
      headers['Authorization'] = `Bearer ${String(reqPayload.apiKey).trim()}`;
    }

    const modelIdStr = String(reqPayload.modelId || 'qwen-image-2.1-turbo');
    const isGemini = isGeminiImageModel(modelIdStr);
    const { width, height, size: normalizedSize, aspectRatio } = resolveSizeAndAspectRatio(
      reqPayload.size,
      reqPayload.aspectRatio
    );
    const imageSize = String(reqPayload.imageSize || '').trim();
    const effectiveCount = Math.max(1, Math.min(4, Number(reqPayload.n) || 1));
    const effectivePrompt = buildEffectivePrompt(reqPayload.prompt, reqPayload.negativePrompt, isGemini);

    const resolvedSeed =
      reqPayload.seed !== undefined && reqPayload.seed !== '' && Number(reqPayload.seed) >= 0
        ? Math.floor(Number(reqPayload.seed))
        : Math.floor(Math.random() * 2147483647);

    const steps = Number(reqPayload.steps) || 8;
    const cfgScale = reqPayload.cfgScale !== undefined && reqPayload.cfgScale !== '' ? Number(reqPayload.cfgScale) : 1.0;
    const sigmas = Array.isArray(reqPayload.sigmas) && reqPayload.sigmas.length > 0 ? reqPayload.sigmas : null;

    let bodyObj;
    if (isEditMode) {
      const contentParts = [{ type: 'text', text: effectivePrompt }];
      for (const imgUrl of reqPayload.images) {
        if (imgUrl) {
          contentParts.push({
            type: 'image_url',
            image_url: { url: String(imgUrl) }
          });
        }
      }
      if (isGemini) {
        const extraBody = {};
        if (aspectRatio) extraBody.aspect_ratio = aspectRatio;
        if (imageSize) extraBody.image_size = imageSize;
        bodyObj = {
          model: modelIdStr,
          messages: [{ role: 'user', content: contentParts }],
          n: effectiveCount,
          ...(Object.keys(extraBody).length > 0 ? { extra_body: extraBody } : {}),
        };
      } else {
        const extraBody = {
          width,
          height,
          seed: resolvedSeed,
          true_cfg_scale: cfgScale,
          num_inference_steps: steps
        };
        if (sigmas) {
          extraBody.extra_args = { sigmas };
        }
        bodyObj = {
          model: modelIdStr,
          messages: [{ role: 'user', content: contentParts }],
          extra_body: extraBody
        };
      }
    } else if (isGemini) {
      bodyObj = {
        model: modelIdStr,
        prompt: effectivePrompt,
        size: normalizedSize,
        n: effectiveCount,
        response_format: 'b64_json',
      };
      if (aspectRatio) bodyObj.aspect_ratio = aspectRatio;
      if (imageSize) bodyObj.image_size = imageSize;
    } else {
      bodyObj = {
        model: modelIdStr,
        prompt: effectivePrompt,
        size: normalizedSize,
        n: effectiveCount,
        seed: resolvedSeed,
        true_cfg_scale: cfgScale,
        num_inference_steps: steps,
        response_format: 'b64_json'
      };
      if (reqPayload.negativePrompt) {
        bodyObj.negative_prompt = String(reqPayload.negativePrompt);
      }
      if (sigmas) {
        bodyObj.extra_params = { sigmas };
      }
    }

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyObj),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])
    });

    if (controller.signal.aborted) return;

    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const errMsg =
        parsed?.error?.message ||
        parsed?.detail ||
        parsed?.message ||
        (rawText ? `HTTP ${res.status}: ${rawText.slice(0, 200)}` : `HTTP ${res.status}`);
      updateJob(jobId, {
        status: 'failed',
        stage: 'failed',
        stageLabel: '生成失败',
        finishedAt: Date.now(),
        durationMs: Date.now() - startAt,
        error: errMsg
      });
      return;
    }

    updateJob(jobId, { stage: 'saving', stageLabel: '正在解析并保存生成图片...' });

    const imageSources = [];
    if (Array.isArray(parsed?.data)) {
      for (const item of parsed.data) {
        if (item?.b64_json) imageSources.push(item.b64_json);
        else if (item?.url) imageSources.push(item.url);
      }
    }
    if (imageSources.length === 0 && Array.isArray(parsed?.choices)) {
      const msgContent = parsed.choices[0]?.message?.content;
      if (Array.isArray(msgContent)) {
        for (const part of msgContent) {
          if (part?.image_url?.url) imageSources.push(part.image_url.url);
        }
      } else if (typeof msgContent === 'string' && msgContent.includes('data:image/')) {
        imageSources.push(msgContent.trim());
      }
    }
    if (imageSources.length === 0 && parsed?.image_base64) {
      imageSources.push(parsed.image_base64);
    }

    if (imageSources.length === 0) {
      throw new Error(`接口返回中未找到图像数据：${rawText.slice(0, 200)}`);
    }

    const savedImages = [];
    for (let i = 0; i < imageSources.length; i++) {
      const fileName = `${jobId}_${i}.png`;
      const filePath = path.join(OUTPUT_DIR, fileName);
      await saveImageSourceToFile(imageSources[i], filePath);
      const stat = fs.statSync(filePath);
      savedImages.push({
        fileName,
        fileSize: stat.size,
        url: `/opencode-api/image-studio/files/${fileName}`
      });
    }

    updateJob(jobId, {
      status: 'succeeded',
      stage: 'succeeded',
      stageLabel: '图片生成完成',
      finishedAt: Date.now(),
      durationMs: Date.now() - startAt,
      images: savedImages,
      imageUrl: savedImages[0]?.url || ''
    });
  } catch (err) {
    if (controller.signal.aborted || err?.name === 'AbortError') {
      return;
    }
    updateJob(jobId, {
      status: 'failed',
      stage: 'failed',
      stageLabel: '请求异常',
      finishedAt: Date.now(),
      durationMs: Date.now() - startAt,
      error: err?.name === 'TimeoutError' ? '图片生成超时（超过 5 分钟）' : (err?.message || '未知错误')
    });
  } finally {
    jobControllers.delete(jobId);
  }
}

function startImageJob(payload) {
  if (!payload?.baseURL) {
    throw new Error('请先选择或填写图片生成模型服务端点 (Base URL)');
  }
  if (!String(payload?.prompt || '').trim()) {
    throw new Error('请输入图像描述提示词 (Prompt)');
  }
  if (payload.mode === 'edit' && (!Array.isArray(payload.images) || payload.images.length === 0)) {
    throw new Error('图像编辑 / 多图融合模式请至少上传 1 张参考图');
  }

  const now = Date.now();
  const jobId = `img_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const job = {
    id: jobId,
    status: 'running',
    stage: 'submitting',
    stageLabel: '正在提交请求至图像模型...',
    createdAt: now,
    startedAt: now,
    finishedAt: null,
    durationMs: 0,
    providerId: String(payload.providerId || 'custom'),
    providerName: String(payload.providerName || payload.providerId || '自定义端点'),
    modelId: String(payload.modelId || ''),
    modelName: String(payload.modelName || payload.modelId || '图像模型'),
    mode: payload.mode === 'edit' ? 'edit' : 't2i',
    refImageCount: Array.isArray(payload.images) ? payload.images.length : 0,
    prompt: String(payload.prompt || ''),
    negativePrompt: String(payload.negativePrompt || ''),
    params: {
      steps: Number(payload.steps) || 8,
      cfgScale: payload.cfgScale !== undefined ? Number(payload.cfgScale) : 1.0,
      size: String(payload.size || '1024x1024'),
      n: Number(payload.n) || 1,
      seed: payload.seed ?? -1,
      sigmaPreset: String(payload.sigmaPreset || 'default')
    },
    images: [],
    imageUrl: '',
    error: ''
  };

  const jobs = readJobs();
  jobs.unshift(job);
  writeJobs(jobs);

  setImmediate(() => {
    void executeImageJob(jobId, payload);
  });
  return job;
}

function listImageJobs() {
  return readJobs();
}

function getImageJob(jobId) {
  return readJobs().find((j) => j.id === jobId) || null;
}

function deleteImageJob(jobId) {
  const controller = jobControllers.get(jobId);
  if (controller) {
    controller.abort();
    jobControllers.delete(jobId);
  }
  const jobs = readJobs();
  const target = jobs.find((j) => j.id === jobId);
  if (target && Array.isArray(target.images)) {
    for (const img of target.images) {
      if (!img?.fileName) continue;
      const fp = path.join(OUTPUT_DIR, path.basename(img.fileName));
      try {
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      } catch {
        // 忽略清理异常
      }
    }
  }
  const next = jobs.filter((j) => j.id !== jobId);
  writeJobs(next);
  return { deleted: true, id: jobId };
}

function getImageFilePath(filename) {
  const safeName = path.basename(String(filename || ''));
  if (!safeName || !/\.(png|jpg|jpeg|webp)$/i.test(safeName)) return null;
  const fullPath = path.join(OUTPUT_DIR, safeName);
  return fs.existsSync(fullPath) ? fullPath : null;
}

module.exports = {
  startImageJob,
  listImageJobs,
  getImageJob,
  deleteImageJob,
  getImageFilePath
};
