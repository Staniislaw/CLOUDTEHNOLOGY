// Server: primește o imagine din browser, o trimite la Google Cloud Vision, întoarce rezultatul.
// Pornire:  npm start   ->  http://localhost:3000   (cheile stau în .env, sau în variabilele de mediu online)
const http = require('http');
const fs = require('fs');
const path = require('path');

try { process.loadEnvFile(); } catch {} // .env există doar local; online cheile vin din variabilele de mediu

const KEY = process.env.GOOGLE_API_KEY;
if (!KEY) {
  console.error('Lipsește GOOGLE_API_KEY. Pune-o în fișierul .env (vezi .env.example).');
  process.exit(1);
}
const TRANSLATE_KEY = process.env.TRANSLATE_API_KEY || KEY;
const TTS_KEY = process.env.TTS_API_KEY || KEY;
const PASSWORD = process.env.APP_PASSWORD; // dacă e setată, site-ul cere parola (protejează cheile când e online)
const PORT = process.env.PORT || 3000;
// Hostingul (Render etc.) dă PORT și cere 0.0.0.0; local rămâne doar pe calculatorul tău.
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const MAX_BYTES = 15 * 1024 * 1024; // Vision acceptă imagini de max ~10 MB (+ overhead base64)

// Traduce o listă de cuvinte EN -> RO; întoarce { en: ro }. Dacă Translate nu merge, rămân în engleză.
async function translate(words) {
  const map = Object.fromEntries(words.map(w => [w, w]));
  if (!words.length) return map;
  try {
    const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${TRANSLATE_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: words, source: 'en', target: 'ro', format: 'text' }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || `status ${res.status}`);
    data.data.translations.forEach((t, i) => { map[words[i]] = t.translatedText; });
  } catch (e) {
    console.error('Traducerea a eșuat, afișez în engleză:', e.message);
  }
  return map;
}

// Text -> MP3 (base64) cu voce românească din Google Cloud Text-to-Speech.
async function speak(text) {
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${TTS_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text: text.slice(0, 4500) }, // limita Google e 5000 de bytes
      voice: { languageCode: 'ro-RO' },
      audioConfig: { audioEncoding: 'MP3' },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Google TTS a răspuns ${res.status}`);
  return { audio: data.audioContent };
}

async function analyze(base64) {
  const res = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [{
        image: { content: base64 },
        features: [
          { type: 'LABEL_DETECTION', maxResults: 10 },
          { type: 'OBJECT_LOCALIZATION', maxResults: 10 },
          { type: 'WEB_DETECTION', maxResults: 5 },
          { type: 'TEXT_DETECTION' },
        ],
      }],
    }),
  });
  const data = await res.json();
  const r = data.responses?.[0] || {};
  const err = data.error?.message || r.error?.message;
  if (!res.ok || err) throw new Error(err || `Google a răspuns ${res.status}`);

  const en = [
    r.webDetection?.bestGuessLabels?.[0]?.label,
    ...(r.localizedObjectAnnotations || []).map(o => o.name),
    ...(r.labelAnnotations || []).map(l => l.description),
  ].filter(Boolean);
  const ro = await translate([...new Set(en)]);

  const labels = (r.labelAnnotations || []).map(l => ({ name: ro[l.description], score: l.score }));
  const objects = [...new Set((r.localizedObjectAnnotations || []).map(o => ro[o.name]))];
  const guess = ro[r.webDetection?.bestGuessLabels?.[0]?.label];
  const text = r.textAnnotations?.[0]?.description?.trim() || ''; // textul din poză rămâne în limba lui

  // Vision nu scrie fraze, așa că compunem o descriere din ce a găsit.
  const parts = [];
  if (guess) parts.push(`Cel mai probabil imaginea arată: „${guess}”.`);
  if (objects.length) parts.push(`Obiecte detectate: ${objects.join(', ')}.`);
  if (labels.length) parts.push(`Etichete: ${labels.slice(0, 6).map(l => l.name).join(', ')}.`);
  if (text) parts.push(`Conține text: „${text.slice(0, 200)}${text.length > 200 ? '…' : ''}”.`);
  const description = parts.join(' ') || 'Google Vision nu a recunoscut nimic în imagine.';

  return { description, guess, objects, labels, text };
}

http.createServer((req, res) => {
  if (PASSWORD) {
    const [, b64 = ''] = (req.headers.authorization || '').split(' ');
    const pass = Buffer.from(b64, 'base64').toString().split(':').slice(1).join(':');
    if (pass !== PASSWORD) {
      res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Vision", charset="UTF-8"' });
      return res.end('Parolă necesară');
    }
  }
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
  }
  if (req.method === 'POST' && (req.url === '/analyze' || req.url === '/speak')) {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BYTES) {
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' })
          .end(JSON.stringify({ error: 'Imagine prea mare (max ~10 MB).' }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', async () => {
      if (res.writableEnded) return;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString());
        if (req.url === '/speak') {
          if (typeof body.text !== 'string' || !body.text) throw new Error('Nu am primit niciun text.');
          return res.end(JSON.stringify(await speak(body.text)));
        }
        if (typeof body.image !== 'string' || !body.image) throw new Error('Nu am primit nicio imagine.');
        res.end(JSON.stringify(await analyze(body.image)));
      } catch (e) {
        res.writeHead(400).end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }
  res.writeHead(404).end('Not found');
}).listen(PORT, HOST, () => console.log(`Pornit pe http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`));
