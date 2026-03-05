const voiceTypeEl = document.getElementById('voiceType');
const mixEl = document.getElementById('mix');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const statusEl = document.getElementById('status');

let audioContext;
let micStream;
let source;
let outputGain;
let currentNodes = [];

function updateStatus(message) {
  statusEl.textContent = message;
}

function stopCurrentNodes() {
  for (const node of currentNodes) {
    try {
      node.disconnect();
    } catch {
      // ignore disconnect errors
    }
  }
  currentNodes = [];
}

function createDistortionCurve(amount) {
  const samples = 22050;
  const curve = new Float32Array(samples);
  const k = typeof amount === 'number' ? amount : 50;
  const deg = Math.PI / 180;

  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }

  return curve;
}

function rebuildEffectChain() {
  if (!source || !outputGain) return;

  stopCurrentNodes();

  const mix = Number(mixEl.value) / 100;
  const type = voiceTypeEl.value;
  const ctx = audioContext;

  const dryGain = new GainNode(ctx, { gain: 1 - mix * 0.7 });
  const wetGain = new GainNode(ctx, { gain: mix });
  source.connect(dryGain);
  dryGain.connect(outputGain);

  let effectIn = source;
  let effectOut = wetGain;
  const nodes = [dryGain, wetGain];

  if (type === 'normal') {
    source.connect(wetGain);
  }

  if (type === 'robot') {
    const mod = new OscillatorNode(ctx, { type: 'square', frequency: 35 + mix * 80 });
    const modDepth = new GainNode(ctx, { gain: 0.45 + mix * 0.45 });
    const ring = new GainNode(ctx, { gain: 0.3 + mix * 0.5 });

    effectIn.connect(ring);
    mod.connect(modDepth);
    modDepth.connect(ring.gain);
    ring.connect(effectOut);
    mod.start();

    nodes.push(mod, modDepth, ring);
  }

  if (type === 'deep') {
    const lowShelf = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 220, gain: 8 + mix * 10 });
    const lowPass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1100 - mix * 500, Q: 1 });

    effectIn.connect(lowShelf);
    lowShelf.connect(lowPass);
    lowPass.connect(effectOut);

    nodes.push(lowShelf, lowPass);
  }

  if (type === 'chipmunk') {
    const highPass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 420 + mix * 900, Q: 0.8 });
    const highShelf = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 2500, gain: 6 + mix * 8 });

    effectIn.connect(highPass);
    highPass.connect(highShelf);
    highShelf.connect(effectOut);

    nodes.push(highPass, highShelf);
  }

  if (type === 'telephone') {
    const bandPass = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1700, Q: 1.4 });
    const limiter = new DynamicsCompressorNode(ctx, {
      threshold: -28,
      knee: 15,
      ratio: 9,
      attack: 0.004,
      release: 0.08,
    });

    effectIn.connect(bandPass);
    bandPass.connect(limiter);
    limiter.connect(effectOut);

    nodes.push(bandPass, limiter);
  }

  if (type === 'echo') {
    const delay = new DelayNode(ctx, { delayTime: 0.12 + mix * 0.28 });
    const feedback = new GainNode(ctx, { gain: 0.2 + mix * 0.55 });
    const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2000 });

    effectIn.connect(delay);
    delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(delay);
    delay.connect(effectOut);

    nodes.push(delay, feedback, tone);
  }

  wetGain.connect(outputGain);
  outputGain.connect(ctx.destination);
  nodes.push(outputGain);
  currentNodes = nodes;
}

async function startAudio() {
  if (audioContext) return;

  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioContext = new Ctx({ latencyHint: 'interactive' });
    source = audioContext.createMediaStreamSource(micStream);
    outputGain = new GainNode(audioContext, { gain: 0.8 });

    rebuildEffectChain();
    updateStatus('Live: microphone is routed through selected voice filter.');
    startBtn.disabled = true;
    stopBtn.disabled = false;
  } catch (error) {
    audioContext = null;
    updateStatus(`Could not start audio: ${error.message}`);
  }
}

function stopAudio() {
  if (!audioContext) return;

  stopCurrentNodes();
  source?.disconnect();
  micStream?.getTracks().forEach((t) => t.stop());
  audioContext.close();

  audioContext = null;
  micStream = null;
  source = null;
  outputGain = null;

  startBtn.disabled = false;
  stopBtn.disabled = true;
  updateStatus('Stopped.');
}

voiceTypeEl.addEventListener('change', rebuildEffectChain);
mixEl.addEventListener('input', rebuildEffectChain);
startBtn.addEventListener('click', startAudio);
stopBtn.addEventListener('click', stopAudio);
