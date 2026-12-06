'use client';
// Voice for low-literacy workers.
// 1) If /public/audio/<key>.mp3 exists (recorded by the team in real Darija), play it.
// 2) Otherwise use the phone's text-to-speech with an Arabic voice (ar-MA preferred).
const exists = new Map<string, boolean>();
let current: HTMLAudioElement | null = null;

async function hasAudio(key: string) {
  if (exists.has(key)) return exists.get(key)!;
  try {
    const r = await fetch(`/audio/${key}.mp3`, { method: 'HEAD' });
    exists.set(key, r.ok);
  } catch {
    exists.set(key, false);
  }
  return exists.get(key)!;
}

function arabicVoice() {
  const voices = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : [];
  return voices.find((v) => v.lang === 'ar-MA') || voices.find((v) => v.lang?.startsWith('ar')) || null;
}

export function stopSpeaking() {
  current?.pause();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

export async function speak(text: string, audioKey?: string) {
  stopSpeaking();
  if (audioKey && (await hasAudio(audioKey))) {
    current = new Audio(`/audio/${audioKey}.mp3`);
    current.play().catch(() => {});
    return;
  }
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const v = arabicVoice();
  if (v) u.voice = v;
  u.lang = v?.lang || 'ar-MA';
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.getVoices();
