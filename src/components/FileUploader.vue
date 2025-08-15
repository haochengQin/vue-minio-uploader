<template>
  <div class="upload-container">
    <h2>🚀 MinIO 大文件分片上传</h2>
    
    <!-- MinIO 配置区域 -->
    <div class="config-section">
      <h3>MinIO 连接配置</h3>
      <div class="config-row">
        <label class="config-label">服务器地址:</label>
        <input 
          v-model="config.endpoint" 
          :disabled="isUploading"
          class="config-input" 
          placeholder="localhost" 
        />
      </div>
      <div class="config-row">
        <label class="config-label">端口:</label>
        <input 
          v-model.number="config.port" 
          :disabled="isUploading"
          type="number" 
          class="config-input" 
          placeholder="9000" 
        />
      </div>
      <div class="config-row">
        <label class="config-label">Access Key:</label>
        <input 
          v-model="config.accessKey" 
          :disabled="isUploading"
          class="config-input" 
          placeholder="minioadmin" 
        />
      </div>
      <div class="config-row">
        <label class="config-label">Secret Key:</label>
        <input 
          v-model="config.secretKey" 
          :disabled="isUploading"
          type="password" 
          class="config-input" 
          placeholder="minioadmin" 
        />
      </div>
      <div class="config-row">
        <label class="config-label">存储桶:</label>
        <input 
          v-model="config.bucket" 
          :disabled="isUploading"
          class="config-input" 
          placeholder="uploads" 
        />
      </div>
      <div class="config-row">
        <label class="config-label">启用SSL:</label>
        <input 
          v-model="config.useSSL" 
          :disabled="isUploading"
          type="checkbox" 
        />
      </div>
      <div class="config-row">
        <label class="config-label">区域:</label>
        <input 
          v-model="config.region" 
          :disabled="isUploading"
          class="config-input" 
          placeholder="cn-southeast-ap-1" 
        />
      </div>
    </div>

    <!-- 上传配置区域 -->
    <div class="config-section">
      <h3>上传配置</h3>
      <div class="config-row">
        <label class="config-label">分片大小:</label>
        <select 
          v-model="uploadConfig.chunkSize" 
          :disabled="isUploading"
          class="config-input"
        >
          <option :value="1 * 1024 * 1024">1 MB</option>
          <option :value="5 * 1024 * 1024">5 MB</option>
          <option :value="10 * 1024 * 1024">10 MB</option>
          <option :value="20 * 1024 * 1024">20 MB</option>
        </select>
      </div>
      <div class="config-row">
        <label class="config-label">并发数:</label>
        <select 
          v-model="uploadConfig.maxConcurrent" 
          :disabled="isUploading"
          class="config-input"
        >
          <option :value="1">1</option>
          <option :value="3">3</option>
          <option :value="5">5</option>
          <option :value="10">10</option>
        </select>
      </div>
      <div class="config-row">
        <label class="config-label">上传模式:</label>
        <select 
          v-model="uploadState.useMultipartUpload" 
          :disabled="isUploading"
          class="config-input"
        >
          <option :value="true">Multipart Upload (推荐)</option>
          <option :value="false">传统分片上传</option>
        </select>
      </div>
    </div>

    <!-- 文件选择区域 -->
    <div 
      class="file-drop-zone"
      :class="{ 
        'dragover': isDragOver,
        'active': uploadState.file 
      }"
      @click="triggerFileInput"
      @dragover.prevent="isDragOver = true"
      @dragleave.prevent="isDragOver = false"
      @drop.prevent="handleDrop"
    >
      <div v-if="!uploadState.file">
        <h3>📁 选择文件或拖拽到这里</h3>
        <p>支持大文件上传，自动分片处理</p>
        <p>支持断点续传，网络中断后可继续上传</p>
      </div>
      <div v-else class="file-info">
        <h4>📄 已选择文件</h4>
        <div class="file-info-row">
          <span class="file-info-label">文件名:</span>
          <span class="file-info-value">{{ uploadState.file.name }}</span>
        </div>
        <div class="file-info-row">
          <span class="file-info-label">文件大小:</span>
          <span class="file-info-value">{{ formatBytes(uploadState.file.size) }}</span>
        </div>
        <div class="file-info-row">
          <span class="file-info-label">文件类型:</span>
          <span class="file-info-value">{{ uploadState.file.type || '未知' }}</span>
        </div>
        <div class="file-info-row">
          <span class="file-info-label">分片数量:</span>
          <span class="file-info-value">{{ uploadState.chunks.length }} 个</span>
        </div>
        <div class="file-info-row">
          <span class="file-info-label">分片大小:</span>
          <span class="file-info-value">{{ formatBytes(uploadConfig.chunkSize) }}</span>
        </div>
      </div>
    </div>

    <!-- 隐藏的文件输入框 -->
    <input 
      ref="fileInput" 
      type="file" 
      style="display: none" 
      @change="handleFileSelect"
    />

    <!-- 上传控制按钮 -->
    <div class="upload-controls" v-if="uploadState.file">
      <button 
        v-if="canStart"
        @click="startUpload"
        class="btn btn-primary"
        :disabled="isUploading"
      >
        <span class="loading-spinner" v-if="isUploading"></span>
        🚀 开始上传
      </button>

      <button 
        v-if="canPause"
        @click="pauseUpload"
        class="btn btn-warning"
      >
        ⏸️ 暂停上传
      </button>

      <button 
        v-if="canResume"
        @click="resumeUpload"
        class="btn btn-success"
      >
        ▶️ 继续上传
      </button>

      <button 
        @click="stopUpload"
        class="btn btn-danger"
        :disabled="!isUploading && !isPaused"
      >
        🛑 停止上传
      </button>

      <button 
        @click="reset"
        class="btn btn-secondary"
        :disabled="isUploading"
      >
        🔄 重新选择
      </button>
    </div>

    <!-- 状态显示 -->
    <div class="status-section" v-if="uploadState.file">
      <div 
        class="status-indicator"
        :class="{
          'status-waiting': uploadState.status === 'idle',
          'status-uploading': uploadState.status === 'uploading',
          'status-paused': uploadState.status === 'paused',
          'status-completed': uploadState.status === 'completed',
          'status-error': uploadState.status === 'error'
        }"
      >
        <span v-if="uploadState.status === 'idle'">⏳ 等待开始</span>
        <span v-else-if="uploadState.status === 'uploading'">🔄 正在上传</span>
        <span v-else-if="uploadState.status === 'paused'">⏸️ 已暂停</span>
        <span v-else-if="uploadState.status === 'completed'">✅ 上传完成</span>
        <span v-else-if="uploadState.status === 'error'">❌ 上传失败</span>
      </div>
    </div>

    <!-- 错误信息 -->
    <div v-if="uploadState.error" class="error-message">
      <h4>❌ 错误信息</h4>
      <p>{{ uploadState.error }}</p>
    </div>

    <!-- 进度显示 -->
    <UploadProgress 
      v-if="uploadState.file && uploadState.status !== 'idle'"
      :upload-state="uploadState"
      :upload-speed="uploadSpeed"
      :remaining-time="remainingTime"
      :format-bytes="formatBytes"
      :format-time="formatTime"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useMinioUploader } from '../composables/useMinioUploader.js'
import UploadProgress from './UploadProgress.vue'

// 使用上传器 composable
const {
  config,
  uploadConfig,
  uploadState,
  isUploading,
  isPaused,
  canStart,
  canPause,
  canResume,
  uploadSpeed,
  remainingTime,
  selectFile,
  startUpload,
  pauseUpload,
  resumeUpload,
  stopUpload,
  reset,
  formatBytes,
  formatTime
} = useMinioUploader()

// 组件本地状态
const fileInput = ref(null)
const isDragOver = ref(false)

/**
 * 触发文件选择对话框
 */
function triggerFileInput() {
  if (!isUploading.value) {
    fileInput.value?.click()
  }
}

/**
 * 处理文件选择
 */
async function handleFileSelect(event) {
  const file = event.target.files[0]
  if (file) {
    await selectFile(file)
  }
  // 清空 input 值，允许重新选择同一文件
  event.target.value = ''
}

/**
 * 处理拖拽放置
 */
async function handleDrop(event) {
  isDragOver.value = false
  
  if (isUploading.value) return
  
  const files = event.dataTransfer.files
  if (files.length > 0) {
    await selectFile(files[0])
  }
}
</script>

<style scoped>
.upload-controls {
  margin: 1rem 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.status-section {
  margin: 1rem 0;
  text-align: center;
}

.error-message {
  background: #ffebee;
  border: 1px solid #f44336;
  border-radius: 8px;
  padding: 1rem;
  margin: 1rem 0;
  color: #d32f2f;
}

.error-message h4 {
  margin: 0 0 0.5rem 0;
}

.error-message p {
  margin: 0;
  font-family: 'Courier New', monospace;
  font-size: 0.9rem;
}

@media (max-width: 768px) {
  .upload-controls {
    flex-direction: column;
  }
  
  .upload-controls .btn {
    width: 100%;
  }
}
</style>
