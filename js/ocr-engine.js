// OCR 引擎封装
class OCREngine {
    constructor() {
        this.worker = null;
        this.isInitialized = false;
    }

    async initialize() {
        if (this.isInitialized && this.worker) return;
        
        try {
            // 如果已有 worker，先终止
            if (this.worker) {
                try {
                    await this.worker.terminate();
                } catch (e) {
                    console.warn('终止旧 worker 失败:', e);
                }
            }
            
            // 检查 Tesseract 是否可用
            if (typeof Tesseract === 'undefined') {
                throw new Error('Tesseract.js 未加载，请刷新页面');
            }

            // 初始化 Tesseract worker
            // 先创建 worker，然后加载语言
            this.worker = await Tesseract.createWorker({
                logger: m => {
                    // 记录所有状态以便调试
                    if (m.status) {
                        if (m.status === 'recognizing text' && m.progress !== undefined) {
                            const progress = Math.round(m.progress * 100);
                            if (window.onOCRProgress) {
                                window.onOCRProgress(progress, m.status);
                            }
                        }
                    }
                }
            });
            
            // 加载语言包
            try {
                await this.worker.loadLanguage('chi_sim+eng');
                await this.worker.initialize('chi_sim+eng');
            } catch (langError) {
                console.warn('加载中文语言包失败，尝试使用英文:', langError);
                try {
                    await this.worker.loadLanguage('eng');
                    await this.worker.initialize('eng');
                } catch (engError) {
                    console.error('加载英文语言包也失败:', engError);
                    throw new Error('无法加载 OCR 语言包');
                }
            }
            
            // 确保 worker 完全初始化
            if (!this.worker) {
                throw new Error('Worker 创建失败');
            }
            
            this.isInitialized = true;
            console.log('OCR Worker 初始化成功');
        } catch (error) {
            console.error('OCR 初始化失败:', error);
            this.isInitialized = false;
            this.worker = null;
            throw error;
        }
    }

    async recognize(imageFile, options = {}) {
        // 确保 worker 已初始化
        if (!this.isInitialized || !this.worker) {
            await this.initialize();
        }

        // 验证 worker 是否有效
        if (!this.worker) {
            throw new Error('OCR Worker 未初始化');
        }

        try {
            // 确保 imageFile 是有效的文件或 URL
            let imageSource = imageFile;
            
            // 如果是 File 对象，确保它是有效的
            if (imageFile instanceof File) {
                if (imageFile.size === 0) {
                    throw new Error('图片文件为空');
                }
                // 直接使用 File 对象，Tesseract.js 可以处理
                imageSource = imageFile;
            } else if (typeof imageFile === 'string') {
                // 如果是 URL 或 base64，直接使用
                imageSource = imageFile;
            } else {
                throw new Error('不支持的图片格式');
            }

            // 调用 recognize，不传递 rectangle 选项（某些版本可能不支持）
            const result = await this.worker.recognize(imageSource);
            
            if (!result || !result.data) {
                throw new Error('OCR 识别未返回有效数据');
            }

            const data = result.data;

            return {
                text: data.text || '',
                words: data.words || [],
                lines: data.lines || [],
                paragraphs: data.paragraphs || [],
                blocks: data.blocks || []
            };
        } catch (error) {
            console.error('OCR 识别失败:', error);
            // 如果是 worker 相关错误，重置状态
            if (error.message && error.message.includes('SetImageFile')) {
                console.warn('Worker 可能已失效，尝试重新初始化...');
                this.isInitialized = false;
                this.worker = null;
            }
            throw error;
        }
    }

    async detectLayout(imageFile) {
        // 确保 worker 已初始化
        if (!this.isInitialized || !this.worker) {
            await this.initialize();
        }

        // 验证 worker 是否有效
        if (!this.worker) {
            throw new Error('OCR Worker 未初始化');
        }

        try {
            // 使用 recognize 方法获取数据
            const ocrResult = await this.recognize(imageFile);
            
            // 构造类似 Tesseract 返回的数据结构
            const data = {
                text: ocrResult.text,
                words: ocrResult.words,
                lines: ocrResult.lines,
                paragraphs: ocrResult.paragraphs,
                blocks: ocrResult.blocks
            };
            
            // 分析布局
            const layout = this.analyzeLayout(data);
            return layout;
        } catch (error) {
            console.error('布局分析失败:', error);
            throw error;
        }
    }

    analyzeLayout(data) {
        const elements = [];
        
        // 优先使用 blocks，如果没有则使用 lines
        let sourceData = [];
        
        if (data.blocks && Array.isArray(data.blocks) && data.blocks.length > 0) {
            sourceData = data.blocks;
        } else if (data.lines && Array.isArray(data.lines) && data.lines.length > 0) {
            sourceData = data.lines;
        } else if (data.words && Array.isArray(data.words) && data.words.length > 0) {
            // 如果没有 lines，尝试从 words 组合成行
            sourceData = this.groupWordsIntoLines(data.words);
        }
        
        sourceData.forEach((item, index) => {
            try {
                // 安全获取 bbox
                const bbox = item.bbox || item.bbox0 || {};
                if (!bbox || (bbox.x0 === undefined && bbox.x === undefined)) {
                    // 如果没有 bbox，尝试从其他属性获取
                    if (item.words && item.words.length > 0) {
                        // 从 words 计算边界框
                        const calculatedBbox = this.calculateBboxFromWords(item.words);
                        if (calculatedBbox) {
                            Object.assign(bbox, calculatedBbox);
                        } else {
                            return; // 跳过没有位置信息的项
                        }
                    } else {
                        return; // 跳过没有位置信息的项
                    }
                }
                
                const text = item.text || '';
                if (!text.trim()) return; // 跳过空文本
                
                // 判断元素类型
                let type = 'text';
                if (this.isTable(text)) {
                    type = 'table';
                } else if (this.isTitle(text, item)) {
                    type = 'title';
                } else if (this.isList(text)) {
                    type = 'list';
                }

                // 安全获取坐标
                const x0 = bbox.x0 !== undefined ? bbox.x0 : (bbox.x !== undefined ? bbox.x : 0);
                const y0 = bbox.y0 !== undefined ? bbox.y0 : (bbox.y !== undefined ? bbox.y : 0);
                const x1 = bbox.x1 !== undefined ? bbox.x1 : (bbox.x !== undefined && bbox.w !== undefined ? bbox.x + bbox.w : x0 + 100);
                const y1 = bbox.y1 !== undefined ? bbox.y1 : (bbox.y !== undefined && bbox.h !== undefined ? bbox.y + bbox.h : y0 + 20);

                elements.push({
                    type: type,
                    text: text.trim(),
                    bbox: {
                        x0: x0,
                        y0: y0,
                        x1: x1,
                        y1: y1
                    },
                    confidence: item.confidence !== undefined ? item.confidence : (item.confidence0 || 0)
                });
            } catch (error) {
                console.warn('处理元素时出错:', error, item);
                // 继续处理下一个元素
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

    // 将单词组合成行
    groupWordsIntoLines(words) {
        if (!words || words.length === 0) return [];
        
        const lines = [];
        let currentLine = null;
        const lineThreshold = 10; // 同一行的 y 坐标阈值
        
        words.forEach(word => {
            const bbox = word.bbox || word.bbox0 || {};
            const y = bbox.y0 !== undefined ? bbox.y0 : (bbox.y !== undefined ? bbox.y : 0);
            const text = word.text || '';
            
            if (!currentLine || Math.abs(y - currentLine.y) > lineThreshold) {
                // 新行
                if (currentLine) {
                    lines.push(currentLine);
                }
                currentLine = {
                    text: text,
                    y: y,
                    words: [word],
                    bbox: { ...bbox }
                };
            } else {
                // 同一行
                currentLine.text += ' ' + text;
                currentLine.words.push(word);
            }
        });
        
        if (currentLine) {
            lines.push(currentLine);
        }
        
        return lines;
    }

    // 从单词数组计算边界框
    calculateBboxFromWords(words) {
        if (!words || words.length === 0) return null;
        
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        
        words.forEach(word => {
            const bbox = word.bbox || word.bbox0 || {};
            const x0 = bbox.x0 !== undefined ? bbox.x0 : (bbox.x !== undefined ? bbox.x : 0);
            const y0 = bbox.y0 !== undefined ? bbox.y0 : (bbox.y !== undefined ? bbox.y : 0);
            const x1 = bbox.x1 !== undefined ? bbox.x1 : (bbox.x !== undefined && bbox.w !== undefined ? bbox.x + bbox.w : x0 + 50);
            const y1 = bbox.y1 !== undefined ? bbox.y1 : (bbox.y !== undefined && bbox.h !== undefined ? bbox.y + bbox.h : y0 + 20);
            
            minX = Math.min(minX, x0);
            minY = Math.min(minY, y0);
            maxX = Math.max(maxX, x1);
            maxY = Math.max(maxY, y1);
        });
        
        if (minX === Infinity) return null;
        
        return {
            x0: minX,
            y0: minY,
            x1: maxX,
            y1: maxY
        };
    }

    isTable(text) {
        // 简单的表格检测：包含多个制表符或连续的分隔符
        const lines = text.split('\n');
        if (lines.length < 2) return false;
        
        const separatorCount = lines.filter(line => 
            line.includes('|') || line.includes('\t') || /^\s*[-=]+\s*$/.test(line)
        ).length;
        
        return separatorCount >= lines.length * 0.3;
    }

    isTitle(text, block) {
        // 标题检测：文本较短且字体可能较大
        const lines = text.split('\n');
        if (lines.length > 3) return false;
        
        const avgLineLength = lines.reduce((sum, line) => sum + line.length, 0) / lines.length;
        return avgLineLength < 50 && text.length < 100;
    }

    isList(text) {
        // 列表检测：包含项目符号或编号
        const lines = text.split('\n');
        const listPattern = /^[\s]*[•\-\*\d+\.\)]\s+/;
        const listLines = lines.filter(line => listPattern.test(line));
        return listLines.length >= lines.length * 0.5;
    }

    async terminate() {
        if (this.worker) {
            await this.worker.terminate();
            this.isInitialized = false;
        }
    }
}

// 全局 OCR 引擎实例
const ocrEngine = new OCREngine();

