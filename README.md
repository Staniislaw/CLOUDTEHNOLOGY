# Ce vede Google Vision?

Încarci o poză, Google Cloud Vision spune ce vede, Google Translate traduce în română, iar Google Text-to-Speech citește descrierea cu voce.

O singură pagină (`index.html`), fără server: merge pe GitHub Pages și de pe telefon.

## Pornire

1. În repo: **Settings → Pages → Branch: `main` / `(root)` → Save**.
2. Deschide `https://staniislaw.github.io/CLOUDTEHNOLOGY/` (și pe telefon).
3. Prima dată apasă **⚙️ Chei API** și pune cheile Google. Se salvează doar în browserul acelui dispozitiv, nu ajung pe GitHub.

## Siguranța cheilor (recomandat)

În Google Cloud Console → **APIs & Services → Credentials**, pentru fiecare cheie:

- **Application restrictions → Websites**: adaugă `https://staniislaw.github.io/*`
- **API restrictions**: doar API-ul de care are nevoie (Vision / Translation / Text-to-Speech)

Așa, chiar dacă cineva află cheia, nu o poate folosi din alt site.
