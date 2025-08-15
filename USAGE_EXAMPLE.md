# 🎯 使用示例和最佳实践

本文档提供详细的使用示例和最佳实践指南。

## 🚀 快速开始

### 1. 依赖安装命令

```bash
# 安装所需依赖
npm install vue@^3.4.0 minio@^8.0.0 crypto-js@^4.2.0

# 开发依赖
npm install --save-dev @vitejs/plugin-vue@^5.0.0 vite@^5.0.0
```

### 2. 项目启动命令

```bash
# 开发模式启动
npm run dev

# 构建生产版本
npm run build

# 预览构建结果
npm run preview
```

## 📋 MinIO 服务器配置示例

### Docker Compose 配置

创建 `docker-compose.yml` 文件：

```yaml
version: '3.8'

services:
  minio:
    image: minio/minio
    container_name: minio-server
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
      MINIO_API_CORS_ALLOW_ORIGIN: "*"
    volumes:
      - minio_data:/data
    command: server /data --console-address ":9001"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/live"]
      interval: 30s
      timeout: 20s
      retries: 3

  # 可选：MinIO 客户端用于初始化
  minio-init:
    image: minio/mc
    depends_on:
      - minio
    volumes:
      - ./init-minio.sh:/init-minio.sh
    entrypoint: /init-minio.sh

volumes:
  minio_data:
```

### 初始化脚本

创建 `init-minio.sh` 文件：

```bash
#!/bin/bash

# 等待 MinIO 服务启动
sleep 10

# 配置 MinIO 客户端
mc alias set local http://minio:9000 minioadmin minioadmin

# 创建存储桶
mc mb local/uploads

# 设置存储桶策略（公开读取）
mc anonymous set public local/uploads

# 配置 CORS
cat > /tmp/cors.json << EOF
{
  "CORSRules": [
    {
      "AllowedOrigins": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag", "x-amz-meta-*"]
    }
  ]
}
EOF

mc cors set local/uploads < /tmp/cors.json

echo "MinIO 初始化完成！"
```

## 🔧 代码使用示例

### 基础使用

```vue
<template>
  <div class="app">
    <!-- 基础上传组件 -->
    <FileUploader />
  </div>
</template>

<script setup>
import FileUploader from './components/FileUploader.vue'
</script>
```

### 高级自定义

```vue
<template>
  <div class="custom-uploader">
    <!-- 自定义配置 -->
    <div class="config">
      <label>
        分片大小:
        <select v-model="chunkSize">
          <option :value="1024 * 1024">1 MB</option>
          <option :value="5 * 1024 * 1024">5 MB</option>
          <option :value="10 * 1024 * 1024">10 MB</option>
        </select>
      </label>
    </div>

    <!-- 文件选择 -->
    <input 
      type="file" 
      @change="handleFileSelect"
      accept=".zip,.rar,.7z,.tar,.gz"
    />

    <!-- 上传控制 -->
    <div class="controls">
      <button @click="startUpload" :disabled="!canStart">
        开始上传
      </button>
      <button @click="pauseUpload" :disabled="!canPause">
        暂停上传
      </button>
      <button @click="resumeUpload" :disabled="!canResume">
        继续上传
      </button>
    </div>

    <!-- 进度显示 -->
    <div class="progress" v-if="uploadState.file">
      <div class="progress-bar">
        <div 
          class="progress-fill" 
          :style="{ width: uploadState.progress + '%' }"
        ></div>
      </div>
      <div class="progress-text">
        {{ uploadState.progress }}% 
        ({{ formatBytes(uploadState.uploadedSize) }} / {{ formatBytes(uploadState.totalSize) }})
      </div>
      <div class="speed">
        上传速度: {{ formatBytes(uploadSpeed) }}/s
      </div>
      <div class="remaining">
        剩余时间: {{ formatTime(remainingTime) }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useMinioUploader } from './composables/useMinioUploader.js'

const {
  config,
  uploadConfig,
  uploadState,
  canStart,
  canPause,
  canResume,
  uploadSpeed,
  remainingTime,
  selectFile,
  startUpload,
  pauseUpload,
  resumeUpload,
  formatBytes,
  formatTime
} = useMinioUploader()

// 自定义分片大小
const chunkSize = ref(5 * 1024 * 1024)

// 监听分片大小变化
watch(chunkSize, (newSize) => {
  uploadConfig.chunkSize = newSize
})

// 自定义MinIO配置
config.endpoint = 'your-minio-server.com'
config.port = 443
config.useSSL = true
config.accessKey = 'your-access-key'
config.secretKey = 'your-secret-key'
config.bucket = 'my-uploads'

// 处理文件选择
async function handleFileSelect(event) {
  const file = event.target.files[0]
  if (file) {
    await selectFile(file)
  }
}
</script>
```

### Composable 独立使用

```javascript
// 在任何 Vue 组件中使用
import { useMinioUploader } from './composables/useMinioUploader.js'

export default {
  setup() {
    const uploader = useMinioUploader()
    
    // 配置 MinIO
    uploader.config.endpoint = 'localhost'
    uploader.config.port = 9000
    uploader.config.accessKey = 'minioadmin'
    uploader.config.secretKey = 'minioadmin'
    
    // 配置上传参数
    uploader.uploadConfig.chunkSize = 10 * 1024 * 1024 // 10MB
    uploader.uploadConfig.maxConcurrent = 5 // 并发数
    
    // 编程式上传
    async function uploadFile(file) {
      await uploader.selectFile(file)
      const success = await uploader.startUpload()
      
      if (success) {
        console.log('上传成功！')
      } else {
        console.error('上传失败:', uploader.uploadState.error)
      }
    }
    
    return {
      uploader,
      uploadFile
    }
  }
}
```

## 📊 性能优化建议

### 1. 分片大小选择

```javascript
// 根据文件大小动态调整分片大小
function getOptimalChunkSize(fileSize) {
  if (fileSize < 50 * 1024 * 1024) {        // < 50MB
    return 1 * 1024 * 1024                   // 1MB
  } else if (fileSize < 500 * 1024 * 1024) { // < 500MB
    return 5 * 1024 * 1024                   // 5MB
  } else if (fileSize < 2 * 1024 * 1024 * 1024) { // < 2GB
    return 10 * 1024 * 1024                  // 10MB
  } else {
    return 20 * 1024 * 1024                  // 20MB
  }
}

// 使用动态分片大小
uploadConfig.chunkSize = getOptimalChunkSize(file.size)
```

### 2. 并发数调整

```javascript
// 根据网络状况调整并发数
function getOptimalConcurrency() {
  // 检测网络连接类型（如果支持）
  if (navigator.connection) {
    const connection = navigator.connection
    
    switch (connection.effectiveType) {
      case 'slow-2g':
      case '2g':
        return 1
      case '3g':
        return 2
      case '4g':
        return 5
      default:
        return 3
    }
  }
  
  return 3 // 默认值
}

uploadConfig.maxConcurrent = getOptimalConcurrency()
```

### 3. 错误处理策略

```javascript
// 自定义错误处理
const originalStartUpload = startUpload

const enhancedStartUpload = async () => {
  try {
    const result = await originalStartUpload()
    
    if (!result) {
      // 上传失败，显示用户友好的错误信息
      const errorMessage = getErrorMessage(uploadState.error)
      showErrorNotification(errorMessage)
    }
    
    return result
  } catch (error) {
    console.error('上传过程中出现异常:', error)
    showErrorNotification('上传过程中出现未知错误，请重试')
    return false
  }
}

function getErrorMessage(error) {
  if (error.includes('CORS')) {
    return 'CORS 配置错误，请检查 MinIO 服务器设置'
  } else if (error.includes('ECONNREFUSED')) {
    return '无法连接到 MinIO 服务器，请检查服务器是否运行'
  } else if (error.includes('Access Denied')) {
    return '访问被拒绝，请检查访问密钥和权限设置'
  } else {
    return '上传失败，请检查网络连接和服务器配置'
  }
}
```

## 🔒 生产环境安全实现

### 后端 STS 服务示例 (Node.js)

```javascript
const express = require('express')
const AWS = require('aws-sdk')
const app = express()

// 配置 MinIO 作为 S3 兼容存储
const s3 = new AWS.S3({
  endpoint: 'http://localhost:9000',
  accessKeyId: 'minioadmin',
  secretAccessKey: 'minioadmin',
  s3ForcePathStyle: true,
  signatureVersion: 'v4'
})

// 生成临时上传凭证
app.post('/api/upload-credentials', authenticateUser, async (req, res) => {
  try {
    const { fileName, fileSize } = req.body
    const userId = req.user.id
    
    // 生成唯一的对象键
    const objectKey = `${userId}/${Date.now()}_${fileName}`
    
    // 创建预签名 POST 策略
    const policy = {
      Bucket: 'uploads',
      Key: objectKey,
      Expires: 3600, // 1小时过期
      Conditions: [
        ['content-length-range', 1, 100 * 1024 * 1024], // 限制文件大小
        ['starts-with', '$Content-Type', ''], // 允许任何内容类型
        ['eq', '$key', objectKey] // 确保对象键匹配
      ]
    }
    
    const presignedPost = await s3.createPresignedPost(policy)
    
    res.json({
      url: presignedPost.url,
      fields: presignedPost.fields,
      objectKey
    })
  } catch (error) {
    console.error('生成上传凭证失败:', error)
    res.status(500).json({ error: '生成上传凭证失败' })
  }
})

// 用户认证中间件
function authenticateUser(req, res, next) {
  // 实现您的认证逻辑
  const token = req.headers.authorization
  
  if (!token) {
    return res.status(401).json({ error: '未提供认证令牌' })
  }
  
  // 验证令牌并获取用户信息
  // req.user = getUserFromToken(token)
  
  next()
}

app.listen(3001, () => {
  console.log('STS 服务运行在端口 3001')
})
```

### 前端安全使用

```javascript
// 安全的上传实现
class SecureUploader {
  constructor() {
    this.apiBaseUrl = '/api'
  }
  
  async getUploadCredentials(fileName, fileSize) {
    const response = await fetch(`${this.apiBaseUrl}/upload-credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.getAuthToken()}`
      },
      body: JSON.stringify({ fileName, fileSize })
    })
    
    if (!response.ok) {
      throw new Error('获取上传凭证失败')
    }
    
    return response.json()
  }
  
  async uploadFile(file) {
    try {
      // 获取上传凭证
      const credentials = await this.getUploadCredentials(file.name, file.size)
      
      // 使用凭证创建 MinIO 客户端
      const minioClient = new Minio.Client({
        endPoint: credentials.endpoint,
        accessKey: credentials.accessKey,
        secretKey: credentials.secretKey,
        sessionToken: credentials.sessionToken
      })
      
      // 执行上传
      const result = await this.performUpload(minioClient, file, credentials.objectKey)
      
      return result
    } catch (error) {
      console.error('安全上传失败:', error)
      throw error
    }
  }
  
  getAuthToken() {
    // 获取用户认证令牌
    return localStorage.getItem('authToken')
  }
}
```

## 📱 移动端适配

### 响应式配置

```javascript
// 移动端优化配置
function getMobileOptimizedConfig() {
  const isMobile = window.innerWidth < 768
  
  return {
    chunkSize: isMobile ? 1 * 1024 * 1024 : 5 * 1024 * 1024,
    maxConcurrent: isMobile ? 1 : 3,
    maxRetries: isMobile ? 5 : 3
  }
}

// 应用移动端配置
const mobileConfig = getMobileOptimizedConfig()
Object.assign(uploadConfig, mobileConfig)
```

### 移动端界面适配

```css
/* 移动端样式 */
@media (max-width: 768px) {
  .upload-container {
    padding: 1rem;
    margin: 1rem 0;
  }
  
  .file-drop-zone {
    padding: 1.5rem 1rem;
    font-size: 0.9rem;
  }
  
  .upload-controls {
    flex-direction: column;
    gap: 0.5rem;
  }
  
  .btn {
    width: 100%;
    padding: 0.8rem;
    font-size: 1rem;
  }
  
  .progress-container {
    padding: 1rem;
  }
  
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }
}
```

## 🧪 测试用例

### 单元测试示例

```javascript
// tests/useMinioUploader.test.js
import { describe, it, expect, beforeEach } from 'vitest'
import { useMinioUploader } from '../src/composables/useMinioUploader.js'

describe('useMinioUploader', () => {
  let uploader
  
  beforeEach(() => {
    uploader = useMinioUploader()
  })
  
  it('应该正确初始化配置', () => {
    expect(uploader.config.endpoint).toBe('localhost')
    expect(uploader.config.port).toBe(9000)
    expect(uploader.uploadConfig.chunkSize).toBe(5 * 1024 * 1024)
  })
  
  it('应该正确计算文件分片', async () => {
    const mockFile = new File(['x'.repeat(10 * 1024 * 1024)], 'test.txt')
    await uploader.selectFile(mockFile)
    
    expect(uploader.uploadState.chunks.length).toBe(2)
    expect(uploader.uploadState.chunks[0].size).toBe(5 * 1024 * 1024)
  })
  
  it('应该正确格式化字节大小', () => {
    expect(uploader.formatBytes(1024)).toBe('1 KB')
    expect(uploader.formatBytes(1024 * 1024)).toBe('1 MB')
    expect(uploader.formatBytes(1024 * 1024 * 1024)).toBe('1 GB')
  })
})
```

## 🎯 最佳实践总结

### 1. 配置优化
- 根据文件大小动态调整分片大小
- 根据网络状况调整并发数
- 合理设置重试次数和超时时间

### 2. 用户体验
- 提供清晰的进度指示
- 友好的错误提示信息
- 支持拖拽上传
- 移动端适配

### 3. 性能优化
- 使用 Web Workers 处理大文件
- 实现上传队列管理
- 合理的内存使用控制

### 4. 安全考虑
- 生产环境使用临时凭证
- 实现文件类型和大小限制
- 添加用户认证和授权

### 5. 错误处理
- 网络错误自动重试
- 详细的错误日志记录
- 用户友好的错误提示

---

这个示例项目展示了现代前端大文件上传的完整解决方案，您可以根据实际需求进行调整和扩展。
