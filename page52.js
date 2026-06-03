const canvas = document.getElementById('editorCanvas');
const ctx = canvas.getContext('2d');
const bgInput = document.getElementById('bgInput');
const logoInput = document.getElementById('logoInput');
const logoLabel = document.getElementById('logoLabel');
const controls = document.getElementById('controls');
const hint = document.getElementById('hintText');

// Елементи для відображення цифр (додані в HTML)
const scaleValueDisplay = document.getElementById('scaleValue');
const opacityValueDisplay = document.getElementById('opacityValue');
const sliders = document.querySelectorAll('input[type="range"]');

sliders.forEach(slider => {
    slider.addEventListener('input', function() {
        // Рахуємо відсоток заповнення
        const value = (this.value - this.min) / (this.max - this.min) * 100;
        
        // Змінюємо фон: оливковий до повзунка, світлий після нього
        this.style.background = `linear-gradient(to right, #03abda 0%, #03abda ${value}%, #e9f0e4 ${value}%, #e9f0e4 100%)`;
    });
    
    // Викликаємо один раз при завантаженні, щоб встановити початковий колір
    slider.dispatchEvent(new Event('input'));
});
let bgImg = null;
let logos = [];
let selectedLogoIndex = null;
let isDragging = false;
let offsetX, offsetY;

// Функція для синхронізації тексту над повзунками
function updateLabels() {
    const scaleInput = document.getElementById('logoScale');
    const opacityInput = document.getElementById('logoOpacity');
    
    if (scaleValueDisplay) {
        // Перетворюємо 0.15 у "15%"
        scaleValueDisplay.innerText = Math.round(scaleInput.value * 100) + "%";
    }
    if (opacityValueDisplay) {
        // Залишаємо 0.80 як є
        opacityValueDisplay.innerText = parseFloat(opacityInput.value).toFixed(2);
    }
}

// 1. Завантаження фону
bgInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        bgImg = new Image();
        bgImg.onload = () => {
            canvas.width = bgImg.width;
            canvas.height = bgImg.height;
            hint.style.display = 'none';
            logoInput.disabled = false;
            logoLabel.style.opacity = "1";
            logoLabel.style.pointerEvents = "auto";
            logoLabel.style.cursor = "pointer";
            render();
        };
        bgImg.src = event.target.result;
    };
    reader.readAsDataURL(file);
});

// 2. Додавання логотипа
logoInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file || !bgImg) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
            const initialScale = (canvas.width * 0.15) / img.width;
            const newLogo = {
                img: img,
                x: 50, y: 50,
                w: img.width,
                h: img.height,
                scale: initialScale,
                opacity: 1
            };
            logos.push(newLogo);
            selectedLogoIndex = logos.length - 1;
            updateControls();
            render();
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
});

// 3. Функція оновлення панелі керування
function updateControls() {
    if (selectedLogoIndex !== null) {
        const logo = logos[selectedLogoIndex];
        document.getElementById('logoScale').value = logo.scale;
        document.getElementById('logoOpacity').value = logo.opacity;
        
        updateLabels(); // Оновлюємо текст при зміні вибраного лого
        
        controls.style.opacity = "1";
        controls.style.pointerEvents = "auto";
    } else {
        controls.style.opacity = "0.5";
        controls.style.pointerEvents = "none";
    }
}

// 4. Малювання
function render() {
    if (!bgImg) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bgImg, 0, 0);

    logos.forEach((logo, index) => {
        ctx.save();
        ctx.globalAlpha = logo.opacity;
        if (index === selectedLogoIndex) {
            ctx.strokeStyle = '#5bc0de';
            ctx.lineWidth = 3;
            ctx.strokeRect(logo.x - 2, logo.y - 2, (logo.w * logo.scale) + 4, (logo.h * logo.scale) + 4);
        }
        ctx.drawImage(logo.img, logo.x, logo.y, logo.w * logo.scale, logo.h * logo.scale);
        ctx.restore();
    });
}

// 5. Взаємодія мишкою
canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;

    let found = false;
    for (let i = logos.length - 1; i >= 0; i--) {
        const l = logos[i];
        if (mouseX >= l.x && mouseX <= l.x + l.w * l.scale &&
            mouseY >= l.y && mouseY <= l.y + l.h * l.scale) {
            selectedLogoIndex = i;
            isDragging = true;
            offsetX = mouseX - l.x;
            offsetY = mouseY - l.y;
            found = true;
            break;
        }
    }
    if (!found) selectedLogoIndex = null;
    updateControls();
    render();
});

window.addEventListener('mousemove', (e) => {
    if (isDragging && selectedLogoIndex !== null) {
        const rect = canvas.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
        const mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
        logos[selectedLogoIndex].x = mouseX - offsetX;
        logos[selectedLogoIndex].y = mouseY - offsetY;
        render();
    }
});

window.addEventListener('mouseup', () => isDragging = false);

// 6. Повзунки з оновленням цифр у реальному часі
document.getElementById('logoScale').oninput = (e) => {
    if (selectedLogoIndex !== null) {
        logos[selectedLogoIndex].scale = parseFloat(e.target.value);
        updateLabels(); // Оновлюємо текст "на льоту"
        render();
    }
};
document.getElementById('logoOpacity').oninput = (e) => {
    if (selectedLogoIndex !== null) {
        logos[selectedLogoIndex].opacity = parseFloat(e.target.value);
        updateLabels(); // Оновлюємо текст "на льоту"
        render();
    }
};

// 7. Видалення
function deleteSelectedLogo() {
    if (selectedLogoIndex !== null) {
        logos.splice(selectedLogoIndex, 1);
        selectedLogoIndex = null;
        updateControls();
        render();
    }
}

// 8. Збереження
document.getElementById('downloadBtn').onclick = () => {
    selectedLogoIndex = null;
    render();
    setTimeout(() => {
        const link = document.createElement('a');
        link.download = 'edited_photo.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    }, 100);
};