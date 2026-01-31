# 文档解析 Web 应用

一个类似 Hugging Face PaddleOCR-VL-1.5 演示的文档解析 Web 应用程序。

**注意**：当前版本使用 **Tesseract.js** 在浏览器端进行 OCR 识别。要使用真正的 **PaddleOCR-VL-1.5** 模型，需要连接后端 API（见下方说明）。

## 功能特性

- 📄 **文档解析 (Document Parsing)** - 完整的 OCR 识别和文档结构分析
  - 使用 Tesseract.js 进行真实的 OCR 识别
  - 自动识别标题、段落、表格、列表等元素
  - 生成结构化的 Markdown 文档
  - 可视化标注显示文档结构

- 🔍 **元素级识别 (Element-level Recognition)** - 识别文档中的各个元素
  - 识别文本块、表格、标题、列表等
  - 显示每个元素的类型、内容和位置信息
  - 显示置信度评分

- 📍 **文本定位 (Spotting)** - 精确定位文档中的文本位置
  - 识别每个单词的位置和边界框
  - 可视化显示文本边界框
  - 支持显示/隐藏边界框和标签

- 🖼️ **图片上传** - 支持拖放和点击上传
- 📋 **多种视图** - Markdown 预览、可视化、源代码视图
- 🎨 **现代化 UI** - 响应式设计，美观的界面
- 📚 **图库功能** - 快速选择示例文档
- ⚙️ **解析选项** - 图表解析、文档去扭曲、方向检测等
- 📊 **统计信息** - 显示识别结果的统计信息

## 项目结构

```
DocumentParser/
├── index.html          # 主页面
├── css/
│   └── style.css      # 样式文件
├── js/
│   └── app.js         # 应用逻辑
└── README.md          # 说明文档
```

## 使用方法

### 本地运行

1. 直接在浏览器中打开 `index.html` 文件
2. 或者使用本地服务器：

```bash
# 使用 Python
python -m http.server 8000

# 使用 Node.js (需要安装 http-server)
npx http-server

# 使用 PHP
php -S localhost:8000
```

3. 在浏览器中访问 `http://localhost:8000`

### 功能说明

1. **上传图片**
   - 点击"上传图片"按钮选择文件
   - 或直接拖放图片到上传区域

2. **解析文档**
   - 选择解析选项（可选）
   - 点击"解析文档"按钮
   - 等待解析完成（当前为模拟解析）

3. **查看结果**
   - **Markdown Preview** - 查看格式化后的文档内容
   - **Visualization** - 查看文档结构可视化
   - **Markdown Source** - 查看原始 Markdown 代码

4. **图库**
   - 点击图库中的缩略图快速加载示例文档

## 技术栈

- **HTML5** - 页面结构
- **CSS3** - 样式和布局
- **JavaScript (ES6+)** - 交互逻辑
- **Tesseract.js** - 浏览器端 OCR 引擎（支持中英文识别）
- **Canvas API** - 图片标注和可视化
- **无框架** - 纯原生实现，易于定制

## 自定义开发

### 使用说明

1. **文档解析**
   - 上传图片后点击"解析文档"
   - 系统会自动识别文档内容并分析结构
   - 查看 Markdown 预览、可视化标注或源代码

2. **元素级识别**
   - 切换到"Element-level Recognition"标签页
   - 上传图片并点击"识别元素"
   - 查看识别出的各个元素及其详细信息

3. **文本定位**
   - 切换到"Spotting"标签页
   - 上传图片并点击"定位文本"
   - 查看文本边界框和位置信息

### 连接 PaddleOCR-VL-1.5 API

当前版本默认使用 **Tesseract.js** 在浏览器端进行 OCR 识别。要使用真正的 **PaddleOCR-VL-1.5** 模型，需要：

#### 方案 1：使用 Hugging Face Inference API

```javascript
// 在 js/ocr-engine.js 中修改 recognize 方法
async recognize(imageFile, options = {}) {
    // 将图片转换为 base64
    const base64Image = await this.fileToBase64(imageFile);
    
    // 调用 Hugging Face Inference API
    const response = await fetch(
        'https://api-inference.huggingface.co/models/paddlepaddle/PaddleOCR-VL-1.5',
        {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer YOUR_HF_TOKEN', // 需要 Hugging Face token
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                inputs: base64Image,
                parameters: {
                    chart_parsing: options.chartParsing || false,
                    doc_unwarping: options.docUnwarping || false,
                    orientation: options.orientation || false
                }
            })
        }
    );
    
    const result = await response.json();
    return this.formatPaddleOCRResult(result);
}

async fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

formatPaddleOCRResult(result) {
    // 格式化 PaddleOCR 返回的结果
    return {
        text: result.text || '',
        words: result.words || [],
        lines: result.lines || [],
        paragraphs: result.paragraphs || [],
        blocks: result.blocks || [],
        layout: result.layout || []
    };
}
```

#### 方案 2：使用本地部署的 PaddleOCR 服务

如果你有本地部署的 PaddleOCR 服务：

```javascript
async recognize(imageFile, options = {}) {
    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('chart_parsing', options.chartParsing || false);
    formData.append('doc_unwarping', options.docUnwarping || false);
    formData.append('orientation', options.orientation || false);
    
    const response = await fetch('http://localhost:8000/api/ocr', {
        method: 'POST',
        body: formData
    });
    
    if (!response.ok) {
        throw new Error(`API 请求失败: ${response.statusText}`);
    }
    
    const result = await response.json();
    return this.formatPaddleOCRResult(result);
}
```

#### 方案 3：使用 PaddleOCR Python 后端

创建一个 Python Flask/FastAPI 后端服务：

```python
# backend.py
from flask import Flask, request, jsonify
from paddleocr import PaddleOCR
import base64
from io import BytesIO
from PIL import Image

app = Flask(__name__)
ocr = PaddleOCR(use_angle_cls=True, lang='ch')

@app.route('/api/ocr', methods=['POST'])
def ocr_api():
    if 'image' not in request.files:
        return jsonify({'error': 'No image file'}), 400
    
    image_file = request.files['image']
    image = Image.open(image_file)
    
    # 执行 OCR
    result = ocr.ocr(image, cls=True)
    
    # 格式化结果
    formatted_result = format_result(result)
    
    return jsonify(formatted_result)

def format_result(result):
    # 格式化 PaddleOCR 结果
    words = []
    lines = []
    text = ''
    
    for line in result:
        if line:
            line_text = ' '.join([word[1][0] for word in line])
            text += line_text + '\n'
            lines.append({
                'text': line_text,
                'bbox': line[0][0] + line[0][2]  # 边界框坐标
            })
            for word in line:
                words.append({
                    'text': word[1][0],
                    'confidence': word[1][1],
                    'bbox': word[0]
                })
    
    return {
        'text': text.strip(),
        'words': words,
        'lines': lines
    }

if __name__ == '__main__':
    app.run(port=8000, debug=True)
```

然后在 `js/ocr-engine.js` 中连接这个 API。

### 修改样式

编辑 `css/style.css` 文件来自定义界面样式。

### 添加新功能

在 `js/app.js` 的 `DocumentParserApp` 类中添加新方法。

## 浏览器支持

- Chrome (推荐)
- Firefox
- Safari
- Edge

## 注意事项

- **当前版本使用 Tesseract.js**：这是一个浏览器端的 OCR 解决方案，无需后端服务器即可运行
- **PaddleOCR-VL-1.5 集成**：要使用真正的 PaddleOCR-VL-1.5 模型，需要：
  1. 部署 PaddleOCR 后端服务（Python）
  2. 或使用 Hugging Face Inference API
  3. 参考 `js/paddleocr-adapter.js` 中的示例代码
- 图片处理在客户端进行，大文件可能影响性能
- 建议在生产环境中添加文件大小限制和格式验证
- Tesseract.js 的识别准确度可能不如 PaddleOCR-VL-1.5，特别是对于复杂文档和中文识别

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

