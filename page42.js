let canvas = document.getElementById('imageCanvas');
let ctx = canvas.getContext('2d');
let imageLoader = document.getElementById('imageLoader');
let textColor = document.getElementById('textColor');
let fontSelect = document.getElementById('fontSelect');
let downloadButton = document.getElementById('downloadImage');
let sizeControl = document.getElementById('sizeControl');

let currentImage = null;
let textEntries = [];
let fontSize = 10;
let selectedTextIndices = new Set();
let inputField = null;

ctx.imageSmoothingEnabled = false;

sizeControl.addEventListener('input', function () {
    let newSize = parseInt(sizeControl.value);
    selectedTextIndices.forEach(index => {
        textEntries[index].size = newSize;
    });
    redrawCanvas();
});


imageLoader.addEventListener('change', function (e) {
    console.log("Файл вибрано");
    const reader = new FileReader();
    reader.onload = function (event) {
        const img = new Image();
        img.onload = function () {
            console.log("Зображення завантажене");

            const maxWidth = 600;
            const maxHeight = 400;
            let scale = Math.min(maxWidth / img.width, maxHeight / img.height);
            let width = img.width * scale;
            let height = img.height * scale;

            canvas.width = width;
            canvas.height = height;

            currentImage = {
                img: img,
                width: width,
                height: height,
                offsetX: 0,
                offsetY: 0
            };

            redrawCanvas();
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(e.target.files[0]);
});


canvas.addEventListener('click', function (e) {
    let rect = canvas.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;

    let deleteIndex = textEntries.findIndex(entry => isMouseOverDelete(entry, x, y));
    if (deleteIndex !== -1) {
        textEntries.splice(deleteIndex, 1); 
        selectedTextIndices.delete(deleteIndex);
        redrawCanvas();
        return; 
    }

    let clickedIndex = textEntries.findIndex(entry => isMouseOverText(entry, x, y));
    if (clickedIndex !== -1) {
        if (selectedTextIndices.has(clickedIndex)) {
            selectedTextIndices.delete(clickedIndex);
        } else {
            selectedTextIndices.add(clickedIndex);
        }
        sizeControl.value = textEntries[clickedIndex].size;
        fontSelect.value = textEntries[clickedIndex].font || 'Arial';
        redrawCanvas();
    } else {
        selectedTextIndices.clear(); 
        if (inputField) return;
        inputField = document.createElement('input');
        inputField.type = 'text';
        inputField.style.position = 'absolute';
        inputField.style.left = `${e.clientX}px`;
        inputField.style.top = `${e.clientY - fontSize / 1}px`;
        inputField.style.font = '20px Arial';
        inputField.style.color = 'black';
        inputField.style.background = 'transparent';
        inputField.style.border = 'none';
        inputField.style.outline = 'none';
        inputField.style.zIndex = '1000';
        document.body.appendChild(inputField);
        inputField.focus();

        inputField.addEventListener('blur', function () {
            if (inputField.value) {
                textEntries.push({ 
                    text: inputField.value, 
                    x, y, 
                    color: textColor.value, 
                    size: 20,
                    font: fontSelect.value
                });
                redrawCanvas();
            }
            document.body.removeChild(inputField);
            inputField = null;
        });
    }
});

canvas.addEventListener('dblclick', function (e) {
    let rect = canvas.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;

    let clickedIndex = textEntries.findIndex(entry => isMouseOverText(entry, x, y));
    if (clickedIndex !== -1) {
        startInlineEdit(clickedIndex);
    }
});

function startInlineEdit(index) {
    if (inputField) return;
    
    let entry = textEntries[index];
    let rect = canvas.getBoundingClientRect();
    
    // Створюємо інпут прямо на місці тексту
    inputField = document.createElement('input');
    inputField.type = 'text';
    inputField.value = entry.text;
    inputField.className = 'inline-edit';
    inputField.style.position = 'absolute';
    inputField.style.left = `${rect.left + entry.x}px`;
    inputField.style.top = `${rect.top + entry.y - entry.size}px`;
    inputField.style.font = `${entry.size}px ${entry.font || 'Arial'}`;
    inputField.style.color = entry.color;
    inputField.style.width = `${Math.max(ctx.measureText(entry.text).width + 20, 100)}px`;
    
    document.body.appendChild(inputField);
    inputField.focus();
    inputField.select();

    inputField.addEventListener('blur', function () {
        if (inputField.value.trim()) {
            textEntries[index].text = inputField.value.trim();
        } else {
            textEntries.splice(index, 1);
            selectedTextIndices.delete(index);
        }
        redrawCanvas();
        document.body.removeChild(inputField);
        inputField = null;
    });

    inputField.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            inputField.blur();
        }
    });
}


canvas.addEventListener('mousedown', function (e) {
    let rect = canvas.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;
    
    selectedTextIndex = textEntries.findIndex(entry => isMouseOverText(entry, x, y));
    if (selectedTextIndex !== -1) {
        isDragging = true;
        offsetX = x - textEntries[selectedTextIndex].x;
        offsetY = y - textEntries[selectedTextIndex].y;
    }
});

let hoveredTextIndex = -1; 
let selectedTextIndex = -1;
let isDragging = false;
let offsetX = 0;
let offsetY = 0;

canvas.addEventListener('mousemove', function (e) {
    let rect = canvas.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;
    hoveredTextIndex = textEntries.findIndex(entry => isMouseOverText(entry, x, y));

    if (!isDragging) {
        let hoverIndex = textEntries.findIndex(entry => isMouseOverText(entry, x, y));
        if (hoverIndex !== -1) {
            selectedTextIndex = hoverIndex; 
        } else {
            selectedTextIndex = -1;
        }
    }

    if (isDragging && selectedTextIndex !== -1) {
        textEntries[selectedTextIndex].x = x - offsetX;
        textEntries[selectedTextIndex].y = y - offsetY;
    }
    redrawCanvas();
});

canvas.addEventListener('mouseup', function () {
    isDragging = false;
});

function isMouseOverText(entry, x, y) {
    ctx.font = `${entry.size}px ${entry.font || 'Arial'}`;
    let textWidth = ctx.measureText(entry.text).width;
    return x >= entry.x - 5 && x <= entry.x + textWidth + 10 && y >= entry.y - entry.size && y <= entry.y + 5;
}

function redrawCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (currentImage) {
        ctx.drawImage(currentImage.img, currentImage.offsetX, currentImage.offsetY, currentImage.width, currentImage.height);
    }

    textEntries.forEach((entry, index) => {
        ctx.font = `${entry.size}px ${entry.font || 'Arial'}`;
        ctx.fillStyle = entry.color;
        ctx.fillText(entry.text, entry.x, entry.y);

        if (hoveredTextIndex === index) {
            ctx.strokeStyle = 'red';
            ctx.lineWidth = 2;
            ctx.strokeRect(entry.x - 5, entry.y - entry.size, ctx.measureText(entry.text).width + 10, entry.size + 10);

            let textWidth = ctx.measureText(entry.text).width;
            let deleteX = entry.x + textWidth + 2; 
            let deleteY = entry.y - entry.size;

            ctx.strokeStyle = 'red';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(deleteX, deleteY);
            ctx.lineTo(deleteX + 10, deleteY + 10);
            ctx.moveTo(deleteX + 10, deleteY);
            ctx.lineTo(deleteX, deleteY + 10);
            ctx.stroke();
        }

        if (selectedTextIndices.has(index)) {
            ctx.strokeStyle = 'green';
            ctx.lineWidth = 2;
            ctx.strokeRect(entry.x - 5, entry.y - entry.size, ctx.measureText(entry.text).width + 10, entry.size + 10);
        }
    });
}

function isMouseOverDelete(entry, x, y) {
    ctx.font = `${entry.size}px ${entry.font || 'Arial'}`;
    let textWidth = ctx.measureText(entry.text).width;
    let deleteX = entry.x + textWidth + 2; 
    let deleteY = entry.y - entry.size;

    return x >= deleteX && x <= deleteX + 10 && y >= deleteY && y <= deleteY + 10;
}

downloadButton.addEventListener('click', function () {
    let link = document.createElement('a');
    link.download = 'edited-image.png';

    let savedCanvas = document.createElement('canvas');
    let savedCtx = savedCanvas.getContext('2d');
    savedCanvas.width = canvas.width;
    savedCanvas.height = canvas.height;

    if (currentImage) {
        savedCtx.drawImage(currentImage.img, currentImage.offsetX, currentImage.offsetY, currentImage.width, currentImage.height);
    }

    textEntries.forEach(entry => {
        savedCtx.font = `${entry.size}px ${entry.font || 'Arial'}`;
        savedCtx.fillStyle = entry.color;
        savedCtx.fillText(entry.text, entry.x, entry.y);
    });

    link.href = savedCanvas.toDataURL('image/png');
    link.click();
});

textColor.addEventListener('input', function () {
    let selectedColor = textColor.value; 
    selectedTextIndices.forEach(index => {
        textEntries[index].color = selectedColor; 
    });
    redrawCanvas(); 
});

fontSelect.addEventListener('change', function () {
    let selectedFont = fontSelect.value;
    selectedTextIndices.forEach(index => {
        textEntries[index].font = selectedFont;
    });
    redrawCanvas();
});

function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height); 
    if (currentImage) {  
        ctx.drawImage(currentImage.img, currentImage.offsetX, currentImage.offsetY, currentImage.width, currentImage.height);
    }
    textEntries = []; 
    selectedTextIndices.clear();
    selectedTextIndex = -1;
    redrawCanvas();
}

function downloadImage() {
    downloadButton.click();
}