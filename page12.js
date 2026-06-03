// === 1. ЗМІННІ ТА КОНСТАНТИ ===
const inputImage = document.getElementById('inputImage');
const image = document.getElementById('image');
const cropButton = document.getElementById('cropButton');
const downloadButton = document.getElementById('downloadButton');
const setAspectRatioButton = document.getElementById('setAspectRatioButton');
const flipButton = document.getElementById('flipButton'); 
// НОВА КНОПКА
const autoCropDoubleButton = document.getElementById('autoCropDoubleButton'); 
const cropContainer = document.querySelector('.crop-container');

const TARGET_WIDTH = 1270;
const TARGET_HEIGHT = 714;
const DOUBLE_WIDTH = TARGET_WIDTH * 2; // 2540
const DOUBLE_HEIGHT = TARGET_HEIGHT * 2; // 1428
const containerSize = 500;

let cropper;
let currentBlobUrl = null;
let isFlipped = false;

// === 2. ФУНКЦІЇ CROPPING ===

function initializeCropper() {
    if (cropper) {
        cropper.destroy();
    }
    
    isFlipped = false; 
    cropContainer.style.width = `${containerSize}px`;
    cropContainer.style.height = `${containerSize}px`;
    
    cropper = new Cropper(image, {
        aspectRatio: NaN,
        viewMode: 1,
        autoCropArea: 1.0, 
        movable: false,
        cropBoxMovable: true,
        cropBoxResizable: true, 
        zoomable: false,
        ready() {
            document.querySelectorAll('.cropper-point').forEach(el => {
                el.style.width = '16px';
                el.style.height = '16px';
                el.style.backgroundColor = 'rgba(0, 123, 255, 0.8)';
            });
            downloadButton.style.display = 'none';
        }
    });
}

// === ОНОВЛЕНА ФУНКЦІЯ ВИСТАВЛЕННЯ РАМКИ ===
// === ОНОВЛЕНА ФУНКЦІЯ ДЛЯ СУВОРОГО РОЗМІРУ РАМКИ ===
// === УНІВЕРСАЛЬНА ФУНКЦІЯ ДЛЯ ВСТАНОВЛЕННЯ РАМКИ ===
// Вона бере ширину та висоту, які ми хочемо отримати
function setStrictCropData(width, height) {
    if (!cropper) return;

    // Встановлюємо пропорцію
    cropper.setAspectRatio(width / height);

    const imgData = cropper.getImageData();

    // Визначаємо розмір рамки: або цільовий, або максимально можливий (якщо фото менше)
    let finalW = width;
    let finalH = height;

    if (width > imgData.naturalWidth || height > imgData.naturalHeight) {
        const ratio = width / height;
        if (imgData.naturalHeight * ratio > imgData.naturalWidth) {
            finalW = imgData.naturalWidth;
            finalH = imgData.naturalWidth / ratio;
        } else {
            finalH = imgData.naturalHeight;
            finalW = imgData.naturalHeight * ratio;
        }
    }

    // Центруємо рамку
    cropper.setData({
        width: Math.round(finalW),
        height: Math.round(finalH),
        x: Math.round((imgData.naturalWidth - finalW) / 2),
        y: Math.round((imgData.naturalHeight - finalH) / 2)
    });
}

// === ОБРОБНИКИ ПОДІЙ ===

// 1. Кнопка "Виставити 1270x714" (ваша стара кнопка)
setAspectRatioButton.addEventListener('click', () => {
    if (!cropper) return;
    setStrictCropData(TARGET_WIDTH, TARGET_HEIGHT);
});

// 2. Нова кнопка "Авто-обрізка 2540x1428"
if (autoCropDoubleButton) {
    autoCropDoubleButton.addEventListener('click', () => {
        if (!cropper) return;
        
        // Виставляємо рамку під 2540x1428
        setStrictCropData(DOUBLE_WIDTH, DOUBLE_HEIGHT);

        // Виконуємо автоматичне збереження через невелику затримку
        setTimeout(() => {
            performCrop(DOUBLE_WIDTH, DOUBLE_HEIGHT);
        }, 150);
    });
}

// === ОНОВЛЕНИЙ ОБРОБНИК КНОПКИ ===
if (autoCropDoubleButton) {
    autoCropDoubleButton.addEventListener('click', () => {
        if (!cropper) return;

        // Встановлюємо рамку суворо під 2540x1428 (або макс. по фото)
        setStrictCropData(DOUBLE_WIDTH, DOUBLE_HEIGHT);

        // Даємо 100мс на оновлення UI та виконуємо рендер
        setTimeout(() => {
            performCrop(DOUBLE_WIDTH, DOUBLE_HEIGHT);
        }, 100);
    });
}

// Функція для виконання кропу та створення Blob
function performCrop(width, height) {
    if (!cropper) return;

    const canvas = cropper.getCroppedCanvas({
        width: width,
        height: height,
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
    });

    canvas.toBlob((blob) => {
        if (currentBlobUrl) {
            URL.revokeObjectURL(currentBlobUrl);
        }

        currentBlobUrl = URL.createObjectURL(blob);
        downloadButton.style.display = 'block';
        downloadButton.textContent = `Зберегти результат (${width} x ${height} px)`;
        
        downloadButton.onclick = () => {
            const a = document.createElement('a');
            a.href = currentBlobUrl;
            a.download = `crop_${width}x${height}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        };
    }, 'image/png');
}

// === 3. ОБРОБНИКИ ПОДІЙ ===

inputImage.addEventListener('change', (event) => {
    const files = event.target.files;
    if (files && files.length > 0) {
        const reader = new FileReader();
        reader.onload = (e) => {
            image.src = e.target.result;
            if (cropper) cropper.destroy();
            image.onload = () => {
                initializeCropper(); 
            };
        };
        reader.readAsDataURL(files[0]);
    }
    inputImage.value = '';
});





if (flipButton) {
    flipButton.addEventListener('click', () => {
        if (!cropper) return;
        isFlipped = !isFlipped;
        cropper.scaleX(isFlipped ? -1 : 1);
    });
}

cropButton.addEventListener('click', () => {
    if (!cropper) return;
    const cropData = cropper.getData(true); 
    performCrop(Math.round(cropData.width), Math.round(cropData.height));
});

