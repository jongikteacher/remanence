const canvas = document.getElementById('simCanvas');
const ctx = canvas.getContext('2d');

const tempSlider = document.getElementById('temp-slider');
const tempValueDisplay = document.getElementById('temp-value');
const magneticFieldSlider = document.getElementById('magnetic-field-slider');
const compassArrow = document.getElementById('compass-arrow');
const btnReset = document.getElementById('btn-reset');
const btnCoolDown = document.getElementById('btn-cool-down');
const curieWarning = document.getElementById('curie-warning');
const solidifiedWarning = document.getElementById('solidified-warning');

// Simulation Constants
const CURIE_TEMP = 580;
const SOLID_TEMP = 100;
const MAX_TEMP = 1200;
const NUM_PARTICLES = 150;

let currentTemp = parseInt(tempSlider.value);
// CSS compass points UP at 0 degrees. Canvas 0 angle is RIGHT. 
// So we subtract 90 degrees to align them.
let externalFieldAngle = (parseInt(magneticFieldSlider.value) - 90) * (Math.PI / 180);
let autoCooling = false;
let particles = [];

// Resize canvas to fit container
function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
}
window.addEventListener('resize', resizeCanvas);

// Color interpolation for background (Magma -> Rock)
function getBackgroundColor(temp) {
    // Magma: rgb(255, 59, 0)
    // Rock: rgb(44, 44, 44)
    let ratio = temp / MAX_TEMP;
    
    let r = Math.round(44 + (255 - 44) * ratio);
    let g = Math.round(44 + (59 - 44) * ratio);
    let b = Math.round(44 + (0 - 44) * ratio);
    
    return `rgb(${r}, ${g}, ${b})`;
}

class Particle {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.baseX = this.x;
        this.baseY = this.y;
        this.angle = Math.random() * Math.PI * 2; // Random initial magnetic moment
        this.size = Math.random() * 4 + 6; // 6 to 10
    }

    update() {
        if (currentTemp <= SOLID_TEMP) {
            // Completely solid, no movement, angle locked
            return;
        }

        // 1. Position Jitter (Brownian motion based on heat)
        const jitterAmount = (currentTemp / MAX_TEMP) * 5;
        this.x = this.baseX + (Math.random() - 0.5) * jitterAmount;
        this.y = this.baseY + (Math.random() - 0.5) * jitterAmount;

        // Keep inside bounds
        this.x = Math.max(this.size, Math.min(canvas.width - this.size, this.x));
        this.y = Math.max(this.size, Math.min(canvas.height - this.size, this.y));
        
        // Slightly move base position slowly if very hot
        if (currentTemp > CURIE_TEMP) {
            this.baseX += (Math.random() - 0.5) * 1;
            this.baseY += (Math.random() - 0.5) * 1;
        }

        // 2. Magnetic Moment Angle update
        if (currentTemp > CURIE_TEMP) {
            // Thermal energy dominates: complete random alignment
            this.angle += (Math.random() - 0.5) * Math.PI; 
        } else {
            // Below Curie Temp: External field starts to dominate
            // Alignment strength increases as temp approaches SOLID_TEMP
            let alignmentFactor = 1 - ((currentTemp - SOLID_TEMP) / (CURIE_TEMP - SOLID_TEMP));
            alignmentFactor = Math.max(0, Math.min(1, alignmentFactor)); // 0 to 1
            
            // Calculate shortest path to external field angle
            let diff = externalFieldAngle - this.angle;
            // Normalize diff to -PI to PI
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            
            // Move angle towards external field
            let moveAmount = diff * alignmentFactor * 0.1; 
            
            // Add some thermal noise that decreases with temperature
            let noise = (Math.random() - 0.5) * (1 - alignmentFactor) * 0.5;
            
            this.angle += moveAmount + noise;
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // Draw mineral body
        ctx.beginPath();
        ctx.arc(0, 0, this.size, 0, Math.PI * 2);
        // Crystal color based on temp
        let light = Math.max(20, Math.min(80, (currentTemp/MAX_TEMP) * 100));
        ctx.fillStyle = `hsl(0, 0%, ${light}%)`;
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Draw magnetic moment arrow
        ctx.rotate(this.angle);
        ctx.beginPath();
        // Arrow shaft
        ctx.moveTo(-this.size + 2, 0);
        ctx.lineTo(this.size - 2, 0);
        // Arrow head
        ctx.lineTo(this.size - 5, -3);
        ctx.moveTo(this.size - 2, 0);
        ctx.lineTo(this.size - 5, 3);
        
        // Color arrow differently if aligned (below curie)
        if (currentTemp <= CURIE_TEMP) {
            ctx.strokeStyle = '#00ffcc'; // Aligned color
        } else {
            ctx.strokeStyle = '#fff'; // Random color
        }
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.restore();
    }
}

function initParticles() {
    particles = [];
    for (let i = 0; i < NUM_PARTICLES; i++) {
        particles.push(new Particle());
    }
}

function drawGrid() {
    // Draw external magnetic field lines faintly in the background
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; // Made slightly more visible
    ctx.lineWidth = 2;
    const spacing = 40;
    
    // Rotate context to field direction
    ctx.translate(canvas.width/2, canvas.height/2);
    ctx.rotate(externalFieldAngle);
    
    // Draw parallel lines (parallel to the X-axis after rotation)
    const maxDist = Math.max(canvas.width, canvas.height) * 1.5;
    for (let i = -maxDist; i <= maxDist; i += spacing) {
        ctx.beginPath();
        // Add arrows or just simple dashed lines
        ctx.setLineDash([10, 15]);
        ctx.moveTo(-maxDist, i);
        ctx.lineTo(maxDist, i);
        ctx.stroke();
    }
    ctx.restore();
}

function updateUI() {
    tempValueDisplay.innerText = Math.round(currentTemp);
    tempSlider.value = currentTemp;
    
    if (currentTemp <= CURIE_TEMP && currentTemp > SOLID_TEMP) {
        curieWarning.classList.remove('hidden');
        solidifiedWarning.classList.add('hidden');
    } else if (currentTemp <= SOLID_TEMP) {
        curieWarning.classList.add('hidden');
        solidifiedWarning.classList.remove('hidden');
        btnCoolDown.disabled = true;
    } else {
        curieWarning.classList.add('hidden');
        solidifiedWarning.classList.add('hidden');
        btnCoolDown.disabled = false;
    }
}

function animate() {
    canvas.style.backgroundColor = getBackgroundColor(currentTemp);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawGrid();

    particles.forEach(p => {
        p.update();
        p.draw();
    });

    updateUI();
    requestAnimationFrame(animate);
}

// Event Listeners
tempSlider.addEventListener('input', (e) => {
    currentTemp = parseInt(e.target.value);
    autoCooling = false; // Stop auto cooling if manual interaction
});

magneticFieldSlider.addEventListener('input', (e) => {
    let degrees = parseInt(e.target.value);
    externalFieldAngle = (degrees - 90) * (Math.PI / 180);
    compassArrow.style.transform = `rotate(${degrees}deg)`;
});

btnReset.addEventListener('click', () => {
    autoCooling = false;
    currentTemp = MAX_TEMP;
    tempSlider.value = MAX_TEMP;
    initParticles();
    btnCoolDown.disabled = false;
});

btnCoolDown.addEventListener('click', () => {
    if (!autoCooling && currentTemp > 0) {
        autoCooling = true;
        btnCoolDown.disabled = true;
        coolDownStep();
    }
});

function coolDownStep() {
    if (autoCooling && currentTemp > 0) {
        currentTemp -= 2; // Cooling speed
        if (currentTemp < 0) currentTemp = 0;
        
        // If we just hit Solid temp, lock angles exactly to external field for clear visual
        if(currentTemp === SOLID_TEMP) {
             particles.forEach(p => {
                 p.angle = externalFieldAngle;
             });
        }

        tempSlider.value = currentTemp;
        
        if (currentTemp > 0) {
            requestAnimationFrame(coolDownStep);
        } else {
            autoCooling = false;
        }
    }
}

// Initialization
resizeCanvas();
initParticles();
animate();
