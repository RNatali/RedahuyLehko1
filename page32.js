const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const overlayCanvas = document.createElement('canvas');
const overlayCtx = overlayCanvas.getContext('2d');
const canvasContainer = document.querySelector('.canvas-container');
canvasContainer.appendChild(overlayCanvas);

overlayCanvas.style.position = 'absolute';
overlayCanvas.style.top = '0';
overlayCanvas.style.left = '0';
overlayCanvas.style.zIndex = '1';

// Керування елементами
const colorPicker = document.getElementById('colorPicker');
const penSize = document.getElementById('penSize');
const sizeValue = document.getElementById('sizeValue');
const clearCanvasButton = document.getElementById('clearCanvas');
const downloadButton = document.getElementById('download');
const imageLoader = document.getElementById('imageLoader');

penSize.addEventListener('input', () => { 
    sizeValue.textContent = penSize.value; 
});

const modes = {
    SELECT: 'select', DRAW: 'draw', ERASE: 'erase',
    RECT: 'rect', CIRCLE: 'circle', LINE: 'line', TRIANGLE: 'triangle'
};
let currentMode = modes.DRAW;

let shapes = [];
let selectedShape = null;
let isInteracting = false;
let interactionType = null; 
let resizeHandleIndex = null;
let startX, startY;
let loadedImage = null;

// Налаштування масштабування та панування
let zoomScale = 1.0;
const MIN_ZOOM = 1.0; 
const MAX_ZOOM = 8.0;
let panX = 0;
let panY = 0;
let isPanning = false; 
let startPanX = 0;
let startPanY = 0;

let initialBounds = null;
let initialShapeState = null;

let currentErasePoints = [];

// Фіксований внутрішній розмір віртуального простору
canvas.width = 500; 
canvas.height = 350;

document.addEventListener('DOMContentLoaded', updateOverlayPosition);
window.addEventListener('resize', updateOverlayPosition);

function updateOverlayPosition() {
    overlayCanvas.width = canvas.clientWidth;
    overlayCanvas.height = canvas.clientHeight;
    overlayCanvas.style.left = `${canvas.offsetLeft}px`;
    overlayCanvas.style.top = `${canvas.offsetTop}px`;
    drawShapes();
}

function setMode(mode) {
    currentMode = mode;
    document.querySelectorAll('.button-grid button').forEach(b => b.classList.remove('active'));
    
    const modeBtnMap = {
        'select': 'selectMode', 'draw': 'drawMode', 'erase': 'eraseMode',
        'rect': 'addRectangle', 'circle': 'addCircle', 'line': 'addLine', 'triangle': 'addTriangle'
    };
    
    const activeBtn = document.getElementById(modeBtnMap[mode]);
    if (activeBtn) activeBtn.classList.add('active');

    if (mode !== modes.SELECT) {
        selectedShape = null;
        destroyEditPanel();
    }
    drawShapes();
}

document.getElementById('selectMode').addEventListener('click', () => setMode(modes.SELECT));
document.getElementById('drawMode').addEventListener('click', () => setMode(modes.DRAW));
document.getElementById('eraseMode').addEventListener('click', () => setMode(modes.ERASE));
document.getElementById('addRectangle').addEventListener('click', () => setMode(modes.RECT));
document.getElementById('addCircle').addEventListener('click', () => setMode(modes.CIRCLE));
document.getElementById('addLine').addEventListener('click', () => setMode(modes.LINE));
document.getElementById('addTriangle').addEventListener('click', () => setMode(modes.TRIANGLE));

setMode(modes.DRAW);

function getMousePos(e) {
    const rect = overlayCanvas.getBoundingClientRect();
    const canvasX = (e.clientX - rect.left) * (canvas.width / rect.width);
    const canvasY = (e.clientY - rect.top) * (canvas.height / rect.height);
    return {
        x: (canvasX - panX) / zoomScale,
        y: (canvasY - panY) / zoomScale
    };
}
colorPicker.value = '#da0303';
overlayCanvas.addEventListener('wheel', (e) => {
    e.preventDefault(); 
    const rect = overlayCanvas.getBoundingClientRect();
    const mouseCanvasX = (e.clientX - rect.left) * (canvas.width / rect.width);
    const mouseCanvasY = (e.clientY - rect.top) * (canvas.height / rect.height);
    const wheelX = (mouseCanvasX - panX) / zoomScale;
    const wheelY = (mouseCanvasY - panY) / zoomScale;

    const zoomFactor = 1.1;
    let nextScale = zoomScale;
    if (e.deltaY < 0) nextScale = Math.min(MAX_ZOOM, zoomScale * zoomFactor);
    else nextScale = zoomScale / zoomFactor;

    if (nextScale <= MIN_ZOOM) {
        zoomScale = 1.0; panX = 0; panY = 0; 
    } else {
        zoomScale = nextScale;
        panX = mouseCanvasX - wheelX * zoomScale;
        panY = mouseCanvasY - wheelY * zoomScale;
    }
    drawShapes();
}, { passive: false });

overlayCanvas.addEventListener('mousedown', (e) => {
    if (e.button === 1 && zoomScale > 1.0) {
        e.preventDefault();
        isPanning = true;
        startPanX = (e.clientX - overlayCanvas.getBoundingClientRect().left) * (canvas.width / overlayCanvas.clientWidth) - panX;
        startPanY = (e.clientY - overlayCanvas.getBoundingClientRect().top) * (canvas.height / overlayCanvas.clientHeight) - panY;
        overlayCanvas.style.cursor = 'grab';
        return;
    }

    const pos = getMousePos(e);
    isInteracting = true;
    startX = pos.x; startY = pos.y;

    if (currentMode === modes.ERASE) {
        interactionType = 'erasing';
        currentErasePoints = [{ x: pos.x, y: pos.y }];
        applyPointToShapes(pos.x, pos.y, true);
        return;
    }

    if (currentMode === modes.SELECT) {
        if (selectedShape) {
            let bounds = getShapeBounds(selectedShape);
            let handles = getResizeHandles(bounds);
            resizeHandleIndex = handles.findIndex(h => Math.hypot(h.x - pos.x, h.y - pos.y) < (12 / zoomScale));
            
            if (resizeHandleIndex !== -1) { 
                interactionType = 'resize'; 
                initialBounds = { ...bounds };
                initialShapeState = JSON.parse(JSON.stringify(selectedShape));
                return; 
            }
        }

        let found = false;
        for (let i = shapes.length - 1; i >= 0; i--) {
            if (isPointInShape(pos.x, pos.y, shapes[i])) {
                selectedShape = shapes[i]; interactionType = 'move'; found = true; openEditPanel(); break;
            }
        }
        if (!found) { selectedShape = null; destroyEditPanel(); }
        drawShapes();
    } 
    else if (currentMode === modes.DRAW) {
        interactionType = 'drawing';
        shapes.push({ type: 'draw', points: [{ x: pos.x, y: pos.y }], color: colorPicker.value, lineWidth: penSize.value, erasures: [] });
        selectedShape = shapes[shapes.length - 1];
    } 
    else {
        interactionType = 'shape_creation';
        let newShape = { type: currentMode, color: colorPicker.value, lineWidth: penSize.value, erasures: [] };
        if (currentMode === modes.RECT) { newShape.x = pos.x; newShape.y = pos.y; newShape.w = 0; newShape.h = 0; }
        else if (currentMode === modes.CIRCLE) { newShape.startX = pos.x; newShape.startY = pos.y; newShape.x = pos.x; newShape.y = pos.y; newShape.r = 0; }
        else if (currentMode === modes.LINE) { newShape.x1 = pos.x; newShape.y1 = pos.y; newShape.x2 = pos.x; newShape.y2 = pos.y; }
        else if (currentMode === modes.TRIANGLE) { newShape.x1 = pos.x; newShape.y1 = pos.y; newShape.x2 = pos.x; newShape.y2 = pos.y; newShape.x3 = pos.x; newShape.y3 = pos.y; }
        shapes.push(newShape); selectedShape = newShape;
    }
});

overlayCanvas.addEventListener('mousemove', (e) => {
    if (isPanning) {
        const currentMouseX = (e.clientX - overlayCanvas.getBoundingClientRect().left) * (canvas.width / overlayCanvas.clientWidth);
        const currentMouseY = (e.clientY - overlayCanvas.getBoundingClientRect().top) * (canvas.height / overlayCanvas.clientHeight);
        panX = currentMouseX - startPanX; 
        panY = currentMouseY - startPanY;
        drawShapes(); return;
    }

    if (!isInteracting) return;
    const pos = getMousePos(e);
    const dx = pos.x - startX; const dy = pos.y - startY;

    if (interactionType === 'erasing') {
        currentErasePoints.push({ x: pos.x, y: pos.y });
        applyPointToShapes(pos.x, pos.y, false);
    }
    else if (interactionType === 'move' && selectedShape) {
        if (selectedShape.type === 'rect' || selectedShape.type === 'circle') { selectedShape.x += dx; selectedShape.y += dy; }
        else if (selectedShape.type === 'line') { selectedShape.x1 += dx; selectedShape.y1 += dy; selectedShape.x2 += dx; selectedShape.y2 += dy; }
        else if (selectedShape.type === 'triangle') { selectedShape.x1 += dx; selectedShape.y1 += dy; selectedShape.x2 += dx; selectedShape.y2 += dy; selectedShape.x3 += dx; selectedShape.y3 += dy; }
        else if (selectedShape.type === 'draw') { selectedShape.points.forEach(p => { p.x += dx; p.y += dy; }); }
        startX = pos.x; startY = pos.y;
    } 
    else if (interactionType === 'resize' && selectedShape) {
        let newX = initialBounds.x, newY = initialBounds.y;
        let newW = initialBounds.w, newH = initialBounds.h;

        if (resizeHandleIndex === 0) { 
            newX = pos.x; newY = pos.y;
            newW = initialBounds.x + initialBounds.w - pos.x;
            newH = initialBounds.y + initialBounds.h - pos.y;
        } else if (resizeHandleIndex === 1) { 
            newY = pos.y; newW = pos.x - initialBounds.x;
            newH = initialBounds.y + initialBounds.h - pos.y;
        } else if (resizeHandleIndex === 2) { 
            newW = pos.x - initialBounds.x; newH = pos.y - initialBounds.y;
        } else if (resizeHandleIndex === 3) { 
            newX = pos.x; newW = initialBounds.x + initialBounds.w - pos.x;
            newH = pos.y - initialBounds.y;
        }

        let flipX = false; let flipY = false;
        if (newW < 0) { newW = Math.abs(newW); newX -= newW; flipX = true; }
        if (newH < 0) { newH = Math.abs(newH); newY -= newH; flipY = true; }

        if (newW < 5) newW = 5; if (newH < 5) newH = 5;

        let scaleX = newW / initialBounds.w;
        let scaleY = newH / initialBounds.h;

        if (selectedShape.type === 'rect') { selectedShape.x = newX; selectedShape.y = newY; selectedShape.w = newW; selectedShape.h = newH; } 
        else if (selectedShape.type === 'circle') { 
            selectedShape.x = newX + newW / 2; 
            selectedShape.y = newY + newH / 2; 
            selectedShape.r = Math.max(newW, newH) / 2; 
        } 
        else if (selectedShape.type === 'line') {
            if (resizeHandleIndex === 0) { selectedShape.x1 = pos.x; selectedShape.y1 = pos.y; }
            else if (resizeHandleIndex === 1) { selectedShape.x2 = pos.x; selectedShape.y1 = pos.y; }
            else if (resizeHandleIndex === 2) { selectedShape.x2 = pos.x; selectedShape.y2 = pos.y; }
            else if (resizeHandleIndex === 3) { selectedShape.x1 = pos.x; selectedShape.y2 = pos.y; }
        } 
        else if (selectedShape.type === 'triangle') {
            selectedShape.x1 = newX + newW / 2; selectedShape.y1 = newY;
            selectedShape.x2 = newX;           selectedShape.y2 = newY + newH;
            selectedShape.x3 = newX + newW;     selectedShape.y3 = newY + newH;
        }
        else if (selectedShape.type === 'draw') {
            for (let i = 0; i < selectedShape.points.length; i++) {
                let origP = initialShapeState.points[i];
                selectedShape.points[i].x = newX + (origP.x - initialBounds.x) * scaleX;
                selectedShape.points[i].y = newY + (origP.y - initialBounds.y) * scaleY;
            }
        }

        // ОНОВЛЕНА ПРИВ'ЯЗКА ГУМКИ ПРИ РЕСАЙЗІ
        if (initialShapeState.erasures && initialShapeState.erasures.length > 0) {
            let circleRadiusScale = selectedShape.type === 'circle' ? (selectedShape.r / initialShapeState.r) : 1;

            for (let eIdx = 0; eIdx < selectedShape.erasures.length; eIdx++) {
                let origErasure = initialShapeState.erasures[eIdx];
                let currentErasure = selectedShape.erasures[eIdx];
                
                for (let pIdx = 0; pIdx < currentErasure.points.length; pIdx++) {
                    let origPt = origErasure.points[pIdx];
                    
                    if (selectedShape.type === 'circle') {
                        // Для кола множимо відносні координати від центра на коефіцієнт зміни радіуса
                        currentErasure.points[pIdx].x = origPt.x * circleRadiusScale;
                        currentErasure.points[pIdx].y = origPt.y * circleRadiusScale;
                    } else {
                        // Для решти фігур масштабуємо від кута
                        let targetX = origPt.x * scaleX;
                        let targetY = origPt.y * scaleY;
                        if (flipX) targetX = newW - targetX;
                        if (flipY) targetY = newH - targetY;
                        currentErasure.points[pIdx].x = targetX;
                        currentErasure.points[pIdx].y = targetY;
                    }
                }
            }
        }
    } 
    else if (interactionType === 'drawing' && selectedShape) {
        selectedShape.points.push({ x: pos.x, y: pos.y });
    } 
    else if (interactionType === 'shape_creation' && selectedShape) {
        if (selectedShape.type === 'rect') { selectedShape.w = dx; selectedShape.h = dy; }
        else if (selectedShape.type === 'circle') { 
            let r = Math.hypot(dx, dy);
            selectedShape.r = r;
            selectedShape.x = selectedShape.startX;
            selectedShape.y = selectedShape.startY;
        }
        else if (selectedShape.type === 'line') { selectedShape.x2 = pos.x; selectedShape.y2 = pos.y; }
        else if (selectedShape.type === 'triangle') { selectedShape.x2 = pos.x; selectedShape.y2 = pos.y; selectedShape.x3 = startX - dx; selectedShape.y3 = pos.y; }
    }
    drawShapes();
});

overlayCanvas.addEventListener('mouseup', () => {
    if (isPanning) { isPanning = false; overlayCanvas.style.cursor = 'default'; return; }
    isInteracting = false; 
    interactionType = null;
    currentErasePoints = [];
    drawShapes();
});

function applyPointToShapes(x, y, isNewStroke) {
    shapes.forEach(shape => {
        if (isPointInShape(x, y, shape)) {
            let relativeX, relativeY;
            
            if (shape.type === 'circle') {
                // Для КОЛА зберігаємо координати ВІДНОСНО ЙОГО ЦЕНТРА
                relativeX = x - shape.x;
                relativeY = y - shape.y;
            } else {
                // Для інших фігур відносно лівого верхнього кута боксу
                const bounds = getShapeBounds(shape);
                relativeX = x - bounds.x;
                relativeY = y - bounds.y;
            }

            if (isNewStroke || shape._lastEraseSessionId !== currentErasePoints) {
                shape.erasures.push({
                    lineWidth: penSize.value, 
                    points: [{ x: relativeX, y: relativeY }]
                });
                shape._lastEraseSessionId = currentErasePoints;
            } else {
                const currentStroke = shape.erasures[shape.erasures.length - 1];
                if (currentStroke) {
                    currentStroke.points.push({ x: relativeX, y: relativeY });
                }
            }
        } else {
            if (shape._lastEraseSessionId === currentErasePoints) {
                shape._lastEraseSessionId = null;
            }
        }
    });
}

function drawShapes() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (loadedImage) {
        ctx.save(); 
        ctx.translate(panX, panY); 
        ctx.scale(zoomScale, zoomScale); 
        ctx.drawImage(loadedImage, 0, 0, canvas.width, canvas.height); 
        ctx.restore();
    }

    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width; 
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');

    shapes.forEach(shape => {
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.save();
        tempCtx.lineWidth = shape.lineWidth;
        if (shape.type === 'draw') { tempCtx.lineCap = 'round'; tempCtx.lineJoin = 'round'; } 
        else { tempCtx.lineCap = 'square'; tempCtx.lineJoin = 'miter'; tempCtx.miterLimit = 10; }
        
        tempCtx.globalCompositeOperation = 'source-over';
        tempCtx.strokeStyle = shape.color; tempCtx.fillStyle = shape.color;

        tempCtx.beginPath();
        if (shape.type === 'draw') {
            if (shape.points.length < 2) { tempCtx.restore(); return; }
            tempCtx.moveTo(shape.points[0].x, shape.points[0].y);
            for (let i = 1; i < shape.points.length; i++) tempCtx.lineTo(shape.points[i].x, shape.points[i].y);
            tempCtx.stroke();
        } 
        else if (shape.type === 'rect') tempCtx.strokeRect(shape.x, shape.y, shape.w, shape.h);
        else if (shape.type === 'circle') { tempCtx.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2); tempCtx.stroke(); }
        else if (shape.type === 'line') { tempCtx.moveTo(shape.x1, shape.y1); tempCtx.lineTo(shape.x2, shape.y2); tempCtx.stroke(); }
        else if (shape.type === 'triangle') { tempCtx.moveTo(shape.x1, shape.y1); tempCtx.lineTo(shape.x2, shape.y2); tempCtx.lineTo(shape.x3, shape.y3); tempCtx.closePath(); tempCtx.stroke(); }

        if (shape.erasures && shape.erasures.length > 0) {
            tempCtx.globalCompositeOperation = 'destination-out';
            tempCtx.lineCap = 'round'; tempCtx.lineJoin = 'round';
            tempCtx.strokeStyle = 'rgba(0,0,0,1)';
            
            const bounds = getShapeBounds(shape);

            shape.erasures.forEach(erase => {
                tempCtx.lineWidth = erase.lineWidth;
                tempCtx.beginPath();
                if (erase.points.length < 1) return;
                
                if (shape.type === 'circle') {
                    // Малюємо точки гумки кола, додаючи їх до поточного центра
                    tempCtx.moveTo(erase.points[0].x + shape.x, erase.points[0].y + shape.y);
                    for (let i = 1; i < erase.points.length; i++) {
                        tempCtx.lineTo(erase.points[i].x + shape.x, erase.points[i].y + shape.y);
                    }
                } else {
                    // Для решти додаємо до лівого верхнього кута боксу
                    tempCtx.moveTo(erase.points[0].x + bounds.x, erase.points[0].y + bounds.y);
                    for (let i = 1; i < erase.points.length; i++) {
                        tempCtx.lineTo(erase.points[i].x + bounds.x, erase.points[i].y + bounds.y);
                    }
                }
                tempCtx.stroke();
            });
        }
        tempCtx.restore();
        
        overlayCtx.save();
        overlayCtx.scale(overlayCanvas.width / canvas.width, overlayCanvas.height / canvas.height);
        overlayCtx.translate(panX, panY);
        overlayCtx.scale(zoomScale, zoomScale);
        overlayCtx.drawImage(tempCanvas, 0, 0);
        overlayCtx.restore();
    });

    if (currentMode === modes.ERASE && isInteracting && currentErasePoints.length >= 2) {
        overlayCtx.save();
        overlayCtx.scale(overlayCanvas.width / canvas.width, overlayCanvas.height / canvas.height);
        overlayCtx.translate(panX, panY);       
        overlayCtx.scale(zoomScale, zoomScale); 
        overlayCtx.globalCompositeOperation = 'source-over';
        overlayCtx.strokeStyle = 'rgba(3, 171, 218, 0.4)'; 
        overlayCtx.lineWidth = penSize.value;
        overlayCtx.lineCap = 'round'; overlayCtx.lineJoin = 'round';
        overlayCtx.beginPath();
        overlayCtx.moveTo(currentErasePoints[0].x, currentErasePoints[0].y);
        for (let i = 1; i < currentErasePoints.length; i++) {
            overlayCtx.lineTo(currentErasePoints[i].x, currentErasePoints[i].y);
        }
        overlayCtx.stroke();
        overlayCtx.restore();
    }

    if (currentMode === modes.SELECT && selectedShape) {
        overlayCtx.save();
        overlayCtx.scale(overlayCanvas.width / canvas.width, overlayCanvas.height / canvas.height);
        overlayCtx.translate(panX, panY);       
        overlayCtx.scale(zoomScale, zoomScale); 
        overlayCtx.globalCompositeOperation = 'source-over';
        overlayCtx.strokeStyle = '#03abda';
        overlayCtx.lineWidth = 1.5 / zoomScale;
        overlayCtx.setLineDash([5 / zoomScale, 3 / zoomScale]);
        let bounds = getShapeBounds(selectedShape);
        overlayCtx.strokeRect(bounds.x - 4 / zoomScale, bounds.y - 4 / zoomScale, bounds.w + 8 / zoomScale, bounds.h + 8 / zoomScale);
        overlayCtx.setLineDash([]); 

        overlayCtx.fillStyle = '#03abda';
        const handleSize = 8 / zoomScale;
        getResizeHandles(bounds).forEach(h => overlayCtx.fillRect(h.x - handleSize / 2, h.y - handleSize / 2, handleSize, handleSize));
        overlayCtx.restore();
    }
}

function getShapeBounds(shape) {
    if (shape.type === 'rect') return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    if (shape.type === 'circle') return { x: shape.x - shape.r, y: shape.y - shape.r, w: shape.r * 2, h: shape.r * 2 };
    if (shape.type === 'line') return { x: Math.min(shape.x1, shape.x2), y: Math.min(shape.y1, shape.y2), w: Math.abs(shape.x1 - shape.x2) || 5, h: Math.abs(shape.y1 - shape.y2) || 5 };
    if (shape.type === 'triangle') {
        let xs = [shape.x1, shape.x2, shape.x3], ys = [shape.y1, shape.y2, shape.y3];
        return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    }
    if (shape.type === 'draw') {
        let xs = shape.points.map(p => p.x), ys = shape.points.map(p => p.y);
        let minX = Math.min(...xs), minY = Math.min(...ys);
        return { x: minX, y: minY, w: (Math.max(...xs) - minX) || 5, h: (Math.max(...ys) - minY) || 5 };
    }
}

function getResizeHandles(bounds) {
    return [
        { x: bounds.x - 4 / zoomScale, y: bounds.y - 4 / zoomScale },                 
        { x: bounds.x + bounds.w + 4 / zoomScale, y: bounds.y - 4 / zoomScale },       
        { x: bounds.x + bounds.w + 4 / zoomScale, y: bounds.y + bounds.h + 4 / zoomScale }, 
        { x: bounds.x - 4 / zoomScale, y: bounds.y + bounds.h + 4 / zoomScale }        
    ];
}

function isPointInShape(x, y, shape) {
    if (shape.type === 'circle') {
        const distance = Math.hypot(x - shape.x, y - shape.y);
        return distance <= shape.r + 15;
    }
    let b = getShapeBounds(shape);
    const padding = 15; 
    return x >= b.x - padding && x <= b.x + b.w + padding && y >= b.y - padding && y <= b.y + b.h + padding;
}

function openEditPanel() {
    if (!selectedShape) return;
    const panel = document.getElementById('editPanel');
    const colorPick = document.getElementById('editColorPicker');
    colorPick.style.display = 'inline-block'; colorPick.value = selectedShape.color;
    
    let editSizeRange = document.getElementById('editSizePicker');
    if (!editSizeRange) {
        const spanLabel = document.createElement('span'); spanLabel.textContent = " Товщина:"; spanLabel.id = "editSizeLabel"; spanLabel.style.marginLeft = "10px";
        editSizeRange = document.createElement('input'); editSizeRange.type = 'range'; editSizeRange.id = 'editSizePicker'; editSizeRange.min = '1'; editSizeRange.max = '25'; editSizeRange.style.width = '80px'; editSizeRange.style.verticalAlign = 'middle';
        const deleteBtn = document.getElementById('deleteShapeBtn');
        panel.insertBefore(spanLabel, deleteBtn); panel.insertBefore(editSizeRange, deleteBtn);
    }
    panel.style.display = 'flex'; editSizeRange.value = selectedShape.lineWidth;
    colorPick.oninput = function() { selectedShape.color = colorPick.value; drawShapes(); };
    editSizeRange.oninput = function() { selectedShape.lineWidth = editSizeRange.value; drawShapes(); };
    panel.style.top = '0px'; // Зсув на 20 пікселів угору (можете налаштувати це значення: наприклад, -30px або -40px)

}

function destroyEditPanel() {
    const panel = document.getElementById('editPanel'); panel.style.display = 'none';
    const editSizeRange = document.getElementById('editSizePicker'); const editSizeLabel = document.getElementById('editSizeLabel');
    if (editSizeRange) editSizeRange.remove(); if (editSizeLabel) editSizeLabel.remove();
}

document.getElementById('deleteShapeBtn').addEventListener('click', () => {
    if (selectedShape) { shapes = shapes.filter(s => s !== selectedShape); selectedShape = null; destroyEditPanel(); drawShapes(); }
});

imageLoader.addEventListener('change', function(event) {
    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image(); img.src = e.target.result;
        img.onload = function () {
            loadedImage = img; zoomScale = 1.0; panX = 0; panY = 0; 
            const containerW = 500; canvas.width = containerW; canvas.height = (containerW / img.width) * img.height;
            updateOverlayPosition();
        };
    };
    reader.readAsDataURL(event.target.files[0]);
});

clearCanvasButton.addEventListener('click', () => {
    shapes = []; selectedShape = null; destroyEditPanel(); drawShapes();
});

downloadButton.addEventListener('click', () => {
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = canvas.width; 
    finalCanvas.height = canvas.height;
    const finalCtx = finalCanvas.getContext('2d');
    
    if (loadedImage) finalCtx.drawImage(loadedImage, 0, 0, finalCanvas.width, finalCanvas.height); 

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width; 
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');

    shapes.forEach(shape => {
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        tempCtx.save();
        tempCtx.lineWidth = shape.lineWidth;
        if (shape.type === 'draw') { tempCtx.lineCap = 'round'; tempCtx.lineJoin = 'round'; } 
        else { tempCtx.lineCap = 'square'; tempCtx.lineJoin = 'miter'; }
        
        tempCtx.globalCompositeOperation = 'source-over'; 
        tempCtx.strokeStyle = shape.color; tempCtx.fillStyle = shape.color;

        tempCtx.beginPath();
        if (shape.type === 'draw') {
            if (shape.points.length < 2) { tempCtx.restore(); return; }
            tempCtx.moveTo(shape.points[0].x, shape.points[0].y);
            for (let i = 1; i < shape.points.length; i++) tempCtx.lineTo(shape.points[i].x, shape.points[i].y);
            tempCtx.stroke();
        } 
        else if (shape.type === 'rect') tempCtx.strokeRect(shape.x, shape.y, shape.w, shape.h);
        else if (shape.type === 'circle') { tempCtx.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2); tempCtx.stroke(); }
        else if (shape.type === 'line') { tempCtx.moveTo(shape.x1, shape.y1); tempCtx.lineTo(shape.x2, shape.y2); tempCtx.stroke(); }
        else if (shape.type === 'triangle') { tempCtx.moveTo(shape.x1, shape.y1); tempCtx.lineTo(shape.x2, shape.y2); tempCtx.lineTo(shape.x3, shape.y3); tempCtx.closePath(); tempCtx.stroke(); }

        if (shape.erasures && shape.erasures.length > 0) {
            tempCtx.globalCompositeOperation = 'destination-out';
            tempCtx.lineCap = 'round'; tempCtx.lineJoin = 'round';
            tempCtx.strokeStyle = 'rgba(0,0,0,1)';
            
            const bounds = getShapeBounds(shape);

            shape.erasures.forEach(erase => {
                tempCtx.lineWidth = erase.lineWidth;
                tempCtx.beginPath();
                if (erase.points.length < 1) return;
                
                if (shape.type === 'circle') {
                    tempCtx.moveTo(erase.points[0].x + shape.x, erase.points[0].y + shape.y);
                    for (let i = 1; i < erase.points.length; i++) tempCtx.lineTo(erase.points[i].x + shape.x, erase.points[i].y + shape.y);
                } else {
                    tempCtx.moveTo(erase.points[0].x + bounds.x, erase.points[0].y + bounds.y);
                    for (let i = 1; i < erase.points.length; i++) tempCtx.lineTo(erase.points[i].x + bounds.x, erase.points[i].y + bounds.y);
                }
                tempCtx.stroke();
            });
        }
        tempCtx.restore();

        finalCtx.drawImage(tempCanvas, 0, 0);
    });
    
    const link = document.createElement('a');
    link.download = 'edited_image.png'; 
    link.href = finalCanvas.toDataURL('image/png'); 
    link.click();
});