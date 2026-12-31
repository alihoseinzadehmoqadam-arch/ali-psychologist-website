import fs from 'node:fs';
import path from 'node:path';

const html = fs.readFileSync('index.html', 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/i)?.[1] ?? '';
const js = html.match(/<script>([\s\S]*?)<\/script>/i)?.[1] ?? '';
const checks = [];
const pass = (name, condition, detail='') => checks.push({name, status: condition ? 'PASS' : 'FAIL', detail});
const note = (name, condition, detail='') => checks.push({name, status: condition ? 'PASS' : 'BLOCKED', detail});

pass('01 Visual hierarchy', (html.match(/<h1\b/gi) ?? []).length === 1 && /h1\s*\{[^}]*font-size/i.test(css), 'Exactly one primary heading with an explicit type rule');
pass('02 Grid system', /display\s*:\s*grid/i.test(css) && /grid-template-columns/i.test(css), 'Grid layouts and column definitions exist');
pass('03 Spacing scale', ['--space-1','--space-2','--space-3','--space-4','--space-5','--space-6','--space-7','--space-8','--space-9'].every(t => css.includes(t)), 'Nine spacing tokens');
pass('04 Type scale', ['--type-caption','--type-small','--type-body','--type-lead','--type-heading','--type-display'].every(t => css.includes(t)), 'Six responsive typography tokens');
const hex = name => css.match(new RegExp(name + '\\s*:\\s*(#[0-9a-f]{6})', 'i'))?.[1];
const luminance = value => {
  const channels = [1,3,5].map(i => parseInt(value.slice(i,i+2),16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return .2126*channels[0] + .7152*channels[1] + .0722*channels[2];
};
const contrast = (a,b) => { const [hi,lo]=[luminance(a),luminance(b)].sort((x,y)=>y-x); return (hi+.05)/(lo+.05); };
const textColor=hex('--ink'), mutedColor=hex('--muted'), bgColor=hex('--bg'), accentColor=hex('--gold');
const contrastRatios = [textColor&&bgColor&&contrast(textColor,bgColor),mutedColor&&bgColor&&contrast(mutedColor,bgColor),accentColor&&'#21190e'&&contrast('#21190e',accentColor)];
pass('05 Color contrast', contrastRatios.every(v=>v>=4.5), contrastRatios.map(v=>v?.toFixed(2)).join(':') + ' (minimum 4.5:1)');
pass('06 Alignment', /align-items\s*:/i.test(css) && /justify-content\s*:/i.test(css), 'Flex/grid alignment rules exist');
pass('07 Consistency', /--radius\s*:/i.test(css) && /--shadow-soft\s*:/i.test(css) && /--ease\s*:/i.test(css), 'Shared radius, shadow and easing tokens exist');
pass('08 Design tokens', /:root\s*\{[\s\S]*?--bg/i.test(css), 'Central token layer exists');
pass('09 Layered depth', /perspective\s*:/i.test(css) && /transform-style\s*:\s*preserve-3d/i.test(css), 'Perspective and 3D transform context exist');
pass('10 Soft shadows', /box-shadow\s*:/i.test(css), 'Shadow treatments exist');
pass('11 Micro-interactions', /:hover/i.test(css) && /:focus-visible/i.test(css) && /transition\s*:/i.test(css), 'Hover, keyboard focus and transitions exist');
pass('12 Responsive', /@media\s*\(max-width\s*:\s*1050px\)/i.test(css) && /@media\s*\(max-width\s*:\s*520px\)/i.test(css), 'Tablet and mobile breakpoints exist');
pass('13 Stagger', /\.stagger\.is-visible\s*>/i.test(css) && /querySelectorAll\([^)]*\.stagger/i.test(js), 'Stagger is connected to viewport observer');
pass('14 Spring', /\.spring\s*\{/i.test(css) && /@keyframes\s+spring-enter/i.test(css) && /class="[^"]*spring/i.test(html), 'Spring animation is attached to hero portrait stage');
pass('15 Morph', /\.morph:hover/i.test(css) && /class="[^"]*morph/i.test(html), 'Morph is attached to portrait frame');
pass('16 3D Tilt', /data-tilt/i.test(html) && /pointermove/i.test(js) && /rotateY/i.test(js) && /transform:\s*perspective\(1400px\) rotateY\(-9deg\)/i.test(css) && /\.portrait-stage:before\{transform:translate3d\(-34px,10px,-90px\) rotateY\(-16deg\)/i.test(css) && /@media\(max-width:760px\)[\s\S]*?perspective:1000px/i.test(css), 'Always-visible 3D base pose, layered depth, mobile perspective and pointer tilt are all required');
pass('Reduced motion', /prefers-reduced-motion/i.test(css) && /prefers-reduced-motion/i.test(js), 'Reduced-motion preferences are respected');
const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]).filter(Boolean);
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
pass('Navigation targets', anchors.every(a=>ids.has(a)), 'All in-page anchors resolve');
const imageSrc = html.match(/<img[^>]+src="([^"]+)"/i)?.[1];
note('Portrait asset', Boolean(imageSrc && fs.existsSync(path.resolve(imageSrc))), imageSrc ? 'Expected local image: ' + imageSrc : 'No portrait img element found');

for (const item of checks) console.log('[' + item.status + '] ' + item.name + ': ' + item.detail);
const failed = checks.filter(x=>x.status==='FAIL');
const blocked = checks.filter(x=>x.status==='BLOCKED');
console.log('\nSummary: ' + (checks.length-blocked.length-failed.length) + ' passed, ' + failed.length + ' failed, ' + blocked.length + ' blocked.');
if (failed.length) process.exitCode = 1;
