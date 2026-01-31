// 应用主逻辑
class DocumentParserApp {
    constructor() {
        this.currentTab = 'parsing';
        this.currentView = 'preview';
        this.uploadedImage = null;
        this.uploadedImageSrc = null;
        this.parsingResult = null;
        this.recognitionResult = null;
        this.spottingResult = null;
        this.annotationCanvas = null;
        this.annotationCtx = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupFileUpload();
        this.setupDragAndDrop();
        this.setupGallery();
        this.setupRecognitionTab();
        this.setupSpottingTab();
        this.initializeOCR();
    }

    // 初始化 OCR 引擎
    async initializeOCR() {
        // 检查 Tesseract.js 是否已加载
        if (typeof Tesseract === 'undefined') {
            console.error('Tesseract.js 未加载');
            alert('OCR 引擎未加载，请刷新页面');
            return;
        }

        try {
            await ocrEngine.initialize();
            console.log('OCR 引擎初始化成功');
        } catch (error) {
            console.error('OCR 引擎初始化失败:', error);
            // 不立即提示错误，让用户在尝试使用时再提示
        }
    }

    // 设置事件监听器
    setupEventListeners() {
        // 左侧标签页切换
        document.querySelectorAll('[data-tab]').forEach(button => {
            button.addEventListener('click', (e) => {
                const tab = e.target.dataset.tab;
                this.switchTab(tab);
            });
        });

        // 右侧视图切换
        document.querySelectorAll('[data-view]').forEach(button => {
            button.addEventListener('click', (e) => {
                const view = e.target.dataset.view;
                this.switchView(view);
            });
        });

        // 解析按钮
        document.getElementById('parseButton').addEventListener('click', () => {
            this.parseDocument();
        });
    }

    // 设置文件上传
    setupFileUpload() {
        const uploadButton = document.getElementById('uploadButton');
        const fileInput = document.getElementById('fileInput');
        const uploadArea = document.getElementById('uploadArea');

        uploadButton.addEventListener('click', (e) => {
            e.stopPropagation(); // 阻止事件冒泡
            fileInput.click();
        });

        uploadArea.addEventListener('click', (e) => {
            // 如果点击的是按钮，不处理（按钮已经处理了）
            if (e.target === uploadButton || e.target.closest('button')) {
                return;
            }
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.handleFile(file);
                // 清空 input，允许选择相同文件
                e.target.value = '';
            }
        });
    }

    // 设置拖放功能
    setupDragAndDrop() {
        const uploadArea = document.getElementById('uploadArea');

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFile(files[0]);
            }
        });
    }

    // 处理文件
    handleFile(file, uploadAreaId = 'uploadArea') {
        if (!file.type.startsWith('image/')) {
            alert('请上传图片文件！');
            return;
        }

        this.uploadedImage = file;
        const reader = new FileReader();
        
        reader.onload = (e) => {
            this.uploadedImageSrc = e.target.result;
            this.displayUploadedImage(e.target.result, uploadAreaId);
        };
        
        reader.readAsDataURL(file);
    }

    // 显示上传的图片
    displayUploadedImage(imageSrc, uploadAreaId = 'uploadArea') {
        const uploadArea = document.getElementById(uploadAreaId);
        uploadArea.innerHTML = `
            <img src="${imageSrc}" alt="上传的图片" style="max-width: 100%; max-height: 300px; border-radius: 6px; display: block; margin: 0 auto;">
            <p style="margin-top: 1rem; color: #666; text-align: center;">图片已上传，点击解析按钮开始处理</p>
        `;
    }

    // 设置图库
    setupGallery() {
        document.querySelectorAll('.gallery-item').forEach(item => {
            item.addEventListener('click', () => {
                const imageName = item.dataset.image;
                this.loadGalleryImage(imageName);
            });
        });
    }

    // 加载图库图片
    loadGalleryImage(imageName) {
        // 这里可以加载实际的图片
        // 现在使用占位符
        const imageSrc = `https://via.placeholder.com/800x600?text=${encodeURIComponent(imageName)}`;
        this.displayUploadedImage(imageSrc);
        this.uploadedImage = { name: imageName };
    }

    // 切换标签页
    switchTab(tab) {
        this.currentTab = tab;
        
        // 更新按钮状态
        document.querySelectorAll('[data-tab]').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
        
        // 更新内容
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tab}-tab`).classList.add('active');
    }

    // 切换视图
    switchView(view) {
        this.currentView = view;
        
        // 更新按钮状态
        document.querySelectorAll('[data-view]').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-view="${view}"]`).classList.add('active');
        
        // 更新内容
        document.querySelectorAll('.view-panel').forEach(panel => {
            panel.classList.remove('active');
        });
        document.getElementById(`${view}-view`).classList.add('active');
    }

    // 解析文档
    async parseDocument() {
        if (!this.uploadedImage) {
            alert('请先上传图片！');
            return;
        }

        const loadingOverlay = document.getElementById('loadingOverlay');
        loadingOverlay.classList.add('active');

        // 获取选项
        const options = {
            chartParsing: document.getElementById('chartParsing').checked,
            docUnwarping: document.getElementById('docUnwarping').checked,
            orientation: document.getElementById('orientation').checked
        };

        try {
            // 设置进度回调
            window.onOCRProgress = (progress, status) => {
                const loadingText = loadingOverlay.querySelector('p');
                if (loadingText) {
                    loadingText.textContent = `正在解析文档... ${progress}%`;
                }
            };

            // 验证文件
            if (!(this.uploadedImage instanceof File) && !(this.uploadedImage instanceof Blob)) {
                throw new Error('无效的图片文件');
            }

            // 执行 OCR 识别（带重试机制）
            let ocrResult;
            let retryCount = 0;
            const maxRetries = 2;
            
            while (retryCount <= maxRetries) {
                try {
                    ocrResult = await ocrEngine.recognize(this.uploadedImage);
                    if (ocrResult && ocrResult.text !== undefined) {
                        break; // 成功
                    }
                } catch (error) {
                    if (retryCount === maxRetries) {
                        throw error;
                    }
                    console.warn(`OCR 识别失败，重试 ${retryCount + 1}/${maxRetries}:`, error);
                    // 重新初始化 worker
                    await ocrEngine.initialize();
                    retryCount++;
                    await new Promise(resolve => setTimeout(resolve, 500)); // 等待 500ms
                }
            }
            
            if (!ocrResult || !ocrResult.text) {
                throw new Error('OCR 识别未返回有效结果');
            }
            
            // 分析布局
            const layout = await ocrEngine.detectLayout(this.uploadedImage);
            
            if (!layout || !layout.elements) {
                throw new Error('布局分析失败');
            }
            
            // 生成 Markdown
            const markdown = this.generateMarkdown(ocrResult, layout, options);
            
            this.parsingResult = {
                ocr: ocrResult,
                layout: layout,
                markdown: markdown
            };

            this.displayResults(options);
        } catch (error) {
            console.error('解析失败:', error);
            const errorMessage = error.message || error.toString() || '未知错误';
            alert('解析失败：' + errorMessage);
        } finally {
            loadingOverlay.classList.remove('active');
            window.onOCRProgress = null;
        }
    }

    // 显示解析结果
    displayResults(options) {
        if (!this.parsingResult) return;

        const markdownContent = this.parsingResult.markdown;
        
        // 显示统计信息
        const stats = this.parsingResult.layout;
        
        // 显示 Markdown 预览
        const previewContainer = document.getElementById('previewContainer');
        previewContainer.innerHTML = `
            <div class="stats-container">
                <div class="stat-item">
                    <div class="stat-value">${stats.totalElements}</div>
                    <div class="stat-label">总元素</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${stats.textBlocks}</div>
                    <div class="stat-label">文本块</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${stats.tables}</div>
                    <div class="stat-label">表格</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${stats.titles}</div>
                    <div class="stat-label">标题</div>
                </div>
            </div>
            <div class="preview-content">
                ${this.markdownToHtml(markdownContent)}
            </div>
        `;

        // 显示可视化（带标注）
        this.displayVisualization();

        // 显示 Markdown 源代码
        const markdownSource = document.getElementById('markdownSource');
        markdownSource.innerHTML = `<code>${this.escapeHtml(markdownContent)}</code>`;

        // 切换到预览视图
        this.switchView('preview');
    }

    // 显示可视化结果（带标注）
    displayVisualization() {
        const visualizationContainer = document.getElementById('visualizationContainer');
        const canvas = document.getElementById('annotationCanvas');
        
        if (!this.uploadedImageSrc || !this.parsingResult) {
            return;
        }

        const img = new Image();
        img.onload = () => {
            try {
                canvas.width = img.width;
                canvas.height = img.height;
                canvas.style.display = 'block';
                
                this.annotationCtx = canvas.getContext('2d');
                this.annotationCtx.drawImage(img, 0, 0);
                
                // 绘制标注
                this.drawAnnotations();
                
                visualizationContainer.innerHTML = '';
                visualizationContainer.appendChild(canvas);
            } catch (error) {
                console.error('绘制可视化失败:', error);
                visualizationContainer.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">⚠️</div>
                        <p>可视化绘制失败：${error.message}</p>
                    </div>
                `;
            }
        };
        img.onerror = () => {
            visualizationContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">⚠️</div>
                    <p>图片加载失败</p>
                </div>
            `;
        };
        img.src = this.uploadedImageSrc;
    }

    // 绘制标注
    drawAnnotations() {
        if (!this.annotationCtx || !this.parsingResult || !this.parsingResult.layout) return;

        const elements = this.parsingResult.layout.elements || [];
        
        if (elements.length === 0) {
            // 如果没有元素，显示提示
            this.annotationCtx.fillStyle = '#666';
            this.annotationCtx.font = '16px Arial';
            this.annotationCtx.fillText('未检测到文档元素', 10, 30);
            return;
        }
        
        elements.forEach((element, index) => {
            try {
                const bbox = element.bbox || {};
                if (!bbox.x0 && bbox.x0 !== 0) return; // 跳过无效的边界框
                
                const colors = {
                    'title': '#ff6b6b',
                    'table': '#4ecdc4',
                    'list': '#95e1d3',
                    'text': '#667eea'
                };
                
                const color = colors[element.type] || '#667eea';
                
                // 绘制边界框
                this.annotationCtx.strokeStyle = color;
                this.annotationCtx.lineWidth = 2;
                const width = (bbox.x1 || bbox.x0 + 100) - bbox.x0;
                const height = (bbox.y1 || bbox.y0 + 20) - bbox.y0;
                this.annotationCtx.strokeRect(bbox.x0, bbox.y0, width, height);
                
                // 绘制标签背景
                this.annotationCtx.fillStyle = color;
                const labelWidth = Math.min(80, element.type.length * 8 + 10);
                this.annotationCtx.fillRect(bbox.x0, Math.max(0, bbox.y0 - 20), labelWidth, 20);
                
                // 绘制标签文本
                this.annotationCtx.fillStyle = 'white';
                this.annotationCtx.font = '12px Arial';
                this.annotationCtx.fillText(element.type.toUpperCase(), bbox.x0 + 5, Math.max(15, bbox.y0 - 5));
            } catch (error) {
                console.warn('绘制元素标注失败:', error, element);
            }
        });
    }

    // 生成 Markdown 内容
    generateMarkdown(ocrResult, layout, options) {
        let markdown = '';
        
        // 按位置排序元素（从上到下）
        const sortedElements = [...layout.elements].sort((a, b) => {
            return a.bbox.y0 - b.bbox.y0;
        });

        sortedElements.forEach(element => {
            const text = element.text.trim();
            if (!text) return;

            switch (element.type) {
                case 'title':
                    // 根据文本长度判断标题级别
                    if (text.length < 20) {
                        markdown += `# ${text}\n\n`;
                    } else if (text.length < 40) {
                        markdown += `## ${text}\n\n`;
                    } else {
                        markdown += `### ${text}\n\n`;
                    }
                    break;
                    
                case 'table':
                    markdown += this.formatTable(text);
                    break;
                    
                case 'list':
                    markdown += this.formatList(text);
                    break;
                    
                default:
                    // 普通文本段落
                    const paragraphs = text.split('\n\n').filter(p => p.trim());
                    paragraphs.forEach(para => {
                        markdown += `${para.trim()}\n\n`;
                    });
                    break;
            }
        });

        return markdown || ocrResult.text;
    }

    // 格式化表格
    formatTable(text) {
        const lines = text.split('\n').filter(line => line.trim());
        if (lines.length < 2) return text + '\n\n';

        let markdown = '\n';
        lines.forEach((line, index) => {
            // 检测分隔行
            if (/^[\s\-|]+$/.test(line)) {
                return;
            }
            
            // 处理表格行
            const cells = line.split(/[\t|]/).map(cell => cell.trim()).filter(cell => cell);
            if (cells.length > 0) {
                markdown += '| ' + cells.join(' | ') + ' |\n';
                
                // 第一行后添加分隔行
                if (index === 0) {
                    markdown += '|' + cells.map(() => '---').join('|') + '|\n';
                }
            }
        });
        markdown += '\n';
        
        return markdown;
    }

    // 格式化列表
    formatList(text) {
        const lines = text.split('\n').filter(line => line.trim());
        let markdown = '\n';
        
        lines.forEach(line => {
            // 移除项目符号，统一使用 - 
            const cleaned = line.replace(/^[\s]*[•\-\*\d+\.\)]\s+/, '').trim();
            if (cleaned) {
                markdown += `- ${cleaned}\n`;
            }
        });
        markdown += '\n';
        
        return markdown;
    }

    // Markdown 转 HTML（简化版）
    markdownToHtml(markdown) {
        let html = markdown;
        
        // 标题
        html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
        html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
        
        // 列表
        html = html.replace(/^- (.*$)/gim, '<li>$1</li>');
        html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
        
        // 表格
        html = html.replace(/\|(.+)\|/g, (match, content) => {
            const cells = content.split('|').map(cell => cell.trim());
            if (cells[0].includes('-')) {
                return ''; // 跳过分隔行
            }
            return '<tr>' + cells.map(cell => `<td>${cell}</td>`).join('') + '</tr>';
        });
        html = html.replace(/(<tr>.*<\/tr>)/s, '<table>$1</table>');
        
        // 段落
        html = html.split('\n\n').map(para => {
            if (!para.match(/^<[h|u|t|l]/)) {
                return `<p>${para}</p>`;
            }
            return para;
        }).join('\n');
        
        return html;
    }

    // HTML 转义
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 设置元素级识别标签页
    setupRecognitionTab() {
        const uploadButton = document.getElementById('recognitionUploadButton');
        const fileInput = document.getElementById('recognitionFileInput');
        const uploadArea = document.getElementById('recognitionUploadArea');
        const recognitionButton = document.getElementById('recognitionButton');

        uploadButton.addEventListener('click', (e) => {
            e.stopPropagation(); // 阻止事件冒泡
            fileInput.click();
        });
        
        uploadArea.addEventListener('click', (e) => {
            // 如果点击的是按钮，不处理（按钮已经处理了）
            if (e.target === uploadButton || e.target.closest('button')) {
                return;
            }
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.handleFile(file, 'recognitionUploadArea');
                this.recognitionImage = file;
                // 清空 input，允许选择相同文件
                e.target.value = '';
            }
        });

        // 拖放支持
        this.setupDragAndDropForArea('recognitionUploadArea', 'recognitionFileInput');

        recognitionButton.addEventListener('click', () => {
            this.performRecognition();
        });
    }

    // 设置文本定位标签页
    setupSpottingTab() {
        const uploadButton = document.getElementById('spottingUploadButton');
        const fileInput = document.getElementById('spottingFileInput');
        const uploadArea = document.getElementById('spottingUploadArea');
        const spottingButton = document.getElementById('spottingButton');

        uploadButton.addEventListener('click', (e) => {
            e.stopPropagation(); // 阻止事件冒泡
            fileInput.click();
        });
        
        uploadArea.addEventListener('click', (e) => {
            // 如果点击的是按钮，不处理（按钮已经处理了）
            if (e.target === uploadButton || e.target.closest('button')) {
                return;
            }
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.handleFile(file, 'spottingUploadArea');
                this.spottingImage = file;
                // 清空 input，允许选择相同文件
                e.target.value = '';
            }
        });

        // 拖放支持
        this.setupDragAndDropForArea('spottingUploadArea', 'spottingFileInput');

        spottingButton.addEventListener('click', () => {
            this.performSpotting();
        });
    }

    // 为指定区域设置拖放
    setupDragAndDropForArea(areaId, fileInputId) {
        const uploadArea = document.getElementById(areaId);
        const fileInput = document.getElementById(fileInputId);

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFile(files[0], areaId);
                if (areaId === 'recognitionUploadArea') {
                    this.recognitionImage = files[0];
                } else if (areaId === 'spottingUploadArea') {
                    this.spottingImage = files[0];
                }
            }
        });
    }

    // 执行元素级识别
    async performRecognition() {
        if (!this.recognitionImage) {
            alert('请先上传图片！');
            return;
        }

        const loadingOverlay = document.getElementById('loadingOverlay');
        loadingOverlay.classList.add('active');

        try {
            window.onOCRProgress = (progress, status) => {
                const loadingText = loadingOverlay.querySelector('p');
                if (loadingText) {
                    loadingText.textContent = `正在识别元素... ${progress}%`;
                }
            };

            // 验证文件
            if (!(this.recognitionImage instanceof File) && !(this.recognitionImage instanceof Blob)) {
                throw new Error('无效的图片文件');
            }

            const layout = await ocrEngine.detectLayout(this.recognitionImage);
            this.recognitionResult = layout;

            this.displayRecognitionResults();
        } catch (error) {
            console.error('识别失败:', error);
            const errorMessage = error.message || error.toString() || '未知错误';
            alert('识别失败：' + errorMessage);
        } finally {
            loadingOverlay.classList.remove('active');
            window.onOCRProgress = null;
        }
    }

    // 显示识别结果
    displayRecognitionResults() {
        const resultsDiv = document.getElementById('recognitionResults');
        const elementsDiv = document.getElementById('recognitionElements');

        if (!this.recognitionResult) return;

        elementsDiv.innerHTML = '';
        
        this.recognitionResult.elements.forEach((element, index) => {
            const elementDiv = document.createElement('div');
            elementDiv.className = 'element-item';
            elementDiv.innerHTML = `
                <div class="element-type">${element.type}</div>
                <div class="element-content">${this.escapeHtml(element.text)}</div>
                <div class="element-bbox">
                    位置: (${Math.round(element.bbox.x0)}, ${Math.round(element.bbox.y0)}) - 
                    (${Math.round(element.bbox.x1)}, ${Math.round(element.bbox.y1)})
                    | 置信度: ${Math.round(element.confidence)}%
                </div>
            `;
            elementsDiv.appendChild(elementDiv);
        });

        resultsDiv.style.display = 'block';
    }

    // 执行文本定位
    async performSpotting() {
        if (!this.spottingImage) {
            alert('请先上传图片！');
            return;
        }

        const loadingOverlay = document.getElementById('loadingOverlay');
        loadingOverlay.classList.add('active');

        try {
            window.onOCRProgress = (progress, status) => {
                const loadingText = loadingOverlay.querySelector('p');
                if (loadingText) {
                    loadingText.textContent = `正在定位文本... ${progress}%`;
                }
            };

            // 验证文件
            if (!(this.spottingImage instanceof File) && !(this.spottingImage instanceof Blob)) {
                throw new Error('无效的图片文件');
            }

            const ocrResult = await ocrEngine.recognize(this.spottingImage);
            this.spottingResult = ocrResult;

            this.displaySpottingResults();
        } catch (error) {
            console.error('定位失败:', error);
            const errorMessage = error.message || error.toString() || '未知错误';
            alert('定位失败：' + errorMessage);
        } finally {
            loadingOverlay.classList.remove('active');
            window.onOCRProgress = null;
        }
    }

    // 显示定位结果
    displaySpottingResults() {
        if (!this.spottingResult) return;

        // 切换到可视化视图显示标注
        this.switchView('visualization');
        
        // 显示标注图片
        const visualizationContainer = document.getElementById('visualizationContainer');
        const canvas = document.getElementById('annotationCanvas');
        
        const img = new Image();
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            canvas.style.display = 'block';
            
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            
            // 绘制文本边界框
            const showBoxes = document.getElementById('showBoundingBoxes').checked;
            const showLabels = document.getElementById('showTextLabels').checked;
            
            if (this.spottingResult.words) {
                this.spottingResult.words.forEach(word => {
                    if (word.bbox) {
                        const bbox = word.bbox;
                        
                        if (showBoxes) {
                            ctx.strokeStyle = '#4caf50';
                            ctx.lineWidth = 2;
                            ctx.strokeRect(bbox.x0, bbox.y0, bbox.x1 - bbox.x0, bbox.y1 - bbox.y0);
                        }
                        
                        if (showLabels && word.text) {
                            ctx.fillStyle = '#4caf50';
                            ctx.fillRect(bbox.x0, bbox.y0 - 15, word.text.length * 8, 15);
                            ctx.fillStyle = 'white';
                            ctx.font = '10px Arial';
                            ctx.fillText(word.text, bbox.x0 + 2, bbox.y0 - 2);
                        }
                    }
                });
            }
            
            visualizationContainer.innerHTML = '';
            visualizationContainer.appendChild(canvas);
            
            // 显示文本列表
            if (this.spottingResult.words && this.spottingResult.words.length > 0) {
                const textList = document.createElement('div');
                textList.className = 'spotting-result';
                textList.innerHTML = '<h3>识别的文本</h3>';
                
                this.spottingResult.words.forEach(word => {
                    if (word.text && word.bbox) {
                        const textItem = document.createElement('div');
                        textItem.className = 'text-item';
                        textItem.innerHTML = `
                            <div class="text-content">${this.escapeHtml(word.text)}</div>
                            <div class="text-coords">
                                位置: (${Math.round(word.bbox.x0)}, ${Math.round(word.bbox.y0)}) - 
                                (${Math.round(word.bbox.x1)}, ${Math.round(word.bbox.y1)})
                            </div>
                        `;
                        textList.appendChild(textItem);
                    }
                });
                
                visualizationContainer.appendChild(textList);
            }
        };
        
        const reader = new FileReader();
        reader.onload = (e) => {
            img.src = e.target.result;
        };
        reader.readAsDataURL(this.spottingImage);
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new DocumentParserApp();
});

