const fileInput = document.getElementById('fileInput');
const uploadButton = document.getElementById('uploadButton');
const selectedImage = document.getElementById('selectedImage');
const grayscaleButton = document.getElementById('grayscaleButton');
const saturateButton = document.getElementById('saturateButton');
const grainButton = document.getElementById('grainButton');
const pixelateButton = document.getElementById('pixelateButton');
const darkenButton = document.getElementById('darkenButton');
const brightenButton = document.getElementById('brightenButton');
const clearEffectButton = document.getElementById('clearEffectButton');
const downloadButton = document.getElementById('downloadButton');
const effectsGrid = document.getElementById('effectsGrid');
const pixelSliderContainer = document.getElementById('pixelSliderContainer');
const pixelSlider = document.getElementById('pixelSlider');
const pixelSliderLabel = document.getElementById('pixelSliderLabel');

let originalCanvas, originalCtx;
let originalImage = new Image(); 
const MAX_WIDTH = 500; 
const MAX_HEIGHT = 400; 
let currentPixelSize = 8;

pixelSlider.addEventListener('input', () => {
    currentPixelSize = parseInt(pixelSlider.value);
    
    if (currentFilters.pixelate) {
        updateFilters();
    }
});

selectedImage.addEventListener('mousedown', (event) => {
    event.preventDefault(); 
    selectedImage.style.width = selectedImage.offsetWidth + 'px'; 
    selectedImage.style.height = selectedImage.offsetHeight + 'px';
    selectedImage.src = originalImage.src; 
});

selectedImage.addEventListener('mouseup', () => {
    selectedImage.src = originalCanvas.toDataURL(); 
});

selectedImage.addEventListener('mouseleave', () => {
    selectedImage.src = originalCanvas.toDataURL(); 
});

uploadButton.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function (e) {
            originalImage.src = e.target.result;

            originalImage.onload = function () {
                const MAX_WIDTH = 600; 
                const MAX_HEIGHT = 400;

                let width = originalImage.width;
                let height = originalImage.height;

                // Масштабуємо тільки якщо зображення більше за максимальні розміри
                if (width > MAX_WIDTH || height > MAX_HEIGHT) {
                    const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
                    width = width * ratio;
                    height = height * ratio;
                }

                originalCanvas = document.createElement('canvas');
                originalCtx = originalCanvas.getContext('2d');

                originalCanvas.width = width;
                originalCanvas.height = height;

                originalCtx.drawImage(originalImage, 0, 0, width, height);

                selectedImage.src = originalCanvas.toDataURL();
                selectedImage.style.display = 'block';

                effectsGrid.style.display = 'block';
                imageText.style.display = 'block'; 
                sliderContainer.style.display = 'block';
                pixelSliderContainer.style.display = 'block';
                // Додаємо показ нашої кнопки пікселізації:
                const pixelWrapper = document.getElementById('pixelWrapper');
                if (pixelWrapper) {
                    pixelWrapper.style.display = 'inline-flex';
                }
                document.getElementById('pixelSliderContainer').style.display = 'block';
            };
        };
        reader.readAsDataURL(file);
    }
});

grayscaleButton.addEventListener('click', () => {
    currentFilters.grayscale = 100; 
    currentFilters.saturate = 100; 
    currentFilters.brightness = 100;
    currentFilters.grain = false;
    currentFilters.pixelate = false;
    updateFilters(); 
});

saturateButton.addEventListener('click', () => {
    currentFilters.saturate = 200; 
    currentFilters.grayscale = 0; 
    currentFilters.brightness = 100;
    currentFilters.grain = false;
    currentFilters.pixelate = false;
    updateFilters(); 
});

grainButton.addEventListener('click', () => {
    currentFilters.grain = true;
    currentFilters.pixelate = false;
    updateFilters();
});

pixelateButton.addEventListener('click', () => {
    currentFilters.pixelate = true;
    currentFilters.grain = false;
    // Показуємо повзунок прямо під кнопкою
    updateFilters();
});
darkenButton.addEventListener('click', () => {
    currentFilters.brightness = 70;
    currentFilters.grain = false;
    currentFilters.pixelate = false;
    updateFilters();
});

brightenButton.addEventListener('click', () => {
    currentFilters.brightness = 130;
    currentFilters.grain = false;
    currentFilters.pixelate = false;
    updateFilters();
});

clearEffectButton.addEventListener('click', () => {
    currentFilters = {
        blur: 0,
        contrast: 0,
        grayscale: 0,
        saturate: 100,
        brightness: 100,
        grain: false,
        pixelate: false
    };

    effectSlider.value = 0;
    pixelSlider.value = 8;
    currentPixelSize = 8;


    // 3. Перемальовуємо чисте зображення
    const ctx = originalCanvas.getContext('2d');
    ctx.clearRect(0, 0, originalCanvas.width, originalCanvas.height); 
    ctx.filter = 'none'; 
    ctx.drawImage(originalImage, 0, 0, originalCanvas.width, originalCanvas.height); 
    selectedImage.src = originalCanvas.toDataURL();
});

downloadButton.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = originalCanvas.toDataURL(); 
    link.download = 'оброблене-зображення.png';
    link.click();
});

document.getElementById('uploadButton').addEventListener('click', function() {
    this.classList.add('moved');
});

const sliderContainer = document.getElementById('sliderContainer');
const effectSlider = document.getElementById('effectSlider'); 

effectSlider.addEventListener('input', () => {
    const effectValue = parseInt(effectSlider.value, 10);

    if (effectValue < 0) {
        currentFilters.blur = Math.abs(effectValue); 
        currentFilters.contrast = 0; 
    } else {
        currentFilters.blur = 0; 
        currentFilters.contrast = effectValue; 
    }

    updateFilters(); 
});

let currentFilters = {
    blur: 0, 
    contrast: 0, 
    grayscale: 0, 
    saturate: 100,
    brightness: 100,
    grain: false,
    pixelate: false
};

function addGrainEffect(ctx, width, height) {
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * 50;
        data[i] = Math.min(255, Math.max(0, data[i] + noise));     // Red
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise)); // Green
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise)); // Blue
    }

    ctx.putImageData(imageData, 0, 0);
}

function addPixelateEffect(ctx, width, height) {
    const pixelSize = currentPixelSize;
    
    ctx.imageSmoothingEnabled = false;
    
    // Створюємо тимчасовий canvas для пікселізації
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    
    const smallWidth = Math.ceil(width / pixelSize);
    const smallHeight = Math.ceil(height / pixelSize);
    
    tempCanvas.width = smallWidth;
    tempCanvas.height = smallHeight;
    
    tempCtx.imageSmoothingEnabled = false;
    tempCtx.drawImage(originalCanvas, 0, 0, width, height, 0, 0, smallWidth, smallHeight);
    
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(tempCanvas, 0, 0, smallWidth, smallHeight, 0, 0, width, height);
}

function updateFilters() {
    const ctx = originalCanvas.getContext('2d');
    
    ctx.clearRect(0, 0, originalCanvas.width, originalCanvas.height);
    
    if (currentFilters.pixelate) {
        // Спочатку малюємо оригінальне зображення
        ctx.drawImage(originalImage, 0, 0, originalCanvas.width, originalCanvas.height);
        // Потім застосовуємо пікселізацію
        addPixelateEffect(ctx, originalCanvas.width, originalCanvas.height);
    } else {
        const filters = `
            blur(${currentFilters.blur * 2}px)
            contrast(${100 + currentFilters.contrast * 10}%)
            grayscale(${currentFilters.grayscale}%)
            saturate(${currentFilters.saturate}%)
            brightness(${currentFilters.brightness}%)
        `.trim();

        ctx.filter = filters;
        ctx.drawImage(originalImage, 0, 0, originalCanvas.width, originalCanvas.height);
        
        if (currentFilters.grain) {
            addGrainEffect(ctx, originalCanvas.width, originalCanvas.height);
        }
    }

    selectedImage.src = originalCanvas.toDataURL();
}