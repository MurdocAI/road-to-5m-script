# road-to-5m-script

Userscript Tampermonkey "Scoremer – Alerta Golo Tardio (Road to 5M)".

Instalar (uma vez): https://raw.githubusercontent.com/MurdocAI/road-to-5m-script/main/scoremer-late-goal-alert.user.js

## Como funciona a atualização (desde v3.20)
- `core.js` = código principal (1.ª linha `// CORE x.y`).
- `scoremer-late-goal-alert.user.js` = carregador + cópia embutida do core (gerado por `build.py`).
- O carregador pergunta ao GitHub de 15 em 15 min se há `core.js` novo (não toca no Scoremer). Se houver, guarda-o e recarrega a página do Scoremer **uma vez**, num minuto sem jogos |AH| ≥ 1 nas janelas (máx. 45 min). Se o código novo não correr, fica na versão embutida e avisa no Telegram.

## Publicar uma versão
1. Editar `core.js` (subir `// CORE x.y` e `VER`).
2. `python3 build.py`
3. Commit + push dos dois ficheiros.

Sem tokens nem dados aqui: token do Telegram, chat_id, healthchecks e GitHub ficam guardados no Tampermonkey de cada computador. Os dados vão para um repositório privado.
