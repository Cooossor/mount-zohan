<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'

const props = defineProps({ event: { type: Object, default: null } })
const emit = defineEmits(['dismiss'])

let audioContext = null
let masterGain = null
let compressor = null
let pagerTimer = null
let stopTimer = null
let armed = false

function ensureAudioGraph() {
  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || window.webkitAudioContext)()
      masterGain = audioContext.createGain()
      compressor = audioContext.createDynamicsCompressor()

      // Loud and clear, while still avoiding deliberate overdrive/clipping.
      masterGain.gain.value = 0.92
      compressor.threshold.value = -18
      compressor.knee.value = 8
      compressor.ratio.value = 10
      compressor.attack.value = 0.003
      compressor.release.value = 0.12

      masterGain.connect(compressor)
      compressor.connect(audioContext.destination)
    } catch {
      audioContext = null
      masterGain = null
      compressor = null
    }
  }
  return audioContext
}

async function primeAudio() {
  const context = ensureAudioGraph()
  if (!context) return
  try {
    await context.resume()
    armed = context.state === 'running'
  } catch {}
}

function tone(start, frequency, duration, gainValue = 0.42, type = 'square', detune = 0) {
  if (!audioContext || !masterGain) return
  const osc = audioContext.createOscillator()
  const gain = audioContext.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  osc.detune.setValueAtTime(detune, start)

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012)
  gain.gain.setValueAtTime(gainValue, Math.max(start + 0.02, start + duration - 0.045))
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  osc.connect(gain)
  gain.connect(masterGain)
  osc.start(start)
  osc.stop(start + duration + 0.04)
}

function alarmBurst(start, high = true) {
  const primary = high ? 1180 : 760
  const secondary = high ? 960 : 620

  tone(start, primary, 0.34, 0.50, 'square')
  tone(start, secondary, 0.34, 0.28, 'sawtooth', high ? 7 : -7)
  tone(start, primary * 0.5, 0.34, 0.18, 'triangle')
}

function pagerSequence() {
  if (!audioContext || audioContext.state !== 'running') return
  const t = audioContext.currentTime + 0.025

  // Distinct "Code Blue" emergency page:
  // high-high / low-low / high-high / long low.
  alarmBurst(t, true)
  alarmBurst(t + 0.43, true)
  alarmBurst(t + 0.92, false)
  alarmBurst(t + 1.35, false)
  alarmBurst(t + 1.92, true)
  alarmBurst(t + 2.35, true)

  tone(t + 2.88, 690, 0.72, 0.52, 'square')
  tone(t + 2.88, 520, 0.72, 0.30, 'sawtooth')
}

async function startPager() {
  stopPagerTimers()

  const context = ensureAudioGraph()
  if (!context) return

  try {
    await context.resume()
    armed = context.state === 'running'
  } catch {}

  if (!armed) return

  pagerSequence()
  pagerTimer = window.setInterval(pagerSequence, 4300)
  stopTimer = window.setTimeout(stopPagerTimers, 35000)
}

function stopPagerTimers() {
  clearInterval(pagerTimer)
  clearTimeout(stopTimer)
  pagerTimer = null
  stopTimer = null
}

function dismiss() {
  stopPagerTimers()
  emit('dismiss')
}

watch(
  () => props.event?.id,
  (id) => {
    if (id) startPager()
    else stopPagerTimers()
  },
  { immediate: true },
)

onMounted(() => {
  // Browsers usually require at least one user interaction before audio.
  document.addEventListener('pointerdown', primeAudio, { once: true, passive: true })
  document.addEventListener('keydown', primeAudio, { once: true })
})

onBeforeUnmount(() => {
  stopPagerTimers()
  document.removeEventListener('pointerdown', primeAudio)
  document.removeEventListener('keydown', primeAudio)
  try { audioContext?.close() } catch {}
})
</script>

<template>
  <Teleport to="body">
    <Transition name="code-blue-transition">
      <div v-if="event" class="codeBlueGlobal" role="alertdialog" aria-modal="true" aria-live="assertive">
        <div class="codeBlueFlashLayer"></div>
        <div class="codeBluePulse codeBluePulseOne"></div>
        <div class="codeBluePulse codeBluePulseTwo"></div>
        <div class="codeBluePulse codeBluePulseThree"></div>

        <div class="codeBlueTopBar">
          <span>MOUNT ZONAH • EMERGENCY BROADCAST</span>
          <b>CODE BLUE</b>
          <span>{{ new Date(event.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) }}</span>
        </div>

        <main class="codeBlueGlobalBody">
          <div class="codeBlueSymbol">✚</div>
          <span class="codeBlueEyebrow">ЭКСТРЕННОЕ МЕДИЦИНСКОЕ ОПОВЕЩЕНИЕ</span>

          <h1>
            <span>КОД СИНИЙ</span>
            <span>КОД СИНИЙ</span>
          </h1>

          <div class="codeBlueLocation">
            <small>НЕМЕДЛЕННО СЛЕДОВАТЬ В ЛОКАЦИЮ</small>
            <b>{{ event.location }}</b>
          </div>

          <p>Персоналу экстренного реагирования немедленно следовать к указанной локации.</p>

          <div class="codeBluePagerLine">
            <i></i><span>EMERGENCY PAGER ACTIVE</span><i></i>
          </div>

          <button type="button" @click="dismiss">Подтвердить получение</button>
        </main>

        <div class="codeBlueBottomBar">
          <span>CODE BLUE</span><span>•</span><span>{{ event.location }}</span><span>•</span><span>CODE BLUE</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
