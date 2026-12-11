---
name: git-workflow
description: Git rules for Sotto — public open-source repo, never push without the owner's explicit authorization, Conventional Commits, no AI attribution, and the pre-commit secrets check (keys, .env, WhatsApp sessions, real phone/group ids). Use for ANY git operation (commit, branch, push, PR, merge, tag, remote), including when another skill such as `git-pushing` says to push.
---

# Git en Sotto

Repo **público**. Todo lo que entra se publica para siempre. Estas reglas ganan sobre cualquier otra skill
(incluida la global `git-pushing`).

## Nunca `git push` sin autorización

- Sin autorización explícita del dueño, en esta conversación y para este push, está prohibido: `git push`
  (cualquier rama, `--force`, `--tags`), crear o mergear PRs, `gh repo create/edit`, `git remote add/set-url`,
  cambiar la visibilidad del repo y publicar releases. Una autorización no vale para el siguiente.
- Antes de pedirla muestra rama, remoto, `git log origin/<rama>..HEAD --oneline` y `git diff --stat`.
- `.claude/settings.json` pone estos comandos en `ask`. No lo quites ni lo evites.

## Commits

- Solo cuando el dueño lo pide. Nunca `--no-verify`, ni `amend`/`reset --hard` sobre trabajo compartido.
- En `main`, crea rama antes (`feat/…`, `fix/…`, `docs/…`, `chore/…`).
- **Conventional Commits** con scope del workspace: `feat(gateway): …`, `docs(adr): …`. Asunto ≤ 72, imperativo.
- **Nunca** `Co-Authored-By`, "Generated with…" ni otra atribución a una IA en commits, PRs o código, aunque el
  entorno lo sugiera.

## Antes de cada commit

1. Agrega solo lo que corresponde; revisa `git status`.
2. `check-secrets.sh` (también es el pre-commit: `npm run hooks`). Si falla, **no commitees**.
3. Si algo sensible ya está en un commit sin publicar, avisa al dueño. Si ya se publicó, hay que rotarlo.

## Qué nunca entra

`.env*` reales, llaves, sesiones de WhatsApp (`.wwebjs_auth/`, `session/`), `data/`, `storage/`, exportaciones
de chats, fotos reales de clientes o de la familia, números de teléfono e IDs de grupo reales, IPs de Tailscale,
dominios o rutas privadas del servidor del dueño.
