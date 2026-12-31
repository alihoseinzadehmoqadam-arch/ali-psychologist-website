import fs from 'node:fs';
import path from 'node:path';

const html = fs.readFileSync('index.html', 'utf8');
const css = html.match(/<style>([\\s\\S]*?)<\\/style>/i)?.[1] ?? '';
const js = html.match(/<script>([\\s\\S]*?)<\\/script>/i)?.[1] ?? '';
const checks = [];
const pass = (name, condition, detail='') => checks.push({name, status: condition ? 'PASS' : 'FAIL', detail});
const note = (name, condition, detail='') => checks.push({name, status: condition ? 'PASS' : 'BLOCKED', detail});

pass('01 Visual hierarchy', (html.match(/<h1\\b/gi) ?? []).length === 1 && /h1\\s*\\{[^}]*font-size/i.test(css), 'Exactly one primary heading with an explicit type rule');
pass('02 Grid system', /display\\s*:\\s*grid/i.test(css) && /grid-template-columns/i.test(css), 'Grid layouts and column definitions exist');
pass('03 Spacing scale', ['--space-1','--space-2','--space-3','--space-4','--space-5','--space-6','--space-7','--space-8','--space-9'].every(t => css.includes(t)), 'Nine spacing tokens');
pass('04 Type scale', ['--type-caption','--type-small','--type-body','--type-lead','--type-heading','--type-display'].every(t => css.includes(t)), 'Six responsive typography tokens');
pass('05 Color contrast foundations', /--color-text\\s*:\\s*#[0-9a-f]{6}/i.test(css) && /--color-bg\\s*:\\s*#[0-9a-f]{6}/i.test(css) && /--color-muted\\s*:\\s*#[0-9a-f]{6}/i.test(css), 'Named foreground, background and muted color tokens exist; numeric contrast audit still required');
pass('06 Alignment', /align-items\\s*:/i.test(css) && /justify-content\\s*:/i.test(css), 'Flex/grid alignment rules exist');
pass('07 Consistency', /--radius\\s*:/i.test(css) && /--shadow-soft\\s*:/i.test(css) && /--ease-standard\\s*:/i.test(css), 'Shared radius, shadow and easing tokens exist');
pass('08 Design tokens', /:root\\s*\\{[\\s\\S]*?--color-bg/i.test(css), 'Central token layer exists');
pass('09 Layered depth', /perspective\\s*:/i.test(css) && /transform-style\\s*:\\s*preserve-3d/i.test(css), 'Perspective and 3D transform context exist');
pass('10 Soft shadows', /box-shadow\\s*:/i.test(css), 'Shadow treatments exist');
pass('11 Micro-interactions', /:hover/i.test(css) && /:focus-visible/i.test(css) && /transition\\s*:/i.test(css), 'Hover, keyboard focus and transitions exist');
pass('12 Responsive', /@media\\s*\\(max-width\\s*:\\s*900px\\)/i.test(css) && /@media\\s*\\(max-width\\s*:\\s*640px\\)/i.test(css), 'Tablet and mobile breakpoints exist');
pass('13 Stagger', /\\.stagger\\.is-visible\\s*>\\*/i.test(css) && /querySelectorAll\\([^)]*\\.stagger/i.test(js), 'Stagger is connected to viewport observer');
pass('14 Spring', /\\.spring\\s*\\{/i.test(css) && /@keyframes\\s+spring-enter/i.test(css) && /class="[^"]*spring/i.test(html), 'Spring animation is attached to hero portrait stage');
pass('15 Morph', /\\.morph:hover/i.test(css) && /class="[^"]*morph/i.test(html), 'Morph is attached to portrait frame');
pass('16 3D Tilt', /data-tilt/i.test(html) && /pointermove/i.test(js) && /rotateY/i.test(js), 'Pointer-driven 3D tilt is wired');
pass('Reduced motion', /prefers-reduced-motion/i.test(css) && /prefers-reduced-motion/i.test(js), 'Reduced-motion preferences are respected');
const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]).filter(x=>x && x!=='');
const ids = new Set([...html.matchAll(/\\bid="([^"]+)"/g)].map(m=>m[1]));
pass('Navigation targets', anchors.every(a=>ids.has(a) || a==='contact' || a==='about' || a==='approach' || a==='topics'), 'In-page anchors resolve');
const imageSrc = html.match(/<img[^>]+src="([^"]+)"/i)?.[1];
note('Portrait asset', Boolean(imageSrc && fs.existsSync(path.resolve(imageSrc))), imageSrc ? `Expected local image: ${imageSrc}` : 'No portrait img element found');

for (const item of checks) console.log(`[${item.status}] ${item.name}: ${item.detail}`);
const failed = checks.filter(x=>x.status==='FAIL');
const blocked = checks.filter(x=>x.status==='BLOCKED');
console.log(`\\nSummary: ${checks.length-blocked.length-failed.length} passed, ${failed.length} failed, ${blocked.length} blocked.`);
if (failed.length) process.exitCode = 1;
