# Ce vede Google Vision?

Încarci o poză, Google Cloud Vision spune ce vede, Google Translate traduce în română, iar Google Text-to-Speech citește descrierea cu voce.

Node.js 20.12+ fără dependențe (doar `server.js` + `index.html`).

## Pornire locală

1. Copiază `.env.example` în `.env` și pune cheile Google (Vision, Translation, Text-to-Speech).
2. `npm start`
3. Deschide http://localhost:3000

## Online (de pe telefon) cu Render

1. https://render.com → **New → Web Service** → alege acest repo.
2. Build command: `npm install` · Start command: `npm start`
3. La **Environment** adaugă: `GOOGLE_API_KEY`, `TRANSLATE_API_KEY`, `TTS_API_KEY` și **`APP_PASSWORD`** (o parolă a ta).
4. Deschide adresa `https://....onrender.com` pe telefon. Browserul cere utilizator (orice) și parola.

`APP_PASSWORD` e importantă: fără ea, oricine găsește adresa folosește cheile tale Google pe banii tăi.

Fișierul `.env` nu se urcă niciodată pe GitHub (e în `.gitignore`).
