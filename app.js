"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const games = [
  { id: "spinner", name: "Spinner", subtitle: "Spin a colour wheel" },
  { id: "plink", name: "Plink Plonk", subtitle: "Drop tiny balls" },
  { id: "blobby", name: "Blobby", subtitle: "Pop shifting blobs" },
  { id: "bubbly", name: "Bubbly", subtitle: "Float and pop" },
  { id: "rippledrop", name: "Rippledrop", subtitle: "Catch the perfect pulse" },
  { id: "drawsound", name: "Drawsound", subtitle: "Draw a soundscape" },
  { id: "mirror", name: "Mirror Drawing", subtitle: "Reflect a colourful drawing" },
  { id: "mirrorsound", name: "Mirrorsound", subtitle: "Draw mirrored melodies" },
  { id: "scratchy", name: "Scratchy", subtitle: "Scratch to find the rainbow" }
];

const state = {
  sound: load("dopamine-sound", true),
  calm: false,
  volume: loadVolume(),
  current: null,
  animation: null,
  cleanup: null,
  stageAnimationEnd: null
};

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function loadVolume() {
  const saved = Number(load("dopamine-volume", 55));
  return Number.isFinite(saved) ? Math.min(1000, Math.max(0, saved)) / 100 : 0.55;
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Storage can be unavailable in private contexts. */ }
}

const ambientCanvas = $("#ambientCanvas");
const ambientCtx = ambientCanvas.getContext("2d");
let ambientMarks = [];

function resizeAmbient() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ambientCanvas.width = innerWidth * dpr;
  ambientCanvas.height = innerHeight * dpr;
  ambientCanvas.style.width = innerWidth + "px";
  ambientCanvas.style.height = innerHeight + "px";
  ambientCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!ambientMarks.length) {
    ambientMarks = Array.from({ length: 3 * Math.min(88, Math.floor(innerWidth * innerHeight / 13000)) }, () => newMark(true));
  }
}

function newMark(initial = false) {
  const colours = ["#615cff", "#9b65ff", "#ef557e", "#57a1ff"];
  return {
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    vx: (Math.random() - .5) * .12,
    vy: (Math.random() - .5) * .12,
    r: 1 + Math.random() * 3.2,
    colour: colours[Math.floor(Math.random() * colours.length)],
    alpha: initial ? Math.random() * .8 : 0,
    life: 80 + Math.random() * 280,
    wobble: Math.random() * 6.28
  };
}

function drawAmbient(t) {
  ambientCtx.clearRect(0, 0, innerWidth, innerHeight);
  ambientMarks.forEach((mark, index) => {
    mark.life -= 1;
    if (mark.life <= 0) ambientMarks[index] = newMark(false);
    else {
      mark.x += mark.vx + Math.sin(t * .0003 + mark.wobble) * .035;
      mark.y += mark.vy + Math.cos(t * .00025 + mark.wobble) * .035;
      mark.alpha += mark.life > 220 ? .004 : -.006;
      mark.alpha = Math.max(0, Math.min(.82, mark.alpha));
      ambientCtx.globalAlpha = mark.alpha;
      ambientCtx.fillStyle = mark.colour;
      ambientCtx.beginPath();
      ambientCtx.ellipse(mark.x, mark.y, mark.r * (1 + Math.sin(t*.001+mark.wobble)*.15), mark.r, mark.wobble, 0, Math.PI*2);
      ambientCtx.fill();
    }
  });
  ambientCtx.globalAlpha = 1;
  if (!state.calm) requestAnimationFrame(drawAmbient);
  else setTimeout(() => requestAnimationFrame(drawAmbient), 180);
}

window.addEventListener("resize", resizeAmbient);
resizeAmbient();
requestAnimationFrame(drawAmbient);

function makeCard(game) {
  const card = document.createElement("button");
  card.className = "game-card";
  card.setAttribute("aria-label", `Open ${game.name}`);
  card.innerHTML = `<div class="card-art"><canvas class="card-preview" data-preview="${game.id}"></canvas></div><h2 class="card-title">${game.name}</h2>`;
  card.addEventListener("click", () => openGame(game.id));
  return card;
}

$("#gameGrid").replaceChildren(...games.map(makeCard));
initialiseCardPreviews();

function openGame(id) {
  const game = games.find(item => item.id === id);
  if (!game) return;
  state.current = id;
  $("#hub").style.opacity = "0";
  $("#hub").style.pointerEvents = "none";
  const stage = $("#gameStage");
  stage.hidden = false;
  stage.innerHTML = `<div class="stage-header"><h2>${game.name}</h2><button class="icon-button" id="closeGame" aria-label="Close ${game.name}">×</button></div><div class="stage-content" id="stageContent"></div>`;
  $("#closeGame").addEventListener("click", closeGame);
  const onStageAnimationEnd = event => {
    if (event.target !== stage) return;
    stage.removeEventListener("animationend", onStageAnimationEnd);
    state.stageAnimationEnd = null;
    if (state.current !== id || stage.hidden) return;
    const content = $("#stageContent");
    if (id === "spinner") renderSpinner(content);
    if (id === "plink") renderPlink(content);
    if (id === "blobby") renderBlobby(content);
    if (id === "bubbly") renderBubbly(content);
    if (id === "rippledrop") renderRippledrop(content);
    if (id === "drawsound") renderDrawsound(content);
    if (id === "mirror") renderMirror(content);
    if (id === "mirrorsound") renderMirror(content, true);
    if (id === "scratchy") renderScratchy(content);
  };
  state.stageAnimationEnd = onStageAnimationEnd;
  stage.addEventListener("animationend", onStageAnimationEnd);
}

function closeGame() {
  const stage = $("#gameStage");
  if (state.stageAnimationEnd) {
    stage.removeEventListener("animationend", state.stageAnimationEnd);
    state.stageAnimationEnd = null;
  }
  if (state.animation) cancelAnimationFrame(state.animation);
  state.animation = null;
  if (state.cleanup) state.cleanup();
  state.cleanup = null;
  state.current = null;
  stage.hidden = true;
  stage.innerHTML = "";
  $("#hub").style.opacity = "1";
  $("#hub").style.pointerEvents = "auto";
}

function initialiseCardPreviews() {
  const canvases = document.querySelectorAll("[data-preview]");
  const previews = [...canvases];

  function resizePreview(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
  }

  previews.forEach(resizePreview);
  window.addEventListener("resize", () => previews.forEach(resizePreview));

  function draw(t) {
    previews.forEach(canvas => {
      const id = canvas.dataset.preview;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width, h = rect.height;
      if (!w || !h) return;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (id === "spinner") {
        const cx=w*.57,cy=h*.44,r=56;
        ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.00018);
        for(let i=0;i<12;i++){
          ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,i*Math.PI/6,(i+1)*Math.PI/6+.02);ctx.closePath();
          ctx.fillStyle=`hsl(${225+i*12},72%,${48+i%3*8}%)`;ctx.fill();
        }
        ctx.restore();
      } else if (id === "plink") {
        for(let r=0;r<7;r++){
          for(let c=0;c<10;c++){
            const x=w*.18+c*(w*.075)+(r%2?w*.038:0), y=h*.23+r*17;
            ctx.beginPath();ctx.arc(x,y,1.8,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,.82)";ctx.fill();
          }
        }
      } else if (id === "blobby") {
        for(let i=0;i<3;i++){
          const cx=w*(.56+i*.12),cy=h*(.43+(i%2)*.09),r=34+i*4;
          ctx.beginPath();
          for(let p=0;p<=10;p++){
            const a=p/10*Math.PI*2, wobble=1+Math.sin(a*3+t*.002+i)*.12;
            const x=cx+Math.cos(a)*r*wobble,y=cy+Math.sin(a)*r*wobble;
            if(p===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          }
          ctx.closePath();ctx.fillStyle=`hsl(${250+i*38+Math.sin(t*.001)*30},82%,62%)`;ctx.fill();
        }
      } else if (id === "bubbly") {
        for(let i=0;i<16;i++){
          const x=(i*83+t*.018*(i%3+1))%(w+40)-20,y=h*.72-(i*37+t*.04*(i%4+1))%(h*.9);
          ctx.beginPath();ctx.arc(x,y,5+(i*7)%24,0,Math.PI*2);ctx.strokeStyle=`hsla(${220+i*9},85%,80%,.75)`;ctx.fillStyle=`hsla(${220+i*9},85%,70%,.08)`;ctx.fill();ctx.stroke();
        }
      } else if (id === "rippledrop") {
        const cx=w*.48,cy=h*.5;
        for(let i=0;i<4;i++){
          ctx.beginPath();ctx.arc(cx,cy,18+i*25+((t*.04+i*18)%32),0,Math.PI*2);
          ctx.strokeStyle=`hsla(${230+i*18},80%,75%,${.25-i*.04})`;ctx.lineWidth=2;ctx.stroke();
        }
      } else if (id === "drawsound") {
        ctx.beginPath();ctx.moveTo(w*.18,h*.55);
        for(let i=0;i<16;i++){
          const x=w*.18+i*w*.038,y=h*.5+Math.sin(i*.9+t*.002)*h*.15;
          ctx.lineTo(x,y);
        }
        ctx.strokeStyle="#9d78ff";ctx.lineWidth=3;ctx.shadowBlur=12;ctx.shadowColor="#9d78ff";ctx.stroke();ctx.shadowBlur=0;
        ctx.fillStyle="#d6d1ff";[.28,.43,.61,.73].forEach((n,i)=>{ctx.beginPath();ctx.arc(w*n,h*(.38+(i%2)*.18),4,0,Math.PI*2);ctx.fill();});
      } else if (id === "mirror" || id === "mirrorsound") {
        const cx=w*.5,cy=h*.5;
        ctx.strokeStyle="rgba(196,205,255,.5)";
        ctx.strokeRect(w*.34,h*.18,w*.32,h*.64);
        ctx.beginPath();ctx.moveTo(w*.34,h*.18);ctx.lineTo(w*.24,h*.08);ctx.lineTo(w*.76,h*.08);ctx.lineTo(w*.66,h*.18);ctx.stroke();
        ctx.strokeStyle="#ff83b4";
        ctx.beginPath();ctx.moveTo(cx,h*.82);ctx.quadraticCurveTo(cx+w*.16,h*.5,cx,h*.18);ctx.stroke();
      } else if (id === "scratchy") {
        const rainbow=ctx.createLinearGradient(w*.35,h*.15,w*.78,h*.88);
        ["#ff5a78","#ffad55","#ffe66d","#61e6a1","#55cfff","#8b72ff","#ec73e8"].forEach((colour,index)=>rainbow.addColorStop(index/6,colour));
        ctx.save();
        ctx.translate(w*.61,h*.43);
        ctx.rotate(-.16);
        ctx.fillStyle=rainbow;
        ctx.fillRect(-75,-46,150,92);
        ctx.strokeStyle="rgba(255,255,255,.7)";
        ctx.lineWidth=2;
        ctx.strokeRect(-75,-46,150,92);
        ctx.restore();
      }

      const name = games.find(game => game.id === id)?.name || "";
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.font = `500 ${name==="Mirror Drawing" || name==="Mirrorsound"?35:42}px Georgia, serif`;
      ctx.fillText(name, 22, h-18, Math.max(0, w-44));
      ctx.restore();
    });
    if (!state.calm) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

$("#brandButton").addEventListener("click", closeGame);
window.addEventListener("keydown", event => { if (event.key === "Escape" && state.current) closeGame(); });

function createStageCanvas(content) {
  const canvas = document.createElement("canvas");
  canvas.className = "stage-canvas";
  content.appendChild(canvas);
  const fit = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
  };
  fit();
  window.addEventListener("resize", fit);
  return canvas;
}

function createDeck(content, html) {
  const deck = document.createElement("div");
  deck.className = "control-deck";
  deck.innerHTML = html;
  content.appendChild(deck);
  return deck;
}

function audioTone(frequency = 440, duration = .12, type = "sine", volume = .12) {
  if (!state.sound) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  audioTone.ctx ??= new AudioCtx();
  const ctx = audioTone.ctx;
  if (ctx.state === "suspended") ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume * state.volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function scratchSound() {
  if (!state.sound) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  audioTone.ctx ??= new AudioCtx();
  const ctx = audioTone.ctx;
  if (ctx.state === "suspended") ctx.resume();
  scratchSound.buffer ??= (() => {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .08), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  })();
  const noise = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  noise.buffer = scratchSound.buffer;
  filter.type = "bandpass";
  filter.frequency.value = 1500 + Math.random() * 1100;
  filter.Q.value = .7;
  gain.gain.setValueAtTime(.035 * state.volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .045);
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start();
  noise.stop(ctx.currentTime + .05);
}

function startLotteryScratch() {
  if (!state.sound) return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  audioTone.ctx ??= new AudioCtx();
  const ctx = audioTone.ctx;
  if (ctx.state === "suspended") ctx.resume();
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 8), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < samples.length; i++) {
    brown = (brown + .025 * (Math.random() * 2 - 1)) / 1.025;
    samples[i] = brown * 8 + (Math.random() * 2 - 1) * .4;
  }

  const noise = ctx.createBufferSource();
  const highpass = ctx.createBiquadFilter();
  const lowpass = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  noise.buffer = buffer;
  noise.loop = true;
  highpass.type = "highpass";
  highpass.frequency.value = 240;
  lowpass.type = "lowpass";
  lowpass.frequency.value = 3200;
  gain.gain.setValueAtTime(.0001, ctx.currentTime);
  noise.connect(highpass).connect(lowpass).connect(gain).connect(ctx.destination);
  noise.start();
  return { noise, lowpass, gain };
}

function updateLotteryScratch(scrape, intensity) {
  if (!scrape) return;
  const now = audioTone.ctx.currentTime;
  const volume = intensity > 0 && state.sound ? .18 * state.volume * intensity : .0001;
  scrape.gain.gain.setTargetAtTime(volume, now, intensity > 0 ? .025 : .045);
  scrape.lowpass.frequency.setTargetAtTime(2500 + intensity * 1500, now, .03);
}

function stopLotteryScratch(scrape) {
  if (!scrape) return;
  const now = audioTone.ctx.currentTime;
  scrape.gain.gain.cancelScheduledValues(now);
  scrape.gain.gain.setTargetAtTime(.0001, now, .015);
  scrape.noise.stop(now + .08);
}

$("#soundButton").addEventListener("click", () => {
  state.sound = !state.sound;
  $("#soundButton").setAttribute("aria-pressed", String(state.sound));
  save("dopamine-sound", state.sound);
  if (state.sound) audioTone(520, .1);
});
$("#soundButton").setAttribute("aria-pressed", String(state.sound));

$("#calmButton").addEventListener("click", () => {
  state.calm = !state.calm;
  $("#calmButton").setAttribute("aria-pressed", String(state.calm));
  document.body.classList.toggle("calm", state.calm);
});

const settings = $("#settingsDialog");
$("#settingsButton").addEventListener("click", () => settings.showModal());
const volumeControl = $("#volumeControl");
const volumeValue = $("#volumeValue");
volumeControl.value = String(Math.round(state.volume * 100));
volumeValue.value = `${volumeControl.value}%`;
volumeControl.addEventListener("input", event => {
  state.volume = Number(event.target.value) / 100;
  volumeValue.value = `${event.target.value}%`;
  save("dopamine-volume", Number(event.target.value));
});
$("#motionControl").addEventListener("change", event => {
  state.calm = event.target.checked;
  $("#calmButton").setAttribute("aria-pressed", String(state.calm));
  document.body.classList.toggle("calm", state.calm);
});

function renderSpinner(content) {
  const canvas = createStageCanvas(content);
  const ctx = canvas.getContext("2d");
  let round = load("spinner-round", { balance: 100, history: [] });
  let angle = 0, spinning = false;
  const deck = createDeck(content, `<div class="stat-pill"><div><small>BALANCE</small><strong id="spinnerBalance">${round.balance}</strong></div></div><input class="bet-input" id="spinnerBet" type="number" min="1" max="${round.balance}" value="10" aria-label="Bet amount"><button class="primary-button" id="spinButton">SPIN</button><button class="secondary-button" id="spinnerReset">New round</button>`);
  const slices = [
    { m: 0, c: "#5350d6", t:"LOSS" }, { m: 1, c:"#7678df", t:"1×" },
    { m: 2, c:"#7d57b9", t:"2×" }, { m: 0, c:"#5a64c9", t:"LOSS" },
    { m: 1, c:"#9b65c9", t:"1×" }, { m: 1, c:"#ac5bb3", t:"1×" },
    { m: 3, c:"#e25b83", t:"3×" }, { m: 1, c:"#8a69d1", t:"1×" },
    { m: 0, c:"#6158bf", t:"LOSS" }, { m: 2, c:"#7d57b9", t:"2×" },
    { m: 1, c:"#7678df", t:"1×" }, { m: 0, c:"#5350d6", t:"LOSS" }
  ];
  const step = Math.PI * 2 / slices.length;
  function draw(t = 0) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w/2, cy = h/2 - 12;
    const r = Math.min(w*.27, h*.38);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    slices.forEach((slice, i) => {
      const a = i * step;
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.arc(0,0,r,a,a+step+.01);
      ctx.closePath();
      const grad = ctx.createRadialGradient(-r*.25,-r*.35,5,0,0,r);
      grad.addColorStop(0, slice.c); grad.addColorStop(1, "#16142e");
      ctx.fillStyle=grad; ctx.fill();
      ctx.strokeStyle="rgba(255,255,255,.14)"; ctx.lineWidth=1; ctx.stroke();
      ctx.save(); ctx.rotate(a+step/2);
      ctx.fillStyle="white"; ctx.font="800 12px system-ui"; ctx.textAlign="center";
      ctx.fillText(slice.t,r*.72,5); ctx.restore();
    });
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(cx-12, cy-r-18);
    ctx.lineTo(cx+12, cy-r-18);
    ctx.lineTo(cx, cy-r+12);
    ctx.closePath();
    ctx.fillStyle="#f6efff"; ctx.fill();
    ctx.beginPath(); ctx.arc(cx,cy,18,0,Math.PI*2); ctx.fillStyle="#080812"; ctx.fill();
    ctx.beginPath(); ctx.arc(cx,cy,7,0,Math.PI*2); ctx.fillStyle="#f7f2ff"; ctx.fill();
  }
  $("#spinButton").addEventListener("click", () => {
    if (spinning) return;
    const input = $("#spinnerBet");
    const bet = Math.floor(Number(input.value));
    if (!bet || bet < 1 || bet > round.balance) return;
    round.balance -= bet;
    spinning = true;
    let turns = 18 + Math.random()*12;
    const startAngle = angle;
    const targetAngle = startAngle + turns*Math.PI*2 + Math.random()*Math.PI*2;
    const start = performance.now();
    const duration = 2600;
    let lastTickIndex = null;
    audioTone(180, .08, "triangle", .08);
    function spin(now) {
      const p = Math.min(1,(now-start)/duration);
      const eased = 1-Math.pow(1-p,4);
      angle = startAngle+(targetAngle-startAngle)*eased;
      draw();
      const tickIndex = Math.floor(((((angle % (Math.PI*2))+Math.PI*2)% (Math.PI*2))/step));
      if (tickIndex !== lastTickIndex) {
        lastTickIndex = tickIndex;
        if (p < 1) scratchSound();
      }
      if (p < 1) state.animation=requestAnimationFrame(spin);
      else {
        spinning=false;
        // The pointer is fixed at the top (-PI/2). Convert that pointer
        // angle into the wheel's rotated coordinate system.
        const pointerAngle = ((-Math.PI/2-angle)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
        const index=Math.floor(pointerAngle/step)%slices.length;
        const slice=slices[index];
        const payout=Math.floor(bet*slice.m);
        round.balance += payout;
        round.history.unshift(`${slice.t} · ${bet} → ${payout}`);
        round.history=round.history.slice(0,8);
        save("spinner-round",round);
        $("#spinnerBalance").textContent=round.balance;
        input.max=round.balance;
        if (payout>bet) audioTone(660,.22,"triangle",.18);
        else audioTone(260,.18,"sine",.11);
        draw();
      }
    }
    state.animation=requestAnimationFrame(spin);
  });
  $("#spinnerReset").addEventListener("click", () => {
    round={balance:100,history:[]}; save("spinner-round",round);
    $("#spinnerBalance").textContent="100"; $("#spinnerBet").value="10"; $("#spinnerBet").max="100";
  });
  draw();
}

function renderPlink(content) {
  const canvas=createStageCanvas(content), ctx=canvas.getContext("2d");
  let round=load("plink-round",{balls:100,dropped:0,won:0});
  let balls=[], pegs=[], falling=false;
  const deck=createDeck(content,`<div class="stat-pill"><div><small>BALLS</small><strong id="plinkBalls">${round.balls}</strong></div></div><button class="secondary-button qty" data-q="1">1</button><button class="secondary-button qty" data-q="5">5</button><button class="secondary-button qty" data-q="10">10</button><button class="secondary-button qty" data-q="20">20</button><button class="primary-button" id="dropBalls">DROP</button><button class="secondary-button" id="plinkReset">New round</button>`);
  let quantity=1;
  deck.querySelectorAll(".qty").forEach(btn=>btn.addEventListener("click",()=>{quantity=Number(btn.dataset.q); deck.querySelectorAll(".qty").forEach(b=>b.style.opacity=".55"); btn.style.opacity="1"; audioTone(420,.06,"sine",.06);}));
  deck.querySelector(".qty").style.opacity="1";
  function build() {
    const rect=canvas.getBoundingClientRect(), w=rect.width,h=rect.height;
    pegs=[];
    const rows=9, gapX=w/11, gapY=(h-170)/(rows-1);
    for(let r=0;r<rows;r++){
      const count=r%2?10:9;
      for(let c=0;c<count;c++) pegs.push({x:w/2+(c-(count-1)/2)*gapX,y:55+r*gapY,r:5});
    }
  }
  function draw() {
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    pegs.forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle="#aaa0d4";ctx.shadowBlur=8;ctx.shadowColor="#7f72ff";ctx.fill();ctx.shadowBlur=0;});
    balls.forEach(b=>{
      ctx.beginPath();ctx.arc(b.x,b.y,5.5,0,Math.PI*2);ctx.fillStyle="#f7f7ff";ctx.shadowBlur=10;ctx.shadowColor="#8d82ff";ctx.fill();ctx.shadowBlur=0;
    });
    const slotW=w/11;
    [10,5,2,1,1,0.5,1,1,2,5,10].forEach((m,i)=>{
      ctx.fillStyle=i%2?"rgba(137,106,255,.16)":"rgba(255,100,152,.13)";
      ctx.fillRect(i*slotW,h-46,slotW-3,38);
      ctx.fillStyle="#ddd7ef";ctx.font="800 11px system-ui";ctx.textAlign="center";ctx.fillText(m+"×",i*slotW+slotW/2,h-21);
    });
  }
  function step(){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    balls.forEach(b=>{
      const substeps=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)/3));
      for(let substep=0;substep<substeps;substep++){
        b.vy+=.36/substeps;
        b.x+=b.vx/substeps;
        b.y+=b.vy/substeps;
        pegs.forEach(p=>{
          const dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy),minDistance=p.r+5.5;
          if(d<minDistance){
            const nx=dx/d||0,ny=dy/d||-1;
            b.x=p.x+nx*minDistance;b.y=p.y+ny*minDistance;
            const normalVelocity=b.vx*nx+b.vy*ny;
            if(normalVelocity<0){
              b.vx-=1.72*normalVelocity*nx;
              b.vy-=1.72*normalVelocity*ny;
              b.vx+=(Math.random()<.5?-1:1)*(.8+Math.random()*.6);
              if(Math.random()>.4)audioTone(240+Math.random()*180,.025,"triangle",.025);
            }
          }
        });
        if(b.x<6){b.x=6;b.vx=Math.abs(b.vx)*.65;}
        else if(b.x>w-6){b.x=w-6;b.vx=-Math.abs(b.vx)*.65;}
      }
      b.vx*=.998;
      if(b.y>h-48){
        const slot=Math.max(0,Math.min(10,Math.floor(b.x/(w/11))));
        const mult=[10,5,2,1,1,.5,1,1,2,5,10][slot];
        const payout=Math.max(1,Math.floor(mult));
        round.balls+=payout-1; round.won+=payout-1;
        b.done=true; audioTone(360+slot*30,.12,"sine",.07);
      }
    });
    balls=balls.filter(b=>!b.done);
    $("#plinkBalls").textContent=round.balls; save("plink-round",round);
    draw();
    if(balls.length||falling) state.animation=requestAnimationFrame(step);
  }
  $("#dropBalls").addEventListener("click",()=>{
    const count=Math.min(quantity,round.balls);
    if(!count||falling)return;
    round.balls-=count; round.dropped+=count;
    falling=true;
    const rect=canvas.getBoundingClientRect();
    for(let i=0;i<count;i++){
      setTimeout(()=>{
        balls.push({
          x:rect.width/2,
          y:25,
          vx:0,
          vy:0,
          done:false
        });
      },i*130);
    }
    setTimeout(()=>{falling=false},Math.max(900,count*130+900));
    $("#plinkBalls").textContent=round.balls; save("plink-round",round); step();
  });
  $("#plinkReset").addEventListener("click",()=>{round={balls:100,dropped:0,won:0};save("plink-round",round);$("#plinkBalls").textContent="100";balls=[];});
  build(); draw();
  window.addEventListener("resize",build);
}

function renderBlobby(content) {
  const canvas = createStageCanvas(content);
  const ctx = canvas.getContext("2d");
  const blobs = Array.from({length: 3}, (_, i) => ({
    x: .38 + i * .12,
    y: .5 + (i % 2 ? -.04 : .05),
    r: 55 + Math.random() * 18,
    hue: i * 72,
    phase: Math.random() * 6.28,
    popped: false,
    age: 0
  }));
  const deck = createDeck(content, `<div class="stat-pill"><div><small>POPPED</small><strong id="blobbyCount">0</strong></div></div><button class="secondary-button" id="blobbyReset">Bring back three</button>`);
  let pops = Number(load("blobby-pops", 0));
  $("#blobbyCount").textContent = pops;

  function blobPath(blob, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 3 + blob.phase) * .09 + Math.cos(a * 5 - blob.phase) * .045;
      const x = cx + Math.cos(a) * r * wobble;
      const y = cy + Math.sin(a) * r * wobble;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function draw(t) {
    const rect = canvas.getBoundingClientRect(), w = rect.width, h = rect.height;
    ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    blobs.forEach((blob, i) => {
      blob.phase += .012;
      if (blob.popped) {
        blob.age += 1;
        if (blob.age > 35) {
          blob.popped = false; blob.age = 0;
          blob.x = .38 + i * .12 + (Math.random()-.5)*.08;
          blob.y = .5 + (Math.random()-.5)*.18;
        }
      }
      const cx = blob.x * w + Math.sin(t*.0007+blob.phase)*5;
      const cy = blob.y * h + Math.cos(t*.0008+blob.phase)*5;
      const scale = blob.popped ? Math.max(.05, 1 - blob.age/35) : 1 + Math.sin(t*.002+blob.phase)*.025;
      const r = blob.r * scale;
      const grad = ctx.createRadialGradient(cx-r*.35, cy-r*.4, 4, cx, cy, r);
      blob.hue = (blob.hue + .35) % 360;
      grad.addColorStop(0, `hsla(${blob.hue+35},100%,86%,.95)`);
      grad.addColorStop(.55, `hsla(${blob.hue},86%,58%,.9)`);
      grad.addColorStop(1, `hsla(${blob.hue+70},70%,38%,.72)`);
      blobPath(blob,cx,cy,r);
      ctx.fillStyle = grad;
      ctx.shadowBlur = blob.popped ? 35 : 18;
      ctx.shadowColor = `hsla(${blob.hue},90%,65%,.55)`;
      ctx.fill();
      ctx.shadowBlur = 0;
    });
    state.animation = requestAnimationFrame(draw);
  }

  function pop(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top;
    blobs.forEach(blob => {
      if (blob.popped) return;
      const cx = blob.x * rect.width, cy = blob.y * rect.height;
      if (Math.hypot(x-cx, y-cy) < blob.r * 1.15) {
        blob.popped = true; blob.age = 0;
        pops++; save("blobby-pops", pops); $("#blobbyCount").textContent = pops;
        audioTone(380 + blob.hue*2, .16, "triangle", .12);
      }
    });
  }
  canvas.addEventListener("pointerdown", event => pop(event.clientX, event.clientY));
  $("#blobbyReset").addEventListener("click", () => {
    blobs.forEach((blob,i) => { blob.popped=false; blob.age=0; blob.x=.38+i*.12; blob.y=.5; });
  });
  state.animation = requestAnimationFrame(draw);
}

function renderBubbly(content) {
  const canvas = createStageCanvas(content), ctx = canvas.getContext("2d");
  const bubbles = [];
  let popped = 0;
  const deck = createDeck(content, `<div class="stat-pill"><div><small>POPPED</small><strong id="bubbleCount">0</strong></div></div><button class="secondary-button" id="bubbleClear">Clear</button>`);
  function addBubble(initial=false) {
    bubbles.push({x:Math.random(),y:initial?Math.random():1.08,r:12+Math.random()*38,v:.08+Math.random()*.18,phase:Math.random()*6.28,hue:[205,262,330,355][Math.floor(Math.random()*4)]});
  }
  for(let i=0;i<24;i++) addBubble(true);
  function draw(t) {
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    bubbles.forEach((b,i)=>{
      b.y -= b.v*.003*(t?1:1);
      b.x += Math.sin(t*.0007+b.phase)*.00032;
      if(b.y<-0.08) Object.assign(b,{x:Math.random(),y:1.08,r:12+Math.random()*38,v:.08+Math.random()*.18,phase:Math.random()*6.28,hue:[205,262,330,355][Math.floor(Math.random()*4)]});
      const x=b.x*w+Math.sin(t*.0005+b.phase)*8,y=b.y*h;
      const grad=ctx.createRadialGradient(x-b.r*.3,y-b.r*.35,b.r*.08,x,y,b.r);
      grad.addColorStop(0,"rgba(255,255,255,.72)");
      grad.addColorStop(.12,`hsla(${b.hue},90%,82%,.28)`);
      grad.addColorStop(.72,`hsla(${b.hue},75%,58%,.12)`);
      grad.addColorStop(1,`hsla(${b.hue},85%,75%,.62)`);
      ctx.beginPath();ctx.arc(x,y,b.r,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill();
      ctx.strokeStyle=`hsla(${b.hue},90%,85%,.62)`;ctx.lineWidth=1;ctx.stroke();
    });
    state.animation=requestAnimationFrame(draw);
  }
  canvas.addEventListener("pointerdown",event=>{
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    for(let i=bubbles.length-1;i>=0;i--){
      const b=bubbles[i],bx=b.x*rect.width,by=b.y*rect.height;
      if(Math.hypot(x-bx,y-by)<b.r){
        bubbles.splice(i,1);addBubble(false);bubbles[bubbles.length-1].y=1.08;
        popped++;$("#bubbleCount").textContent=popped;
        audioTone(300+b.r*5,.11,"sine",.09);break;
      }
    }
  });
  $("#bubbleClear").addEventListener("click",()=>{bubbles.splice(0,bubbles.length);for(let i=0;i<24;i++)addBubble(true);popped=0;$("#bubbleCount").textContent="0";});
  state.animation=requestAnimationFrame(draw);
}

function renderRippledrop(content) {
  const canvas=createStageCanvas(content),ctx=canvas.getContext("2d");
  let score=0, streak=0, ring=null, last=0;
  const deck=createDeck(content,`<div class="stat-pill"><div><small>SCORE</small><strong id="rippleScore">0</strong></div></div><div class="stat-pill"><div><small>STREAK</small><strong id="rippleStreak">0</strong></div></div><button class="primary-button" id="rippleStart">START</button>`);
  function spawn(){ring={x:.5,y:.5,r:5,target:90,age:0};last=performance.now();}
  spawn();
  function draw(t){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    const cx=w*.5,cy=h*.48;
    ctx.beginPath();ctx.arc(cx,cy,ring?.target??90,0,Math.PI*2);ctx.strokeStyle="rgba(255,255,255,.24)";ctx.lineWidth=2;ctx.stroke();
    if(ring){
      ring.age++;
      ring.r=4+ring.age*(state.calm?1.35:2.35);
      ctx.beginPath();ctx.arc(cx,cy,ring.r,0,Math.PI*2);ctx.strokeStyle=`hsla(${225+ring.r*1.4},85%,75%,.95)`;ctx.lineWidth=5;ctx.shadowBlur=18;ctx.shadowColor="#8e75ff";ctx.stroke();ctx.shadowBlur=0;
      if(ring.r>ring.target+20) ring=null;
    }
    if(!ring&&t-last>900){spawn();}
    state.animation=requestAnimationFrame(draw);
  }
  canvas.addEventListener("pointerdown",()=>{
    if(!ring)return;
    const diff=Math.abs(ring.r-ring.target);
    let gain=0;
    if(diff<12){gain=100;streak++;}
    else if(diff<25){gain=50;streak++;}
    else {gain=10;streak=0;}
    score+=gain;
    $("#rippleScore").textContent=score;$("#rippleStreak").textContent=streak;
    audioTone(diff<12?720:diff<25?560:320,.16,"triangle",.12);
    ring=null;last=performance.now();
  });
  $("#rippleStart").addEventListener("click",()=>{spawn();last=performance.now();});
  state.animation=requestAnimationFrame(draw);
}

function renderDrawsound(content) {
  const canvas=createStageCanvas(content),ctx=canvas.getContext("2d");
  let strokes=load("drawsound-strokes",[]);
  let drawing=false,current=null,lastToneAt=0;
  const deck=createDeck(content,`<button class="primary-button" id="drawsoundMode">Clear</button><button class="secondary-button" id="drawsoundSave">Save</button>`);
  function fitStrokes(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  function drawStroke(stroke){
    if(!stroke.points.length)return;
    ctx.beginPath();ctx.moveTo(stroke.points[0].x,stroke.points[0].y);
    stroke.points.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));
    ctx.strokeStyle=stroke.colour;ctx.lineWidth=stroke.width;ctx.lineCap="round";ctx.lineJoin="round";ctx.shadowBlur=12;ctx.shadowColor=stroke.colour;ctx.stroke();ctx.shadowBlur=0;
  }
  function redraw(){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    strokes.forEach(drawStroke);
  }
  function point(event){
    const rect=canvas.getBoundingClientRect();
    return{x:event.clientX-rect.left,y:event.clientY-rect.top};
  }
  function toneAt(p){
    const rect=canvas.getBoundingClientRect();
    return 180+(p.x/rect.width)*360+(1-p.y/rect.height)*360;
  }
  canvas.addEventListener("pointerdown",event=>{
    drawing=true;canvas.setPointerCapture(event.pointerId);
    const p=point(event);current={points:[p],colour:`hsl(${180+Math.random()*160},85%,72%)`,width:3+Math.random()*5};
    strokes.push(current);
    audioTone(toneAt(p),.06,"sine",.035);
    lastToneAt=performance.now();
  });
  canvas.addEventListener("pointermove",event=>{
    if(!drawing)return;
    const p=point(event);current.points.push(p);redraw();
    const now=performance.now();
    if(now-lastToneAt>=45){audioTone(toneAt(p),.06,"sine",.035);lastToneAt=now;}
  });
  canvas.addEventListener("pointerup",()=>{drawing=false;save("drawsound-strokes",strokes);current=null;});
  $("#drawsoundMode").addEventListener("click",()=>{strokes=[];save("drawsound-strokes",strokes);redraw();});
  $("#drawsoundSave").addEventListener("click",()=>{save("drawsound-strokes",strokes);audioTone(610,.13,"triangle",.08);});
  redraw();
}

function renderMirror(content, soundOnDraw = false) {
  const canvas=createStageCanvas(content),ctx=canvas.getContext("2d");
  const storageKey = soundOnDraw ? "mirrorsound-lines" : "mirror-lines";
  const clearButton = soundOnDraw ? "mirrorsoundClear" : "mirrorClear";
  const saveButton = soundOnDraw ? "mirrorsoundSave" : "mirrorSave";
  let lines=load(storageKey,[]);
  let drawing=false,current=null,lastToneAt=0;
  const deck=createDeck(content,`<button class="primary-button" id="${clearButton}">Clear</button><button class="secondary-button" id="${saveButton}">Save</button>`);
  function redraw(t=0){
    const rect=canvas.getBoundingRect?canvas.getBoundingRect():canvas.getBoundingClientRect();
    const w=rect.width,h=rect.height;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    const cx=w*.5,cy=h*.5;
    ctx.save();
    ctx.globalAlpha=.32;
    ctx.strokeStyle="#7c74c4";ctx.lineWidth=1;
    for(let i=-6;i<=6;i++){ctx.beginPath();ctx.moveTo(cx+i*w*.08,0);ctx.lineTo(cx+i*w*.08,h);ctx.stroke();}
    ctx.restore();
    ctx.strokeStyle="rgba(220,232,255,.26)";
    ctx.strokeRect(w*.16,h*.12,w*.68,h*.76);
    ctx.strokeRect(w*.23,h*.19,w*.54,h*.62);
    ctx.beginPath();ctx.moveTo(w*.16,h*.12);ctx.lineTo(w*.23,h*.19);ctx.moveTo(w*.84,h*.12);ctx.lineTo(w*.77,h*.19);ctx.moveTo(w*.16,h*.88);ctx.lineTo(w*.23,h*.81);ctx.moveTo(w*.84,h*.88);ctx.lineTo(w*.77,h*.81);ctx.stroke();
    [...lines,...(drawing&&current?[{points:current,colour:current.colour}]:[])].forEach(line=>{
      const points=line.points||[];
      if(!points.length)return;
      ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
      points.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));
      ctx.strokeStyle=line.colour;ctx.lineWidth=2.5;ctx.shadowBlur=10;ctx.shadowColor=line.colour;ctx.lineCap="round";ctx.stroke();ctx.shadowBlur=0;
      ctx.save();ctx.translate(cx,cy);ctx.scale(-1,1);ctx.translate(-cx,-cy);
      ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);points.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.strokeStyle=line.colour;ctx.globalAlpha=1;ctx.lineWidth=2.5;ctx.lineCap="round";ctx.shadowBlur=10;ctx.shadowColor=line.colour;ctx.stroke();ctx.restore();
    });
  }
  function point(event){const rect=canvas.getBoundingClientRect();return{x:event.clientX-rect.left,y:event.clientY-rect.top};}
  function toneAt(p){const rect=canvas.getBoundingClientRect();return 180+(p.x/rect.width)*360+(1-p.y/rect.height)*360;}
  canvas.addEventListener("pointerdown",event=>{
    drawing=true;canvas.setPointerCapture(event.pointerId);current=[point(event)];current.colour=`hsl(${Math.random()*360},90%,72%)`;
    if(soundOnDraw){audioTone(toneAt(current[0]),.06,"sine",.035);lastToneAt=performance.now();}
  });
  canvas.addEventListener("pointermove",event=>{
    if(drawing){const p=point(event);current.push(p);redraw();
      const now=performance.now();
      if(soundOnDraw&&now-lastToneAt>=45){audioTone(toneAt(p),.06,"sine",.035);lastToneAt=now;}
    }
  });
  canvas.addEventListener("pointerup",()=>{
    if(drawing&&current&&current.length>1){
      lines.push({points:[...current],colour:current.colour});
      save(storageKey,lines);
    }
    drawing=false;
    current=null;
    redraw();
  });
  lines=lines.map(line=>line.points?{points:line.points,colour:line.colour}:line);
  $(`#${clearButton}`).addEventListener("click",()=>{lines=[];save(storageKey,lines);redraw();});
  $(`#${saveButton}`).addEventListener("click",()=>{save(storageKey,lines);audioTone(520,.15,"triangle",.09);});
  state.animation=requestAnimationFrame(function loop(){redraw();state.animation=requestAnimationFrame(loop);});
}

function renderScratchy(content) {
  const board = document.createElement("div");
  board.className = "scratch-board";
  board.innerHTML = `<canvas class="scratch-rainbow" aria-hidden="true"></canvas><canvas class="scratch-foil" role="img" aria-label="Scratch the foil to reveal the rainbow"></canvas>`;
  content.appendChild(board);
  const foil = $(".scratch-foil", board);
  const ctx = foil.getContext("2d");
  const rainbow = $(".scratch-rainbow", board);
  const rainbowCtx = rainbow.getContext("2d");
  const status = document.createElement("p");
  status.className = "scratch-status";
  status.id = "scratchStatus";
  status.setAttribute("aria-live", "polite");
  status.textContent = "Scratch to reveal the rainbow.";
  content.appendChild(status);
  createDeck(content, `<button class="primary-button" id="scratchReveal">Reveal all</button><button class="secondary-button" id="scratchReset">New card</button>`);

  let strokes = [];
  let activeStroke = null;
  let scratchAudio = null;
  let scratchSilenceTimer = null;
  let scratchIsAudible = false;
  let revealed = false;
  let moveCount = 0;

  function resize() {
    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [foil, rainbow].forEach(canvas => {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    });
    foil.style.width = rainbow.style.width = `${rect.width}px`;
    foil.style.height = rainbow.style.height = `${rect.height}px`;
    drawRainbow(rect.width, rect.height, dpr);
    drawFoil(rect.width, rect.height, dpr);
  }

  function drawRainbow(w, h, dpr) {
    rainbowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gradient = rainbowCtx.createLinearGradient(0, 0, w, h);
    ["#ff5470", "#ff9f43", "#ffe66d", "#55d98b", "#35c8e8", "#6876ff", "#bd63e8", "#ff6bb5"]
      .forEach((colour, index, colours) => gradient.addColorStop(index / (colours.length - 1), colour));
    rainbowCtx.fillStyle = gradient;
    rainbowCtx.fillRect(0, 0, w, h);
    rainbowCtx.globalAlpha = .2;
    for (let i = 0; i < 7; i++) {
      rainbowCtx.beginPath();
      rainbowCtx.arc(w * (.12 + i * .13), h * (.35 + (i % 2) * .34), h * .38, 0, Math.PI * 2);
      rainbowCtx.strokeStyle = "#fff";
      rainbowCtx.lineWidth = 2;
      rainbowCtx.stroke();
    }
    rainbowCtx.globalAlpha = 1;
  }

  function drawFoil(w, h, dpr) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    [["#c6c7d0", 0], ["#f1f1f4", .24], ["#999ba8", .48], ["#e6e7eb", .72], ["#b2b4bf", 1]]
      .forEach(([colour, stop]) => gradient.addColorStop(stop, colour));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = .16;
    for (let y = 5; y < h; y += 7) {
      ctx.fillStyle = y % 2 ? "#fff" : "#555766";
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = .7;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = "rgba(35,36,49,.68)";
    ctx.font = `800 ${Math.max(14, w * .035)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCRATCH HERE", w / 2, h / 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-out";
    strokes.forEach(stroke => paintStroke(stroke, w, h));
    if (revealed) ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  function brushSize(w) {
    return Math.max(22, w * .065);
  }

  function paintStroke(stroke, w, h) {
    if (!stroke.points.length) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.lineWidth = brushSize(w);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
    if (stroke.points.length === 1) {
      ctx.lineTo(stroke.points[0].x * w + .01, stroke.points[0].y * h);
    } else {
      stroke.points.slice(1).forEach(point => ctx.lineTo(point.x * w, point.y * h));
    }
    ctx.stroke();
  }

  function point(event) {
    const rect = foil.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }

  function foilCoverage(from, to, rect) {
    const startX = from.x * foil.width, startY = from.y * foil.height;
    const endX = to.x * foil.width, endY = to.y * foil.height;
    const left = Math.max(0, Math.floor(Math.min(startX, endX)));
    const top = Math.max(0, Math.floor(Math.min(startY, endY)));
    const right = Math.min(foil.width - 1, Math.ceil(Math.max(startX, endX)));
    const bottom = Math.min(foil.height - 1, Math.ceil(Math.max(startY, endY)));
    const width = right - left + 1, height = bottom - top + 1;
    const pixels = ctx.getImageData(left, top, width, height).data;
    const distance = Math.hypot((to.x - from.x) * rect.width, (to.y - from.y) * rect.height);
    const samples = Math.max(2, Math.ceil(distance / 6));
    let covered = 0;
    for (let i = 0; i <= samples; i++) {
      const progress = i / samples;
      const x = Math.max(left, Math.min(right, Math.round(startX + (endX - startX) * progress)));
      const y = Math.max(top, Math.min(bottom, Math.round(startY + (endY - startY) * progress)));
      if (pixels[((y - top) * width + x - left) * 4 + 3] > 16) covered++;
    }
    return covered / (samples + 1);
  }

  function measureCoverage() {
    const { width, height } = foil;
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const columns = 32, rows = 24;
    let cleared = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = (Math.floor((row + .5) * height / rows) * width + Math.floor((column + .5) * width / columns)) * 4 + 3;
        if (pixels[index] < 32) cleared++;
      }
    }
    return cleared / (columns * rows);
  }

  function finish(reveal = false) {
    if (revealed) return;
    if (reveal) {
      revealed = true;
      ctx.clearRect(0, 0, foil.width, foil.height);
      status.textContent = "Rainbow revealed!";
      audioTone(660, .16, "triangle", .12);
      setTimeout(() => audioTone(880, .22, "sine", .1), 110);
      return;
    }
    status.textContent = `${Math.round(measureCoverage() * 100)}% scratched. Reveal all when you're ready.`;
  }

  function ensureScratchAudio() {
    if (!scratchAudio && state.sound) scratchAudio = startLotteryScratch();
    return scratchAudio;
  }

  foil.addEventListener("pointerdown", event => {
    if (revealed) return;
    foil.setPointerCapture(event.pointerId);
    const startPoint = point(event);
    activeStroke = { points: [startPoint] };
    strokes.push(activeStroke);
    scratchIsAudible = false;
    if (foilCoverage(startPoint, startPoint, foil.getBoundingClientRect()) > 0) ensureScratchAudio();
  });
  foil.addEventListener("pointermove", event => {
    if (!activeStroke || revealed) return;
    const p = point(event);
    const previous = activeStroke.points.at(-1);
    const rect = foil.getBoundingClientRect();
    const distance = Math.hypot((p.x - previous.x) * rect.width, (p.y - previous.y) * rect.height);
    const coverage = foilCoverage(previous, p, rect);
    activeStroke.points.push(p);
    paintStroke({ points: [activeStroke.points.at(-2), p] }, rect.width, rect.height);
    moveCount++;
    if (distance > 0) {
      if (coverage > 0) {
        updateLotteryScratch(ensureScratchAudio(), 1);
        scratchIsAudible = Boolean(scratchAudio);
      }
      if (scratchIsAudible) {
        clearTimeout(scratchSilenceTimer);
        scratchSilenceTimer = setTimeout(() => {
          updateLotteryScratch(scratchAudio, 0);
          scratchIsAudible = false;
          scratchSilenceTimer = null;
        }, 260);
      }
    }
    if (moveCount % 8 === 0) finish();
  });
  foil.addEventListener("pointerup", () => {
    activeStroke = null;
    clearTimeout(scratchSilenceTimer);
    scratchIsAudible = false;
    stopLotteryScratch(scratchAudio);
    scratchAudio = null;
    finish();
  });
  foil.addEventListener("pointercancel", () => {
    activeStroke = null;
    clearTimeout(scratchSilenceTimer);
    scratchIsAudible = false;
    stopLotteryScratch(scratchAudio);
    scratchAudio = null;
    finish();
  });
  $("#scratchReveal").addEventListener("click", () => finish(true));
  $("#scratchReset").addEventListener("click", () => {
    clearTimeout(scratchSilenceTimer);
    scratchSilenceTimer = null;
    scratchIsAudible = false;
    stopLotteryScratch(scratchAudio);
    scratchAudio = null;
    strokes = [];
    activeStroke = null;
    revealed = false;
    moveCount = 0;
    status.textContent = "Scratch to reveal the rainbow.";
    resize();
  });

  const observer = new ResizeObserver(resize);
  observer.observe(board);
  resize();
  state.cleanup = () => {
    observer.disconnect();
    clearTimeout(scratchSilenceTimer);
    scratchSilenceTimer = null;
    scratchIsAudible = false;
    stopLotteryScratch(scratchAudio);
    scratchAudio = null;
  };
}
