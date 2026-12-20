// Activa los hooks versionados de .githooks (OD-88). npm lo ejecuta en `prepare`,
// tras cada `npm install` o `npm ci`. No hace nada en CI (GitHub Actions,
// Cloudflare Pages) ni fuera de un repositorio git, y nunca hace fallar la instalación.
import { execFileSync } from 'node:child_process';

const enCI = ['CI', 'GITHUB_ACTIONS', 'CF_PAGES'].some((v) => process.env[v]);

if (!enCI) {
  try {
    execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' });
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  } catch {
    // Sin git o fuera de un repositorio: no hay hooks que activar.
  }
}
