import './styles/base.css';
import './styles/components.css';
import { applyTokens } from './tokens';
import { installViewport } from './layout';
import { button, displayText, panel } from './ui/components';

/*
 * Game screens are gated on approved mockups (design-workspace/CLAUDE.md, rule 2).
 * Until then the entry shows a build hub linking to the pages that may be built.
 */
applyTokens();
installViewport();

const app = document.getElementById('app')!;
app.style.cssText = 'height:100dvh;display:grid;place-items:center;padding:24px;';
const info = document.createElement('p');
info.className = 'caption';
info.style.cssText = 'max-width:300px;text-align:center;opacity:.85;margin:8px 0 20px';
info.textContent = 'Screens are built once their mockups are approved. Available now:';
const ds = button('Design System', { variant: 'green', onClick: () => (location.href = 'design-system.html') });
const wrap = document.createElement('div');
wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px';
wrap.append(displayText('ShardGuard TD', 'xl', true), info, ds);
app.append(panel('BUILD HUB', [wrap]));
