'use strict';

/**
 * 太玄 - 视频生成测试服务
 * 负责代理调用上游视频生成模型（multipart/form-data 或 JSON）、保存生成的 MP4 文件并管理生成任务历史
 */

const fs = require('node:fs');
const path = require('node:path');

const JOBS_FILE = path.join(__dirname, '.video-generation-jobs.json');
const OUTPUT_DIR = path.join(__dirname, '..', 'data', 'video-outputs');
const MAX_JOBS = 200;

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

function dataUrlToBlob(dataUrl, fallbackMime = 'image/png') {
  const raw = String(dataUrl || '');
  const marker = ';base64,';
  const idx = raw.indexOf(marker);
  if (raw.startsWith('data:') && idx > 5) {
    const mime = raw.slice(5, idx) || fallbackMime;
    const b64 = raw.slice(idx + marker.length).replace(/\s+/g, '');
    const buf = Buffer.from(b64, 'base64');
    return { blob: new Blob([buf], { type: mime }), mime, byteLength: buf.length };
  }
  const buf = Buffer.from(raw, 'base64');
  return { blob: new Blob([buf], { type: fallbackMime }), mime: fallbackMime, byteLength: buf.length };
}

function resolveTargetEndpoint(baseURL, endpointPath) {
  const cleanBase = String(baseURL || '').trim().replace(/\/+$/, '');
  const ep = String(endpointPath || '/videos/sync').trim();
  if (ep.startsWith('http://') || ep.startsWith('https://')) {
    return ep;
  }
  // 如果 baseURL 已经包含完整路径后缀（如 /videos/sync），直接使用
  if (cleanBase.endsWith('/videos/sync') || cleanBase.endsWith(ep)) {
    return cleanBase;
  }
  const rootBase = cleanBase
    .replace(/\/chat\/completions$/, '')
    .replace(/\/images\/generations$/, '')
    .replace(/\/models$/, '');
  return `${rootBase}${ep.startsWith('/') ? '' : '/'}${ep}`;
}

/**
 * 后台执行视频生成请求并落盘 MP4
 */
async function executeVideoJob(jobId, reqPayload) {
  ensureOutputDir();
  const startAt = Date.now();
  const targetUrl = resolveTargetEndpoint(reqPayload.baseURL, reqPayload.endpointPath);

  try {
    updateJob(jobId, { stage: 'inferring', stageLabel: '模型正在推理与合成音视频...' });

    const headers = {};
    if (reqPayload.apiKey) {
      headers['Authorization'] = `Bearer ${String(reqPayload.apiKey).trim()}`;
    }

    const debugSummary = {};
    let requestBody;
    const submitFormat = reqPayload.submitFormat || 'multipart';

    if (submitFormat === 'multipart') {
      const form = new FormData();
      const setField = (k, v) => {
        debugSummary[k] = v;
        form.append(k, String(v));
      };
      if (reqPayload.modelId) setField('model', String(reqPayload.modelId));
      form.append('prompt', String(reqPayload.prompt || ''));

      // 解析分辨率 "1344x768" 为 width 与 height，并附带 aspect_ratio
      if (reqPayload.size) {
        const sizeMatch = String(reqPayload.size).trim().match(/^(\d+)\s*[xX*]\s*(\d+)$/);
        if (sizeMatch) {
          const w = Number(sizeMatch[1]);
          const h = Number(sizeMatch[2]);
          setField('width', String(w));
          setField('height', String(h));
          if (w === 1344 && h === 768) {
            setField('aspect_ratio', '16:9');
          } else if (w === 768 && h === 1344) {
            setField('aspect_ratio', '9:16');
          }
        }
      }

      if (reqPayload.steps !== undefined && reqPayload.steps !== '') {
        setField('num_inference_steps', String(Math.floor(Number(reqPayload.steps)) || 5));
      }
      if (reqPayload.flowShift !== undefined && reqPayload.flowShift !== '') {
        setField('flow_shift', String(Number(reqPayload.flowShift)));
      }
      // 当 seed < 0 时自动生成随机正整数种子，避免服务端 int(None) 解析异常
      const resolvedSeed =
        reqPayload.seed !== undefined && reqPayload.seed !== '' && Number(reqPayload.seed) >= 0
          ? Math.floor(Number(reqPayload.seed))
          : Math.floor(Math.random() * 2147483647);
      setField('seed', String(resolvedSeed));
      setField('fps', String(Math.floor(Number(reqPayload.fps) || 24)));

      // 将任务类型、时长与音频流偏移打包到 extra_params JSON 字段
      const isFl2va = reqPayload.mode === 'fl2va' || reqPayload.mode === 'fl2va_end' || Boolean(reqPayload.firstFrameDataUrl);
      const extraObj = {
        task: isFl2va ? 'fl2va' : 't2va',
        duration: Math.floor(Number(reqPayload.duration)) || 5
      };
      if (reqPayload.audioFlowShift !== undefined && reqPayload.audioFlowShift !== '') {
        extraObj.audio_flow_shift = Number(reqPayload.audioFlowShift);
      }
      setField('extra_params', JSON.stringify(extraObj));

      // 按官方契约组装顶层 lora JSON 对象（MiniMax-H3 自动兜底默认 v1.3 Turbo LoRA）
      const isMiniMaxH3 = String(reqPayload.modelId || '').toLowerCase().includes('minimax-h3');
      const resolvedLoraName =
        String(reqPayload.loraName || '').trim() || (isMiniMaxH3 ? 'v1.3' : '');
      const resolvedLoraPath =
        String(reqPayload.loraPath || '').trim() ||
        (isMiniMaxH3
          ? '/data1/models/Minimax-h3-Turbo/minimax_h3_fl2v_turbo_4step_v1.3_768p_bf16.safetensors'
          : '');
      if (resolvedLoraName || resolvedLoraPath) {
        const loraObj = {
          name: resolvedLoraName || 'v1.3',
          path: resolvedLoraPath,
          scale:
            reqPayload.loraScale !== undefined && reqPayload.loraScale !== ''
              ? Number(reqPayload.loraScale)
              : 1.0
        };
        setField('lora', JSON.stringify(loraObj));
      }

      // 模式2（首帧）使用 input_reference；模式3（首尾帧）按顺序使用两次 input_references
      if (reqPayload.firstFrameDataUrl && reqPayload.lastFrameDataUrl) {
        const f1 = dataUrlToBlob(reqPayload.firstFrameDataUrl);
        const f2 = dataUrlToBlob(reqPayload.lastFrameDataUrl);
        const ext1 = f1.mime.includes('jpeg') || f1.mime.includes('jpg') ? 'jpg' : 'png';
        const ext2 = f2.mime.includes('jpeg') || f2.mime.includes('jpg') ? 'jpg' : 'png';
        form.append('input_references', f1.blob, `first_frame.${ext1}`);
        form.append('input_references', f2.blob, `last_frame.${ext2}`);
        debugSummary.input_references = [f1.byteLength, f2.byteLength];
      } else if (reqPayload.firstFrameDataUrl) {
        const { blob, mime, byteLength } = dataUrlToBlob(reqPayload.firstFrameDataUrl);
        const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
        form.append('input_reference', blob, `first_frame.${ext}`);
        debugSummary.input_reference = `${mime} (${byteLength} bytes)`;
      }
      requestBody = form;
    } else {
      headers['Content-Type'] = 'application/json';
      const jsonBody = {
        model: reqPayload.modelId || undefined,
        prompt: reqPayload.prompt || '',
        negative_prompt: reqPayload.negativePrompt || undefined,
        mode: reqPayload.mode || 't2va',
        num_inference_steps: reqPayload.steps !== undefined ? Number(reqPayload.steps) : undefined,
        flow_shift: reqPayload.flowShift !== undefined ? Number(reqPayload.flowShift) : undefined,
        audio_flow_shift:
          reqPayload.audioFlowShift !== undefined ? Number(reqPayload.audioFlowShift) : undefined,
        lora_scale: reqPayload.loraScale !== undefined ? Number(reqPayload.loraScale) : undefined,
        seed: Number(reqPayload.seed) >= 0 ? Number(reqPayload.seed) : undefined,
        size: reqPayload.size || undefined,
        first_frame: reqPayload.firstFrameDataUrl || undefined,
        last_frame: reqPayload.lastFrameDataUrl || undefined
      };
      requestBody = JSON.stringify(jsonBody);
    }

    // 视频生成耗时较长，超时设为 30 分钟
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: requestBody,
      signal: AbortSignal.timeout(1800000)
    });

    const contentType = String(res.headers.get('content-type') || '').toLowerCase();

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      let errMsg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(errText);
        errMsg = parsed?.error?.message || parsed?.detail || parsed?.message || errMsg;
      } catch {
        if (errText) errMsg = `HTTP ${res.status}: ${errText.slice(0, 200)}`;
      }
      updateJob(jobId, {
        status: 'failed',
        stage: 'failed',
        stageLabel: '生成失败',
        finishedAt: Date.now(),
        durationMs: Date.now() - startAt,
        error: `${errMsg} | 请求参数: ${JSON.stringify(debugSummary)}`
      });
      return;
    }

    updateJob(jobId, { stage: 'saving', stageLabel: '正在接收并保存视频文件...' });

    const filename = `${jobId}.mp4`;
    const filePath = path.join(OUTPUT_DIR, filename);

    if (contentType.includes('application/json')) {
      const json = await res.json();
      const b64 = json?.data?.[0]?.b64_json || json?.video_base64 || json?.b64_video;
      const remoteUrl = json?.data?.[0]?.url || json?.video_url || json?.url;

      if (b64) {
        const cleanB64 = String(b64).replace(/^data:[^;]+;base64,/, '');
        fs.writeFileSync(filePath, Buffer.from(cleanB64, 'base64'));
      } else if (remoteUrl) {
        const dlRes = await fetch(remoteUrl, { signal: AbortSignal.timeout(120000) });
        if (!dlRes.ok) throw new Error(`下载远端视频失败 (HTTP ${dlRes.status})`);
        const arrBuf = await dlRes.arrayBuffer();
        fs.writeFileSync(filePath, Buffer.from(arrBuf));
      } else {
        throw new Error(`接口返回 JSON 中未包含视频数据：${JSON.stringify(json).slice(0, 180)}`);
      }
    } else {
      // 直接接收 MP4 二进制流
      const arrBuf = await res.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      if (buf.length < 1024) {
        throw new Error(`返回的二进制体积过小 (${buf.length} bytes)，可能不是有效视频文件`);
      }
      fs.writeFileSync(filePath, buf);
    }

    const stat = fs.statSync(filePath);
    updateJob(jobId, {
      status: 'succeeded',
      stage: 'succeeded',
      stageLabel: '视频生成完成',
      finishedAt: Date.now(),
      durationMs: Date.now() - startAt,
      fileName: filename,
      fileSize: stat.size,
      videoUrl: `/opencode-api/video-studio/files/${filename}`
    });
  } catch (err) {
    updateJob(jobId, {
      status: 'failed',
      stage: 'failed',
      stageLabel: '请求异常',
      finishedAt: Date.now(),
      durationMs: Date.now() - startAt,
      error: err?.name === 'TimeoutError' ? '视频生成超时（超过 10 分钟）' : (err?.message || '未知错误')
    });
  }
}

/**
 * 创建并异步启动视频生成任务
 */
function startVideoJob(payload) {
  if (!payload?.baseURL) {
    throw new Error('请先选择或填写视频生成模型服务端点 (Base URL)');
  }
  if (!String(payload?.prompt || '').trim() && !payload?.firstFrameDataUrl) {
    throw new Error('请输入视频生成提示词或上传首帧图片');
  }

  const now = Date.now();
  const jobId = `vid_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const job = {
    id: jobId,
    status: 'running',
    stage: 'submitting',
    stageLabel: '正在提交请求至视频模型...',
    createdAt: now,
    startedAt: now,
    finishedAt: null,
    durationMs: 0,
    providerId: String(payload.providerId || 'custom'),
    providerName: String(payload.providerName || payload.providerId || '自定义端点'),
    modelId: String(payload.modelId || ''),
    modelName: String(payload.modelName || payload.modelId || '视频模型'),
    mode: String(payload.mode || 't2va'),
    prompt: String(payload.prompt || ''),
    negativePrompt: String(payload.negativePrompt || ''),
    params: {
      endpointPath: payload.endpointPath || '/videos/sync',
      submitFormat: payload.submitFormat || 'multipart',
      steps: payload.steps ?? 5,
      flowShift: payload.flowShift ?? 6,
      audioFlowShift: payload.audioFlowShift ?? 3.0,
      loraScale: payload.loraScale ?? 1.0,
      seed: payload.seed ?? -1,
      size: payload.size || '1344x768',
      hasFirstFrame: Boolean(payload.firstFrameDataUrl),
      hasLastFrame: Boolean(payload.lastFrameDataUrl)
    },
    fileName: '',
    fileSize: 0,
    videoUrl: '',
    error: ''
  };

  const jobs = readJobs();
  jobs.unshift(job);
  writeJobs(jobs);

  // 异步执行，不阻塞当前 HTTP 返回
  void executeVideoJob(jobId, payload);
  return job;
}

function listVideoJobs() {
  return readJobs();
}

function getVideoJob(jobId) {
  return readJobs().find((j) => j.id === jobId) || null;
}

function deleteVideoJob(jobId) {
  const jobs = readJobs();
  const target = jobs.find((j) => j.id === jobId);
  if (target?.fileName) {
    const filePath = path.join(OUTPUT_DIR, path.basename(target.fileName));
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // 忽略文件清理异常
    }
  }
  const next = jobs.filter((j) => j.id !== jobId);
  writeJobs(next);
  return { deleted: true, id: jobId };
}

function getVideoFilePath(filename) {
  const safeName = path.basename(String(filename || ''));
  if (!safeName || !safeName.endsWith('.mp4')) return null;
  const fullPath = path.join(OUTPUT_DIR, safeName);
  return fs.existsSync(fullPath) ? fullPath : null;
}

module.exports = {
  startVideoJob,
  listVideoJobs,
  getVideoJob,
  deleteVideoJob,
  getVideoFilePath
};
