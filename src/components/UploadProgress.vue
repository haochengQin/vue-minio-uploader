<template>
  <div class="progress-container">
    <h3>📊 上传进度</h3>
    
    <!-- 主进度条 -->
    <div class="progress-bar">
      <div 
        class="progress-fill" 
        :style="{ width: `${uploadState.progress}%` }"
      ></div>
    </div>
    
    <!-- 进度信息 -->
    <div class="progress-text">
      <strong>{{ uploadState.progress }}%</strong> 
      ({{ formatBytes(uploadState.uploadedSize) }} / {{ formatBytes(uploadState.totalSize) }})
    </div>

    <!-- 详细统计信息 -->
    <div class="progress-stats">
      <div class="stats-grid">
        <!-- 上传速度 -->
        <div class="stat-item">
          <div class="stat-label">📈 上传速度</div>
          <div class="stat-value">
            {{ uploadSpeed > 0 ? `${formatBytes(uploadSpeed)}/s` : '计算中...' }}
          </div>
        </div>

        <!-- 剩余时间 -->
        <div class="stat-item">
          <div class="stat-label">⏱️ 剩余时间</div>
          <div class="stat-value">
            {{ formatTime(remainingTime) }}
          </div>
        </div>

        <!-- 已完成块数 -->
        <div class="stat-item">
          <div class="stat-label">✅ 已完成</div>
          <div class="stat-value">
            {{ uploadState.uploadedChunks.size }} / {{ uploadState.chunks.length }} 块
          </div>
        </div>

        <!-- 失败块数 -->
        <div class="stat-item" v-if="uploadState.failedChunks.size > 0">
          <div class="stat-label">❌ 失败</div>
          <div class="stat-value">
            {{ uploadState.failedChunks.size }} 块
          </div>
        </div>

        <!-- 当前活跃上传 -->
        <div class="stat-item" v-if="uploadState.activeUploads.size > 0">
          <div class="stat-label">🔄 正在上传</div>
          <div class="stat-value">
            {{ uploadState.activeUploads.size }} 块
          </div>
        </div>

        <!-- 总用时 -->
        <div class="stat-item" v-if="uploadState.startTime">
          <div class="stat-label">⏰ 已用时间</div>
          <div class="stat-value">
            {{ formatTime((Date.now() - uploadState.startTime) / 1000) }}
          </div>
        </div>
      </div>
    </div>

    <!-- 分片进度详情 -->
    <div class="chunks-detail" v-if="showChunkDetail">
      <h4>📦 分片上传详情</h4>
      <div class="chunks-grid">
        <div 
          v-for="chunk in displayChunks" 
          :key="chunk.index"
          class="chunk-item"
          :class="{
            'chunk-uploaded': uploadState.uploadedChunks.has(chunk.index),
            'chunk-uploading': uploadState.activeUploads.has(chunk.index),
            'chunk-failed': uploadState.failedChunks.has(chunk.index),
            'chunk-pending': !uploadState.uploadedChunks.has(chunk.index) && 
                           !uploadState.activeUploads.has(chunk.index) && 
                           !uploadState.failedChunks.has(chunk.index)
          }"
          :title="`块 ${chunk.index}: ${formatBytes(chunk.size)}`"
        >
          {{ chunk.index }}
        </div>
      </div>
      
      <div class="chunks-legend">
        <div class="legend-item">
          <div class="legend-color chunk-uploaded"></div>
          <span>已完成</span>
        </div>
        <div class="legend-item">
          <div class="legend-color chunk-uploading"></div>
          <span>上传中</span>
        </div>
        <div class="legend-item">
          <div class="legend-color chunk-failed"></div>
          <span>失败</span>
        </div>
        <div class="legend-item">
          <div class="legend-color chunk-pending"></div>
          <span>等待</span>
        </div>
      </div>
    </div>

    <!-- 切换分片详情显示 -->
    <div class="toggle-detail">
      <button 
        @click="showChunkDetail = !showChunkDetail"
        class="btn btn-secondary"
      >
        {{ showChunkDetail ? '隐藏' : '显示' }} 分片详情
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

// 接收 props
const props = defineProps({
  uploadState: {
    type: Object,
    required: true
  },
  uploadSpeed: {
    type: Number,
    default: 0
  },
  remainingTime: {
    type: Number,
    default: 0
  },
  formatBytes: {
    type: Function,
    required: true
  },
  formatTime: {
    type: Function,
    required: true
  }
})

// 组件状态
const showChunkDetail = ref(false)

// 计算属性：限制显示的分片数量以避免性能问题
const displayChunks = computed(() => {
  const maxDisplay = 200 // 最多显示200个分片
  if (props.uploadState.chunks.length <= maxDisplay) {
    return props.uploadState.chunks
  }
  
  // 如果分片太多，只显示前面的部分
  return props.uploadState.chunks.slice(0, maxDisplay)
})
</script>

<style scoped>
.progress-container {
  margin: 1.5rem 0;
  padding: 1.5rem;
  background: #f8f9fa;
  border-radius: 12px;
  border: 1px solid #e9ecef;
}

.progress-container h3 {
  margin: 0 0 1rem 0;
  color: #495057;
  text-align: center;
}

.progress-stats {
  margin: 1.5rem 0;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.stat-item {
  background: white;
  padding: 1rem;
  border-radius: 8px;
  border: 1px solid #e9ecef;
  text-align: center;
}

.stat-label {
  font-size: 0.9rem;
  color: #6c757d;
  margin-bottom: 0.5rem;
}

.stat-value {
  font-size: 1.1rem;
  font-weight: 600;
  color: #495057;
  font-family: 'Courier New', monospace;
}

/* 分片详情样式 */
.chunks-detail {
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 2px solid #e9ecef;
}

.chunks-detail h4 {
  margin: 0 0 1rem 0;
  color: #495057;
  text-align: center;
}

.chunks-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
  gap: 4px;
  margin: 1rem 0;
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 1rem;
  background: white;
}

.chunk-item {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chunk-uploaded {
  background: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.chunk-uploading {
  background: #fff3cd;
  color: #856404;
  border: 1px solid #ffeaa7;
  animation: pulse 1.5s ease-in-out infinite;
}

.chunk-failed {
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.chunk-pending {
  background: #e2e3e5;
  color: #383d41;
  border: 1px solid #d6d8db;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.7;
  }
}

.chunks-legend {
  display: flex;
  justify-content: center;
  gap: 1rem;
  margin-top: 1rem;
  flex-wrap: wrap;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: #495057;
}

.legend-color {
  width: 16px;
  height: 16px;
  border-radius: 2px;
  border: 1px solid #ccc;
}

.toggle-detail {
  text-align: center;
  margin-top: 1.5rem;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
  
  .chunks-grid {
    grid-template-columns: repeat(auto-fill, minmax(35px, 1fr));
  }
  
  .chunk-item {
    width: 35px;
    height: 35px;
    font-size: 0.7rem;
  }
  
  .legend-item {
    font-size: 0.8rem;
  }
  
  .chunks-legend {
    gap: 0.5rem;
  }
}

@media (max-width: 480px) {
  .progress-container {
    padding: 1rem;
  }
  
  .chunks-grid {
    grid-template-columns: repeat(auto-fill, minmax(30px, 1fr));
  }
  
  .chunk-item {
    width: 30px;
    height: 30px;
    font-size: 0.6rem;
  }
}
</style>
