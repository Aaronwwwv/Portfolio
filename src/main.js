import './style.css';
import { touch } from './device.js';
import './scroll.js';
// The paint blob; its ticker callback is prioritised, so it runs before the swarm's whatever the import order.
import './cursor.js';
// Before sections.js, so the swarm hears the title sent while the page loads.
import { initSwarm } from './swarm.js';
import './sections.js';
// After sections.js, so the theme of a page loaded directly is already set on <html>.
import './themes.js';
import './projects-bubbles.js';
import './experience.js';
import './cards.js';
import './strings.js';
import './sky.js';
import './glass-gl.js';
import './glass.js';
import './ambience.js';
import './chart.js';
import './fan.js';
import './frame.js';
import './back.js';
import './avatar.js';
import './gaze.js';
import './photo.js';
import './video.js';
import './marquee.js';
import './depth.js';
import './magnet.js';
import './still-glass.js';

// The letters made of particles follow the page by script: on touch the titles are plain text instead
if (!touch) initSwarm();
