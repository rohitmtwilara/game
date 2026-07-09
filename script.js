const player = document.getElementById('player');
const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const highScoreElement = document.getElementById('high-score');
const finalScoreElement = document.getElementById('final-score');
const finalLevelElement = document.getElementById('final-level');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const obstaclesContainer = document.getElementById('obstacles');

let gameActive = false;
let currentLane = 1; 
let score = 0;
let highScore = 0;
let currentLevel = 1;
let gameSpeed = 5;
let spawnRate = 1600; // ms between spawns

let obstacleTimeout;
let scoreInterval;
let activeObstacles = [];

// Procedural Retro Synth Loop using Web Audio API (No files required)
let audioCtx = null;
let musicInterval = null;

function initAudio() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function playRetroMusic() {
    initAudio();
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    let tempo = 130; 
    let noteLength = 60 / tempo / 2; // Eighth notes
    let step = 0;
    
    // Simple Cyberpunk Bassline Loop Pattern
    const bassPattern = [36, 36, 39, 36, 41, 41, 36, 34, 36, 36, 43, 43, 41, 39, 34, 36];

    musicInterval = setInterval(() => {
        if (!gameActive) return;
        
        let osc = audioCtx.createOscillator();
        let gainNode = audioCtx.createGain();
        
        osc.type = 'sawtooth';
        // Convert MIDI note to Frequency
        let note = bassPattern[step % bassPattern.length];
        // Pitch increases slightly based on levels to add tension
        let pitchMod = (currentLevel - 1) * 1;
        osc.frequency.setValueAtTime(440 * Math.pow(2, (note + pitchMod - 69) / 12), audioCtx.currentTime);
        
        // Retro low-pass filter effect
        let filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600 + (currentLevel * 100), audioCtx.currentTime);

        gainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + noteLength - 0.02);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start();
        osc.stop(audioCtx.currentTime + noteLength);
        
        step++;
    }, noteLength * 1000);
}

function stopRetroMusic() {
    if (musicInterval) {
        clearInterval(musicInterval);
    }
}

// Controls
document.addEventListener('keydown', (e) => {
    if (!gameActive) {
        if (e.code === 'Space') startGame();
        return;
    }

    switch (e.code) {
        case 'ArrowLeft': case 'KeyA':
            if (currentLane > 0) changeLane(currentLane - 1);
            break;
        case 'ArrowRight': case 'KeyD':
            if (currentLane < 2) changeLane(currentLane + 1);
            break;
        case 'ArrowUp': case 'KeyW':
            jump();
            break;
        case 'ArrowDown': case 'KeyS':
            duck();
            break;
    }
});

function changeLane(newLane) {
    player.classList.remove(`lane-${currentLane}`);
    currentLane = newLane;
    player.classList.add(`lane-${currentLane}`);
}

function jump() {
    if (player.classList.contains('jumping') || player.classList.contains('ducking')) return;
    player.classList.add('jumping');
    setTimeout(() => player.classList.remove('jumping'), 400);
}

function duck() {
    if (player.classList.contains('jumping') || player.classList.contains('ducking')) return;
    player.classList.add('ducking');
    setTimeout(() => player.classList.remove('ducking'), 400);
}

function startGame() {
    gameActive = true;
    score = 0;
    currentLevel = 1;
    gameSpeed = 5.5;
    spawnRate = 1500;
    currentLane = 1;
    activeObstacles = [];
    obstaclesContainer.innerHTML = '';
    
    player.className = 'lane-1';
    scoreElement.textContent = score;
    levelElement.textContent = currentLevel;
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');

    playRetroMusic();
    tickSpawner();

    scoreInterval = setInterval(() => {
        score += 1;
        scoreElement.textContent = score;
        
        // Level Progression Logic (Every 100 points updates difficulty tier)
        let targetLevel = Math.floor(score / 100) + 1;
        if (targetLevel > currentLevel) {
            currentLevel = targetLevel;
            levelElement.textContent = currentLevel;
            gameSpeed += 0.75; // Accelerate obstacles
            spawnRate = Math.max(700, 1500 - (currentLevel * 100)); // Make them spawn faster
        }
    }, 100);

    requestAnimationFrame(updateGame);
}

function tickSpawner() {
    if (!gameActive) return;
    spawnObstacle();
    obstacleTimeout = setTimeout(tickSpawner, spawnRate);
}

function spawnObstacle() {
    const lane = Math.floor(Math.random() * 3);
    
    // Types: 'low-barrier', 'high-laser', 'drone', 'spike'
    const types = ['low-barrier', 'high-laser', 'drone', 'spike'];
    // Levels unlock more difficult obstacle pools
    let poolSize = currentLevel >= 3 ? 4 : (currentLevel >= 2 ? 3 : 2);
    const chosenType = types[Math.floor(Math.random() * poolSize)];
    
    // Determine mechanical properties for collision matching
    const mechanics = (chosenType === 'high-laser' || chosenType === 'drone') ? 'high' : 'low';

    const obstacle = document.createElement('div');
    obstacle.className = `obstacle obs-${chosenType} lane-${lane}`;
    obstacle.style.top = '-70px';
    
    const mesh = document.createElement('div');
    mesh.className = 'obstacle-mesh';
    obstacle.appendChild(mesh);
    
    obstaclesContainer.appendChild(obstacle);
    
    activeObstacles.push({
        element: obstacle,
        lane: lane,
        mechanics: mechanics,
        top: -70
    });
}

function updateGame() {
    if (!gameActive) return;

    for (let i = activeObstacles.length - 1; i >= 0; i--) {
        let obs = activeObstacles[i];
        obs.top += gameSpeed;
        obs.element.style.top = obs.top + 'px';

        // Collision Window Check
        if (obs.top > 450 && obs.top < 540) {
            if (obs.lane === currentLane) {
                const isJumping = player.classList.contains('jumping');
                const isDucking = player.classList.contains('ducking');

                if (obs.mechanics === 'low' && !isJumping) {
                    endGame();
                    return;
                }
                if (obs.mechanics === 'high' && !isDucking) {
                    endGame();
                    return;
                }
            }
        }

        if (obs.top > 600) {
            obs.element.remove();
            activeObstacles.splice(i, 1);
        }
    }

    requestAnimationFrame(updateGame);
}

function endGame() {
    gameActive = false;
    clearTimeout(obstacleTimeout);
    clearInterval(scoreInterval);
    stopRetroMusic();
    
    if (score > highScore) {
        highScore = score;
        highScoreElement.textContent = highScore;
    }

    finalScoreElement.textContent = score;
    finalLevelElement.textContent = currentLevel;
    gameOverScreen.classList.remove('hidden');
}