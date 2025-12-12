const fileInput = document.getElementById('file-input');
const dropZone = document.getElementById('drop-zone');
const browseBtn = document.getElementById('browse-btn');
const predictBtn = document.getElementById('predict-btn');
const status = document.getElementById('status');
const resultContainer = document.getElementById('result');
const resultLabel = document.getElementById('result-label');
const confidenceEl = document.getElementById('confidence');
const scoresEl = document.getElementById('scores');
const preview = document.getElementById('preview');
const dropInstructions = document.getElementById('drop-instructions');
const inlinePreview = document.getElementById('inline-preview');
const fileNameEl = document.getElementById('file-name');
const changeBtn = document.getElementById('change-btn');
const loader = document.getElementById('loader');

// Enable / Disable Predict Button
const enablePredict = (enabled) => {
    predictBtn.disabled = !enabled;
};

// Reset result panel
const resetResult = () => {
    resultContainer.classList.add('hidden');
    resultLabel.textContent = '';
    confidenceEl.textContent = '';
    scoresEl.innerHTML = '';
};

// Handle File Selection
const handleFileSelection = () => {
    const file = fileInput.files[0];

    if (!file) {
        dropInstructions.classList.remove('hidden');
        inlinePreview.classList.add('hidden');
        preview.src = '';
        fileNameEl.textContent = '';
        enablePredict(false);
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        preview.src = event.target.result;
        dropInstructions.classList.add('hidden');
        inlinePreview.classList.remove('hidden');
        enablePredict(true);
    };

    reader.readAsDataURL(file);
    fileNameEl.textContent = file.name;
    resetResult();
    status.textContent = '';
};

// Input listeners
fileInput.addEventListener('change', handleFileSelection);
browseBtn.addEventListener('click', () => fileInput.click());
changeBtn.addEventListener('click', () => fileInput.click());

// Dropzone interactions
dropZone.addEventListener('click', (event) => {
    if (!event.target.closest('button')) {
        fileInput.click();
    }
});

dropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('border-accent', 'bg-white');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-accent', 'bg-white');
});

dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.classList.remove('border-accent', 'bg-white');

    const file = event.dataTransfer.files[0];
    if (file) {
        fileInput.files = event.dataTransfer.files;
        handleFileSelection();
    }
});

// Predict Button
predictBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];

    if (!file) {
        status.textContent = 'Silakan pilih gambar terlebih dahulu.';
        return;
    }

    status.textContent = 'Memproses prediksi...';
    loader.classList.remove('hidden');
    enablePredict(false);
    resetResult();

    const formData = new FormData();
    formData.append('file', file);

    try {
        const response = await fetch('/predict', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error('Prediction failed');
        }

        const data = await response.json();

        status.textContent = 'Prediksi selesai.';
        resultLabel.textContent = data.label;
        confidenceEl.textContent = `Confidence: ${(data.confidence * 100).toFixed(2)}%`;

        scoresEl.innerHTML = '';
        if (Array.isArray(data.scores)) {
            data.scores.forEach((item) => {
                const pct = (item.score * 100).toFixed(2);
                const row = document.createElement('div');

                row.className =
                    'flex items-center justify-between gap-4 rounded-xl bg-white px-4 py-3 shadow-sm shadow-indigo-200/40';

                row.innerHTML = `
                    <div class="flex-1">
                        <p class="font-semibold text-slate-700">${item.label}</p>
                        <div class="mt-2 h-2 rounded-full bg-slate-200 overflow-hidden">
                            <span class="block h-full bg-accent" style="width:${pct}%"></span>
                        </div>
                    </div>
                    <span class="text-sm font-medium text-slate-600">${pct}%</span>
                `;

                scoresEl.appendChild(row);
            });
        }

        resultContainer.classList.remove('hidden');

    } catch (error) {
        status.textContent = 'Prediksi gagal. Coba lagi.';
    }

    enablePredict(true);
    loader.classList.add('hidden');
});
