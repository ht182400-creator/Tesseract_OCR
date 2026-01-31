// PaddleOCR-VL-1.5 API 适配器
// 使用此文件替换 ocr-engine.js 中的方法以连接真正的 PaddleOCR API

class PaddleOCRAdapter {
    constructor(apiEndpoint, apiKey = null) {
        this.apiEndpoint = apiEndpoint;
        this.apiKey = apiKey;
    }

    // 将文件转换为 base64
    async fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                // 移除 data:image/...;base64, 前缀
                const base64 = reader.result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // 调用 PaddleOCR API
    async recognize(imageFile, options = {}) {
        try {
            // 方案 1: 使用 FormData (推荐用于本地部署的 API)
            const formData = new FormData();
            formData.append('image', imageFile);
            
            if (options.chartParsing !== undefined) {
                formData.append('chart_parsing', options.chartParsing);
            }
            if (options.docUnwarping !== undefined) {
                formData.append('doc_unwarping', options.docUnwarping);
            }
            if (options.orientation !== undefined) {
                formData.append('orientation', options.orientation);
            }

            const headers = {};
            if (this.apiKey) {
                headers['Authorization'] = `Bearer ${this.apiKey}`;
            }

            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                headers: headers,
                body: formData
            });

            if (!response.ok) {
                throw new Error(`API 请求失败: ${response.status} ${response.statusText}`);
            }

            const result = await response.json();
            return this.formatPaddleOCRResult(result);

        } catch (error) {
            console.error('PaddleOCR API 调用失败:', error);
            throw error;
        }
    }

    // 格式化 PaddleOCR 返回的结果
    formatPaddleOCRResult(result) {
        // PaddleOCR 返回格式可能因版本而异，这里提供一个通用格式
        const formatted = {
            text: result.text || '',
            words: [],
            lines: [],
            paragraphs: [],
            blocks: []
        };

        // 处理 words (如果存在)
        if (result.words && Array.isArray(result.words)) {
            formatted.words = result.words.map(word => ({
                text: word.text || word[1]?.[0] || '',
                confidence: word.confidence || word[1]?.[1] || 0,
                bbox: word.bbox || word[0] || {}
            }));
        }

        // 处理 lines (如果存在)
        if (result.lines && Array.isArray(result.lines)) {
            formatted.lines = result.lines.map(line => ({
                text: line.text || '',
                bbox: line.bbox || {},
                confidence: line.confidence || 0
            }));
        }

        // 处理 layout (如果存在)
        if (result.layout && Array.isArray(result.layout)) {
            formatted.blocks = result.layout.map(block => ({
                type: block.type || 'text',
                text: block.text || '',
                bbox: block.bbox || {},
                confidence: block.confidence || 0
            }));
        }

        // 如果没有结构化数据，尝试从 text 构建
        if (formatted.text && formatted.words.length === 0) {
            formatted.text.split('\n').forEach((lineText, index) => {
                if (lineText.trim()) {
                    formatted.lines.push({
                        text: lineText.trim(),
                        bbox: {},
                        confidence: 0
                    });
                }
            });
        }

        return formatted;
    }

    // 检测布局
    async detectLayout(imageFile) {
        const ocrResult = await this.recognize(imageFile);
        
        // 分析布局
        const layout = this.analyzeLayout(ocrResult);
        return layout;
    }

    // 分析布局（复用原有逻辑）
    analyzeLayout(ocrResult) {
        const elements = [];
        
        // 从 blocks 或 lines 提取元素
        const sourceData = ocrResult.blocks && ocrResult.blocks.length > 0 
            ? ocrResult.blocks 
            : ocrResult.lines || [];

        sourceData.forEach((item) => {
            try {
                const bbox = item.bbox || {};
                const text = item.text || '';
                
                if (!text.trim()) return;

                // 判断元素类型
                let type = item.type || 'text';
                if (!['title', 'table', 'list', 'text'].includes(type)) {
                    type = this.detectElementType(text);
                }

                elements.push({
                    type: type,
                    text: text.trim(),
                    bbox: {
                        x0: bbox.x0 || bbox[0]?.[0] || 0,
                        y0: bbox.y0 || bbox[0]?.[1] || 0,
                        x1: bbox.x1 || bbox[2]?.[0] || bbox.x0 || 100,
                        y1: bbox.y1 || bbox[2]?.[1] || bbox.y0 || 20
                    },
                    confidence: item.confidence || 0
                });
            } catch (error) {
                console.warn('处理元素时出错:', error);
            }
        });

        return {
            elements: elements,
            totalElements: elements.length,
            textBlocks: elements.filter(e => e.type === 'text').length,
            tables: elements.filter(e => e.type === 'table').length,
            titles: elements.filter(e => e.type === 'title').length,
            lists: elements.filter(e => e.type === 'list').length
        };
    }

    // 检测元素类型
    detectElementType(text) {
        if (this.isTable(text)) return 'table';
        if (this.isTitle(text)) return 'title';
        if (this.isList(text)) return 'list';
        return 'text';
    }

    isTable(text) {
        const lines = text.split('\n');
        if (lines.length < 2) return false;
        const separatorCount = lines.filter(line => 
            line.includes('|') || line.includes('\t') || /^\s*[-=]+\s*$/.test(line)
        ).length;
        return separatorCount >= lines.length * 0.3;
    }

    isTitle(text) {
        const lines = text.split('\n');
        if (lines.length > 3) return false;
        const avgLineLength = lines.reduce((sum, line) => sum + line.length, 0) / lines.length;
        return avgLineLength < 50 && text.length < 100;
    }

    isList(text) {
        const lines = text.split('\n');
        const listPattern = /^[\s]*[•\-\*\d+\.\)]\s+/;
        const listLines = lines.filter(line => listPattern.test(line));
        return listLines.length >= lines.length * 0.5;
    }
}

// 使用示例：
// 1. 替换 ocr-engine.js 中的 ocrEngine 实例
// 2. 或者修改 ocr-engine.js 使其支持切换引擎

// 示例：使用 Hugging Face Inference API
// const paddleOCR = new PaddleOCRAdapter(
//     'https://api-inference.huggingface.co/models/paddlepaddle/PaddleOCR-VL-1.5',
//     'YOUR_HF_TOKEN'
// );

// 示例：使用本地部署的 API
// const paddleOCR = new PaddleOCRAdapter('http://localhost:8000/api/ocr');
