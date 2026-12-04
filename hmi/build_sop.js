// Run from hmi/ folder: node build_sop.js
// Generates SOP_Operator.html with all screenshots embedded as base64
const fs = require('fs');
const path = require('path');

const imgDir = path.join(__dirname, 'SOP_screenshots');
const outFile = path.join(__dirname, '..', 'SOP_Operator.html');

function img(name, caption) {
  const file = path.join(imgDir, name + '.jpg');
  if (!fs.existsSync(file)) return `<p style="color:red">[MISSING: ${name}.jpg]</p>`;
  const b64 = fs.readFileSync(file).toString('base64');
  return `<figure>
    <img src="data:image/jpeg;base64,${b64}" alt="${caption}" style="max-width:100%;border:1px solid #ccc;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.18)">
    <figcaption>${caption}</figcaption>
  </figure>`;
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sleeve Attach Machine — Operator SOP</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',Arial,sans-serif;font-size:15px;color:#1a1a2e;background:#f5f6fa;line-height:1.6}
  .cover{background:#1a1a2e;color:#fff;padding:60px 40px;text-align:center}
  .cover h1{font-size:2.4rem;margin-bottom:8px;letter-spacing:1px}
  .cover p{color:#a0a8c0;font-size:1rem}
  .cover .badge{display:inline-block;background:#3a9ef5;color:#fff;padding:4px 14px;border-radius:20px;font-size:.85rem;margin-top:14px}
  .toc{background:#fff;max-width:800px;margin:32px auto;padding:28px 32px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08)}
  .toc h2{font-size:1.1rem;color:#3a9ef5;text-transform:uppercase;letter-spacing:1px;margin-bottom:14px}
  .toc ol{padding-left:20px}
  .toc li{margin:6px 0}
  .toc a{color:#1a1a2e;text-decoration:none}
  .toc a:hover{text-decoration:underline}
  section{max-width:800px;margin:0 auto 40px;padding:32px;background:#fff;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08)}
  h2.sec{font-size:1.3rem;color:#1a1a2e;border-left:4px solid #3a9ef5;padding-left:12px;margin-bottom:20px}
  h3{font-size:1.05rem;color:#3a9ef5;margin:22px 0 8px}
  p{margin-bottom:10px}
  figure{margin:20px 0;text-align:center}
  figcaption{font-size:.82rem;color:#666;margin-top:6px;font-style:italic}
  .steps{counter-reset:step}
  .step{display:flex;gap:14px;align-items:flex-start;margin:10px 0;padding:12px 16px;border-radius:8px;background:#f0f4ff}
  .step-num{counter-increment:step;background:#3a9ef5;color:#fff;min-width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:.9rem;flex-shrink:0}
  .step-num::before{content:counter(step)}
  .warn{background:#fff8e1;border-left:4px solid #f5a623;padding:12px 16px;border-radius:6px;margin:14px 0}
  .warn::before{content:"⚠ ";font-weight:700;color:#f5a623}
  .danger{background:#fff0f0;border-left:4px solid #f03a3a;padding:12px 16px;border-radius:6px;margin:14px 0}
  .danger::before{content:"🛑 ";font-weight:700}
  .tip{background:#e8f8f0;border-left:4px solid #22d472;padding:12px 16px;border-radius:6px;margin:14px 0}
  .tip::before{content:"✔ ";font-weight:700;color:#22d472}
  table{width:100%;border-collapse:collapse;margin:14px 0;font-size:.9rem}
  th{background:#1a1a2e;color:#fff;padding:8px 12px;text-align:left}
  td{padding:8px 12px;border-bottom:1px solid #e0e4f0}
  tr:nth-child(even) td{background:#f5f6fa}
  .state-green{color:#22d472;font-weight:700}
  .state-orange{color:#f5a623;font-weight:700}
  .state-red{color:#f03a3a;font-weight:700}
  .state-blue{color:#3a9ef5;font-weight:700}
  footer{text-align:center;padding:24px;color:#888;font-size:.8rem}
</style>
</head>
<body>

<!-- COVER -->
<div class="cover">
  <h1>SLEEVE ATTACH MACHINE</h1>
  <p>Operator Standard Operating Procedure</p>
  <div class="badge">SOP-SA-001 &nbsp;|&nbsp; Rev 1.0 &nbsp;|&nbsp; June 2026</div>
</div>

<!-- TABLE OF CONTENTS -->
<div class="toc">
  <h2>Contents</h2>
  <ol>
    <li><a href="#s1">Safety &amp; Prerequisites</a></li>
    <li><a href="#s2">Logging In</a></li>
    <li><a href="#s3">Dashboard Overview</a></li>
    <li><a href="#s4">Area Screen Overview</a></li>
    <li><a href="#s5">Starting Up — Heaters</a></li>
    <li><a href="#s6">Homing the Machine</a></li>
    <li><a href="#s7">Running a Production Cycle (AUTO)</a></li>
    <li><a href="#s8">Foot Pedal Manual Indexing</a></li>
    <li><a href="#s9">End of Cycle &amp; Eject</a></li>
    <li><a href="#s10">Recipes</a></li>
    <li><a href="#s11">Production Data</a></li>
    <li><a href="#s12">Diagnostics</a></li>
    <li><a href="#s13">Fault Handling</a></li>
    <li><a href="#s14">Shutdown</a></li>
  </ol>
</div>

<!-- 1. SAFETY -->
<section id="s1">
  <h2 class="sec">1. Safety &amp; Prerequisites</h2>
  <div class="danger">Never reach into the machine while cylinders are in motion. The mandril cylinder extends with significant force.</div>
  <div class="warn">Both 2-hand start buttons must be held simultaneously to begin or eject a cycle. Releasing either button does not abort the cycle — use the E-Stop if needed.</div>
  <div class="warn">The E-Stop button immediately aborts an active cycle. The machine must be re-homed before a new cycle can begin.</div>
  <p>Before operating, confirm:</p>
  <ul style="padding-left:20px;margin-bottom:10px">
    <li>The HMI shows <strong>ONLINE</strong> (green) in the top-right corner.</li>
    <li>No red fault badges are visible on any area card.</li>
    <li>All air supply valves are open and system air pressure is nominal.</li>
    <li>The correct recipe is loaded and active on the machine.</li>
  </ul>
</section>

<!-- 2. LOGIN -->
<section id="s2">
  <h2 class="sec">2. Logging In</h2>
  ${img('01_login', 'Fig 1 — Login screen')}
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Open a browser and navigate to <strong>http://[machine-IP]:3000</strong> — or use the desktop shortcut.</span></div>
    <div class="step"><div class="step-num"></div><span>Enter your <strong>Username</strong> and <strong>Password</strong>.</span></div>
    <div class="step"><div class="step-num"></div><span>Click <strong>LOGIN</strong>. The Dashboard will open automatically.</span></div>
  </div>
  <div class="tip">Operators can view all screens and run cycles. Only Engineers can modify recipes or change individual device modes.</div>
</section>

<!-- 3. DASHBOARD -->
<section id="s3">
  <h2 class="sec">3. Dashboard Overview</h2>
  ${img('02_dashboard', 'Fig 2 — Main Dashboard')}
  <p>The dashboard shows a summary card for each of the three production areas:</p>
  <table>
    <tr><th>Indicator</th><th>Meaning</th></tr>
    <tr><td><span class="state-green">READY</span></td><td>Area homed, no faults, heaters at setpoint — ready to cycle</td></tr>
    <tr><td><span class="state-orange">NOT READY</span></td><td>Heaters not at temperature, or area not homed</td></tr>
    <tr><td><span class="state-red">FAULT</span></td><td>A device fault has latched — see area screen for detail</td></tr>
    <tr><td><span class="state-blue">HOMED / NOT HOMED</span></td><td>Whether all cylinders have completed their homing sequence</td></tr>
    <tr><td>Step N — STATE</td><td>Current position in the process state machine</td></tr>
  </table>
  <p>The <strong>SYSTEM AUTO / MANUAL</strong> toggle at the top-left controls all three areas globally. Set to <strong>AUTO</strong> before starting production.</p>
</section>

<!-- 4. AREA SCREEN -->
<section id="s4">
  <h2 class="sec">4. Area Screen Overview</h2>
  ${img('03_area1_top', 'Fig 3 — Area 1 screen (cylinders and status)')}
  ${img('04_area1_heaters_motors', 'Fig 4 — Area 1 screen (heaters and motors)')}
  <p>Click <strong>OPEN AREA →</strong> on any dashboard card to open the full area screen. It contains:</p>
  <table>
    <tr><th>Section</th><th>Contents</th></tr>
    <tr><td>Status bar (top)</td><td>READY / FAULT / HOMED badges; current process step; cycle running indicator</td></tr>
    <tr><td>Cylinders</td><td>Mandril and Clamp cylinders — HOME / WORK position, fault status</td></tr>
    <tr><td>Heaters</td><td>Mandril, Left Clamp, Right Clamp — actual temp, setpoint, state (HEATING / AT SETPOINT)</td></tr>
    <tr><td>Motors</td><td>Mandril Spindle and Vacuum — state, position (degrees), enable/disable</td></tr>
  </table>
</section>

<!-- 5. HEATERS -->
<section id="s5">
  <h2 class="sec">5. Starting Up — Heaters</h2>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Open the area screen for the area you are operating.</span></div>
    <div class="step"><div class="step-num"></div><span>Ensure the area is <strong>ENABLED</strong> (green ENABLE badge in the status bar).</span></div>
    <div class="step"><div class="step-num"></div><span>Confirm the correct recipe is active — the setpoints shown on the heater cards must match the job card.</span></div>
    <div class="step"><div class="step-num"></div><span>Wait for all three heater cards to show <span class="state-green">AT SETPOINT</span>. This can take 3–8 minutes from cold.</span></div>
  </div>
  <div class="warn">Do not start a cycle if any heater shows <span class="state-orange">HEATING</span> — the machine will wait at WAIT HEATERS automatically, but bonding quality will be poor if the press temperature is too low.</div>
  <p>Heater states explained:</p>
  <table>
    <tr><th>State</th><th>Meaning</th></tr>
    <tr><td><span class="state-blue">STANDBY</span></td><td>Heater enabled but not yet commanded to heat (area not in AUTO)</td></tr>
    <tr><td><span class="state-orange">HEATING</span></td><td>SSR energised — element is on</td></tr>
    <tr><td><span class="state-green">AT SETPOINT</span></td><td>Temperature within ±2°C of setpoint — ready to bond</td></tr>
    <tr><td><span class="state-red">FAULT</span></td><td>Heater failed to rise or over-temperature — see fault section</td></tr>
  </table>
</section>

<!-- 6. HOMING -->
<section id="s6">
  <h2 class="sec">6. Homing the Machine</h2>
  <p>Homing must be completed after power-on, after an E-Stop, or after a cycle abort before production can resume.</p>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Set the area to <strong>AUTO</strong> mode using the area mode toggle on the dashboard or area screen.</span></div>
    <div class="step"><div class="step-num"></div><span>The area screen will show <strong>Step 5 — PRE HOME</strong>. A prompt will appear on-screen.</span></div>
    <div class="step"><div class="step-num"></div><span>Press and hold <strong>both 2-hand buttons simultaneously</strong> to trigger the homing sequence.</span></div>
    <div class="step"><div class="step-num"></div><span>The machine will retract all cylinders and the mandril spindle will return to the 0° reference position.</span></div>
    <div class="step"><div class="step-num"></div><span>When complete the status badge changes to <span class="state-green">HOMED</span> and the area advances to <strong>READY WAIT</strong>.</span></div>
  </div>
  <div class="tip">If the machine was already homed (e.g. after a short power cycle), it skips directly to READY WAIT without requiring a homing sequence.</div>
</section>

<!-- 7. AUTO CYCLE -->
<section id="s7">
  <h2 class="sec">7. Running a Production Cycle (AUTO)</h2>
  <p>One cycle bonds sleeves at 3 × 120° positions around the mandril (3 clamp + heat operations).</p>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Confirm all three heaters show <span class="state-green">AT SETPOINT</span>.</span></div>
    <div class="step"><div class="step-num"></div><span>Confirm the status bar shows <span class="state-green">READY</span> and <strong>READY WAIT</strong> in the step indicator.</span></div>
    <div class="step"><div class="step-num"></div><span>Load the T-shirt sleeve onto the mandril.</span></div>
    <div class="step"><div class="step-num"></div><span>Press and hold <strong>both 2-hand buttons</strong>. A 2-second timer counts down.</span></div>
    <div class="step"><div class="step-num"></div><span>Release both buttons when the cycle starts. The mandril cylinder extends and the machine takes over automatically.</span></div>
  </div>
  <p>The automatic sequence is:</p>
  <table>
    <tr><th>Step</th><th>What happens</th></tr>
    <tr><td>WAIT MANDRIL WORK</td><td>Mandril cylinder extends to WORK position, clamping the sleeve</td></tr>
    <tr><td>WAIT HEATERS</td><td>Machine waits if heaters dropped below setpoint</td></tr>
    <tr><td>CLAMP → PRESS → RELEASE</td><td>Clamp closes, holds for recipe press time, then releases (×3)</td></tr>
    <tr><td>ROTATE MANDRIL</td><td>Spindle steps 120° to the next bond position (×2 between the 3 clamps)</td></tr>
    <tr><td>CYCLE COMPLETE</td><td>All 3 bonds complete — buzzer sounds, spindle returns to 0°</td></tr>
    <tr><td>WAIT EJECT</td><td>Waiting for operator to press 2-hand buttons to eject</td></tr>
  </table>
  <div class="warn">Keep hands clear of the mandril area during the entire automatic sequence. The clamp moves with significant force.</div>
</section>

<!-- 8. FOOT PEDAL -->
<section id="s8">
  <h2 class="sec">8. Foot Pedal Manual Indexing</h2>
  <p>In AUTO mode, while the machine is at <strong>READY WAIT</strong> (not mid-cycle), the foot pedal can be used to manually rotate the mandril spindle.</p>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Ensure no cycle is running (status shows READY WAIT).</span></div>
    <div class="step"><div class="step-num"></div><span>Press and <strong>hold the foot pedal</strong> — the spindle jogs continuously in the positive direction.</span></div>
    <div class="step"><div class="step-num"></div><span>Release the foot pedal to stop. The machine waits for the spindle to decelerate before returning to READY WAIT.</span></div>
  </div>
  <div class="tip">Use the foot pedal to adjust sleeve position before pressing the 2-hand start buttons to begin a cycle.</div>
</section>

<!-- 9. EJECT -->
<section id="s9">
  <h2 class="sec">9. End of Cycle &amp; Eject</h2>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>After all 3 bonds the buzzer will sound for 1 second and the area step shows <strong>WAIT EJECT</strong>.</span></div>
    <div class="step"><div class="step-num"></div><span>The spindle automatically returns to 0° (positive direction) before waiting for your input.</span></div>
    <div class="step"><div class="step-num"></div><span>Press and hold <strong>both 2-hand buttons</strong> for 2 seconds.</span></div>
    <div class="step"><div class="step-num"></div><span>The mandril cylinder retracts to HOME — the bonded sleeve is now free to remove.</span></div>
    <div class="step"><div class="step-num"></div><span>Remove the finished garment. The machine returns to <strong>READY WAIT</strong> for the next cycle.</span></div>
  </div>
  <div class="warn">After ejecting, the 2-hand buttons are locked out until both are fully released. This prevents accidental re-start.</div>
</section>

<!-- 10. RECIPES -->
<section id="s10">
  <h2 class="sec">10. Recipes</h2>
  ${img('05_recipes', 'Fig 5 — Recipe Manager screen')}
  <p>Recipes store all process parameters for a specific product. Click <strong>Recipes</strong> on the dashboard to open the Recipe Manager.</p>
  <table>
    <tr><th>Parameter</th><th>Description</th></tr>
    <tr><td>Mandril Loading Heat</td><td>Heater setpoint while loading/unloading (keep the mandril warm between cycles)</td></tr>
    <tr><td>Mandril Bonding Heat</td><td>Heater setpoint during the bond sequence</td></tr>
    <tr><td>Left / Right Clamp Heat</td><td>Clamp heater setpoints</td></tr>
    <tr><td>Press Time (s)</td><td>How long the clamp stays at WORK position per bond</td></tr>
    <tr><td>Mandril Spindle Speed (RPM)</td><td>Rotation speed during index steps</td></tr>
    <tr><td>Mandril Index Degrees (°)</td><td>Angle of each index step (120° for 3-point bonding)</td></tr>
  </table>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Select the recipe slot from the dropdown (0–9).</span></div>
    <div class="step"><div class="step-num"></div><span>Click <strong>▶ WRITE TO MACHINE</strong> to apply the recipe as the active production parameters.</span></div>
  </div>
  <div class="warn">Modifying recipe values requires an <strong>Engineer</strong> login. Operators can read and apply existing recipes only.</div>
</section>

<!-- 11. PRODUCTION DATA -->
<section id="s11">
  <h2 class="sec">11. Production Data</h2>
  ${img('07_production', 'Fig 6 — Production Data screen')}
  <p>Click <strong>Production</strong> on the dashboard to view cycle counts broken down by recipe and operator. This screen is read-only for operators.</p>
  <p>Use the area tabs (SA1 / SA2 / NB) to switch between areas.</p>
</section>

<!-- 12. DIAGNOSTICS -->
<section id="s12">
  <h2 class="sec">12. Diagnostics</h2>
  ${img('06_diagnostics', 'Fig 7 — Diagnostics screen')}
  <p>The Diagnostics screen shows live I/O state for all areas. Use it to quickly verify that sensor and output signals are arriving correctly at the PLC. This is a read-only monitoring view.</p>
</section>

<!-- 13. FAULTS -->
<section id="s13">
  <h2 class="sec">13. Fault Handling</h2>
  <h3>Common Faults</h3>
  <table>
    <tr><th>Fault</th><th>Likely Cause</th><th>Action</th></tr>
    <tr><td>FAIL TO HOME (Cylinder)</td><td>Sensor not reached within timeout</td><td>Check cylinder air supply and sensor LED. Reset fault on area screen.</td></tr>
    <tr><td>FAIL TO WORK (Cylinder)</td><td>Obstruction or low air pressure</td><td>Clear obstruction, check air. Reset fault.</td></tr>
    <tr><td>DRIVE FAULT (Motor)</td><td>Stepper drive error or over-current</td><td>Power cycle the drive. Reset fault on motor card. Re-home if needed.</td></tr>
    <tr><td>FAULT — NOT HEATING (Heater)</td><td>SSR failed, element open circuit</td><td>Call maintenance. Do not bypass.</td></tr>
    <tr><td>FAULT — OVER TEMP (Heater)</td><td>Thermocouple failed or runaway</td><td>E-Stop machine immediately. Call maintenance.</td></tr>
  </table>
  <h3>Resetting a Fault</h3>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Identify the faulted device on the area screen (red badge).</span></div>
    <div class="step"><div class="step-num"></div><span>Investigate and resolve the root cause before resetting.</span></div>
    <div class="step"><div class="step-num"></div><span>Click <strong>↺ RESET</strong> on the faulted device card, or use the <strong>AREA RESET</strong> button in the area status bar to clear all faults at once.</span></div>
    <div class="step"><div class="step-num"></div><span>If the fault was during a cycle, re-home the machine before starting a new cycle.</span></div>
  </div>
  <div class="danger">Never use fault bypass for heater over-temperature faults. This condition indicates a hardware failure requiring maintenance.</div>
</section>

<!-- 14. SHUTDOWN -->
<section id="s14">
  <h2 class="sec">14. Shutdown</h2>
  <div class="steps">
    <div class="step"><div class="step-num"></div><span>Ensure no cycle is running — status shows READY WAIT or IDLE.</span></div>
    <div class="step"><div class="step-num"></div><span>Set the <strong>System</strong> mode to <strong>MANUAL</strong> on the dashboard.</span></div>
    <div class="step"><div class="step-num"></div><span>Disable each heater using the ENABLE toggle on the heater cards — or simply disable each area.</span></div>
    <div class="step"><div class="step-num"></div><span>Wait for heaters to cool below 50°C before fully powering off the machine.</span></div>
    <div class="step"><div class="step-num"></div><span>Log out of the HMI using the <strong>LOGOUT</strong> button in the top-right corner.</span></div>
    <div class="step"><div class="step-num"></div><span>Close the browser tab. The HMI server continues running on the PLC PC — this is normal.</span></div>
  </div>
  <div class="tip">The inactivity timer will automatically disable heaters after 20 minutes with no operator activity or active cycle.</div>
</section>

<footer>
  <p>SOP-SA-001 Rev 1.0 &nbsp;|&nbsp; CreateMe &nbsp;|&nbsp; June 2026</p>
  <p>For technical issues contact your engineer. Do not modify PLC code or recipes without authorisation.</p>
</footer>

</body>
</html>`;

fs.writeFileSync(outFile, html, 'utf8');
console.log('SOP written to: ' + outFile);
console.log('File size: ' + Math.round(fs.statSync(outFile).size / 1024) + ' KB');
